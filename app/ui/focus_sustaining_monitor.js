/**
 * SIXTH WORLD NEXUS UI - FAS 3 (3.6): FOCUS ADDICTION & SUSTAINING SAFETY MONITOR (SR5 pp. 282, 318)
 * - Summerar aktiv Focus Force mot MAG och varnar för Focus Addiction när totalen > MAG
 * - Automatiserar -2 Sustaining-avdrag med undantag för Sustaining Focus, Focused Concentration och Psyche (halverat)
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5FocusSustainingMonitor = (function() {
  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  /**
   * Utvärderar Focus Addiction-risk och effektivt Sustaining-avdrag.
   */
  function evaluateSafety(opts) {
    const o = opts || {};
    const mag = Math.max(0, Number(o.mag || 0));
    const foci = Array.isArray(o.activeFoci) ? o.activeFoci : [];
    const totalActiveFocusForce = foci
      .filter(f => f && f.active !== false)
      .reduce((sum, f) => sum + Math.max(0, Number(f.force || f.rating || 0)), 0);
    const focusAddictionRisk = totalActiveFocusForce > mag;

    const spells = Array.isArray(o.sustainedSpells) ? o.sustainedSpells : [];
    let exemptedSpellCount = 0;
    let penalizedSpellCount = 0;
    for (const sp of spells) {
      if (!sp) continue;
      const held = String(sp.heldBy || "self").toLowerCase();
      if (held === "focus" || held === "focused_concentration") exemptedSpellCount++;
      else penalizedSpellCount++;
    }

    const rawPenalty = penalizedSpellCount * -2;
    const sustainingPenalty = o.psycheActive ? Math.trunc(rawPenalty / 2) : rawPenalty;

    return {
      mag,
      totalActiveFocusForce,
      focusAddictionRisk,
      exemptedSpellCount,
      penalizedSpellCount,
      psycheActive: Boolean(o.psycheActive),
      sustainingPenalty
    };
  }

  function renderPanel(state, sheet) {
    const st = state || {};
    const mag = Number(sheet?.attrs?.MAG?.total || 0);
    if (mag <= 0) return "";

    const foci = Array.isArray(sheet?.magic?.foci?.list) ? sheet.magic.foci.list : (Array.isArray(st.foci) ? st.foci : []);
    const sustained = Array.isArray(st.sustainedSpells) ? st.sustainedSpells : [];
    const psycheActive = Array.isArray(st.drugs) && st.drugs.some(d => d && d.active && /psyche/i.test(d.name || ""));
    const res = evaluateSafety({ mag, activeFoci: foci, sustainedSpells: sustained, psycheActive });

    return `
      <div class="md-card-inner p-3 space-y-2 text-xs mono">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="md-overline">Focus Addiction &amp; Sustaining Safety</span>
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="${res.focusAddictionRisk ? "md-badge-error" : "md-badge-primary"} px-2 py-0.5 font-bold">
              Active Focus Force: ${res.totalActiveFocusForce}/${res.mag}
            </span>
            <span class="${res.sustainingPenalty < 0 ? "md-badge-error" : "md-badge-secondary"} px-2 py-0.5 font-bold">
              Sustaining: ${res.sustainingPenalty}d6
            </span>
          </div>
        </div>
        <div class="md-body-sm">
          Sustained Spells: <b>${res.penalizedSpellCount} penalized</b>, <b>${res.exemptedSpellCount} exempted</b> (Focus / Focused Conc.)${res.psycheActive ? " | Psyche Active (50% penalty)" : ""}
        </div>
        ${res.focusAddictionRisk ? `<div class="md-badge-error px-2.5 py-1 rounded-lg font-bold">WARNING: Active Focus Force (${res.totalActiveFocusForce}) exceeds MAG (${res.mag}) — Focus Addiction Test triggered!</div>` : ""}
      </div>
    `;
  }

  return { evaluateSafety, renderPanel };
})();
