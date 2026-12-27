/**
 * SIXTH WORLD NEXUS UI - FAS 3 (3.10): VEHICLE PURSUIT, SENSOR LOCK & CRASH PHYSICS (RIGGER 5.0 p. 174)
 * - Sensor Lock & Signature Matrix (-3..+3 Signature, Chameleon Coating, fart & terräng)
 * - Ramming & Crash Physics från relativ hastighet & Body med Seatbelt / Roll Cage-skydd
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5VehiclePursuit = (function() {
  const ui = {
    sensorRating: 4,
    ewarPool: 10,
    targetSignature: 0,
    chameleonCoating: false,
    speedDiff: 0,
    terrainPenalty: 0,
    attackerBody: 12,
    targetBody: 10,
    relativeSpeedMetersPerTurn: 60,
    seatbelts: true,
    rollCage: false
  };

  function computeSensorLock(opts) {
    const o = opts || {};
    const sigBase = Math.max(-3, Math.min(3, parseInt(String(o.targetSignature || 0), 10) || 0));
    const chamMod = o.chameleonCoating ? -2 : 0;
    const signatureModifier = sigBase + chamMod;
    const terrainPen = Math.min(0, parseInt(String(o.terrainPenalty || 0), 10) || 0);
    const sensorRating = Math.max(1, parseInt(String(o.sensorRating || 1), 10) || 1);
    const ewarPool = Math.max(0, parseInt(String(o.ewarPool || 0), 10) || 0);
    const sensorLockPool = Math.max(0, ewarPool + signatureModifier + terrainPen);
    return {
      signatureModifier,
      sensorRating,
      sensorLockPool,
      activeTargetingLimit: sensorRating,
      targetDefensePenalty: -Math.max(0, Number(o.speedDiff || 0))
    };
  }

  /**
   * SR5 p. 203 / Rigger 5.0 p. 174 ramming- och kraschskada efter hastighetsband och Body.
   */
  function computeRamCrash(opts) {
    const o = opts || {};
    const attBody = Math.max(1, parseInt(String(o.attackerBody || 8), 10) || 8);
    const tgtBody = Math.max(1, parseInt(String(o.targetBody || 8), 10) || 8);
    const speed = Math.max(1, parseInt(String(o.relativeSpeedMetersPerTurn || 30), 10) || 30);

    let mult = 0.5;
    if (speed >= 201) mult = 4;
    else if (speed >= 51) mult = 2;
    else if (speed >= 11) mult = 1;

    const targetVehicleDv = Math.max(1, Math.floor(attBody * mult));
    const attackerVehicleDv = Math.max(1, Math.floor(tgtBody * (mult / 2)));
    const mitigation = (o.seatbelts ? 2 : 0) + (o.rollCage ? 3 : 0);
    const passengerDv = Math.max(0, attackerVehicleDv - mitigation);

    return {
      speedMultiplier: mult,
      targetVehicleDv,
      attackerVehicleDv,
      passengerDv,
      mitigation
    };
  }

  function setField(key, val) {
    if (key === "chameleonCoating" || key === "seatbelts" || key === "rollCage") ui[key] = !ui[key];
    else ui[key] = parseInt(String(val), 10) || 0;
    window.AppStore?.update(() => {});
  }

  function renderPanel() {
    const lock = computeSensorLock(ui);
    const crash = computeRamCrash(ui);
    return `
      <div class="md-card-inner p-3 space-y-2.5 text-xs mono">
        <div class="md-overline">Vehicle Sensor Lock &amp; Ramming / Crash Physics</div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <div class="md-card-high p-2.5 rounded-xl space-y-1.5">
            <div class="font-bold" style="color: var(--md-primary);">Sensor Lock: ${lock.sensorLockPool}d6 [Lim ${lock.activeTargetingLimit}]</div>
            <div class="md-body-sm">Signature Mod: ${lock.signatureModifier} | Def Pen: ${lock.targetDefensePenalty}</div>
            <div class="flex flex-wrap gap-1.5">
              <label>Sig:<input type="number" min="-3" max="3" value="${ui.targetSignature}" onchange="SR5VehiclePursuit.setField('targetSignature', this.value)" class="md-input w-12 py-0.5 text-center ml-1" /></label>
              <button type="button" onclick="SR5VehiclePursuit.setField('chameleonCoating')" class="md-chip py-0 px-2 text-[10px] ${ui.chameleonCoating ? "selected" : ""}" style="height:22px;">Chameleon (-2)</button>
            </div>
          </div>
          <div class="md-card-high p-2.5 rounded-xl space-y-1.5">
            <div class="font-bold" style="color: var(--md-error);">Ram DV: Target ${crash.targetVehicleDv}P / Self ${crash.attackerVehicleDv}P / Pass ${crash.passengerDv}P</div>
            <div class="flex flex-wrap gap-1.5">
              <label>Speed(m/T):<input type="number" min="1" value="${ui.relativeSpeedMetersPerTurn}" onchange="SR5VehiclePursuit.setField('relativeSpeedMetersPerTurn', this.value)" class="md-input w-16 py-0.5 text-center ml-1" /></label>
              <button type="button" onclick="SR5VehiclePursuit.setField('seatbelts')" class="md-chip py-0 px-2 text-[10px] ${ui.seatbelts ? "selected" : ""}" style="height:22px;">Seatbelts</button>
              <button type="button" onclick="SR5VehiclePursuit.setField('rollCage')" class="md-chip py-0 px-2 text-[10px] ${ui.rollCage ? "selected" : ""}" style="height:22px;">Roll Cage</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  return { computeSensorLock, computeRamCrash, setField, renderPanel };
})();
