/**
 * SIXTH WORLD NEXUS UI - FAS 2B (2.9): GM GRUNT SQUAD & PROFESSIONAL RATING (PR 0-6) MANAGER (SR5 pp. 378-384)
 * Hanterar fiendegrupper med delad Group Edge Pool (= PR), kopplad Lieutenant,
 * automatiska Morale/Flee-varningar (>= 50% förluster eller Lieutenant utslagen) och 1-klicks mallspawner.
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5GMGruntSquads = (function() {
  function getPresetsMap() {
    const rows = window.SR5Registry?.getCollection?.("reference_tables", "gruntPresets", true) || [];
    const map = {};
    for (const r of rows) {
      const key = r.code || r.id;
      map[key] = { ...r, id: key };
    }
    return map;
  }

  /** @type {Array<{ id: string, name: string, pr: number, groupEdgeMax: number, groupEdgeCurrent: number, lieutenantId: any, memberIds: any[] }>} */
  let squads = [];

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function rerender() {
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function createSquad(opts) {
    const o = opts || {};
    const pr = Math.max(0, Math.min(6, parseInt(String(o.pr ?? 2), 10) || 0));
    const sq = {
      id: `sq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: String(o.name || `Grunt Squad (PR ${pr})`),
      pr,
      groupEdgeMax: pr,
      groupEdgeCurrent: pr,
      lieutenantId: o.lieutenantId ?? null,
      memberIds: Array.isArray(o.memberIds) ? o.memberIds.slice() : []
    };
    squads.push(sq);
    return sq;
  }

  function getSquad(squadId) {
    return squads.find(s => s.id === squadId) || null;
  }

  function spendGroupEdge(squadId, amount) {
    const sq = getSquad(squadId);
    if (!sq) return false;
    const amt = Math.max(1, parseInt(String(amount || 1), 10) || 1);
    sq.groupEdgeCurrent = Math.max(0, sq.groupEdgeCurrent - amt);
    rerender();
    return true;
  }

  function restoreGroupEdge(squadId) {
    const sq = getSquad(squadId);
    if (!sq) return false;
    sq.groupEdgeCurrent = sq.groupEdgeMax;
    rerender();
    return true;
  }

  function removeSquad(squadId) {
    squads = squads.filter(s => s.id !== squadId);
    rerender();
  }

  function isDown(c) {
    if (!c) return true;
    const maxP = Math.max(0, Number(c.maxPhys ?? 10));
    const maxS = Number(c.maxStun ?? 10);
    if (Number(c.physDmg || 0) >= maxP) return true;
    if (!c.isGrunt && maxS > 0 && Number(c.stunDmg || 0) >= maxS) return true;
    return false;
  }

  /**
   * Utvärderar moral enligt SR5 p. 378: varning vid >= 50% förluster eller om Lieutenant slagits ut.
   */
  function evaluateSquadMorale(squadId, combatantsList) {
    const sq = getSquad(squadId);
    if (!sq) return { moraleAlert: false, casualties: 0, total: 0, ltDown: false, reason: "" };
    const list = Array.isArray(combatantsList) ? combatantsList : (window.SR5GMOverwatch?.getState?.()?.combatants || []);
    const byId = new Map(list.map(c => [c.id, c]));

    const total = sq.memberIds.length;
    let casualties = 0;
    for (const mid of sq.memberIds) {
      if (isDown(byId.get(mid))) casualties++;
    }
    const ltObj = sq.lieutenantId !== null ? byId.get(sq.lieutenantId) : null;
    const ltDown = sq.lieutenantId !== null ? isDown(ltObj) : false;

    const halfDown = total > 0 && (casualties * 2 >= total);
    const reasons = [];
    if (halfDown) reasons.push(`>= 50% casualties (${casualties}/${total})`);
    if (ltDown) reasons.push("Lieutenant down");

    return {
      moraleAlert: halfDown || ltDown,
      casualties,
      total,
      ltDown,
      reason: reasons.join(" & ")
    };
  }

  /**
   * Skapar en fördefinierad Grunt-grupp direkt i GM Combat Tracker (delad eller individuell initiativpoäng).
   */
  function spawnPresetSquad(presetId, initMode) {
    const preset = getPresetsMap()[presetId];
    if (!preset || !window.SR5GMOverwatch || typeof window.SR5GMOverwatch.spawnNpcEntry !== "function") {
      return null;
    }
    const shared = initMode !== "individual";
    const memberIds = [];

    for (let i = 1; i <= preset.count; i++) {
      const initScore = shared ? preset.grunt.initScore : Math.max(1, preset.grunt.initScore + ((i % 3) - 1));
      const prevLen = window.SR5GMOverwatch.getState?.()?.combatants?.length || 0;
      const ret = window.SR5GMOverwatch.spawnNpcEntry({
        name: `${preset.grunt.name} #${i}`,
        plane: "meatspace",
        initScore,
        baseInit: shared ? `Shared ${initScore}` : `Indiv ${initScore}`,
        pool: preset.grunt.pool,
        armor: preset.grunt.armor,
        maxPhys: preset.grunt.maxPhys,
        maxStun: 0,
        isGrunt: true,
        notes: `PR ${preset.pr} Grunt`
      });
      const list = window.SR5GMOverwatch.getState?.()?.combatants || [];
      const created = ret || (list.length > prevLen ? list[list.length - 1] : null);
      if (created) memberIds.push(created.id);
    }

    let lieutenantId = null;
    if (preset.lieutenant) {
      const prevLen = window.SR5GMOverwatch.getState?.()?.combatants?.length || 0;
      const retLt = window.SR5GMOverwatch.spawnNpcEntry({
        name: preset.lieutenant.name,
        plane: "meatspace",
        initScore: preset.lieutenant.initScore,
        baseInit: `Lt ${preset.lieutenant.initScore}`,
        pool: preset.lieutenant.pool,
        armor: preset.lieutenant.armor,
        maxPhys: preset.lieutenant.maxPhys,
        maxStun: preset.lieutenant.maxStun,
        isGrunt: false,
        notes: `PR ${preset.pr} Lieutenant`
      });
      const list = window.SR5GMOverwatch.getState?.()?.combatants || [];
      const createdLt = retLt || (list.length > prevLen ? list[list.length - 1] : null);
      if (createdLt) lieutenantId = createdLt.id;
    }

    const sq = createSquad({
      name: preset.label,
      pr: preset.pr,
      lieutenantId,
      memberIds
    });
    rerender();
    return sq;
  }

  function renderPanel(combatantsList) {
    const list = Array.isArray(combatantsList) ? combatantsList : (window.SR5GMOverwatch?.getState?.()?.combatants || []);
    return `
      <div class="md-card-inner p-3.5 space-y-2.5 text-xs mono">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="md-overline block leading-tight">GM Grunt Squads &amp; Professional Rating</span>
            <span class="md-body-sm">Shared Group Edge (= PR) &amp; Automatic Morale / Flee Triggers</span>
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${Object.values(getPresetsMap()).map(p => `
              <button type="button" onclick="SR5GMGruntSquads.spawnPresetSquad('${p.id}', 'shared')" class="md-btn-tonal py-1 px-2 text-[11px]">+${esc(p.grunt.name)} (PR ${p.pr})</button>
            `).join("")}
          </div>
        </div>

        ${squads.length ? `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
            ${squads.map(sq => {
              const m = evaluateSquadMorale(sq.id, list);
              return `
                <div class="md-card-high p-2.5 rounded-xl space-y-1.5">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <b style="color: var(--md-primary);">${esc(sq.name)}</b>
                    <div class="flex flex-wrap items-center gap-1">
                      <span class="md-badge-tertiary px-1.5 py-0.5 text-[10px] font-bold">Edge ${sq.groupEdgeCurrent}/${sq.groupEdgeMax}</span>
                      <button type="button" onclick="SR5GMGruntSquads.spendGroupEdge('${sq.id}', 1)" ${sq.groupEdgeCurrent <= 0 ? "disabled" : ""} class="md-btn-outlined px-1.5 py-0.5 text-[10px] disabled:opacity-40">-1 Edge</button>
                      <button type="button" onclick="SR5GMGruntSquads.restoreGroupEdge('${sq.id}')" class="md-btn-outlined px-1.5 py-0.5 text-[10px]">Reset</button>
                      <button aria-label="Remove" type="button" onclick="SR5GMGruntSquads.removeSquad('${sq.id}')" class="md-icon-btn w-5 h-5 text-[10px]">X</button>
                    </div>
                  </div>
                  <div class="md-body-sm">Casualties: <b>${m.casualties}/${m.total}</b> | Lieutenant: <b>${sq.lieutenantId === null ? "None" : (m.ltDown ? "DOWN" : "Active")}</b></div>
                  ${m.moraleAlert ? `<div class="md-badge-error px-2 py-1 rounded-lg font-bold">MORALE / FLEE CHECK: ${esc(m.reason)}</div>` : ""}
                </div>
              `;
            }).join("")}
          </div>
        ` : '<div class="md-body-sm">No active grunt squads. Use a preset button above to spawn a squad with shared Group Edge.</div>'}
      </div>
    `;
  }

  return {
    get PRESETS() { return getPresetsMap(); },
    createSquad,
    getSquad,
    getSquads: () => squads.slice(),
    spendGroupEdge,
    restoreGroupEdge,
    removeSquad,
    evaluateSquadMorale,
    spawnPresetSquad,
    renderPanel
  };
})();
