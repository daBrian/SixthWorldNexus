/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: DYNAMIC INITIATIVE & INTERRUPT ECONOMY (-5 / -10 HELPER)
 * 100% Offline (file:///), zero external dependencies.
 * Compact single-row Initiative control always visible; named Interrupt buttons expand on demand.
 */
window.SR5InterruptEconomy = (function() {
  let isExpanded = false;
  const initByUid = {};
  const noteByUid = {};
  const budgetByUid = {};

  function ensureBudget(uid) {
    if (!budgetByUid[uid]) {
      budgetByUid[uid] = { freeUsed: false, simpleUsed: 0, complexUsed: false, interruptSpent: 0 };
    }
    return budgetByUid[uid];
  }

  function getActionBudget(state) {
    return { ...ensureBudget(getUid(state)) };
  }

  function toggleFreeAction() {
    const b = ensureBudget(getUid());
    b.freeUsed = !b.freeUsed;
    rerender();
  }

  function spendSimpleAction() {
    const b = ensureBudget(getUid());
    if (b.complexUsed) return;
    b.simpleUsed = b.simpleUsed >= 2 ? 0 : b.simpleUsed + 1;
    rerender();
  }

  function toggleComplexAction() {
    const b = ensureBudget(getUid());
    if (b.simpleUsed > 0 && !b.complexUsed) return;
    b.complexUsed = !b.complexUsed;
    rerender();
  }

  function resetActionBudget() {
    const uid = getUid();
    budgetByUid[uid] = { freeUsed: false, simpleUsed: 0, complexUsed: false, interruptSpent: 0 };
    rerender();
  }

  const INTERRUPTS = [
    { id: "dodge_block", label: "Block / Parry / Dodge", cost: -5, title: "Interrupt (-5 Init): Add Unarmed (Block), Melee skill (Parry), or Gymnastics (Dodge) to Defense against one attack." },
    { id: "hit_dirt", label: "Hit the Dirt", cost: -5, title: "Interrupt (-5 Init): Drop prone immediately to avoid Suppressive Fire or gain cover vs ranged attacks." },
    { id: "full_defense", label: "Full Defense", cost: -10, title: "Interrupt (-10 Init): Add Willpower to all Defense tests until the end of the Combat Turn." },
    { id: "intercept", label: "Intercept / Guard", cost: -5, title: "Interrupt (-5 Init): Make a melee attack against a foe moving within Reach, or guard an ally." }
  ];

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getUid(state) {
    return String(state?.uid || window.AppStore?.state?.uid || "default");
  }

  function rerender() {
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function computeCurrentSheet() {
    const st = window.AppStore?.state;
    if (st && window.SR5Calculator && typeof window.SR5Calculator.compute === "function") {
      return window.SR5Calculator.compute(st);
    }
    return {};
  }

  function getBaseInit(sheet) {
    const sc = Number(sheet?.derived?.initiative?.score);
    return isNaN(sc) ? 10 : Math.max(0, sc);
  }

  function ensureInit(state, sheet) {
    const uid = getUid(state);
    const base = getBaseInit(sheet);
    if (initByUid[uid] === undefined || isNaN(Number(initByUid[uid]))) {
      initByUid[uid] = base;
    }
    if (!noteByUid[uid]) {
      noteByUid[uid] = "Ready for combat pass.";
    }
    return { uid, base, current: Number(initByUid[uid]), note: noteByUid[uid] };
  }

  function togglePanel() {
    isExpanded = !isExpanded;
    rerender();
  }

  function adjustInit(delta, note) {
    const st = window.AppStore?.state;
    const sh = computeCurrentSheet();
    const { uid, base, current } = ensureInit(st, sh);
    const d = Number(delta) || 0;
    const next = Math.max(0, current + d);
    initByUid[uid] = next;
    if (d < 0) ensureBudget(uid).interruptSpent += Math.abs(d);
    const sign = d >= 0 ? `+${d}` : `${d}`;
    noteByUid[uid] = note ? `${note} (${sign} Init -> ${next})` : `Initiative ${sign} -> ${next} (Base ${base})`;
    rerender();
  }

  function setExactInit(val) {
    const uid = getUid();
    const n = parseInt(val, 10);
    const next = isNaN(n) ? 0 : Math.max(0, n);
    initByUid[uid] = next;
    noteByUid[uid] = `Initiative set to ${next}.`;
    rerender();
  }

  function resetInit() {
    const st = window.AppStore?.state;
    const sh = computeCurrentSheet();
    const uid = getUid(st);
    const base = getBaseInit(sh);
    initByUid[uid] = base;
    noteByUid[uid] = `Reset to base initiative (${base}).`;
    rerender();
  }

  function renderDefenseInitInterruptCard(state, sheet) {
    const d = (sheet && sheet.derived) || {};
    const { uid, base, current, note } = ensureInit(state, sheet || {});
    const budget = ensureBudget(uid);
    const passesLeft = Math.max(0, Math.ceil(current / 10));
    const initDisplay = d.initiative?.display || `${base} + 1d6`;

    return `
      <div class="md-card-inner p-2.5 space-y-2.5 text-xs mono">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5 min-w-0">
            <button type="button"
                    onclick="SR5InterruptEconomy.togglePanel()"
                    data-tip="Show or hide named Interrupt Actions (Block/Parry/Dodge, Hit the Dirt, Full Defense, Intercept)."
                    class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isExpanded ? "v" : ">"}</button>
            <span class="md-overline" data-tip="Current active Initiative Score for this Combat Turn (Base: ${esc(initDisplay)})">Init</span>
            <input type="number"
                   value="${current}"
                   onchange="SR5InterruptEconomy.setExactInit(this.value)"
                   data-tip="Type your rolled Initiative Score here, then use -5 / -10 across passes."
                   class="md-input w-14 py-0.5 px-1.5 text-xs mono font-bold text-center" />
            <span class="md-badge-secondary px-1.5 py-0.5 text-[11px] font-semibold" data-tip="Estimated Initiative Passes left (10 Init per pass). Base ${base} (${esc(initDisplay)})">${passesLeft}P</span>
          </div>

          <div class="flex flex-wrap items-center gap-1 shrink-0">
            <button type="button" onclick="SR5InterruptEconomy.adjustInit(-5, '-5 Action')" data-tip="Deduct 5 Initiative (Block, Parry, Dodge, Hit the Dirt, Intercept)." class="md-btn-tonal py-0.5 px-2 text-xs mono font-bold">-5</button>
            <button type="button" onclick="SR5InterruptEconomy.adjustInit(-10, '-10 Pass / Full Def')" data-tip="Deduct 10 Initiative (Next Initiative Pass or Full Defense)." class="md-btn-tonal py-0.5 px-2 text-xs mono font-bold">-10</button>
            <button type="button" onclick="SR5InterruptEconomy.adjustInit(5, '+5 Bonus')" data-tip="Add +5 Initiative." class="md-btn-outlined py-0.5 px-2 text-xs mono">+5</button>
            <button type="button" onclick="SR5InterruptEconomy.resetInit()" data-tip="Reset active Initiative back to base score (${base})." class="md-btn-outlined py-0.5 px-2 text-xs mono">Reset</button>
          </div>
        </div>

        <!-- ACTION BUDGET TRACKER (v2.3: 1 Free + 2 Simple OR 1 Complex + Interrupt Spent) -->
        <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t md-divider text-[11px]" data-swn-action-budget="true">
          <div class="flex flex-wrap items-center gap-1">
            <span class="md-overline text-[10px] mr-0.5">Pass Budget:</span>
            <button type="button" onclick="SR5InterruptEconomy.toggleFreeAction()" class="md-chip py-0 px-2 text-[11px] ${budget.freeUsed ? 'selected' : ''}" style="height:22px;" title="1 Free Action per Initiative Pass (SR5 p. 163)">Free ${budget.freeUsed ? '0/1' : '1/1'}</button>
            <button type="button" onclick="SR5InterruptEconomy.spendSimpleAction()" ${budget.complexUsed ? 'disabled' : ''} class="md-chip py-0 px-2 text-[11px] ${budget.simpleUsed > 0 ? 'selected' : ''} disabled:opacity-35" style="height:22px;" title="Up to 2 Simple Actions per pass (or 1 Complex) — click to cycle 0/1/2">Simple ${2 - budget.simpleUsed}/2</button>
            <button type="button" onclick="SR5InterruptEconomy.toggleComplexAction()" ${budget.simpleUsed > 0 && !budget.complexUsed ? 'disabled' : ''} class="md-chip py-0 px-2 text-[11px] ${budget.complexUsed ? 'selected' : ''} disabled:opacity-35" style="height:22px;" title="1 Complex Action uses both Simple slots (SR5 p. 165)">Complex ${budget.complexUsed ? '0/1' : '1/1'}</button>
          </div>
          <div class="flex items-center gap-1.5">
            ${budget.interruptSpent > 0 ? `<span class="md-badge-tertiary px-1.5 py-0.5 text-[10px]">Int -${budget.interruptSpent}</span>` : ""}
            <button type="button" onclick="SR5InterruptEconomy.resetActionBudget()" class="md-btn-outlined py-0 px-1.5 text-[10px]" style="height:22px;" title="Reset Action Budget for next Initiative Pass">New Pass</button>
          </div>
        </div>

        ${isExpanded ? `
          <div class="space-y-1.5 pt-2 border-t md-divider">
            <div class="flex items-center justify-between gap-2">
              <span class="md-overline">Interrupt Actions</span>
              <span class="md-body-sm">Base <b>${base}</b> (${esc(initDisplay)})</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              ${INTERRUPTS.map(it => `
                <button type="button"
                        onclick="SR5InterruptEconomy.adjustInit(${it.cost}, '${esc(it.label)}')"
                        data-tip="${esc(it.title)}"
                        class="md-card-high px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left cursor-pointer border-0 text-inherit">
                  <span class="font-semibold truncate">${esc(it.label)}</span>
                  <span class="md-badge-tertiary px-1.5 py-0.5 text-[11px] font-bold shrink-0">${it.cost}</span>
                </button>
              `).join("")}
            </div>
            <div class="md-body-sm">${esc(note)}</div>
          </div>
        ` : ""}
      </div>
    `;
  }

  return {
    renderPanel: renderDefenseInitInterruptCard,
    renderDefenseInitInterruptCard,
    getActionBudget,
    toggleFreeAction,
    spendSimpleAction,
    toggleComplexAction,
    resetActionBudget,
    togglePanel,
    adjustInit,
    setExactInit,
    resetInit
  };
})();
