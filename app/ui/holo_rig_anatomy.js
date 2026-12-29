/**
 * SIXTH WORLD NEXUS — 3D CHARACTER RIG ANATOMY, SKELETON & HARDWARE OVERLAYS
 * Exponerad på window.SR5HoloRigAnatomy (Milestone B av 3.1.1).
 * Innehåller uppmätta 3D-ledkoordinater inuti den verifierade CC0 MakeHuman-basmeshen
 * (male1591.obj, 1.75 m), kroppsdelstaggning för Obvious/Synthetic Cyberlimbs,
 * internt 3D-skelett (Bone Lacing / Wired Reflexes / Bioware) och normal-offset Armor Shells.
 */
window.SR5HoloRigAnatomy = (function() {
  // Uppmätta anatomiska landmärken från MakeHuman CC0 male1591.obj (fötter y=0, hjässa y=1.75 m)
  const HUMAN_JOINTS = Object.freeze({
    skullCenter: [0, 1.682, -0.068],
    spine: [
      [0, 1.525, -0.085], // C1
      [0, 1.445, -0.095], // C7
      [0, 1.335, -0.104], // T4
      [0, 1.225, -0.101], // T8
      [0, 1.115, -0.092], // T12
      [0, 1.015, -0.085], // L3
      [0, 0.915, -0.094]  // Sacrum
    ],
    ribs: [
      { y: 1.365, z: -0.068, rx: 0.112, rz: 0.068 },
      { y: 1.315, z: -0.064, rx: 0.128, rz: 0.078 },
      { y: 1.265, z: -0.062, rx: 0.132, rz: 0.080 },
      { y: 1.215, z: -0.063, rx: 0.126, rz: 0.076 },
      { y: 1.165, z: -0.066, rx: 0.112, rz: 0.068 }
    ],
    pelvis: { y: 0.91, z: -0.080, rx: 0.116, rz: 0.062 },
    clavicleRoot: [0, 1.382, -0.086],
    shoulders: { left: [0.200, 1.375, -0.095], right: [-0.200, 1.375, -0.095] },
    elbows:    { left: [0.355, 1.185, -0.072], right: [-0.355, 1.185, -0.072] },
    wrists:    { left: [0.465, 1.045,  0.059], right: [-0.465, 1.045,  0.059] },
    hips:      { left: [0.095, 0.89, -0.078], right: [-0.095, 0.89, -0.078] },
    knees:     { left: [0.130, 0.49, -0.068], right: [-0.130, 0.49, -0.068] },
    ankles:    { left: [0.175, 0.09, -0.082], right: [-0.175, 0.09, -0.082] },
    organs: {
      brainL:   [ 0.026, 1.692, -0.068],
      brainR:   [-0.026, 1.692, -0.068],
      eyeL:     [ 0.030, 1.632,  0.012],
      eyeR:     [-0.030, 1.632,  0.012],
      earL:     [ 0.078, 1.614, -0.076],
      earR:     [-0.078, 1.614, -0.076],
      datajack: [-0.074, 1.636, -0.034],
      trachea:  [ 0.000, 1.385, -0.052],
      heart:    [ 0.030, 1.285, -0.032],
      lungL:    [ 0.068, 1.300, -0.056],
      lungR:    [-0.068, 1.300, -0.056],
      liver:    [-0.052, 1.155, -0.044],
      kidneyL:  [ 0.052, 1.105, -0.092],
      kidneyR:  [-0.052, 1.105, -0.092],
      adrenalL: [ 0.042, 1.095, -0.072],
      adrenalR: [-0.042, 1.095, -0.072],
      nanoCore: [ 0.000, 1.210, -0.055]
    }
  });

  /**
   * Klassificerar varje quad i basmeshen (eller morfad Troll-mesh) till en anatomisk kroppsdel.
   * @param {number[][]} vertices
   * @param {number[]} face
   * @param {string} [morphId]
   * @returns {"head"|"torso"|"left_arm"|"right_arm"|"left_leg"|"right_leg"}
   */
  const regionCutCache = new Map();
  function getRegionCuts(morphId) {
    const key = morphId || "human";
    if (regionCutCache.has(key)) return regionCutCache.get(key);
    const mm = window.SR5HoloMetatypeMorphs;
    const cuts = mm && typeof mm.morphPoint === "function"
      ? {
          armXCut:  Math.abs(mm.morphPoint([0.178, 1.32, -0.072], key, "male")[0]),
          headYCut: mm.morphPoint([0, 1.465, -0.072], key, "male")[1],
          legYCut:  mm.morphPoint([0, 0.840, -0.072], key, "male")[1]
        }
      : { armXCut: 0.178, headYCut: 1.465, legYCut: 0.84 };
    regionCutCache.set(key, cuts);
    return cuts;
  }

  function classifyFaceRegion(vertices, face, morphId) {
    let cx = 0, cy = 0;
    for (let k = 0; k < face.length; k++) {
      const v = vertices[face[k]];
      cx += v[0];
      cy += v[1];
    }
    cx /= face.length;
    cy /= face.length;

    const { armXCut, headYCut, legYCut } = getRegionCuts(morphId);
    if (cy >= headYCut) return "head";
    if (cy < legYCut) return cx >= 0 ? "left_leg" : "right_leg";
    if (cx > armXCut) return "left_arm";
    if (cx < -armXCut) return "right_arm";
    return "torso";
  }

  /**
   * Förberäknar och cachar region-array för en mesh-instans.
   */
  function getFaceRegions(mesh) {
    if (mesh._faceRegions) return mesh._faceRegions;
    const faces = mesh.faces || mesh.triangles;
    const morphId = mesh.meta?.morphId || "human";
    const regs = new Array(faces.length);
    for (let i = 0; i < faces.length; i++) {
      regs[i] = classifyFaceRegion(mesh.vertices, faces[i], morphId);
    }
    mesh._faceRegions = regs;
    return regs;
  }

  /**
   * Analyserar karaktärens verkliga implantat och rustningar för att styra 3D-hologrammets lager.
   */
  function analyzeCharacterRigVisuals(state, mode) {
    const augs = Array.isArray(state?.augmentations) ? state.augmentations : [];
    const armors = Array.isArray(state?.armors) ? state.armors : [];

    let boneLacingType = "none";
    let neuralSpine = false;
    let bioOrgans = false;
    let dermalArmor = false;
    let dermalStyle = "none";

    const markers = {
      brain: false,
      datajack: false,
      optics: false,
      audio: false,
      heart: false,
      lungs: false,
      liver: false,
      stomach: false,
      kidneys: false,
      adrenals: false,
      muscles: false,
      dermal: false,
      chassis: false,
      nanoware: false,
      implantWeapon: false
    };

    const cyberlimbs = {
      left_arm: "none",
      right_arm: "none",
      left_leg: "none",
      right_leg: "none",
      torso: "none",
      head: "none"
    };

    let armAssignCount = 0;
    let legAssignCount = 0;

    for (const a of augs) {
      const name = String(a?.name || "");
      const cat = String(a?.category || "");
      const hay = `${name} ${cat}`;
      const type = String(a?.type || "").toLowerCase();
      const isObv = /obvious/i.test(name);
      const isSyn = /synthetic/i.test(name);
      const style = isObv ? "obvious" : (isSyn ? "synthetic" : "obvious");

      if (/bone lacing.*titanium|titanium.*bone/i.test(name)) boneLacingType = "titanium";
      else if (/bone lacing.*aluminum|aluminum.*bone/i.test(name)) { if (boneLacingType !== "titanium") boneLacingType = "aluminum"; }
      else if (/bone lacing.*plastic|plastic.*bone/i.test(name)) { if (boneLacingType === "none") boneLacingType = "plastic"; }
      else if (/bone density|spinal realignment|skeletal pneumaticity|joint replacement|elastic joints|enhanced articulation|smart articulation/i.test(hay)) { if (boneLacingType === "none") boneLacingType = "density"; }

      if (/wired reflexes|synaptic|move-by-wire|reaction enhancer|boosted reflexes|skillwire|active hardwire|damage compensator|trauma damper|reflex recorder|tremor reducer|bilateral coordination|mct biolink|flashback|reaction optimization|wired reflex opt/i.test(hay)) neuralSpine = true;
      if (/cerebral|cerebellum|mnemonic|pain editor|encephalon|math spu|sleep regulator|dream link|pushed|neocortical|cultured|attention coprocessor|knowledge|hyperthymesia|increased myelination|neuro retention|\bsynch\b|\bqualia\b|reception enhancer/i.test(hay)) markers.brain = true;
      if (/headware|datajack|control rig|simrig|skilljack|chipjack|commlink|cyberdeck|cranial|cortex bomb|data lock|olfactory|taste booster|tooth compartment|ultrasound|voice|vocal|troll roarer|orientation|radar sensor|synthlink|visualizer|false face|antenna grill|horn compartment|infrasonic|rfid|radio|telephone/i.test(hay)) markers.datajack = true;
      if (/eyeware|cybereye|cat's eyes|troll eyes|perfect eyes|spider eyes|additional eye|eye light|eye protector|nictitating|tetrachromacy|smartlink|flare|low-light|thermographic|vision|ocular|retinal|image link|display link|microscopic lens|targeting laser|camera \(2050\)|cosmetic modifications: eye/i.test(hay)) markers.optics = true;
      if (/earware|cyberear|audio|damper|select sound|spatial|balance augmenter|sound link|sound recorder|hearing|translat-ear|ear protector|antennae|expanded frequency|cosmetic modifications: ear/i.test(hay)) markers.audio = true;
      if (/synthacardium|cardio|heart|platelet|biomonitor|o-cells|oxyrush|neo-epo|vasocon|filtration system, blood|pathogenic|immune|immunization|cellular repair|revitilization|augmented healing|physical vigor|lifespan|leónization|therapeutic genetics|environmental microadaptation|tolerance|adaptation/i.test(hay)) markers.heart = true;
      if (/tracheal|air tank|lung|aquatic|oxygen|gill|cybergill|filtration system, air/i.test(hay)) markers.lungs = true;
      if (/toxin|liver|metabolism|anti-tox|nantidote|carcerand|clean metabolism/i.test(hay)) markers.liver = true;
      if (/gastric|digestive|stomach|chemgland|dietware|nutrition|biowaste|slimworm|digester|expanded volume/i.test(hay)) markers.stomach = true;
      if (/nephritic|kidney|dialysis/i.test(hay)) markers.kidneys = true;
      if (/adrenaline|suprathyroid|gland|endocrine|pheromone|hyper-glucagon|dareadrenaline/i.test(hay)) markers.adrenals = true;
      if (/muscle toner|muscle augmentation|muscle replacement|myostatin|double elastin/i.test(hay)) markers.muscles = true;
      if (/smuggling|auto injector|expanded reservoir|router|magnetic|cybersafety|holster|medkit|toolkit|statscan|pocket|busted ware|essence/i.test(hay)) { markers.chassis = true; }
      if (/dermal plating|subdermal/i.test(hay)) { dermalArmor = true; dermalStyle = "plating"; markers.dermal = true; }
      else if (/orthoskin|dragon hide|sealskin|sharkskin|penguin blubber|chemical repulsion|insulation|electroshock/i.test(hay)) { dermalArmor = true; if (dermalStyle !== "plating") dermalStyle = "orthoskin"; markers.dermal = true; }
      else if (/cosmetic|biosculpt|phenotype|tattoo|chameleon|chloroplast|skin|hair growth|casemod|steamers|masque|metaposeur|print removal|cybersuite|false face|breast|genitalia|reproductive|tail|tactile|touch link/i.test(hay)) { dermalArmor = true; if (dermalStyle === "none") dermalStyle = "cosmetic"; markers.dermal = true; }
      if (/nano|nanite|nanohive|symbiont|symbiote|geneware|genetic|transgenic|endosont|cleaner leech|adapsin|narco|reakt|solus|magnesense|anti-rad|implant medic|trauma control|markers|taggants|genewipe|reprint|shuffle|biodrone|cast|stirrup|seis|traces/i.test(hay)) markers.nanoware = true;
      if (/cyber implant weapon|bio-weapon|spur|hand razor|hand blade|foot blade|cybergun|shock hand|claw|fang|venom|acid|striking callus|grenade launcher|pistol|shotgun|submachine gun|flametosser|oral slasher|junkyard jaw|grapple gun|bone spike|electrical discharge|stinger|muzzle|sprayer|tusk|horns|weapon launcher|laser sight|silencer|clip port|overclocked/i.test(hay)) markers.implantWeapon = true;

      if (type === "bioware" || markers.brain || markers.heart || markers.lungs || markers.liver || markers.stomach || markers.kidneys || markers.adrenals || markers.muscles || markers.nanoware) {
        bioOrgans = true;
      }

      const explicitSide = String(a?.side || "").toLowerCase();
      if (/cyberarm|full arm|lower arm|upper arm|partial arm|cyberhand|obvious hand|synthetic hand|prosthetic hand|flex hand|grapple hand|remote cyberhand|modular.*hand|cyberfinger|snake fingers|fingertip|dynamic handprints|webbing \(hands\)|cyberfins \(hands\)|climbing claws \(hands\)|modular connector, (wrist|elbow|shoulder)|cyberlimb/i.test(hay)) {
        if (explicitSide === "left" || (explicitSide !== "right" && /left/i.test(name))) cyberlimbs.left_arm = style;
        else if (explicitSide === "right" || /right/i.test(name)) cyberlimbs.right_arm = style;
        else {
          if (armAssignCount === 0) cyberlimbs.right_arm = style;
          else cyberlimbs.left_arm = style;
          armAssignCount++;
        }
      } else if (/cyberleg|full leg|lower leg|partial leg|cyberfoot|obvious foot|synthetic foot|prosthetic foot|modular.*foot|monkey foot|raptor foot|foot anchor|skimmer|skates|digigrade|centaur|hydraulic jack|webbing \(feet\)|cyberfins \(feet\)|climbing claws \(feet\)|modular connector, (ankle|knee|hip)|liminal body/i.test(hay)) {
        if (explicitSide === "left" || (explicitSide !== "right" && /left/i.test(name))) cyberlimbs.left_leg = style;
        else if (explicitSide === "right" || /right/i.test(name)) cyberlimbs.right_leg = style;
        else {
          if (legAssignCount === 0) cyberlimbs.right_leg = style;
          else cyberlimbs.left_leg = style;
          legAssignCount++;
        }
      } else if (/cybertorso|obvious torso|synthetic torso/i.test(name)) {
        cyberlimbs.torso = style;
      } else if (/cyberskull|obvious skull|synthetic skull/i.test(name)) {
        cyberlimbs.head = style;
      }
    }

    let armorStyle = "none";
    let hasHelmet = false;
    let hasShield = false;
    let hasArmGuards = false;
    let hasLegGuards = false;
    for (const ar of armors) {
      if (ar?.equipped === false) continue;
      const name = String(ar?.name || "");
      const cat = String(ar?.category || "");
      const hay = `${name} ${cat}`;
      if (/shield/i.test(name)) { hasShield = true; continue; }
      if (/helmet|mask|ballistic mask/i.test(name)) { hasHelmet = true; continue; }
      if (/forearm guard|arms kit|bracer|gauntlet/i.test(name)) { hasArmGuards = true; continue; }
      if (/legs kit|snake mesh socks|greave|shin guard|boot/i.test(name)) { hasLegGuards = true; continue; }
      if (/full body|mil-spec|hardened|security armor|swat|riot|jumpsuit|form-fitting|bike racing|bunker gear|ghillie|desert suit|coldsuit|polar survival|arctic forces|hazmat|diving|environment|armored survivalist/i.test(hay)) armorStyle = "full_body";
      else if (/chameleon|sneaking|stealth|ruthenium/i.test(hay)) { if (armorStyle !== "full_body") armorStyle = "chameleon"; }
      else if (/\bcoat\b|duster|trench|cloak|greatcoat|overcoat/i.test(hay)) { if (armorStyle !== "full_body") armorStyle = "coat"; }
      else if (/\bvest\b|vitals kit|concealable|body armor.*vest/i.test(hay)) { if (armorStyle === "none") armorStyle = "vest"; }
      else if (/actioneer|synergist|high-fashion|mortimer|berwick|zoé|vashon|executive|business|clothing|dress|suit/i.test(hay)) { if (armorStyle === "none") armorStyle = "suit"; }
      else if (/jacket|biker|leather|chain mail|murder armor|armor/i.test(hay) || name.length > 0) {
        if (armorStyle === "none" || armorStyle === "vest" || armorStyle === "suit") armorStyle = "jacket";
      }
    }

    // Taktiska 3D-utrustningsmarkörer för Gear-läge (exakt arketyp per föremål ur hela 2 812-katalogen)
    const weapons = Array.isArray(state?.weapons) ? state.weapons : [];
    const gearList = Array.isArray(state?.gear) ? state.gear : [];
    const vehicles = Array.isArray(state?.vehicles) ? state.vehicles : [];
    const gearMarkers = {};
    if (hasHelmet) gearMarkers.armor_visor = true;
    if (hasShield) gearMarkers.shield = true;
    if (armorStyle === "full_body") gearMarkers.armor_visor = true;
    if (armorStyle === "jacket") gearMarkers.armor_collar = true;
    if (armorStyle === "coat") gearMarkers.armor_coat_kit = true;
    if (state?.cyberdeck?.active) gearMarkers.deck = true;

    for (const w of weapons) {
      if (w?.equipped === false) continue;
      const arch = classifyGearArchetype(w, "weapon");
      if (arch) gearMarkers[arch] = true;
    }
    for (const g of gearList) {
      if (g?.equipped === false) continue;
      const hay = `${g?.name || ""} ${g?.category || ""}`;
      // Abstrakta föremål (kontrakt, licenser, mat, tjänster) ritar inte automatiskt en 3D-ryggsäck
      if (/contract|upkeep|service|currency|food|beverage|lifestyle|docwagon|license/i.test(hay)) continue;
      const arch = classifyGearArchetype(g, "gear");
      if (arch) gearMarkers[arch] = true;
    }
    for (const v of vehicles) {
      const arch = classifyGearArchetype(v, "vehicle");
      if (arch) gearMarkers[arch] = true;
    }
    // Grupp-alias (endast nycklar som INTE är egna 3D-mesh-nycklar, så Contacts aldrig ritar ett Visir!)
    gearMarkers.primary = Boolean(gearMarkers.rifle || gearMarkers.sniper || gearMarkers.shotgun || gearMarkers.smg || gearMarkers.heavy || gearMarkers.bow);
    gearMarkers.melee = Boolean(gearMarkers.katana || gearMarkers.knife || gearMarkers.club || gearMarkers.grenade);
    gearMarkers.vehicles = Boolean(gearMarkers.drone_rotor || gearMarkers.drone_anthro || gearMarkers.vehicle_bike || gearMarkers.vehicle_car);

    const showSkeletonAuto = boneLacingType !== "none" || neuralSpine || bioOrgans || markers.optics || markers.datajack || markers.audio || markers.dermal || markers.implantWeapon;
    const armorRegions = new Set();
    if (mode === "gear" && (armorStyle !== "none" || hasHelmet || hasArmGuards || hasLegGuards)) {
      if (armorStyle !== "none") armorRegions.add("torso");
      if (hasArmGuards || armorStyle === "jacket" || armorStyle === "coat" || armorStyle === "suit" || armorStyle === "chameleon" || armorStyle === "full_body") {
        armorRegions.add("left_arm");
        armorRegions.add("right_arm");
      }
      if (hasLegGuards || armorStyle === "chameleon" || armorStyle === "full_body") {
        armorRegions.add("left_leg");
        armorRegions.add("right_leg");
      }
      if (hasHelmet || armorStyle === "full_body") {
        armorRegions.add("head");
      }
    }

    return {
      skeleton: { showAuto: showSkeletonAuto, boneLacingType, neuralSpine, bioOrgans },
      cyberlimbs,
      dermalArmor,
      dermalStyle,
      markers,
      gearMarkers,
      armorShell: {
        active: mode === "gear" && (armorStyle !== "none" || hasHelmet || hasArmGuards || hasLegGuards),
        style: armorStyle,
        helmet: hasHelmet,
        offsetMeters: armorStyle === "full_body" ? 0.022 : 0.015,
        regions: armorRegions
      }
    };
  }

  /**
   * Ritar det anatomiskt inpassade 3D-skelettet, neurala ryggraden och bio-organen inuti hologrammet.
   * Transformar varje led- och revbenspunkt genom samma kontinuerliga metatypmorf som meshen
   * så Trollets bredare bröstkorg, tjockare axlar och längre armar alltid sitter 100 % inuti kroppen.
   */
  function renderSkeletonAndOrgans(ctx, projWorld, visuals, timeMs, morphId, gender, selectedOrgan) {
    if (morphId === "ai" || morphId === "centaur" || morphId === "naga") return;
    const morph = window.SR5HoloMetatypeMorphs
      ? (pt) => window.SR5HoloMetatypeMorphs.morphPoint(pt, morphId || "human", gender || "male")
      : (pt) => pt;
    const proj = (pt) => projWorld(morph(pt));

    const skel = visuals.skeleton;
    const hasBoneAug = skel.boneLacingType !== "none";
    const skeletonSelected = selectedOrgan === "skeleton";
    const neuralSelected = selectedOrgan === "neural";
    const pulse = 0.5 + 0.5 * Math.sin(timeMs * 0.006);

    const boneColor = skeletonSelected
      ? "255, 196, 92"
      : (skel.boneLacingType === "titanium"
        ? "255, 210, 130"
        : (skel.boneLacingType === "aluminum"
          ? "220, 240, 255"
          : (skel.boneLacingType === "plastic"
            ? "105, 235, 195"
            : (skel.boneLacingType === "density" ? "245, 212, 128" : "155, 198, 214"))));
    const boneAlphaMul = skeletonSelected ? (1.45 + pulse * 0.25) : (hasBoneAug ? 1.35 : 0.72);
    const boneWidthAdd = skeletonSelected ? 1.4 : (skel.boneLacingType === "titanium" ? 1.2 : (hasBoneAug ? 0.85 : -0.3));

    const drawBone = (pA, pB, width, alpha, col) => {
      const a = proj(pA);
      const b = proj(pB);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = `rgba(${col || boneColor}, ${Math.min(1, alpha * (col ? 1 : boneAlphaMul)).toFixed(2)})`;
      ctx.lineWidth = Math.max(0.8, width + (col ? 0 : boneWidthAdd));
      ctx.lineCap = "round";
      ctx.stroke();
    };

    const drawJoint = (pt, rPx, alpha, col) => {
      const p = proj(pt);
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.2, rPx + (col ? 0 : boneWidthAdd * 0.45)), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${col || boneColor}, ${Math.min(1, alpha * (col ? 1 : boneAlphaMul)).toFixed(2)})`;
      ctx.fill();
    };

    const drawEllipseRing = (y, z, rx, rz, alpha, width, col) => {
      ctx.beginPath();
      const segs = 18;
      for (let i = 0; i <= segs; i++) {
        const ang = (i / segs) * Math.PI * 2;
        const p = proj([Math.cos(ang) * rx, y, z + Math.sin(ang) * rz]);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = `rgba(${col || boneColor}, ${Math.min(1, alpha * (col ? 1 : boneAlphaMul)).toFixed(2)})`;
      ctx.lineWidth = Math.max(0.7, width + (col ? 0 : boneWidthAdd * 0.55));
      ctx.stroke();
    };

    const J = HUMAN_JOINTS;

    // 1. Kranium (2 korsande anatomiska bågar inuti huvudet)
    drawEllipseRing(J.skullCenter[1], J.skullCenter[2], 0.056, 0.068, 0.42, 1.1);
    drawEllipseRing(J.skullCenter[1] + 0.045, J.skullCenter[2] - 0.005, 0.046, 0.056, 0.32, 0.9);

    // 2. Ryggrad (7 kotor + neural puls vid Wired Reflexes / Synaptic Booster)
    const spineActive = skel.neuralSpine || neuralSelected;
    const spineCol = spineActive ? "255, 196, 64" : (skeletonSelected || hasBoneAug ? null : boneColor);
    for (let i = 0; i < J.spine.length - 1; i++) {
      drawBone(J.spine[i], J.spine[i + 1], spineActive ? (neuralSelected ? 3.4 : 2.8) : 2.1, spineActive ? (0.68 + pulse * 0.30) : 0.52, spineCol);
    }
    for (let i = 0; i < J.spine.length; i++) {
      drawJoint(J.spine[i], spineActive ? (neuralSelected ? 3.2 : 2.6) : 1.9, spineActive ? 0.90 : 0.58, spineCol);
    }

    // 3. Bröstkorg (5 revbensbågar) & nyckelben (fäster vid bröstbenets överkant, ej i nacken)
    for (const rib of J.ribs) {
      drawEllipseRing(rib.y, rib.z, rib.rx, rib.rz, 0.38, 1.0);
    }
    drawBone(J.clavicleRoot || J.spine[2], J.shoulders.left, 1.8, 0.48);
    drawBone(J.clavicleRoot || J.spine[2], J.shoulders.right, 1.8, 0.48);

    // 4. Bäckenring
    drawEllipseRing(J.pelvis.y, J.pelvis.z, J.pelvis.rx, J.pelvis.rz, 0.44, 1.3);

    // 5. Arm- och benben (humerus, radius, femur, tibia — visar både Obvious och Synthetic cyberlemmars endoskelett)
    for (const side of ["left", "right"]) {
      const armMode = visuals.cyberlimbs[`${side}_arm`] || "none";
      const legMode = visuals.cyberlimbs[`${side}_leg`] || "none";
      const armCyber = armMode !== "none";
      const legCyber = legMode !== "none";
      const armSel = selectedOrgan === `limb:${side}_arm`;
      const legSel = selectedOrgan === `limb:${side}_leg`;
      const aCol = armSel ? "255, 196, 92" : (armMode === "obvious" ? "255, 175, 64" : (armMode === "synthetic" ? "130, 232, 255" : null));
      const lCol = legSel ? "255, 196, 92" : (legMode === "obvious" ? "255, 175, 64" : (legMode === "synthetic" ? "130, 232, 255" : null));

      drawBone(J.shoulders[side], J.elbows[side], armCyber ? 2.6 : 1.9, armSel ? 0.96 : (armCyber ? 0.78 : 0.46), aCol);
      drawBone(J.elbows[side], J.wrists[side], armCyber ? 2.2 : 1.6, armSel ? 0.96 : (armCyber ? 0.78 : 0.46), aCol);
      drawJoint(J.shoulders[side], armCyber ? 3.5 : 2.3, armSel ? 1.0 : (armCyber ? 0.88 : 0.55), aCol);
      drawJoint(J.elbows[side], armCyber ? 3.0 : 2.0, armSel ? 1.0 : (armCyber ? 0.88 : 0.55), aCol);
      drawJoint(J.wrists[side], armCyber ? 2.5 : 1.6, armSel ? 1.0 : (armCyber ? 0.84 : 0.50), aCol);

      drawBone(J.hips[side], J.knees[side], legCyber ? 2.8 : 2.2, legSel ? 0.96 : (legCyber ? 0.78 : 0.48), lCol);
      drawBone(J.knees[side], J.ankles[side], legCyber ? 2.4 : 1.8, legSel ? 0.96 : (legCyber ? 0.78 : 0.48), lCol);
      drawJoint(J.hips[side], legCyber ? 3.6 : 2.5, legSel ? 1.0 : (legCyber ? 0.88 : 0.55), lCol);
      drawJoint(J.knees[side], legCyber ? 3.2 : 2.2, legSel ? 1.0 : (legCyber ? 0.88 : 0.55), lCol);
      drawJoint(J.ankles[side], legCyber ? 2.5 : 1.7, legSel ? 1.0 : (legCyber ? 0.84 : 0.50), lCol);

      // Tier 2: Nartaki (Shiva Arms) — rita även det nedre armparets 3D-skelett i X-Ray!
      if (morphId === "nartaki") {
        const sSign = side === "left" ? 1 : -1;
        const ang = -18 * Math.PI / 180;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const xformLower = (p) => {
          const lx = (Math.abs(p[0]) - 0.185) * 0.94;
          const ly = (p[1] - 1.355) * 0.94;
          const lz = (p[2] + 0.095) * 0.94;
          return [
            sSign * (0.129 + lx * ca - ly * sa),
            1.200 + lx * sa + ly * ca,
            -0.087 + lz
          ];
        };
        const sh2 = xformLower(J.shoulders[side]);
        const el2 = xformLower(J.elbows[side]);
        const wr2 = xformLower(J.wrists[side]);
        drawBone(J.spine[3], sh2, 1.5, 0.40);
        drawBone(sh2, el2, armCyber ? 2.4 : 1.7, armSel ? 0.92 : (armCyber ? 0.72 : 0.44), aCol);
        drawBone(el2, wr2, armCyber ? 2.0 : 1.5, armSel ? 0.92 : (armCyber ? 0.72 : 0.44), aCol);
        drawJoint(sh2, 2.2, 0.55, aCol);
        drawJoint(el2, 1.9, 0.55, aCol);
        drawJoint(wr2, 1.5, 0.50, aCol);
      }
    }

    // 6. Implantat- och organspecifika 3D-representationer (subtil anatomisk bas + aktiva implantat + valt organ)
    renderOrgansOverlay(ctx, proj, visuals, timeMs, selectedOrgan, morphId);
  }

  // =========================================================================
  // ÄKTA 3D LOW-POLY ANATOMISKA ORGAN-MESHES (hjärna, lungor, hjärta, lever,
  // njurar, binjurar, optik, datajack, nanohive) — cachade & projekterade i sann 3D.
  // =========================================================================
  const organMeshCache = new Map();

  function buildDeformedSphereMesh(latSegs, lonSegs, deformFn) {
    const verts = [];
    const faces = [];
    for (let i = 0; i <= latSegs; i++) {
      const phi = (i / latSegs) * Math.PI; // 0 (top) .. PI (bottom)
      const sp = Math.sin(phi), cp = Math.cos(phi);
      for (let j = 0; j < lonSegs; j++) {
        const theta = (j / lonSegs) * Math.PI * 2;
        const nx = sp * Math.cos(theta);
        const ny = cp;
        const nz = sp * Math.sin(theta);
        verts.push(deformFn(nx, ny, nz, i / latSegs, theta));
      }
    }
    for (let i = 0; i < latSegs; i++) {
      for (let j = 0; j < lonSegs; j++) {
        const jNext = (j + 1) % lonSegs;
        const a = i * lonSegs + j;
        const b = i * lonSegs + jNext;
        const c = (i + 1) * lonSegs + jNext;
        const d = (i + 1) * lonSegs + j;
        if (i === 0) faces.push([a, c, d]);
        else if (i === latSegs - 1) faces.push([a, b, d]);
        else faces.push([a, b, c, d]);
      }
    }
    return { verts, faces };
  }

  /**
   * Jämnar ut en 3D-kontrollpunktskedja med Catmull-Rom-spline för mjuka organiska tarm- och kärlkurvor.
   */
  function smoothPath3D(pts, subSteps) {
    if (pts.length < 3 || subSteps <= 1) return pts;
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let s = 0; s < subSteps; s++) {
        const t = s / subSteps;
        const t2 = t * t, t3 = t2 * t;
        out.push([0, 1, 2].map((k) =>
          0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)
        ));
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  /**
   * Bygger ett 3D low-poly rör längs en mittlinje (för luftstrupe, bronker och tjocktarm).
   */
  function buildTubeMesh(pathPts, radius, sides) {
    const verts = [];
    const faces = [];
    const n = pathPts.length;
    if (n < 2) return { verts, faces };
    for (let i = 0; i < n; i++) {
      const p = pathPts[i];
      const prev = pathPts[Math.max(0, i - 1)];
      const next = pathPts[Math.min(n - 1, i + 1)];
      let tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2];
      const tLen = Math.hypot(tx, ty, tz) || 1;
      tx /= tLen; ty /= tLen; tz /= tLen;
      // Välj referensvektor ej parallell med tangenten
      const ref = Math.abs(ty) < 0.85 ? [0, 1, 0] : [1, 0, 0];
      let bx = ty * ref[2] - tz * ref[1], by = tz * ref[0] - tx * ref[2], bz = tx * ref[1] - ty * ref[0];
      const bLen = Math.hypot(bx, by, bz) || 1;
      bx /= bLen; by /= bLen; bz /= bLen;
      const nx = by * tz - bz * ty, ny = bz * tx - bx * tz, nz = bx * ty - by * tx;
      const rad = typeof radius === "function" ? radius(i / (n - 1)) : radius;
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        verts.push([
          p[0] + (bx * ca + nx * sa) * rad,
          p[1] + (by * ca + ny * sa) * rad,
          p[2] + (bz * ca + nz * sa) * rad
        ]);
      }
    }
    for (let i = 0; i < n - 1; i++) {
      for (let k = 0; k < sides; k++) {
        const kn = (k + 1) % sides;
        faces.push([i * sides + k, i * sides + kn, (i + 1) * sides + kn, (i + 1) * sides + k]);
      }
    }
    return { verts, faces };
  }

  function getCachedOrganMeshes() {
    if (organMeshCache.size > 0) return organMeshCache;

    // 1. 3D Anatomisk Hjärna (vänster + höger hjärnhalva med pannlob/nacklob & mittfåra)
    const brainVerts = [];
    const brainFaces = [];
    for (const side of [-1, 1]) {
      const base = brainVerts.length;
      const m = buildDeformedSphereMesh(6, 10, (nx, ny, nz) => {
        // Platta till insidan mot mittfåran och förläng framåt/bakåt
        const flatMedial = (side * nx < 0) ? 0.45 : 1.0;
        const frontTaper = nz > 0 ? (1 - nz * 0.16) : 1.0;
        const x = side * 0.025 + nx * 0.026 * flatMedial * frontTaper;
        const y = 1.692 + ny * 0.034 + (nz < 0 ? -0.005 * (-nz) : 0);
        const z = -0.068 + nz * 0.054;
        return [x, y, z];
      });
      brainVerts.push(...m.verts);
      m.faces.forEach(f => brainFaces.push(f.map(idx => idx + base)));
    }
    organMeshCache.set("brain", { verts: brainVerts, faces: brainFaces, rgb: [196, 148, 255], natural: true });

    // 2. 3D Anatomiskt Hjärta (asymmetrisk kammare lutad nedåt-vänster-framåt + aortabåge — ej emoji!)
    const heartVerts = [];
    const heartFaces = [];
    const hBody = buildDeformedSphereMesh(7, 10, (nx, ny, nz) => {
      // Kammare smalnar av mot hjärtspetsen (apex) nedåt-vänster-framåt
      const apexTaper = ny < 0 ? (1 + ny * 0.52) : (1 - ny * 0.12);
      const lx = nx * 0.030 * apexTaper;
      const ly = ny * 0.044;
      const lz = nz * 0.027 * apexTaper;
      // Luta hjärtaxeln anatomiskt (~28° mot vänster + lätt framåt)
      const cosA = 0.88, sinA = 0.47;
      const rx = lx * cosA - ly * sinA;
      const ry = lx * sinA + ly * cosA;
      return [0.022 + rx, 1.272 + ry, -0.036 + lz + (ny < 0 ? -ny * 0.008 : 0)];
    });
    heartVerts.push(...hBody.verts);
    heartFaces.push(...hBody.faces);
    // Aortabåge (3D-rör ovanpå hjärtat)
    const aortaBase = heartVerts.length;
    const aSegs = 6, aSides = 6;
    for (let s = 0; s <= aSegs; s++) {
      const t = s / aSegs;
      const ang = t * Math.PI;
      const cx = 0.012 - Math.cos(ang) * 0.014;
      const cy = 1.312 + Math.sin(ang) * 0.022;
      const cz = -0.042 - t * 0.014;
      const rad = 0.0075;
      for (let k = 0; k < aSides; k++) {
        const a = (k / aSides) * Math.PI * 2;
        heartVerts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.6, cz + Math.sin(a) * rad]);
      }
    }
    for (let s = 0; s < aSegs; s++) {
      for (let k = 0; k < aSides; k++) {
        const kn = (k + 1) % aSides;
        heartFaces.push([aortaBase + s * aSides + k, aortaBase + s * aSides + kn, aortaBase + (s + 1) * aSides + kn, aortaBase + (s + 1) * aSides + k]);
      }
    }
    organMeshCache.set("heart", { verts: heartVerts, faces: heartFaces, rgb: [240, 152, 118], pulse: true, natural: true });

    // 3. 3D Anatomiska Lungor (fyllig revbensbåge, avsmalnande spets, konkav diafragmabas, hjärturtag)
    const lungVerts = [];
    const lungFaces = [];
    for (const side of [-1, 1]) {
      const base = lungVerts.length;
      const m = buildDeformedSphereMesh(8, 12, (nx, ny, nz) => {
        const topTaper = ny > 0 ? (1 - Math.pow(ny, 1.35) * 0.56) : (1 + ny * 0.04);
        const flatInner = (side * nx < 0) ? 0.52 : 1.05;
        const cardiacNotch = (side > 0 && ny < -0.05 && nx < 0.1) ? (0.52 + Math.max(0, ny + 0.05) * 0.4) : 1.0;
        const domeBase = ny < -0.55 ? (0.022 * (-ny - 0.55)) : 0;
        const x = side * 0.066 + nx * 0.050 * topTaper * flatInner * cardiacNotch;
        const y = 1.298 + ny * 0.094 + domeBase;
        const z = -0.060 + nz * 0.050 * topTaper;
        return [x, y, z];
      });
      lungVerts.push(...m.verts);
      m.faces.forEach(f => lungFaces.push(f.map(idx => idx + base)));
    }
    organMeshCache.set("lungs", { verts: lungVerts, faces: lungFaces, rgb: [238, 162, 132], natural: true });

    // 4. 3D Anatomisk Lever (äkta triangulär kilform: tjock högerlob som smalnar av mot vänster)
    const liv = buildDeformedSphereMesh(6, 10, (nx, ny, nz) => {
      const u = (nx + 1) * 0.5; // 0 = höger kant, 1 = vänster spets
      const lobeThickness = 1 - Math.pow(u, 1.25) * 0.72;
      const domeTop = ny > 0 ? (1 - u * 0.28) : (1 - u * 0.65);
      const x = -0.042 + nx * 0.066;
      const y = 1.168 + ny * 0.036 * lobeThickness * domeTop + u * 0.018;
      const z = -0.044 + nz * 0.036 * lobeThickness;
      return [x, y, z];
    });
    organMeshCache.set("liver", { verts: liv.verts, faces: liv.faces, rgb: [224, 168, 108], natural: true });

    // 4b. 3D Anatomisk Magsäck (äkta mjuk J-kurva från fundus ned till pylorus)
    const stomPath = smoothPath3D([
      [ 0.048, 1.196, -0.052], // Fundus (övre vänster kupol)
      [ 0.058, 1.168, -0.046], // Större kurvatur
      [ 0.044, 1.136, -0.044], // Antrum (botten)
      [ 0.010, 1.138, -0.050]  // Pylorus mot tolvfingertarmen
    ], 3);
    const stom = buildTubeMesh(stomPath, (t) => 0.010 + Math.sin(Math.pow(t, 0.75) * Math.PI) * 0.022, 8);
    organMeshCache.set("stomach", { verts: stom.verts, faces: stom.faces, rgb: [224, 168, 108], natural: true });

    // 5. 3D Anatomiska Njurar (bönformade retroperitonealt, höger lätt lägre)
    const kidVerts = [];
    const kidFaces = [];
    for (const side of [-1, 1]) {
      const base = kidVerts.length;
      const yOff = side < 0 ? 1.106 : 1.120;
      const m = buildDeformedSphereMesh(5, 8, (nx, ny, nz) => {
        const hilumIndent = (side * nx < -0.2 && Math.abs(ny) < 0.5) ? 0.65 : 1.0;
        const x = side * 0.052 + nx * 0.018 * hilumIndent;
        const y = yOff + ny * 0.032;
        const z = -0.095 + nz * 0.016;
        return [x, y, z];
      });
      kidVerts.push(...m.verts);
      m.faces.forEach(f => kidFaces.push(f.map(idx => idx + base)));
    }
    organMeshCache.set("kidneys", { verts: kidVerts, faces: kidFaces, rgb: [224, 178, 118], natural: true });

    // 6. 3D Binjurar (små pyramidformade hättor ovanpå njurarna)
    const adrVerts = [];
    const adrFaces = [];
    for (const side of [-1, 1]) {
      const base = adrVerts.length;
      const yOff = side < 0 ? 1.142 : 1.156;
      const m = buildDeformedSphereMesh(4, 6, (nx, ny, nz) => [
        side * 0.048 + nx * 0.014 * (ny > 0 ? 0.45 : 1.0),
        yOff + ny * 0.012,
        -0.092 + nz * 0.012
      ]);
      adrVerts.push(...m.verts);
      m.faces.forEach(f => adrFaces.push(f.map(idx => idx + base)));
    }
    organMeshCache.set("adrenals", { verts: adrVerts, faces: adrFaces, rgb: [240, 192, 110], natural: true });

    // 7. 3D Optiska Linser / Cybereyes (små 3D-sfärer exakt i ögonhålorna)
    const eyeVerts = [];
    const eyeFaces = [];
    for (const side of [-1, 1]) {
      const base = eyeVerts.length;
      const m = buildDeformedSphereMesh(4, 8, (nx, ny, nz) => [
        side * 0.030 + nx * 0.011,
        1.632 + ny * 0.011,
        0.012 + nz * 0.011
      ]);
      eyeVerts.push(...m.verts);
      m.faces.forEach(f => eyeFaces.push(f.map(idx => idx + base)));
    }
    organMeshCache.set("optics", { verts: eyeVerts, faces: eyeFaces, rgb: [240, 192, 110], natural: true });

    // 8. 3D Datajack-cylinder vid höger tinning (endast vid implantat)
    const dj = buildDeformedSphereMesh(4, 8, (nx, ny, nz) => [
      -0.074 + nx * 0.010,
      1.636 + ny * 0.007,
      -0.034 + nz * 0.007
    ]);
    organMeshCache.set("datajack", { verts: dj.verts, faces: dj.faces, rgb: [110, 238, 196], natural: false });

    // 8b. 3D Hörselimplantat / Cyberears (vänster + höger inneröra, endast vid implantat)
    const earVerts = [];
    const earFaces = [];
    for (const side of [-1, 1]) {
      const base = earVerts.length;
      const m = buildDeformedSphereMesh(4, 7, (nx, ny, nz) => [
        side * 0.076 + nx * 0.009,
        1.614 + ny * 0.014,
        -0.076 + nz * 0.010
      ]);
      earVerts.push(...m.verts);
      m.faces.forEach(f => earFaces.push(f.map(idx => idx + base)));
    }
    organMeshCache.set("audio", { verts: earVerts, faces: earFaces, rgb: [148, 224, 255], natural: false });

    // 9. 3D Nanohive-kärna (geodetisk oktaeder inuti bröstkorgen, endast vid implantat)
    const nano = buildDeformedSphereMesh(3, 6, (nx, ny, nz) => [
      nx * 0.026,
      1.210 + ny * 0.026,
      -0.056 + nz * 0.026
    ]);
    organMeshCache.set("nanoware", { verts: nano.verts, faces: nano.faces, rgb: [110, 231, 183], pulse: true, natural: false });

    // 9b. 3D Bål-hårdvarumodul (Smuggling Compartment, Auto Injector, Internal Router — endast vid implantat)
    const chas = buildDeformedSphereMesh(3, 6, (nx, ny, nz) => [
      -0.068 + nx * 0.022,
      1.045 + ny * 0.028,
      -0.048 + nz * 0.018
    ]);
    organMeshCache.set("chassis", { verts: chas.verts, faces: chas.faces, rgb: [148, 224, 255], natural: false });

    // 10. 3D Luftstrupe + Bronker (trachea från halsen ned till lungförgreningen)
    const trachVerts = [];
    const trachFaces = [];
    const tMain = buildTubeMesh([
      [0.000, 1.465, -0.052],
      [0.000, 1.415, -0.055],
      [0.000, 1.365, -0.058],
      [0.000, 1.335, -0.060]
    ], 0.0085, 6);
    trachVerts.push(...tMain.verts); trachFaces.push(...tMain.faces);
    for (const side of [-1, 1]) {
      const base = trachVerts.length;
      const br = buildTubeMesh([
        [0.000, 1.338, -0.060],
        [side * 0.032, 1.320, -0.062],
        [side * 0.056, 1.304, -0.063]
      ], 0.0065, 5);
      trachVerts.push(...br.verts);
      br.faces.forEach(f => trachFaces.push(f.map(idx => idx + base)));
    }
    organMeshCache.set("trachea", { verts: trachVerts, faces: trachFaces, rgb: [122, 212, 230], natural: true });

    // 11. 3D Mjälte (spleen — bakom/vänster om magsäcken under vänster revbensbåge)
    const spl = buildDeformedSphereMesh(4, 7, (nx, ny, nz) => [
      0.084 + nx * 0.016,
      1.168 + ny * 0.026,
      -0.072 + nz * 0.020
    ]);
    organMeshCache.set("spleen", { verts: spl.verts, faces: spl.faces, rgb: [224, 168, 108], natural: true });

    // 12. 3D Bukspottkörtel (pancreas — horisontell körtel bakom magsäcken)
    const panc = buildDeformedSphereMesh(4, 8, (nx, ny, nz) => {
      const tailTaper = nx > 0 ? (1 - nx * 0.48) : 1.0;
      return [
        0.012 + nx * 0.048,
        1.124 + ny * 0.013 * tailTaper + nx * 0.010,
        -0.066 + nz * 0.012 * tailTaper
      ];
    });
    organMeshCache.set("pancreas", { verts: panc.verts, faces: panc.faces, rgb: [224, 168, 108], natural: true });

    // 13. 3D Tjocktarm (colon — mjuk anatomisk båge utan fyrkantiga hörn)
    const colPath = smoothPath3D([
      [-0.072, 0.968, -0.058],
      [-0.080, 1.028, -0.056],
      [-0.072, 1.084, -0.050],
      [-0.028, 1.092, -0.042],
      [ 0.028, 1.092, -0.042],
      [ 0.074, 1.088, -0.052],
      [ 0.080, 1.028, -0.058],
      [ 0.070, 0.966, -0.060],
      [ 0.026, 0.946, -0.066],
      [ 0.000, 0.922, -0.076]
    ], 3);
    const col = buildTubeMesh(colPath, (t) => 0.0125 + Math.sin(t * Math.PI * 14) * 0.0018, 6);
    organMeshCache.set("colon", { verts: col.verts, faces: col.faces, rgb: [224, 168, 108], natural: true });

    // 14. 3D Tunntarm (small intestine — mjuka organiska tarmslingor inuti tjocktarmsramen)
    const smPath = smoothPath3D([
      [-0.036, 1.062, -0.048],
      [ 0.038, 1.056, -0.044],
      [ 0.046, 1.034, -0.042],
      [-0.042, 1.026, -0.044],
      [-0.044, 1.002, -0.045],
      [ 0.042, 0.996, -0.044],
      [ 0.030, 0.974, -0.048],
      [-0.028, 0.970, -0.050]
    ], 3);
    const smInt = buildTubeMesh(smPath, 0.010, 5);
    organMeshCache.set("smallIntestine", { verts: smInt.verts, faces: smInt.faces, rgb: [224, 168, 108], natural: true });

    // 15. 3D Urinblåsa (bladder — kompakt 3D-sfär inuti bäckenringen)
    const blad = buildDeformedSphereMesh(4, 7, (nx, ny, nz) => [
      nx * 0.022,
      0.918 + ny * 0.018,
      -0.048 + nz * 0.020
    ]);
    organMeshCache.set("bladder", { verts: blad.verts, faces: blad.faces, rgb: [224, 178, 118], natural: true });

    return organMeshCache;
  }

  /**
   * Ritar äkta 3D low-poly wireframe/Fresnel organ-meshes inuti hologrammet med djup-sortering.
   * Alla naturliga organ visas i subtil anatomisk bas-wireframe vid X-Ray, medan installerade
   * implantat tänds upp tydligt i sin aktiva accentfärg.
   */
  function renderOrgansOverlay(ctx, proj, visuals, timeMs, selectedOrgan, morphId) {
    const M = visuals.markers || {};
    const J = HUMAN_JOINTS;
    const cache = getCachedOrganMeshes();
    const pulse = 0.5 + 0.5 * Math.sin(timeMs * 0.0075);
    const isCyclops = morphId === "cyclops";

    const allKeys = [
      "trachea", "lungs", "brain", "liver", "stomach", "spleen", "pancreas",
      "kidneys", "adrenals", "colon", "smallIntestine", "bladder",
      "heart", "optics", "audio", "datajack", "nanoware", "chassis"
    ];
    const SUBTLE_RGB = [135, 180, 195];
    const SELECTED_RGB = [255, 196, 92];

    // Samla alla 3D-organfacetter och djup-sortera dem korrekt i kamerarymd
    const quadList = [];
    for (const key of allKeys) {
      const org = cache.get(key);
      if (!org) continue;
      const isSelected = Boolean(selectedOrgan && selectedOrgan === key);
      const augmented = Boolean(M[key]) || isSelected;
      if (!org.natural && !augmented) continue;

      const doPulse = isSelected || (augmented && Boolean(org.pulse));
      const scaleMul = doPulse ? (1 + pulse * (isSelected ? 0.065 : 0.055)) : 1;
      let cx = 0, cy = 0, cz = 0;
      if (doPulse) {
        for (let i = 0; i < org.verts.length; i++) {
          cx += org.verts[i][0]; cy += org.verts[i][1]; cz += org.verts[i][2];
        }
        cx /= org.verts.length; cy /= org.verts.length; cz /= org.verts.length;
      }
      const pVerts = org.verts.map((v) => {
        let pt = doPulse
          ? [cx + (v[0] - cx) * scaleMul, cy + (v[1] - cy) * scaleMul, cz + (v[2] - cz) * scaleMul]
          : v;
        // Cyclops: ett enda centralt öga mitt i pannan (slå samman ögon-X mot 0)
        if (isCyclops && key === "optics") {
          const localX = pt[0] >= 0 ? (pt[0] - 0.030) : (pt[0] + 0.030);
          pt = [localX * 1.45, pt[1] + 0.008, pt[2] + 0.012];
        }
        return proj(pt);
      });
      const rgb = isSelected ? SELECTED_RGB : (augmented ? org.rgb : SUBTLE_RGB);
      for (let i = 0; i < org.faces.length; i++) {
        const f = org.faces[i];
        const p0 = pVerts[f[0]], p1 = pVerts[f[1]], p2 = pVerts[f[2]];
        const p3 = f.length > 3 ? pVerts[f[3]] : null;
        if (!p0 || !p1 || !p2) continue;
        // Backface-culling för ren 3D-volym
        const cross2d = (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x);
        if (cross2d >= 0) continue;
        const depth = p3 ? (p0.z + p1.z + p2.z + p3.z) * 0.25 : (p0.z + p1.z + p2.z) / 3;
        quadList.push({ p0, p1, p2, p3, depth, rgb, pulse: doPulse, augmented, isSelected });
      }
    }

    quadList.sort((a, b) => a.depth - b.depth);

    ctx.save();
    for (let i = 0; i < quadList.length; i++) {
      const q = quadList[i];
      const [r, g, b] = q.rgb;
      const fillA = q.isSelected
        ? (0.28 + pulse * 0.14)
        : (q.augmented ? (q.pulse ? (0.20 + pulse * 0.09) : 0.18) : 0.055);
      const strokeA = q.isSelected
        ? (0.84 + pulse * 0.16)
        : (q.augmented ? (q.pulse ? (0.58 + pulse * 0.22) : 0.56) : 0.22);
      ctx.beginPath();
      ctx.moveTo(q.p0.x, q.p0.y);
      ctx.lineTo(q.p1.x, q.p1.y);
      ctx.lineTo(q.p2.x, q.p2.y);
      if (q.p3) ctx.lineTo(q.p3.x, q.p3.y);
      ctx.closePath();
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${fillA.toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${strokeA.toFixed(2)})`;
      ctx.lineWidth = q.isSelected ? 1.15 : (q.augmented ? 0.85 : 0.50);
      ctx.stroke();
    }

    // Implantatvapen i underarm/hand (lyser extra starkt när vapnet väljs)
    if (M.implantWeapon || selectedOrgan === "weapon") {
      const weapSel = selectedOrgan === "weapon";
      const el = proj(J.elbows.right), wr = proj(J.wrists.right), tip = proj([-0.525, 0.935, 0.125]);
      ctx.beginPath();
      ctx.moveTo(el.x, el.y); ctx.lineTo(wr.x, wr.y); ctx.lineTo(tip.x, tip.y);
      ctx.strokeStyle = weapSel ? `rgba(255, 196, 92, ${(0.88 + pulse * 0.12).toFixed(2)})` : "rgba(240, 192, 110, 0.85)";
      ctx.lineWidth = weapSel ? 2.4 : 1.4;
      ctx.stroke();
    }
    ctx.restore();
  }

  // =========================================================================
  // 3D LOW-POLY TAKTISK UTRUSTNING (GEAR-LÄGE): 26 skulpterade 3D-arketyper
  // som täcker 100 % av alla 2 812 SR5-vapen, rustningar, prylar & fordon.
  // =========================================================================
  const gearMeshCache = new Map();

  function classifyGearArchetype(item, kind) {
    const name = String(item?.name || "");
    let cat = String(item?.category || "");
    if (!cat && name && window.SR5Registry && typeof window.SR5Registry.getByName === "function") {
      const domCol = kind === "weapon" ? ["weapons", "weapons"]
        : (kind === "armor" ? ["armor", "armors"]
          : (kind === "vehicle" ? ["vehicles", "vehicles"] : ["gear", "gears"]));
      const def = window.SR5Registry.getByName(domCol[0], domCol[1], name);
      if (def?.category) cat = String(def.category);
    }
    const hay = `${name} ${cat}`;
    if (kind === "armor") {
      if (/shield/i.test(hay)) return "shield";
      if (/helmet|mask/i.test(hay)) return "helmet";
      return "armor";
    }
    if (kind === "deck") return "deck";
    if (kind === "vehicle") {
      if (/anthro|walker/i.test(hay)) return "drone_anthro";
      if (/bike|scooter|cycle|hovercraft/i.test(hay)) return "vehicle_bike";
      if (/drone|rotorcraft|vtol|aircraft|ltav|fly-spy|mct|roto/i.test(hay)) return "drone_rotor";
      return "vehicle_car";
    }
    if (kind === "weapon") {
      if (/grenade|flash|smoke|thermal|thrown|shuriken|missile/i.test(hay)) return "grenade";
      if (/knife|dagger|cougar|combat knife|shiv/i.test(hay)) return "knife";
      if (/katana|sword|blade|monofilament|rapier|claymore|machete/i.test(hay)) return "katana";
      if (/club|baton|staff|axe|hammer|knucks|whip|unarmed|exotic melee|improvised/i.test(hay)) return "club";
      if (/bow|crossbow/i.test(hay)) return "bow";
      if (/sniper|sporting rifle|barrett|cavalier|long rifle/i.test(hay)) return "sniper";
      if (/shotgun|defiance|enfield|remington room/i.test(hay)) return "shotgun";
      if (/submachine|smg|machine pistol|uzi|ingram|hk-227|mp-5/i.test(hay)) return "smg";
      if (/machine gun|lmg|mmg|hmg|assault cannon|launcher|flamethrower|minigun|panther/i.test(hay)) return "heavy";
      if (/pistol|taser|hold-out|holdout|revolver|derringer|predator|colt|savlette|browning/i.test(hay)) return "sidearm";
      return "rifle";
    }
    // kind === "gear" — skilj tydligt på små (contacts, earbuds) och stora (binoculars, goggles/visor, headphones) sensorer
    if (/headphone|headset|ear protector|microphone, (directional|laser)/i.test(hay)) return "headphones";
    if (/earbud|audio|subvocal|\bmic\b|microphone|micro-transceiver|earphone/i.test(hay)) return "earbuds";
    if (/contact/i.test(hay)) return "contacts";
    if (/binocular|periscope|endoscope|\bcamera\b(?!.*micro)/i.test(hay)) return "binoculars";
    if (/glass|shade|monocle|camera, micro/i.test(hay)) return "glasses";
    if (/goggle|visor|vision|helmet|mask/i.test(hay)) return "visor";
    if (/rigger command|rcc|vulcan|maersk|proteus poseidon/i.test(hay)) return "rcc";
    if (/cyberdeck|cyberterminal|deck|erika mcd|renraku tsurugi|shiawase cyber|sony ciy/i.test(hay)) return "deck";
    if (/commlink|sin|license|credstick|rfid|tag|dongle|jammer|transceiver|trode|program|software|autosoft|btl|paydata|pi-tac|booster chip|skillsoft|meta link|sony emperor|hermes ikon|transys avalon|fairlight caliban|erika elite|renraku sensei|nixdorf|mct blue defender/i.test(hay)) return "commlink";
    if (/medkit|biotech|stim|trauma|patch|slap|drug|toxin|antidote|autoinjector|chemical|nanogear/i.test(hay)) return "medkit";
    if (/focus|foci|lodge|fetish/i.test(hay)) return "magic";
    if (/reagent|alchem|magical|formula/i.test(hay)) return "reagent";
    if (/explosive|grenade|c-4|c-12|detonator|ammo|ammunition|clip|holster|restraint|cuff|rope|grapple|belt|breaking and entering|security|sensor|lockpick|maglock/i.test(hay)) return "belt";
    return "pack";
  }

  /**
   * Extruderar en 2D-profil (t.ex. exakt Ares Predator V- eller Ares Alpha-siluett) till en skarp
   * 3D-volym utan spetsiga poler ("kottar"). mapFn(u, v, t) -> [x, y, z].
   */
  function buildExtrudedProfile(poly2D, halfThick, mapFn) {
    const n = poly2D.length;
    const verts = [];
    const faces = [];
    for (let i = 0; i < n; i++) verts.push(mapFn(poly2D[i][0], poly2D[i][1], -halfThick));
    for (let i = 0; i < n; i++) verts.push(mapFn(poly2D[i][0], poly2D[i][1],  halfThick));
    // Sidoruntomkring
    for (let i = 0; i < n; i++) {
      const inext = (i + 1) % n;
      faces.push([i, inext, n + inext, n + i]);
    }
    // Framsida & baksida (triangel-fan från mittpunkt eller direkt polygon)
    const front = [], back = [];
    for (let i = 0; i < n; i++) { front.push(n + i); back.push(n - 1 - i); }
    faces.push(front, back);
    return { verts, faces };
  }

  function buildBoxMesh(cx, cy, cz, hx, hy, hz, rotZ) {
    const c = Math.cos(rotZ || 0), s = Math.sin(rotZ || 0);
    const local = [
      [-hx, -hy, -hz], [ hx, -hy, -hz], [ hx,  hy, -hz], [-hx,  hy, -hz],
      [-hx, -hy,  hz], [ hx, -hy,  hz], [ hx,  hy,  hz], [-hx,  hy,  hz]
    ];
    const verts = local.map(([x, y, z]) => [cx + x * c - y * s, cy + x * s + y * c, cz + z]);
    const faces = [
      [0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4],
      [2, 3, 7, 6], [0, 4, 7, 3], [1, 2, 6, 5]
    ];
    return { verts, faces };
  }

  function getCachedGearMeshes() {
    if (gearMeshCache.size > 0) return gearMeshCache;
    const merge = (parts) => {
      const verts = [], faces = [];
      for (const m of parts) {
        const base = verts.length;
        verts.push(...m.verts);
        m.faces.forEach(f => faces.push(f.map(idx => idx + base)));
      }
      return { verts, faces };
    };

    // 1. Taktiskt Visir / Glasögon (böjd strömlinjeformad båge över ögonen)
    const visPath = smoothPath3D([
      [-0.070, 1.632, -0.012],
      [-0.046, 1.635,  0.036],
      [ 0.000, 1.638,  0.046],
      [ 0.046, 1.635,  0.036],
      [ 0.070, 1.632, -0.012]
    ], 3);
    gearMeshCache.set("visor", { ...buildTubeMesh(visPath, (t) => 0.007 + Math.sin(t * Math.PI) * 0.008, 6), rgb: [110, 232, 255] });

    // 2. Primärvapen — ligger PLATT mot ryggen så hela den ikoniska Shadowrun-sidoprofilen syns bakifrån!
    const rAng = -0.58;
    const rc = Math.cos(rAng), rs = Math.sin(rAng);
    // thick = tjocklek ut från ryggen (-Z), along = längs pipan, height = höjd (sikte +, magasin -) i ryggplanet
    const rPt = (thick, along, height) => [
      0.01 + height * rc - along * rs,
      1.24 + height * rs + along * rc,
      -0.196 + thick
    ];

    // 2a. Ares Alpha (Assault Rifle): skarp extruderad 3D-profil — integrerad underbarrel granatkastare, smartgun-rail, böjt magasin & kolv (inga spetsiga kottar!)
    const alphaProfile = [
      [-0.26, -0.024], [-0.26,  0.018], [-0.12,  0.018], // Kolv
      [-0.10,  0.036], [ 0.08,  0.036], [ 0.10,  0.022], // Top-rail smartgun-optik
      [ 0.24,  0.022], [ 0.24,  0.012], [ 0.32,  0.012], [ 0.32, 0.002], [ 0.24, 0.002], // Huvudpipa + mynning
      [ 0.24, -0.026], [ 0.06, -0.026],                  // Integrerad underbarrel granatkastare!
      [ 0.04, -0.085], [ 0.01, -0.085], [ 0.02, -0.024], // Böjt 42-skotts magasin
      [-0.04, -0.024], [-0.07, -0.068], [-0.10, -0.064], [-0.08, -0.018], // Pistolgrepp
      [-0.14, -0.014]
    ];
    const rifleMesh = buildExtrudedProfile(alphaProfile, 0.015, (along, height, thick) => rPt(thick, along, height));
    gearMeshCache.set("rifle", { ...rifleMesh, rgb: [248, 182, 92] });
    gearMeshCache.set("primary", { ...rifleMesh, rgb: [248, 182, 92] });

    // 2b. Barrett Model 122 / Crockett EBR (Sniper): skarp extruderad lång anti-materiel-profil med pilbroms & stort kikarsikte
    const sniperProfile = [
      [-0.30, -0.026], [-0.30, 0.016], [-0.12, 0.016],
      [-0.08,  0.044], [ 0.12, 0.044], [ 0.14, 0.018],   // Stort smart-kikarsikte
      [ 0.38,  0.012], [ 0.44, 0.024], [ 0.44, -0.012], [ 0.38, 0.000], // Pilformad mynningsbroms
      [ 0.14, -0.016], [ 0.04, -0.016], [ 0.04, -0.074], [-0.02, -0.074], [-0.02, -0.016], // Tungt boxmagasin
      [-0.08, -0.016], [-0.11, -0.064], [-0.14, -0.060], [-0.12, -0.016]
    ];
    const sniperMesh = buildExtrudedProfile(sniperProfile, 0.014, (along, height, thick) => rPt(thick, along, height));
    gearMeshCache.set("sniper", { ...sniperMesh, rgb: [248, 182, 92] });

    // 2c. Defiance T-250 (Shotgun): kraftig dubbelrörsprofil med pump-framstock & tung kolv
    const shotProfile = [
      [-0.26, -0.030], [-0.26, 0.014], [-0.10, 0.018], [ 0.31, 0.018], [ 0.31, 0.004],
      [ 0.27,  0.004], [ 0.27, -0.016], [ 0.21, -0.016], [ 0.21, -0.028], [ 0.10, -0.028], [ 0.10, -0.016], // Pump-framstock
      [-0.08, -0.016], [-0.12, -0.048], [-0.15, -0.044], [-0.12, -0.016]
    ];
    const shotMesh = buildExtrudedProfile(shotProfile, 0.016, (along, height, thick) => rPt(thick, along, height));
    gearMeshCache.set("shotgun", { ...shotMesh, rgb: [248, 182, 92] });

    // 2d. Ingram Smartgun X / HK-227 (SMG): kompakt kantig CQB-siluett med integrerad ljuddämpare & rakt magasin
    const smgProfile = [
      [-0.19, -0.018], [-0.19, 0.014], [-0.09, 0.014], [-0.09, 0.026], [ 0.09, 0.026],
      [ 0.22,  0.020], [ 0.22, -0.004], [ 0.09, -0.008], // Integrerad ljuddämpare
      [ 0.03, -0.008], [ 0.03, -0.096], [ 0.00, -0.096], [ 0.00, -0.008], // Rakt stickmagasin
      [-0.06, -0.008], [-0.09, -0.062], [-0.12, -0.058], [-0.10, -0.008]
    ];
    const smgMesh = buildExtrudedProfile(smgProfile, 0.014, (along, height, thick) => rPt(thick, along, height));
    gearMeshCache.set("smg", { ...smgMesh, rgb: [248, 182, 92] });

    // 2e. Panther XXL Assault Cannon / LMG / Launcher: massiv anti-fordonskanon
    const heavyProfile = [
      [-0.30, -0.036], [-0.30, 0.028], [-0.12, 0.028], [-0.08, 0.052], [ 0.14, 0.052], [ 0.16, 0.032],
      [ 0.36,  0.024], [ 0.45, 0.040], [ 0.45, -0.016], [ 0.36, -0.004], // Jättelik pil-rekylbroms
      [ 0.16, -0.028], [ 0.08, -0.028], [ 0.08, -0.086], [-0.04, -0.086], [-0.04, -0.028], // Tungt trum-/boxmagasin
      [-0.12, -0.028], [-0.16, -0.072], [-0.20, -0.068], [-0.16, -0.028]
    ];
    const heavyMesh = buildExtrudedProfile(heavyProfile, 0.022, (along, height, thick) => rPt(thick, along, height));
    gearMeshCache.set("heavy", { ...heavyMesh, rgb: [255, 148, 92] });

    // 2f. Shadowrun Compound / Ranger Bow (kompositbåge med kamhjul i ändarna + sträng + pilkoger)
    const bowArc = smoothPath3D([
      [-0.15, 1.51, -0.205], [-0.08, 1.38, -0.228], [0.00, 1.24, -0.215], [0.08, 1.10, -0.228], [0.15, 0.97, -0.205]
    ], 3);
    const bowMesh = merge([
      buildTubeMesh(bowArc, (t) => 0.006 + Math.sin(t * Math.PI) * 0.008, 5),
      // Kamhjul (compound cams) i övre & nedre spets
      buildDeformedSphereMesh(3, 6, (nx, ny, nz) => [-0.15 + nx * 0.014, 1.51 + ny * 0.014, -0.205 + nz * 0.005]),
      buildDeformedSphereMesh(3, 6, (nx, ny, nz) => [ 0.15 + nx * 0.014, 0.97 + ny * 0.014, -0.205 + nz * 0.005]),
      buildTubeMesh([[-0.15, 1.51, -0.205], [0.15, 0.97, -0.205]], 0.0024, 4),
      buildTubeMesh([[0.09, 1.38, -0.205], [-0.04, 1.08, -0.200]], (t) => 0.024 - t * 0.008, 6)
    ]);
    gearMeshCache.set("bow", { ...bowMesh, rgb: [238, 188, 110] });

    // 3. Ares Predator V (Heavy Pistol) — skarp extruderad Auto-9/Predator-siluett i taktiskt lårhölster (inga kottar!)
    const predatorProfile = [
      // (zOffset framåt/bakåt, yOffset uppåt/nedåt) — pipa pekar nedåt i hölstret, kolv sticker upp/bakåt
      [ 0.018,  0.070], [ 0.018, -0.088], [-0.012, -0.088], // Tung rak Ares Predator V-mantel + platt mynning
      [-0.014, -0.038], [-0.032, -0.038], [-0.032,  0.022], // Underbarrel smartgun-vikt & varbygel
      [-0.020,  0.038], [-0.078,  0.072], [-0.064,  0.098], // Vinklat handskvänligt pistolgrepp
      [-0.004,  0.070]
    ];
    const side = merge([
      buildExtrudedProfile(predatorProfile, 0.012, (dz, dy, thick) => [-0.164 + thick, 0.832 + dy, -0.065 + dz]),
      // Tätsittande lårrem runt höger lår
      buildTubeMesh(smoothPath3D([
        [-0.156, 0.818, -0.072], [-0.100, 0.818, -0.018], [-0.042, 0.818, -0.072], [-0.100, 0.818, -0.124], [-0.156, 0.818, -0.072]
      ], 3), 0.0045, 4)
    ]);
    gearMeshCache.set("sidearm", { ...side, rgb: [248, 182, 92] });

    // 4. Närstridsvapen — Katana, Stridskniv, Batong/Yxa & Granater
    const melPath = smoothPath3D([
      [0.138, 0.995, -0.106], [0.144, 0.920, -0.112], [0.158, 0.760, -0.122], [0.178, 0.560, -0.118]
    ], 3);
    const mel = merge([
      buildTubeMesh(melPath, (t) => t < 0.2 ? 0.009 : (0.010 - (t - 0.2) * 0.005), 5),
      buildDeformedSphereMesh(3, 7, (nx, ny, nz) => [0.144 + nx * 0.020, 0.920 + ny * 0.004, -0.112 + nz * 0.020])
    ]);
    gearMeshCache.set("katana", { ...mel, rgb: [248, 182, 92] });
    gearMeshCache.set("melee", { ...mel, rgb: [248, 182, 92] });

    // 4b. Stridskniv i bröstslida
    const knifeMesh = merge([
      buildTubeMesh([[-0.088, 1.33, 0.048], [-0.042, 1.24, 0.052]], (t) => 0.011 - t * 0.006, 5),
      buildTubeMesh([[-0.088, 1.33, 0.048], [-0.108, 1.37, 0.046]], 0.009, 5)
    ]);
    gearMeshCache.set("knife", { ...knifeMesh, rgb: [248, 182, 92] });

    // 4c. Batong / Yxa / Klubba vid vänster höft
    const clubMesh = merge([
      buildTubeMesh([[0.152, 0.96, -0.068], [0.168, 0.68, -0.072]], (t) => 0.010 + t * 0.007, 6)
    ]);
    gearMeshCache.set("club", { ...clubMesh, rgb: [248, 182, 92] });

    // 4d. Granater på bröstbandolier (3 taktiska sfärer)
    const grenMesh = merge([
      buildDeformedSphereMesh(4, 6, (nx, ny, nz) => [-0.085 + nx * 0.018, 1.28 + ny * 0.022, 0.046 + nz * 0.018]),
      buildDeformedSphereMesh(4, 6, (nx, ny, nz) => [-0.045 + nx * 0.018, 1.24 + ny * 0.022, 0.052 + nz * 0.018]),
      buildDeformedSphereMesh(4, 6, (nx, ny, nz) => [-0.005 + nx * 0.018, 1.20 + ny * 0.022, 0.050 + nz * 0.018])
    ]);
    gearMeshCache.set("grenade", { ...grenMesh, rgb: [255, 148, 92] });

    // 5. Matrix — Cyberdeck (SR5 Data Trails s. 62: ~25 cm surfplatta i höfthölster/hackpack),
    //    Commlink (smartphone-format på underarmen), RCC (ruggad taktisk konsol med dubbla antenner vid vänster höft)
    const deckProfile = [
      // (dz framåt/bakåt, dy uppåt/nedåt) — 22 x 14 cm avfasad cyberdeck-platta med greppurtag
      [-0.068,  0.095], [-0.052,  0.110], [ 0.052,  0.110], [ 0.068,  0.095],
      [ 0.068, -0.095], [ 0.052, -0.110], [-0.052, -0.110], [-0.068, -0.095]
    ];
    const deckScreen = [
      [-0.048,  0.082], [ 0.048,  0.082], [ 0.048, -0.015], [-0.048, -0.015]
    ];
    const dck = merge([
      // Huvudchassi i vänster höfthölster ("hackpack"), lätt vinklat efter höften
      buildExtrudedProfile(deckProfile, 0.011, (dz, dy, thick) => [0.168 + thick + dy * 0.08, 0.945 + dy, -0.068 + dz]),
      // Upphöjd skärmram / dataport-panel på utsidan
      buildExtrudedProfile(deckScreen, 0.004, (dz, dy, thick) => [0.181 + thick + dy * 0.08, 0.945 + dy, -0.068 + dz]),
      // Höftrem / bältesklämma som fäster cyberdeck-hölstret i midjan
      buildTubeMesh(smoothPath3D([
        [0.158, 1.035, -0.115], [0.186, 1.035, -0.068], [0.158, 1.035, -0.020]
      ], 2), 0.0055, 4)
    ]);
    gearMeshCache.set("deck", { ...dck, rgb: [110, 238, 196] });

    // Commlink — kompakt smartphone-platta (11 x 5,5 cm) monterad platt längs vänster underarm
    const commProfile = [
      [-0.054, -0.026], [ 0.054, -0.026], [ 0.058, -0.020], [ 0.058,  0.020],
      [ 0.054,  0.026], [-0.054,  0.026], [-0.058,  0.020], [-0.058, -0.020]
    ];
    const comm = merge([
      buildExtrudedProfile(commProfile, 0.0045, (along, across, thick) => [
        0.448 + along * 0.498 - across * 0.629 + thick * 0.653,
        1.098 - along * 0.633 + across * 0.200 + thick * 0.653,
        0.030 + along * 0.593 + across * 0.751 + thick * 0.382
      ])
    ]);
    gearMeshCache.set("commlink", { ...comm, rgb: [110, 238, 196] });

    // Rigger Command Console (RCC) — större ruggad fältkonsol (26 x 17 cm) i vänster höft-/sidoväska med dubbla teleskopantenner
    const rccProfile = [
      [-0.086,  0.118], [-0.066,  0.132], [ 0.066,  0.132], [ 0.086,  0.118],
      [ 0.086, -0.118], [ 0.066, -0.132], [-0.066, -0.132], [-0.086, -0.118]
    ];
    const rccMesh = merge([
      buildExtrudedProfile(rccProfile, 0.016, (dz, dy, thick) => [0.178 + thick + dy * 0.06, 0.945 + dy, -0.082 + dz]),
      // Dubbla teleskopantenner uppåt från ovankanten
      buildTubeMesh([[0.184, 1.072, -0.132], [0.194, 1.245, -0.140]], 0.0035, 4),
      buildTubeMesh([[0.184, 1.072, -0.032], [0.194, 1.215, -0.024]], 0.0035, 4),
      // Bärrem / höftfäste
      buildTubeMesh(smoothPath3D([
        [0.162, 1.055, -0.145], [0.200, 1.055, -0.082], [0.162, 1.055, -0.018]
      ], 2), 0.006, 4)
    ]);
    gearMeshCache.set("rcc", { ...rccMesh, rgb: [110, 238, 196] });

    const glassesMesh = merge([
      buildDeformedSphereMesh(3, 7, (nx, ny, nz) => [-0.030 + nx * 0.018, 1.632 + ny * 0.010, 0.038 + nz * 0.005]),
      buildDeformedSphereMesh(3, 7, (nx, ny, nz) => [ 0.030 + nx * 0.018, 1.632 + ny * 0.010, 0.038 + nz * 0.005]),
      buildTubeMesh([[-0.012, 1.633, 0.040], [0.012, 1.633, 0.040]], 0.003, 4)
    ]);
    gearMeshCache.set("glasses", { ...glassesMesh, rgb: [110, 232, 255] });

    // Stora kikare / optik (dubbla 3D-tuber på bröstet i nackrem)
    const binoMesh = merge([
      buildTubeMesh([[-0.026, 1.325, 0.052], [-0.028, 1.295, 0.105]], 0.014, 6),
      buildTubeMesh([[ 0.026, 1.325, 0.052], [ 0.028, 1.295, 0.105]], 0.014, 6),
      buildTubeMesh([[-0.026, 1.315, 0.072], [ 0.026, 1.315, 0.072]], 0.006, 4),
      buildTubeMesh(smoothPath3D([[-0.028, 1.33, 0.055], [-0.055, 1.44, -0.02], [0, 1.46, -0.10], [0.055, 1.44, -0.02], [0.028, 1.33, 0.055]], 2), 0.003, 4)
    ]);
    gearMeshCache.set("binoculars", { ...binoMesh, rgb: [110, 232, 255] });

    // Små kontaktlinser (tunna lysande linsringar direkt på ögonen)
    const contactsMesh = merge([
      buildDeformedSphereMesh(3, 6, (nx, ny, nz) => [-0.030 + nx * 0.008, 1.632 + ny * 0.008, 0.025 + nz * 0.003]),
      buildDeformedSphereMesh(3, 6, (nx, ny, nz) => [ 0.030 + nx * 0.008, 1.632 + ny * 0.008, 0.025 + nz * 0.003])
    ]);
    gearMeshCache.set("contacts", { ...contactsMesh, rgb: [110, 238, 196] });

    // Små hörsnäckor (earbuds — centrerade exakt i hörselgången y=1.614, z=-0.076)
    const earbudsMesh = merge([
      buildDeformedSphereMesh(3, 5, (nx, ny, nz) => [-0.078 + nx * 0.006, 1.614 + ny * 0.008, -0.076 + nz * 0.006]),
      buildDeformedSphereMesh(3, 5, (nx, ny, nz) => [ 0.078 + nx * 0.006, 1.614 + ny * 0.008, -0.076 + nz * 0.006])
    ]);
    gearMeshCache.set("earbuds", { ...earbudsMesh, rgb: [110, 238, 196] });
    gearMeshCache.set("earpiece", { ...earbudsMesh, rgb: [110, 238, 196] });

    // Stora over-ear hörlurar (bygel över hjässan + kåpor centrerade exakt över öronen z=-0.076)
    const hpBand = smoothPath3D([
      [-0.088, 1.614, -0.076], [-0.080, 1.715, -0.076], [0, 1.758, -0.076], [0.080, 1.715, -0.076], [0.088, 1.614, -0.076]
    ], 3);
    const headphonesMesh = merge([
      buildTubeMesh(hpBand, 0.007, 5),
      buildDeformedSphereMesh(4, 7, (nx, ny, nz) => [-0.090 + nx * 0.014, 1.614 + ny * 0.026, -0.076 + nz * 0.022]),
      buildDeformedSphereMesh(4, 7, (nx, ny, nz) => [ 0.090 + nx * 0.014, 1.614 + ny * 0.026, -0.076 + nz * 0.022])
    ]);
    gearMeshCache.set("headphones", { ...headphonesMesh, rgb: [110, 232, 255] });

    // --- SHADOWRUN 5E IKONISKA 3D-RUSTNINGSDETALJER (hög krage, utställd trenchcoat-kjol, MOLLE-väst, tunga Mil-Spec-plåtar) ---
    // Hjälpfunktion: öppen krage / utställd kappa runt vertikal axel
    const buildOpenShell = (yLevels, angleStart, angleEnd, angSegs) => {
      const verts = [], faces = [];
      const rows = yLevels.length;
      for (let r = 0; r < rows; r++) {
        const { y, rx, rz, zOff } = yLevels[r];
        for (let c = 0; c <= angSegs; c++) {
          const ang = angleStart + (c / angSegs) * (angleEnd - angleStart);
          verts.push([Math.sin(ang) * rx, y, (zOff || -0.068) + Math.cos(ang) * rz]);
        }
      }
      const stride = angSegs + 1;
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < angSegs; c++) {
          const a = r * stride + c, b = a + 1, d = (r + 1) * stride + c, e = d + 1;
          faces.push([a, b, e, d]);
        }
      }
      return { verts, faces };
    };

    // 1. Ikonisk hög uppvikt cyberpunk-krage (för Armor Jacket & Lined Coat — inga flytande ägg!)
    const highCollar = buildOpenShell([
      { y: 1.430, rx: 0.082, rz: 0.072, zOff: -0.068 },
      { y: 1.485, rx: 0.094, rz: 0.082, zOff: -0.066 },
      { y: 1.535, rx: 0.104, rz: 0.088, zOff: -0.065 }
    ], 0.42, Math.PI * 2 - 0.42, 12);
    gearMeshCache.set("armor_collar", { ...highCollar, rgb: [130, 142, 162], solidArmor: true });

    // 2. Lined Coat / Duster / Trenchcoat: hög uppvikt noir-krage + utställd trenchcoat-kjol med frontslits ned till vaden
    const coatSkirt = buildOpenShell([
      { y: 0.94, rx: 0.168, rz: 0.128, zOff: -0.068 },
      { y: 0.76, rx: 0.208, rz: 0.158, zOff: -0.074 },
      { y: 0.56, rx: 0.246, rz: 0.186, zOff: -0.080 },
      { y: 0.36, rx: 0.282, rz: 0.212, zOff: -0.086 }
    ], 0.35, Math.PI * 2 - 0.35, 14);
    const coatKit = merge([highCollar, coatSkirt]);
    gearMeshCache.set("armor_coat_kit", { ...coatKit, rgb: [115, 122, 138], solidArmor: true });

    // 3. Full Body / Security Armor: lysande taktisk HUD-visirslits på hjälmen (inga flytande ägg på lemmarna!)
    const fbaVisor = buildTubeMesh(smoothPath3D([
      [-0.066, 1.634, -0.004], [-0.042, 1.636, 0.044], [0, 1.638, 0.056], [0.042, 1.636, 0.044], [0.066, 1.634, -0.004]
    ], 2), 0.0085, 5);
    gearMeshCache.set("armor_visor", { ...fbaVisor, rgb: [82, 232, 255] });

    const helmMesh = buildDeformedSphereMesh(5, 10, (nx, ny, nz) => [
      nx * 0.095, 1.672 + ny * 0.098, -0.062 + nz * 0.112
    ]);
    gearMeshCache.set("helmet", { ...helmMesh, rgb: [248, 198, 98] });

    // 6. Taktiskt Bälte (kontinuerlig midjerem + rundade fickor runt midjan)
    const beltRing = smoothPath3D([
      [ 0.000, 0.968,  0.042],
      [ 0.105, 0.968,  0.022],
      [ 0.142, 0.968, -0.052],
      [ 0.100, 0.968, -0.125],
      [ 0.000, 0.968, -0.142],
      [-0.100, 0.968, -0.125],
      [-0.142, 0.968, -0.052],
      [-0.105, 0.968,  0.022],
      [ 0.000, 0.968,  0.042]
    ], 2);
    const pouch = (px, py, pz, rx, ry, rz) => buildDeformedSphereMesh(4, 7, (nx, ny, nz) => [px + nx * rx, py + ny * ry, pz + nz * rz]);
    const blt = merge([
      buildTubeMesh(beltRing, 0.007, 4),
      pouch(-0.135, 0.964, -0.042, 0.018, 0.030, 0.024),
      pouch( 0.135, 0.964, -0.042, 0.018, 0.030, 0.024),
      pouch(-0.072, 0.964,  0.038, 0.022, 0.028, 0.014),
      pouch( 0.072, 0.964,  0.038, 0.022, 0.028, 0.014)
    ]);
    gearMeshCache.set("belt", { ...blt, rgb: [238, 178, 108] });

    // 6b. Medkit / Biotech-väska vid höger höft
    const medMesh = merge([
      pouch(-0.145, 0.960, -0.050, 0.028, 0.042, 0.034),
      buildTubeMesh([[-0.175, 0.960, -0.068], [-0.175, 0.960, -0.032]], 0.005, 4),
      buildTubeMesh([[-0.175, 0.942, -0.050], [-0.175, 0.978, -0.050]], 0.005, 4)
    ]);
    gearMeshCache.set("medkit", { ...medMesh, rgb: [110, 238, 196] });

    // 7. Taktisk Ryggsäck / Pack (rundade hörn — ingen spetsig äggform — med axelremmar anslutna direkt i säcken)
    const pck = merge([
      buildDeformedSphereMesh(6, 10, (nx, ny, nz) => {
        const flatBack = nz > 0 ? 0.55 : 1.0;
        const sx = Math.sign(nx) * Math.pow(Math.abs(nx), 0.72);
        const sy = Math.sign(ny) * Math.pow(Math.abs(ny), 0.72);
        const topTaper = ny > 0 ? (1 - ny * 0.14) : 1.0;
        return [
          sx * 0.102 * topTaper,
          1.225 + sy * 0.135,
          -0.202 + nz * 0.056 * flatBack
        ];
      }),
      // Rundad nedre ytterficka (mjukt avrundad rektangel)
      buildDeformedSphereMesh(4, 8, (nx, ny, nz) => [
        Math.sign(nx) * Math.pow(Math.abs(nx), 0.72) * 0.074,
        1.150 + Math.sign(ny) * Math.pow(Math.abs(ny), 0.72) * 0.056,
        -0.258 + nz * 0.022
      ]),
      // Axelremmar anslutna direkt i ryggsäckens hörn och dragna ÖVER skulderkammen (y=1.472) utan genomskärning
      buildTubeMesh(smoothPath3D([[-0.058, 1.335, -0.196], [-0.082, 1.420, -0.172], [-0.096, 1.472, -0.098], [-0.114, 1.315, 0.058], [-0.144, 1.175, 0.015], [-0.128, 1.125, -0.105], [-0.068, 1.125, -0.196]], 3), 0.0065, 4),
      buildTubeMesh(smoothPath3D([[ 0.058, 1.335, -0.196], [ 0.082, 1.420, -0.172], [ 0.096, 1.472, -0.098], [ 0.114, 1.315, 0.058], [ 0.144, 1.175, 0.015], [ 0.128, 1.125, -0.105], [ 0.068, 1.125, -0.196]], 3), 0.0065, 4)
    ]);
    gearMeshCache.set("pack", { ...pck, rgb: [224, 168, 108] });

    // 8. Magiskt Fokus (svävande astralt oktaeder-fokus vid vänster axel)
    const mag = buildDeformedSphereMesh(3, 6, (nx, ny, nz) => [
      0.245 + nx * 0.028,
      1.465 + ny * 0.038,
      0.020 + nz * 0.028
    ]);
    gearMeshCache.set("magic", { ...mag, rgb: [196, 148, 255], pulse: true });

    // 8b. Reagenser / Alkemiska flaskor vid vänster höft
    const reagMesh = merge([
      buildDeformedSphereMesh(3, 6, (nx, ny, nz) => [0.142 + nx * 0.011, 0.955 + ny * 0.022, -0.025 + nz * 0.011]),
      buildDeformedSphereMesh(3, 6, (nx, ny, nz) => [0.146 + nx * 0.011, 0.955 + ny * 0.022, -0.055 + nz * 0.011]),
      buildDeformedSphereMesh(3, 6, (nx, ny, nz) => [0.142 + nx * 0.011, 0.955 + ny * 0.022, -0.085 + nz * 0.011])
    ]);
    gearMeshCache.set("reagent", { ...reagMesh, rgb: [196, 148, 255], pulse: true });

    // 9. Ballistisk Sköld (lätt böjd kravallsköld längs vänster underarm)
    const shd = buildDeformedSphereMesh(5, 8, (nx, ny, nz) => [
      0.465 + nx * 0.020 + (1 - Math.abs(nz)) * 0.015,
      1.08 + ny * 0.23,
      0.085 + nz * 0.125
    ]);
    gearMeshCache.set("shield", { ...shd, rgb: [148, 224, 255] });

    // 10. Fordon & Drönare — 4 distinkta svävande holo-miniatyrer (Rotor-drönare, Anthro, Motorcykel, Bil/Truck)
    const drn = merge([
      buildDeformedSphereMesh(4, 8, (nx, ny, nz) => [-0.34 + nx * 0.036, 1.52 + ny * 0.015, -0.06 + nz * 0.036]),
      buildTubeMesh([[-0.40, 1.52, -0.11], [-0.28, 1.52, -0.01]], 0.0045, 4),
      buildTubeMesh([[-0.40, 1.52, -0.01], [-0.28, 1.52, -0.11]], 0.0045, 4)
    ]);
    gearMeshCache.set("drone_rotor", { ...drn, rgb: [110, 238, 196], pulse: true });
    gearMeshCache.set("vehicles", { ...drn, rgb: [110, 238, 196], pulse: true });

    const anthro = merge([
      buildDeformedSphereMesh(3, 6, (nx, ny, nz) => [-0.34 + nx * 0.024, 1.56 + ny * 0.024, -0.06 + nz * 0.020]),
      buildDeformedSphereMesh(4, 6, (nx, ny, nz) => [-0.34 + nx * 0.034, 1.50 + ny * 0.042, -0.06 + nz * 0.024]),
      buildTubeMesh([[-0.36, 1.46, -0.06], [-0.36, 1.38, -0.06]], 0.008, 4),
      buildTubeMesh([[-0.32, 1.46, -0.06], [-0.32, 1.38, -0.06]], 0.008, 4)
    ]);
    gearMeshCache.set("drone_anthro", { ...anthro, rgb: [110, 238, 196], pulse: true });

    const bike = merge([
      buildDeformedSphereMesh(4, 8, (nx, ny, nz) => [-0.35 + nx * 0.026, 1.50 + ny * 0.024, -0.06 + nz * 0.072]),
      buildDeformedSphereMesh(3, 6, (nx, ny, nz) => [-0.35 + nx * 0.012, 1.47 + ny * 0.024,  0.00 + nz * 0.024]),
      buildDeformedSphereMesh(3, 6, (nx, ny, nz) => [-0.35 + nx * 0.012, 1.47 + ny * 0.024, -0.12 + nz * 0.024])
    ]);
    gearMeshCache.set("vehicle_bike", { ...bike, rgb: [110, 238, 196], pulse: true });

    const car = merge([
      buildDeformedSphereMesh(4, 8, (nx, ny, nz) => [-0.36 + nx * 0.048, 1.49 + ny * 0.022, -0.06 + nz * 0.088]),
      buildDeformedSphereMesh(3, 6, (nx, ny, nz) => [-0.36 + nx * 0.036, 1.52 + ny * 0.016, -0.07 + nz * 0.044])
    ]);
    gearMeshCache.set("vehicle_car", { ...car, rgb: [110, 238, 196], pulse: true });

    return gearMeshCache;
  }

  /**
   * Ritar utrustade 3D low-poly taktiska prylar (vapen, visir, deck, ryggsäck, fokus, drönare) i Gear-läge.
   * Stöder pass="back" (före kroppsmeshen) och pass="front" (efter kroppsmeshen) för äkta 3D-ocklusion!
   */
  function renderGearOverlay(ctx, projWorld, visuals, timeMs, morphId, gender, selectedGear, pass) {
    const GM = visuals.gearMarkers || {};
    const morph = window.SR5HoloMetatypeMorphs
      ? (pt) => window.SR5HoloMetatypeMorphs.morphPoint(pt, morphId || "human", gender || "male")
      : (pt) => pt;
    const proj = (pt) => projWorld(morph(pt));
    const cache = getCachedGearMeshes();
    const pulse = 0.5 + 0.5 * Math.sin(timeMs * 0.007);
    const SELECTED_RGB = [255, 206, 98];

    // Referensdjup för bålens mitt i kamerarymd (avgör om prylen är framför eller bakom kroppen)
    const torsoRefZ = proj([0, 1.18, -0.06]).z;

    const keys = [
      "pack", "armor_collar", "armor_coat_kit", "armor_visor",
      "rifle", "sniper", "shotgun", "smg", "heavy", "bow",
      "katana", "knife", "club", "grenade", "sidearm",
      "belt", "medkit", "deck", "commlink", "rcc",
      "visor", "glasses", "contacts", "binoculars", "earbuds", "headphones", "shield",
      "magic", "reagent", "drone_rotor", "drone_anthro", "vehicle_bike", "vehicle_car"
    ];
    const quadList = [];
    for (const key of keys) {
      const isSelected = Boolean(selectedGear && selectedGear === key);
      if (!GM[key] && !isSelected) continue;
      const item = cache.get(key);
      if (!item) continue;
      const bobY = item.pulse ? Math.sin(timeMs * 0.0035) * 0.018 : 0;
      const pVerts = item.verts.map((v) => proj([v[0], v[1] + bobY, v[2]]));
      const rgb = isSelected ? SELECTED_RGB : item.rgb;
      for (let i = 0; i < item.faces.length; i++) {
        const f = item.faces[i];
        if (f.length < 3) continue;
        const pts = [];
        let zSum = 0;
        let ok = true;
        for (let k = 0; k < f.length; k++) {
          const pk = pVerts[f[k]];
          if (!pk) { ok = false; break; }
          pts.push(pk);
          zSum += pk.z;
        }
        if (!ok) continue;
        const depth = zSum / pts.length;
        // I transformPoint är högre z närmare kameran, lägre z längre bort (bakom kroppen)
        const isBehind = depth < torsoRefZ;
        if (pass === "back" && !isBehind) continue;
        if (pass === "front" && isBehind) continue;
        quadList.push({ pts, depth, rgb, isSelected, isBehind, solidArmor: Boolean(item.solidArmor) });
      }
    }

    quadList.sort((a, b) => a.depth - b.depth);
    ctx.save();
    for (let i = 0; i < quadList.length; i++) {
      const q = quadList[i];
      const [r, g, b] = q.rgb;
      const dim = (pass === "back" && !q.isSelected) ? 0.18 : 1.0;
      const isSolidArmor = Boolean(q.solidArmor);
      const fillA = isSolidArmor
        ? (q.isSelected ? 0.72 : 0.62) * dim
        : (q.isSelected ? (0.30 + pulse * 0.14) : 0.22) * dim;
      const strokeA = isSolidArmor
        ? (q.isSelected ? 0.85 : 0.45) * dim
        : (q.isSelected ? (0.88 + pulse * 0.12) : 0.68) * dim;
      ctx.beginPath();
      ctx.moveTo(q.pts[0].x, q.pts[0].y);
      for (let k = 1; k < q.pts.length; k++) ctx.lineTo(q.pts[k].x, q.pts[k].y);
      ctx.closePath();
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${fillA.toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${strokeA.toFixed(2)})`;
      ctx.lineWidth = q.isSelected ? 1.25 : 0.85;
      ctx.stroke();
    }
    ctx.restore();
  }

  return {
    HUMAN_JOINTS,
    classifyFaceRegion,
    getFaceRegions,
    classifyGearArchetype,
    analyzeCharacterRigVisuals,
    renderSkeletonAndOrgans,
    renderOrgansOverlay,
    renderGearOverlay
  };
})();
