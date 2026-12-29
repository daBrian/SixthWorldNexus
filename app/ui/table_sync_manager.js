// @ts-check
/**
 * SIXTH WORLD NEXUS - FAS 2A (2.1): LOKAL FLERENHETSSYNKRONISERING (TIER A / C / B)
 * Exponeras på window.SR5TableSync. 100 % offline, noll molntjänster, noll externa beroenden.
 * - Tier A: BroadcastChannel ("swn_table_sync_v1") med localStorage storage-fallback (<5 ms samma dator)
 * - Tier C: Lokal LAN WebSocket-klient mot scripts/table_sync_relay.js (ws://192.168.x.x:8075)
 * - Tier B: Serverlös WebRTC DataChannel med deflate-raw SDP-komprimering och ICE-strippning
 */
// @ts-ignore - global webbläsarexport
window.SR5TableSync = (function () {
  const PREFS_KEY = "swn_table_sync_prefs_v1";
  const MAX_LOG = 30;
  const MODAL_ID = "swn-table-sync-modal";

  /** @type {any} */
  const proto = /** @type {any} */ (window).SR5TableSyncProtocol;

  const senderId = `node_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  let seq = 0;
  let role = "gm";
  let sessionId = "table-default";
  let lanUrl = "ws://127.0.0.1:8075";
  let lanStatus = "disconnected"; // disconnected | connecting | connected | error
  let lanError = "";
  let rtcStatus = "idle"; // idle | offer_created | answer_created | connected | error
  let rtcLocalCode = "";
  let rtcError = "";

  /** @type {BroadcastChannel | null} */
  let bc = null;
  let tierATransport = "storage_fallback";
  /** @type {WebSocket | null} */
  let ws = null;
  /** @type {RTCPeerConnection | null} */
  let rtcPc = null;
  /** @type {RTCDataChannel | null} */
  let rtcChannel = null;

  /** @type {Set<(env: Record<string, any>, source: string) => void>} */
  const listeners = new Set();
  /** @type {Map<string, number>} */
  const seenSeqBySender = new Map();
  /** @type {Array<{ ts: number, dir: string, via: string, type: string, summary: string }>} */
  const activityLog = [];

  function esc(/** @type {unknown} */ s) {
    const fn = /** @type {any} */ (window).escHtml;
    if (typeof fn === "function") return fn(s);
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (p && typeof p === "object") {
        if (p.role === "gm" || p.role === "player" || p.role === "table") role = p.role;
        if (typeof p.sessionId === "string" && p.sessionId.trim()) sessionId = p.sessionId.trim();
        if (typeof p.lanUrl === "string" && p.lanUrl.trim()) lanUrl = p.lanUrl.trim();
      }
    } catch (_) {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ role, sessionId, lanUrl }));
    } catch (_) {}
  }

  /**
   * @param {string} dir
   * @param {string} via
   * @param {string} type
   * @param {string} summary
   */
  function pushLog(dir, via, type, summary) {
    activityLog.unshift({ ts: Date.now(), dir, via, type, summary });
    if (activityLog.length > MAX_LOG) activityLog.length = MAX_LOG;
  }

  /**
   * Hanterar inkommande rådata från valfri transport (Tier A/B/C), validerar fail-closed och deduplicerar.
   * @param {unknown} raw
   * @param {string} source
   */
  function handleIncoming(raw, source) {
    if (!proto) return;
    const check = proto.validateEnvelope(raw);
    if (!check.ok) {
      pushLog("DROP", source, "INVALID", check.error);
      return;
    }
    const env = check.envelope;
    if (env.senderId === senderId) return;
    if (env.sessionId !== sessionId && env.type !== proto.MESSAGE_TYPES.PING) return;

    const lastSeq = seenSeqBySender.get(env.senderId);
    if (typeof lastSeq === "number" && env.seq <= lastSeq) return;
    seenSeqBySender.set(env.senderId, env.seq);

    pushLog("IN", source, env.type, `${env.senderRole}:${env.senderId.slice(-5)} #${env.seq}`);

    // Om GM tar emot PING från en nyöppnad Table Mode-skärm, skicka direkt aktuell spelarsäker snapshot
    if (env.type === proto.MESSAGE_TYPES.PING && role === "gm") {
      send(proto.MESSAGE_TYPES.PONG, { replyTo: env.senderId });
      broadcastGmSnapshot();
    }

    // Om GM tar emot spelarens livsvärden, uppdatera matchande PC i GM Combat Tracker
    if (env.type === proto.MESSAGE_TYPES.PLAYER_VITALS_UPDATE && role === "gm") {
      applyPlayerVitalsToGm(env.payload);
    }

    for (const fn of listeners) {
      try {
        fn(env, source);
      } catch (err) {
        console.warn("SR5TableSync subscriber error:", err);
      }
    }
    refreshModalIfOpen();
  }

  /**
   * Uppdaterar matchande PC i SR5GMOverwatch om tillgänglig.
   * @param {Record<string, any>} payload
   */
  function applyPlayerVitalsToGm(payload) {
    const gm = /** @type {any} */ (window).SR5GMOverwatch;
    if (!gm || typeof gm.getState !== "function") return;
    const gmState = gm.getState();
    if (!gmState || !Array.isArray(gmState.combatants)) return;
    const target = gmState.combatants.find((/** @type {any} */ c) =>
      c.type === "PC" && (c.runnerUid === payload.runnerUid || (payload.name && c.name === payload.name))
    );
    if (target) {
      target.physDmg = payload.physDmg;
      target.stunDmg = payload.stunDmg;
      if (typeof payload.edgeCurrent === "number") target.edgeCurrent = payload.edgeCurrent;
      const store = /** @type {any} */ (window).AppStore;
      if (store && typeof store.update === "function") {
        store.update(() => {});
      }
    }
  }

  /** @param {StorageEvent | { key?: string, newValue?: string }} ev */
  function onStorageEvent(ev) {
    if (!proto || !ev || ev.key !== proto.STORAGE_FALLBACK_KEY || !ev.newValue) return;
    handleIncoming(ev.newValue, "tier_a_storage");
  }

  function initTierA() {
    if (!proto) return;
    if (typeof BroadcastChannel === "function") {
      try {
        bc = new BroadcastChannel(proto.CHANNEL_NAME);
        bc.onmessage = (ev) => handleIncoming(ev?.data, "tier_a_bc");
        tierATransport = "broadcast_channel";
        return;
      } catch (_) {
        bc = null;
      }
    }
    tierATransport = "storage_fallback";
    if (typeof window.addEventListener === "function") {
      window.addEventListener("storage", /** @type {any} */ (onStorageEvent));
    }
  }

  /**
   * Skickar ett validerat synkkuvert över alla aktiva transporter (Tier A + Tier C + Tier B).
   * @param {string} type
   * @param {Record<string, any>} payload
   */
  function send(type, payload) {
    if (!proto) return null;
    seq += 1;
    const env = proto.createEnvelope({
      type,
      senderId,
      senderRole: role,
      sessionId,
      seq,
      payload: payload || {}
    });

    const json = JSON.stringify(env);

    // Tier A
    if (bc) {
      try { bc.postMessage(env); } catch (_) {}
    } else {
      try { localStorage.setItem(proto.STORAGE_FALLBACK_KEY, json); } catch (_) {}
    }

    // Tier C (LAN WebSocket)
    if (ws && ws.readyState === 1) {
      try { ws.send(json); } catch (_) {}
    }

    // Tier B (WebRTC DataChannel)
    if (rtcChannel && rtcChannel.readyState === "open") {
      try { rtcChannel.send(json); } catch (_) {}
    }

    pushLog("OUT", bc ? "tier_a" : "storage", type, `#${seq}`);
    refreshModalIfOpen();
    return env;
  }

  /**
   * Samlar aktuell GM-data, projicerar spelarsäkert (noll läckage) och sänder FULL_STATE_SNAPSHOT.
   * @param {Record<string, any>} [extraPatch]
   */
  function broadcastGmSnapshot(extraPatch) {
    const hud = /** @type {any} */ (window).SR5TableModeHud;
    if (!hud || typeof hud.collectAndProjectCurrentState !== "function") {
      return null;
    }
    const projected = hud.collectAndProjectCurrentState();
    if (extraPatch && typeof extraPatch === "object") {
      if (extraPatch.evidenceBoard && typeof extraPatch.evidenceBoard === "object") {
        projected.evidenceBoard = extraPatch.evidenceBoard;
      }
      if (extraPatch.matrixMesh && typeof extraPatch.matrixMesh === "object" && extraPatch.matrixMesh.projection === "player_safe") {
        projected.matrixMesh = extraPatch.matrixMesh;
      }
    }
    return send(proto.MESSAGE_TYPES.FULL_STATE_SNAPSHOT, projected);
  }

  /**
   * Sänder aktiv spelares skador, Edge och ammunition som PLAYER_VITALS_UPDATE.
   * @param {Record<string, any>} state
   * @param {Record<string, any>} [sheet]
   */
  function broadcastPlayerVitals(state, sheet) {
    if (!state || !state.uid) return null;
    const physDmg = Math.max(0, Number(state.combat?.physDmg ?? state.physDmg ?? 0));
    const stunDmg = Math.max(0, Number(state.combat?.stunDmg ?? state.stunDmg ?? 0));
    const edgeCurrent = Number(state.combat?.edgeCurrent ?? sheet?.derived?.edge ?? 0);
    const activeWep = Array.isArray(state.weapons) ? state.weapons[0] : null;
    const ammo = activeWep && typeof activeWep.currentAmmo === "number" ? activeWep.currentAmmo : undefined;
    return send(proto.MESSAGE_TYPES.PLAYER_VITALS_UPDATE, {
      runnerUid: String(state.uid),
      name: String(state.name || "Unnamed Runner"),
      physDmg,
      stunDmg,
      edgeCurrent: Number.isFinite(edgeCurrent) ? edgeCurrent : 0,
      ...(ammo !== undefined ? { ammo } : {})
    });
  }

  // --------------------------------------------------------------------------
  // TIER C: LOKAL LAN WEBSOCKET RELAY
  // --------------------------------------------------------------------------

  /**
   * Ansluter till lokal LAN WebSocket-relay (ws:// eller wss://). Fail-closed vid ogiltig URL.
   * @param {string} url
   */
  function connectLanRelay(url) {
    const trimmed = String(url || "").trim();
    if (!/^wss?:\/\/[^\s]+$/i.test(trimmed)) {
      lanStatus = "error";
      lanError = "Invalid WebSocket URL. Expected ws://<ip>:8075";
      refreshModalIfOpen();
      return { ok: false, error: lanError };
    }
    if (typeof WebSocket !== "function") {
      lanStatus = "error";
      lanError = "WebSocket is not available in this browser.";
      refreshModalIfOpen();
      return { ok: false, error: lanError };
    }
    disconnectLanRelay();
    lanUrl = trimmed;
    lanError = "";
    lanStatus = "connecting";
    savePrefs();

    try {
      ws = new WebSocket(trimmed);
      ws.onopen = () => {
        lanStatus = "connected";
        lanError = "";
        pushLog("SYS", "tier_c_lan", "CONNECTED", trimmed);
        send(proto.MESSAGE_TYPES.PING, { role });
        refreshModalIfOpen();
      };
      ws.onmessage = (ev) => {
        handleIncoming(ev?.data, "tier_c_lan");
      };
      ws.onerror = () => {
        lanStatus = "error";
        lanError = "Could not reach LAN relay. Start Start-NexusTableHost.ps1 on GM laptop.";
        refreshModalIfOpen();
      };
      ws.onclose = () => {
        if (lanStatus !== "error") lanStatus = "disconnected";
        ws = null;
        refreshModalIfOpen();
      };
      refreshModalIfOpen();
      return { ok: true };
    } catch (err) {
      lanStatus = "error";
      lanError = err instanceof Error ? err.message : String(err);
      refreshModalIfOpen();
      return { ok: false, error: lanError };
    }
  }

  function disconnectLanRelay() {
    if (ws) {
      try { ws.close(); } catch (_) {}
      ws = null;
    }
    lanStatus = "disconnected";
    lanError = "";
    refreshModalIfOpen();
  }

  // --------------------------------------------------------------------------
  // TIER B (VALFRI): SERVERLÖS WEBRTC MED KOMPRIMERAD OFFER/ANSWER
  // --------------------------------------------------------------------------

  /**
   * Strippar redundanta SDP-rader och relay-kandidater så QR/koder hålls kompakta.
   * @param {string} sdp
   */
  function stripRedundantSdp(sdp) {
    return String(sdp || "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => {
        if (!line) return false;
        if (line.startsWith("a=extmap")) return false;
        if (line.startsWith("a=rtcp:")) return false;
        if (line.startsWith("a=candidate:") && /\btyp\s+relay\b/i.test(line)) return false;
        return true;
      })
      .join("\r\n");
  }

  /**
   * @param {Uint8Array} bytes
   */
  function bytesToBase64Url(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  /**
   * @param {string} b64url
   */
  function base64UrlToBytes(b64url) {
    const pad = b64url.length % 4 === 0 ? "" : "=".repeat(4 - (b64url.length % 4));
    const bin = atob(b64url.replace(/-/g, "+").replace(/_/g, "/") + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  /**
   * Komprimerar SDP-objekt med webbläsarens inbyggda CompressionStream("deflate-raw") om tillgänglig.
   * @param {Record<string, any>} obj
   */
  async function compressSdpPayload(obj) {
    const jsonBytes = new TextEncoder().encode(JSON.stringify(obj));
    if (typeof CompressionStream === "function" && typeof Response === "function") {
      try {
        const cs = new CompressionStream("deflate-raw");
        const writer = cs.writable.getWriter();
        writer.write(jsonBytes);
        writer.close();
        const compressed = new Uint8Array(await new Response(cs.readable).arrayBuffer());
        return "z1:" + bytesToBase64Url(compressed);
      } catch (_) {}
    }
    return "raw:" + bytesToBase64Url(jsonBytes);
  }

  /**
   * Dekomprimerar Offer/Answer-kod fail-closed.
   * @param {string} code
   * @returns {Promise<{ ok: true, data: Record<string, any> } | { ok: false, error: string }>}
   */
  async function decompressSdpPayload(code) {
    const trimmed = String(code || "").trim();
    if (!trimmed) return { ok: false, error: "Empty WebRTC handshake code." };
    try {
      if (trimmed.startsWith("z1:")) {
        if (typeof DecompressionStream !== "function" || typeof Response !== "function") {
          return { ok: false, error: "DecompressionStream is unavailable in this browser." };
        }
        const bytes = base64UrlToBytes(trimmed.slice(3));
        const ds = new DecompressionStream("deflate-raw");
        const writer = ds.writable.getWriter();
        writer.write(bytes);
        writer.close();
        const plain = await new Response(ds.readable).text();
        return { ok: true, data: JSON.parse(plain) };
      }
      if (trimmed.startsWith("raw:")) {
        const bytes = base64UrlToBytes(trimmed.slice(4));
        const plain = new TextDecoder().decode(bytes);
        return { ok: true, data: JSON.parse(plain) };
      }
      return { ok: false, error: "Unsupported WebRTC code prefix." };
    } catch (err) {
      return { ok: false, error: `Failed to decode WebRTC payload: ${err instanceof Error ? err.message : String(err)}` };
    }
  }

  /** @param {RTCDataChannel} ch */
  function attachRtcChannel(ch) {
    rtcChannel = ch;
    ch.onopen = () => {
      rtcStatus = "connected";
      rtcError = "";
      pushLog("SYS", "tier_b_rtc", "CONNECTED", "WebRTC DataChannel open");
      refreshModalIfOpen();
    };
    ch.onmessage = (ev) => handleIncoming(ev?.data, "tier_b_rtc");
    ch.onclose = () => {
      rtcStatus = "idle";
      rtcChannel = null;
      refreshModalIfOpen();
    };
  }

  async function createWebRtcOffer() {
    if (typeof RTCPeerConnection !== "function") {
      rtcStatus = "error";
      rtcError = "WebRTC (RTCPeerConnection) is unavailable in this browser.";
      refreshModalIfOpen();
      return { ok: false, error: rtcError };
    }
    try {
      closeWebRtc();
      rtcPc = new RTCPeerConnection({ iceServers: [] });
      attachRtcChannel(rtcPc.createDataChannel(proto.CHANNEL_NAME));
      const offer = await rtcPc.createOffer();
      await rtcPc.setLocalDescription(offer);
      await new Promise((resolve) => {
        if (!rtcPc || rtcPc.iceGatheringState === "complete") return resolve(null);
        const timer = setTimeout(() => resolve(null), 1500);
        rtcPc.onicegatheringstatechange = () => {
          if (rtcPc && rtcPc.iceGatheringState === "complete") {
            clearTimeout(timer);
            resolve(null);
          }
        };
      });
      const localSdp = stripRedundantSdp(rtcPc.localDescription?.sdp || offer.sdp || "");
      rtcLocalCode = await compressSdpPayload({ type: "offer", sdp: localSdp });
      rtcStatus = "offer_created";
      rtcError = "";
      refreshModalIfOpen();
      return { ok: true, code: rtcLocalCode };
    } catch (err) {
      rtcStatus = "error";
      rtcError = err instanceof Error ? err.message : String(err);
      refreshModalIfOpen();
      return { ok: false, error: rtcError };
    }
  }

  /** @param {string} offerCode */
  async function acceptWebRtcOffer(offerCode) {
    if (typeof RTCPeerConnection !== "function") {
      return { ok: false, error: "WebRTC (RTCPeerConnection) is unavailable in this browser." };
    }
    const decoded = await decompressSdpPayload(offerCode);
    if (!decoded.ok) return decoded;
    try {
      closeWebRtc();
      rtcPc = new RTCPeerConnection({ iceServers: [] });
      rtcPc.ondatachannel = (ev) => attachRtcChannel(ev.channel);
      await rtcPc.setRemoteDescription(/** @type {any} */ (decoded.data));
      const answer = await rtcPc.createAnswer();
      await rtcPc.setLocalDescription(answer);
      const localSdp = stripRedundantSdp(rtcPc.localDescription?.sdp || answer.sdp || "");
      rtcLocalCode = await compressSdpPayload({ type: "answer", sdp: localSdp });
      rtcStatus = "answer_created";
      rtcError = "";
      refreshModalIfOpen();
      return { ok: true, code: rtcLocalCode };
    } catch (err) {
      rtcStatus = "error";
      rtcError = err instanceof Error ? err.message : String(err);
      refreshModalIfOpen();
      return { ok: false, error: rtcError };
    }
  }

  /** @param {string} answerCode */
  async function completeWebRtcAnswer(answerCode) {
    if (!rtcPc) return { ok: false, error: "No pending WebRTC offer." };
    const decoded = await decompressSdpPayload(answerCode);
    if (!decoded.ok) return decoded;
    try {
      await rtcPc.setRemoteDescription(/** @type {any} */ (decoded.data));
      rtcError = "";
      refreshModalIfOpen();
      return { ok: true };
    } catch (err) {
      rtcStatus = "error";
      rtcError = err instanceof Error ? err.message : String(err);
      refreshModalIfOpen();
      return { ok: false, error: rtcError };
    }
  }

  function closeWebRtc() {
    if (rtcChannel) { try { rtcChannel.close(); } catch (_) {} rtcChannel = null; }
    if (rtcPc) { try { rtcPc.close(); } catch (_) {} rtcPc = null; }
    rtcStatus = "idle";
    rtcLocalCode = "";
    rtcError = "";
  }

  // --------------------------------------------------------------------------
  // PUBLIK API OCH SECOND-SCREEN LAUNCHER
  // --------------------------------------------------------------------------

  /** @param {string} nextRole */
  function setRole(nextRole) {
    if (nextRole !== "gm" && nextRole !== "player" && nextRole !== "table") return;
    role = nextRole;
    savePrefs();
    refreshModalIfOpen();
  }

  /** @param {string} nextSession */
  function setSessionId(nextSession) {
    const clean = String(nextSession || "").trim();
    if (!clean) return;
    sessionId = clean;
    savePrefs();
    refreshModalIfOpen();
  }

  /** @param {(env: Record<string, any>, source: string) => void} fn */
  function subscribe(fn) {
    if (typeof fn !== "function") return () => {};
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }

  function getStatus() {
    return {
      senderId,
      role,
      sessionId,
      tierATransport,
      lanUrl,
      lanStatus,
      lanError,
      rtcStatus,
      rtcLocalCode,
      rtcError,
      log: activityLog.slice(0, 15)
    };
  }

  function openTableModeWindow() {
    setRole("gm");
    try {
      const base = window.location.href.split("?")[0].split("#")[0];
      const targetUrl = `${base}?mode=table&session=${encodeURIComponent(sessionId)}`;
      window.open(targetUrl, "swn_table_mode_hud", "noopener");
      setTimeout(() => broadcastGmSnapshot(), 350);
    } catch (_) {}
  }

  // --------------------------------------------------------------------------
  // MATERIAL 3 TABLE SYNC MODAL
  // --------------------------------------------------------------------------

  function closeModal() {
    const el = document.getElementById(MODAL_ID);
    if (el) el.remove();
  }

  function refreshModalIfOpen() {
    const el = document.getElementById(MODAL_ID);
    if (el) renderModalInto(el);
  }

  function openModal() {
    let el = document.getElementById(MODAL_ID);
    if (!el) {
      el = document.createElement("div");
      el.id = MODAL_ID;
      el.className = "fixed inset-0 z-50 flex items-center justify-center p-4";
      el.style.background = "rgba(0,0,0,0.72)";
      el.style.backdropFilter = "blur(4px)";
      el.addEventListener("click", (ev) => { if (ev.target === el) closeModal(); });
      document.body.appendChild(el);
    }
    renderModalInto(el);
  }

  /** @param {HTMLElement} container */
  function renderModalInto(container) {
    const st = getStatus();
    const lanBadgeCls = st.lanStatus === "connected"
      ? "md-badge-primary"
      : (st.lanStatus === "error" ? "md-badge-error" : "md-badge-secondary");

    container.innerHTML = `
      <div class="md-dialog w-full max-w-lg p-4 max-h-[85vh] overflow-y-auto space-y-2.5 text-xs" style="max-width: 520px;" role="dialog" aria-modal="true" aria-label="Live Tabletop Sync">
        <div class="flex items-center justify-between gap-2 border-b md-divider pb-2.5">
          <div>
            <span class="md-overline text-[10px] block">Live Tabletop Sync (100% Offline)</span>
            <h2 class="md-headline text-base">Local Multi-Device Sync</h2>
          </div>
          <button type="button" onclick="SR5TableSync.closeModal()" class="md-icon-btn w-7 h-7 mono font-bold text-xs" aria-label="Close">X</button>
        </div>

        <p class="md-body-sm text-[11px] leading-snug">
          <b>What Table Sync does:</b> Syncs initiative, scene conditions, and vitals offline &mdash; use <b>Tier A</b> for a second monitor or <b>Tier C / B</b> for phones &amp; laptops.
        </p>

        <!-- ROLE & SESSION -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div class="md-card-inner p-2.5 space-y-1.5">
            <span class="md-overline text-[10px] block">Device Role</span>
            <div class="flex flex-wrap gap-1">
              <button type="button" onclick="SR5TableSync.setRole('gm')" class="md-chip ${st.role === 'gm' ? 'selected' : ''}" style="height:26px;padding:0 10px;">GM</button>
              <button type="button" onclick="SR5TableSync.setRole('player')" class="md-chip ${st.role === 'player' ? 'selected' : ''}" style="height:26px;padding:0 10px;">Player</button>
              <button type="button" onclick="SR5TableSync.setRole('table')" class="md-chip ${st.role === 'table' ? 'selected' : ''}" style="height:26px;padding:0 10px;">Table HUD</button>
            </div>
          </div>
          <div class="md-card-inner p-2.5 space-y-1.5">
            <label class="md-overline text-[10px] block" for="swn-sync-session-input">Session ID</label>
            <input id="swn-sync-session-input" type="text" value="${esc(st.sessionId)}"
              onchange="SR5TableSync.setSessionId(this.value)"
              class="md-input w-full py-1 px-2 mono text-xs" />
          </div>
        </div>

        <!-- TIER A: SAME-PC SECOND SCREEN -->
        <section class="md-card-inner p-3 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div>
              <span class="md-overline text-[10px]">Tier A // Same-PC Dual Display</span>
              <div class="font-bold">Second-Screen HUD (&lt;5 ms)</div>
            </div>
            <span class="md-badge-primary px-2 py-0.5 mono text-[10px] font-bold">${esc(st.tierATransport.toUpperCase())}</span>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" onclick="SR5TableSync.openTableModeWindow()" class="md-btn-filled py-1 px-2.5 text-xs">Launch HUD</button>
            <button type="button" onclick="SR5TableSync.broadcastGmSnapshot()" class="md-btn-tonal py-1 px-2.5 text-xs">Push GM Snapshot</button>
            <button type="button" onclick="SR5TableSync.broadcastPlayerVitals(AppStore.state, AppStore.sheet)" class="md-btn-outlined py-1 px-2.5 text-xs">Push Vitals</button>
          </div>
        </section>

        <!-- TIER C: LOCAL LAN RELAY -->
        <section class="md-card-inner p-3 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div>
              <span class="md-overline text-[10px]">Tier C // Local Wi-Fi Relay</span>
              <div class="font-bold">LAN WebSocket Relay</div>
            </div>
            <span class="${lanBadgeCls} px-2 py-0.5 mono text-[10px] font-bold">${esc(st.lanStatus.toUpperCase())}</span>
          </div>
          <p class="md-body-sm text-[11px]">Run <code class="mono">scripts\\Start-NexusTableHost.ps1</code> on GM laptop, then enter URL:</p>
          <div class="flex gap-1.5">
            <input id="swn-sync-lan-url" type="text" value="${esc(st.lanUrl)}" placeholder="ws://192.168.1.42:8075"
              class="md-input flex-1 min-w-0 py-1 px-2 mono text-xs" />
            ${st.lanStatus === "connected"
              ? `<button type="button" onclick="SR5TableSync.disconnectLanRelay()" class="md-btn-error py-1 px-2.5 text-xs shrink-0">Disconnect</button>`
              : `<button type="button" onclick="SR5TableSync.connectLanRelay(document.getElementById('swn-sync-lan-url').value)" class="md-btn-tonal py-1 px-2.5 text-xs shrink-0">Connect</button>`}
          </div>
          ${st.lanError ? `<div class="md-badge-error px-2 py-1 mono text-[11px]">${esc(st.lanError)}</div>` : ""}
        </section>

        <!-- TIER B: SERVERLESS WEBRTC -->
        <details class="md-card-inner p-2.5">
          <summary class="cursor-pointer font-bold flex items-center justify-between text-xs">
            <span>Tier B (Optional) // WebRTC Pair Code</span>
            <span class="md-badge-secondary px-2 py-0.5 mono text-[10px]">${esc(st.rtcStatus.toUpperCase())}</span>
          </summary>
          <div class="pt-2 space-y-1.5">
            <div class="flex flex-wrap gap-1.5">
              <button type="button" onclick="SR5TableSync.createWebRtcOffer()" class="md-btn-outlined py-1 px-2 text-[11px]">1. Offer</button>
              <button type="button" onclick="SR5TableSync.acceptWebRtcOffer(document.getElementById('swn-rtc-remote').value)" class="md-btn-outlined py-1 px-2 text-[11px]">2. Answer</button>
              <button type="button" onclick="SR5TableSync.completeWebRtcAnswer(document.getElementById('swn-rtc-remote').value)" class="md-btn-outlined py-1 px-2 text-[11px]">3. Complete</button>
            </div>
            ${st.rtcLocalCode ? `<textarea readonly rows="2" class="md-input w-full p-1.5 mono text-[10px]">${esc(st.rtcLocalCode)}</textarea>` : ""}
            <textarea id="swn-rtc-remote" rows="2" placeholder="Paste remote Offer or Answer code..." class="md-input w-full p-1.5 mono text-[10px]"></textarea>
            ${st.rtcError ? `<div class="md-badge-error px-2 py-1 mono text-[11px]">${esc(st.rtcError)}</div>` : ""}
          </div>
        </details>

        <!-- ACTIVITY LOG (COLLAPSIBLE) -->
        <details class="md-card-inner p-2.5">
          <summary class="cursor-pointer flex items-center justify-between text-xs">
            <span class="md-overline text-[10px]">Recent Sync Traffic (${st.log.length})</span>
          </summary>
          <div class="pt-2 max-h-24 overflow-y-auto space-y-1 mono text-[10px]">
            ${st.log.map((e) => `
              <div class="flex items-center justify-between gap-2">
                <span><b>${esc(e.dir)}</b> [${esc(e.via)}] ${esc(e.type)}</span>
                <span class="opacity-70 truncate">${esc(e.summary)}</span>
              </div>
            `).join("") || '<div class="md-body-sm">No sync messages yet.</div>'}
          </div>
        </details>
      </div>
    `;
  }

  function destroy() {
    if (bc) { try { bc.close(); } catch (_) {} bc = null; }
    if (typeof window.removeEventListener === "function") {
      window.removeEventListener("storage", /** @type {any} */ (onStorageEvent));
    }
    disconnectLanRelay();
    closeWebRtc();
    listeners.clear();
  }

  loadPrefs();
  initTierA();

  return {
    setRole,
    setSessionId,
    getStatus,
    send,
    subscribe,
    broadcastGmSnapshot,
    broadcastPlayerVitals,
    connectLanRelay,
    disconnectLanRelay,
    stripRedundantSdp,
    compressSdpPayload,
    decompressSdpPayload,
    createWebRtcOffer,
    acceptWebRtcOffer,
    completeWebRtcAnswer,
    closeWebRtc,
    openTableModeWindow,
    openModal,
    closeModal,
    destroy
  };
})();
