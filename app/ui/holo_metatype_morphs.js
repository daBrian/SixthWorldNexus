/**
 * SIXTH WORLD NEXUS — METATYPE & METAVARIANT 3D ANATOMICAL MORPHS (window.SR5HoloMetatypeMorphs)
 * Stöd för alla 5 SR5-kärnmetatyper, alla 17 metavarianter (inkl. Nartaki 4-armad Shiva-geometri),
 * alla 10 Shapeshifters (synkad skiftform), Pixie (3D-vingar), Sasquatch, A.I. (Matrix Persona)
 * samt graciös non-humanoid fallback för Centaur & Naga — på både Male och Female CC0-basmesher.
 */
window.SR5HoloMetatypeMorphs = (function() {
  const clamp01 = (v) => (v < 0 ? 0 : (v > 1 ? 1 : v));
  const smoothstep = (e0, e1, x) => {
    const t = clamp01((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
  };
  const gauss = (x, mu, sigma) => {
    const d = (x - mu) / sigma;
    return Math.exp(-0.5 * d * d);
  };

  const METATYPE_META = {
    // Kärn-5 (SR5 Core)
    human:      { label: "Human (1.70 m · 70 kg)", heightMeters: 1.70, family: "human" },
    elf:        { label: "Elf (1.90 m · 80 kg · Pointed Ears)", heightMeters: 1.90, family: "elf" },
    dwarf:      { label: "Dwarf (1.20 m · 54 kg · Stocky Build)", heightMeters: 1.20, family: "dwarf" },
    ork:        { label: "Ork (1.90 m · 128 kg · Tusks & Ears)", heightMeters: 1.90, family: "ork" },
    troll:      { label: "Troll (2.50 m · 335 kg · Horns, Ears & Tusks)", heightMeters: 2.50, family: "troll" },
    // Human-variant (Run Faster — Tier 2: 4 armar)
    nartaki:    { label: "Nartaki (1.70 m · Shiva Arms · 4-Armed)", heightMeters: 1.70, family: "human", fourArms: true },
    // Elf-varianter (Run Faster)
    dryad:      { label: "Dryad (1.70 m · Slender Fey Elf)", heightMeters: 1.70, family: "elf" },
    nocturna:   { label: "Nocturna (2.00 m · Long Ears · Nocturnal)", heightMeters: 2.00, family: "elf", tint: "nocturna" },
    wakyambi:   { label: "Wakyambi (2.20 m · Towering Slender Elf)", heightMeters: 2.20, family: "elf" },
    xapiri:     { label: "Xapiri Thëpë (1.90 m · Photosynthetic Elf)", heightMeters: 1.90, family: "elf", tint: "xapiri" },
    // Dwarf-varianter (Run Faster)
    gnome:      { label: "Gnome (0.85 m · Compact Neotenous)", heightMeters: 0.85, family: "dwarf" },
    hanuman:    { label: "Hanuman (1.20 m · Prehensile Tail)", heightMeters: 1.20, family: "dwarf", hasTail: true },
    koborokuru: { label: "Koborokuru (1.20 m · Stout Dwarf)", heightMeters: 1.20, family: "dwarf" },
    menehune:   { label: "Menehune (1.20 m · Broad Pacific Dwarf)", heightMeters: 1.20, family: "dwarf" },
    // Ork-varianter (Run Faster)
    hobgoblin:  { label: "Hobgoblin (1.80 m · Wiry Ork · Sharp Ears)", heightMeters: 1.80, family: "ork" },
    ogre:       { label: "Ogre (1.90 m · Heavy Barrel Ork)", heightMeters: 1.90, family: "ork" },
    oni:        { label: "Oni (1.90 m · Curved Oni Horns & Tusks)", heightMeters: 1.90, family: "ork", tint: "oni" },
    satyr:      { label: "Satyr (1.80 m · Ram Horns & Digitigrade)", heightMeters: 1.80, family: "ork" },
    // Troll-varianter (Run Faster)
    cyclops:    { label: "Cyclops (2.60 m · Single Central Eye)", heightMeters: 2.60, family: "troll", singleEye: true },
    fomorian:   { label: "Fomorian (2.50 m · Hornless Celtic Giant)", heightMeters: 2.50, family: "troll" },
    giant:      { label: "Giant (3.30 m · Towering Norse Giant)", heightMeters: 3.30, family: "troll" },
    minotaur:   { label: "Minotaur (2.50 m · Bull Horns & Bovine Build)", heightMeters: 2.50, family: "troll" },
    // Metasapients (Run Faster & Data Trails)
    pixie:      { label: "Pixie (0.45 m · Winged Fey)", heightMeters: 0.45, family: "elf", hasWings: true },
    sasquatch:  { label: "Sasquatch (2.70 m · Broad Forest Giant)", heightMeters: 2.70, family: "troll" },
    ai:         { label: "A.I. (Matrix Persona · Non-Physical)", heightMeters: 1.70, family: "ai", specialRenderer: "ai_core" },
    centaur:    { label: "Centaur (Non-Humanoid Quadruped Chassis)", heightMeters: 2.10, family: "exotic", specialRenderer: "non_humanoid" },
    naga:       { label: "Naga (Non-Humanoid Serpentine Chassis)", heightMeters: 2.00, family: "exotic", specialRenderer: "non_humanoid" }
  };

  /**
   * Avgör om karaktären är en Shapeshifter (visar astral dubbelnatus-ring runt sin skiftform).
   * @param {string} metatypeName
   * @returns {boolean}
   */
  function isShapeshifter(metatypeName) {
    return /shapeshifter/i.test(String(metatypeName || ""));
  }

  /**
   * Avgör exakt 3D-morfprofil utifrån karaktärens metatyp och ev. metavariant.
   * @param {string} metatypeName
   * @param {string} [metavariantName]
   * @returns {string}
   */
  function resolveMorphId(metatypeName, metavariantName) {
    const combined = `${metatypeName || ""} ${metavariantName || ""}`.toLowerCase();
    // 1. A.I. & icke-humanoida metasapients först
    if (/\ba\.i\.|artificial intelligence|e-ghost|xenosapient|protosapient/.test(combined)) return "ai";
    if (/centaur/.test(combined)) return "centaur";
    if (/\bnaga\b/.test(combined)) return "naga";
    if (/pixie/.test(combined)) return "pixie";
    if (/sasquatch/.test(combined)) return "sasquatch";
    // 2. Specifika metavarianter (matchas före sina föräldra-metatyper!)
    if (/nartaki/.test(combined)) return "nartaki";
    if (/minotaur/.test(combined)) return "minotaur";
    if (/fomorian|fomori/.test(combined)) return "fomorian";
    if (/cyclops/.test(combined)) return "cyclops";
    if (/\bgiant\b/.test(combined)) return "giant";
    if (/\boni\b/.test(combined)) return "oni";
    if (/satyr/.test(combined)) return "satyr";
    if (/hobgoblin/.test(combined)) return "hobgoblin";
    if (/\bogre\b/.test(combined)) return "ogre";
    if (/gnome/.test(combined)) return "gnome";
    if (/hanuman/.test(combined)) return "hanuman";
    if (/koborokuru/.test(combined)) return "koborokuru";
    if (/menehune/.test(combined)) return "menehune";
    if (/dryad/.test(combined)) return "dryad";
    if (/nocturna/.test(combined)) return "nocturna";
    if (/wakyambi/.test(combined)) return "wakyambi";
    if (/xapiri/.test(combined)) return "xapiri";
    // 3. Kärn-5 (gäller även Shapeshifter med vald skiftform, t.ex. "Shapeshifter: Lupine (Elf)")
    if (/troll/.test(combined)) return "troll";
    if (/\bork\b/.test(combined)) return "ork";
    if (/dwarf/.test(combined)) return "dwarf";
    if (/\belf\b/.test(combined)) return "elf";
    return "human";
  }

  /**
   * Äkta anatomisk könsmorfning (MakeHuman-proxymesher levereras i neutral 0.5-pose;
   * detta ger tydliga manliga resp. kvinnliga axel-, midje-, höft-, bäcken- och käkproportioner
   * på BÅDE meshen och det inre 3D-skelettet).
   * @param {[number, number, number]} pt
   * @param {"male"|"female"} gender
   * @returns {[number, number, number]}
   */
  function morphGenderPoint(pt, gender) {
    let x = pt[0];
    let y = pt[1];
    let z = pt[2];
    const absX = Math.abs(x);
    const zCenter = -0.072;

    if (gender === "female") {
      const shMask = gauss(y, 1.37, 0.11);
      const neckMask = gauss(y, 1.47, 0.05) * (1 - smoothstep(0.06, 0.15, absX));
      const waistMask = gauss(y, 1.09, 0.09) * (1 - smoothstep(0.14, 0.24, absX));
      const hipMask = gauss(y, 0.91, 0.11);
      const bustMask = gauss(y, 1.285, 0.048) * gauss(absX, 0.072, 0.048) * smoothstep(-0.02, 0.035, z);
      const jawMask = gauss(y, 1.545, 0.032);

      x *= 1 - shMask * 0.045 - neckMask * 0.04 - waistMask * 0.04 + hipMask * 0.03 - jawMask * 0.03;
      z = zCenter + (z - zCenter) * (1 - shMask * 0.03 - waistMask * 0.03 + hipMask * 0.03);
      z += bustMask * 0.018;
      y -= bustMask * 0.004;
      if (z < zCenter) z -= hipMask * 0.005;
      return [x, y, z];
    }

    const shMask = gauss(y, 1.38, 0.12);
    const chestMask = gauss(y, 1.29, 0.11);
    const waistMask = gauss(y, 1.09, 0.09) * (1 - smoothstep(0.15, 0.25, absX));
    const hipMask = gauss(y, 0.91, 0.10);
    const jawMask = gauss(y, 1.545, 0.032);

    x *= 1 + shMask * 0.10 + waistMask * 0.07 - hipMask * 0.06 + jawMask * 0.05;
    z = zCenter + (z - zCenter) * (1 + chestMask * 0.08 + waistMask * 0.05 - hipMask * 0.04);
    return [x, y, z];
  }

  /**
   * Kontinuerlig 3D-anatomimorfning för alla metatyper & metavarianter (används på både meshen och 3D-skelettet).
   * @param {[number, number, number]} pt
   * @param {string} morphId
   * @param {"male"|"female"} [gender]
   * @returns {[number, number, number]}
   */
  function morphPoint(pt, morphId, gender) {
    const basePt = gender ? morphGenderPoint(pt, gender) : pt;
    if (!morphId || morphId === "human" || morphId === "nartaki" || morphId === "ai" || morphId === "centaur" || morphId === "naga") {
      return [basePt[0], basePt[1], basePt[2]];
    }

    let x = basePt[0];
    let y = basePt[1];
    let z = basePt[2];
    const absX = Math.abs(x);
    const rawAbsX = Math.abs(pt[0]);
    const signX = x >= 0 ? 1 : -1;
    const zCenter = -0.072;

    // === ELF & ELF-VARIANTER (Elf, Dryad, Nocturna, Wakyambi, Xapiri, Pixie) ===
    if (morphId === "elf" || morphId === "dryad" || morphId === "nocturna" || morphId === "wakyambi" || morphId === "xapiri" || morphId === "pixie") {
      if (morphId === "pixie") {
        // Pixie (~0.45 m): nätt, finlemmad fe-silhuett (skalas likformigt till ~0.32x så 3D-kameran ramar in den skarpt)
        const s = 0.34;
        const bodyMask = 1 - smoothstep(1.44, 1.52, pt[1]);
        const px = x * s * (1 - bodyMask * 0.07);
        const pz = zCenter * s + (z - zCenter) * s * (1 - bodyMask * 0.07);
        const py = y * s;
        return [px, py, pz];
      }
      const bodyMask = 1 - smoothstep(1.44, 1.52, pt[1]);
      const slim = morphId === "dryad" ? 0.07 : (morphId === "nocturna" ? 0.06 : (morphId === "wakyambi" ? 0.055 : 0.04));
      const legBodyScale = morphId === "dryad" ? 0.97 : (morphId === "nocturna" ? 1.13 : (morphId === "wakyambi" ? 1.24 : 1.07));
      x *= 1 - bodyMask * slim;
      z = zCenter + (z - zCenter) * (1 - bodyMask * slim);
      const neckY = 1.46;
      if (pt[1] <= neckY) {
        y = pt[1] * legBodyScale;
      } else {
        y = neckY * legBodyScale + (pt[1] - neckY) * (morphId === "dryad" ? 0.96 : 1.0);
      }
      return [x, y, z];
    }

    // === GNOME (0.85 m — kompakt, nätt & neotenisk) ===
    if (morphId === "gnome") {
      const headBlend = smoothstep(1.45, 1.54, pt[1]);
      const neckY = 1.48;
      const mapGnomeY = (rawY) => {
        if (rawY <= 0.80) return rawY * 0.42;
        if (rawY <= 0.94) {
          const t = (rawY - 0.80) / 0.14;
          return 0.80 * 0.42 + (rawY - 0.80) * (0.42 + 0.08 * t);
        }
        const y94 = 0.80 * 0.42 + 0.14 * 0.50;
        if (rawY <= neckY) return y94 + (rawY - 0.94) * 0.58;
        return y94 + (neckY - 0.94) * 0.58 + (rawY - neckY) * 0.78;
      };
      const wScale = 0.82 * headBlend + 0.74 * (1 - headBlend);
      const dScale = 0.82 * headBlend + 0.75 * (1 - headBlend);
      return [x * wScale, mapGnomeY(y), zCenter * 0.75 + (z - zCenter) * dScale];
    }

    // === DWARF & DWARF-VARIANTER (Dwarf, Hanuman, Koborokuru, Menehune) ===
    if (morphId === "dwarf" || morphId === "hanuman" || morphId === "koborokuru" || morphId === "menehune") {
      const headBlend = smoothstep(1.45, 1.54, pt[1]);
      const neckY = 1.48;
      const mapDwarfY = (rawY) => {
        if (rawY <= 0.78) return rawY * 0.56;
        if (rawY <= 0.94) {
          const t = (rawY - 0.78) / 0.16;
          return 0.78 * 0.56 + (rawY - 0.78) * (0.56 + 0.14 * t);
        }
        const y94 = 0.78 * 0.56 + 0.16 * 0.70;
        if (rawY <= neckY) return y94 + (rawY - 0.94) * 0.84;
        return y94 + (neckY - 0.94) * 0.84 + (rawY - neckY) * 0.96;
      };

      const upperBody = smoothstep(0.92, 1.24, pt[1]) * (1 - headBlend);
      const waistFill = gauss(pt[1], 1.08, 0.11) * (1 - smoothstep(0.14, 0.24, rawAbsX));
      const lowerLeg  = 1 - smoothstep(0.42, 0.62, pt[1]);
      const neckZone  = gauss(pt[1], 1.465, 0.055) * (1 - smoothstep(0.07, 0.17, rawAbsX));
      const trapSlope = gauss(pt[1], 1.425, 0.050) * gauss(rawAbsX, 0.115, 0.065);
      const extraBroad = (morphId === "menehune" || morphId === "koborokuru") ? 0.03 : 0;
      const armReachLen = morphId === "hanuman" ? 0.88 : 0.80; // Hanuman har något längre simian-armar

      const armReachBlend = (rawAbsX >= 0.28)
        ? (1 - headBlend)
        : smoothstep(0.19, 0.27, rawAbsX) * smoothstep(1.02, 1.16, pt[1]) * (1 - headBlend);
      const torsoW = 1.06 * headBlend
        + (1 - headBlend) * (1.08 + extraBroad + upperBody * 0.09 + waistFill * 0.06 + lowerLeg * 0.08)
        + neckZone * 0.22;
      const torsoD = 1.06 * headBlend
        + (1 - headBlend) * (1.08 + extraBroad + upperBody * 0.09 + waistFill * 0.07 + lowerLeg * 0.08)
        + neckZone * 0.16;

      let mx = x * torsoW;
      let my = mapDwarfY(y) + trapSlope * 0.016;
      let mz = zCenter + (z - zCenter) * torsoD;

      if (armReachBlend > 0.001) {
        const alongX = Math.max(0, rawAbsX - 0.195);
        const targetAbsX = 0.195 * torsoW + alongX * armReachLen;
        mx = signX * (Math.abs(mx) * (1 - armReachBlend) + targetAbsX * armReachBlend);

        const shoulderZ = zCenter + (-0.095 - zCenter) * torsoD;
        const targetZ = shoulderZ + (z - (-0.095)) * armReachLen;
        mz = mz * (1 - armReachBlend) + targetZ * armReachBlend;
      }
      return [mx, my, mz];
    }

    // === ORK & ORK-VARIANTER (Ork, Oni, Satyr, Ogre, Hobgoblin) ===
    if (morphId === "ork" || morphId === "oni" || morphId === "satyr" || morphId === "ogre" || morphId === "hobgoblin") {
      const bodyCore = 1 - smoothstep(1.44, 1.54, pt[1]);
      const vTaper = smoothstep(0.88, 1.38, pt[1]) * (1 - smoothstep(1.44, 1.56, pt[1]));
      const bulk = morphId === "ogre" ? 0.17 : (morphId === "hobgoblin" ? 0.03 : (morphId === "satyr" ? 0.06 : 0.10));
      const vPow = morphId === "ogre" ? 0.11 : (morphId === "hobgoblin" ? 0.04 : 0.09);
      const heightScale = (morphId === "hobgoblin" || morphId === "satyr") ? 1.03 : 1.07;

      x *= 1 + bodyCore * bulk + vTaper * vPow;
      z = zCenter + (z - zCenter) * (1 + bodyCore * (morphId === "ogre" ? 0.20 : bulk) + vTaper * vPow);

      // Satyr: diskret digitigrad vinkel på underben/has (bockben-silhuett utan trasig meshtopologi)
      if (morphId === "satyr" && pt[1] < 0.62) {
        const kneeShift = gauss(pt[1], 0.48, 0.10);
        const hockShift = gauss(pt[1], 0.24, 0.09);
        z += kneeShift * 0.028 - hockShift * 0.038;
      }

      const neckY = 1.46;
      if (pt[1] <= neckY) {
        y = pt[1] * heightScale;
      } else {
        y = neckY * heightScale + (pt[1] - neckY) * 1.0;
      }
      const headMask = smoothstep(1.49, 1.55, pt[1]);
      if (headMask > 0.001) {
        const brow = gauss(pt[1], 1.636, 0.022) * smoothstep(-0.01, 0.032, pt[2]);
        const jaw = gauss(pt[1], 1.545, 0.034) * smoothstep(-0.04, 0.022, pt[2]);
        const jawW = morphId === "hobgoblin" ? 0.06 : (morphId === "ogre" ? 0.20 : 0.14);
        z += brow * 0.016 + jaw * 0.016;
        x *= 1 + jaw * jawW;
      }
      return [x, y, z];
    }

    // === TROLL, TROLL-VARIANTER & SASQUATCH (Troll, Minotaur, Fomorian, Giant, Cyclops, Sasquatch) ===
    const isGiant     = morphId === "giant";
    const isMinotaur  = morphId === "minotaur";
    const isFomorian  = morphId === "fomorian";
    const isCyclops   = morphId === "cyclops";
    const isSasquatch = morphId === "sasquatch";

    const bodyCore = 1 - smoothstep(1.45, 1.54, pt[1]);
    const upperPower = smoothstep(0.90, 1.38, pt[1]) * (1 - smoothstep(1.44, 1.55, pt[1]));
    const chestBarrel = gauss(pt[1], 1.26, 0.24);
    const legZone = 1 - smoothstep(0.78, 0.96, pt[1]);

    const coreW = isMinotaur ? 0.40 : (isGiant ? 0.36 : (isSasquatch ? 0.38 : 0.34));
    const upperW = isMinotaur ? 0.30 : (isSasquatch ? 0.28 : 0.24);
    x *= 1 + bodyCore * coreW + upperPower * upperW;
    z = zCenter + (z - zCenter) * (1 + bodyCore * (coreW - 0.04) + chestBarrel * 0.22);

    if (legZone > 0.001) {
      const footMask = 1 - smoothstep(0.05, 0.14, pt[1]);
      x *= 1 + legZone * 0.10 + footMask * 0.16;
      z = zCenter + (z - zCenter) * (1 + legZone * 0.12 + footMask * 0.22);
    }

    const neckMask = gauss(pt[1], 1.46, 0.055) * (1 - smoothstep(0.10, 0.22, absX));
    x *= 1 + neckMask * (isMinotaur ? 0.48 : 0.38);
    z = zCenter + (z - zCenter) * (1 + neckMask * 0.30);

    // Längre (+1 Reach), rena armar utan finger-stretching
    const headCut = smoothstep(1.42, 1.48, pt[1]);
    const armMask = (rawAbsX >= 0.28)
      ? (1 - headCut)
      : smoothstep(0.19, 0.28, rawAbsX) * smoothstep(1.02, 1.16, pt[1]) * (1 - headCut);
    if (armMask > 0.001) {
      const alongArm = Math.max(0, rawAbsX - 0.19);
      const reachMul = isSasquatch ? 0.32 : 0.24;
      x += signX * alongArm * reachMul * armMask;
      y -= alongArm * (isSasquatch ? 0.20 : 0.14) * armMask;
    }

    // Höjdskalning per gigantvariant
    const neckY = 1.46;
    const hBody = isGiant ? 1.54 : (isSasquatch ? 1.42 : (isCyclops ? 1.38 : 1.34));
    const hHead = isGiant ? 1.04 : (isFomorian ? 0.96 : 0.90);
    if (pt[1] <= neckY) {
      y = y * hBody;
    } else {
      y = neckY * hBody + (y - neckY) * hHead;
    }

    const headMask = smoothstep(1.49, 1.55, pt[1]);
    if (headMask > 0.001) {
      const headCz = -0.055;
      x *= 1 - headMask * (isGiant ? 0.02 : 0.06);
      z = headCz + (z - headCz) * (1 + headMask * 0.06);

      // Samtliga troll-varianter & Sasquatch får kraftig skulpterad ögonbrynsbåge & käke (anpassad per variant)
      const brow = gauss(pt[1], 1.638, 0.022) * smoothstep(-0.01, 0.035, pt[2]);
      const browAmt = isFomorian ? 0.022 : (isGiant ? 0.026 : (isSasquatch ? 0.036 : 0.032));
      z += brow * browAmt;
      y -= brow * 0.006;

      // Cyclops: stäng de två laterala människoögongroparna mjukt så pannan är hel hud runt det centrala ögat
      if (isCyclops && pt[2] > 0.002 && Math.abs(pt[0]) > 0.012 && Math.abs(pt[0]) < 0.052) {
        const eyeHole = gauss(pt[1], 1.632, 0.010) * gauss(Math.abs(pt[0]), 0.030, 0.014);
        if (eyeHole > 0.01) {
          const targetY = headYFor("cyclops", 1.632);
          y = y * (1 - eyeHole * 0.88) + targetY * (eyeHole * 0.88);
          z += eyeHole * 0.010;
        }
      }

      const nose = gauss(pt[1], 1.60, 0.022) * gauss(absX, 0.0, 0.024) * smoothstep(0.01, 0.04, pt[2]);
      x *= 1 + nose * (isMinotaur ? 0.30 : (isSasquatch ? 0.32 : (isFomorian ? 0.16 : 0.22)));

      const jaw = gauss(pt[1], 1.545, 0.036) * smoothstep(-0.05, 0.025, pt[2]);
      const jawW = isMinotaur ? 0.32 : (isSasquatch ? 0.30 : (isFomorian ? 0.20 : (isGiant ? 0.24 : 0.28)));
      x *= 1 + jaw * jawW;
      z += jaw * (isMinotaur ? 0.040 : (isSasquatch ? 0.038 : (isFomorian ? 0.022 : 0.032)));
    }

    if (pt[1] < 0.03) y = pt[1];
    return [x, y, z];
  }

  /**
   * Hjälpfunktion för huvud-Y givet morphId.
   */
  function headYFor(morphId, rawY) {
    return morphPoint([0, rawY, 0], morphId, "male")[1];
  }

  /**
   * Genererar spetsiga 3D-öron (Elf: slanka · Nocturna: extra långa · Ork/Hobgoblin/Oni/Troll: vassa).
   */
  function buildPointedEarsGeometry(baseVertCount, morphId) {
    const verts = [];
    const faces = [];
    const rings = 4;
    const sides = 6;
    const isNocturna = morphId === "nocturna";
    const isPixie = morphId === "pixie";
    const isElfFam = METATYPE_META[morphId]?.family === "elf";
    const isTrollFam = METATYPE_META[morphId]?.family === "troll";
    const sc = isPixie ? 0.36 : 1.0;

    const rootX = (isTrollFam ? 0.078 : (isElfFam ? 0.072 : 0.080)) * sc;
    const rootY = headYFor(morphId, 1.610);
    const rootZ = -0.042 * sc;
    const lenX = (isNocturna ? 0.074 : (isElfFam ? 0.052 : (isTrollFam ? 0.042 : 0.048))) * sc;
    const lenY = (isNocturna ? 0.046 : (isElfFam ? 0.034 : 0.030)) * sc;
    const lenZ = (isNocturna ? -0.040 : (isElfFam ? -0.028 : -0.022)) * sc;

    for (const side of [-1, 1]) {
      const startIdx = baseVertCount + verts.length;
      for (let r = 0; r <= rings; r++) {
        const t = r / rings;
        const cx = side * (rootX + t * lenX);
        const cy = rootY + t * lenY;
        const cz = rootZ + t * lenZ;
        const radY = r === rings ? 0.0004 : Math.max(0.001, (isElfFam ? 0.014 : 0.016) * sc * (1 - t * 0.85));
        const radZ = r === rings ? 0.0004 : Math.max(0.0008, 0.007 * sc * (1 - t * 0.85));
        for (let s = 0; s < sides; s++) {
          const ang = (s / sides) * Math.PI * 2;
          verts.push([cx, cy + Math.cos(ang) * radY, cz + Math.sin(ang) * radZ]);
        }
      }
      for (let r = 0; r < rings; r++) {
        for (let s = 0; s < sides; s++) {
          const sNext = (s + 1) % sides;
          const a = startIdx + r * sides + s;
          const b = startIdx + r * sides + sNext;
          const c = startIdx + (r + 1) * sides + sNext;
          const d = startIdx + (r + 1) * sides + s;
          if (side > 0) faces.push([a, b, c, d]);
          else faces.push([a, d, c, b]);
        }
      }
    }
    return { verts, faces };
  }

  /**
   * Genererar 3D-betar (tusks) anpassade till Troll/Minotaur resp. Ork/Oni/Ogre/Hobgoblin.
   */
  function buildTusksGeometry(baseVertCount, morphId) {
    const verts = [];
    const faces = [];
    const tuskRings = 6;
    const tuskSides = 8;
    const isTrollFam = METATYPE_META[morphId]?.family === "troll";
    const sc = isTrollFam
      ? ((morphId === "fomorian" || morphId === "giant") ? 0.78 : 1.05)
      : (morphId === "ogre" || morphId === "hobgoblin" ? 0.56 : 0.72);
    const yRoot = headYFor(morphId, 1.552);
    const yRise = isTrollFam ? 0.040 : 0.026 * (sc / 0.72);
    const zRoot = isTrollFam ? 0.056 : 0.032;
    const zOut  = isTrollFam ? 0.028 : 0.018;
    const xBase = isTrollFam ? 0.022 : 0.020;

    for (const side of [-1, 1]) {
      const startIdx = baseVertCount + verts.length;
      for (let r = 0; r <= tuskRings; r++) {
        const t = r / tuskRings;
        const cx = side * (xBase + t * 0.007 * sc);
        const cy = yRoot + t * yRise;
        const cz = zRoot + Math.sin(t * Math.PI * 0.62) * zOut;
        const rad = r === tuskRings ? 0.0004 : Math.max(0.0014, 0.0082 * sc * Math.pow(1 - t * 0.84, 0.95));
        for (let s = 0; s < tuskSides; s++) {
          const ang = (s / tuskSides) * Math.PI * 2;
          verts.push([cx + Math.cos(ang) * rad, cy, cz + Math.sin(ang) * rad]);
        }
      }
      for (let r = 0; r < tuskRings; r++) {
        for (let s = 0; s < tuskSides; s++) {
          const sNext = (s + 1) % tuskSides;
          const a = startIdx + r * tuskSides + s;
          const b = startIdx + r * tuskSides + sNext;
          const c = startIdx + (r + 1) * tuskSides + sNext;
          const d = startIdx + (r + 1) * tuskSides + s;
          faces.push([a, b, c, d]);
        }
      }
    }
    return { verts, faces };
  }

  /**
   * Genererar kraftiga 3D-horn med distinkta stilar:
   * - "troll": klassiska halvmåneformade SR5-trollhorn
   * - "minotaur": tunga, breda, framåtsvepande tjurhorn
   * - "oni": skarpt uppåtböjda japanska oni-pannhorn
   * - "satyr": bakåt- och nedåtsvepta spiralformade bagghorn
   */
  function buildHornsGeometry(baseVertCount, morphId) {
    const verts = [];
    const faces = [];
    const rings = morphId === "satyr" ? 12 : 9;
    const sides = 10;
    const yBase = headYFor(morphId, 1.672);

    const curveAt = (side, t) => {
      if (morphId === "minotaur") {
        // Breda, massiva tjurhorn: rakt ut åt sidorna, sedan kraftigt framåt och uppåt
        return [
          side * (0.062 + Math.sin(t * Math.PI * 0.65) * 0.195 + t * 0.025),
          yBase - Math.sin(t * Math.PI * 0.35) * 0.015 + Math.pow(t, 1.7) * 0.135,
          -0.012 + Math.pow(t, 1.35) * 0.175
        ];
      }
      if (morphId === "oni") {
        // Skarpa japanska oni-horn högt på pannan: lätt utåt och spetsigt uppåt-framåt
        return [
          side * (0.036 + t * 0.046),
          yBase + 0.012 + t * 0.095 + t * t * 0.025,
          0.016 + Math.sin(t * Math.PI * 0.65) * 0.028
        ];
      }
      if (morphId === "satyr") {
        // Spiralformade bagghorn: upp från pannan, bakåt över tinningen och i båge framåt förbi örat
        const ang = t * Math.PI * 1.45;
        return [
          side * (0.042 + t * 0.088 + Math.sin(ang * 0.6) * 0.018),
          yBase + 0.010 + Math.sin(ang) * 0.052 - t * 0.042,
          -0.010 - (1 - Math.cos(ang)) * 0.058
        ];
      }
      // Standard Troll-halvmånehorn
      return [
        side * (0.056 + Math.sin(t * Math.PI * 0.72) * 0.125 + t * 0.020),
        yBase + Math.sin(t * Math.PI * 0.42) * 0.024 + t * t * 0.098,
        -0.006 + Math.sin(t * Math.PI * 0.55) * 0.022 + t * t * 0.068
      ];
    };

    const baseRad = morphId === "minotaur" ? 0.042 : (morphId === "oni" ? 0.018 : (morphId === "satyr" ? 0.022 : 0.034));

    for (const side of [-1, 1]) {
      const startIdx = baseVertCount + verts.length;
      for (let r = 0; r <= rings; r++) {
        const t = r / rings;
        const p = curveAt(side, t);
        const pNext = curveAt(side, Math.min(1, t + 0.02));
        const pPrev = curveAt(side, Math.max(0, t - 0.02));
        const tx = pNext[0] - pPrev[0], ty = pNext[1] - pPrev[1], tz = pNext[2] - pPrev[2];
        const tLen = Math.hypot(tx, ty, tz) || 1;
        const ux = tx / tLen, uy = ty / tLen, uz = tz / tLen;

        let bx = -uz, by = 0, bz = ux;
        if (Math.hypot(bx, by, bz) < 0.05) { bx = 0; by = 1; bz = 0; }
        const bLen = Math.hypot(bx, by, bz) || 1;
        bx /= bLen; by /= bLen; bz /= bLen;

        const nx = uy * bz - uz * by;
        const ny = uz * bx - ux * bz;
        const nz = ux * by - uy * bx;
        const rad = r === rings ? 0.0005 : Math.max(0.003, baseRad * Math.pow(1 - t * 0.86, 1.05));

        for (let s = 0; s < sides; s++) {
          const ang = (s / sides) * Math.PI * 2;
          const ca = Math.cos(ang) * rad;
          const sa = Math.sin(ang) * rad;
          verts.push([p[0] + bx * ca + nx * sa, p[1] + by * ca + ny * sa, p[2] + bz * ca + nz * sa]);
        }
      }

      for (let r = 0; r < rings; r++) {
        for (let s = 0; s < sides; s++) {
          const sNext = (s + 1) % sides;
          const a = startIdx + r * sides + s;
          const b = startIdx + r * sides + sNext;
          const c = startIdx + (r + 1) * sides + sNext;
          const d = startIdx + (r + 1) * sides + s;
          if (side > 0) faces.push([a, b, c, d]);
          else faces.push([a, d, c, b]);
        }
      }
    }
    return { verts, faces };
  }

  /**
   * Genererar förkalkade hudförbeningar (calcified dermal osteoderm plates) på Troll, Minotaur, Cyclops & Giant.
   * Snappar varje platta direkt mot närmaste faktiska kroppsvertex + ytans 3D-normal (0.000 m glapp på alla jättar!).
   */
  function buildTrollDermalPlatesGeometry(baseVertCount, morphId, gender, bodyVerts, bodyNorms) {
    const verts = [];
    const faces = [];

    const addPlate = (rawCenter, nx, ny, nz, rx, ry, thickness) => {
      let c = morphPoint(rawCenter, morphId, gender);
      let ux = nx, uy = ny, uz = nz;
      if (bodyVerts && bodyVerts.length) {
        let bestIdx = -1, bestD2 = Infinity;
        for (let i = 0; i < bodyVerts.length; i++) {
          const bv = bodyVerts[i];
          const dx = bv[0] - c[0], dy = bv[1] - c[1], dz = bv[2] - c[2];
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < bestD2) { bestD2 = d2; bestIdx = i; }
        }
        if (bestIdx >= 0) {
          c = bodyVerts[bestIdx];
          if (bodyNorms && bodyNorms[bestIdx]) {
            ux = bodyNorms[bestIdx][0];
            uy = bodyNorms[bestIdx][1];
            uz = bodyNorms[bestIdx][2];
          }
        }
      }
      const nLen = Math.hypot(ux, uy, uz) || 1;
      ux /= nLen; uy /= nLen; uz /= nLen;
      let tx = -uz, ty = 0, tz = ux;
      if (Math.hypot(tx, ty, tz) < 0.01) { tx = 1; ty = 0; tz = 0; }
      const tLen = Math.hypot(tx, ty, tz) || 1;
      tx /= tLen; ty /= tLen; tz /= tLen;
      const bx = uy * tz - uz * ty;
      const by = uz * tx - ux * tz;
      const bz = ux * ty - uy * tx;

      const baseIdx = baseVertCount + verts.length;
      const sides = 6;
      for (let s = 0; s < sides; s++) {
        const ang = (s / sides) * Math.PI * 2;
        const ca = Math.cos(ang) * rx;
        const sa = Math.sin(ang) * ry;
        verts.push([
          c[0] + tx * ca + bx * sa - ux * 0.006,
          c[1] + ty * ca + by * sa - uy * 0.006,
          c[2] + tz * ca + bz * sa - uz * 0.006
        ]);
      }
      for (let s = 0; s < sides; s++) {
        const ang = (s / sides) * Math.PI * 2;
        const ca = Math.cos(ang) * rx * 0.58;
        const sa = Math.sin(ang) * ry * 0.58;
        verts.push([
          c[0] + tx * ca + bx * sa + ux * thickness,
          c[1] + ty * ca + by * sa + uy * thickness,
          c[2] + tz * ca + bz * sa + uz * thickness
        ]);
      }
      const apexIdx = baseVertCount + verts.length;
      verts.push([c[0] + ux * (thickness * 1.12), c[1] + uy * (thickness * 1.12), c[2] + uz * (thickness * 1.12)]);

      for (let s = 0; s < sides; s++) {
        const sNext = (s + 1) % sides;
        const a = baseIdx + s;
        const b = baseIdx + sNext;
        const c2 = baseIdx + sides + sNext;
        const d = baseIdx + sides + s;
        faces.push([a, b, c2, d]);
        faces.push([d, c2, apexIdx]);
      }
    };

    for (const side of [-1, 1]) {
      addPlate([side * 0.208, 1.392, -0.078], side * 0.78, 0.54, 0.16, 0.032, 0.024, 0.008);
      addPlate([side * 0.232, 1.368, -0.072], side * 0.84, 0.42, 0.20, 0.028, 0.022, 0.0075);
      addPlate([side * 0.252, 1.338, -0.068], side * 0.88, 0.28, 0.24, 0.024, 0.019, 0.007);
      addPlate([side * 0.224, 1.345, -0.092], side * 0.82, 0.32, -0.22, 0.022, 0.018, 0.0065);
      addPlate([side * 0.368, 1.162, -0.028], side * 0.74, 0.36, 0.38, 0.022, 0.016, 0.0065);
      addPlate([side * 0.395, 1.136, -0.005], side * 0.72, 0.34, 0.42, 0.020, 0.015, 0.006);
      addPlate([side * 0.422, 1.110,  0.016], side * 0.70, 0.32, 0.46, 0.018, 0.014, 0.0055);
    }
    return { verts, faces };
  }

  /**
   * Genererar en smidig, S-böjd gripsvans för Hanuman (Dwarf-metavariant, Run Faster).
   */
  function buildHanumanTailGeometry(baseVertCount, gender) {
    const verts = [];
    const faces = [];
    const rings = 14;
    const sides = 7;
    const root = morphPoint([0, 0.90, -0.145], "hanuman", gender);

    const curveAt = (t) => [
      root[0] + Math.sin(t * Math.PI * 1.15) * 0.095,
      root[1] - Math.sin(t * Math.PI * 0.65) * 0.08 + Math.pow(t, 1.6) * 0.30,
      root[2] - t * 0.34 - Math.sin(t * Math.PI) * 0.06
    ];

    const startIdx = baseVertCount;
    for (let r = 0; r <= rings; r++) {
      const t = r / rings;
      const p = curveAt(t);
      const pN = curveAt(Math.min(1, t + 0.02));
      const pP = curveAt(Math.max(0, t - 0.02));
      const tx = pN[0] - pP[0], ty = pN[1] - pP[1], tz = pN[2] - pP[2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      const ux = tx / tl, uy = ty / tl, uz = tz / tl;
      let bx = 1, by = 0, bz = 0;
      if (Math.abs(ux) > 0.9) { bx = 0; by = 1; bz = 0; }
      const nx = uy * bz - uz * by, ny = uz * bx - ux * bz, nz = ux * by - uy * bx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      const qx = nx / nl, qy = ny / nl, qz = nz / nl;
      const rx = uy * qz - uz * qy, ry = uz * qx - ux * qz, rz = ux * qy - uy * qx;
      const rad = r === rings ? 0.002 : Math.max(0.006, 0.022 * (1 - t * 0.62));
      for (let s = 0; s < sides; s++) {
        const ang = (s / sides) * Math.PI * 2;
        const ca = Math.cos(ang) * rad, sa = Math.sin(ang) * rad;
        verts.push([p[0] + qx * ca + rx * sa, p[1] + qy * ca + ry * sa, p[2] + qz * ca + rz * sa]);
      }
    }
    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < sides; s++) {
        const sn = (s + 1) % sides;
        const a = startIdx + r * sides + s;
        const b = startIdx + r * sides + sn;
        const c = startIdx + (r + 1) * sides + sn;
        const d = startIdx + (r + 1) * sides + s;
        faces.push([a, b, c, d]);
      }
    }
    return { verts, faces };
  }

  /**
   * Genererar ett stort, skulpterat centralt 3D-cyklopöga mitt i pannan/näsroten för Cyclops.
   */
  function buildCyclopsEyeGeometry(baseVertCount) {
    const verts = [];
    const faces = [];
    const lat = 6, lon = 10;
    const cy = headYFor("cyclops", 1.639);
    const cz = 0.044;
    const rx = 0.024, ry = 0.016, rz = 0.014;
    for (let i = 0; i <= lat; i++) {
      const phi = (i / lat) * Math.PI;
      for (let j = 0; j < lon; j++) {
        const theta = (j / lon) * Math.PI * 2;
        const nx = Math.sin(phi) * Math.cos(theta);
        const ny = Math.cos(phi);
        const nz = Math.sin(phi) * Math.sin(theta);
        verts.push([nx * rx, cy + ny * ry, cz + nz * rz]);
      }
    }
    for (let i = 0; i < lat; i++) {
      for (let j = 0; j < lon; j++) {
        const jn = (j + 1) % lon;
        const a = baseVertCount + i * lon + j;
        const b = baseVertCount + i * lon + jn;
        const c = baseVertCount + (i + 1) * lon + jn;
        const d = baseVertCount + (i + 1) * lon + j;
        faces.push([a, b, c, d]);
      }
    }
    return { verts, faces };
  }

  /**
   * Genererar graciösa, svängda, genomskinliga 3D-fevingar (övre + nedre vingpar) för Pixie,
   * förankrade rent bakom skulderbladen (skär aldrig genom bröstkorgen!).
   */
  function buildPixieWingsGeometry(baseVertCount, gender) {
    const verts = [];
    const faces = [];
    // Fäst vingrötterna vid yttre skulderbladskanten bakom ryggen (x=±0.088 före 0.34x-skala)
    // så inga vingtrianglar ligger mitt bakom det halvtransparenta bröstet i framvy!
    const rootL = morphPoint([-0.088, 1.35, -0.175], "pixie", gender);
    const rootR = morphPoint([ 0.088, 1.35, -0.175], "pixie", gender);

    const addCurvedWing = (root, side, rimPts) => {
      const idx0 = baseVertCount + verts.length;
      verts.push([root[0], root[1], root[2]]);
      for (const [dx, dy, dz] of rimPts) {
        verts.push([root[0] + side * dx, root[1] + dy, root[2] + dz]);
      }
      // Mjuka vingskivor från skulderbladsroten längs den välvda kanten
      for (let i = 1; i < rimPts.length; i++) {
        const f = [idx0, idx0 + i, idx0 + i + 1];
        faces.push(side > 0 ? f : [f[0], f[2], f[1]]);
      }
    };

    for (const [side, root] of [[-1, rootL], [1, rootR]]) {
      // Övre, graciöst svängd fe-/fjärilsvinge (helt bakom ryggen: dz < -0.02 hela vägen)
      addCurvedWing(root, side, [
        [0.024,  0.040, -0.032],
        [0.070,  0.084, -0.068],
        [0.132,  0.112, -0.108],
        [0.188,  0.108, -0.138],
        [0.214,  0.078, -0.150],
        [0.200,  0.036, -0.142],
        [0.156,  0.004, -0.118],
        [0.095, -0.014, -0.080],
        [0.036, -0.016, -0.040]
      ]);
      // Nedre, droppformad sekundärvinge (mjukt överlappad bakom ryggen)
      addCurvedWing([root[0], root[1] - 0.014, root[2] - 0.006], side, [
        [0.032, -0.008, -0.034],
        [0.088, -0.026, -0.078],
        [0.128, -0.058, -0.106],
        [0.130, -0.096, -0.108],
        [0.100, -0.120, -0.090],
        [0.058, -0.110, -0.064],
        [0.024, -0.072, -0.038],
        [0.008, -0.032, -0.020]
      ]);
    }
    return { verts, faces };
  }

  /**
   * TIER 2 — Nartaki (Shiva Arms): genererar ett äkta nedre armparet (vänster + höger arm + händer)
   * direkt från CC0 MakeHuman-topologin, inbäddat sömlöst i bröstkorgens sidor och vinklat 18° nedåt
   * så alla fyra armar solfjädrar ut rent utan kollision eller överlapp!
   */
  function buildNartakiExtraArmsGeometry(src, baseVertCount, gender) {
    const srcVerts = src.vertices;
    const srcFaces = src.faces;
    const isArmVert = (v) => {
      const ax = Math.abs(v[0]);
      // Fånga hela armen + skulderkulan (ax >= 0.148) utan att ta med höfter
      return (ax >= 0.24 && v[1] >= 0.72 && v[1] <= 1.46)
        || (ax >= 0.148 && v[1] >= 1.14 && v[1] <= 1.45);
    };

    const vertMap = new Map();
    const verts = [];
    const faces = [];

    const angleRad = -18 * Math.PI / 180; // Vinkla det nedre armparet 18° brantare nedåt
    const cosA = Math.cos(angleRad);
    const sinA = Math.sin(angleRad);

    for (let i = 0; i < srcFaces.length; i++) {
      const f = srcFaces[i];
      let armCount = 0;
      for (let k = 0; k < f.length; k++) {
        if (isArmVert(srcVerts[f[k]])) armCount++;
      }
      if (armCount < f.length) continue;

      const mappedFace = [];
      for (let k = 0; k < f.length; k++) {
        const oldIdx = f[k];
        let newIdx = vertMap.get(oldIdx);
        if (newIdx === undefined) {
          const p = morphGenderPoint(srcVerts[oldIdx], gender);
          const side = p[0] >= 0 ? 1 : -1;
          const pivX = side * 0.185;
          const pivY = 1.355;
          const pivZ = -0.095;

          // Lokala koordinater relativt axelleden (spegla X till positivt för symmetrisk nedåtrotation)
          const lx = (Math.abs(p[0]) - 0.185) * 0.94;
          const ly = (p[1] - pivY) * 0.94;
          const lz = (p[2] - pivZ) * 0.94;

          const rx = lx * cosA - ly * sinA;
          const ry = lx * sinA + ly * cosA;

          // Bädda in nedre axelroten djupt in i revbenskorgen (-0.056 m inåt, -0.155 m nedåt) så det är 0 glapp!
          verts.push([
            side * (Math.abs(pivX) - 0.056 + rx),
            pivY - 0.155 + ry,
            pivZ + 0.008 + lz
          ]);
          newIdx = baseVertCount + verts.length - 1;
          vertMap.set(oldIdx, newIdx);
        }
        mappedFace.push(newIdx);
      }
      faces.push(mappedFace);
    }
    return { verts, faces };
  }

  function computeVertexNormals(vertices, faces) {
    const norms = vertices.map(() => [0, 0, 0]);
    for (let i = 0; i < faces.length; i++) {
      const f = faces[i];
      const v0 = vertices[f[0]], v1 = vertices[f[1]], v2 = vertices[f[2]];
      const ax = v1[0] - v0[0], ay = v1[1] - v0[1], az = v1[2] - v0[2];
      const bx = v2[0] - v0[0], by = v2[1] - v0[1], bz = v2[2] - v0[2];
      const nx = ay * bz - az * by;
      const ny = az * bx - ax * bz;
      const nz = ax * by - ay * bx;
      for (let k = 0; k < f.length; k++) {
        const n = norms[f[k]];
        n[0] += nx; n[1] += ny; n[2] += nz;
      }
    }
    for (let i = 0; i < norms.length; i++) {
      const n = norms[i];
      const len = Math.hypot(n[0], n[1], n[2]) || 1;
      n[0] /= len; n[1] /= len; n[2] /= len;
    }
    return norms;
  }

  const meshCache = new Map();

  /**
   * Returnerar komplett 3D-mesh för vald metatyp/metavariant & kroppsram (male/female) på CC0-topologin.
   */
  function getMorphedMesh(baseMeshMod, morphId, opts) {
    const smooth = Boolean(opts && opts.smooth);
    const gender = (opts && opts.gender === "female") ? "female" : "male";
    const id = METATYPE_META[morphId] ? morphId : "human";

    const key = `${id}:${gender}:${smooth ? "smooth" : "base"}`;
    if (meshCache.has(key)) return meshCache.get(key);

    const src = baseMeshMod.getMesh({ smooth, gender });
    let allVerts = src.vertices.map((v) => morphPoint(v, id, gender));
    let allFaces = src.faces.slice();

    // Sömlös 3D-normalinflation för Dwarf-familjen (ej Gnome!) & Troll/Sasquatch-familjen
    const isDwarfBulk = id === "dwarf" || id === "hanuman" || id === "koborokuru" || id === "menehune";
    const isTrollBulk = id === "troll" || id === "minotaur" || id === "fomorian" || id === "giant" || id === "cyclops" || id === "sasquatch";
    if (isDwarfBulk || isTrollBulk) {
      const preNorms = computeVertexNormals(allVerts, allFaces);
      for (let i = 0; i < allVerts.length; i++) {
        const rv = src.vertices[i];
        const ax = Math.abs(rv[0]);
        const ry = rv[1];
        const rz = rv[2];
        const bodyMask = 1 - smoothstep(1.44, 1.52, ry);
        const footFlat = smoothstep(0.015, 0.075, ry);
        const dFromShoulder = Math.hypot(ax - 0.20, ry - 1.36, rz + 0.095);
        const isArmSide = smoothstep(0.28, 0.36, ax);
        const handKeep = (1 - smoothstep(0.32, 0.39, dFromShoulder) * isArmSide)
          * (1 - smoothstep(0.005, 0.045, rz) * smoothstep(0.31, 0.38, ax));
        const armMuscle = smoothstep(0.145, 0.235, ax) * smoothstep(0.90, 1.12, ry) * handKeep;
        const inflate = isTrollBulk
          ? (bodyMask * footFlat * armMuscle * (id === "minotaur" || id === "sasquatch" ? 0.028 : 0.024))
          : (bodyMask * footFlat * (0.008 * handKeep + armMuscle * 0.016));
        if (inflate > 0.0001) {
          const n = preNorms[i];
          const v = allVerts[i];
          allVerts[i] = [v[0] + n[0] * inflate, v[1] + n[1] * inflate, v[2] + n[2] * inflate];
        }
      }
    }

    let hornStartFace = Infinity;
    let dermalStartFace = Infinity;
    let tuskStartFace = Infinity;
    let wingStartFace = Infinity;

    // Tier 2: Nartaki 4-armad Shiva-geometri (ingår i kroppskanalen)
    if (id === "nartaki") {
      const extraArms = buildNartakiExtraArmsGeometry(src, allVerts.length, gender);
      allVerts = allVerts.concat(extraArms.verts);
      allFaces = allFaces.concat(extraArms.faces);
    }

    // Hanuman 3D-gripsvans (ingår i kroppskanalen)
    if (id === "hanuman") {
      const tail = buildHanumanTailGeometry(allVerts.length, gender);
      allVerts = allVerts.concat(tail.verts);
      allFaces = allFaces.concat(tail.faces);
    }

    // Spetsiga 3D-öron (Elf-familjen inkl. Pixie, Ork-familjen & ALLA Troll-varianter utom Sasquatch)
    const hasEars = METATYPE_META[id]?.family === "elf"
      || METATYPE_META[id]?.family === "ork"
      || (METATYPE_META[id]?.family === "troll" && id !== "sasquatch");
    if (hasEars) {
      const ears = buildPointedEarsGeometry(allVerts.length, id);
      allVerts = allVerts.concat(ears.verts);
      allFaces = allFaces.concat(ears.faces);
    }

    // 3D-horn (Troll halvmåne, Minotaur tjurhorn, Oni pannhorn, Satyr bagghorn — INTE Giant/Fomorian/Cyclops/Sasquatch)
    if (id === "troll" || id === "minotaur" || id === "oni" || id === "satyr") {
      hornStartFace = allFaces.length;
      const horns = buildHornsGeometry(allVerts.length, id);
      allVerts = allVerts.concat(horns.verts);
      allFaces = allFaces.concat(horns.faces);
    }

    // Förkalkade hudförbeningar på Troll, Minotaur, Cyclops & Giant (snappade direkt mot hudytans vertex & normal!)
    if (id === "troll" || id === "minotaur" || id === "cyclops" || id === "giant") {
      const bodyOnlyVerts = allVerts.slice(0, src.vertices.length);
      const bodyOnlyNorms = computeVertexNormals(bodyOnlyVerts, src.faces);
      dermalStartFace = allFaces.length;
      const dermal = buildTrollDermalPlatesGeometry(allVerts.length, id, gender, bodyOnlyVerts, bodyOnlyNorms);
      allVerts = allVerts.concat(dermal.verts);
      allFaces = allFaces.concat(dermal.faces);
    }

    // 3D-betar på ALLA Troll-varianter (utom Sasquatch) & hela Ork-familjen
    if ((METATYPE_META[id]?.family === "troll" && id !== "sasquatch") || METATYPE_META[id]?.family === "ork") {
      tuskStartFace = allFaces.length;
      const tusks = buildTusksGeometry(allVerts.length, id);
      allVerts = allVerts.concat(tusks.verts);
      allFaces = allFaces.concat(tusks.faces);
    }

    // Translucent 3D-fevingar för Pixie
    if (id === "pixie") {
      wingStartFace = allFaces.length;
      const wings = buildPixieWingsGeometry(allVerts.length, gender);
      allVerts = allVerts.concat(wings.verts);
      allFaces = allFaces.concat(wings.faces);
    }

    // Skulpterat centralt 3D-cyklopöga för Cyclops (renderas i ljus ögonsklerakanal)
    let cyclopsEyeStartFace = Infinity;
    if (id === "cyclops") {
      cyclopsEyeStartFace = allFaces.length;
      const cEye = buildCyclopsEyeGeometry(allVerts.length);
      allVerts = allVerts.concat(cEye.verts);
      allFaces = allFaces.concat(cEye.faces);
    }

    const allNorms = computeVertexNormals(allVerts, allFaces);
    const metaDef = METATYPE_META[id];
    const gLabel = gender === "female" ? "Female" : "Male";

    const result = {
      meta: {
        ...src.meta,
        id: `makehuman_${id}_${gender}`,
        label: `${metaDef.label} · ${gLabel}`,
        heightMeters: metaDef.heightMeters,
        tint: metaDef.tint || null,
        singleEye: Boolean(metaDef.singleEye),
        fourArms: Boolean(metaDef.fourArms),
        specialRenderer: metaDef.specialRenderer || null,
        vertexCount: allVerts.length,
        faceCount: allFaces.length,
        morphId: id,
        gender,
        hornStartFace,
        dermalStartFace,
        tuskStartFace,
        wingStartFace,
        cyclopsEyeStartFace
      },
      vertices: allVerts,
      faces: allFaces,
      vertexNormals: allNorms
    };
    meshCache.set(key, result);
    return result;
  }

  return {
    METATYPE_META,
    isShapeshifter,
    resolveMorphId,
    morphGenderPoint,
    morphPoint,
    getMorphedMesh
  };
})();
