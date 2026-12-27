/**
 * SIXTH WORLD NEXUS UI - FAS 3 (3.7): MATRIX DECK PRESETS, PER-TARGET MARK TRACKER & HOST IC AUTO-LAUNCH
 * - 1-klicks ASDF + Program-profiler (Silent Infiltration, Cybercombat, Matrix Search) med Program Limit-skydd
 * - Per-target Mark Tracker (1/2/3 Marks) med upplåsta Matrix-åtgärder
 * - Host IC Auto-Launch kopplad till GM Combat Tracker Next Turn (kapad vid Host Rating)
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5MatrixDeckStudio = (function() {
  function getPresetsMap() {
    const rows = window.SR5Registry?.getCollection?.("reference_tables", "deckPresets", true) || [];
    const map = {};
    for (const r of rows) {
      const key = r.code || r.id;
      map[key] = { ...r, id: key };
    }
    return map;
  }

  function getMarkActionsMap() {
    const rows = window.SR5Registry?.getCollection?.("reference_tables", "markActions", true) || [];
    const map = {};
    for (const r of rows) map[r.marks] = Array.isArray(r.actions) ? r.actions : [];
    return map;
  }

  /** @type {Record<string, number>} */
  const targetMarks = {};

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  /**
   * Applicerar 1-klicks ASDF-ordning + programprofil med respekt för deckets Program Limit.
   */
  function applyPreset(presetId) {
    const preset = getPresetsMap()[presetId];
    if (!preset) return false;
    window.AppStore?.update(st => {
      const deck = st.cyberdeck || (Array.isArray(st.cyberdecks) ? st.cyberdecks[0] : null);
      if (!deck) return;
      const vals = [
        Number(deck.attack || 4),
        Number(deck.sleaze || 3),
        Number(deck.dataProc || 2),
        Number(deck.firewall || 1)
      ].sort((a, b) => b - a);
      preset.order.forEach((slot, idx) => {
        deck[slot] = vals[idx];
      });
      const limit = Math.max(1, Number(deck.maxPrograms || deck.programs || 3));
      deck.runningPrograms = preset.programs.slice(0, limit);
    });
    return true;
  }

  function setTargetMarks(targetName, marks) {
    const nm = String(targetName || "").trim();
    if (!nm) return;
    const clamped = Math.max(0, Math.min(3, parseInt(String(marks || 0), 10) || 0));
    if (clamped === 0) delete targetMarks[nm];
    else targetMarks[nm] = clamped;
    window.AppStore?.update(() => {});
  }

  function getUnlockedActionsForMarks(marks) {
    const m = Math.max(0, Math.min(3, parseInt(String(marks || 0), 10) || 0));
    const out = [];
    for (let i = 1; i <= m; i++) {
      out.push(...(getMarkActionsMap()[i] || []));
    }
    return out;
  }

  /**
   * Startar nästa köade Host IC i GM Combat Tracker (kapad vid Host Rating).
   */
  function launchNextHostIc(host) {
    if (!host || !host.alertActive) return null;
    const rating = Math.max(1, Number(host.rating ?? 1));
    const active = Math.max(0, Number(host.activeIcCount || 0));
    const queue = Array.isArray(host.icQueue) ? host.icQueue : [];
    if (active >= rating || queue.length === 0) return null;

    const icName = queue.shift();
    host.activeIcCount = active + 1;
    const entry = {
      name: `${icName} [Host R${rating}]`,
      plane: "matrix",
      initScore: rating * 2 + 14,
      baseInit: `${rating * 2}+4d6`,
      pool: rating * 2,
      armor: rating,
      maxPhys: 8 + Math.ceil(rating / 2),
      maxStun: 0,
      isGrunt: true,
      notes: `Auto-launched from ${host.name || "Host"} (${host.activeIcCount}/${rating})`
    };
    window.SR5GMOverwatch?.spawnNpcEntry?.(entry);
    return entry;
  }

  function renderPanel() {
    const entries = Object.entries(targetMarks);
    return `
      <div class="md-card-inner p-3 space-y-2.5 text-xs mono">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="md-overline">Deck Presets &amp; Per-Target Mark Tracker</span>
          <div class="flex flex-wrap gap-1">
            ${Object.values(getPresetsMap()).map(p => `
              <button type="button" onclick="SR5MatrixDeckStudio.applyPreset('${p.id}')" class="md-btn-tonal py-0.5 px-2 text-[11px]">${esc(p.label)}</button>
            `).join("")}
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" onclick="SR5MatrixDeckStudio.setTargetMarks('Host', (SR5MatrixDeckStudio.getTargetMarks('Host') + 1) % 4)" class="md-chip py-0 px-2 text-[11px]" style="height:24px;">+Host Mark</button>
          <button type="button" onclick="SR5MatrixDeckStudio.setTargetMarks('Maglock', (SR5MatrixDeckStudio.getTargetMarks('Maglock') + 1) % 4)" class="md-chip py-0 px-2 text-[11px]" style="height:24px;">+Maglock Mark</button>
          <button type="button" onclick="SR5MatrixDeckStudio.setTargetMarks('Enemy Gun', (SR5MatrixDeckStudio.getTargetMarks('Enemy Gun') + 1) % 4)" class="md-chip py-0 px-2 text-[11px]" style="height:24px;">+Enemy Gun Mark</button>
        </div>
        ${entries.length ? entries.map(([nm, mk]) => `
          <div class="md-card-high p-2 rounded-lg space-y-1">
            <div class="flex items-center justify-between">
              <b>${esc(nm)}</b>
              <span class="md-badge-primary px-1.5 py-0.5 text-[10px] font-bold">${mk} MARK${mk > 1 ? "S" : ""}</span>
            </div>
            <div class="md-body-sm">Unlocked: ${esc(getUnlockedActionsForMarks(mk).join(", "))}</div>
          </div>
        `).join("") : '<div class="md-body-sm">No active target marks tracked. Click a quick target above to cycle 1/2/3 Marks.</div>'}
      </div>
    `;
  }

  return {
    get PRESETS() { return getPresetsMap(); },
    get MARK_ACTIONS() { return getMarkActionsMap(); },
    applyPreset,
    setTargetMarks,
    getTargetMarks: (nm) => Number(targetMarks[nm] || 0),
    getUnlockedActionsForMarks,
    launchNextHostIc,
    renderPanel
  };
})();
