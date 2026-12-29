// @ts-check
/**
 * SIXTH WORLD NEXUS - FAS 2A (2.2): SECOND-SCREEN PLAYER HUD (TABLE MODE)
 * Exponeras på window.SR5TableModeHud. 100 % offline, strikt spelarsäker projektion.
 * - Detekterar ?mode=table och renderar en ren helskärms-HUD för TV/extraskärm
 * - Strikt allowlist-projektion (speglar engine/gm_overwatch/security_projection.js):
 *   maskerar NPC-statistik ("Ganger #1", "Hostile #2", "IC #1"), strippar GM-anteckningar,
 *   hemliga fällor och oavslöjade ledtrådar (noll läckage, fail-closed).
 */
// @ts-ignore - global webbläsarexport
window.SR5TableModeHud = (function () {
  const GM_ACTIVE_KEY = "chummernext_gm_active_v1";
  const GM_SECURITY_KEY = "chummernext_gm_security_v1";
  const GM_MISSIONS_KEY = "chummernext_gm_missions_v1";

  const ALERT_STAGES = Object.freeze([
    { stage: 0, band: "normal",   label: "NORMAL OPERATIONS", badgeCls: "md-badge-primary",   accent: "#60a5fa" },
    { stage: 1, band: "passive",  label: "PASSIVE ALERT",     badgeCls: "md-badge-secondary", accent: "#facc15" },
    { stage: 2, band: "active",   label: "ACTIVE ALERT",      badgeCls: "md-badge-tertiary",  accent: "#fb923c" },
    { stage: 3, band: "lockdown", label: "LOCKDOWN / HTR",    badgeCls: "md-badge-error",     accent: "#f87171" }
  ]);

  const PUBLIC_COUNTERMEASURES = Object.freeze({
    maglocks:   "Maglocks & Blast Doors Sealed",
    turrets:    "Automated Turrets / Drones Active",
    hostIC:     "Host Security IC Active",
    astralWard: "Astral Ward Detected",
    gasVents:   "Airborne Hazard / Gas Vents Active",
    jammer:     "Area Signal Jammer (+4 Noise)"
  });

  /** @type {Record<string, any> | null} */
  let currentProjected = null;
  /** @type {HTMLElement | null} */
  let mountedRoot = null;
  /** @type {(() => void) | null} */
  let unsubscribeSync = null;
  /** @type {"all" | "physical" | "matrix" | "astral"} */
  let hudMapOverlayFilter = "all";
  /** @type {"overview" | "matrix"} */
  let activeHudView = "overview";

  /**
   * Byter mellan valbara vyer i Table Mode HUD (Tactical Overview / Site Map eller Matrix Mesh).
   * @param {string} view
   */
  function setActiveView(view) {
    if (view === "overview" || view === "matrix") {
      activeHudView = view;
      paint();
    }
  }

  function getActiveView() {
    return activeHudView;
  }

  /**
   * Byter lokalt, spelarsäkert overlay-filter på den synkade Site Map-vyn i Table Mode HUD.
   * @param {string} mode
   */
  function setMapOverlayFilter(mode) {
    if (mode === "all" || mode === "physical" || mode === "matrix" || mode === "astral") {
      hudMapOverlayFilter = mode;
      paint();
    }
  }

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

  /**
   * Avgör om aktuell URL-querysträng aktiverar Second-Screen Table Mode (?mode=table).
   * @param {string} [searchStr]
   */
  function isTableModeUrl(searchStr) {
    const raw = typeof searchStr === "string"
      ? searchStr
      : (typeof window !== "undefined" && window.location ? String(window.location.search || "") : "");
    if (!raw) return false;
    try {
      const params = new URLSearchParams(raw.startsWith("?") ? raw.slice(1) : raw);
      return String(params.get("mode") || "").toLowerCase() === "table";
    } catch (_) {
      return /(?:^|[?&])mode=table(?:&|$)/i.test(raw);
    }
  }

  /**
   * Hämtar eventuell ?session=... parameter från URL:en.
   * @param {string} [searchStr]
   */
  function getSessionFromUrl(searchStr) {
    const raw = typeof searchStr === "string"
      ? searchStr
      : (typeof window !== "undefined" && window.location ? String(window.location.search || "") : "");
    try {
      const params = new URLSearchParams(raw.startsWith("?") ? raw.slice(1) : raw);
      return String(params.get("session") || "").trim();
    } catch (_) {
      return "";
    }
  }

  /**
   * Beräknar grov visuell skadeetikett utan att exponera exakta NPC-HP eller maxvärden.
   * @param {Record<string, any>} c
   */
  function computeConditionBand(c) {
    const phys = Math.max(0, Number(c?.physDmg || 0));
    const maxPhys = Math.max(1, Number(c?.maxPhys || 10));
    const stun = Math.max(0, Number(c?.stunDmg || 0));
    const maxStun = Math.max(0, Number(c?.maxStun ?? 10));
    const ratio = Math.max(phys / maxPhys, stun / maxStun);
    if (ratio >= 1) return "Neutralized";
    if (ratio >= 0.75) return "Critical";
    if (ratio >= 0.45) return "Wounded";
    if (ratio > 0) return "Bruised";
    return "Unharmed";
  }

  /**
   * Skapar ett anonymiserat spelarvänligt anropsnamn för NPC utan att läcka PR, namn eller utrustning.
   * @param {Record<string, any>} c
   * @param {Record<string, number>} counters
   */
  function maskNpcAlias(c, counters) {
    if (typeof c?.publicAlias === "string" && c.publicAlias.trim()) {
      return c.publicAlias.trim();
    }
    const plane = String(c?.plane || "meatspace").toLowerCase();
    const rawName = String(c?.name || "").toLowerCase();
    let bucket = "Hostile";
    if (plane === "matrix" || /\b(ic|host|sprite|spider)\b/.test(rawName)) {
      bucket = "Matrix Contact";
    } else if (plane === "astral" || /\b(spirit|astral|watcher)\b/.test(rawName)) {
      bucket = "Astral Entity";
    } else if (/\bganger|thug\b/.test(rawName)) {
      bucket = "Ganger";
    } else if (/\bdrone|turret\b/.test(rawName)) {
      bucket = "Drone";
    }
    counters[bucket] = (counters[bucket] || 0) + 1;
    return `${bucket} #${counters[bucket]}`;
  }

  /**
   * Avgör fail-closed om en ledtråd får visas på spelarskärmen.
   * @param {any} clue
   */
  function isCluePlayerVisible(clue) {
    if (!clue || typeof clue !== "object") return false;
    if (clue.revealed === true) return true;
    if (
      clue.visibility &&
      (clue.visibility.access === "player_visible" || clue.visibility.access === "public") &&
      clue.visibility.knowledge === "known_by_party"
    ) {
      return true;
    }
    return false;
  }

  /**
   * Strikt allowlist-projektion av rå GM-data till en helt spelarsäker DTO.
   * Muterar aldrig indata. Noll läckage av gmSecrets, notes, PR, pool, armor eller rå HP för NPC.
   * @param {Record<string, any>} raw
   */
  function projectPlayerSafeState(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const combatSrc = src.combat && typeof src.combat === "object" ? src.combat : {};
    const secSrc = src.security && typeof src.security === "object" ? src.security : {};
    const misSrc = src.mission && typeof src.mission === "object" ? src.mission : {};

    /** @type {Record<string, number>} */
    const aliasCounters = {};
    const rawCombatants = Array.isArray(combatSrc.combatants) ? combatSrc.combatants : [];
    const combatants = rawCombatants
      .filter((c) => c && typeof c === "object" && c.hidden !== true && c.gmOnly !== true)
      .map((c, idx) => {
        const isPc = c.type === "PC";
        const plane = c.plane === "matrix" || c.plane === "astral" ? c.plane : "meatspace";
        // Bygg från tomt objekt (strikt allowlist)
        return {
          id: c.id ?? idx + 1,
          name: isPc ? String(c.name || "Runner") : maskNpcAlias(c, aliasCounters),
          type: isPc ? "PC" : "NPC",
          plane,
          initScore: Number.isFinite(Number(c.initScore)) ? Number(c.initScore) : 0,
          acted: Boolean(c.acted),
          fullDef: Boolean(c.fullDef),
          conditionLabel: computeConditionBand(c)
        };
      })
      .sort((a, b) => b.initScore - a.initScore);

    const envSrc = combatSrc.env && typeof combatSrc.env === "object" ? combatSrc.env : {};
    const env = {
      noise: Math.max(0, Number(envSrc.noise || 0)),
      bgCount: Math.max(0, Number(envSrc.bgCount || 0)),
      visibility: typeof envSrc.visibility === "string" ? envSrc.visibility : "Clear",
      light: typeof envSrc.light === "string" ? envSrc.light : "Full Light",
      glare: typeof envSrc.glare === "string" ? envSrc.glare : "None",
      wind: typeof envSrc.wind === "string" ? envSrc.wind : "Calm"
    };

    const rawStage = Math.max(0, Math.min(3, parseInt(String(secSrc.stage ?? secSrc.alertStage ?? 0), 10) || 0));
    const stageMeta = ALERT_STAGES[rawStage] || ALERT_STAGES[0];
    const cmSrc = secSrc.countermeasures && typeof secSrc.countermeasures === "object" ? secSrc.countermeasures : {};
    /** @type {string[]} */
    const activeCountermeasures = [];
    for (const [k, label] of Object.entries(PUBLIC_COUNTERMEASURES)) {
      if (cmSrc[k] === true) activeCountermeasures.push(label);
    }

    // Fail-closed ledtrådar: endast uttryckligen avslöjade (revealed === true)
    const rawClues = Array.isArray(misSrc.clues) ? misSrc.clues : [];
    const clues = rawClues
      .filter(isCluePlayerVisible)
      .map((cl, i) => ({
        id: cl.id ?? `clue_${i + 1}`,
        text: String(cl.text || "").trim()
      }))
      .filter((cl) => cl.text.length > 0);

    // Fail-closed briefing-kort: endast uttryckligen gmOnly === false
    const rawEntries = Array.isArray(misSrc.customEntries) ? misSrc.customEntries : [];
    const entries = rawEntries
      .filter((e) => e && typeof e === "object" && e.gmOnly === false)
      .map((e, i) => ({
        id: e.id ?? `entry_${i + 1}`,
        title: String(e.title || "Handout"),
        body: String(e.body || "")
      }));

    // Fail-closed kartnålar: strippa gmOnly, hidden, gmSecret och trapTrigger
    const rawPins = Array.isArray(misSrc.mapPins) ? misSrc.mapPins : [];
    const mapPins = rawPins
      .filter((p) => p && typeof p === "object" && p.gmOnly !== true && p.hidden !== true)
      .map((p) => ({
        type: String(p.type || "pin"),
        label: String(p.label || ""),
        x: Number(p.x || 0),
        y: Number(p.y || 0)
      }));

    return {
      projection: "player_safe",
      updatedAt: Date.now(),
      missionTitle: typeof misSrc.title === "string" ? misSrc.title : "Active Run",
      missionSummary: typeof misSrc.summary === "string" ? misSrc.summary : "",
      combat: {
        combatTurn: Math.max(1, parseInt(String(combatSrc.combatTurn || 1), 10) || 1),
        currentPass: Math.max(1, parseInt(String(combatSrc.currentPass || 1), 10) || 1),
        env,
        combatants
      },
      security: {
        facilityName: String(secSrc.facilityName || "Uncharted Sector"),
        zone: String(secSrc.zone || "B"),
        alertStage: stageMeta.stage,
        alertBand: stageMeta.band,
        alertLabel: stageMeta.label,
        activeCountermeasures
      },
      handouts: {
        clues,
        entries,
        mapPins
      }
    };
  }

  /**
   * Läser aktuellt GM-tillstånd (via globala moduler eller localStorage) och returnerar spelarsäker projektion.
   */
  function collectAndProjectCurrentState() {
    const win = /** @type {any} */ (window);
    let combat = null;
    if (win.SR5GMOverwatch && typeof win.SR5GMOverwatch.getState === "function") {
      combat = win.SR5GMOverwatch.getState();
    } else {
      try {
        const raw = localStorage.getItem(GM_ACTIVE_KEY);
        if (raw) combat = JSON.parse(raw);
      } catch (_) {}
    }

    let security = null;
    if (win.SR5GMSecurityEngine && typeof win.SR5GMSecurityEngine.getState === "function") {
      security = win.SR5GMSecurityEngine.getState();
    } else {
      try {
        const raw = localStorage.getItem(GM_SECURITY_KEY);
        if (raw) security = JSON.parse(raw);
      } catch (_) {}
    }

    let mission = null;
    if (win.SR5GMMissionBriefing && typeof win.SR5GMMissionBriefing.getActiveMission === "function") {
      mission = win.SR5GMMissionBriefing.getActiveMission();
    } else {
      try {
        const raw = localStorage.getItem(GM_MISSIONS_KEY);
        if (raw) {
          const list = JSON.parse(raw);
          if (Array.isArray(list) && list.length > 0) mission = list[0];
        }
      } catch (_) {}
    }

    let evidenceBoard = null;
    if (win.SR5EvidenceBoard && typeof win.SR5EvidenceBoard.getPlayerSafeSnapshot === "function") {
      evidenceBoard = win.SR5EvidenceBoard.getPlayerSafeSnapshot();
    }

    let siteMap = null;
    if (win.SR5GMMissionBriefing && typeof win.SR5GMMissionBriefing.getPlayerSafeMapSnapshot === "function") {
      siteMap = win.SR5GMMissionBriefing.getPlayerSafeMapSnapshot();
    }

    let matrixMesh = null;
    if (win.SR5GMMatrixMesh && typeof win.SR5GMMatrixMesh.getLastPushedTablePayload === "function") {
      const candidate = win.SR5GMMatrixMesh.getLastPushedTablePayload();
      if (candidate && candidate.projection === "player_safe") {
        matrixMesh = candidate;
      }
    }

    const projected = projectPlayerSafeState({ combat, security, mission });
    if (evidenceBoard) projected.evidenceBoard = evidenceBoard;
    if (siteMap) projected.siteMap = siteMap;
    if (matrixMesh) projected.matrixMesh = matrixMesh;
    return projected;
  }

  /**
   * Renderar högkontrast-HTML för Second-Screen Player HUD (TV / extraskärm).
   * @param {Record<string, any>} projected
   * @param {{ connected?: boolean, transportLabel?: string }} [meta]
   */
  function renderHtml(projected, meta = {}) {
    const p = projected && projected.projection === "player_safe"
      ? projected
      : projectPlayerSafeState({});
    const stMeta = ALERT_STAGES[p.security?.alertStage || 0] || ALERT_STAGES[0];
    const combatants = Array.isArray(p.combat?.combatants) ? p.combat.combatants : [];
    const activeId = combatants.find((/** @type {any} */ c) => !c.acted && c.initScore > 0)?.id ?? null;
    const clues = Array.isArray(p.handouts?.clues) ? p.handouts.clues : [];
    const entries = Array.isArray(p.handouts?.entries) ? p.handouts.entries : [];
    const boardNodes = Array.isArray(p.evidenceBoard?.nodes) ? p.evidenceBoard.nodes : [];
    const pins = Array.isArray(p.handouts?.mapPins) ? p.handouts.mapPins : [];
    const env = p.combat?.env || { noise: 0, bgCount: 0, visibility: "Clear", light: "Full Light", glare: "None", wind: "Calm" };
    const transportLabel = meta.transportLabel || "TIER A // LOCAL";
    const matrixMesh = (p.matrixMesh && p.matrixMesh.projection === "player_safe" && typeof p.matrixMesh.svg === "string")
      ? p.matrixMesh
      : null;

    return `
      <div class="min-h-screen p-5 md:p-7 space-y-5" style="background: var(--md-surface, #111318); color: var(--md-on-surface, #e2e2e9);">
        <!-- TOP TV STATUS BANNER -->
        <header class="md-card p-5 flex flex-wrap items-center justify-between gap-4 border-l-4" style="border-left-color: ${stMeta.accent};">
          <div class="space-y-1 min-w-0">
            <div class="flex flex-wrap items-center gap-2 mono text-xs">
              <span class="md-badge-secondary px-2.5 py-0.5 font-bold">SIXTH WORLD NEXUS // TABLE MODE</span>
              <span class="md-badge-primary px-2.5 py-0.5 font-bold">${esc(transportLabel)}</span>
              <span class="opacity-70">Zone ${esc(p.security?.zone || "B")}</span>
            </div>
            <h1 class="text-2xl md:text-3xl font-bold tracking-tight truncate">${esc(p.security?.facilityName || p.missionTitle || "Active Run")}</h1>
          </div>

          <div class="flex flex-wrap items-center gap-3 mono">
            <div class="inline-flex items-center gap-1" role="tablist" aria-label="Table Mode View">
              <button type="button" role="tab" aria-selected="${activeHudView === 'overview' ? 'true' : 'false'}" onclick="SR5TableModeHud.setActiveView('overview')" class="md-chip py-1 px-3 text-xs ${activeHudView === 'overview' ? 'selected' : ''}">Site Map &amp; Handouts</button>
              <button type="button" role="tab" aria-selected="${activeHudView === 'matrix' ? 'true' : 'false'}" onclick="SR5TableModeHud.setActiveView('matrix')" class="md-chip py-1 px-3 text-xs ${activeHudView === 'matrix' ? 'selected' : ''}">Matrix Mesh${matrixMesh ? ' (LIVE)' : ''}</button>
            </div>
            <div class="md-card-inner px-4 py-2.5 text-center">
              <div class="text-[11px] uppercase opacity-70">Combat Clock</div>
              <div class="text-xl md:text-2xl font-bold" style="font-variant-numeric: tabular-nums;">Turn ${Number(p.combat?.combatTurn || 1)} // Pass ${Number(p.combat?.currentPass || 1)}</div>
            </div>
            <div class="${stMeta.badgeCls} px-4 py-3 text-center">
              <div class="text-[10px] uppercase opacity-80">Facility Alert</div>
              <div class="text-lg md:text-xl font-bold tracking-wider">${esc(stMeta.label)}</div>
            </div>
            <button type="button" onclick="SR5TableSync.openModal()" class="md-btn-outlined py-2 px-3 text-xs">Sync</button>
          </div>
        </header>

        ${activeHudView === "matrix" ? `
          <!-- SELECTABLE MATRIX MESH VIEW (FAIL-CLOSED DECKER POV) -->
          <section class="md-card p-5 space-y-4" data-swn-table-matrix-view="1">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b md-divider pb-3">
              <div>
                <span class="md-overline">Fail-Closed Player POV // Matrix Tactical Mesh</span>
                <h2 class="text-xl font-bold">${matrixMesh ? `${esc(matrixMesh.hostName)} (R${Number(matrixMesh.hostRating || 1)})` : "Matrix Tactical Mesh"}</h2>
              </div>
              <div class="flex flex-wrap items-center gap-2 mono text-xs">
                ${matrixMesh ? `
                  <span class="md-badge-primary px-2.5 py-0.5 font-bold">POV: ${esc(matrixMesh.deckerName || "Decker")}</span>
                  <span class="md-badge-secondary px-2 py-0.5">WAN Def ${Number(matrixMesh.wanDef || 0)}d6</span>
                  <span class="md-badge-tertiary px-2 py-0.5">${Number(matrixMesh.activeMarks || 0)} MARKed Nodes</span>
                ` : ""}
                <button type="button" onclick="SR5TableModeHud.setActiveView('overview')" class="md-btn-outlined py-1 px-2.5 text-xs">&larr; Back to Site Map</button>
              </div>
            </div>
            ${matrixMesh
              ? `<div class="rounded-xl overflow-hidden">${matrixMesh.svg}</div>`
              : `<div class="md-card-inner p-8 text-center space-y-2">
                  <div class="text-lg font-bold">No Matrix Mesh Pushed Yet</div>
                  <div class="text-sm opacity-80">On the GM screen, open <b>Run Plan &rarr; Matrix Hosts</b> and click <b>Push Decker POV &rarr; Table Mode</b> to stream a player-safe Matrix topology here.</div>
                </div>`}
          </section>
        ` : `
        <!-- MAIN 2-COLUMN LIVING ROOM GRID -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <!-- LEFT: INITIATIVE ORDER & TACTICAL MAP -->
          <section class="lg:col-span-7 space-y-5">
            <div class="md-card p-5 space-y-3">
              <div class="flex items-center justify-between border-b md-divider pb-2.5">
                <div>
                  <span class="md-overline">Public Initiative Order</span>
                  <h2 class="text-xl font-bold">Active Combatants</h2>
                </div>
                <span class="md-badge-secondary px-2.5 py-1 mono text-xs font-bold">${combatants.length} TRACKED</span>
              </div>

              <div class="space-y-2.5">
                ${combatants.map((/** @type {any} */ c) => {
                  const isCurrent = c.id === activeId;
                  const plTag = c.plane === "matrix" ? "MTX" : (c.plane === "astral" ? "AST" : "PHY");
                  const roleCls = c.type === "PC" ? "md-badge-primary" : "md-badge-error";
                  const condCls = c.conditionLabel === "Neutralized" || c.conditionLabel === "Critical"
                    ? "md-badge-error"
                    : (c.conditionLabel === "Wounded" ? "md-badge-tertiary" : "md-badge-secondary");
                  return `
                    <div class="${isCurrent ? 'md-card-high border-l-4' : 'md-card-inner'} p-3.5 flex items-center justify-between gap-3"
                         style="${c.acted || c.initScore <= 0 ? 'opacity:0.48;' : ''}${isCurrent ? 'border-left-color: var(--md-primary);' : ''}">
                      <div class="flex items-center gap-3.5 min-w-0">
                        <div class="${roleCls} w-14 py-1.5 text-center mono text-xl font-bold shrink-0" style="font-variant-numeric: tabular-nums;">
                          ${Number(c.initScore)}
                        </div>
                        <div class="min-w-0">
                          <div class="text-lg font-bold truncate">${esc(c.name)}</div>
                          <div class="flex flex-wrap items-center gap-2 mono text-xs opacity-80">
                            <span>[${plTag}]</span>
                            <span>${c.type === "PC" ? "RUNNER" : "CONTACT"}</span>
                            ${c.fullDef ? '<span class="md-badge-tertiary px-1.5 py-0.5 text-[10px]">FULL DEFENSE</span>' : ""}
                            ${c.acted ? '<span>ACTED</span>' : (isCurrent ? '<span style="color: var(--md-primary); font-weight:700;">UP NOW</span>' : "")}
                          </div>
                        </div>
                      </div>
                      <span class="${condCls} px-3 py-1 mono text-xs font-bold shrink-0">${esc(c.conditionLabel)}</span>
                    </div>
                  `;
                }).join("") || '<div class="md-card-inner p-6 text-center text-base opacity-75">Standing by for GM combat sync.</div>'}
              </div>
            </div>

            <!-- PUBLIC SCENE OVERVIEW & REVEALED PINS -->
            ${p.siteMap && p.siteMap.svg ? `
            <div class="md-card p-5 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2 border-b md-divider pb-2">
                <div>
                  <span class="md-overline">Synced Player-Safe Map</span>
                  <h2 class="text-lg font-bold">Tactical Site Blueprint</h2>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 mono text-xs">
                  <button type="button" onclick="SR5TableModeHud.setMapOverlayFilter('all')" class="md-chip py-0 px-2 text-[11px] ${hudMapOverlayFilter === 'all' ? 'selected' : ''}" style="height:24px;">All</button>
                  <button type="button" onclick="SR5TableModeHud.setMapOverlayFilter('physical')" class="md-chip py-0 px-2 text-[11px] ${hudMapOverlayFilter === 'physical' ? 'selected' : ''}" style="height:24px;">PHY</button>
                  <button type="button" onclick="SR5TableModeHud.setMapOverlayFilter('matrix')" class="md-chip py-0 px-2 text-[11px] ${hudMapOverlayFilter === 'matrix' ? 'selected' : ''}" style="height:24px;">MTX</button>
                  <button type="button" onclick="SR5TableModeHud.setMapOverlayFilter('astral')" class="md-chip py-0 px-2 text-[11px] ${hudMapOverlayFilter === 'astral' ? 'selected' : ''}" style="height:24px;">AST</button>
                  <span class="md-badge-primary px-2 py-0.5">${esc(p.siteMap.missionTitle || p.missionTitle || "Active Run")}</span>
                </div>
              </div>
              <div class="rounded-xl overflow-hidden swn-hud-map-stage" data-swn-hud-overlay="${esc(hudMapOverlayFilter)}">${p.siteMap.svg}</div>
              ${Array.isArray(p.siteMap.key) && p.siteMap.key.length ? `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 mono text-xs">
                  ${p.siteMap.key.map((/** @type {any} */ entry) => `
                    <div class="md-card-inner p-2.5" style="border-left: 3px solid ${esc(entry.color || '#7AD4E6')};">
                      <div>${entry.layerShort ? `<span class="md-badge-secondary px-1 py-0 text-[10px] mr-1" style="color:${esc(entry.layerColor || '#C4C7D0')};">${esc(entry.layerShort)}</span>` : ""}<b>[${esc(entry.badge)}]</b> ${esc(entry.title)}</div>
                      ${entry.details ? `<div class="opacity-80 mt-0.5">${esc(entry.details)}</div>` : ""}
                    </div>
                  `).join("")}
                </div>
              ` : ""}
            </div>
            ` : ""}

            <div class="md-card p-5 space-y-3">
              <div class="flex items-center justify-between border-b md-divider pb-2">
                <div>
                  <span class="md-overline">Active Mission &amp; Tactical Intel</span>
                  <h2 class="text-lg font-bold">${esc(p.missionTitle || "Active Run")}</h2>
                </div>
                <span class="md-badge-secondary px-2 py-0.5 mono text-xs">${pins.length} MARKERS</span>
              </div>
              ${p.missionSummary ? `<p class="text-sm leading-relaxed opacity-90">${esc(p.missionSummary)}</p>` : ""}
              ${pins.length ? `
                <div class="flex flex-wrap gap-2 pt-1 mono text-xs">
                  ${pins.map((/** @type {any} */ pin) => `
                    <span class="md-card-inner px-3 py-1.5"><b>${esc(pin.type.toUpperCase())}:</b> ${esc(pin.label)}</span>
                  `).join("")}
                </div>
              ` : ""}
            </div>
          </section>

          <!-- RIGHT: ENVIRONMENT, COUNTERMEASURES & REVEALED HANDOUTS -->
          <aside class="lg:col-span-5 space-y-5">
            <!-- ENVIRONMENTAL MODIFIERS -->
            <div class="md-card p-5 space-y-3">
              <span class="md-overline block">Environmental Modifiers</span>
              <div class="grid grid-cols-2 gap-2.5 mono text-sm">
                <div class="md-card-inner p-3">
                  <div class="text-[11px] opacity-70">Matrix Noise</div>
                  <div class="text-lg font-bold">Noise ${Number(env.noise || 0) > 0 ? "-" + Number(env.noise) : "0"}</div>
                </div>
                <div class="md-card-inner p-3">
                  <div class="text-[11px] opacity-70">Background Count</div>
                  <div class="text-lg font-bold">BGC ${Number(env.bgCount || 0) > 0 ? "-" + Number(env.bgCount) : "0"}</div>
                </div>
                <div class="md-card-inner p-3">
                  <div class="text-[11px] opacity-70">Visibility / Light</div>
                  <div class="font-semibold">${esc(env.visibility)} / ${esc(env.light)}</div>
                </div>
                <div class="md-card-inner p-3">
                  <div class="text-[11px] opacity-70">Glare / Wind</div>
                  <div class="font-semibold">${esc(env.glare)} / ${esc(env.wind)}</div>
                </div>
              </div>
              ${(p.security?.activeCountermeasures || []).length ? `
                <div class="pt-2 border-t md-divider space-y-1.5">
                  <span class="md-overline block text-[10px]">Observed Facility Countermeasures</span>
                  <div class="flex flex-wrap gap-1.5">
                    ${p.security.activeCountermeasures.map((/** @type {string} */ label) => `
                      <span class="md-badge-error px-2.5 py-1 mono text-xs font-semibold">${esc(label)}</span>
                    `).join("")}
                  </div>
                </div>
              ` : ""}
            </div>

            <!-- REVEALED CLUES & HANDOUTS -->
            <div class="md-card p-5 space-y-3">
              <div class="flex items-center justify-between border-b md-divider pb-2">
                <div>
                  <span class="md-overline">Player-Safe Intel Feed</span>
                  <h2 class="text-lg font-bold">Revealed Clues &amp; Handouts</h2>
                </div>
                <span class="md-badge-primary px-2 py-0.5 mono text-xs font-bold">${clues.length + entries.length + boardNodes.length}</span>
              </div>
              <div class="space-y-2.5">
                ${boardNodes.map((/** @type {any} */ bn) => `
                  <div class="md-card-inner p-3.5 space-y-1 border-l-2" style="border-left-color: var(--md-tertiary);">
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-bold text-sm">${esc(bn.title)}</span>
                      <span class="md-badge-secondary px-1.5 py-0 mono text-[10px] uppercase">${esc(bn.type || "clue")}</span>
                    </div>
                    ${bn.notes ? `<div class="text-sm leading-relaxed opacity-90">${esc(bn.notes)}</div>` : ""}
                  </div>
                `).join("")}
                ${clues.map((/** @type {any} */ cl) => `
                  <div class="md-card-inner p-3.5 text-sm leading-relaxed border-l-2" style="border-left-color: var(--md-primary);">
                    ${esc(cl.text)}
                  </div>
                `).join("")}
                ${entries.map((/** @type {any} */ e) => `
                  <div class="md-card-inner p-3.5 space-y-1">
                    <div class="font-bold text-sm" style="color: var(--md-tertiary);">${esc(e.title)}</div>
                    <div class="text-sm leading-relaxed opacity-90">${esc(e.body)}</div>
                  </div>
                `).join("")}
                ${(!clues.length && !entries.length && !boardNodes.length) ? '<div class="md-body-sm py-3">No handouts or clues revealed yet.</div>' : ""}
              </div>
            </div>
          </aside>
        </div>
        `}
      </div>
    `;
  }

  function paint() {
    if (!mountedRoot) return;
    const sync = /** @type {any} */ (window).SR5TableSync;
    const st = sync && typeof sync.getStatus === "function" ? sync.getStatus() : null;
    const transportLabel = st?.lanStatus === "connected"
      ? "TIER C // LAN RELAY"
      : (st?.rtcStatus === "connected" ? "TIER B // WEBRTC" : "TIER A // LOCAL");
    mountedRoot.innerHTML = renderHtml(currentProjected || collectAndProjectCurrentState(), {
      connected: true,
      transportLabel
    });
  }

  /**
   * Monterar Second-Screen Player HUD i helskärm och lyssnar live på SR5TableSync.
   * @param {HTMLElement} [targetEl]
   */
  function mount(targetEl) {
    mountedRoot = targetEl || document.body;
    const sync = /** @type {any} */ (window).SR5TableSync;
    const proto = /** @type {any} */ (window).SR5TableSyncProtocol;

    const urlSession = getSessionFromUrl();
    if (sync) {
      if (urlSession) sync.setSessionId(urlSession);
      sync.setRole("table");
      if (unsubscribeSync) unsubscribeSync();
      unsubscribeSync = sync.subscribe((/** @type {any} */ env) => {
        if (!proto) return;
        const applied = proto.applyIncomingEvent(currentProjected || collectAndProjectCurrentState(), env);
        if (applied.applied) {
          currentProjected = applied.state;
          paint();
        }
      });
    }

    currentProjected = collectAndProjectCurrentState();
    document.title = "Sixth World Nexus // Table Mode";
    paint();

    if (sync && proto) {
      sync.send(proto.MESSAGE_TYPES.PING, { requestSnapshot: true });
    }
  }

  function unmount() {
    if (unsubscribeSync) {
      unsubscribeSync();
      unsubscribeSync = null;
    }
    mountedRoot = null;
  }

  return {
    isTableModeUrl,
    getSessionFromUrl,
    projectPlayerSafeState,
    collectAndProjectCurrentState,
    setMapOverlayFilter,
    setActiveView,
    getActiveView,
    renderHtml,
    mount,
    unmount
  };
})();
