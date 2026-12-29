/**
 * SIXTH WORLD NEXUS UI - FAS 3 (3.3): CYBERLIMB ATTRIBUTE AVERAGING UI (SR5 p. 456)
 * Visar per-lem och genomsnittliga STR/AGI-värden (Right Arm, Left Arm, Two-Handed, Legs, Full Body)
 * samt kopplar automatiskt rätt lem-genomsnitt till vapen och fysiska färdigheter (Gymnastics, Running, Swimming).
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5CyberlimbAveraging = (function() {
  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function extractLimbs(state, sheet) {
    const natStr = Number(sheet?.attrs?.STR?.total || 3);
    const natAgi = Number(sheet?.attrs?.AGI?.total || 3);
    const limbs = {
      rightArm: { STR: natStr, AGI: natAgi, cyber: false },
      leftArm:  { STR: natStr, AGI: natAgi, cyber: false },
      rightLeg: { STR: natStr, AGI: natAgi, cyber: false },
      leftLeg:  { STR: natStr, AGI: natAgi, cyber: false }
    };

    const augs = Array.isArray(state?.augmentations) ? state.augmentations : [];
    for (const a of augs) {
      if (!a || !a.name) continue;
      const nm = String(a.name).toLowerCase();
      const cat = String(a.category || "").toLowerCase();
      if (!cat.includes("cyberlimb") && !/cyberarm|cyberleg|full arm|full leg|lower arm|lower leg/i.test(nm)) continue;

      const strVal = Number(a.str ?? a.STR ?? (Number(a.customStr ?? 3) + Number(a.enhancedStr ?? 0)));
      const agiVal = Number(a.agi ?? a.AGI ?? (Number(a.customAgi ?? 3) + Number(a.enhancedAgi ?? 0)));
      const explicitSide = String(a.side || "").toLowerCase();
      const isLeft = explicitSide === "left" || (explicitSide !== "right" && nm.includes("left"));
      if (nm.includes("leg")) {
        const slot = isLeft ? "leftLeg" : "rightLeg";
        limbs[slot] = { STR: strVal, AGI: agiVal, cyber: true };
      } else {
        const slot = isLeft ? "leftArm" : "rightArm";
        limbs[slot] = { STR: strVal, AGI: agiVal, cyber: true };
      }
    }
    return limbs;
  }

  /**
   * Beräknar SR5 p. 456 genomsnitt (avrundat nedåt enligt standard SR5 heltalsavrundning).
   */
  function computeAverages(state, sheet) {
    const l = extractLimbs(state, sheet);
    const avg2 = (a, b) => Math.floor((a + b) / 2);
    const avg4 = (a, b, c, d) => Math.floor((a + b + c + d) / 4);
    const hasCyberlimb = l.rightArm.cyber || l.leftArm.cyber || l.rightLeg.cyber || l.leftLeg.cyber;

    return {
      hasCyberlimb,
      rightArm: l.rightArm,
      leftArm: l.leftArm,
      twoHanded: {
        STR: avg2(l.rightArm.STR, l.leftArm.STR),
        AGI: avg2(l.rightArm.AGI, l.leftArm.AGI)
      },
      legs: {
        STR: avg2(l.rightLeg.STR, l.leftLeg.STR),
        AGI: avg2(l.rightLeg.AGI, l.leftLeg.AGI)
      },
      fullBody: {
        STR: avg4(l.rightArm.STR, l.leftArm.STR, l.rightLeg.STR, l.leftLeg.STR),
        AGI: avg4(l.rightArm.AGI, l.leftArm.AGI, l.rightLeg.AGI, l.leftLeg.AGI)
      }
    };
  }

  function isTwoHandedWeapon(w) {
    if (Number(w?.hands || 0) === 2) return true;
    const cat = String(w?.category || w?.name || "").toLowerCase();
    return /rifle|shotgun|sniper|machine\s*gun|bow|staff|polearm|claymore|cannon|launcher/i.test(cat);
  }

  /**
   * Binder automatiskt vapen och fysiska färdigheter till rätt lem-genomsnitt.
   */
  function bindWeaponsAndSkills(state, sheet) {
    const avg = computeAverages(state, sheet);
    const bindings = [];
    const weapons = Array.isArray(sheet?.computedWeapons) ? sheet.computedWeapons : [];
    for (const w of weapons) {
      if (!w || !w.name) continue;
      if (isTwoHandedWeapon(w)) {
        bindings.push({ kind: "weapon", name: w.name, limbScope: "Two-Handed", STR: avg.twoHanded.STR, AGI: avg.twoHanded.AGI });
      } else {
        bindings.push({ kind: "weapon", name: w.name, limbScope: "Right Arm", STR: avg.rightArm.STR, AGI: avg.rightArm.AGI });
      }
    }
    bindings.push({ kind: "skill", name: "Gymnastics", limbScope: "Full Body", STR: avg.fullBody.STR, AGI: avg.fullBody.AGI });
    bindings.push({ kind: "skill", name: "Running", limbScope: "Legs", STR: avg.legs.STR, AGI: avg.legs.AGI });
    bindings.push({ kind: "skill", name: "Swimming", limbScope: "Full Body", STR: avg.fullBody.STR, AGI: avg.fullBody.AGI });
    return bindings;
  }

  function renderPanel(state, sheet) {
    const avg = computeAverages(state, sheet);
    if (!avg.hasCyberlimb) return "";
    const bindings = bindWeaponsAndSkills(state, sheet);

    return `
      <section class="md-card p-4 space-y-2.5 text-xs mono">
        <div class="flex items-center justify-between gap-2">
          <div>
            <span class="md-overline block leading-tight">Cyberlimb Attribute Averaging</span>
            <div class="text-sm font-bold">Per-Limb &amp; Blended STR / AGI Ratings</div>
          </div>
          <span class="md-badge-tertiary px-2 py-0.5 text-[10px] font-bold">ACTIVE</span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
          <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Right Arm</div><b>STR ${avg.rightArm.STR} / AGI ${avg.rightArm.AGI}</b></div>
          <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Left Arm</div><b>STR ${avg.leftArm.STR} / AGI ${avg.leftArm.AGI}</b></div>
          <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Two-Handed</div><b style="color: var(--md-primary);">STR ${avg.twoHanded.STR} / AGI ${avg.twoHanded.AGI}</b></div>
          <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Legs</div><b>STR ${avg.legs.STR} / AGI ${avg.legs.AGI}</b></div>
          <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Full Body</div><b style="color: var(--md-tertiary);">STR ${avg.fullBody.STR} / AGI ${avg.fullBody.AGI}</b></div>
        </div>
        <div class="flex flex-wrap gap-1.5 pt-1 border-t md-divider">
          ${bindings.map(b => `<span class="md-card-high px-2 py-1 rounded-lg">${esc(b.name)}: <b>${b.limbScope}</b> (STR ${b.STR} / AGI ${b.AGI})</span>`).join("")}
        </div>
      </section>
    `;
  }

  return { computeAverages, bindWeaponsAndSkills, renderPanel };
})();
