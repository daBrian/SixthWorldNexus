/**
- SIXTH WORLD NEXUS UI - MODULE 5: M3 GM OVERWATCH PRO (v4 - ETAPP E COMPLETE)
- Features:
-  - 3-Pane Widescreen Command Bridge
-  - Expandable Statblock & 291 Critter Powers lookup (from critterpowers.xml) + GM Notes
-  - Save / Load / Delete GM Encounters + Auto-Save active battle to localStorage
 */
window.SR5GMOverwatch = (function() {
  const ACTIVE_GM_KEY = "chummernext_gm_active_v1";
  const ENCOUNTERS_KEY = "chummernext_gm_encounters_v1";

  const DEFAULT_COMBATANTS = [];

  const GM_VIEWS = {
    gm: {
      title: "GM Mode",
      kicker: "ACTIVE TABLETOP COMMAND",
      tabs: [
        { id: "tracker",       label: "Combat Tracker" },
        { id: "secret_matrix", label: "Secret Roll Matrix" },
        { id: "security",      label: "Alert, HTR & G.O.D." },
        { id: "chase",         label: "Chase & Vehicles" },
        { id: "npcs",          label: "NPC Library" }
      ]
    },
    run_planner: {
      title: "Run Planner",
      kicker: "MISSION PREP & BLUEPRINTS",
      tabGroups: [
        { label: "Prep",    ids: ["missions", "locations", "site_map", "hosts"] },
        { label: "Tools",   ids: ["evidence", "security_audit", "audit", "run_gen"] },
        { label: "Wrap-Up", ids: ["debrief"] }
      ],
      tabs: [
        { id: "missions",       label: "Mission Files" },
        { id: "site_map",       label: "Site Map" },
        { id: "locations",      label: "Locations" },
        { id: "hosts",          label: "Matrix Hosts" },
        { id: "evidence",       label: "Evidence Board" },
        { id: "security_audit", label: "B&E & Locks Ref" },
        { id: "audit",          label: "Team Power Audit" },
        { id: "run_gen",        label: "Run Generator" },
        { id: "debrief",        label: "Post-Run Debrief" }
      ]
    },
    group_overview: {
      title: "Group Overview",
      kicker: "TEAM & CAMPAIGN LOGISTICS",
      tabs: [
        { id: "downtime",        label: "Downtime & Extended Tests" },
        { id: "ledger",          label: "Group Fund & Ledger" },
        { id: "safehouse",       label: "Safehouses & Heat" },
        { id: "network",         label: "Contact Network" },
        { id: "player_evidence", label: "Evidence Board" },
        { id: "journal",         label: "Session Journal" }
      ]
    },
    world_overview: {
      title: "World Overview",
      kicker: "SIXTH WORLD INTEL & RULES",
      tabs: [
        { id: "dossiers",  label: "Faction & NPC Dossiers" },
        { id: "wiki",      label: "Shadow Wiki" },
        { id: "chronicle", label: "Chronicle & Memorial" },
        { id: "rules",     label: "Campaign & House Rules" },
        { id: "world_ref", label: "Zones & World Ref" }
      ]
    }
  };

  function getOwnerViewForTab(tabId) {
    for (const [vId, cfg] of Object.entries(GM_VIEWS)) {
      if (cfg.tabs.some(t => t.id === tabId)) return vId;
    }
    return "gm";
  }

  function renderGmCommandStrip(activeTab) {
    const esc = window.escHtml || (v => String(v ?? ""));
    const sec = window.SR5GMSecurityEngine?.getState?.() || null;
    const godAlerts = window.SR5GMSecurityEngine?.getGodAlerts?.() || { converged: [], ticksDue: [] };
    const stageNames = ["0: Green", "1: Suspicious", "2: Active Alert", "3: Lockdown"];
    const stageIdx = Math.max(0, Math.min(3, Number(sec?.stage || 0)));
    const stageBadge = stageIdx >= 2 ? "md-badge-error" : (stageIdx === 1 ? "md-badge-tertiary" : "md-badge-secondary");
    const siteName = sec?.facilityName || "No Site Loaded";
    const siteZone = sec?.zone || "AA";
    const locId = sec?.locationId || "";

    // HTR-status
    let htrLabel = siteZone === "Z" ? "HTR: None (Zone Z)" : "HTR: Standby";
    let htrClass = "md-badge-secondary";
    if (sec?.htrArrived) {
      htrLabel = "HTR: ON SITE";
      htrClass = "md-badge-error";
    } else if (sec?.htrDispatched && siteZone !== "Z") {
      const turns = Math.max(0, Number(sec.htrTurnsLeft || 0));
      const secs = turns * 3;
      const mins = Math.floor(secs / 60);
      const rem = secs % 60;
      htrLabel = `HTR ETA ${mins}m ${String(rem).padStart(2, "0")}s`;
      htrClass = "md-badge-error";
    }

    // G.O.D.-status (högsta dolda OS, 15m tick eller Convergence)
    const deckers = Array.isArray(sec?.godTrackers) ? sec.godTrackers : [];
    const maxOs = deckers.reduce((m, d) => Math.max(m, Number(d?.realOs || 0)), 0);
    const maxCap = deckers.length ? Math.min(...deckers.map(d => Number(d?.threshold || 40))) : 40;
    let godLabel = deckers.length ? `G.O.D. Max OS ${maxOs}/${maxCap}` : "G.O.D.: Idle";
    let godClass = deckers.length && maxOs >= 25 ? "md-badge-tertiary" : "md-badge-secondary";
    if (godAlerts.converged.length > 0) {
      godLabel = `G.O.D. CONVERGED (${godAlerts.converged.length})`;
      godClass = "md-badge-error";
    } else if (godAlerts.ticksDue.length > 0) {
      godLabel = `G.O.D. 15m Tick Due (${godAlerts.ticksDue.length})`;
      godClass = "md-badge-tertiary";
    }

    const siteClick = locId
      ? `SR5GMLocationBuilder.openLocationEditById('${esc(locId)}')`
      : `SR5GMOverwatch.setViewTab('run_planner', 'locations')`;

    return `
      <div class="md-card-inner px-3 py-2 mb-4 flex flex-wrap items-center justify-between gap-2 mono text-xs" data-swn-gm-command-strip="true" style="border-left: 3px solid var(--md-primary);">
        <div class="flex flex-wrap items-center gap-2 min-w-0">
          <span class="md-overline text-[10px]">LIVE CMD</span>
          <button type="button" onclick="${siteClick}" class="md-badge-primary px-2 py-0.5 font-bold border-0 cursor-pointer truncate" style="max-width: 240px;" title="${locId ? 'Edit loaded Location in Run Planner' : 'Open Locations in Run Planner'}">
            ${esc(siteName)} (${esc(siteZone)})
          </button>
          <span class="${stageBadge} px-2 py-0.5 font-bold">Alert ${esc(stageNames[stageIdx])}</span>
          ${window.SR5GMSecurityEngine ? `
            <button type="button" onclick="SR5GMSecurityEngine.escalate()" ${stageIdx >= 3 ? 'disabled' : ''} class="md-btn-error py-0.5 px-2 text-[10px] disabled:opacity-40" title="Escalate facility alert stage by +1">Escalate &rarr;</button>
            ${(stageIdx > 0 || sec?.htrDispatched || sec?.htrArrived) ? `<button type="button" onclick="SR5GMSecurityEngine.resetHtr()" class="md-btn-outlined py-0.5 px-2 text-[10px]" title="Reset Alert Stage to 0 (Green) and stand down HTR">Reset</button>` : ""}
          ` : ""}
          <button type="button" onclick="SR5GMOverwatch.setViewTab('gm', 'security')" class="${htrClass} px-2 py-0.5 font-bold border-0 cursor-pointer" title="Jump to Alert, HTR &amp; G.O.D.">${esc(htrLabel)}</button>
          <button type="button" onclick="SR5GMOverwatch.setViewTab('gm', 'security')" class="${godClass} px-2 py-0.5 font-bold border-0 cursor-pointer" title="Jump to GM Hidden G.O.D. Tracker">${esc(godLabel)}</button>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          ${activeTab !== "security" ? `<button type="button" onclick="SR5GMOverwatch.setViewTab('gm', 'security')" class="md-btn-outlined py-0.5 px-2 text-[10px]">Alert / HTR</button>` : ""}
          <button type="button" onclick="SR5GMOverwatch.setViewTab('run_planner', 'site_map')" class="md-btn-tonal py-0.5 px-2.5 text-[10px] font-bold">Site Map &rarr;</button>
        </div>
      </div>
    `;
  }

  function renderRunPlannerContextBar() {
    const esc = window.escHtml || (v => String(v ?? ""));
    const sec = window.SR5GMSecurityEngine?.getState?.() || null;
    const siteName = sec?.facilityName || "None";
    const siteZone = sec?.zone || "";
    const locId = sec?.locationId || "";
    const activeMission = window.SR5GMMissionBriefing?.getActiveMission?.()
      || (window.SR5GMMissionBriefing?.getMissions?.() || [])[0]
      || null;
    const missionTitle = activeMission?.title || activeMission?.name || "No Active Mission";
    return `
      <div class="md-card-inner px-3 py-1.5 mb-4 flex flex-wrap items-center justify-between gap-2 mono text-[11px]" data-swn-run-planner-context="true">
        <div class="flex flex-wrap items-center gap-2 min-w-0">
          <span class="md-overline text-[10px]">ACTIVE RUN</span>
          <button type="button" onclick="SR5GMOverwatch.setViewTab('run_planner', 'missions')" class="md-badge-secondary px-2 py-0.5 border-0 cursor-pointer truncate" style="max-width: 240px;" title="Open Mission Files">
            Mission: <b>${esc(missionTitle)}</b>
          </button>
          <button type="button" onclick="${locId ? `SR5GMLocationBuilder.openLocationEditById('${esc(locId)}')` : `SR5GMOverwatch.setViewTab('run_planner', 'locations')`}" class="md-badge-primary px-2 py-0.5 border-0 cursor-pointer truncate" style="max-width: 260px;" title="${locId ? 'Edit active Location' : 'Select or create a Location'}">
            Site: <b>${esc(siteName)}</b>${siteZone ? ` (${esc(siteZone)})` : ""}
          </button>
        </div>
        <button type="button" onclick="SR5GMOverwatch.setViewTab('gm', 'tracker')" class="md-btn-outlined py-0.5 px-2 text-[10px]">Live GM Mode &rarr;</button>
      </div>
    `;
  }

  function renderScopedSubNav(viewId, activeTab) {
    const cfg = GM_VIEWS[viewId] || GM_VIEWS.gm;
    const tabMap = new Map(cfg.tabs.map(t => [t.id, t]));
    const renderTabBtn = (t) => `
      <button type="button" role="tab" aria-selected="${activeTab === t.id ? 'true' : 'false'}"
        onclick="SR5GMOverwatch.setViewTab('${viewId}', '${t.id}')"
        class="md-chip ${activeTab === t.id ? 'selected' : ''}">
        ${activeTab === t.id ? '<span>&#10003;</span>' : ''}<span>${t.label}</span>
      </button>
    `;
    const groupAccents = [
      { fg: "var(--md-primary, #7AD4E6)", bg: "rgba(122, 212, 230, 0.14)", border: "rgba(122, 212, 230, 0.45)" },
      { fg: "var(--md-tertiary, #C5B3FF)", bg: "rgba(197, 179, 255, 0.14)", border: "rgba(197, 179, 255, 0.45)" },
      { fg: "#6EE7B7", bg: "rgba(110, 231, 183, 0.14)", border: "rgba(110, 231, 183, 0.45)" }
    ];
    const tabsHtml = Array.isArray(cfg.tabGroups) && cfg.tabGroups.length
      ? cfg.tabGroups.map((grp, gIdx) => {
          const items = grp.ids.map(id => tabMap.get(id)).filter(Boolean);
          const acc = groupAccents[gIdx % groupAccents.length];
          return `
            <span class="flex flex-wrap items-center gap-1.5" data-swn-tab-group="${grp.label.toLowerCase()}" style="padding: 3px 6px; border-radius: 8px; background: rgba(255, 255, 255, 0.025); border: 1px solid var(--md-outline-variant);">
              <span class="mono font-bold uppercase text-[10px]" style="color: ${acc.fg}; background: ${acc.bg}; border: 1px solid ${acc.border}; border-left: 3px solid ${acc.fg}; padding: 2px 7px; border-radius: 5px; letter-spacing: 0.08em;">${grp.label}</span>
              ${items.map(renderTabBtn).join("")}
            </span>
          `;
        }).join("")
      : cfg.tabs.map(renderTabBtn).join("");

    const navCard = `
      <div class="md-card p-2.5 ${viewId === "gm" || viewId === "run_planner" ? "mb-2" : "mb-4"} flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="text-sm font-bold truncate">${cfg.title}</span>
        </div>
        <div class="swn-subtabs flex flex-wrap items-center gap-1.5" role="tablist" aria-label="${cfg.title} Sections">
          ${tabsHtml}
          ${viewId === "gm" ? `
            <button type="button" onclick="SR5TableSync.openModal()" class="md-btn-outlined py-1 px-2.5 text-xs">Table Sync</button>
            <button type="button" onclick="SR5TableSync.openTableModeWindow()" class="md-btn-tonal py-1 px-2.5 text-xs">Player TV HUD</button>
          ` : ""}
        </div>
      </div>
    `;
    if (viewId === "gm") return navCard + renderGmCommandStrip(activeTab);
    if (viewId === "run_planner") return navCard + renderRunPlannerContextBar();
    return navCard;
  }

  function renderWorldRefPanel() {
    const zones = [
      { z: "AAA", name: "Corporate Enclave / High-Sec", htr: "1–3 min (Instant Drone/Spirit)", pat: "PR 5–6 Elite CorpSec", sin: "R5–6 Mandatory", note: "Extraterritoriality; heavy Matrix Host (R8–12) & active Wards." },
      { z: "AA",  name: "Upscale Downtown / Bellevue",  htr: "2–4 min", pat: "PR 4 SWAT / Knight Errant", sin: "R4–5 Checkpoints", note: "Drones & biometric scanners at most lobbies." },
      { z: "A",   name: "Upper-Middle Commercial",      htr: "4–6 min", pat: "PR 3–4 KE Patrols", sin: "R3–4 Routine", note: "Rapid backup; cameras on main thoroughfares." },
      { z: "B",   name: "Middle-Class Suburbs",         htr: "6–10 min", pat: "PR 2–3 Patrol Cars", sin: "R2–3 Spot Checks", note: "Standard response; private neighborhood watches." },
      { z: "C",   name: "Working Class / Industrial",   htr: "10–15 min", pat: "PR 2 Local Beat", sin: "R1–2 Occasional", note: "Heavy industrial spam/noise; gang borders." },
      { z: "D",   name: "Low-Income / Slums",           htr: "20–30 min", pat: "PR 1–2 Rare", sin: "Rarely checked", note: "High street crime; local syndicates enforce own order." },
      { z: "E",   name: "Fringe / Squatting Zones",     htr: "45+ min / Never", pat: "None (Private mercs)", sin: "Not enforced", note: "No reliable municipal Grid (Public Grid / Static Noise)." },
      { z: "Z",   name: "Barrens (Redmond / Puyallup)", htr: "Never (No-Go Zone)", pat: "Gangs & Paracritters", sin: "Lawless", note: "Static zones (-2 to -6 Noise), polluted Background Count." }
    ];
    return `
      <div class="space-y-5">
        <div class="md-card p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="md-overline">Seattle &amp; Sprawl Security Reference</span>
              <h2 class="md-headline">Security Zones (AAA &ndash; Z) &amp; HTR Response</h2>
            </div>
            <span class="md-badge-secondary px-2.5 py-1 mono text-xs font-semibold">SR5 Core p. 351</span>
          </div>
          <div class="overflow-x-auto">
            <table class="md-table w-full text-left text-xs mono">
              <thead>
                <tr>
                  <th>Zone</th><th>District Profile</th><th>HTR ETA</th><th>Patrols</th><th>SIN Check</th><th>GM Notes</th>
                </tr>
              </thead>
              <tbody>
                ${zones.map(r => `
                  <tr>
                    <td><span class="${r.z.startsWith('A') ? 'md-badge-error' : (r.z === 'Z' || r.z === 'E' ? 'md-badge-tertiary' : 'md-badge-secondary')} px-2 py-0.5 font-bold">${r.z}</span></td>
                    <td class="font-semibold">${r.name}</td>
                    <td>${r.htr}</td>
                    <td>${r.pat}</td>
                    <td>${r.sin}</td>
                    <td class="md-body-sm" style="font-family: inherit;">${r.note}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="swn-grid-2">
          <div class="md-card p-5 space-y-2.5 text-xs">
            <span class="md-overline">SIN &amp; Legality Quick-Ref</span>
            <div class="md-card-inner p-3 space-y-1">
              <div><b>Fake SIN Verification:</b> Scanner Rating &times; 2 vs Fake SIN Rating (Threshold = Scanner Hits).</div>
              <div><b>Glitch / Fail:</b> Ties = suspicious delay; Scanner wins = <b>SIN Burned</b> + security alert!</div>
              <div><b>Restricted (R):</b> Legal with matching Fake License. <b>Forbidden (F):</b> Illegal everywhere.</div>
            </div>
          </div>
          <div class="md-card p-5 space-y-2.5 text-xs">
            <span class="md-overline">Ambient Noise &amp; Background Count</span>
            <div class="md-card-inner p-3 space-y-1">
              <div><b>Spam / Static Zones:</b> Downtown ads (-1 to -3), Barrens / Underground (-2 to -6), Faraday (-4 to -6).</div>
              <div><b>Background Count:</b> Minor trauma (-1 to -2), Violent crime scene (-3 to -4), Toxic / War zone (-5+).</div>
              <div><b>Astral Wards:</b> Resist intrusion with Force &times; 2; active Foci &amp; Sustained Spells clash on entry.</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  let gmState = {
    subTab: "tracker",
    viewTabs: { gm: "tracker", run_planner: "missions", group_overview: "downtime", world_overview: "dossiers" },
    combatTurn: 1,
    currentPass: 1,
    critterSearch: "",
    selectedForce: 6,
    customName: "",
    customInit: 15,
    customPool: 12,
    hostRating: 6,
    encounterName: "",
    env: { noise: 2, bgCount: 0 },
    combatants: JSON.parse(JSON.stringify(DEFAULT_COMBATANTS))
  };

  let savedEncounters = {};

  function loadStorage() {
    try {
      const rawAct = localStorage.getItem(ACTIVE_GM_KEY);
      if (rawAct) {
        const parsed = JSON.parse(rawAct);
        if (parsed && Array.isArray(parsed.combatants)) gmState = { ...gmState, ...parsed };
      }
      const rawEnc = localStorage.getItem(ENCOUNTERS_KEY);
      if (rawEnc) savedEncounters = JSON.parse(rawEnc) || {};
    } catch (_) {}
  }

  function saveStorage() {
    try {
      localStorage.setItem(ACTIVE_GM_KEY, JSON.stringify(gmState));
      localStorage.setItem(ENCOUNTERS_KEY, JSON.stringify(savedEncounters));
    } catch (err) { console.warn("GM storage warning:", err); }
  }

  loadStorage();

  function rerender() {
    saveStorage();
    if (window.SR5TableSync && window.SR5TableSync.getStatus?.().role === "gm") {
      window.SR5TableSync.broadcastGmSnapshot();
    }
    AppStore.update(() => {});
  }

  function evalSimpleArithmetic(expr) {
    const tokens = String(expr || "").match(/\d+(?:\.\d+)?|[+\-*/()]/g) || [];
    let pos = 0;
    function parseExpr() {
      let left = parseTerm();
      while (tokens[pos] === "+" || tokens[pos] === "-") {
        const op = tokens[pos++];
        const right = parseTerm();
        left = op === "+" ? (left + right) : (left - right);
      }
      return left;
    }
    function parseTerm() {
      let left = parseFactor();
      while (tokens[pos] === "*" || tokens[pos] === "/") {
        const op = tokens[pos++];
        const right = parseFactor();
        left = op === "*" ? (left * right) : (right === 0 ? 0 : (left / right));
      }
      return left;
    }
    function parseFactor() {
      const tok = tokens[pos++];
      if (tok === "(") {
        const val = parseExpr();
        if (tokens[pos] === ")") pos++;
        return val;
      }
      if (tok === "-") return -parseFactor();
      if (tok === "+") return parseFactor();
      const num = parseFloat(tok);
      return Number.isFinite(num) ? num : 0;
    }
    const res = parseExpr();
    return Number.isFinite(res) ? res : 0;
  }

  function resolveCritterStat(val, force) {
    if (typeof val === "number") return val;
    if (!val) return force;
    const s = String(val).toUpperCase().replace(/\bF\b/g, String(force));
    const clean = s.replace(/[^0-9.+\-*/() ]/g, "").trim();
    if (!clean) return force;
    return Math.max(1, Math.floor(evalSimpleArithmetic(clean)));
  }

  function extractCritterPowers(cr, registry) {
    const rawList = cr.powers?.power ? registry.ensureArray(cr.powers.power) : [];
    return rawList.map(p => {
      const baseName = typeof p === "object" ? String(p._val || p.name || "") : String(p || "");
      const extra = (typeof p === "object" && p.select) ? ` (${p.select})` : "";
      const pDef = registry.getByName("critterpowers", "powers", baseName);
      return {
        name: baseName + extra,
        type: pDef?.type || "--",
        action: pDef?.action || "Auto",
        range: pDef?.range || "--",
        duration: pDef?.duration || "--",
        source: pDef ? `${pDef.source || 'SR5'} p.${pDef.page || '?'}` : ""
      };
    }).filter(x => x.name);
  }

  function renderView(viewId, state, sheet) {
    const vKey = GM_VIEWS[viewId] ? viewId : "gm";
    gmState.viewTabs = gmState.viewTabs || { gm: "tracker", run_planner: "missions", group_overview: "downtime", world_overview: "dossiers" };
    const cfg = GM_VIEWS[vKey];
    let subTab = gmState.viewTabs[vKey] || cfg.tabs[0].id;
    if (!cfg.tabs.some(t => t.id === subTab)) subTab = cfg.tabs[0].id;
    gmState.subTab = subTab;

    const subNavHtml = renderScopedSubNav(vKey, subTab);

    if (subTab === "triplane" && window.SR5GMPro) return subNavHtml + window.SR5GMPro.renderTriPlane(gmState);
    if (subTab === "audit" && window.SR5GMPro) return subNavHtml + window.SR5GMPro.renderTeamAudit();
    if (subTab === "npcs" && window.SR5GMPro) return subNavHtml + window.SR5GMPro.renderNpcLibrary();
    if (subTab === "rules" && window.SR5CampaignRules) return subNavHtml + window.SR5CampaignRules.renderPanel();
    if (subTab === "security" && window.SR5GMSecurityEngine) return subNavHtml + window.SR5GMSecurityEngine.renderPanel(gmState);
    if (subTab === "chase" && window.SR5GMChaseTracker) return subNavHtml + window.SR5GMChaseTracker.renderPanel(gmState);
    if (subTab === "locations" && window.SR5GMLocationBuilder) return subNavHtml + window.SR5GMLocationBuilder.renderPanel(gmState);
    if (subTab === "hosts" && window.SR5GMHostBuilder) return subNavHtml + window.SR5GMHostBuilder.renderPanel(gmState);
    if (subTab === "dossiers" && window.SR5GMDossiers) return subNavHtml + window.SR5GMDossiers.renderPanel(gmState);
    if (subTab === "missions" && window.SR5GMMissionBriefing) return subNavHtml + window.SR5GMMissionBriefing.renderPanel(gmState);
    if (subTab === "site_map" && window.SR5GMMissionBriefing) return subNavHtml + window.SR5GMMissionBriefing.renderSiteMapPanel(gmState);
    if (subTab === "network" && window.SR5CampaignContactsMap) return subNavHtml + window.SR5CampaignContactsMap.renderPanel();
    if (subTab === "downtime" && window.SR5CampaignDowntime) return subNavHtml + window.SR5CampaignDowntime.renderPanel();
    if (subTab === "ledger" && window.SR5CampaignLedger) return subNavHtml + window.SR5CampaignLedger.renderPanel();
    if (subTab === "journal" && window.SR5CampaignJournal) return subNavHtml + window.SR5CampaignJournal.renderPanel();
    if (subTab === "secret_matrix" && window.SR5GMSecretMatrix) return subNavHtml + window.SR5GMSecretMatrix.renderPanel();
    if (subTab === "security_audit") {
      const a = window.SR5SecurityCheckpointAudit ? window.SR5SecurityCheckpointAudit.renderPanel() : "";
      const b = window.SR5BreachingToolkit ? window.SR5BreachingToolkit.renderPanel() : "";
      return subNavHtml + `<div class="space-y-4">${a}${b}</div>`;
    }
    if (subTab === "evidence" && window.SR5EvidenceBoard) return subNavHtml + window.SR5EvidenceBoard.renderPanel({ mode: "gm" });
    if (subTab === "player_evidence" && window.SR5EvidenceBoard) return subNavHtml + window.SR5EvidenceBoard.renderPanel({ mode: "player" });
    if (subTab === "debrief" && window.SR5PostRunDebrief) return subNavHtml + window.SR5PostRunDebrief.renderPanel();
    if (subTab === "safehouse" && window.SR5LifestyleAdvanced) return subNavHtml + window.SR5LifestyleAdvanced.renderPanel();
    if (subTab === "wiki" && window.SR5CampaignWiki) return subNavHtml + window.SR5CampaignWiki.renderPanel();
    if (subTab === "chronicle" && window.SR5CampaignChronicle) return subNavHtml + window.SR5CampaignChronicle.renderPanel();
    if (subTab === "run_gen") {
      return subNavHtml + `<div class="w-full">${window.SR5RunGenerator ? window.SR5RunGenerator.renderPanel() : '<div class="md-card p-5 md-body-sm">Run Generator not loaded.</div>'}</div>`;
    }
    if (subTab === "world_ref") return subNavHtml + renderWorldRefPanel();

    return renderTrackerBody(subNavHtml);
  }

  function render(state, sheet) {
    return renderView("gm", state, sheet);
  }

  function renderTrackerBody(subNavHtml) {
    const planeFilter = gmState.planeFilter || "all";
    const allSorted = [...gmState.combatants].sort((a, b) => b.initScore - a.initScore);
    const planeCounts = { all: allSorted.length, meatspace: 0, astral: 0, matrix: 0 };
    allSorted.forEach(c => {
      const p = c.plane === "astral" || c.plane === "matrix" ? c.plane : "meatspace";
      planeCounts[p] += 1;
    });
    const sorted = planeFilter === "all"
      ? allSorted
      : allSorted.filter(c => (c.plane === "astral" || c.plane === "matrix" ? c.plane : "meatspace") === planeFilter);
    const allCritters = window.SR5Registry.getCollection("critters", "metatypes");
    const q = gmState.critterSearch.toLowerCase();
    const critCat = gmState.critterCat || "";
    const filteredCritters = (q || critCat)
      ? allCritters.filter(c => {
          const hay = (c.name + " " + (c.category || "")).toLowerCase();
          if (critCat && critCat !== "all" && !hay.includes(critCat)) return false;
          if (q && !hay.includes(q)) return false;
          return true;
        }).slice(0, 10)
      : [];
    const hr = gmState.hostRating;
    const hostASDF = { attack: hr, sleaze: hr + 1, dataProc: hr + 2, firewall: hr + 3 };
    const encKeys = Object.keys(savedEncounters);
    const envVis = Number(gmState.env.visibility || 0);
    const envLight = Number(gmState.env.light || 0);
    const envWind = Number(gmState.env.wind || 0);
    const envCombatTotal = envVis + envLight + envWind;

    return `
      ${subNavHtml}
      <div class="flex flex-col xl:flex-row gap-5 items-start">
        <!-- PANE 1 (FLUID): UNIFIED TRI-PLANE COMBAT & INITIATIVE TRACKER -->
        <section class="flex-1 min-w-0 w-full md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
            <div>
              <span class="md-overline">Combat Tracker</span>
              <h2 class="md-headline">Turn ${gmState.combatTurn} // Pass ${gmState.currentPass}</h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <!-- NIVA3A_SYNC_ALL_ROSTER_BTN -->
              <button onclick="SR5GMOverwatch.syncActiveRunner()" class="md-btn-outlined">+ Sync Sheet</button>
              <button onclick="SR5GMOverwatch.syncAllRosterPCs()" class="md-btn-tonal">+ Sync All PCs</button>
              <button onclick="SR5GMOverwatch.nextPass()" class="md-btn-filled">Next Pass (-10)</button>
              <button onclick="SR5GMOverwatch.newCombatTurn()" class="md-btn-tonal">Next Turn (#${gmState.combatTurn + 1})</button>
              <button type="button" onclick="SR5PrintSheet?.openGmEncounterCard?.()" class="md-btn-outlined" title="Print 1-page A4 GM Encounter Card (Location, Map, Host &amp; NPCs)">A4 Encounter Card</button>
              <button onclick="SR5GMOverwatch.resetCombat()" class="md-btn-outlined">Reset Turn #1</button>
              <button onclick="SR5GMOverwatch.clearNPCs()" class="md-btn-outlined">Clear NPCs</button>
              <button onclick="SR5GMOverwatch.clearAllCombatants()" class="md-btn-error">Clear All</button>
            </div>
          </div>

          <!-- F-06: PERSISTENT ALERT LEVEL & HTR ETA BAR ON COMBAT TRACKER -->
          ${(() => {
            const sec = window.SR5GMSecurityEngine?.getState?.();
            if (!sec) return "";
            const stageNames = ["ALL CLEAR", "SUSPICIOUS", "PASSIVE ALERT", "ACTIVE ALERT", "LOCKDOWN / HTR"];
            const stIdx = Math.max(0, Math.min(4, Number(sec.alertStage || 0)));
            if (stIdx === 0 && !sec.htrDispatched && !sec.htrArrived) return "";
            const turns = Math.max(0, Number(sec.htrTurnsLeft || 0));
            const secs = turns * 3;
            const etaTxt = sec.htrArrived ? "HTR ON SITE" : (sec.htrDispatched ? `HTR ETA: ${turns}T (${Math.floor(secs / 60)}m ${secs % 60}s)` : `Zone ${sec.zone || "?"} Standby`);
            const badgeCls = (stIdx >= 3 || sec.htrArrived) ? "md-badge-error" : "md-badge-tertiary";
            return `
              <div class="${badgeCls} px-3 py-2 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs mono">
                <div class="flex flex-wrap items-center gap-2 font-bold">
                  <span>ALERT L${stIdx}: ${stageNames[stIdx]}</span>
                  <span>|</span>
                  <span>${etaTxt}</span>
                </div>
                <div class="flex items-center gap-1.5">
                  ${stIdx < 3 ? `<button type="button" onclick="SR5GMSecurityEngine.setStage(${stIdx + 1})" class="md-btn-outlined py-0.5 px-2 text-[11px]">Escalate &rarr;</button>` : ""}
                  <button type="button" onclick="SR5GMOverwatch.setGmSubTab('security')" class="md-btn-outlined py-0.5 px-2 text-[11px]">Security &amp; HTR</button>
                </div>
              </div>
            `;
          })()}

          <!-- v2.4: COMPACT G.O.D. CONVERGENCE / 15m TICK ALERT BANNER (ONLY SHOWN WHEN TRIGGERED) -->
          ${(() => {
            const ga = window.SR5GMSecurityEngine?.getGodAlerts?.();
            if (!ga || (ga.converged.length === 0 && ga.ticksDue.length === 0)) return "";
            const isConv = ga.converged.length > 0;
            const msg = isConv
              ? `G.O.D. CONVERGENCE: ${ga.converged.map((g) => `${g.name} (${g.realOs}/${g.threshold} OS)`).join(", ")}`
              : `G.O.D. 15m +2d6 Tick Due: ${ga.ticksDue.map((g) => g.name).join(", ")}`;
            return `
              <div class="${isConv ? "md-badge-error" : "md-badge-tertiary"} px-3 py-2 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs mono" data-swn-god-alert="true">
                <span class="font-bold">${(window.escHtml || (v => String(v ?? "")))(msg)}</span>
                <button type="button" onclick="SR5GMOverwatch.setGmSubTab('security')" class="md-btn-outlined py-0.5 px-2 text-[11px]">Open G.O.D. Panel &rarr;</button>
              </div>
            `;
          })()}

          <!-- UNIFIED PLANE FILTER BAR (MERGES COMBAT TRACKER & TRI-PLANE) -->
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by Plane">
              ${[
                { id: "all",       label: `All (${planeCounts.all})` },
                { id: "meatspace", label: `Meat (${planeCounts.meatspace})` },
                { id: "astral",    label: `Astral (${planeCounts.astral})` },
                { id: "matrix",    label: `Matrix (${planeCounts.matrix})` }
              ].map(pl => `
                <button type="button" onclick="SR5GMOverwatch.setPlaneFilter('${pl.id}')" class="md-chip py-0 px-2.5 text-xs ${planeFilter === pl.id ? 'selected' : ''}" style="height:26px;">
                  ${pl.label}
                </button>
              `).join("")}
            </div>
            <div class="flex flex-wrap items-center gap-1.5 mono text-[11px]">
              ${gmState.env.noise > 0 ? `<span class="md-badge-primary px-2 py-0.5">Noise -${gmState.env.noise}</span>` : ''}
              ${gmState.env.bgCount > 0 ? `<span class="md-badge-tertiary px-2 py-0.5">BG -${gmState.env.bgCount}</span>` : ''}
              ${envCombatTotal < 0 ? `<span class="md-badge-error px-2 py-0.5">Env ${envCombatTotal}d6</span>` : ''}
            </div>
          </div>

          <!-- END OF COMBAT TURN TRACKER (v2.3 — 5 standing vertical cards, live-synced to combatants & Security Engine) -->
          ${(() => {
            const liveSteps = getEndOfTurnChecklist();
            const doneCnt = liveSteps.filter((st) => st.checked).length;
            const alertCnt = liveSteps.filter((st) => st.affected.length > 0 && !st.checked).length;
            return `
              <div class="md-card-inner p-3.5 space-y-3 text-xs" data-swn-eot-checklist="true">
                <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b md-divider">
                  <div class="flex items-center gap-2">
                    <span class="md-overline text-xs font-bold">End of Turn #${gmState.combatTurn}</span>
                    ${alertCnt > 0 ? `<span class="md-badge-tertiary px-2 py-0.5 mono text-[11px] font-bold">${alertCnt} Active</span>` : `<span class="md-badge-secondary px-2 py-0.5 mono text-[11px]">All Clear</span>`}
                    <span class="mono text-[11px] opacity-75">${doneCnt}/${liveSteps.length} Done</span>
                  </div>
                  <div class="flex flex-wrap items-center gap-1.5">
                    ${doneCnt > 0 ? `<button type="button" onclick="SR5GMOverwatch.resetEotChecklist()" class="md-btn-outlined py-1 px-2.5 text-xs">Reset Checks</button>` : ""}
                    <button type="button" onclick="SR5GMOverwatch.clearEndOfTurnStates(); SR5GMOverwatch.resetEotChecklist(); SR5GMOverwatch.newCombatTurn();" class="md-btn-filled py-1 px-3 text-xs">Clear States &amp; Start Turn #${gmState.combatTurn + 1} &rarr;</button>
                  </div>
                </div>
                <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px;">
                  ${liveSteps.map((st, idx) => {
                    const hasFlag = st.affected.length > 0 && !st.checked;
                    const topBorder = st.checked ? "var(--md-primary)" : (hasFlag ? "var(--md-tertiary)" : "var(--md-outline-variant)");
                    return `
                      <div class="p-3 rounded-lg flex flex-col justify-between gap-2.5" title="${(window.escHtml || (v => String(v ?? "")))(st.hint)}" style="min-height:144px; background:var(--md-surface-container-low); border:1px solid var(--md-outline-variant); border-top:3px solid ${topBorder};">
                        <div class="space-y-1.5">
                          <div class="flex items-center justify-between gap-2 mono text-[10px] opacity-75">
                            <span class="whitespace-nowrap shrink-0 font-bold">STEP ${idx + 1}</span>
                            <span class="whitespace-nowrap truncate">${st.ref}</span>
                          </div>
                          <div class="text-[13px] font-bold leading-tight ${st.checked ? "line-through opacity-55" : ""}">${st.label}</div>
                        </div>
                        <div class="flex-1 flex flex-col justify-center mono text-[11px] leading-snug">
                          ${st.affected.length > 0
                            ? `<div style="color:var(--md-tertiary); font-weight:700;">${(window.escHtml || (v => String(v ?? "")))(st.affected.join(" · "))}</div>`
                            : `<div class="opacity-50">No active flags</div>`}
                        </div>
                        <div class="pt-2 border-t md-divider flex items-center justify-between gap-1.5">
                          <label class="flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold">
                            <input type="checkbox" ${st.checked ? "checked" : ""} onchange="SR5GMOverwatch.toggleEotStep('${st.id}')" />
                            <span>${st.checked ? "Done" : "Check"}</span>
                          </label>
                          ${st.actionHtml || ""}
                        </div>
                      </div>
                    `;
                  }).join("")}
                </div>
              </div>
            `;
          })()}

          <!-- 3-LANE TRI-PLANE OVERVIEW STRIP (MEATSPACE | ASTRAL | MATRIX) -->
          <datalist id="gm-db-weapons-list">
            ${(window.SR5Registry?.getCollection?.("weapons", "weapons") || []).map(w => `<option value="${escHtml(w.name)}"></option>`).join("")}
          </datalist>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs mono">
            ${[
              { id: "meatspace", label: "MEATSPACE", col: "var(--cp-focus, var(--md-primary))" },
              { id: "astral",    label: "ASTRAL",    col: "var(--md-tertiary)" },
              { id: "matrix",    label: "MATRIX",    col: "var(--cp-struct, var(--md-error))" }
            ].map(lane => {
              const items = allSorted.filter(c => (c.plane === "astral" || c.plane === "matrix" ? c.plane : "meatspace") === lane.id);
              const isActiveLane = planeFilter === lane.id;
              return `
                <div class="md-card-inner p-2.5 space-y-1.5" style="border-top: 2px solid ${lane.col}; ${isActiveLane ? `outline: 1px solid ${lane.col};` : ''}">
                  <button type="button" onclick="SR5GMOverwatch.setPlaneFilter('${isActiveLane ? 'all' : lane.id}')" class="w-full min-h-[24px] flex items-center justify-between bg-transparent border-0 p-0 cursor-pointer text-inherit">
                    <span class="font-bold text-[11px]" style="color: ${lane.col};">${lane.label}</span>
                    <span class="opacity-75 text-[11px]">${items.length}</span>
                  </button>
                  ${items.length ? `
                    <div class="space-y-1">
                      ${items.map(c => `
                        <div class="flex items-center justify-between gap-1.5 text-[11px] ${c.acted || c.initScore <= 0 ? 'opacity-50' : ''}">
                          <span class="truncate">${escHtml(c.name)}</span>
                          <b class="shrink-0" style="color: ${c.type === 'PC' ? 'var(--md-primary)' : 'var(--md-error)'};">${c.initScore}</b>
                        </div>
                      `).join("")}
                    </div>
                  ` : `<div class="opacity-50 text-[11px]">Empty</div>`}
                </div>
              `;
            }).join("")}
          </div>

          <!-- QUICK ADD CUSTOM COMBATANT -->
          ${window.SR5LeadershipCommand ? window.SR5LeadershipCommand.renderQuickBar({
            leaderName: "GM / Team Leader",
            targets: gmState.combatants.map(c => ({ id: String(c.id), name: c.name }))
          }) : ""}
          ${window.SR5GMGruntSquads ? window.SR5GMGruntSquads.renderPanel(gmState.combatants) : ""}
          <div class="md-card-inner p-3 flex flex-wrap items-center gap-2.5 text-xs">
            <span class="md-overline">Quick Add:</span>
            <input type="text" placeholder="Combatant name..." value="${escHtml(gmState.customName)}" oninput="SR5GMOverwatch.setCust('customName', this.value)" class="md-input flex-1 min-w-[140px] py-1.5" />
            <div class="flex items-center gap-1.5 mono">
              <span class="md-body-sm">Init:</span>
              <input type="number" value="${gmState.customInit}" oninput="SR5GMOverwatch.setCust('customInit', this.value)" class="md-input w-16 px-1 py-1 text-center font-bold" />
              <span class="md-body-sm">Pool:</span>
              <input type="number" value="${gmState.customPool}" oninput="SR5GMOverwatch.setCust('customPool', this.value)" class="md-input w-16 px-1 py-1 text-center font-bold" />
            </div>
            <button onclick="SR5GMOverwatch.addCustom('PC')" class="md-btn-tonal py-1.5 px-3">+ PC</button>
            <button onclick="SR5GMOverwatch.addCustom('NPC')" class="md-btn-error py-1.5 px-3">+ NPC</button>
          </div>

          <!-- COMBATANT LIST WITH EXPANDABLE CRITTER POWERS & NOTES -->
          <div class="space-y-2.5">
            ${sorted.map(c => {
              const noPass = c.initScore <= 0;
              const wOff = Number(c.woundOffset || 0);
              const wound = c.ignoreWounds ? 0 : -(Math.floor(Math.max(0, c.physDmg - wOff) / 3) + Math.floor(Math.max(0, c.stunDmg - wOff) / 3));
              const effPool = Math.max(0, c.pool + wound);
              const pwrCount = (c.powers || []).length;

              return `
          <div class="${c.acted || noPass ? 'md-card-inner' : 'md-card-high'} p-3.5 space-y-3 transition" style="${noPass ? 'opacity: 0.45;' : ''}">
            <!-- TOP ROW: INIT BADGE + NAME/STATUS + TOP-RIGHT REMOVE (X) -->
            <div class="flex items-start justify-between gap-2.5">
              <div class="flex items-start gap-2.5 min-w-0 flex-1">
                <div class="${c.type === 'PC' ? 'md-badge-primary' : 'md-badge-error'} px-2.5 py-1.5 text-center mono shrink-0">
                  <div class="text-[10px] font-semibold uppercase opacity-85">${c.type} (S:${c.startInit ?? c.initScore})</div>
                  <input type="number" value="${c.initScore}" onchange="SR5GMOverwatch.setInit(${c.id}, this.value)"
                    class="w-12 bg-transparent text-center font-bold text-lg focus:outline-none" style="color: inherit;" />
                </div>
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-sm font-semibold break-words">${escHtml(c.name)}</span>
                    <select onchange="SR5GMOverwatch.setPlane(${c.id}, this.value)" title="Active Plane (Meatspace / Astral / Matrix)" class="md-select text-[11px] mono font-bold" style="height:26px; padding:0 24px 0 8px; line-height:24px; width:auto;">
                      <option value="meatspace" ${(c.plane || 'meatspace') === 'meatspace' ? 'selected' : ''}>MEAT</option>
                      <option value="astral" ${c.plane === 'astral' ? 'selected' : ''}>ASTRAL</option>
                      <option value="matrix" ${c.plane === 'matrix' ? 'selected' : ''}>MATRIX</option>
                    </select>
                    ${c.fullDef ? '<span class="md-badge-tertiary px-2 py-0.5 text-xs font-semibold">FULL DEF (+WIL)</span>' : ''}
                    ${c.acted ? '<span class="md-badge-secondary px-2 py-0.5 text-xs font-semibold">ACTED</span>' : ''}
                    ${wound < 0 ? `<span class="md-badge-error px-2 py-0.5 text-xs font-semibold mono">WOUND ${wound}d6</span>` : ''}
                    ${(Array.isArray(c.hazards) ? c.hazards : []).map((hid) => {
                      const hz = COMBATANT_HAZARDS.find((h) => h.id === hid);
                      return hz ? `<span class="${hz.cls} px-1.5 py-0.5 text-[10px] font-bold mono uppercase">${formatHazardBadge(c, hz)}</span>` : "";
                    }).join("")}
                  </div>
                  <div class="flex flex-wrap items-center gap-x-3 gap-y-1 md-body-sm mono mt-1.5 text-xs">
                    <span>Pool <b style="color: var(--md-primary);">${effPool}d6</b> <span class="opacity-75">(Base ${c.pool})</span></span>
                    <span>Armor <b style="color: var(--md-tertiary);">${c.armor ?? 0}</b></span>
                    <span>Init <b class="opacity-90">${c.baseInit || '--'}</b></span>
                    ${pwrCount > 0 ? `<span><b>${pwrCount} Powers</b></span>` : ''}
                  </div>
                </div>
              </div>
              <button onclick="SR5GMOverwatch.removeCombatant(${c.id})" title="Remove Combatant" class="md-icon-btn w-8 h-8 text-xs shrink-0">X</button>
            </div>

            <!-- COMPACT WEAPONS PREVIEW ON CARD (auto-hydrerar äldre sparade kombattanter utan weapons[]) -->
            ${(() => {
              if (!Array.isArray(c.weapons)) {
                if (c.type === "PC") {
                  const matchPc = Object.values(AppStore.roster || {}).find(r => r && r.name === c.name)
                    || (AppStore.state?.name === c.name ? AppStore.state : null);
                  if (matchPc && window.SR5Calculator) {
                    c.weapons = extractPcWeapons(window.SR5Calculator.compute(matchPc));
                  }
                } else {
                  c.weapons = inferNpcDefaultWeapons(c.name, c.pool);
                }
              }
              return Array.isArray(c.weapons) && c.weapons.length > 0 ? `
              <div class="flex flex-wrap items-center gap-1.5 mono text-[11px]">
                <span class="md-overline text-[10px]">Weapons:</span>
                ${c.weapons.slice(0, 3).map((w, wIdx) => {
                  const maxA = Number(w.ammoMax || 0);
                  const curA = maxA > 0 ? Math.max(0, Number(w.ammoCur ?? maxA)) : 0;
                  const ammoCtrl = maxA > 0
                    ? `<span class="inline-flex items-center gap-0.5 ml-1 pl-1.5 border-l md-divider">
                        <span style="color:${curA === 0 ? 'var(--md-error)' : 'var(--md-tertiary)'}; font-weight:700;">${curA}/${maxA}</span>
                        <button type="button" onclick="SR5GMOverwatch.modCombatantAmmo(${c.id}, ${wIdx}, -1)" ${curA <= 0 ? 'disabled' : ''} class="md-icon-btn px-1 text-[10px] disabled:opacity-30" style="min-height:20px;height:20px;" title="Fire 1 round">-1</button>
                        ${/bf|fa|sa/i.test(String(w.mode || "")) && maxA >= 3 ? `<button type="button" onclick="SR5GMOverwatch.modCombatantAmmo(${c.id}, ${wIdx}, -3)" ${curA < 3 ? 'disabled' : ''} class="md-icon-btn px-1 text-[10px] disabled:opacity-30" style="min-height:20px;height:20px;" title="Fire 3-round burst">-3</button>` : ""}
                        <button type="button" onclick="SR5GMOverwatch.reloadCombatantAmmo(${c.id}, ${wIdx})" ${curA >= maxA ? 'disabled' : ''} class="md-icon-btn px-1 text-[10px] disabled:opacity-30" style="min-height:20px;height:20px;${curA === 0 ? 'color:var(--md-error);' : ''}" title="Reload magazine (${maxA})" aria-label="Reload">&#8635;</button>
                      </span>`
                    : "";
                  return `
                  <span class="md-card-inner px-2 py-0.5 rounded inline-flex flex-wrap items-center gap-1">
                    <b>${escHtml(w.name)}</b> <span style="color:var(--md-primary);">${Number(w.pool || c.pool || 0)}d6</span> &bull; <span style="color:var(--md-error);">${escHtml(w.dv || "—")}</span> AP ${escHtml(w.ap ?? 0)}${w.mode ? ` &bull; ${escHtml(w.mode)}` : ""}${ammoCtrl}
                  </span>
                `;
                }).join("")}
                ${c.weapons.length > 3 ? `<span class="md-body-sm">+${c.weapons.length - 3} more</span>` : ""}
              </div>
            ` : "";
            })()}

            <!-- ACTION BUTTONS: CLEAN 2x2 GRID ON MOBILE, INLINE ON DESKTOP -->
            <div class="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <button onclick="SR5GMOverwatch.toggleExpand(${c.id})" class="md-btn-outlined py-1.5 px-2.5 w-full sm:w-auto justify-center">${c.expanded ? 'Hide Details' : (pwrCount > 0 ? `Powers (${pwrCount})` : 'Details')}</button>
              <button onclick="SR5GMOverwatch.interrupt(${c.id}, -5, false)" ${c.initScore < 5 ? 'disabled' : ''} class="md-btn-outlined py-1.5 px-2.5 mono w-full sm:w-auto justify-center disabled:opacity-30">-5 Int</button>
              <button onclick="SR5GMOverwatch.interrupt(${c.id}, -10, true)" ${c.initScore < 10 ? 'disabled' : ''} class="md-btn-tonal py-1.5 px-2.5 mono w-full sm:w-auto justify-center disabled:opacity-30">-10 Full Def</button>
              <button onclick="SR5GMOverwatch.toggleActed(${c.id})" class="${c.acted ? 'md-btn-outlined' : 'md-btn-filled'} py-1.5 px-3 w-full sm:w-auto justify-center">${c.acted ? 'Undo' : 'Acted'}</button>
            </div>

            <!-- ELEMENTAL & HAZARD STATUS TOGGLES + LIVE VALUES (v2.3 — live-linked to End of Combat Turn Checklist) -->
            <div class="flex flex-wrap items-center gap-1.5 text-[11px] mono" data-swn-combatant-hazards="true">
              <span class="md-overline text-[10px] mr-0.5">Hazards:</span>
              ${COMBATANT_HAZARDS.map((hz) => {
                const active = Array.isArray(c.hazards) && c.hazards.includes(hz.id);
                const val = getHazardVal(c, hz);
                const valInput = active && hz.hasVal
                  ? `<input type="number" min="1" max="30" value="${val}" onchange="SR5GMOverwatch.setCombatantHazardVal(${c.id}, '${hz.id}', this.value)" title="${hz.valLabel || 'Value'}" class="md-input w-11 py-0 px-1 text-center text-[10px] mono font-bold" style="height:22px;" />`
                  : "";
                return `<span class="inline-flex items-center gap-0.5"><button type="button" onclick="SR5GMOverwatch.toggleCombatantHazard(${c.id}, '${hz.id}')" title="${hz.tip}" class="md-chip py-0 px-2 text-[10px] ${active ? "selected" : ""}" style="height:22px;">${active ? "&#10003; " : ""}${hz.label}</button>${valInput}</span>`;
              }).join("")}
            </div>

            <!-- CONDITION MONITORS: SIDE-BY-SIDE COMPACT GRID -->
            <div class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t md-divider mono text-xs">
              <div class="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 sm:gap-5 w-full sm:w-auto">
                <div class="flex items-center justify-between sm:justify-start gap-2">
                  <span style="color: var(--md-error); font-weight: 600;">${c.isGrunt ? 'Grunt Dmg' : 'Phys'} ${c.physDmg}/${c.maxPhys}</span>
                  <div class="flex items-center gap-1.5">
                    <button onclick="SR5GMOverwatch.modDmg(${c.id}, 'physDmg', 1)" class="md-btn-error gm-dmg-btn">+1P</button>
                    <button onclick="SR5GMOverwatch.modDmg(${c.id}, 'physDmg', -1)" class="md-btn-outlined gm-dmg-btn">-1P</button>
                  </div>
                </div>
                ${!c.isGrunt ? `
                  <div class="flex items-center justify-between sm:justify-start gap-2">
                    <span style="color: var(--md-tertiary); font-weight: 600;">Stun ${c.stunDmg}/${c.maxStun}</span>
                    <div class="flex items-center gap-1.5">
                      <button onclick="SR5GMOverwatch.modDmg(${c.id}, 'stunDmg', 1)" class="md-btn-tonal gm-dmg-btn">+1S</button>
                      <button onclick="SR5GMOverwatch.modDmg(${c.id}, 'stunDmg', -1)" class="md-btn-outlined gm-dmg-btn">-1S</button>
                    </div>
                  </div>
                ` : '<span class="md-body-sm">(SR5 Grunt Rule: Stun &amp; Phys share 1 track)</span>'}
              </div>
              ${c.type === "NPC" ? `
                <button onclick="SR5GMOverwatch.toggleGruntMode(${c.id})" class="md-chip ${c.isGrunt ? 'selected' : ''}" style="height: 28px; padding: 0 10px;">
                  ${c.isGrunt ? 'Grunt (1 Track)' : 'Standard (2 Tracks)'}
                </button>
              ` : ''}
            </div>

            <!-- EXPANDABLE STATBLOCK, CRITTER POWERS & GM NOTES -->
                  ${c.expanded ? `
                    <div class="md-card p-3.5 space-y-3 mt-2">
                      ${c.stats ? `
                        <div class="grid grid-cols-4 sm:grid-cols-8 gap-1.5 text-center mono text-xs">
                          ${Object.entries(c.stats).map(([k, v]) => `<div class="md-card-inner py-1.5"><div class="md-overline">${k}</div><b>${v}</b></div>`).join("")}
                        </div>
                      ` : ''}
                      ${pwrCount > 0 ? `
                        <div class="space-y-1.5">
                          <div class="md-overline">Critter &amp; Spirit Powers</div>
                          <div class="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                            ${c.powers.map(pw => `
                              <div class="md-card-inner px-3 py-1.5 text-xs">
                                <div class="font-semibold" style="color: var(--md-primary);">${escHtml(pw.name)}</div>
                                <div class="md-body-sm mono">Act: ${escHtml(pw.action)} | Type: ${escHtml(pw.type)} | Rng: ${escHtml(pw.range)} | Dur: ${escHtml(pw.duration)} ${pw.source ? '| ' + escHtml(pw.source) : ''}</div>
                              </div>
                            `).join("")}
                          </div>
                        </div>
                      ` : ''}
                      <div class="space-y-1.5">
                        <div class="md-overline">Weapons &amp; Loadout (${(c.weapons || []).length})</div>
                        ${(c.weapons || []).length ? `
                          <div class="grid grid-cols-1 md:grid-cols-2 gap-1.5 mono text-xs">
                            ${c.weapons.map((w, wIdx) => `
                              <div class="md-card-inner px-2.5 py-1.5 flex items-center justify-between gap-2">
                                <div class="min-w-0">
                                  <div class="font-semibold truncate">${escHtml(w.name)}</div>
                                  <div class="text-[11px] opacity-85">Pool <b style="color:var(--md-primary);">${Number(w.pool || c.pool || 0)}d6</b> | DV <b style="color:var(--md-error);">${escHtml(w.dv || "—")}</b> | AP <b>${escHtml(w.ap ?? 0)}</b>${w.mode ? ` | ${escHtml(w.mode)}` : ""}</div>
                                </div>
                                <button type="button" onclick="SR5GMOverwatch.removeCombatantWeapon(${c.id}, ${wIdx})" class="md-icon-btn w-6 h-6 text-[10px] shrink-0" aria-label="Remove weapon">X</button>
                              </div>
                            `).join("")}
                          </div>
                        ` : '<div class="md-body-sm text-xs">No weapons listed yet.</div>'}
                        <div class="flex flex-wrap items-center gap-1.5 mono text-xs">
                          <input id="gm-wep-name-${String(c.id).replace('.', '_')}" list="gm-db-weapons-list" type="text" placeholder="SR5 Weapon (e.g. Ares Alpha)" class="md-input flex-1 min-w-[130px] py-1 px-2 text-xs" />
                          <input id="gm-wep-pool-${String(c.id).replace('.', '_')}" type="number" value="${Number(c.pool || 10)}" class="md-input w-14 py-1 px-1 text-center text-xs" title="Dice Pool" />
                          <input id="gm-wep-dv-${String(c.id).replace('.', '_')}" type="text" value="8P" placeholder="DV" class="md-input w-16 py-1 px-1 text-center text-xs" title="Damage Value" />
                          <input id="gm-wep-ap-${String(c.id).replace('.', '_')}" type="text" value="-1" placeholder="AP" class="md-input w-14 py-1 px-1 text-center text-xs" title="Armor Penetration" />
                          <input id="gm-wep-mode-${String(c.id).replace('.', '_')}" type="text" value="SA" placeholder="Mode" class="md-input w-16 py-1 px-1 text-center text-xs" title="Mode / Reach" />
                          <button type="button" onclick="SR5GMOverwatch.addCombatantWeapon(${c.id})" class="md-btn-tonal py-1 px-2.5 text-xs">+ Weapon</button>
                        </div>
                      </div>
                      <div>
                        <label class="md-overline block mb-1">GM Tactical Notes</label>
                        <input type="text" value="${(c.notes || '').replace(/"/g, '&quot;')}" onchange="SR5GMOverwatch.setNotes(${c.id}, this.value)"
                          placeholder="Add weapons, spells, status effects, or tactical notes..." class="md-input w-full text-xs" />
                      </div>
                    </div>
                  ` : ''}
                </div>
              `;
            }).join("") || '<div class="md-body-sm p-2">Combat list is empty. Sync a PC sheet or spawn enemies from the Encounter Spawner.</div>'}
          </div>
        </section>

        <!-- PANE 2 (MIDDLE-RIGHT): 269 CRITTERS, SPIRITS & GRUNTS SPAWNER -->
        <aside class="w-full xl:w-[370px] 2xl:w-[410px] shrink-0 md-card p-5 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <div>
              <span class="md-overline">Encounter Spawner</span>
              <h3 class="md-title">Critters, Spirits &amp; Grunts</h3>
            </div>
            <div class="flex items-center gap-1.5 mono text-xs">
              <span class="md-body-sm">Force:</span>
              <input type="number" min="1" max="15" value="${gmState.selectedForce}" onchange="SR5GMOverwatch.setForce(this.value)" class="md-input w-16 px-1 py-1 text-center font-bold" />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <button onclick="SR5GMOverwatch.spawnQuickGrunt('Street Ganger (PR 1)', 11, 8, 9, 10)" class="md-card-inner p-2.5 text-left border-0 cursor-pointer hover:brightness-110"><div class="text-xs font-semibold">+ Ganger (PR 1)</div><div class="md-body-sm mono">8d6 | Arm 9</div></button>
            <button onclick="SR5GMOverwatch.spawnQuickGrunt('Syndicate Enforcer (PR 3)', 14, 11, 12, 11)" class="md-card-inner p-2.5 text-left border-0 cursor-pointer hover:brightness-110"><div class="text-xs font-semibold">+ Enforcer (PR 3)</div><div class="md-body-sm mono">11d6 | Arm 12</div></button>
            <button onclick="SR5GMOverwatch.spawnQuickGrunt('KE SWAT Operator (PR 4)', 17, 13, 15, 11)" class="md-card-inner p-2.5 text-left border-0 cursor-pointer hover:brightness-110"><div class="text-xs font-semibold">+ KE SWAT (PR 4)</div><div class="md-body-sm mono">13d6 | Arm 15</div></button>
            <button onclick="SR5GMOverwatch.spawnQuickGrunt('Red Samurai Elite (PR 6)', 23, 17, 18, 12)" class="md-card-inner p-2.5 text-left border-0 cursor-pointer hover:brightness-110"><div class="text-xs font-semibold" style="color: var(--md-error);">+ HTR Elite (PR 6)</div><div class="md-body-sm mono">17d6 | Arm 18</div></button>
          </div>

          <div class="flex flex-wrap gap-1.5">
            ${[
              { id: "spirit",   label: "Spirits" },
              { id: "critter",  label: "Critters" },
              { id: "infected", label: "Infected" },
              { id: "all",      label: "All" }
            ].map(cat => `
              <button type="button" onclick="SR5GMOverwatch.setCritterCat('${critCat === cat.id ? '' : cat.id}')" class="md-chip py-0 px-2 text-[11px] ${critCat === cat.id ? 'selected' : ''}" style="height:24px;">${cat.label}</button>
            `).join("")}
          </div>

          <input type="text" placeholder="Search Critters & Spirits (Fire, Hellhound, Ghoul)..."
            value="${escHtml(gmState.critterSearch)}" oninput="SR5GMOverwatch.searchCritter(this.value)" class="md-search-bar w-full" />

          ${filteredCritters.length > 0 ? `
            <div class="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
              ${filteredCritters.map(cr => {
                const f = gmState.selectedForce;
                const isSp = /spirit|sprite/i.test(cr.category || cr.name) || String(cr.bodmin || "").includes("F");
                const bod = resolveCritterStat(cr.bodmin, f), agi = resolveCritterStat(cr.agimin, f), initB = resolveCritterStat(cr.inimin, f);
                const estPool = isSp ? (agi + f) : (agi + Math.max(3, resolveCritterStat(cr.intmin, f)));
                return `
                  <div class="md-card-inner p-2.5 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <div class="text-xs font-semibold truncate">${escHtml(cr.name)}</div>
                      <div class="md-body-sm mono text-[11px]">BOD ${bod} | AGI ${agi} | ~${estPool}d6</div>
                    </div>
                    <button onclick="SR5GMOverwatch.spawnCritter('${escAttr(cr.id || cr.name)}')" class="md-btn-tonal py-1 px-2.5 text-xs shrink-0">+ Spawn</button>
                  </div>
                `;
              }).join("")}
            </div>
          ` : `<div class="md-body-sm text-xs">Type a name or pick a category above to spawn from ${allCritters.length} critters &amp; spirits.</div>`}
        </aside>

        <!-- PANE 3 (FAR-RIGHT): SAVED ENCOUNTERS, SCENE MODIFIERS & MATRIX HOST -->
        <aside class="w-full xl:w-[300px] 2xl:w-[320px] shrink-0 space-y-4">
          <!-- SAVED ENCOUNTERS MANAGER -->
          <details class="swn-hud-fold">
            <summary class="swn-hud-fold-sum">
              <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Saved Encounters</span></span>
              <span class="swn-fold-meta">${encKeys.length}</span>
            </summary>
            <div class="swn-hud-fold-body space-y-3">
              <div class="flex gap-1.5">
                <input id="gm-enc-name" type="text" placeholder="Encounter name..." value="${escHtml(gmState.encounterName)}" oninput="SR5GMOverwatch.setCust('encounterName', this.value)" class="md-input flex-1 min-w-0 py-1.5 text-xs" />
                <button onclick="SR5GMOverwatch.saveEncounter()" class="md-btn-filled py-1.5 px-3 shrink-0">Save</button>
              </div>
              ${encKeys.length > 0 ? `
                <div class="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  ${encKeys.map((k, eIdx) => `
                    <div class="md-card-inner px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
                      <span class="font-semibold truncate">${escHtml(k)}</span>
                      <div class="flex gap-1 shrink-0">
                        <button onclick="SR5GMOverwatch.loadEncounterByIdx(${eIdx})" class="md-btn-tonal py-0.5 px-2.5 text-xs">Load</button>
                        <button aria-label="Remove" onclick="SR5GMOverwatch.deleteEncounterByIdx(${eIdx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                    </div>
                  `).join("")}
                </div>
              ` : '<div class="md-body-sm">Save your current encounter setup for future sessions.</div>'}
            </div>
          </details>

          <div class="md-card p-5 space-y-3.5">
            <div class="flex items-center justify-between gap-2">
              <div><span class="md-overline">Environment</span><h3 class="md-title">Scene Modifiers</h3></div>
              ${envCombatTotal < 0 ? `<span class="md-badge-error px-2 py-0.5 mono text-xs font-bold">${envCombatTotal}d6</span>` : '<span class="md-badge-primary px-2 py-0.5 mono text-xs font-bold">CLEAR</span>'}
            </div>
            <div class="space-y-2 text-xs">
              <div class="md-card-inner p-2.5 flex items-center justify-between">
                <div><div class="font-semibold">Matrix Noise</div><div class="md-body-sm">Matrix tests</div></div>
                <div class="flex items-center gap-1.5 mono">
                  <button aria-label="Decrease" onclick="SR5GMOverwatch.modEnv('noise', -1)" class="md-icon-btn w-7 h-7">-</button>
                  <span class="w-8 text-center font-bold" style="color: var(--md-primary);">-${gmState.env.noise}</span>
                  <button aria-label="Increase" onclick="SR5GMOverwatch.modEnv('noise', 1)" class="md-icon-btn w-7 h-7">+</button>
                </div>
              </div>
              <div class="md-card-inner p-2.5 flex items-center justify-between">
                <div><div class="font-semibold">Background Count</div><div class="md-body-sm">Magic &amp; Foci</div></div>
                <div class="flex items-center gap-1.5 mono">
                  <button aria-label="Decrease" onclick="SR5GMOverwatch.modEnv('bgCount', -1)" class="md-icon-btn w-7 h-7">-</button>
                  <span class="w-8 text-center font-bold" style="color: var(--md-tertiary);">-${gmState.env.bgCount}</span>
                  <button aria-label="Increase" onclick="SR5GMOverwatch.modEnv('bgCount', 1)" class="md-icon-btn w-7 h-7">+</button>
                </div>
              </div>
              <div class="md-card-inner p-2.5 flex items-center justify-between gap-2">
                <span class="font-semibold">Visibility</span>
                <select onchange="SR5GMOverwatch.setEnvField('visibility', this.value)" class="md-select py-0.5 px-2 text-xs mono">
                  <option value="0" ${envVis === 0 ? 'selected' : ''}>Clear (0)</option>
                  <option value="-1" ${envVis === -1 ? 'selected' : ''}>Light Fog / Rain (-1)</option>
                  <option value="-3" ${envVis === -3 ? 'selected' : ''}>Heavy Fog / Smoke (-3)</option>
                  <option value="-6" ${envVis === -6 ? 'selected' : ''}>Thermal Smoke (-6)</option>
                </select>
              </div>
              <div class="md-card-inner p-2.5 flex items-center justify-between gap-2">
                <span class="font-semibold">Light / Glare</span>
                <select onchange="SR5GMOverwatch.setEnvField('light', this.value)" class="md-select py-0.5 px-2 text-xs mono">
                  <option value="0" ${envLight === 0 ? 'selected' : ''}>Full Light (0)</option>
                  <option value="-1" ${envLight === -1 ? 'selected' : ''}>Partial / Dim (-1)</option>
                  <option value="-3" ${envLight === -3 ? 'selected' : ''}>Dim / Heavy Glare (-3)</option>
                  <option value="-6" ${envLight === -6 ? 'selected' : ''}>Total Darkness (-6)</option>
                </select>
              </div>
              <div class="md-card-inner p-2.5 flex items-center justify-between gap-2">
                <span class="font-semibold">Wind</span>
                <select onchange="SR5GMOverwatch.setEnvField('wind', this.value)" class="md-select py-0.5 px-2 text-xs mono">
                  <option value="0" ${envWind === 0 ? 'selected' : ''}>Calm (0)</option>
                  <option value="-1" ${envWind === -1 ? 'selected' : ''}>Light Breeze (-1)</option>
                  <option value="-3" ${envWind === -3 ? 'selected' : ''}>Moderate Wind (-3)</option>
                  <option value="-6" ${envWind === -6 ? 'selected' : ''}>Strong / Gale (-6)</option>
                </select>
              </div>
            </div>
          </div>

          <div class="md-card p-5 space-y-4">
            <div class="flex items-center justify-between gap-2">
              <div><span class="md-overline">Matrix Host</span><h3 id="gm-host-title" class="md-title">Host &amp; IC (R${hr})</h3></div>
              <input id="gm-host-slider" type="range" min="1" max="12" value="${hr}" oninput="SR5GMOverwatch.previewHostRating(this.value)" onchange="SR5GMOverwatch.setHostRating(this.value)" class="w-24 accent-cyan-400" />
            </div>
            <div id="gm-host-asdf" class="grid grid-cols-4 gap-1.5 text-center mono">
              <div class="md-card-inner p-2"><div class="md-overline">ATK</div><div data-asdf="atk" class="text-base font-bold mt-0.5">${hostASDF.attack}</div></div>
              <div class="md-card-inner p-2"><div class="md-overline">SLZ</div><div data-asdf="slz" class="text-base font-bold mt-0.5">${hostASDF.sleaze}</div></div>
              <div class="md-card-inner p-2"><div class="md-overline">DP</div><div data-asdf="dp" class="text-base font-bold mt-0.5">${hostASDF.dataProc}</div></div>
              <div class="md-card-inner p-2"><div class="md-overline">FW</div><div data-asdf="fw" class="text-base font-bold mt-0.5">${hostASDF.firewall}</div></div>
            </div>
            <div id="gm-host-ic-stats" class="md-card-inner p-3 mono text-xs space-y-1">
              <div>IC Pool (R x 2): <b data-ic="pool" style="color: var(--md-primary);">${hr * 2} DICE</b></div>
              <div>IC Init: <b data-ic="init">${hostASDF.dataProc + hr} + 4d6</b></div>
            </div>
            <button id="gm-host-spawn-btn" onclick="SR5GMOverwatch.spawnHostIC()" class="md-btn-filled w-full py-2.5">+ Spawn Host IC (R${hr})</button>
          </div>
        </aside>
      </div>
    `;
  }

  function setCust(k, v) { gmState[k] = v; }
  function addCustom(type) {
    const ini = parseInt(gmState.customInit, 10) || 12;
    gmState.combatants.push({ id: Date.now() + Math.random(), name: gmState.customName || (type + " Combatant"), type, initScore: ini, startInit: ini, baseInit: "Manual", pool: parseInt(gmState.customPool, 10) || 10, armor: 12, physDmg: 0, maxPhys: 10, stunDmg: 0, maxStun: 10, acted: false, fullDef: false, expanded: false, notes: "", stats: null, powers: [] });
    rerender();
  }
  function extractPcWeapons(sheet) {
    return (sheet?.computedWeapons || []).map(w => {
      const cap = typeof w.ammoCapacity === "number" ? w.ammoCapacity : (parseInt(String(w.ammoCapacity || 0), 10) || 0);
      const cur = typeof w.ammoLoaded === "number" ? w.ammoLoaded : cap;
      return {
        name: w.name || "Weapon",
        pool: Number(w.dicePool || 0),
        dv: String(w.damage || "—"),
        ap: w.ap ?? 0,
        mode: w.mode || (w.reach ? `Reach ${w.reach}` : "Melee"),
        ammoMax: cap,
        ammoCur: cur
      };
    });
  }

  function inferNpcDefaultWeapons(name, pool) {
    const nm = String(name || "").toLowerCase();
    const p = Number(pool || 10);
    if (/red samurai/i.test(nm)) {
      return [
        { name: "Ares Alpha", pool: p, dv: "11P", ap: -2, mode: "SA/BF/FA", ammoMax: 42, ammoCur: 42 },
        { name: "Katana", pool: Math.max(8, p - 1), dv: "9P", ap: -3, mode: "Reach 1", ammoMax: 0, ammoCur: 0 },
        { name: "Ares Predator V", pool: Math.max(6, p - 2), dv: "8P", ap: -1, mode: "SA", ammoMax: 15, ammoCur: 15 }
      ];
    }
    if (/htr|swat|elite/i.test(nm)) {
      return [
        { name: "Ares Alpha", pool: p, dv: "11P", ap: -2, mode: "SA/BF/FA", ammoMax: 42, ammoCur: 42 },
        { name: "Ares Predator V", pool: Math.max(6, p - 2), dv: "8P", ap: -1, mode: "SA", ammoMax: 15, ammoCur: 15 }
      ];
    }
    if (/corp\s*sec|knight errant|lone star|guard|patrol/i.test(nm)) {
      return [
        { name: "Defiance T-250", pool: p, dv: "10P", ap: -1, mode: "SS/SA", ammoMax: 5, ammoCur: 5 },
        { name: "Ares Predator V", pool: Math.max(6, p - 1), dv: "8P", ap: -1, mode: "SA", ammoMax: 15, ammoCur: 15 }
      ];
    }
    if (/ganger|street|thug|go-gang/i.test(nm)) {
      return [
        { name: "Browning Ultra-Power", pool: p, dv: "8P", ap: -1, mode: "SA", ammoMax: 10, ammoCur: 10 },
        { name: "Combat Knife", pool: Math.max(5, p - 1), dv: "6P", ap: -3, mode: "Melee", ammoMax: 0, ammoCur: 0 }
      ];
    }
    if (/host ic|\bic\b/i.test(nm)) {
      return [{ name: "Matrix Attack / IC Payload", pool: p, dv: "Matrix", ap: 0, mode: "Matrix", ammoMax: 0, ammoCur: 0 }];
    }
    return [{ name: "Sidearm / Primary", pool: p, dv: "8P", ap: -1, mode: "SA", ammoMax: 15, ammoCur: 15 }];
  }

  function modCombatantAmmo(id, wIdx, delta) {
    const c = gmState.combatants.find(x => x.id === id);
    const w = c?.weapons?.[wIdx];
    if (!w || !w.ammoMax) return;
    w.ammoCur = Math.max(0, Math.min(Number(w.ammoMax), Number(w.ammoCur ?? w.ammoMax) + Number(delta || 0)));
    rerender();
  }

  function reloadCombatantAmmo(id, wIdx) {
    const c = gmState.combatants.find(x => x.id === id);
    const w = c?.weapons?.[wIdx];
    if (!w || !w.ammoMax) return;
    w.ammoCur = Number(w.ammoMax);
    rerender();
  }

  function addCombatantWeapon(id) {
    const c = gmState.combatants.find(x => x.id === id);
    if (!c) return;
    const key = String(id).replace(".", "_");
    const name = String(document.getElementById(`gm-wep-name-${key}`)?.value || "").trim();
    if (!name) return;
    const pool = parseInt(document.getElementById(`gm-wep-pool-${key}`)?.value, 10) || Number(c.pool || 10);
    const dbWep = window.SR5Registry?.getByName?.("weapons", "weapons", name);
    if (dbWep) {
      const isMelee = String(dbWep.type || "").toLowerCase() === "melee" || (!dbWep.mode && !dbWep.ammo);
      const ammoMax = isMelee ? 0 : (parseInt(String(dbWep.ammo || ""), 10) || 15);
      const dv = window.fmtXmlText ? window.fmtXmlText(dbWep.damage || "8P") : String(dbWep.damage || "8P");
      const mode = isMelee ? (dbWep.reach ? `Reach ${dbWep.reach}` : "Melee") : String(dbWep.mode || "SA");
      c.weapons = Array.isArray(c.weapons) ? c.weapons : [];
      c.weapons.push({ name: dbWep.name, pool, dv, ap: dbWep.ap ?? 0, mode, ammoMax, ammoCur: ammoMax });
      rerender();
      return;
    }
    const dv = String(document.getElementById(`gm-wep-dv-${key}`)?.value || "8P").trim();
    const ap = String(document.getElementById(`gm-wep-ap-${key}`)?.value || "0").trim();
    const mode = String(document.getElementById(`gm-wep-mode-${key}`)?.value || "SA").trim();
    const isMelee = /melee|reach/i.test(mode);
    const ammoMax = isMelee ? 0 : (/fa|bf/i.test(mode) ? 30 : 15);
    c.weapons = Array.isArray(c.weapons) ? c.weapons : [];
    c.weapons.push({ name, pool, dv, ap, mode, ammoMax, ammoCur: ammoMax });
    rerender();
  }

  function removeCombatantWeapon(id, wIdx) {
    const c = gmState.combatants.find(x => x.id === id);
    if (!c || !Array.isArray(c.weapons)) return;
    c.weapons.splice(wIdx, 1);
    rerender();
  }

  function syncAllRosterPCs() {
    const rosterEntries = Object.values(AppStore.roster || {});
    for (const rChar of rosterEntries) {
      if (!rChar || !rChar.metatype) continue;
      if (gmState.combatants.some(x => x.name === rChar.name)) continue;
      const sheet = window.SR5Calculator.compute(rChar);
      const ini = sheet.derived.initiative.score + (sheet.derived.initiative.dice * 3);
      gmState.combatants.push({
        id: Date.now() + Math.random(), name: rChar.name, type: "PC",
        initScore: ini, startInit: ini, baseInit: sheet.derived.initiative.display,
        pool: sheet.computedWeapons[0]?.dicePool || 12, armor: sheet.derived.armor.total,
        physDmg: rChar.damage?.physical || 0, maxPhys: sheet.derived.monitors.maxPhysical,
        stunDmg: rChar.damage?.stun || 0, maxStun: sheet.derived.monitors.maxStun,
        woundOffset: sheet.derived?.biomonitor?.cmThresholdOffset || 0,
        acted: false, fullDef: false, expanded: false, notes: "", stats: null, powers: [],
        weapons: extractPcWeapons(sheet)
      });
    }
    rerender();
  }
  function toggleGruntMode(id) {
    const c = gmState.combatants.find(x => x.id === id);
    if (c) { c.isGrunt = !c.isGrunt; if (c.isGrunt) { c.physDmg += c.stunDmg; c.stunDmg = 0; } rerender(); }
  }
  function syncActiveRunner() {
    const state = AppStore.state, sheet = window.SR5Calculator.compute(state);
    const ini = sheet.derived.initiative.score + (sheet.derived.initiative.dice * 3);
    gmState.combatants.push({ id: Date.now() + Math.random(), name: state.name, type: "PC", initScore: ini, startInit: ini, baseInit: sheet.derived.initiative.display, pool: sheet.computedWeapons[0]?.dicePool || 12, armor: sheet.derived.armor.total, physDmg: state.damage?.physical || 0, maxPhys: sheet.derived.monitors.maxPhysical, stunDmg: state.damage?.stun || 0, maxStun: sheet.derived.monitors.maxStun, acted: false, fullDef: false, expanded: false, notes: "", stats: null, powers: [], weapons: extractPcWeapons(sheet) });
    rerender();
  }
  function setInit(id, val) { const c = gmState.combatants.find(x => x.id === id); if (c) { const v = parseInt(val, 10) || 0; c.initScore = v; if (gmState.currentPass === 1) c.startInit = v; rerender(); } }
  function interrupt(id, cost, isFullDef) { const c = gmState.combatants.find(x => x.id === id); if (c && c.initScore + cost >= 0) { c.initScore += cost; if (isFullDef) c.fullDef = true; rerender(); } }
  function toggleActed(id) { const c = gmState.combatants.find(x => x.id === id); if (c) { c.acted = !c.acted; rerender(); } }
  function toggleExpand(id) { const c = gmState.combatants.find(x => x.id === id); if (c) { c.expanded = !c.expanded; rerender(); } }
  function setNotes(id, val) { const c = gmState.combatants.find(x => x.id === id); if (c) { c.notes = val; saveStorage(); } }
  function removeCombatant(id) { gmState.combatants = gmState.combatants.filter(x => x.id !== id); rerender(); }
  function clearNPCs() { gmState.combatants = gmState.combatants.filter(x => x.type === "PC"); rerender(); }
  function clearAllCombatants() { gmState.combatants = []; gmState.combatTurn = 1; gmState.currentPass = 1; rerender(); }
  function modDmg(id, track, d) { const c = gmState.combatants.find(x => x.id === id); if (c) { c[track] = Math.max(0, c[track] + d); rerender(); } }
  function nextPass() { gmState.currentPass++; gmState.combatants.forEach(c => { c.initScore = Math.max(0, c.initScore - 10); c.acted = false; }); rerender(); }
  function newCombatTurn() {
    gmState.combatTurn++;
    gmState.currentPass = 1;
    gmState.combatants.forEach(c => { c.initScore = c.startInit ?? c.initScore; c.acted = false; c.fullDef = false; });
    if (window.SR5GMSecurityEngine) window.SR5GMSecurityEngine.onCombatTurnAdvance();
    if (window.SR5LeadershipCommand) window.SR5LeadershipCommand.onCombatTurnAdvance();
    if (window.SR5ChemTracker) {
      const triggered = window.SR5ChemTracker.onCombatTurnAdvance() || [];
      if (triggered.length && window.SR5Toast?.info) {
        window.SR5Toast.info(`Toxin Onset: ${triggered.map(t => t.name).join(", ")}`);
      }
    }
    if (window.SR5BiomonitorStatus) {
      const alerts = window.SR5BiomonitorStatus.onCombatTurnAdvance() || [];
      if (alerts.length && window.SR5Toast?.info) {
        window.SR5Toast.info(alerts.join(" | "));
      }
    }
    if (window.SR5MatrixDeckStudio?.launchNextHostIc && window.SR5GMHostBuilder?.getActiveHost) {
      const activeHost = window.SR5GMHostBuilder.getActiveHost();
      if (activeHost && activeHost.autoLaunchIc) {
        const launched = window.SR5MatrixDeckStudio.launchNextHostIc(activeHost);
        if (launched?.launched && window.SR5Toast?.info) {
          window.SR5Toast.info(`Host IC Launched: ${launched.icName}`);
        }
      }
    }
    rerender();
  }
  function resetCombat() { gmState.combatTurn = 1; gmState.currentPass = 1; gmState.combatants.forEach(c => { c.initScore = c.startInit ?? 15; c.acted = false; c.fullDef = false; }); rerender(); }
  function setForce(v) { gmState.selectedForce = Math.max(1, Math.min(15, parseInt(v, 10) || 6)); rerender(); }
  function searchCritter(q) { gmState.critterSearch = q; rerender(); }
  function spawnQuickGrunt(name, initScore, pool, armor, maxPhys, maxStun = 10, isGrunt = false) { gmState.combatants.push({ id: Date.now() + Math.random(), name, type: "NPC", initScore, startInit: initScore, baseInit: "Avg " + initScore, pool, armor, physDmg: 0, maxPhys, stunDmg: 0, maxStun, isGrunt, acted: false, fullDef: false, expanded: false, notes: "", stats: null, powers: [], weapons: inferNpcDefaultWeapons(name, pool) }); rerender(); }
  function spawnHostIC() {
    const r = Math.max(1, Math.min(12, parseInt(gmState.hostRating, 10) || 6));
    const dp = r + 2;
    const pool = r * 2;
    const maxMatrix = 8 + Math.ceil(r / 2);
    spawnQuickGrunt(`Host IC (R${r})`, dp + r + 14, pool, pool, maxMatrix, 0, true);
  }
  function spawnCritter(idOrName) {
    const cr = window.SR5Registry.getById(idOrName) || window.SR5Registry.getByName("critters", "metatypes", idOrName); if (!cr) return;
    const f = gmState.selectedForce;
    const stats = {
      BOD: resolveCritterStat(cr.bodmin, f), AGI: resolveCritterStat(cr.agimin, f),
      REA: resolveCritterStat(cr.reamin, f), STR: resolveCritterStat(cr.strmin, f),
      WIL: resolveCritterStat(cr.wilmin, f), LOG: resolveCritterStat(cr.logmin, f),
      INT: resolveCritterStat(cr.intmin, f), CHA: resolveCritterStat(cr.chamin, f)
    };
    const initBase = resolveCritterStat(cr.inimin, f);
    const isSpirit = /spirit|sprite/i.test(cr.category || cr.name) || String(cr.bodmin || "").includes("F");
    const iniDice = Number(cr.inidice || (isSpirit ? 2 : 1));
    const ini = initBase + Math.floor(iniDice * 3.5);
    const powers = extractCritterPowers(cr, window.SR5Registry);
    gmState.combatants.push({
      id: Date.now() + Math.random(), name: isSpirit ? (cr.name + " (Force " + f + ")") : cr.name, type: "NPC",
      initScore: ini, startInit: ini, baseInit: `${initBase}+${iniDice}d6`, pool: isSpirit ? (stats.AGI + f) : (stats.AGI + Math.max(3, stats.INT)),
      armor: isSpirit ? f * 2 : Number(cr.armor ?? 4),
      physDmg: 0, maxPhys: 8 + Math.ceil(stats.BOD / 2), stunDmg: 0, maxStun: 8 + Math.ceil(stats.WIL / 2),
      acted: false, fullDef: false, expanded: true, notes: `${cr.source || 'SR5'} p.${cr.page || '?'}`, stats, powers
    });
    rerender();
  }
  function saveEncounter() {
    const nm = (gmState.encounterName || "").trim() || ("Encounter " + (Object.keys(savedEncounters).length + 1));
    savedEncounters[nm] = JSON.parse(JSON.stringify({ combatants: gmState.combatants, env: gmState.env, hostRating: gmState.hostRating }));
    gmState.encounterName = "";
    rerender();
  }
  function loadEncounter(name) {
    if (!savedEncounters[name]) return;
    const snap = JSON.parse(JSON.stringify(savedEncounters[name]));
    gmState.combatants = snap.combatants || [];
    gmState.env = snap.env || { noise: 0, bgCount: 0 };
    gmState.hostRating = snap.hostRating || 6;
    gmState.combatTurn = 1;
    gmState.currentPass = 1;
    rerender();
  }
  function deleteEncounter(name) { delete savedEncounters[name]; rerender(); }
  function loadEncounterByIdx(idx) { const k = Object.keys(savedEncounters)[idx]; if (k !== undefined) loadEncounter(k); }
  function deleteEncounterByIdx(idx) { const k = Object.keys(savedEncounters)[idx]; if (k !== undefined) deleteEncounter(k); }
  function modEnv(k, d) { gmState.env[k] = Math.max(0, gmState.env[k] + d); rerender(); }
  function previewHostRating(v) {
    const r = Math.max(1, Math.min(12, parseInt(v, 10) || 6));
    gmState.hostRating = r;
    const t = document.getElementById("gm-host-title");
    if (t) t.textContent = `Host & IC (R${r})`;
    const asdfEl = document.getElementById("gm-host-asdf");
    if (asdfEl) {
      const vals = { atk: r, slz: r + 1, dp: r + 2, fw: r + 3 };
      Object.entries(vals).forEach(([k, val]) => {
        const cell = asdfEl.querySelector(`[data-asdf="${k}"]`);
        if (cell) cell.textContent = String(val);
      });
    }
    const icEl = document.getElementById("gm-host-ic-stats");
    if (icEl) {
      const poolEl = icEl.querySelector('[data-ic="pool"]');
      const initEl = icEl.querySelector('[data-ic="init"]');
      if (poolEl) poolEl.textContent = `${r * 2} DICE`;
      if (initEl) initEl.textContent = `${r + 2 + r} + 4d6`;
    }
    const btn = document.getElementById("gm-host-spawn-btn");
    if (btn) {
      btn.textContent = `+ Spawn Host IC (R${r})`;
    }
  }
  function setHostRating(v) { gmState.hostRating = parseInt(v, 10) || 6; rerender(); }

  function addSyncedCombatant(card) {
    if (!card || !card.name) return;
    const initStr = String(card.init || "10 + 1d6");
    const baseNum = parseInt(initStr, 10) || 10;
    const existingIdx = gmState.combatants.findIndex(c => c.name === card.name && c.type === "PC");
    const entry = {
      id: existingIdx >= 0 ? gmState.combatants[existingIdx].id : Date.now(),
      name: card.name,
      type: "PC",
      initScore: baseNum,
      startInit: baseNum,
      baseInit: initStr,
      pool: Number(card.topPool || 12),
      armor: Number(card.armor ?? 12),
      physDmg: Number(card.tracks?.physDmg ?? 0),
      maxPhys: Number(card.tracks?.physMax ?? 10),
      stunDmg: Number(card.tracks?.stunDmg ?? 0),
      maxStun: Number(card.tracks?.stunMax ?? 10),
      acted: false,
      fullDef: false,
      expanded: false,
      notes: `${card.metatype || "Human"} | ${card.talent || "Mundane"} | ESS ${card.essence ?? 6}`,
      stats: card.attributes || null,
      powers: []
    };
    if (existingIdx >= 0) gmState.combatants[existingIdx] = entry;
    else gmState.combatants.push(entry);
    rerender();
  }

  function getState() { return gmState; }
  function applyLocationEnv(noise, bgCount, hostRating) {
    gmState.env.noise = Math.max(0, Number(noise || 0));
    gmState.env.bgCount = Math.max(0, Number(bgCount || 0));
    gmState.hostRating = Math.max(1, Math.min(12, Number(hostRating || 6)));
    rerender();
  }
  function setViewTab(viewId, tabId) {
    const vKey = GM_VIEWS[viewId] ? viewId : getOwnerViewForTab(tabId);
    gmState.viewTabs = gmState.viewTabs || {};
    gmState.viewTabs[vKey] = tabId;
    gmState.subTab = tabId;
    saveStorage();
    if (window.AppStore && window.AppStore.view !== vKey) {
      window.AppStore.setView(vKey);
    } else {
      rerender();
    }
  }
  function setGmSubTab(t) {
    const target = t || "tracker";
    const ownerView = getOwnerViewForTab(target);
    setViewTab(ownerView, target);
  }
  function setTrackerView(mode) {
    gmState.trackerView = mode === "triplane" ? "triplane" : "list";
    rerender();
  }
  function setPlaneFilter(pf) {
    gmState.planeFilter = ["all", "meatspace", "astral", "matrix"].includes(pf) ? pf : "all";
    rerender();
  }
  function setEnvField(k, v) {
    gmState.env = gmState.env || { noise: 0, bgCount: 0 };
    gmState.env[k] = Number(v || 0);
    rerender();
  }
  function setCritterCat(cat) {
    gmState.critterCat = String(cat || "");
    rerender();
  }
  function setPlane(id, plane) {
    const c = gmState.combatants.find(x => x.id === id);
    if (c) { c.plane = plane; rerender(); }
  }
  function spawnNpcEntry(npc) {
    if (!npc) return null;
    const entry = {
      id: Date.now() + Math.random(),
      name: npc.name || "NPC",
      type: "NPC",
      plane: npc.plane || "meatspace",
      initScore: Number(npc.initScore || 12),
      startInit: Number(npc.initScore || 12),
      baseInit: npc.baseInit || ("Avg " + (npc.initScore || 12)),
      pool: Number(npc.pool || 10),
      armor: Number(npc.armor ?? 12),
      physDmg: 0,
      maxPhys: Number(npc.maxPhys ?? 10),
      stunDmg: 0,
      maxStun: Number(npc.maxStun ?? 10),
      isGrunt: Boolean(npc.isGrunt),
      acted: false,
      fullDef: false,
      expanded: false,
      notes: npc.notes || "",
      stats: null,
      powers: [],
      weapons: Array.isArray(npc.weapons) && npc.weapons.length > 0 ? npc.weapons : inferNpcDefaultWeapons(npc.name, npc.pool)
    };
    gmState.combatants.push(entry);
    rerender();
    return entry;
  }

  const COMBATANT_HAZARDS = [
    { id: "fire",    label: "Fire",    cls: "md-badge-error",    hasVal: true,  defaultVal: 3, valLabel: "Fire DV (2 + turn = 3P turn 1, +1/turn)", fmt: (v) => `Fire ${v}P`, tip: "On Fire (SR5 p. 171): starts at 3P (2 + burn turn) and increases +1 DV each Combat Turn until extinguished." },
    { id: "acid",    label: "Acid",    cls: "md-badge-error",    hasVal: true,  defaultVal: 4, valLabel: "Acid DV (-1 DV & -1 Armor/turn)", fmt: (v) => `Acid ${v}P`, tip: "Acid (SR5 p. 170): reduces Armor by -1 and Acid DV drops by -1 each Combat Turn until washed off or DV reaches 0." },
    { id: "elec",    label: "Elec",    cls: "md-badge-tertiary", hasVal: false, defaultVal: 1, fmt: () => "Elec (-1d6/-5)", tip: "Electricity (SR5 p. 170): -1 dice pool on all actions & -5 Initiative for 1 Combat Turn (electronics take floor(DV/2) Matrix dmg)." },
    { id: "toxin",   label: "Toxin",   cls: "md-badge-tertiary", hasVal: true,  defaultVal: 6, valLabel: "Toxin Effective Power (+1/extra dose)", fmt: (v) => `Toxin P${v}`, tip: "Toxin / Drug (SR5 p. 409): check Speed/Onset interval against Toxin Power (+1 Power per additional dose)." },
    { id: "bleed",   label: "Overflow",cls: "md-badge-error",    hasVal: false, defaultVal: 1, fmt: () => "Overflow (1/BOD min)", tip: "Unstabilized Overflow (SR5 p. 208): takes 1 additional Overflow box every (Body) minutes until stabilized." },
    { id: "sustain", label: "Sustain", cls: "md-badge-primary",  hasVal: true,  defaultVal: 1, valLabel: "Sustained spell count (-2 dice each)", fmt: (v) => `Sustain x${v} (-${v * 2}d6)`, tip: "Sustaining (SR5 p. 282): -2 dice pool per sustained spell; check spirit services and spell durations." }
  ];

  function getHazardVal(c, hz) {
    if (!hz || !hz.hasVal) return 0;
    const raw = c?.hazardMeta?.[hz.id];
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : (hz.defaultVal || 1);
  }

  function formatHazardBadge(c, hz) {
    if (!hz) return "";
    return typeof hz.fmt === "function" ? hz.fmt(getHazardVal(c, hz)) : hz.label;
  }

  function toggleCombatantHazard(id, hazardId) {
    const c = (gmState.combatants || []).find((x) => x && String(x.id) === String(id));
    if (!c) return;
    if (!Array.isArray(c.hazards)) c.hazards = [];
    if (!c.hazardMeta || typeof c.hazardMeta !== "object") c.hazardMeta = {};
    const idx = c.hazards.indexOf(hazardId);
    if (idx >= 0) {
      c.hazards.splice(idx, 1);
    } else {
      c.hazards.push(hazardId);
      const hz = COMBATANT_HAZARDS.find((h) => h.id === hazardId);
      if (hz && hz.hasVal && !c.hazardMeta[hazardId]) c.hazardMeta[hazardId] = hz.defaultVal;
    }
    rerender();
  }

  function setCombatantHazardVal(id, hazardId, val) {
    const c = (gmState.combatants || []).find((x) => x && String(x.id) === String(id));
    if (!c) return;
    if (!c.hazardMeta || typeof c.hazardMeta !== "object") c.hazardMeta = {};
    const n = Math.max(1, Math.min(30, parseInt(val, 10) || 1));
    c.hazardMeta[hazardId] = n;
    rerender();
  }

  const END_OF_TURN_STEPS = [
    { id: "bleed",   label: "Ongoing Damage & Hazards",  ref: "SR5 p. 170, 208", hint: "Fire (+1 DV/turn, p. 171), Acid (-1 DV & -1 Armor/turn, p. 170), Toxin speed (p. 409), and Unstabilized Overflow (1 box / Body min, p. 208)." },
    { id: "sustain", label: "Sustained Spells & Spirits",ref: "SR5 p. 282, 302", hint: "Check spirit services, sustained spell penalties, and expiring durations." },
    { id: "sec",     label: "Security Alert & HTR ETA",  ref: "SR5 p. 352",      hint: "Tick down HTR arrival timer (-1 turn) and check reinforcements." },
    { id: "status",  label: "Clear End-of-Turn States",  ref: "SR5 p. 168, 179", hint: "End Full Defense, 1-turn Electricity penalties, and temporary interrupt effects." },
    { id: "init",    label: "Roll Next Turn Initiative", ref: "SR5 p. 159",      hint: "Advance to Next Turn and re-roll Initiative for all active combatants." }
  ];
  let eotChecked = {};
  let eotOpen = false;
  function setEotOpen(isOpen) {
    eotOpen = Boolean(isOpen);
  }
  function toggleEotStep(id) {
    eotOpen = true;
    eotChecked[id] = !eotChecked[id];
    rerender();
  }
  function resetEotChecklist() {
    eotOpen = true;
    eotChecked = {};
    rerender();
  }
  function tickOngoingHazards() {
    let ticked = 0;
    (gmState.combatants || []).forEach((c) => {
      if (!c || !Array.isArray(c.hazards)) return;
      if (!c.hazardMeta || typeof c.hazardMeta !== "object") c.hazardMeta = {};
      if (c.hazards.includes("fire")) {
        const cur = Number(c.hazardMeta.fire || 3);
        c.hazardMeta.fire = Math.min(30, cur + 1);
        ticked += 1;
      }
      if (c.hazards.includes("acid")) {
        const cur = Number(c.hazardMeta.acid || 4);
        c.armor = Math.max(0, Number(c.armor || 0) - 1);
        if (cur <= 1) {
          c.hazards = c.hazards.filter((h) => h !== "acid");
          delete c.hazardMeta.acid;
        } else {
          c.hazardMeta.acid = cur - 1;
        }
        ticked += 1;
      }
    });
    rerender();
    return ticked;
  }

  function clearEndOfTurnStates() {
    (gmState.combatants || []).forEach((c) => {
      if (!c) return;
      c.fullDef = false;
      if (Array.isArray(c.hazards)) c.hazards = c.hazards.filter((h) => h !== "elec");
    });
    eotOpen = true;
    rerender();
  }
  function getEndOfTurnChecklist() {
    const list = Array.isArray(gmState.combatants) ? gmState.combatants : [];
    const sec = window.SR5GMSecurityEngine?.getState?.() || null;
    const activePc = window.AppStore?.state || null;

    const ongoingHazardIds = ["fire", "acid", "toxin", "bleed"];
    const bleedAffected = [];
    list.forEach((c) => {
      if (!c) return;
      const tags = [];
      const hz = Array.isArray(c.hazards) ? c.hazards : [];
      ongoingHazardIds.forEach((hid) => {
        if (hz.includes(hid)) {
          const def = COMBATANT_HAZARDS.find((h) => h.id === hid);
          if (def) tags.push(formatHazardBadge(c, def));
        }
      });
      if (Number(c.physDmg || 0) >= Number(c.maxPhys || 10)) tags.push("OVERFLOW");
      if (tags.length === 0 && /bleed|fire|burn|acid|toxin|poison|drug|onset/i.test(String(c.notes || ""))) {
        tags.push("Note Hazard");
      }
      if (tags.length > 0) bleedAffected.push(`${c.name} (${tags.join(", ")})`);
    });
    // Synka även aktiva Play Sheet-statusar (SR5BiomonitorStatus) så Play & GM aldrig driver isär
    const pcStatuses = activePc?.combatStatuses || {};
    const pcHzTags = [];
    if (pcStatuses.onFire) pcHzTags.push(`Fire ${2 + Math.max(1, Number(pcStatuses.fireTurns || 1))}P`);
    if (pcStatuses.acid) pcHzTags.push(`Acid T${Math.max(1, Number(pcStatuses.acidTurns || 1))}`);
    if (pcHzTags.length > 0) {
      bleedAffected.push(`${activePc.name || "Active PC"} [Play Sheet: ${pcHzTags.join(", ")}]`);
    }

    const sustainDef = COMBATANT_HAZARDS.find((h) => h.id === "sustain");
    const sustainAffected = list
      .filter((c) => c && (c.plane === "astral" || (Array.isArray(c.hazards) && c.hazards.includes("sustain")) || /sustain|spirit|focus/i.test(String(c.notes || ""))))
      .map((c) => {
        if (Array.isArray(c.hazards) && c.hazards.includes("sustain") && sustainDef) {
          return `${c.name} (${formatHazardBadge(c, sustainDef)})`;
        }
        return `${c.name} (${c.plane === "astral" ? "Astral" : "Magic"})`;
      });
    if (activePc && Number(activePc.sustainedSpells || 0) > 0) {
      sustainAffected.push(`${activePc.name || "Active PC"} (${activePc.sustainedSpells} sustained)`);
    }

    const matrixAffected = list
      .filter((c) => c && c.plane === "matrix")
      .map((c) => `${c.name} (Matrix)`);
    if (activePc && Number(activePc.overwatchScore || 0) > 0) {
      const os = Number(activePc.overwatchScore);
      matrixAffected.push(`${activePc.name || "Active PC"} (OS ${os}/40${os >= 40 ? " CONVERGENCE!" : ""})`);
    }

    const secAffected = [];
    if (sec && (Number(sec.alertStage || 0) > 0 || sec.htrDispatched || sec.htrArrived)) {
      if (sec.htrArrived) secAffected.push("HTR ON SITE");
      else if (sec.htrDispatched) secAffected.push(`HTR ETA ${sec.htrTurnsLeft}T`);
      else secAffected.push(`Alert L${sec.alertStage}`);
    }

    const fullDefList = list.filter((c) => c && (c.fullDef || (Array.isArray(c.hazards) && c.hazards.includes("elec"))));
    const statusAffected = fullDefList.map((c) => {
      const stTags = [];
      if (c.fullDef) stTags.push("Full Def");
      if (Array.isArray(c.hazards) && c.hazards.includes("elec")) stTags.push("Elec");
      return `${c.name} (${stTags.join(", ")})`;
    });
    if (pcStatuses.electricity) {
      statusAffected.push(`${activePc.name || "Active PC"} [Play Sheet: Elec]`);
    }

    const initAffected = list.length > 0 ? [`${list.length} combatant(s) ready for Turn #${gmState.combatTurn + 1}`] : [];

    const hasTickableFireOrAcid = list.some((c) => c && Array.isArray(c.hazards) && (c.hazards.includes("fire") || c.hazards.includes("acid")));
    const byId = {
      bleed: {
        affected: bleedAffected,
        actionHtml: hasTickableFireOrAcid
          ? `<button type="button" onclick="SR5GMOverwatch.tickOngoingHazards()" class="md-btn-outlined py-0 px-1.5 text-[10px]" title="Fire +1 DV, Acid -1 DV &amp; -1 Armor (SR5 p. 170–171)">Tick Fire/Acid</button>`
          : ""
      },
      sustain: { affected: sustainAffected, actionHtml: "" },
      matrix: { affected: matrixAffected, actionHtml: "" },
      sec: {
        affected: secAffected,
        actionHtml: (sec && sec.htrDispatched && !sec.htrArrived && window.SR5GMSecurityEngine?.tickHtr)
          ? `<button type="button" onclick="SR5GMSecurityEngine.tickHtr(-1)" class="md-btn-outlined py-0 px-1.5 text-[10px]">Tick HTR (-1T)</button>`
          : ""
      },
      status: {
        affected: statusAffected,
        actionHtml: fullDefList.length > 0
          ? `<button type="button" onclick="SR5GMOverwatch.clearEndOfTurnStates()" class="md-btn-outlined py-0 px-1.5 text-[10px]">Clear Full Def (${fullDefList.length})</button>`
          : ""
      },
      init: {
        affected: initAffected,
        actionHtml: list.length > 0
          ? `<button type="button" onclick="SR5GMOverwatch.newCombatTurn()" class="md-btn-outlined py-0 px-1.5 text-[10px]">Next Turn &rarr;</button>`
          : ""
      }
    };

    return END_OF_TURN_STEPS.map((s) => ({
      ...s,
      checked: Boolean(eotChecked[s.id]),
      affected: byId[s.id]?.affected || [],
      actionHtml: byId[s.id]?.actionHtml || ""
    }));
  }

  return { getState, save: saveStorage, renderView, setViewTab, setTrackerView, setPlaneFilter, setEnvField, setCritterCat, GM_VIEWS, applyLocationEnv, setGmSubTab, setPlane, spawnNpcEntry, addSyncedCombatant, addCombatantWeapon, removeCombatantWeapon, modCombatantAmmo, reloadCombatantAmmo, render, setCust, addCustom, syncActiveRunner, syncAllRosterPCs, toggleGruntMode, setInit, interrupt, toggleActed, toggleExpand, setNotes, removeCombatant, clearNPCs, clearAllCombatants, modDmg, nextPass, newCombatTurn, resetCombat, setForce, searchCritter, spawnQuickGrunt, spawnHostIC, spawnCritter, saveEncounter, loadEncounterByIdx, deleteEncounterByIdx, modEnv, previewHostRating, setHostRating, toggleCombatantHazard, setCombatantHazardVal, tickOngoingHazards, setEotOpen, toggleEotStep, resetEotChecklist, clearEndOfTurnStates, getEndOfTurnChecklist };
})();