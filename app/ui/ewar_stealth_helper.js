/**
 * SIXTH WORLD NEXUS UI - FAS 3 (3.12): EWAR, JAMMING & STEALTH-VS-SENSOR OPPOSED HELPER (SR5 pp. 184, 445-446)
 * - Area & Directional Jammer Noise-kalkylator med avståndsfalloff och Signal Scrub / Noise Reduction
 * - Opposed Stealth vs Sensor (Sneaking + Chameleon Suit / Ruthenium Polymer Cloak / Vehicle Signature vs Thermal/Ultrasound/Radar/Motion)
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5EwarStealth = (function() {
  const ui = {
    jammerType: "area",
    jammerRating: 6,
    distanceMeters: 10,
    noiseReduction: 2,
    sneakingPool: 12,
    chameleonSuit: false,
    rutheniumRating: 0,
    vehicleSignature: 0,
    sensorType: "thermal",
    sensorRating: 4,
    operatorPool: 10
  };

  /**
   * Beräknar effektivt Jammer Noise efter avstånd:
   * - Area Jammer: -1 Rating per 5m avstånd (SR5 p. 441)
   * - Directional Jammer: -1 Rating per 20m avstånd
   */
  function computeJammerNoise(opts) {
    const o = opts || {};
    const rating = Math.max(1, parseInt(String(o.jammerRating || 1), 10) || 1);
    const dist = Math.max(0, parseInt(String(o.distanceMeters || 0), 10) || 0);
    const nr = Math.max(0, parseInt(String(o.noiseReduction || 0), 10) || 0);
    const step = String(o.jammerType || "area").toLowerCase() === "directional" ? 20 : 5;
    const distanceFalloff = Math.floor(dist / step);
    const rawNoise = Math.max(0, rating - distanceFalloff);
    const effectiveNoise = Math.max(0, rawNoise - nr);
    return {
      jammerType: step === 20 ? "directional" : "area",
      rawNoise,
      distanceFalloff,
      noiseReduction: nr,
      effectiveNoise
    };
  }

  /**
   * Beräknar Opposed Stealth vs Sensor-pölar (SR5 p. 184, 445-446).
   */
  function computeStealthVsSensor(opts) {
    const o = opts || {};
    const baseSneak = Math.max(0, parseInt(String(o.sneakingPool || 0), 10) || 0);
    const chamBonus = o.chameleonSuit ? 2 : 0;
    const ruthBonus = Math.max(0, Math.min(4, parseInt(String(o.rutheniumRating || 0), 10) || 0));
    const sigMod = Math.max(-3, Math.min(3, parseInt(String(o.vehicleSignature || 0), 10) || 0));
    const sensorType = String(o.sensorType || "thermal").toLowerCase();
    // Ruthenium/Chameleon hjälper mot optiska/termiska men ger begränsad effekt mot Ultrasound/Radar
    const visualFactor = (sensorType === "ultrasound" || sensorType === "radar") ? 0 : (chamBonus + ruthBonus);
    const runnerPool = Math.max(0, baseSneak + visualFactor);
    const sensorRating = Math.max(1, parseInt(String(o.sensorRating || 1), 10) || 1);
    const operatorPool = Math.max(0, parseInt(String(o.operatorPool || 0), 10) || 0);
    const sensorPool = Math.max(0, operatorPool + sigMod);

    return {
      runnerPool,
      sensorPool,
      sensorLimit: sensorRating,
      sensorType,
      visualStealthBonus: visualFactor
    };
  }

  function setField(key, val) {
    if (key === "chameleonSuit") ui.chameleonSuit = !ui.chameleonSuit;
    else if (key === "jammerType" || key === "sensorType") ui[key] = String(val || "");
    else ui[key] = parseInt(String(val), 10) || 0;
    if (window.SR5Calculators && typeof window.SR5Calculators.render === "function") {
      window.SR5Calculators.render();
    } else {
      window.AppStore?.update(() => {});
    }
  }

  function renderPanel() {
    const jam = computeJammerNoise(ui);
    const st = computeStealthVsSensor(ui);
    return `
      <div class="space-y-3 text-xs mono">
        <div class="md-card p-3.5 space-y-2">
          <div class="md-overline" style="color: var(--md-primary);">Jammer Noise Calculator</div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label><span class="md-body-sm block">Type</span>
              <select onchange="SR5EwarStealth.setField('jammerType', this.value)" class="md-select w-full py-1 text-xs">
                <option value="area" ${ui.jammerType === "area" ? "selected" : ""}>Area (-1/5m)</option>
                <option value="directional" ${ui.jammerType === "directional" ? "selected" : ""}>Directional (-1/20m)</option>
              </select>
            </label>
            <label><span class="md-body-sm block">Rating</span><input type="number" min="1" max="12" value="${ui.jammerRating}" onchange="SR5EwarStealth.setField('jammerRating', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
            <label><span class="md-body-sm block">Distance (m)</span><input type="number" min="0" value="${ui.distanceMeters}" onchange="SR5EwarStealth.setField('distanceMeters', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
            <label><span class="md-body-sm block">Noise Red.</span><input type="number" min="0" value="${ui.noiseReduction}" onchange="SR5EwarStealth.setField('noiseReduction', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
          </div>
          <div class="md-card-high p-2 rounded-xl">Effective Noise: <b style="color: var(--md-error);">-${jam.effectiveNoise}d6</b> (Raw ${jam.rawNoise} after -${jam.distanceFalloff} falloff)</div>
        </div>

        <div class="md-card p-3.5 space-y-2">
          <div class="md-overline" style="color: var(--md-tertiary);">Stealth vs Sensor Opposed Helper</div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label><span class="md-body-sm block">Sneaking Pool</span><input type="number" min="0" value="${ui.sneakingPool}" onchange="SR5EwarStealth.setField('sneakingPool', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
            <label><span class="md-body-sm block">Ruthenium (0-4)</span><input type="number" min="0" max="4" value="${ui.rutheniumRating}" onchange="SR5EwarStealth.setField('rutheniumRating', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
            <label><span class="md-body-sm block">Sensor Type</span>
              <select onchange="SR5EwarStealth.setField('sensorType', this.value)" class="md-select w-full py-1 text-xs">
                <option value="thermal" ${ui.sensorType === "thermal" ? "selected" : ""}>Thermal</option>
                <option value="ultrasound" ${ui.sensorType === "ultrasound" ? "selected" : ""}>Ultrasound</option>
                <option value="radar" ${ui.sensorType === "radar" ? "selected" : ""}>Radar</option>
                <option value="motion" ${ui.sensorType === "motion" ? "selected" : ""}>Motion</option>
              </select>
            </label>
            <label><span class="md-body-sm block">Sensor Pool</span><input type="number" min="0" value="${ui.operatorPool}" onchange="SR5EwarStealth.setField('operatorPool', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
          </div>
          <div class="md-card-high p-2 rounded-xl flex flex-wrap items-center justify-between gap-2">
            <span>Runner Stealth: <b style="color: var(--md-primary);">${st.runnerPool}d6</b> vs Sensor: <b style="color: var(--md-error);">${st.sensorPool}d6 [Lim ${st.sensorLimit}]</b></span>
            <button type="button" onclick="SR5EwarStealth.setField('chameleonSuit')" class="md-chip py-0 px-2 text-[10px] ${ui.chameleonSuit ? "selected" : ""}" style="height:22px;">Chameleon Suit (+2)</button>
          </div>
        </div>
      </div>
    `;
  }

  return { computeJammerNoise, computeStealthVsSensor, setField, renderPanel };
})();
