/**
 * SIXTH WORLD NEXUS UI - FAS 2B (2.3): LEADERSHIP COMMAND & TACTICAL DIRECT ENGINE (SR5 pp. 141-142)
 * Automatiserar Face/Leader-stridsbuffar (Direct, Command, Rally, Inspire) med deterministisk
 * highest_only-stacking och automatisk återställning per handling eller stridsrunda.
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5LeadershipCommand = (function() {
  function getActionsMap() {
    const rows = window.SR5Registry?.getCollection?.("reference_tables", "leadershipActions", true) || [];
    const map = {};
    for (const r of rows) {
      const key = r.code || r.id;
      map[key] = { ...r, id: key };
    }
    return map;
  }

  /** @type {Array<{ id: string, leaderName: string, targetId: string, targetName: string, action: string, netHits: number, stackingGroup: string, resolutionPolicy: string, resetScope: string }>} */
  let activeBuffs = [];
  let formState = { action: "direct", targetId: "active_runner", netHits: 2 };

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function rerender() {
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  /**
   * Applicerar en Leadership-buff (fail-closed vid ogiltig handling eller netHits <= 0).
   */
  function applyBuff(opts) {
    const o = opts || {};
    const actDef = getActionsMap()[String(o.action || "").toLowerCase()];
    if (!actDef) {
      return { ok: false, error: "Unknown Leadership action (must be direct, command, rally, or inspire)." };
    }
    const hits = Number(o.netHits);
    if (!Number.isFinite(hits) || !Number.isInteger(hits) || hits <= 0) {
      return { ok: false, error: "Net hits must be a positive integer." };
    }
    const targetId = String(o.targetId || "").trim();
    if (!targetId) {
      return { ok: false, error: "Target ID is required." };
    }

    const buff = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      leaderName: String(o.leaderName || "Leader").trim() || "Leader",
      targetId,
      targetName: String(o.targetName || targetId).trim() || targetId,
      action: actDef.id,
      netHits: hits,
      stackingGroup: actDef.stackingGroup,
      resolutionPolicy: actDef.resolutionPolicy,
      resetScope: actDef.resetScope
    };
    activeBuffs.push(buff);
    return { ok: true, buff };
  }

  /**
   * Beräknar effektiva modifierare för en måltavla enligt highest_only-policyn.
   */
  function getTargetModifiers(targetId) {
    const tid = String(targetId || "");
    let actionPoolBonus = 0;
    let initBonus = 0;
    let composureBonus = 0;
    const sources = [];

    for (const b of activeBuffs) {
      if (b.targetId !== tid) continue;
      sources.push(b);
      if (b.stackingGroup === "leadership_bonus") {
        if (b.netHits > actionPoolBonus) actionPoolBonus = b.netHits;
      } else if (b.stackingGroup === "leadership_rally") {
        if (b.netHits > initBonus) initBonus = b.netHits;
      } else if (b.stackingGroup === "leadership_inspire") {
        if (b.netHits > composureBonus) composureBonus = b.netHits;
      }
    }

    return { actionPoolBonus, initBonus, composureBonus, sources };
  }

  /**
   * Förbrukar alla action-scope-buffar (Direct/Command) för angiven måltavla.
   */
  function consumeActionBuffs(targetId) {
    const tid = String(targetId || "");
    activeBuffs = activeBuffs.filter(b => !(b.targetId === tid && b.resetScope === "action"));
  }

  /**
   * Rensar alla stridsrundebuffar (Rally/Inspire) när GM stegar till Next Turn.
   */
  function onCombatTurnAdvance() {
    activeBuffs = activeBuffs.filter(b => b.resetScope !== "combat_turn");
  }

  function clearAll() {
    activeBuffs = [];
    rerender();
  }

  function removeBuff(buffId) {
    activeBuffs = activeBuffs.filter(b => b.id !== buffId);
    rerender();
  }

  function setFormField(key, val) {
    if (key === "netHits") {
      formState.netHits = Math.max(1, Math.min(12, parseInt(String(val), 10) || 1));
    } else if (key === "action" && getActionsMap()[val]) {
      formState.action = val;
    } else if (key === "targetId") {
      formState.targetId = String(val || "active_runner");
    }
    rerender();
  }

  function submitQuickBuff(leaderName, targetName) {
    const res = applyBuff({
      leaderName: leaderName || window.AppStore?.state?.name || "Leader",
      targetId: formState.targetId || "active_runner",
      targetName: targetName || formState.targetId || "Active Runner",
      action: formState.action,
      netHits: formState.netHits
    });
    if (res.ok && formState.action === "rally" && window.SR5GMOverwatch) {
      const gmSt = window.SR5GMOverwatch.getState?.();
      const hit = gmSt?.combatants?.find(c => String(c.id) === String(formState.targetId));
      if (hit && typeof window.SR5GMOverwatch.setInit === "function") {
        window.SR5GMOverwatch.setInit(hit.id, Number(hit.initScore || 0) + res.buff.netHits);
        return;
      }
    }
    rerender();
  }

  function consumeAndRender(targetId) {
    consumeActionBuffs(targetId);
    rerender();
  }

  /**
   * Kompakt Leadership-snabblist för både Play Sheet och GM Combat Tracker.
   */
  function renderQuickBar(opts) {
    const o = opts || {};
    const targets = Array.isArray(o.targets) && o.targets.length
      ? o.targets
      : [{ id: "active_runner", name: o.defaultTargetName || "Active Runner" }];
    if (!targets.some(t => String(t.id) === String(formState.targetId))) {
      formState.targetId = String(targets[0].id);
    }
    const chosenTarget = targets.find(t => String(t.id) === String(formState.targetId)) || targets[0];
    const eff = getTargetModifiers(chosenTarget.id);

    return `
      <div class="md-card-inner p-3 space-y-2.5 text-xs mono">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="md-overline block leading-tight">Leadership Command</span>
            <span class="md-body-sm">Highest-only stacking | Auto-clears on Action / Turn</span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            ${eff.actionPoolBonus > 0 ? `<span class="md-badge-primary px-2 py-0.5 font-bold">Direct/Cmd +${eff.actionPoolBonus}d6</span>` : ""}
            ${eff.initBonus > 0 ? `<span class="md-badge-tertiary px-2 py-0.5 font-bold">Rally +${eff.initBonus} Init</span>` : ""}
            ${eff.composureBonus > 0 ? `<span class="md-badge-secondary px-2 py-0.5 font-bold">Inspire +${eff.composureBonus} Comp</span>` : ""}
            ${eff.actionPoolBonus > 0 ? `<button type="button" onclick="SR5LeadershipCommand.consumeAndRender('${esc(chosenTarget.id)}')" class="md-btn-outlined py-0.5 px-2 text-[11px]">Use Action</button>` : ""}
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <select onchange="SR5LeadershipCommand.setFormField('action', this.value)" class="md-select py-1 text-xs">
            ${Object.values(getActionsMap()).map(a => `<option value="${a.id}" ${formState.action === a.id ? "selected" : ""}>${a.label}</option>`).join("")}
          </select>
          <select onchange="SR5LeadershipCommand.setFormField('targetId', this.value)" class="md-select py-1 text-xs flex-1 min-w-[130px]">
            ${targets.map(t => `<option value="${esc(t.id)}" ${String(formState.targetId) === String(t.id) ? "selected" : ""}>${esc(t.name)}</option>`).join("")}
          </select>
          <label class="flex items-center gap-1">
            <span class="md-body-sm">Hits:</span>
            <input type="number" min="1" max="12" value="${formState.netHits}" onchange="SR5LeadershipCommand.setFormField('netHits', this.value)" class="md-input w-14 py-1 text-center font-bold" />
          </label>
          <button type="button" onclick="SR5LeadershipCommand.submitQuickBuff('${esc(o.leaderName || "Leader")}', '${esc(chosenTarget.name)}')" class="md-btn-tonal py-1 px-2.5 text-xs font-bold">Apply</button>
          ${activeBuffs.length > 0 ? `<button type="button" onclick="SR5LeadershipCommand.clearAll()" class="md-btn-outlined py-1 px-2 text-[11px]">Clear</button>` : ""}
        </div>
        ${activeBuffs.length > 0 ? `
          <div class="flex flex-wrap gap-1.5 pt-1 border-t md-divider">
            ${activeBuffs.map(b => `
              <span class="md-card-high px-2 py-1 rounded-lg flex items-center gap-1.5 text-[11px]">
                <b>${esc(b.targetName)}</b>: ${esc(getActionsMap()[b.action]?.label || b.action)} +${b.netHits} (${esc(b.resetScope)})
                <button aria-label="Remove" type="button" onclick="SR5LeadershipCommand.removeBuff('${esc(b.id)}')" class="md-icon-btn w-4 h-4 text-[10px]">X</button>
              </span>
            `).join("")}
          </div>
        ` : ""}
      </div>
    `;
  }

  return {
    get ACTIONS() { return getActionsMap(); },
    applyBuff,
    getTargetModifiers,
    consumeActionBuffs,
    onCombatTurnAdvance,
    clearAll,
    removeBuff,
    setFormField,
    submitQuickBuff,
    consumeAndRender,
    renderQuickBar,
    getActiveBuffs: () => activeBuffs.slice()
  };
})();
