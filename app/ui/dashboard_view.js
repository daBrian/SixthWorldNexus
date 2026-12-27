/**
 * SIXTH WORLD NEXUS UI - NIVÅ 2.2: APPLICATION DASHBOARD & ONBOARDING
 * Central landing page: Recent runners, legality audit, recent views,
 * active GM missions/encounters, Player vs. GM quick cards & First-Run tips.
 * 100% Offline (file:///), M3 Design System v2, zero dice rollers.
 */
window.SR5Dashboard = (function() {
  const META_KEY = "swn_dashboard_meta_v1";

  const VIEW_LABELS = {
    dashboard:      "Dashboard",
    builder:        "Character Builder",
    play:           "Play Sheet",
    gm:             "GM Mode",
    run_planner:    "Run Planner",
    group_overview: "Group Overview",
    world_overview: "World Overview"
  };

  let meta = {
    onboardingDismissed: false,
    showProTips: true,
    recentViews: [],
    recentRunners: [],
    recentEvents: []
  };

  function loadMeta() {
    try {
      const raw = localStorage.getItem(META_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          meta = { ...meta, ...parsed };
          if (!Array.isArray(meta.recentViews)) meta.recentViews = [];
          if (!Array.isArray(meta.recentRunners)) meta.recentRunners = [];
          if (!Array.isArray(meta.recentEvents)) meta.recentEvents = [];
        }
      }
    } catch (_) {}
  }

  function saveMeta() {
    try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (_) {}
  }

  loadMeta();

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function safeParseLS(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function recordActivity(view, runnerUid, runnerName) {
    let changed = false;
    const nowTime = new Date().toTimeString().slice(0, 5);

    if (view && view !== "dashboard" && VIEW_LABELS[view]) {
      const prevTop = meta.recentViews[0];
      if (!prevTop || prevTop.id !== view) {
        meta.recentViews = [
          { id: view, label: VIEW_LABELS[view], at: nowTime },
          ...meta.recentViews.filter(v => v.id !== view)
        ].slice(0, 6);
        changed = true;
      }
    }

    if (runnerUid) {
      const prevR = meta.recentRunners[0];
      if (!prevR || prevR.uid !== runnerUid || prevR.name !== runnerName) {
        meta.recentRunners = [
          { uid: runnerUid, name: runnerName || "Unnamed Runner", at: nowTime },
          ...meta.recentRunners.filter(r => r.uid !== runnerUid)
        ].slice(0, 6);
        changed = true;
      }
    }

    if (changed) saveMeta();
  }

  function dismissOnboarding() {
    meta.onboardingDismissed = true;
    saveMeta();
    AppStore.update(() => {});
  }

  function showOnboarding() {
    meta.onboardingDismissed = false;
    saveMeta();
    AppStore.update(() => {});
  }

  function toggleProTips() {
    meta.showProTips = !meta.showProTips;
    saveMeta();
    AppStore.update(() => {});
  }

  function openRunner(uid, targetView) {
    if (uid && AppStore.roster?.[uid]) {
      AppStore.loadFromRoster(uid);
    }
    AppStore.setView(targetView || "play");
  }

  function tryArchetype(key) {
    if (window.AppStore && typeof window.AppStore.loadArchetype === "function") {
      window.AppStore.loadArchetype(key);
      window.AppStore.setView("play");
    }
  }

  function evaluateRosterHealth() {
    const roster = window.AppStore?.roster || {};
    const list = [];
    for (const ch of Object.values(roster)) {
      if (!ch || !ch.uid) continue;
      let errCount = 0;
      let warnCount = 0;
      let ess = null;
      let essDisplay = "?";
      let metaName = ch.metatype || "Human";
      let talName = ch.selectedTalent || "Mundane";
      let karmaRem = 0;
      let nuyenRem = 0;
      try {
        if (window.SR5Calculator) {
          const sh = window.SR5Calculator.compute(ch);
          errCount = sh.legality?.errors?.length || 0;
          warnCount = sh.legality?.warnings?.length || 0;
          ess = typeof sh.essence === "number" ? sh.essence : null;
          essDisplay = window.fmtEssence ? window.fmtEssence(sh) : (ess !== null ? ess.toFixed(2) : "?");
          metaName = sh.metatypeName || metaName;
          talName = sh.talentName || talName;
          karmaRem = Number(sh.budgets?.karma?.remainingKarma ?? 0);
          nuyenRem = Number(sh.budgets?.nuyen?.remaining ?? 0);
        }
      } catch (_) {}
      list.push({
        uid: ch.uid,
        name: ch.name || "Unnamed Runner",
        metatype: metaName,
        talent: talName,
        careerMode: Boolean(ch.careerMode),
        isWhatIfBranch: Boolean(ch.isWhatIfBranch),
        branchOf: ch.branchOf || null,
        branchLabel: ch.branchLabel || "",
        essence: ess,
        essDisplay,
        karmaRem,
        nuyenRem,
        errCount,
        warnCount
      });
    }

    // Sort: recent runners first, then alphabetical
    const recIdx = new Map(meta.recentRunners.map((r, i) => [r.uid, i]));
    list.sort((a, b) => {
      const ia = recIdx.has(a.uid) ? recIdx.get(a.uid) : 999;
      const ib = recIdx.has(b.uid) ? recIdx.get(b.uid) : 999;
      if (ia !== ib) return ia - ib;
      return a.name.localeCompare(b.name);
    });
    return list;
  }

  function collectCampaignSnapshot() {
    const gmActive = safeParseLS("chummernext_gm_active_v1") || window.SR5GMOverwatch?.getState?.() || {};
    const combatants = Array.isArray(gmActive.combatants) ? gmActive.combatants : [];
    const missionsRaw = safeParseLS("chummernext_gm_missions_v1");
    const lsMissions = Array.isArray(missionsRaw) ? missionsRaw : (Array.isArray(missionsRaw?.missions) ? missionsRaw.missions : []);
    const missions = lsMissions.length > 0
      ? lsMissions
      : (window.SR5GMMissionBriefing?.getMissions?.() || []);
    const dtRaw = safeParseLS("chummernext_campaign_downtime_v1");
    const projects = Array.isArray(dtRaw?.projects) ? dtRaw.projects : (Array.isArray(dtRaw?.tests) ? dtRaw.tests : []);
    const encounters = safeParseLS("chummernext_gm_encounters_v1") || {};

    return {
      combatTurn: Number(gmActive.combatTurn || 1),
      combatPass: Number(gmActive.currentPass || 1),
      combatantCount: combatants.length,
      npcCount: combatants.filter(c => c && c.type !== "PC").length,
      missionsCount: missions.length,
      latestMissions: missions.slice(0, 3),
      projectsCount: projects.length,
      activeProjects: projects.filter(p => p && !p.completed).slice(0, 3),
      encounterCount: Object.keys(encounters).length
    };
  }

  function render(state, sheet) {
    const activeUid = state?.uid || "";
    const rosterList = evaluateRosterHealth();
    const illegalRunners = rosterList.filter(r => r.errCount > 0);
    const camp = collectCampaignSnapshot();
    const fmtNuyen = window.SR5UiPrimitives?.formatNuyen || (v => `${Number(v || 0).toLocaleString()}¥`);

    return `
      <div class="space-y-5">
        <!-- HERO / FIRST-RUN EXPERIENCE BANNER -->
        ${!meta.onboardingDismissed ? `
          <section class="md-card p-5 space-y-4" style="border-left: 3px solid var(--md-primary);">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="space-y-1.5">
                <img src="app/assets/brand/Banner.svg" alt="Shadowrun 5e" style="height: 36px; width: auto; object-fit: contain; filter: drop-shadow(0 0 8px rgba(176, 132, 255, 0.28));" />
                <h1 class="md-headline">Shadowrun 5e Character &amp; GM Tool</h1>
                <p class="md-body-sm max-w-3xl">
                  Offline character builder, play sheet, and GM tools. Press <b class="mono">Ctrl+K</b> to search rules, runners, or tools.
                </p>
              </div>
              <button type="button" onclick="SR5Dashboard.dismissOnboarding()" class="md-btn-outlined py-1 px-3 text-xs shrink-0">Hide Welcome</button>
            </div>

            <div class="swn-grid-3 text-xs">
              <div class="md-card-inner p-3.5 space-y-1.5">
                <div class="font-bold" style="color: var(--md-primary);">1. Try a Ready Runner (1 Click)</div>
                <div class="md-body-sm">Open a 100% legal runner directly in <b>Play Sheet</b> to test damage, Edge, and dice pools first.</div>
                <div class="pt-1 flex flex-wrap gap-1.5">
                  <button type="button" onclick="SR5Dashboard.tryArchetype('samurai')" class="md-btn-filled py-1 px-2.5 text-xs">Samurai</button>
                  <button type="button" onclick="SR5Dashboard.tryArchetype('decker')" class="md-btn-tonal py-1 px-2.5 text-xs">Decker</button>
                  <button type="button" onclick="SR5Dashboard.tryArchetype('mage')" class="md-btn-tonal py-1 px-2.5 text-xs">Mage</button>
                  <button type="button" onclick="SR5Dashboard.tryArchetype('rigger')" class="md-btn-tonal py-1 px-2.5 text-xs">Rigger</button>
                </div>
              </div>
              <div class="md-card-inner p-3.5 space-y-1.5">
                <div class="font-bold" style="color: var(--md-tertiary);">2. Build New Runner</div>
                <div class="md-body-sm">Launch <b>Character Builder</b> with Standard Priority (A&ndash;E) preselected, or switch to Sum-to-Ten / Point Buy / Life Modules.</div>
                <div class="pt-1 flex flex-wrap gap-1.5">
                  <button type="button" onclick="AppStore.newBlankRunner()" class="md-btn-filled py-1 px-3 text-xs">+ Build New Runner</button>
                  <button type="button" onclick="SR5RulesModal.openGuide()" class="md-btn-outlined py-1 px-2.5 text-xs">Player Guide</button>
                </div>
              </div>
              <div class="md-card-inner p-3.5 space-y-1.5">
                <div class="font-bold" style="color: var(--md-secondary);">3. Import .chum5 / .swn.json</div>
                <div class="md-body-sm">Bring in an existing Chummer5 character or a Nexus backup file without overwriting your roster.</div>
                <div class="pt-1 flex flex-wrap gap-1.5">
                  <label class="md-btn-tonal py-1 px-3 text-xs cursor-pointer">
                    <span>Import Runner File</span>
                    <input type="file" accept=".json,.swn.json,.chum5,.xml" onchange="SR5SharePacks.importRunnerFile(this)" class="hidden" />
                  </label>
                  <button type="button" onclick="SR5SyncBackup.open()" class="md-btn-outlined py-1 px-2.5 text-xs">Backup &amp; Sync</button>
                </div>
              </div>
            </div>
          </section>
        ` : `
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 class="md-headline">Dashboard</h1>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="SR5CommandPalette.open()" class="md-btn-tonal py-1.5 px-3 text-xs">Search (Ctrl+K)</button>
              <button type="button" onclick="SR5Dashboard.showOnboarding()" class="md-btn-text py-1 px-2.5 text-xs">Show Guide</button>
            </div>
          </div>
        `}

        <!-- QUICK ROLE CARDS: PLAYER VS. GM -->
        <div class="swn-grid-2">
          <!-- PLAYER WORKSPACE CARD -->
          <section class="md-card p-4 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2 min-w-0">
                <h2 class="md-title truncate">${esc(state?.name || "Unnamed Runner")}</h2>
                <span class="swn-status-tag ${state?.careerMode ? "swn-status-ok" : "swn-status-warn"} mono">${state?.careerMode ? "CAREER" : "CHARGEN"}</span>
                ${state?.isWhatIfBranch ? '<span class="swn-status-tag swn-status-warn mono">WHAT-IF BRANCH</span>' : ""}
              </div>
              <div class="flex flex-wrap items-center gap-1.5 mono text-xs">
                <span class="md-badge-secondary px-2 py-0.5">${esc(sheet?.metatypeName || "Human")} | ${esc(sheet?.talentName || "Mundane")}</span>
                <span class="md-badge-primary px-2 py-0.5 font-bold">ESS ${window.fmtEssence ? window.fmtEssence(sheet) : (typeof sheet?.essence === 'number' ? sheet.essence.toFixed(2) : '?')}</span>
                <span class="md-badge-tertiary px-2 py-0.5 font-bold">${fmtNuyen(sheet?.budgets?.nuyen?.remaining || 0)}</span>
                <span class="md-badge-secondary px-2 py-0.5 font-bold">${Number(sheet?.budgets?.karma?.remainingKarma ?? 0)} K</span>
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t md-divider">
              <div class="flex flex-wrap gap-1.5">
                <button type="button" onclick="AppStore.setView('play')" class="md-btn-filled py-1 px-3.5 text-xs">Open Play Sheet</button>
                <button type="button" onclick="AppStore.setView('builder')" class="md-btn-tonal py-1 px-3 text-xs">Edit in Builder</button>
              </div>
              <div class="flex flex-wrap gap-1.5">
                ${state?.isWhatIfBranch
                  ? `<button type="button" onclick="SR5BranchCompare.openCompare('${esc(state.uid).replace(/'/g, "\\'")}')" class="md-btn-tonal py-1 px-2.5 text-xs">Compare with Main</button>`
                  : `<button type="button" onclick="SR5BranchCompare.openCreateBranch('${esc(state?.uid || "").replace(/'/g, "\\'")}')" class="md-btn-outlined py-1 px-2.5 text-xs">What-If Fork</button>`}
                <button type="button" onclick="SR5PrintSheet.openPreview()" class="md-btn-outlined py-1 px-2.5 text-xs">Print PDF</button>
                <button type="button" onclick="SR5SyncBackup.open()" class="md-btn-outlined py-1 px-2.5 text-xs">Sync / Backup</button>
              </div>
            </div>
          </section>

          <!-- GM WORKSPACE CARD (PROGRESSIVE DISCLOSURE: COLLAPSED IN PLAYER PROFILE) -->
          ${(window.AppStore?.getWorkspaceProfile?.() === "gm") ? `
          <section class="md-card p-4 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2 min-w-0">
                <h2 class="md-title">GM Tools</h2>
                <span class="swn-status-tag swn-status-neutral mono">Turn #${camp.combatTurn} // Pass #${camp.combatPass}</span>
              </div>
              <div class="flex flex-wrap items-center gap-1.5 mono text-xs">
                <span class="md-badge-primary px-2 py-0.5 font-bold">${camp.combatantCount} Combatants</span>
                <span class="md-badge-tertiary px-2 py-0.5 font-bold">${camp.missionsCount} Missions</span>
                <span class="md-badge-secondary px-2 py-0.5">${camp.encounterCount} Encounters</span>
                <span class="md-badge-secondary px-2 py-0.5">${camp.projectsCount} Downtime</span>
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t md-divider">
              <div class="flex flex-wrap gap-1.5">
                <button type="button" onclick="AppStore.setView('gm')" class="md-btn-filled py-1 px-3.5 text-xs">GM Mode</button>
                <button type="button" onclick="AppStore.setView('run_planner')" class="md-btn-tonal py-1 px-3 text-xs">Run Planner</button>
              </div>
              <div class="flex flex-wrap gap-1.5">
                <button type="button" onclick="AppStore.setView('group_overview')" class="md-btn-outlined py-1 px-2.5 text-xs">Group</button>
                <button type="button" onclick="AppStore.setView('world_overview')" class="md-btn-outlined py-1 px-2.5 text-xs">World</button>
                <button type="button" onclick="SR5TableSync.openTableModeWindow()" class="md-btn-outlined py-1 px-2.5 text-xs">Player TV HUD</button>
                <button type="button" onclick="AppStore.setWorkspaceProfile('player')" class="md-btn-text py-1 px-2 text-xs">Hide GM</button>
              </div>
            </div>
          </section>
          ` : `
          <section class="md-card p-4 flex flex-col justify-between gap-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="md-title">Player Workspace Active</h2>
                <p class="md-body-sm mt-0.5">GM Mode, Run Planner, and World tabs are hidden to keep the table clean.</p>
              </div>
              <span class="swn-status-tag swn-status-ok mono">PLAYER</span>
            </div>
            <div class="flex flex-wrap items-center gap-2 pt-2 border-t md-divider">
              <button type="button" onclick="AppStore.setWorkspaceProfile('gm')" class="md-btn-tonal py-1 px-3.5 text-xs">Show GM Tools</button>
              <button type="button" onclick="SR5TableSync.openModal()" class="md-btn-outlined py-1 px-2.5 text-xs">Table Sync</button>
              <button type="button" onclick="SR5RulesModal.open()" class="md-btn-outlined py-1 px-2.5 text-xs">My Usable Actions</button>
            </div>
          </section>
          `}
        </div>

        <!-- MAIN SPLIT: ROSTER & HEALTH (LEFT) + RECENT VIEWS, CAMPAIGN & DISCOVERABILITY (RIGHT) -->
        <div class="swn-split-pane">
          <!-- LEFT COLUMN: ROSTER & UNFINISHED/ILLEGAL RUNNERS -->
          <section class="md-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="md-title">Roster (${rosterList.length})</h2>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                ${illegalRunners.length > 0
                  ? `<span class="swn-status-tag swn-status-danger mono">${illegalRunners.length} Need Attention</span>`
                  : `<span class="swn-status-tag swn-status-ok mono">All Roster Legal</span>`}
                <label class="md-btn-outlined py-1 px-2.5 text-xs cursor-pointer" title="Import single runner (.swn.json or .chum5) without overwriting roster">
                  <span>Import .swn.json</span>
                  <input type="file" accept=".json,.swn.json,.chum5,.xml" onchange="SR5SharePacks.importRunnerFile(this)" class="hidden" />
                </label>
                <select onchange="if(this.value){ SR5Dashboard.tryArchetype(this.value); this.value=''; }" class="md-select py-1 px-2 text-xs" aria-label="Load Built-in Preset">
                  <option value="">+ Load Preset...</option>
                  <option value="samurai">Razor // Street Samurai</option>
                  <option value="decker">ZeroCool // Matrix Decker</option>
                  <option value="mage">Merlin // Combat Mage</option>
                  <option value="rigger">Riggs // Drone Rigger</option>
                </select>
                <button type="button" onclick="AppStore.newBlankRunner()" class="md-btn-tonal py-1 px-3 text-xs">+ New Blank</button>
              </div>
            </div>

            <div class="space-y-2">
              ${rosterList.map(r => {
                const isAct = r.uid === activeUid;
                const safeUid = esc(r.uid).replace(/'/g, "\\'");
                const parentName = (r.isWhatIfBranch && r.branchOf && window.AppStore?.roster?.[r.branchOf]?.name) || "";
                const branchCount = !r.isWhatIfBranch ? rosterList.filter(x => x.isWhatIfBranch && x.branchOf === r.uid).length : 0;
                return `
                  <div class="swn-tactical-row" style="${isAct ? "outline: 1px solid var(--md-primary);" : ""}${r.isWhatIfBranch ? "border-left: 3px solid var(--md-tertiary);" : ""}">
                    <div class="flex-1 space-y-0.5" style="min-width: min(210px, 100%);">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="text-sm font-bold truncate">${esc(r.name)}</span>
                        ${isAct ? '<span class="swn-status-tag swn-status-ok mono">ACTIVE</span>' : ""}
                        ${r.isWhatIfBranch ? '<span class="swn-status-tag swn-status-warn mono">WHAT-IF</span>' : ""}
                        ${branchCount > 0 ? `<span class="swn-status-tag swn-status-neutral mono">${branchCount} Fork${branchCount === 1 ? "" : "s"}</span>` : ""}
                        ${r.errCount > 0
                          ? `<span class="swn-status-tag swn-status-danger mono">${r.errCount} Error${r.errCount === 1 ? "" : "s"}</span>`
                          : (r.warnCount > 0
                            ? `<span class="swn-status-tag swn-status-warn mono">${r.warnCount} Warn</span>`
                            : '<span class="swn-status-tag swn-status-ok mono">LEGAL</span>')}
                      </div>
                      <div class="md-body-sm mono text-xs">
                        ${parentName ? `Fork of ${esc(parentName)} &bull; ` : ""}${esc(r.metatype)} &bull; ${esc(r.talent)} &bull; ESS ${esc(r.essDisplay || (typeof r.essence === 'number' ? r.essence.toFixed(2) : '?'))} &bull; ${fmtNuyen(r.nuyenRem)} &bull; ${r.karmaRem}K
                      </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                      ${r.isWhatIfBranch ? `
                        <button type="button" onclick="SR5BranchCompare.openCompare('${safeUid}')" class="md-btn-tonal py-1 px-2.5 text-xs">Compare</button>
                        <button type="button" onclick="SR5Dashboard.openRunner('${safeUid}', 'builder')" class="md-btn-outlined py-1 px-2.5 text-xs">Build</button>
                        <button type="button" onclick="SR5BranchCompare.discardBranch('${safeUid}')" class="md-btn-text py-1 px-2 text-xs">Discard</button>
                      ` : `
                        <button type="button" onclick="SR5Dashboard.openRunner('${safeUid}', 'play')" class="md-btn-tonal py-1 px-3 text-xs">Play</button>
                        <button type="button" onclick="SR5Dashboard.openRunner('${safeUid}', 'builder')" class="md-btn-outlined py-1 px-2.5 text-xs">Build</button>
                        <button type="button" onclick="SR5BranchCompare.openCreateBranch('${safeUid}')" class="md-btn-outlined py-1 px-2 text-xs" title="Clone as What-If Branch">What-If</button>
                        <button type="button" onclick="SR5SharePacks.exportRunner('${safeUid}')" class="md-btn-text py-1 px-2 text-xs" title="Export single runner (.swn.json)">Export</button>
                      `}
                    </div>
                  </div>
                `;
              }).join("") || (window.SR5UiPrimitives ? window.SR5UiPrimitives.emptyState({
                icon: "+",
                title: "No runners in roster",
                description: "Create a blank runner or load one of the classic archetypes to get started.",
                actionLabel: "+ Create Blank Runner",
                actionOnclick: "AppStore.newBlankRunner()"
              }) : "")}
            </div>
          </section>

          <!-- RIGHT COLUMN: RECENT VIEWS, CAMPAIGN ACTIVITY & POWER-USER DISCOVERABILITY -->
          <aside class="space-y-4">
            <!-- RECENT VIEWS -->
            <details class="swn-hud-fold">
              <summary class="swn-hud-fold-sum">
                <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Recent Views</span></span>
                <span class="swn-fold-meta">${meta.recentViews.length}</span>
              </summary>
              <div class="swn-hud-fold-body">
                ${meta.recentViews.length ? `
                  <div class="flex flex-wrap gap-1.5">
                    ${meta.recentViews.map(v => `
                      <button type="button" onclick="AppStore.setView('${esc(v.id)}')" class="md-chip py-0.5 px-2.5 text-xs">
                        <span>${esc(v.label)}</span>
                        <span class="mono text-[10px] opacity-70">${esc(v.at)}</span>
                      </button>
                    `).join("")}
                  </div>
                ` : '<div class="md-body-sm">Recent views appear here.</div>'}
              </div>
            </details>

            <!-- ACTIVE MISSIONS & DOWNTIME PROJECTS -->
            <div class="md-card p-4 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <span class="md-overline">Active Missions &amp; Projects</span>
                <button type="button" onclick="AppStore.setView('run_planner')" class="md-btn-text py-0 px-2 text-xs">Open Planner &rarr;</button>
              </div>
              ${camp.latestMissions.length ? `
                <div class="space-y-1.5 text-xs">
                  ${camp.latestMissions.map(m => `
                    <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2">
                      <span class="font-semibold truncate">${esc(m.title || m.name || "Untitled Mission")}</span>
                      <span class="swn-status-tag swn-status-neutral mono shrink-0">${esc(m.status || "PREP")}</span>
                    </div>
                  `).join("")}
                </div>
              ` : (window.SR5UiPrimitives ? window.SR5UiPrimitives.emptyState({
                compact: true,
                icon: "M",
                title: "No saved missions yet",
                description: "Draft a Mr. Johnson briefing in Run Planner.",
                actionLabel: "Plan Run",
                actionOnclick: "AppStore.setView('run_planner')"
              }) : "")}

              ${camp.activeProjects.length ? `
                <div class="pt-2 border-t md-divider space-y-1.5 text-xs">
                  <span class="md-overline block text-[10px]">Ongoing Downtime Projects</span>
                  ${camp.activeProjects.map(p => `
                    <div class="md-card-inner px-3 py-1.5 flex items-center justify-between gap-2 mono">
                      <span class="truncate">${esc(p.name || p.title || "Extended Test")}</span>
                      <span style="color: var(--md-primary);">${Number(p.hits || 0)}/${Number(p.threshold || 0)}</span>
                    </div>
                  `).join("")}
                </div>
              ` : ""}
            </div>

            <!-- DISCOVERABILITY: HIDDEN FEATURES & SHORTCUTS -->
            <div class="md-card p-4 space-y-2.5 text-xs">
              <div class="flex items-center justify-between gap-2">
                <span class="md-overline">Tools &amp; Shortcuts</span>
                <button type="button" onclick="SR5Dashboard.toggleProTips()" class="md-btn-text py-0 px-2 text-xs">${meta.showProTips ? "Hide" : "Show"}</button>
              </div>
              ${meta.showProTips ? `
                <div class="space-y-1.5">
                  <button type="button" onclick="SR5SessionZeroWizard.open()" class="swn-tactical-row w-full text-left border-0 cursor-pointer text-inherit">
                    <div><b>Session Zero Wizard</b><div class="md-body-sm">Configure campaign name, date, books, play level &amp; rule preset</div></div>
                    <span class="md-badge-primary px-2 py-0.5 mono text-[10px] font-bold">SETUP</span>
                  </button>
                  <button type="button" onclick="SR5CommandPalette.open()" class="swn-tactical-row w-full text-left border-0 cursor-pointer text-inherit">
                    <div><b>Quick Search</b><div class="md-body-sm">Search rules, gear, runners, and GM notes</div></div>
                    <span class="md-badge-primary px-2 py-0.5 mono text-[10px] font-bold">Ctrl+K</span>
                  </button>
                  <button type="button" onclick="SR5OmniBuilder.openCustomDrugModal()" class="swn-tactical-row w-full text-left border-0 cursor-pointer text-inherit">
                    <div><b>Custom Drug Lab</b><div class="md-body-sm">Combine Chrome Flesh drug components</div></div>
                    <span class="md-badge-tertiary px-2 py-0.5 mono text-[10px] font-bold">CRAFT</span>
                  </button>
                  <button type="button" onclick="SR5CustomItemBuilder.open()" class="swn-tactical-row w-full text-left border-0 cursor-pointer text-inherit">
                    <div><b>Homebrew Items</b><div class="md-body-sm">Add custom weapons, armor, gear, and qualities</div></div>
                    <span class="md-badge-secondary px-2 py-0.5 mono text-[10px] font-bold">CUSTOM</span>
                  </button>
                  <button type="button" onclick="SR5Calculators.open()" class="swn-tactical-row w-full text-left border-0 cursor-pointer text-inherit">
                    <div><b>SR5 Calculators</b><div class="md-body-sm">Grenades, demolitions, healing, barriers, and OS</div></div>
                    <span class="md-badge-secondary px-2 py-0.5 mono text-[10px] font-bold">CALCS</span>
                  </button>
                  <button type="button" onclick="SR5PdfDeepLink.openConfigModal()" class="swn-tactical-row w-full text-left border-0 cursor-pointer text-inherit">
                    <div><b>PDF Rulebook Links</b><div class="md-body-sm">Link your local SR5 PDFs so page citations open directly</div></div>
                    <span class="md-badge-secondary px-2 py-0.5 mono text-[10px] font-bold">PDF</span>
                  </button>
                  <button type="button" onclick="SR5TableSync.openModal()" class="swn-tactical-row w-full text-left border-0 cursor-pointer text-inherit">
                    <div><b>Live Table Sync &amp; Second Screen</b><div class="md-body-sm">Launch a spoiler-free Player TV HUD or sync devices over local LAN</div></div>
                    <span class="md-badge-primary px-2 py-0.5 mono text-[10px] font-bold">SYNC</span>
                  </button>
                  ${window.SR5PwaManager?.canInstall?.() ? `
                    <button type="button" onclick="SR5PwaManager.promptInstall()" class="swn-tactical-row w-full text-left border-0 cursor-pointer text-inherit">
                      <div><b>Install Offline App</b><div class="md-body-sm">Add Sixth World Nexus to your home screen for offline use</div></div>
                      <span class="md-badge-primary px-2 py-0.5 mono text-[10px] font-bold">PWA</span>
                    </button>
                  ` : ""}
                  ${window.SR5PwaManager?.getStatus?.()?.updateAvailable ? `
                    <button type="button" onclick="SR5PwaManager.applyUpdate()" class="swn-tactical-row w-full text-left border-0 cursor-pointer text-inherit">
                      <div><b>Offline Update Ready</b><div class="md-body-sm">Reload to activate the newly cached release</div></div>
                      <span class="md-badge-tertiary px-2 py-0.5 mono text-[10px] font-bold">UPDATE</span>
                    </button>
                  ` : ""}
                </div>
              ` : '<div class="md-body-sm">Hidden. Click Show for shortcuts and tools.</div>'}
            </div>
          </aside>
        </div>

        <footer class="border-t md-divider pt-3 text-[11px] md-body-sm opacity-75 leading-relaxed">
          Sixth World Nexus is an unofficial, non-commercial fan project not affiliated with or endorsed by The Topps Company, Inc. or Catalyst Game Labs. Shadowrun is a registered trademark of The Topps Company, Inc. Licensed under GNU GPL v3.0 (item catalog derived from Chummer5a v5.226.0).
        </footer>
      </div>
    `;
  }

  return {
    render,
    recordActivity,
    dismissOnboarding,
    showOnboarding,
    toggleProTips,
    openRunner,
    tryArchetype
  };
})();
