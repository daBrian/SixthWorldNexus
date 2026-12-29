// @ts-check
/**
 * SIXTH WORLD NEXUS UI - FAS 2.5 (3.1.5): LIVE MATRIX TACTICAL MESH (WAN + PAN + DECKER POV)
 * Exponeras på window.SR5GMMatrixMesh. 100 % offline, zero dependencies.
 * - Aggregerar aktiv Host WAN (subsystems, slaved devices, files, IC) med Combat Tracker Actor PANs
 * - Persisterar tyst läge (Running Silent), per-Decker spotting-minne, MARKs (0–3) och Off-Scene/Remote-flaggor
 * - Fail-closed Player POV & Table Mode-projektion: strippar ospottade tysta ikoner, GM-anteckningar,
 *   oavslöjad IC-kö och dold G.O.D. Overwatch Score (om inte Baby Monitor körs).
 */
// @ts-ignore - global webbläsarexport
window.SR5GMMatrixMesh = (function () {
  const STORAGE_KEY = "swn_matrix_mesh_v1";

  /**
   * @typedef {{
   *   silentNodes: Record<string, boolean>,
   *   spottedBy: Record<string, Record<string, boolean>>,
   *   marks: Record<string, Record<string, number>>,
   *   remoteActors: Record<string, boolean>,
   *   revealedIcIndices: Record<string, boolean>,
   *   panDeviceStatus: Record<string, string>
   * }} HostMeshOverlay
   */

  /** @type {{ hosts: Record<string, HostMeshOverlay>, prefs: { viewMode: "gm"|"player", activeDeckerId: string, showPans: boolean, sfxEnabled: boolean }, lastPushedPayload: Record<string, any> | null, pushedByDecker: Record<string, Record<string, any>> }} */
  let store = {
    hosts: {},
    prefs: {
      viewMode: "gm",
      activeDeckerId: "",
      showPans: true,
      sfxEnabled: false
    },
    lastPushedPayload: null,
    pushedByDecker: {}
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        if (parsed.hosts && typeof parsed.hosts === "object") store.hosts = parsed.hosts;
        if (parsed.prefs && typeof parsed.prefs === "object") {
          store.prefs.viewMode = parsed.prefs.viewMode === "player" ? "player" : "gm";
          store.prefs.activeDeckerId = typeof parsed.prefs.activeDeckerId === "string" ? parsed.prefs.activeDeckerId : "";
          store.prefs.showPans = parsed.prefs.showPans !== false;
          store.prefs.sfxEnabled = parsed.prefs.sfxEnabled === true;
        }
        if (parsed.lastPushedPayload && parsed.lastPushedPayload.projection === "player_safe") {
          store.lastPushedPayload = parsed.lastPushedPayload;
        }
        if (parsed.pushedByDecker && typeof parsed.pushedByDecker === "object") {
          for (const [k, v] of Object.entries(parsed.pushedByDecker)) {
            if (v && typeof v === "object" && /** @type {any} */ (v).projection === "player_safe") {
              store.pushedByDecker[k] = /** @type {Record<string, any>} */ (v);
            }
          }
        }
      }
    } catch (_) {}
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (_) {}
  }

  load();

  /**
   * Säkerställer att en Host har ett initierat overlay-objekt.
   * @param {string} hostId
   * @returns {HostMeshOverlay}
   */
  function ensureOverlay(hostId) {
    const key = String(hostId || "default");
    if (!store.hosts[key] || typeof store.hosts[key] !== "object") {
      store.hosts[key] = {
        silentNodes: {},
        spottedBy: {},
        marks: {},
        remoteActors: {},
        revealedIcIndices: {},
        panDeviceStatus: {}
      };
    }
    const ov = store.hosts[key];
    if (!ov.silentNodes) ov.silentNodes = {};
    if (!ov.spottedBy) ov.spottedBy = {};
    if (!ov.marks) ov.marks = {};
    if (!ov.remoteActors) ov.remoteActors = {};
    if (!ov.revealedIcIndices) ov.revealedIcIndices = {};
    if (!ov.panDeviceStatus) ov.panDeviceStatus = {};
    return ov;
  }

  function notifyChange() {
    save();
    const appStore = /** @type {any} */ (window).AppStore;
    if (appStore && typeof appStore.update === "function") {
      appStore.update(() => {});
    }
  }

  /**
   * Spelar ett diskret Web Audio-cyberdeckljud om SFX är aktiverat (av som standard).
   * @param {"spot"|"mark"|"brick"|"push"|"toggle"} kind
   */
  function playSfx(kind) {
    if (!store.prefs.sfxEnabled) return;
    try {
      const AudioCtx = /** @type {any} */ (window).AudioContext || /** @type {any} */ (window).webkitAudioContext;
      if (typeof AudioCtx !== "function") return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const freqMap = { spot: 880, mark: 660, brick: 180, push: 1046, toggle: 520 };
      osc.type = kind === "brick" ? "sawtooth" : "sine";
      osc.frequency.value = freqMap[kind] || 600;
      gain.gain.value = 0.04;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.065);
      setTimeout(() => { try { ctx.close(); } catch (_) {} }, 120);
    } catch (_) {}
  }

  /**
   * Returnerar tillgängliga Deckers / PC-aktörer för Decker POV-väljaren.
   */
  function getAvailableDeckers() {
    const win = /** @type {any} */ (window);
    const roster = win.AppStore?.roster && typeof win.AppStore.roster === "object" ? win.AppStore.roster : {};
    const gmState = win.SR5GMOverwatch?.getState?.() || null;
    const combatants = Array.isArray(gmState?.combatants) ? gmState.combatants : [];

    /** @type {Array<{ id: string, name: string, isDecker: boolean, inCombat: boolean }>} */
    const list = [];
    const seen = new Set();

    const isMatrixRunner = (r) => Boolean(
      r?.cyberdeck?.active ||
      r?.rccConfig?.model ||
      /techno|decker|rigger/i.test(String(r?.selectedTalent || r?.archetype || r?.name || ""))
    );

    // Prioritera PC:er i aktiv Combat Tracker
    for (const c of combatants) {
      if (!c || c.type !== "PC") continue;
      const id = String(c.runnerUid || `combat_${c.id}`);
      if (seen.has(id)) continue;
      seen.add(id);
      const r = roster[id] || null;
      list.push({
        id,
        name: String(c.name || r?.name || "Runner"),
        isDecker: c.plane === "matrix" || isMatrixRunner(r),
        inCombat: true
      });
    }

    // Fyll på med övriga PC:er i Roster
    for (const [uid, r] of Object.entries(roster)) {
      if (!r || seen.has(uid)) continue;
      seen.add(uid);
      list.push({
        id: uid,
        name: String(r.name || "Runner"),
        isDecker: isMatrixRunner(r),
        inCombat: false
      });
    }

    // Sortera Deckers först, sedan i strid, sedan alfabetiskt
    list.sort((a, b) => Number(b.isDecker) - Number(a.isDecker) || Number(b.inCombat) - Number(a.inCombat) || a.name.localeCompare(b.name));
    return list;
  }

  function getDefaultDeckerId() {
    const deckers = getAvailableDeckers();
    if (store.prefs.activeDeckerId && deckers.some(d => d.id === store.prefs.activeDeckerId)) {
      return store.prefs.activeDeckerId;
    }
    return deckers[0]?.id || "decker_default";
  }

  /**
   * Kontrollerar om en runner har programmet Baby Monitor aktivt.
   * @param {any} runner
   */
  function hasActiveBabyMonitor(runner) {
    if (!runner || !Array.isArray(runner.programs)) return false;
    return runner.programs.some((/** @type {any} */ p) => p && p.running && /baby\s*monitor/i.test(String(p.name || "")));
  }

  /**
   * Extraherar PAN Master (Cyberdeck / RCC / Commlink) och trådlösa enheter för en PC.
   * @param {any} runner
   */
  function extractPcPanProfile(runner) {
    if (!runner || typeof runner !== "object") {
      return { masterName: "Commlink", masterType: "Commlink", masterDr: 3, devices: [] };
    }

    let masterName = "Commlink";
    let masterType = "Commlink";
    let masterDr = 3;

    if (runner.cyberdeck?.active) {
      masterName = String(runner.cyberdeck.model || "Cyberdeck");
      masterType = "Cyberdeck";
      masterDr = Math.max(1, parseInt(String(runner.cyberdeck?.assignment?.deviceRating ?? runner.cyberdeck?.deviceRating ?? 3), 10) || 3);
    } else if (runner.rccConfig?.model) {
      masterName = String(runner.rccConfig.model);
      masterType = "RCC";
      masterDr = Math.max(1, parseInt(String(runner.rccConfig?.deviceRating ?? runner.rccConfig?.rating ?? 3), 10) || 3);
    } else if (Array.isArray(runner.gear)) {
      for (const g of runner.gear) {
        if (!g || g.bricked || !g.name) continue;
        const nm = String(g.name);
        if (/commlink|meta link|sony emperor|renraku sensei|erika elite|hermes ikon|transys avalon|fairlight caliban|nixdorf/i.test(nm)) {
          const dr = parseInt(String(g.devicerating ?? g.rating ?? 3), 10) || 3;
          if (dr >= masterDr) {
            masterName = nm;
            masterDr = dr;
          }
        }
      }
    }

    /** @type {Array<{ name: string, category: string, dr: number, network: "PAN"|"Standalone" }>} */
    const devices = [];
    const pushIfWireless = (item, category, fallbackDr) => {
      if (!item || !item.name) return;
      if (item.wireless === false) return;
      const nm = String(item.name);
      // Hoppa över uppenbart icke-trådlösa närstridsvapen om inte wireless === true
      if (category === "Weapon" && item.wireless !== true && /\b(knife|blade|katana|club|baton|unarmed|knucks|sword|axe)\b/i.test(nm)) {
        return;
      }
      const dr = Math.max(1, parseInt(String(item.devicerating ?? item.rating ?? item.pilot ?? fallbackDr), 10) || fallbackDr);
      const network = item.standalone === true ? "Standalone" : "PAN";
      devices.push({ name: nm, category, dr, network });
    };

    (Array.isArray(runner.weapons) ? runner.weapons : []).forEach((w) => pushIfWireless(w, "Weapon", 2));
    // Bioware och Geneware är organiska och sänder ingen Matrix-ikon (SR5 p. 459)
    (Array.isArray(runner.augmentations) ? runner.augmentations : [])
      .filter((a) => a && String(a.type || "").toLowerCase() !== "bioware" && !/geneware|genetic|bioware|cultured/i.test(`${a.category || ""} ${a.type || ""}`))
      .forEach((a) => pushIfWireless(a, "Aug", 2));
    (Array.isArray(runner.vehicles) ? runner.vehicles : []).forEach((v) => pushIfWireless(v, "Drone", 3));

    return { masterName, masterType, masterDr, devices: devices.slice(0, 8) };
  }

  /**
   * Bygger spelarsäkra eller GM-fullständiga Actor PAN-kluster från Combat Tracker + Roster.
   * @param {string} hostId
   * @param {HostMeshOverlay} overlay
   * @param {{ mode: "gm"|"player", deckerId: string }} ctx
   */
  function buildActorPans(hostId, overlay, ctx) {
    const win = /** @type {any} */ (window);
    const gmState = win.SR5GMOverwatch?.getState?.() || null;
    const combatants = Array.isArray(gmState?.combatants) ? gmState.combatants : [];
    const roster = win.AppStore?.roster && typeof win.AppStore.roster === "object" ? win.AppStore.roster : {};
    const secEngine = win.SR5GMSecurityEngine || null;

    const isVisible = (nodeId) => {
      if (ctx.mode === "gm") return true;
      if (overlay.silentNodes[nodeId] !== true) return true;
      return overlay.spottedBy[ctx.deckerId]?.[nodeId] === true;
    };

    const marksFor = (nodeId) => Math.max(0, Math.min(3, Number(overlay.marks[ctx.deckerId]?.[nodeId] || 0)));

    let npcCounter = 0;
    const pans = [];

    for (const c of combatants) {
      if (!c || typeof c !== "object") continue;
      if (ctx.mode === "player" && (c.hidden === true || c.gmOnly === true)) continue;

      const isPc = c.type === "PC";
      const actorId = isPc ? String(c.runnerUid || `combat_${c.id}`) : `npc_${c.id}`;
      const masterNodeId = `pan_${actorId}_master`;
      const runner = isPc ? (roster[actorId] || null) : null;

      let actorName = String(c.name || "Actor");
      if (!isPc && ctx.mode === "player") {
        npcCounter += 1;
        actorName = (typeof c.publicAlias === "string" && c.publicAlias.trim())
          ? c.publicAlias.trim()
          : `Hostile #${npcCounter}`;
      }

      let masterName = "Commlink";
      let masterType = "Commlink";
      let masterDr = 3;
      let rawDevices = [];

      if (isPc) {
        const prof = extractPcPanProfile(runner);
        masterName = prof.masterName;
        masterType = prof.masterType;
        masterDr = prof.masterDr;
        rawDevices = prof.devices;
      } else {
        const pr = Math.max(1, Math.min(6, parseInt(String(c.pr ?? 3), 10) || 3));
        masterName = c.plane === "matrix" ? `Security Deck R${pr}` : `Corp Commlink R${pr}`;
        masterType = c.plane === "matrix" ? "Cyberdeck" : "Commlink";
        masterDr = Math.max(2, pr);
        rawDevices = [
          { name: c.plane === "matrix" ? "Matrix Persona" : "Smartlinked Sidearm", category: "Weapon", dr: Math.max(2, pr - 1), network: "PAN" }
        ];
      }

      // Hämta G.O.D. OS fail-closed
      let osDisplay = null;
      let osConverged = false;
      if (isPc && secEngine && typeof secEngine.getGodEntryForRunner === "function") {
        const god = secEngine.getGodEntryForRunner(actorId, c.name);
        if (god) {
          const thr = Number(god.threshold || 40);
          osConverged = Boolean(god.converged);
          if (ctx.mode === "gm") {
            osDisplay = `${Number(god.realOs || 0)}/${thr}`;
          } else if (actorId === ctx.deckerId) {
            if (hasActiveBabyMonitor(runner)) {
              osDisplay = `${Number(god.realOs || 0)}/${thr}`;
            } else if (Number(god.lastKnownOs || 0) > 0) {
              osDisplay = `~${Number(god.lastKnownOs)}/${thr}`;
            }
          }
        }
      }

      const masterVisible = isVisible(masterNodeId);
      const devices = rawDevices
        .map((d, dIdx) => {
          const nodeId = `pan_${actorId}_dev_${dIdx}`;
          if (!isVisible(nodeId)) return null;
          return {
            nodeId,
            name: d.name,
            category: d.category,
            dr: d.dr,
            effectiveDr: d.network === "PAN" ? Math.max(d.dr, masterDr) : d.dr,
            network: d.network,
            silent: overlay.silentNodes[nodeId] === true,
            spotted: overlay.spottedBy[ctx.deckerId]?.[nodeId] === true,
            marks: marksFor(nodeId),
            status: overlay.panDeviceStatus[nodeId] || "Online"
          };
        })
        .filter(Boolean);

      // Om hela aktören (master + alla enheter) är tyst och ospottad i Player POV: visa inte klustret
      if (ctx.mode === "player" && !masterVisible && devices.length === 0) continue;

      pans.push({
        actorId,
        actorName,
        actorType: isPc ? "PC" : "NPC",
        plane: String(c.plane || "meatspace"),
        isSelectedDecker: actorId === ctx.deckerId,
        remote: overlay.remoteActors[actorId] === true,
        masterNodeId,
        masterVisible,
        masterName,
        masterType,
        masterDr,
        masterSilent: overlay.silentNodes[masterNodeId] === true,
        masterSpotted: overlay.spottedBy[ctx.deckerId]?.[masterNodeId] === true,
        masterMarks: marksFor(masterNodeId),
        masterStatus: overlay.panDeviceStatus[masterNodeId] || "Online",
        osDisplay,
        osConverged,
        devices
      });
    }

    return pans;
  }

  /**
   * Bygger komplett eller fail-closed Player POV Matrix Mesh-snapshot för en Host.
   * @param {Record<string, any>} host
   * @param {{ mode?: "gm"|"player", deckerId?: string, showPans?: boolean }} [opts]
   */
  function buildMeshSnapshot(host, opts) {
    const h = host && typeof host === "object" ? host : { id: "default", name: "Host", rating: 4, asdf: { attack: 4, sleaze: 5, dataProc: 6, firewall: 7 } };
    const hostId = String(h.id || h.name || "default");
    const overlay = ensureOverlay(hostId);
    const mode = opts?.mode === "player" ? "player" : "gm";
    const deckerId = String(opts?.deckerId || getDefaultDeckerId());
    const showPans = opts?.showPans !== undefined ? Boolean(opts.showPans) : store.prefs.showPans;

    const isVisible = (nodeId) => {
      if (mode === "gm") return true;
      if (overlay.silentNodes[nodeId] !== true) return true;
      return overlay.spottedBy[deckerId]?.[nodeId] === true;
    };

    const marksMap = {};
    const deckerMarks = overlay.marks[deckerId] || {};
    for (const [nid, cnt] of Object.entries(deckerMarks)) {
      const n = Math.max(0, Math.min(3, parseInt(String(cnt), 10) || 0));
      if (n > 0) marksMap[nid] = n;
    }

    const rating = Math.max(1, Number(h.rating || 5));
    const asdf = h.asdf || { attack: rating, sleaze: rating, dataProc: rating, firewall: rating };
    const wanDef = rating + Number(asdf.firewall || rating);

    const subsystems = (Array.isArray(h.subsystems) ? h.subsystems : [])
      .map((s, origIdx) => {
        const nodeId = `sub_${origIdx}`;
        if (!isVisible(nodeId)) return null;
        return {
          ...s,
          origIdx,
          nodeId,
          dr: rating,
          network: "WAN",
          silent: overlay.silentNodes[nodeId] === true,
          spotted: overlay.spottedBy[deckerId]?.[nodeId] === true,
          marks: marksMap[nodeId] || 0
        };
      })
      .filter(Boolean);

    const slavedDevices = (Array.isArray(h.slavedDevices) ? h.slavedDevices : [])
      .map((d, origIdx) => {
        const nodeId = `dev_${origIdx}`;
        if (!isVisible(nodeId)) return null;
        return {
          ...d,
          origIdx,
          nodeId,
          dr: Number(d.rating || 3),
          network: "WAN",
          silent: overlay.silentNodes[nodeId] === true,
          spotted: overlay.spottedBy[deckerId]?.[nodeId] === true,
          marks: marksMap[nodeId] || 0
        };
      })
      .filter(Boolean);

    const paydataFiles = (Array.isArray(h.paydataFiles) ? h.paydataFiles : [])
      .map((f, origIdx) => {
        const nodeId = `file_${origIdx}`;
        if (!isVisible(nodeId)) return null;
        return {
          ...f,
          origIdx,
          nodeId,
          network: "WAN",
          silent: overlay.silentNodes[nodeId] === true,
          spotted: overlay.spottedBy[deckerId]?.[nodeId] === true,
          marks: marksMap[nodeId] || 0
        };
      })
      .filter(Boolean);

    // Fail-closed IC-kö: i Player POV visas endast uttryckligen avslöjad IC (tom som standard)
    const rawIc = Array.isArray(h.icQueue) ? h.icQueue : [];
    const icQueue = rawIc
      .map((name, origIdx) => {
        if (mode === "player" && overlay.revealedIcIndices[String(origIdx)] !== true) return null;
        const nodeId = `ic_${origIdx}`;
        if (!isVisible(nodeId)) return null;
        return {
          name: String(name),
          origIdx,
          nodeId,
          silent: overlay.silentNodes[nodeId] === true,
          spotted: overlay.spottedBy[deckerId]?.[nodeId] === true,
          marks: marksMap[nodeId] || 0
        };
      })
      .filter(Boolean);

    const pans = showPans ? buildActorPans(hostId, overlay, { mode, deckerId }) : [];

    // Samla alla synliga MARK-kopplingar från vald Decker
    const markLinks = [];
    const deckerPan = pans.find(p => p.actorId === deckerId) || null;
    for (const [targetNodeId, count] of Object.entries(marksMap)) {
      if (count > 0 && isVisible(targetNodeId)) {
        markLinks.push({
          fromNodeId: deckerPan ? deckerPan.masterNodeId : "decker_origin",
          toNodeId: targetNodeId,
          marks: count
        });
      }
    }

    return {
      projection: mode === "player" ? "player_safe" : "gm_full",
      mode,
      deckerId,
      showPans,
      host: {
        id: hostId,
        name: String(h.name || "Matrix Host"),
        rating,
        asdf: { ...asdf },
        wanDef,
        coreSilent: overlay.silentNodes["core"] === true,
        coreSpotted: overlay.spottedBy[deckerId]?.["core"] === true,
        coreMarks: marksMap["core"] || 0,
        subsystems,
        slavedDevices,
        paydataFiles,
        icQueue,
        linkedHostIds: Array.isArray(h.linkedHostIds) ? h.linkedHostIds.slice() : [],
        notes: mode === "player" ? "" : String(h.notes || "")
      },
      pans,
      marks: marksMap,
      markLinks
    };
  }

  /**
   * Bygger spelarsäker Table Mode-payload (tvingar alltid mode: "player", fail-closed).
   * @param {Record<string, any>} host
   * @param {{ deckerId?: string, showPans?: boolean, hosts?: any[] }} [opts]
   */
  function buildTableModePayload(host, opts) {
    const deckerId = String(opts?.deckerId || getDefaultDeckerId());
    const deckerObj = getAvailableDeckers().find(d => d.id === deckerId);
    const snap = buildMeshSnapshot(host, {
      mode: "player",
      deckerId,
      showPans: opts?.showPans !== undefined ? Boolean(opts.showPans) : store.prefs.showPans
    });

    const mindmap = /** @type {any} */ (window).SR5HostMindmap;
    let svg = "";
    if (mindmap && typeof mindmap.renderStandaloneSvg === "function") {
      svg = mindmap.renderStandaloneSvg(host, {
        hosts: Array.isArray(opts?.hosts) ? opts.hosts : [],
        meshSnapshot: snap,
        interactive: false
      });
    } else if (mindmap && typeof mindmap.renderNodeSvg === "function") {
      svg = mindmap.renderNodeSvg(host, {
        hosts: Array.isArray(opts?.hosts) ? opts.hosts : [],
        meshSnapshot: snap,
        interactive: false
      });
    }

    // Bygg strikt fail-closed lista över spelarsynliga klickbara noder (noll GM-hemligheter!)
    /** @type {Array<Record<string, any>>} */
    const visibleNodes = [];
    visibleNodes.push({
      nodeId: "core",
      kind: "host",
      name: snap.host.name,
      ownerName: "Host WAN",
      dr: snap.host.rating,
      defenseDice: snap.host.wanDef,
      network: "WAN",
      status: "ACTIVE",
      silent: Boolean(snap.host.coreSilent),
      spotted: Boolean(snap.host.coreSpotted),
      marks: Number(snap.host.coreMarks || 0),
      remote: false
    });
    for (const sub of snap.host.subsystems) {
      visibleNodes.push({
        nodeId: sub.nodeId,
        kind: "subsystem",
        name: String(sub.name || "Subsystem"),
        ownerName: snap.host.name,
        dr: Number(sub.dr || snap.host.rating),
        defenseDice: snap.host.wanDef,
        network: "WAN",
        status: String(sub.status || "ACTIVE").toUpperCase(),
        silent: Boolean(sub.silent),
        spotted: Boolean(sub.spotted),
        marks: Number(sub.marks || 0),
        remote: false
      });
    }
    for (const dev of snap.host.slavedDevices) {
      visibleNodes.push({
        nodeId: dev.nodeId,
        kind: "device",
        name: String(dev.name || "Slaved Device"),
        ownerName: snap.host.name,
        dr: Number(dev.dr || 3),
        defenseDice: snap.host.wanDef,
        network: "WAN",
        status: String(dev.status || "ONLINE").toUpperCase(),
        silent: Boolean(dev.silent),
        spotted: Boolean(dev.spotted),
        marks: Number(dev.marks || 0),
        remote: false
      });
    }
    for (const f of snap.host.paydataFiles) {
      visibleNodes.push({
        nodeId: f.nodeId,
        kind: "file",
        name: String(f.name || "Data File"),
        ownerName: snap.host.name,
        dr: snap.host.rating,
        defenseDice: snap.host.wanDef,
        network: "WAN",
        status: f.protection ? `PROTECTED R${f.protection}` : "UNPROTECTED",
        silent: Boolean(f.silent),
        spotted: Boolean(f.spotted),
        marks: Number(f.marks || 0),
        remote: false
      });
    }
    for (const ic of snap.host.icQueue) {
      visibleNodes.push({
        nodeId: ic.nodeId,
        kind: "ic",
        name: String(ic.name || "IC"),
        ownerName: snap.host.name,
        dr: snap.host.rating,
        defenseDice: snap.host.wanDef,
        network: "WAN",
        status: "ACTIVE IC",
        silent: Boolean(ic.silent),
        spotted: Boolean(ic.spotted),
        marks: Number(ic.marks || 0),
        remote: false
      });
    }
    for (const pan of snap.pans) {
      visibleNodes.push({
        nodeId: pan.masterNodeId,
        kind: "pan_master",
        name: String(pan.masterName || `${pan.actorName} PAN`),
        ownerName: String(pan.actorName || "Actor"),
        dr: Number(pan.masterDr || 3),
        defenseDice: Number(pan.effectiveDef || (pan.masterDr || 3) * 2),
        network: "PAN",
        status: String(pan.status || "ONLINE").toUpperCase(),
        silent: Boolean(pan.silent),
        spotted: Boolean(pan.spotted),
        marks: Number(pan.marks || 0),
        remote: Boolean(pan.remote)
      });
      for (const pd of (Array.isArray(pan.devices) ? pan.devices : [])) {
        visibleNodes.push({
          nodeId: pd.nodeId,
          kind: "pan_device",
          name: String(pd.name || "Device"),
          ownerName: String(pan.actorName || "Actor"),
          dr: Number(pd.dr || 2),
          defenseDice: Number(pd.effectiveDef || pan.effectiveDef || (pd.dr || 2) * 2),
          network: "PAN",
          status: String(pd.status || "ONLINE").toUpperCase(),
          silent: Boolean(pd.silent),
          spotted: Boolean(pd.spotted),
          marks: Number(pd.marks || 0),
          remote: Boolean(pan.remote)
        });
      }
    }

    const payload = {
      projection: "player_safe",
      hostId: snap.host.id,
      hostName: snap.host.name,
      hostRating: snap.host.rating,
      wanDef: snap.host.wanDef,
      deckerId,
      deckerName: deckerObj?.name || "Decker",
      pushedAt: Date.now(),
      visibleDevices: snap.host.slavedDevices.length,
      visibleSubsystems: snap.host.subsystems.length,
      visiblePans: snap.pans.length,
      activeMarks: Object.keys(snap.marks).length,
      visibleNodes,
      svg
    };
    store.lastPushedPayload = payload;
    store.pushedByDecker[deckerId] = payload;
    save();
    return payload;
  }

  /**
   * Skickar fail-closed Decker POV Matrix Mesh till Table Mode via SR5TableSync.
   * @param {Record<string, any>} host
   * @param {{ deckerId?: string, showPans?: boolean, hosts?: any[] }} [opts]
   */
  function pushDeckerPovToTableMode(host, opts) {
    const payload = buildTableModePayload(host, opts);
    playSfx("push");
    const sync = /** @type {any} */ (window).SR5TableSync;
    if (sync && typeof sync.broadcastGmSnapshot === "function") {
      sync.broadcastGmSnapshot({ matrixMesh: payload });
    }
    const toast = /** @type {any} */ (window).SR5Toast;
    if (toast && typeof toast.success === "function") {
      toast.success(`Pushed ${payload.deckerName}'s Matrix POV (${payload.hostName}) to Table Mode.`);
    }
    return payload;
  }

  // --- MUTATIONER FÖR OVERLAY & PREFERENSER ---
  function setNodeSilent(hostId, nodeId, silent) {
    const ov = ensureOverlay(hostId);
    if (silent) ov.silentNodes[String(nodeId)] = true;
    else delete ov.silentNodes[String(nodeId)];
    playSfx("toggle");
    notifyChange();
  }

  function toggleNodeSilent(hostId, nodeId) {
    const ov = ensureOverlay(hostId);
    setNodeSilent(hostId, nodeId, ov.silentNodes[String(nodeId)] !== true);
  }

  function setNodeSpotted(hostId, deckerId, nodeId, spotted) {
    const ov = ensureOverlay(hostId);
    const dKey = String(deckerId || getDefaultDeckerId());
    if (!ov.spottedBy[dKey]) ov.spottedBy[dKey] = {};
    if (spotted) ov.spottedBy[dKey][String(nodeId)] = true;
    else delete ov.spottedBy[dKey][String(nodeId)];
    playSfx("spot");
    notifyChange();
  }

  function toggleNodeSpotted(hostId, deckerId, nodeId) {
    const ov = ensureOverlay(hostId);
    const dKey = String(deckerId || getDefaultDeckerId());
    const cur = ov.spottedBy[dKey]?.[String(nodeId)] === true;
    setNodeSpotted(hostId, dKey, nodeId, !cur);
  }

  function setNodeMarks(hostId, deckerId, nodeId, count) {
    const ov = ensureOverlay(hostId);
    const dKey = String(deckerId || getDefaultDeckerId());
    if (!ov.marks[dKey]) ov.marks[dKey] = {};
    const clamped = Math.max(0, Math.min(3, parseInt(String(count), 10) || 0));
    if (clamped > 0) ov.marks[dKey][String(nodeId)] = clamped;
    else delete ov.marks[dKey][String(nodeId)];
    playSfx("mark");
    notifyChange();
  }

  function setActorRemote(hostId, actorId, remote) {
    const ov = ensureOverlay(hostId);
    if (remote) ov.remoteActors[String(actorId)] = true;
    else delete ov.remoteActors[String(actorId)];
    playSfx("toggle");
    notifyChange();
  }

  function toggleActorRemote(hostId, actorId) {
    const ov = ensureOverlay(hostId);
    setActorRemote(hostId, actorId, ov.remoteActors[String(actorId)] !== true);
  }

  function setIcRevealed(hostId, icIdx, revealed) {
    const ov = ensureOverlay(hostId);
    if (revealed) ov.revealedIcIndices[String(icIdx)] = true;
    else delete ov.revealedIcIndices[String(icIdx)];
    playSfx("spot");
    notifyChange();
  }

  function setPanDeviceStatus(hostId, nodeId, status) {
    const ov = ensureOverlay(hostId);
    ov.panDeviceStatus[String(nodeId)] = String(status || "Online");
    playSfx(status === "Bricked" || status === "Spoofed / Off" ? "brick" : "toggle");
    notifyChange();
  }

  function getOverlayState(hostId) {
    return ensureOverlay(hostId);
  }

  function getPrefs() {
    return {
      viewMode: store.prefs.viewMode,
      activeDeckerId: getDefaultDeckerId(),
      showPans: store.prefs.showPans,
      sfxEnabled: store.prefs.sfxEnabled
    };
  }

  function setViewMode(mode) {
    store.prefs.viewMode = mode === "player" ? "player" : "gm";
    playSfx("toggle");
    notifyChange();
  }

  function setActiveDecker(deckerId) {
    store.prefs.activeDeckerId = String(deckerId || "");
    notifyChange();
  }

  function toggleShowPans() {
    store.prefs.showPans = !store.prefs.showPans;
    playSfx("toggle");
    notifyChange();
  }

  function toggleSfx() {
    store.prefs.sfxEnabled = !store.prefs.sfxEnabled;
    if (store.prefs.sfxEnabled) playSfx("toggle");
    notifyChange();
  }

  function getLastPushedTablePayload() {
    return store.lastPushedPayload;
  }

  /**
   * Tar emot en inkommande spelarsäker Matrix Mesh-payload från Table Sync (Tier A/B/C)
   * och cachar den per DeckerId (fail-closed: ignorerar allt utan projection === "player_safe").
   * @param {any} payload
   * @returns {boolean}
   */
  function ingestSyncedPayload(payload) {
    if (!payload || typeof payload !== "object" || payload.projection !== "player_safe") return false;
    const dId = String(payload.deckerId || "default");
    store.lastPushedPayload = payload;
    store.pushedByDecker[dId] = payload;
    save();
    return true;
  }

  /**
   * Hämtar rätt spelarsäker Matrix Mesh-snapshot för aktiv spelarkaraktär (multi-Decker-matchning
   * via uid/id/namn, med fallback till senast pushade Table Mode-snapshot).
   * @param {Record<string, any> | null} state
   * @returns {{ payload: Record<string, any> | null, matchedSelf: boolean }}
   */
  function getPlayerMeshForCharacter(state) {
    const uid = String(state?.uid || state?.id || "").trim().toLowerCase();
    const name = String(state?.name || "").trim().toLowerCase();
    const entries = Object.values(store.pushedByDecker || {}).filter(
      (p) => p && p.projection === "player_safe"
    );

    if (uid || name) {
      const exact = entries.find((p) => {
        const pid = String(p.deckerId || "").trim().toLowerCase();
        const pname = String(p.deckerName || "").trim().toLowerCase();
        return (uid && pid && (pid === uid || pid === `pc_${uid}`)) || (name && pname && pname === name);
      });
      if (exact) return { payload: exact, matchedSelf: true };
    }

    if (store.lastPushedPayload && store.lastPushedPayload.projection === "player_safe") {
      const pid = String(store.lastPushedPayload.deckerId || "").trim().toLowerCase();
      const pname = String(store.lastPushedPayload.deckerName || "").trim().toLowerCase();
      const matchedSelf = Boolean((uid && pid && (pid === uid || pid === `pc_${uid}`)) || (name && pname && pname === name));
      return { payload: store.lastPushedPayload, matchedSelf };
    }
    return { payload: null, matchedSelf: false };
  }

  // Prenumerera automatiskt på inkommande Table Sync GM_SNAPSHOT -> uppdatera spelarens Play Sheet live
  (function bindTableSyncListener() {
    const sync = /** @type {any} */ (window).SR5TableSync;
    if (!sync || typeof sync.subscribe !== "function") return;
    sync.subscribe((/** @type {any} */ env) => {
      const meshPayload = env?.payload?.matrixMesh;
      if (meshPayload && ingestSyncedPayload(meshPayload)) {
        const appStore = /** @type {any} */ (window).AppStore;
        if (appStore && typeof appStore.update === "function") {
          appStore.update(() => {});
        }
      }
    });
  })();

  return {
    STORAGE_KEY,
    getAvailableDeckers,
    getDefaultDeckerId,
    buildMeshSnapshot,
    buildTableModePayload,
    pushDeckerPovToTableMode,
    getLastPushedTablePayload,
    ingestSyncedPayload,
    getPlayerMeshForCharacter,
    getOverlayState,
    getPrefs,
    setViewMode,
    setActiveDecker,
    toggleShowPans,
    toggleSfx,
    setNodeSilent,
    toggleNodeSilent,
    setNodeSpotted,
    toggleNodeSpotted,
    setNodeMarks,
    setActorRemote,
    toggleActorRemote,
    setIcRevealed,
    setPanDeviceStatus,
    playSfx
  };
})();
