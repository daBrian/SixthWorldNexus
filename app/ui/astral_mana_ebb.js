/**
 * SIXTH WORLD NEXUS UI - FAS 3 (3.5): ASTRAL SPACE & MANA EBB CALCULATOR (SR5 p. 312)
 * - Scenövergripande Background Count (-12 till +12) & Tradition Aspecting
 * - Astral Signatures med Force-timmars nedbrytning mot SR5Calendar
 * - Mana Barrier / Ward motstånd (Force x 2), penetrationsskada och andegenomströmning
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5AstralManaEbb = (function() {
  const HOUR_MS = 3600000;
  let sceneBgc = 0;
  let aspectedTradition = "Unaspected";
  let wardForce = 5;
  /** @type {Array<{ id: string, label: string, force: number, createdMs: number }>} */
  let signatures = [];

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function getNowMs() {
    if (window.SR5Calendar && typeof window.SR5Calendar.getState === "function") {
      const st = window.SR5Calendar.getState();
      if (st && Number.isFinite(st.ms)) return st.ms;
    }
    return Date.now();
  }

  /**
   * Utvärderar Background Count (-12..+12) + Tradition Aspecting på magiska pölar & Foci.
   */
  function evaluateSceneBgc(opts) {
    const o = opts || {};
    const rawBgc = Math.max(-12, Math.min(12, parseInt(String(o.bgc ?? sceneBgc), 10) || 0));
    const asp = String(o.aspectedTradition ?? aspectedTradition ?? "Unaspected").trim().toLowerCase();
    const magTrad = String(o.magicianTradition || "").trim().toLowerCase();
    const aligned = asp !== "unaspected" && asp !== "" && magTrad !== "" && asp === magTrad;

    const absVal = Math.abs(rawBgc);
    const rawPoolMod = aligned ? absVal : -absVal;
    const poolModifier = rawPoolMod === 0 ? 0 : rawPoolMod;
    const rawFocusPen = aligned ? 0 : -absVal;
    const focusRatingPenalty = rawFocusPen === 0 ? 0 : rawFocusPen;

    return {
      bgc: rawBgc,
      aligned,
      poolModifier,
      focusRatingPenalty,
      appliesTo: ["Spellcasting", "Summoning", "Astral Combat", "Active Foci"]
    };
  }

  function logSignature(opts) {
    const o = opts || {};
    const sig = {
      id: `sig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: String(o.label || "Astral Signature"),
      force: Math.max(1, parseInt(String(o.force ?? 4), 10) || 4),
      createdMs: Number.isFinite(o.createdMs) ? o.createdMs : getNowMs()
    };
    signatures.push(sig);
    window.AppStore?.update(() => {});
    return sig;
  }

  function getActiveSignatures(currentMs) {
    const now = Number.isFinite(currentMs) ? currentMs : getNowMs();
    return signatures
      .map(s => {
        const elapsed = Math.max(0, Math.floor((now - s.createdMs) / HOUR_MS));
        const hoursRemaining = Math.max(0, s.force - elapsed);
        return { ...s, elapsed, hoursRemaining };
      })
      .filter(s => s.hoursRemaining > 0);
  }

  function computeManaBarrier(opts) {
    const o = opts || {};
    const force = Math.max(1, parseInt(String(o.force ?? wardForce), 10) || 1);
    const netHits = Math.max(0, parseInt(String(o.penetrationNetHits || 0), 10) || 0);
    return {
      force,
      resistancePool: force * 2,
      structureBoxes: force,
      astralCollisionDv: force,
      maxSpiritsThrough: netHits
    };
  }

  function setSceneField(key, val) {
    if (key === "bgc") sceneBgc = Math.max(-12, Math.min(12, parseInt(String(val), 10) || 0));
    else if (key === "aspectedTradition") aspectedTradition = String(val || "Unaspected");
    else if (key === "wardForce") wardForce = Math.max(1, Math.min(18, parseInt(String(val), 10) || 1));
    window.AppStore?.update(() => {});
  }

  function renderPanel(state) {
    const trad = state?.tradition || "Hermetic";
    const bgc = evaluateSceneBgc({ bgc: sceneBgc, aspectedTradition, magicianTradition: trad });
    const ward = computeManaBarrier({ force: wardForce, penetrationNetHits: 1 });
    const activeSigs = getActiveSignatures(getNowMs());

    return `
      <div class="space-y-2.5 text-xs mono">
        <div class="md-card-inner p-3 space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="md-overline">Scene Background Count &amp; Aspecting</span>
            <span class="${bgc.poolModifier < 0 ? "md-badge-error" : "md-badge-primary"} px-2 py-0.5 font-bold">
              Magic Mod: ${bgc.poolModifier >= 0 ? "+" : ""}${bgc.poolModifier}d6 (Focus ${bgc.focusRatingPenalty})
            </span>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <label class="flex items-center gap-1">
              <span>BGC (-12..+12):</span>
              <input type="number" min="-12" max="12" value="${sceneBgc}" onchange="SR5AstralManaEbb.setSceneField('bgc', this.value)" class="md-input w-16 py-1 text-center font-bold" />
            </label>
            <label class="flex items-center gap-1">
              <span>Aspecting:</span>
              <input type="text" value="${esc(aspectedTradition)}" onchange="SR5AstralManaEbb.setSceneField('aspectedTradition', this.value)" class="md-input w-28 py-1 text-xs" />
            </label>
            <label class="flex items-center gap-1">
              <span>Ward F:</span>
              <input type="number" min="1" max="18" value="${wardForce}" onchange="SR5AstralManaEbb.setSceneField('wardForce', this.value)" class="md-input w-14 py-1 text-center font-bold" />
            </label>
          </div>
          <div class="md-body-sm">
            Ward F${ward.force}: Resist <b>${ward.resistancePool}d6</b> | Structure <b>${ward.structureBoxes}</b> | Active Signatures: <b>${activeSigs.length}</b>
            <button type="button" onclick="SR5AstralManaEbb.logSignature({ label: 'Cast F${ward.force}', force: ${ward.force} })" class="md-btn-outlined ml-2 py-0.5 px-2 text-[10px]">+ Log Signature</button>
          </div>
        </div>
      </div>
    `;
  }

  return {
    evaluateSceneBgc,
    logSignature,
    getActiveSignatures,
    computeManaBarrier,
    setSceneField,
    renderPanel
  };
})();
