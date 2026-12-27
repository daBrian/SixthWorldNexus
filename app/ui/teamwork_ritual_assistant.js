/**
 * SIXTH WORLD NEXUS UI - FAS 2B (2.10): TEAMWORK TESTS & RITUAL CIRCLE ASSISTANT (SR5 p. 49 & pp. 295-298)
 * - Teamwork Helper: Automatisk takbegränsning (Leader's Skill Rating) för både bonus-tärningar och Limit-ökning
 * - Ritual Circle Panel: Beräknar slutlig Ritual-pöl, Limit (Force eller Reagents), Seal-tid och Drain
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5TeamworkRitual = (function() {
  const uiState = {
    leaderPool: 12,
    leaderSkillRating: 4,
    leaderLimit: 6,
    assistantHitsCsv: "2, 2, 1",
    leaderMag: 6,
    leaderRitualSkill: 5,
    force: 6,
    lodgeRating: 6,
    sealRating: 6,
    ritualAssistHitsCsv: "3, 2",
    materialLink: false,
    reagentDrams: 0
  };

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function parseHitsList(raw) {
    if (Array.isArray(raw)) return raw.map(n => Math.max(0, parseInt(String(n), 10) || 0));
    return String(raw || "")
      .split(/[,;\s]+/)
      .map(x => parseInt(x, 10))
      .filter(n => Number.isFinite(n) && n >= 0);
  }

  /**
   * Beräknar Teamwork Test (SR5 p. 49):
   * - Bonus-tärningar och Limit-höjning kan aldrig överstiga ledarens Skill Rating.
   */
  function computeTeamwork(opts) {
    const o = opts || {};
    const leaderPool = Math.max(0, parseInt(String(o.leaderPool ?? 0), 10) || 0);
    const leaderSkillRating = Math.max(0, parseInt(String(o.leaderSkillRating ?? 0), 10) || 0);
    const leaderLimit = Math.max(1, parseInt(String(o.leaderLimit ?? 1), 10) || 1);
    const hitsArr = parseHitsList(o.assistantHits);
    const rawAssistantHits = hitsArr.reduce((acc, v) => acc + v, 0);
    const cappedBonusDice = Math.min(rawAssistantHits, leaderSkillRating);
    const limitBoost = Math.min(rawAssistantHits, leaderSkillRating);

    return {
      ok: true,
      assistantsCount: hitsArr.length,
      rawAssistantHits,
      cappedBonusDice,
      limitBoost,
      finalPool: leaderPool + cappedBonusDice,
      finalLimit: leaderLimit + limitBoost,
      wasCapped: rawAssistantHits > leaderSkillRating
    };
  }

  /**
   * Beräknar Ritual Circle (SR5 pp. 295-298):
   * - Assistenternas träffar kapas vid ledarens Ritual Spellcasting-nivå.
   * - Lodge Rating < Force flaggas fail-closed.
   * - Reagents (drams > 0) ersätter Force som Limit.
   */
  function computeRitualCircle(opts) {
    const o = opts || {};
    const leaderMag = Math.max(1, parseInt(String(o.leaderMag ?? 1), 10) || 1);
    const leaderRitualSkill = Math.max(0, parseInt(String(o.leaderRitualSkill ?? 0), 10) || 0);
    const force = Math.max(1, parseInt(String(o.force ?? 1), 10) || 1);
    const lodgeRating = Math.max(0, parseInt(String(o.lodgeRating ?? 0), 10) || 0);
    const sealRating = Math.max(1, parseInt(String(o.sealRating ?? force), 10) || force);
    const hitsArr = parseHitsList(o.assistantHits);
    const rawAssistHits = hitsArr.reduce((acc, v) => acc + v, 0);
    const bonusDice = Math.min(rawAssistHits, leaderRitualSkill);
    const reagentDrams = Math.max(0, parseInt(String(o.reagentDrams ?? 0), 10) || 0);
    const materialLink = Boolean(o.materialLink);

    const basePool = leaderMag + leaderRitualSkill;
    const finalPool = basePool + bonusDice;
    const finalLimit = reagentDrams > 0 ? reagentDrams : force;
    const drainType = force > leaderMag ? "P" : "S";
    const lodgeWarning = lodgeRating < force
      ? `Lodge Rating (${lodgeRating}) is below Ritual Force (${force}). Ritual cannot be sealed cleanly.`
      : null;

    return {
      ok: true,
      basePool,
      bonusDice,
      finalPool,
      finalLimit,
      sealHours: sealRating,
      reagentMinDrams: force,
      materialLink,
      drainFormula: `2 x Opposed Hits (min 2)${drainType}`,
      drainType,
      lodgeWarning
    };
  }

  function setField(key, val) {
    if (key === "materialLink") {
      uiState.materialLink = !uiState.materialLink;
    } else if (key === "assistantHitsCsv" || key === "ritualAssistHitsCsv") {
      uiState[key] = String(val || "");
    } else {
      uiState[key] = Math.max(0, parseInt(String(val), 10) || 0);
    }
    if (window.SR5Calculators && typeof window.SR5Calculators.render === "function") {
      window.SR5Calculators.render();
    } else {
      window.AppStore?.update(() => {});
    }
  }

  function renderPanel() {
    const tw = computeTeamwork({
      leaderPool: uiState.leaderPool,
      leaderSkillRating: uiState.leaderSkillRating,
      leaderLimit: uiState.leaderLimit,
      assistantHits: uiState.assistantHitsCsv
    });
    const rit = computeRitualCircle({
      leaderMag: uiState.leaderMag,
      leaderRitualSkill: uiState.leaderRitualSkill,
      force: uiState.force,
      lodgeRating: uiState.lodgeRating,
      sealRating: uiState.sealRating,
      assistantHits: uiState.ritualAssistHitsCsv,
      materialLink: uiState.materialLink,
      reagentDrams: uiState.reagentDrams
    });

    return `
      <div class="space-y-3 text-xs mono">
        <div class="md-card p-3.5 space-y-2.5">
          <div class="md-overline" style="color: var(--md-primary);">Teamwork Test Assistant</div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label><span class="md-body-sm block">Leader Pool</span><input type="number" min="0" value="${uiState.leaderPool}" onchange="SR5TeamworkRitual.setField('leaderPool', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
            <label><span class="md-body-sm block">Leader Skill (Cap)</span><input type="number" min="0" value="${uiState.leaderSkillRating}" onchange="SR5TeamworkRitual.setField('leaderSkillRating', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
            <label><span class="md-body-sm block">Leader Limit</span><input type="number" min="1" value="${uiState.leaderLimit}" onchange="SR5TeamworkRitual.setField('leaderLimit', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
            <label><span class="md-body-sm block">Assist Hits (csv)</span><input type="text" value="${esc(uiState.assistantHitsCsv)}" onchange="SR5TeamworkRitual.setField('assistantHitsCsv', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
          </div>
          <div class="md-card-high p-2.5 rounded-xl flex flex-wrap items-center justify-between gap-2">
            <span>Final Pool: <b style="color: var(--md-primary);">${tw.finalPool}d6</b> (+${tw.cappedBonusDice} capped of ${tw.rawAssistantHits})</span>
            <span>Final Limit: <b style="color: var(--md-tertiary);">${tw.finalLimit}</b> (+${tw.limitBoost})</span>
          </div>
        </div>

        <div class="md-card p-3.5 space-y-2.5">
          <div class="md-overline" style="color: var(--md-tertiary);">Ritual Circle Assistant</div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label><span class="md-body-sm block">Leader MAG</span><input type="number" min="1" value="${uiState.leaderMag}" onchange="SR5TeamworkRitual.setField('leaderMag', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
            <label><span class="md-body-sm block">Ritual Skill</span><input type="number" min="0" value="${uiState.leaderRitualSkill}" onchange="SR5TeamworkRitual.setField('leaderRitualSkill', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
            <label><span class="md-body-sm block">Force</span><input type="number" min="1" value="${uiState.force}" onchange="SR5TeamworkRitual.setField('force', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
            <label><span class="md-body-sm block">Lodge Rating</span><input type="number" min="0" value="${uiState.lodgeRating}" onchange="SR5TeamworkRitual.setField('lodgeRating', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
            <label><span class="md-body-sm block">Seal Rating (h)</span><input type="number" min="1" value="${uiState.sealRating}" onchange="SR5TeamworkRitual.setField('sealRating', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
            <label><span class="md-body-sm block">Reagents (Drams)</span><input type="number" min="0" value="${uiState.reagentDrams}" onchange="SR5TeamworkRitual.setField('reagentDrams', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
            <label><span class="md-body-sm block">Assist Hits (csv)</span><input type="text" value="${esc(uiState.ritualAssistHitsCsv)}" onchange="SR5TeamworkRitual.setField('ritualAssistHitsCsv', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
            <div class="flex items-end">
              <button type="button" onclick="SR5TeamworkRitual.setField('materialLink')" class="md-chip w-full justify-center ${uiState.materialLink ? "selected" : ""}">${uiState.materialLink ? "&#10003; " : ""}Material Link</button>
            </div>
          </div>
          <div class="md-card-high p-2.5 rounded-xl space-y-1">
            <div>Ritual Pool: <b style="color: var(--md-primary);">${rit.finalPool}d6</b> (Base ${rit.basePool} + ${rit.bonusDice} assist) | Limit: <b>${rit.finalLimit}</b></div>
            <div>Seal Time: <b>${rit.sealHours}h</b> | Drain: <b style="color: var(--md-error);">${rit.drainFormula}</b> | Link: <b>${rit.materialLink ? "Material Link Active" : "Standard"}</b></div>
            ${rit.lodgeWarning ? `<div class="md-badge-error px-2 py-1 rounded-lg font-bold">${esc(rit.lodgeWarning)}</div>` : ""}
          </div>
        </div>
      </div>
    `;
  }

  return { computeTeamwork, computeRitualCircle, setField, renderPanel };
})();
