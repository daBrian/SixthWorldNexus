/**
 * SIXTH WORLD NEXUS UI — CHARACTER RIG OVERVIEW (window.SR5CharacterRigOverview)
 * Milestone A (3.1.1): Toppnivå-fliken "Rig" med verifierad CC0 MakeHuman-basmesh
 * (window.SR5HoloHumanMesh) i noll-beroende 3D Fresnel-hologram, horisontell 360°-rotation,
 * strikt vertikal lutning (-10°..+14°) med mjuk återfjädring till +6°, samt lugn CP2077-layout
 * för Cyberware (Essence-mätare + 10 implantatplatser) och Tactical Gear (10 utrustningsplatser).
 */
window.SR5CharacterRigOverview = (function() {
  const esc = (s) => (window.escHtml
    ? window.escHtml(s)
    : String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;"));

  const uiState = {
    mode: "cyberware",       // "cyberware" | "gear"
    frameOverride: "auto",   // "auto" | "human" | "elf" | "dwarf" | "ork" | "troll"
    genderOverride: "auto",  // "auto" | "male" | "female"
    selectedSlot: null,      // valt slot-id (behålls för bakåtkompatibilitet)
    selectedItemKey: null,   // unikt id för vald tile
    selectedGroupId: null,   // aktiv presentationsgrupp
    selectedAnchor: null,    // kroppsdelsankare för ledlinjen ("head"|"eyes"|"torso"|"organs"|"arms"|"legs")
    focusRegion: "full",     // "full" | "head" | "torso" | "arms" | "legs"
    xrayMode: "auto",        // "auto" | "on" | "off" (inre 3D-skelett & bio-organ)
    wireframe: false,        // valfritt triangelnät över Fresnel-skuggning
    smoothMesh: true,        // 1-pass Catmull-Clark-utjämning (6 280 mjuka quads)
    autoRotate: true,
    hideEmptySlots: false    // valfritt filter (behålls i API)
  };
  let latestVisuals = null;
  let latestMorphId = "human";
  let latestGender = "male";
  let latestIsShapeshifter = false;

  // 8 presentationsgrupper för Cyberware/Bioware/Nanoware/Geneware (alla 16 CYBER_SLOTS bevaras oförändrade i data)
  const CYBER_GROUPS = [
    { id: "head",    side: "left",  label: "Head",    sub: "Headware · Earware",      slotIds: ["headware", "earware"],               anchor: "head",   focus: "head",  yawHint: -12, domain: "cyberware", collection: "cyberwares", extraSources: [{ domain: "bioware", collection: "biowares" }], cats: ["Headware", "Earware", "Cultured"] },
    { id: "eyes",    side: "left",  label: "Eyes",    sub: "Eyeware · Optics",        slotIds: ["eyeware"],                           anchor: "eyes",   focus: "head",  yawHint: 0,   domain: "cyberware", collection: "cyberwares", extraSources: [{ domain: "bioware", collection: "biowares" }], cats: ["Eyeware", "Basic"] },
    { id: "nervous", side: "left",  label: "Nervous", sub: "Neural · Cultured Bio",   slotIds: ["neural"],                            anchor: "torso",  focus: "torso", yawHint: 145, domain: "cyberware", collection: "cyberwares", extraSources: [{ domain: "bioware", collection: "biowares" }], cats: ["Bodyware", "Headware", "Cultured", "Basic"] },
    { id: "organs",  side: "left",  label: "Organs",  sub: "Bio · Nano · Geneware",   slotIds: ["bioware", "nanoware", "geneware"],   anchor: "organs", focus: "torso", yawHint: 14,  domain: "bioware",   collection: "biowares",   extraSources: [{ domain: "cyberware", collection: "cyberwares" }], cats: ["Basic", "Cultured", "Bio", "Symbiont", "Geneware", "Genetic", "Nanoware", "Hard Nanoware", "Soft Nanoware", "Nanocybernetics"] },
    { id: "body",    side: "right", label: "Body",    sub: "Skeletal · Torso · Suite",slotIds: ["skeletal", "torso", "suites"],       anchor: "torso",  focus: "torso", yawHint: -18, domain: "cyberware", collection: "cyberwares", extraSources: [{ domain: "bioware", collection: "biowares" }], cats: ["Bodyware", "Cybersuite", "Cosmetic", "Basic"] },
    { id: "arms",    side: "right", label: "Arms",    sub: "Cyberarms · Hands",       slotIds: ["right_arm", "left_arm", "cyberhands"],anchor: "arms",  focus: "arms",  yawHint: 38,  domain: "cyberware", collection: "cyberwares", cats: ["Cyberlimb"] },
    { id: "weapons", side: "right", label: "Weapons", sub: "Implant · Bio-Weapons",   slotIds: ["weapons"],                           anchor: "arms",   focus: "arms",  yawHint: 48,  domain: "cyberware", collection: "cyberwares", extraSources: [{ domain: "bioware", collection: "biowares" }], cats: ["Cyber Implant Weapon", "Bio-Weapon"] },
    { id: "legs",    side: "right", label: "Legs",    sub: "Cyberlegs · Feet",        slotIds: ["cyberlegs", "cyberfeet"],            anchor: "legs",   focus: "legs",  yawHint: -28, domain: "cyberware", collection: "cyberwares", cats: ["Cyberlimb"] }
  ];

  // 10 presentationsgrupper för Gear-läge (5 vänster, 5 höger)
  const GEAR_GROUPS = [
    { id: "optics",   side: "left",  label: "Optics",   sub: "Headgear · Vision · Audio", slotIds: ["optics"],   anchor: "eyes",   focus: "head",  yawHint: 0,   domain: "gear",     collection: "gears",    cats: ["Vision", "Audio", "Sensor"] },
    { id: "armor",    side: "left",  label: "Armor",    sub: "Armor · Shield · Helmet",   slotIds: ["armor"],    anchor: "torso",  focus: "torso", yawHint: -15, domain: "armor",    collection: "armors",   cats: [] },
    { id: "primary",  side: "left",  label: "Primary",  sub: "Longarms · Rifles · Heavy", slotIds: ["primary"],  anchor: "arms",   focus: "arms",  yawHint: 25,  domain: "weapons",  collection: "weapons",  cats: ["Assault Rifle", "Shotgun", "Submachine", "Sniper", "Sporting", "Carbine", "Machine Gun", "Assault Cannon", "Launcher", "Flamethrower", "Laser", "Bow", "Crossbow", "Exotic Ranged"] },
    { id: "sidearm",  side: "left",  label: "Sidearm",  sub: "Pistols · Tasers · Holdout",slotIds: ["sidearm"],  anchor: "arms",   focus: "arms",  yawHint: -35, domain: "weapons",  collection: "weapons",  cats: ["Pistol", "Taser", "Holdout"] },
    { id: "melee",    side: "left",  label: "Melee",    sub: "Blades · Clubs · Thrown",   slotIds: ["melee"],    anchor: "arms",   focus: "arms",  yawHint: 45,  domain: "weapons",  collection: "weapons",  cats: ["Blade", "Club", "Exotic Melee", "Unarmed", "Improvised", "Throwing"] },
    { id: "matrix",   side: "right", label: "Matrix",   sub: "Deck · Comms · SIN · RCC",  slotIds: ["matrix"],   anchor: "head",   focus: "head",  yawHint: -10, domain: "gear",     collection: "gears",    cats: ["Commlink", "Cyberdeck", "Cyberterminal", "Rigger Command", "Electronics", "Electronic", "Matrix", "Program", "Autosoft", "Software", "ID", "RFID", "Communications", "PI-Tac", "BTL", "Booster Chip", "Skillsoft"] },
    { id: "belt",     side: "right", label: "Belt",     sub: "Med · Drugs · Ammo · B&E",  slotIds: ["belt"],     anchor: "organs", focus: "torso", yawHint: 15,  domain: "gear",     collection: "gears",    cats: ["Biotech", "Drugs", "Toxins", "Chemicals", "Ammunition", "Explosives", "Security", "Breaking and Entering", "Grapple", "Extraction", "Nanogear"] },
    { id: "magic",    side: "right", label: "Magic",    sub: "Foci · Reagents · Alchem",  slotIds: ["magic"],    anchor: "torso",  focus: "torso", yawHint: -20, domain: "gear",     collection: "gears",    cats: ["Foci", "Magical", "Alchemical", "Formulae"] },
    { id: "vehicles", side: "right", label: "Vehicles", sub: "Drones · Bikes · Rides",    slotIds: ["vehicles"], anchor: "legs",   focus: "full",  yawHint: 150, domain: "vehicles", collection: "vehicles", cats: [] },
    { id: "pack",     side: "right", label: "Pack",     sub: "Survival · Tools · Stash",  slotIds: ["pack"],     anchor: "torso",  focus: "torso", yawHint: 180, domain: "gear",     collection: "gears",    cats: [] }
  ];

  // Mjuk kamerafokus (fast fysisk skala över alla metatyper: 1.20 m Dwarf -> 2.50 m Troll)
  const FOCUS_PRESETS = {
    full:  { label: "Full",  y: 1.06, zoom: 1.00, yaw: null },
    head:  { label: "Head",  y: 1.56, zoom: 2.55, yaw: 0 },
    torso: { label: "Torso", y: 1.24, zoom: 1.95, yaw: -15 },
    arms:  { label: "Arms",  y: 1.10, zoom: 1.85, yaw: 36 },
    legs:  { label: "Legs",  y: 0.46, zoom: 1.75, yaw: -24 }
  };

  const focusAnim = {
    curY: 1.06,
    targetY: 1.06,
    targetZoom: null // null när användaren skrollar manuellt
  };

  let cam = null;
  let rafId = 0;
  let lastFrameTs = 0;
  let activeCanvas = null;
  let ptrCtrl = null;

  // 16 autentiska Shadowrun 5E-implantatplatser (ordningen styr klassificeringsprioritet)
  const CYBER_SLOTS = [
    // 1. Implantat- och biovapen först så Hand Blade / Claws (Hands) / Bone Spike inte hamnar i Arms/Body
    { id: "weapons",    side: "right", label: "Implant & Bio-Weapons",  focus: "arms",  yawHint: 48,  match: /cyber implant weapon|bio-weapon|grapple gun|\bspur\b|spurs|hand razor|hand blade|shock hand|foot blade|cybergun|flametosser|oral slasher|junkyard jaw|cyberfang|\bclaws\b|\bfangs\b|venom|striking callus|bone spike|electrical discharge|stinger|\bmuzzle\b|\bsprayer\b|tusk\(s\)|\bhorns\b/i },
    // 2. Ögon & optik (både cyberware och bioware/geneware som Cat's Eyes, Troll Eyes, Tetrachromacy)
    { id: "eyeware",    side: "left",  label: "Eyeware & Optics",       focus: "head",  yawHint: 0,   match: /eyeware|cybereye|cat's eyes|troll eyes|perfect eyes|spider eyes|additional eye|eye light|eye protector|nictitating|tetrachromacy|flare comp|low-light|thermographic|vision enh|vision mag|smartlink|image link|display link|ocular|retinal|microscopic lens|targeting laser|cosmetic modifications: eye/i },
    // 3. Öron & hörsel (exkluderar Trauma Damper som är neuralt!)
    { id: "earware",    side: "left",  label: "Earware & Audio",        focus: "head",  yawHint: -28, match: /earware|cyberear|audio enh|audio analyzer|select sound|spatial recognizer|balance augmenter|sound link|sound recorder|hearing enh|hearing exp|hearing amp|selective hearing|increased hearing|expanded frequency|translat-ear|ear protector|antennae|cosmetic modifications: ear|(?<!trauma\s)\bdamper\b/i },
    // 4. Huvud, kranium, röst & sensorik
    { id: "headware",   side: "left",  label: "Headware & Cranial",     focus: "head",  yawHint: -12, match: /headware|cyberskull|obvious skull|synthetic skull|datajack|commlink|cyberdeck|control rig|simrig|skilljack|chipjack|math spu|voice mod|voice mask|voice mimic|autovoice|vocal range|vocal exp|troll roarer|orientation|rfid|simmodule|cranial|cortex bomb|data lock|olfactory|taste booster|tooth compartment|ultrasound|attention coprocessor|dream link|false face|knowledge hardwire|radar sensor|synthlink|visualizer|headware memory|antenna grill|horn compartment|infrasonic/i },
    // 5. Nervsystem, reflexer & neuralt odlad bioware
    { id: "neural",     side: "left",  label: "Neural & Cultured Bio",  focus: "torso", yawHint: 145, match: /wired reflexes|wired reflex opt|synaptic|move-by-wire|reaction enhancer|reaction optimization|boosted reflexes|cerebral|cerebellum|mnemonic|pain editor|trauma damper|damage compensator|skillwire|reflex recorder|sleep regulator|pushed|neocortical|neural amplifier|increased myelination|hyperthymesia|\bsynch\b|\bqualia\b|knowledge infusion|neuro retention|tremor reducer|reception enhancer|bilateral coordination|mct biolink|active hardwires|flashback system/i },
    // 6. Cyberarmar, händer & fingrar
    { id: "right_arm",  side: "right", label: "Right Cyberarm",         focus: "arms",  yawHint: -38, match: /(right.*(cyberarm|full arm|lower arm|upper arm|partial arm))|((cyberarm|full arm|lower arm|upper arm|partial arm).*right)/i },
    { id: "left_arm",   side: "right", label: "Left Cyberarm",          focus: "arms",  yawHint: 38,  match: /(left.*(cyberarm|full arm|lower arm|upper arm|partial arm))|((cyberarm|full arm|lower arm|upper arm|partial arm).*left)/i },
    { id: "cyberhands", side: "right", label: "Cyberhands",             focus: "arms",  yawHint: 44,  match: /cyberhand|obvious hand|synthetic hand|prosthetic hand|flex hand|grapple hand|remote cyberhand|modular.*hand|cyberfinger|snake fingers|fingertip compartment|dynamic handprints|cyberarm|modular connector, (wrist|elbow|shoulder)|\(hands\)/i },
    // 7. Cyberben & fötter
    { id: "cyberlegs",  side: "right", label: "Cyberlegs",              focus: "legs",  yawHint: -32, match: /cyberleg|full leg|lower leg|partial leg|digigrade legs|centaur.*leg|hydraulic jack|modular connector, (knee|hip)/i },
    { id: "cyberfeet",  side: "right", label: "Cyberfeet",              focus: "legs",  yawHint: -18, match: /cyberfoot|obvious foot|synthetic foot|prosthetic foot|modular.*foot|monkey foot|raptor foot|foot anchor|skimmer|skates|modular connector, ankle|\(feet\)/i },
    // 8. Skelett, leder, muskler & hud/pansar
    { id: "skeletal",   side: "left",  label: "Skeletal & Dermal",      focus: "torso", yawHint: -18, match: /bone lacing|bone density|dermal|orthoskin|subdermal|dragon hide|sealskin|sharkskin|penguin blubber|chemical repulsion|insulation|electroshock|spinal realignment|skeletal pneumaticity|joint replacement|elastic joints|enhanced articulation|smart articulation|double elastin|muscle replacement|muscle augmentation|muscle toner|myostatin/i },
    // 9. Cybersuites & kosmetik (hud, hår, tatueringar, biosculpt)
    { id: "suites",     side: "left",  label: "Cybersuites & Cosmetic", focus: "full",  yawHint: -22, match: /cybersuite|cosmetic|biosculpt|hair growth|fiberoptic hair|chrome.*skin|led tattoo|bio-tattoo|nanotattoo|chameleon skin|chameleon processor|chameleon pelt|chloroplast skin|sensitive skin|silky skin|skin pigmentation|skin toner|smartskin|metatype reduction|troll reduction|metatype modification|ethnicity\/sex|casemod|steamers|masque|print removal|metaposeur/i },
    // 10. Cybertorso & kroppschassi/fack
    { id: "torso",      side: "right", label: "Cybertorso & Core",      focus: "torso", yawHint: -18, match: /cybertorso|obvious torso|synthetic torso|liminal body|smuggling compartment|auto injector|biowaste|magnetic system|internal router|touch link|cybersafety|balance tail|\btail\b|skin pocket|spur pocket|breast implant|cyber genitalia|reproductive replacement|tactile sensitivity|cyber holster|built-in (medkit|toolkit)|telescoping limb|water jet|improved synthskin|cyberlimb|limb replacement|statscan/i },
    // 11. Nanoware & nanohives
    { id: "nanoware",   side: "right", label: "Nanoware & Nanohives",   focus: "torso", yawHint: 22,  match: /nano|nanite|nanohive|nanocybernetic|hard nanoware|soft nanoware|anti-rad|anti-tox|implant medic|carcerand|nantidote|o-cells|oxyrush|trauma control system|markers|taggants/i },
    // 12. Geneware & symbionter
    { id: "geneware",   side: "left",  label: "Geneware & Symbionts",   focus: "torso", yawHint: -14, match: /geneware|genetic|transgenic|phenotype|metagenetic|symbiont|symbiote|immunization|microadaptation|adapsin|dareadrenaline|neo-epo|vasocon|hyper-glucagon|magnesense|\breakt\b|\bsolus\b|\bnarco\b|leónization|lifespan|physical vigor|augmented healing|cellular repair|revitilization|genewipe|reprint|shuffle|endosont|cleaner leech|slimworm|allergy resistance|lactose tolerance|allergen tolerance|cold adaptation|cryo tolerance|heat adaptation|low oxygen|microgravity|pollution tolerance|radiation tolerance/i },
    // 13. Inre organ & körtlar (hjärta, lungor, lever, mage, njurar, körtlar, blod)
    { id: "bioware",    side: "left",  label: "Organs & Glands",        focus: "torso", yawHint: 14,  match: /synthacardium|cardio|heart|platelet|biomonitor|tracheal|internal air|air tank|cybergill|\bgills\b|lung|filtration system|toxin|liver|clean metabolism|dietware|gastric|digestive|stomach|nutrition storage|kidney|nephritic|adrenaline|suprathyroid|chemical gland|cybergland|spidersilk gland|pheromone|pathogenic|immune|bioware/i }
  ];

  // 10 taktiska utrustningsplatser (5 vänster, 5 höger)
  const GEAR_SLOTS = [
    { id: "optics",    side: "left",  label: "Headgear & Optics", focus: "head",  yawHint: 0 },
    { id: "armor",     side: "left",  label: "Armor & Shield",    focus: "torso", yawHint: -15 },
    { id: "primary",   side: "left",  label: "Primary Weapon",    focus: "arms",  yawHint: 25 },
    { id: "sidearm",   side: "left",  label: "Sidearm",           focus: "arms",  yawHint: -35 },
    { id: "melee",     side: "left",  label: "Melee & Thrown",    focus: "arms",  yawHint: 45 },
    { id: "matrix",    side: "right", label: "Matrix, Comms & SIN", focus: "head", yawHint: -10 },
    { id: "belt",      side: "right", label: "Tactical Belt & Med", focus: "torso", yawHint: 15 },
    { id: "magic",     side: "right", label: "Magic Foci & Prep", focus: "torso", yawHint: -20 },
    { id: "vehicles",  side: "right", label: "Vehicles & Drones", focus: "full",  yawHint: 150 },
    { id: "pack",      side: "right", label: "Pack & Stash",      focus: "torso", yawHint: 180 }
  ];

  function ensureCamera() {
    if (cam) return cam;
    if (window.SR5Holo3D && typeof window.SR5Holo3D.createCamera === "function") {
      cam = window.SR5Holo3D.createCamera({
        yaw: -0.38,          // -22 deg (3/4 front)
        pitch: 0.105,        // +6 deg
        minPitch: -0.175,    // -10 deg
        maxPitch: 0.244,     // +14 deg
        restPitch: 0.105,    // +6 deg (fjädrar tillbaka vid släpp)
        springBackPitch: true,
        zoom: 1.0,
        minZoom: 0.65,
        maxZoom: 3.4,
        dist: 3.25,
        fovFactor: 1.54,
        ortho: false,
        autoSpin: uiState.autoRotate,
        autoSpinSpeed: 0.35
      });
    } else {
      cam = {
        yaw: -0.38, targetYaw: -0.38, pitch: 0.105,
        minPitch: -0.175, maxPitch: 0.244, restPitch: 0.105, springBackPitch: true,
        zoom: 1.0, minZoom: 0.65, maxZoom: 1.85, dist: 3.15, fovFactor: 1.28,
        ortho: false, autoSpin: uiState.autoRotate, autoSpinSpeed: 0.35
      };
    }
    return cam;
  }

  function classifyAugmentation(aug, armCounter) {
    const name = String(aug?.name || "");
    const cat = String(aug?.category || "");
    const hay = `${name} ${cat}`;
    const explicitSide = String(aug?.side || "").toLowerCase();

    // Respektera explicit Left/Right-sida från Builder på cyberarmar
    if (/cyberarm|full arm|lower arm|upper arm|partial arm/i.test(name)) {
      if (explicitSide === "left") return "left_arm";
      if (explicitSide === "right") return "right_arm";
      if (!/left|right/i.test(name)) {
        const slotId = armCounter.count % 2 === 0 ? "right_arm" : "left_arm";
        armCounter.count++;
        return slotId;
      }
    }

    for (const slot of CYBER_SLOTS) {
      if (slot.match.test(hay)) return slot.id;
    }
    return String(aug?.type || "").toLowerCase() === "bioware" ? "bioware" : "torso";
  }

  function bucketCyberware(state) {
    const map = {};
    for (const s of CYBER_SLOTS) map[s.id] = [];
    const augs = Array.isArray(state?.augmentations) ? state.augmentations : [];
    const armCounter = { count: 0 };
    augs.forEach((aug, idx) => {
      const slotId = classifyAugmentation(aug, armCounter);
      map[slotId].push({ aug, idx });
    });
    return map;
  }

  function bucketGear(state) {
    const map = {};
    for (const s of GEAR_SLOTS) map[s.id] = [];
    const reg = window.SR5Registry || null;

    const weapons = Array.isArray(state?.weapons) ? state.weapons : [];
    weapons.forEach((w, idx) => {
      const name = String(w?.name || "");
      const defCat = (!w?.category && reg?.getByName) ? String(reg.getByName("weapons", "weapons", name)?.category || "") : "";
      const cat = String(w?.category || defCat || "");
      const hay = `${name} ${cat}`;
      if (/grenade launcher|missile launcher|rocket launcher|underbarrel/i.test(hay)) {
        map.primary.push({ kind: "weapon", item: w, idx });
      } else if (/blade|club|unarmed|melee|sword|katana|knife|dagger|baton|axe|whip|improvised|thrown|shuriken|\bgrenade\b/i.test(hay)) {
        map.melee.push({ kind: "weapon", item: w, idx });
      } else if (/pistol|taser|hold-?out|revolver|derringer/i.test(hay)) {
        map.sidearm.push({ kind: "weapon", item: w, idx });
      } else {
        map.primary.push({ kind: "weapon", item: w, idx });
      }
    });

    const armors = Array.isArray(state?.armors) ? state.armors : [];
    armors.forEach((ar, idx) => {
      map.armor.push({ kind: "armor", item: ar, idx });
    });

    const gear = Array.isArray(state?.gear) ? state.gear : [];
    gear.forEach((g, idx) => {
      const name = String(g?.name || "");
      const defCat = (!g?.category && reg?.getByName) ? String(reg.getByName("gear", "gears", name)?.category || "") : "";
      const cat = String(g?.category || defCat || "");
      const hay = `${name} ${cat}`;
      if (/vision|audio|goggle|glass|contact|earbud|headphone|helmet|mask|monocle|binocular|camera|visor|sensor function/i.test(hay)) {
        map.optics.push({ kind: "gear", item: g, idx });
      } else if (/cyberdeck|cyberterminal|commlink|rigger command|rcc|hacking program|common program|autosoft|software|electronic|matrix|id\/credstick|credstick|license|rfid|communications|pi-tac|btl|booster chip|skillsoft|paydata|\bsin\b|deck|dongle|jammer|transceiver|subvocal|trode|program|erika mcd|renraku tsurugi|shiawase cyber|sony ciy|meta link|sony emperor|hermes ikon|transys avalon|fairlight caliban/i.test(hay)) {
        map.matrix.push({ kind: "gear", item: g, idx });
      } else if (/foci|focus|magical|alchem|formula|lodge|reagent|fetish/i.test(hay)) {
        map.magic.push({ kind: "gear", item: g, idx });
      } else if (/biotech|medkit|drug|toxin|chemical|ammunition|ammo|explosive|grenade|flash|smoke|stim|trauma|patch|slap|restraint|cuff|rope|grapple|holster|security device|breaking and entering|extraction|nanogear|lockpick|maglock/i.test(hay)) {
        map.belt.push({ kind: "gear", item: g, idx });
      } else {
        map.pack.push({ kind: "gear", item: g, idx });
      }
    });

    const vehicles = Array.isArray(state?.vehicles) ? state.vehicles : [];
    vehicles.forEach((v, idx) => {
      map.vehicles.push({ kind: "vehicle", item: v, idx });
    });

    if (state?.cyberdeck?.active) {
      map.matrix.unshift({ kind: "deck", item: { name: state.cyberdeck.model || state.cyberdeck.name || "Cyberdeck" }, idx: -1 });
    }
    return map;
  }

  function getAugEssence(aug) {
    if (!aug) return 0;
    if (typeof aug.essenceCost === "number" && Number.isFinite(aug.essenceCost)) return aug.essenceCost;
    const def = window.SR5Registry?.getByName?.(aug.type === "bioware" ? "bioware" : "cyberware", aug.type === "bioware" ? "biowares" : "cyberwares", aug.name || aug.id);
    if (def && window.SR5Formula?.evalEssence) {
      const g = window.SR5Registry?.getGrade?.(aug.type || "cyberware", aug.grade || "Standard");
      const baseEss = window.SR5Formula.evalEssence(def, { rating: aug.rating || 1 });
      return Number((baseEss * Number(g?.ess ?? 1)).toFixed(2));
    }
    return 0;
  }

  function setMode(nextMode) {
    uiState.mode = nextMode === "gear" ? "gear" : "cyberware";
    uiState.selectedSlot = null;
    uiState.selectedItemKey = null;
    uiState.selectedGroupId = null;
    uiState.selectedAnchor = null;
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function toggleHideEmptySlots() {
    uiState.hideEmptySlots = !uiState.hideEmptySlots;
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function setFrameOverride(nextFrame) {
    const metaKeys = window.SR5HoloMetatypeMorphs?.METATYPE_META ? Object.keys(window.SR5HoloMetatypeMorphs.METATYPE_META) : ["human", "elf", "dwarf", "ork", "troll"];
    uiState.frameOverride = (nextFrame === "auto" || metaKeys.includes(nextFrame)) ? nextFrame : "auto";
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function setGenderOverride(nextGender) {
    uiState.genderOverride = (nextGender === "male" || nextGender === "female") ? nextGender : "auto";
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function focusRegion(regionId, yawOverride) {
    const key = FOCUS_PRESETS[regionId] ? regionId : "full";
    const preset = FOCUS_PRESETS[key];
    uiState.focusRegion = key;
    focusAnim.targetY = preset.y;
    focusAnim.targetZoom = preset.zoom;
    const c = ensureCamera();
    if (typeof yawOverride === "number") {
      c.autoSpin = false;
      uiState.autoRotate = false;
      c.targetYaw = (yawOverride * Math.PI) / 180;
    } else if (typeof preset.yaw === "number") {
      c.autoSpin = false;
      uiState.autoRotate = false;
      c.targetYaw = (preset.yaw * Math.PI) / 180;
    }
    // Uppdatera fokusknappar live utan att riva om hela canvasen (outline/indikator — aldrig solid accent)
    Object.keys(FOCUS_PRESETS).forEach((k) => {
      const b = document.getElementById(`swn-rig-focus-${k}`);
      if (b) {
        b.classList.toggle("is-active", k === key);
        b.setAttribute("aria-pressed", k === key ? "true" : "false");
      }
    });
    const autoBtn = document.getElementById("swn-rig-auto-btn");
    if (autoBtn && !uiState.autoRotate) {
      autoBtn.classList.remove("is-active");
      autoBtn.setAttribute("aria-pressed", "false");
    }
  }

  function selectSlot(slotId) {
    uiState.selectedSlot = uiState.selectedSlot === slotId ? null : slotId;
    const list = uiState.mode === "gear" ? GEAR_SLOTS : CYBER_SLOTS;
    const slot = list.find((s) => s.id === uiState.selectedSlot);
    if (slot) {
      focusRegion(slot.focus || "full", typeof slot.yawHint === "number" ? slot.yawHint : null);
    } else {
      focusRegion("full");
    }
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function selectTile(groupId, slotId, itemKey) {
    if (uiState.selectedItemKey === itemKey) {
      uiState.selectedItemKey = null;
      uiState.selectedGroupId = null;
      uiState.selectedSlot = null;
      uiState.selectedAnchor = null;
      focusRegion("full");
    } else {
      const groups = uiState.mode === "gear" ? GEAR_GROUPS : CYBER_GROUPS;
      const grp = groups.find(g => g.id === groupId) || null;
      uiState.selectedItemKey = itemKey;
      uiState.selectedGroupId = groupId;
      uiState.selectedSlot = slotId || null;

      // Identifiera exakt 3D-organ och optimal fokusvinkel (rotera + zooma direkt till delen)
      let exactOrgan = null;
      let yawDeg = typeof grp?.yawHint === "number" ? grp.yawHint : 0;
      let focusTarget = grp?.focus || "full";

      if (uiState.mode === "cyberware" && String(itemKey).startsWith("aug:")) {
        const aIdx = parseInt(String(itemKey).slice(4), 10);
        const augName = String(window.AppStore?.state?.augmentations?.[aIdx]?.name || "");
        if (/synthacardium|cardio|heart|platelet|biomonitor/i.test(augName)) { exactOrgan = "heart"; focusTarget = "torso"; yawDeg = 16; }
        else if (/tracheal|air tank|lung|aquatic|oxygen|gill|cybergill/i.test(augName)) { exactOrgan = "lungs"; focusTarget = "torso"; yawDeg = 0; }
        else if (/toxin|liver|metabolism/i.test(augName)) { exactOrgan = "liver"; focusTarget = "torso"; yawDeg = -28; }
        else if (/gastric|digestive|stomach|chemgland|dietware|nutrition/i.test(augName)) { exactOrgan = "stomach"; focusTarget = "torso"; yawDeg = 28; }
        else if (/nephritic|kidney|dialysis/i.test(augName)) { exactOrgan = "kidneys"; focusTarget = "torso"; yawDeg = 160; }
        else if (/adrenaline|suprathyroid|gland|endocrine/i.test(augName)) { exactOrgan = "adrenals"; focusTarget = "torso"; yawDeg = 160; }
        else if (/datajack|control rig|simrig|skilljack|commlink|cyberdeck/i.test(augName)) { exactOrgan = "datajack"; focusTarget = "head"; yawDeg = -55; }
        else if (/cybereye|cat's eyes|troll eyes|perfect eyes|spider eyes|nictitating|tetrachromacy|smartlink|vision|flare|low-light|thermographic|ocular|retinal/i.test(augName)) { exactOrgan = "optics"; focusTarget = "head"; yawDeg = 0; }
        else if (/cerebral|cerebellum|mnemonic|pain editor|trauma damper|encephalon|sleep regulator|math spu|neocortical|cultured/i.test(augName)) { exactOrgan = "brain"; focusTarget = "head"; yawDeg = -26; }
        else if (/nano|nanite|nanohive|symbiont|geneware|genetic|transgenic/i.test(augName)) { exactOrgan = "nanoware"; focusTarget = "torso"; yawDeg = -18; }
        else if (/cyberear|earware|audio|hearing|select sound|spatial|balance augmenter|sound link|translat-ear/i.test(augName)) { exactOrgan = "audio"; focusTarget = "head"; yawDeg = -65; }
        else if (/smuggling|auto injector|expanded reservoir|router|magnetic|cybersafety|holster|medkit|toolkit|statscan|pocket/i.test(augName)) { exactOrgan = "chassis"; focusTarget = "torso"; yawDeg = -22; }
        else if (/dermal plating|orthoskin|subdermal|chameleon|tattoo|biosculpt|skin|cybersuite|cosmetic|hair growth|casemod|touch link/i.test(augName)) { exactOrgan = "dermal"; focusTarget = "full"; yawDeg = -22; }
        else if (/bone lacing|bone density|spinal realignment|skeletal pneumaticity/i.test(augName)) { exactOrgan = "skeleton"; focusTarget = "full"; yawDeg = -22; }
        else if (/wired reflexes|synaptic|move-by-wire|reaction enhancer|boosted reflexes/i.test(augName)) { exactOrgan = "neural"; focusTarget = "torso"; yawDeg = 155; }
        else if (/muscle toner|muscle augmentation|muscle replacement|myostatin/i.test(augName)) { exactOrgan = "muscles"; focusTarget = "full"; yawDeg = -22; }
        else if (slotId === "weapons") { exactOrgan = "weapon"; focusTarget = "arms"; yawDeg = -35; }
        else if (slotId === "right_arm" || slotId === "cyberhands") { exactOrgan = "limb:right_arm"; focusTarget = "arms"; yawDeg = -35; }
        else if (slotId === "left_arm") { exactOrgan = "limb:left_arm"; focusTarget = "arms"; yawDeg = 35; }
        else if (slotId === "cyberlegs" || slotId === "cyberfeet") { exactOrgan = "limb:right_leg"; focusTarget = "legs"; yawDeg = -24; }
      } else if (uiState.mode === "gear") {
        // Använd exakt 3D-arketyp från hela 2 812-katalogen för fokus och belysning
        const parts = String(itemKey).split(":");
        const gKind = parts[0];
        const gIdx = parseInt(parts[1], 10);
        const st = window.AppStore?.state;
        const gItem = gKind === "weapon" ? st?.weapons?.[gIdx]
          : (gKind === "armor" ? st?.armors?.[gIdx]
            : (gKind === "vehicle" ? st?.vehicles?.[gIdx]
              : (gKind === "gear" ? st?.gear?.[gIdx]
                : (gKind === "deck" ? { name: st?.cyberdeck?.model || "Cyberdeck" } : null))));
        const arch = (window.SR5HoloRigAnatomy && typeof window.SR5HoloRigAnatomy.classifyGearArchetype === "function" && gItem)
          ? window.SR5HoloRigAnatomy.classifyGearArchetype(gItem, gKind)
          : null;
        const archFocus = {
          visor:        { focus: "head",  yaw: 0 },
          glasses:      { focus: "head",  yaw: 0 },
          contacts:     { focus: "head",  yaw: 0 },
          binoculars:   { focus: "torso", yaw: 0 },
          earbuds:      { focus: "head",  yaw: -65 },
          headphones:   { focus: "head",  yaw: -45 },
          helmet:       { focus: "head",  yaw: -22 },
          armor:        { focus: "torso", yaw: -20 },
          shield:       { focus: "arms",  yaw: 55 },
          rifle:        { focus: "torso", yaw: 175 },
          sniper:       { focus: "torso", yaw: 175 },
          shotgun:      { focus: "torso", yaw: 175 },
          smg:          { focus: "torso", yaw: 175 },
          heavy:        { focus: "torso", yaw: 175 },
          bow:          { focus: "torso", yaw: 175 },
          sidearm:      { focus: "legs",  yaw: -75 },
          katana:       { focus: "legs",  yaw: 65 },
          knife:        { focus: "torso", yaw: -18 },
          club:         { focus: "legs",  yaw: 65 },
          grenade:      { focus: "torso", yaw: 0 },
          deck:         { focus: "torso", yaw: 72 },
          commlink:     { focus: "arms",  yaw: 48 },
          rcc:          { focus: "torso", yaw: 82 },
          belt:         { focus: "torso", yaw: 0 },
          medkit:       { focus: "torso", yaw: -65 },
          pack:         { focus: "torso", yaw: 175 },
          magic:        { focus: "head",  yaw: 24 },
          reagent:      { focus: "torso", yaw: 65 },
          drone_rotor:  { focus: "full",  yaw: -28 },
          drone_anthro: { focus: "full",  yaw: -28 },
          vehicle_bike: { focus: "full",  yaw: -28 },
          vehicle_car:  { focus: "full",  yaw: -28 }
        };
        exactOrgan = arch || groupId;
        const af = archFocus[exactOrgan];
        if (af) { focusTarget = af.focus; yawDeg = af.yaw; }
      }
      uiState.selectedAnchor = exactOrgan;
      focusRegion(focusTarget, yawDeg);
    }
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function toggleGearEquipped(kind, idx) {
    const i = parseInt(String(idx), 10);
    if (!Number.isFinite(i) || i < 0 || !window.AppStore) return;
    window.AppStore.update((c) => {
      const col = kind === "weapon" ? c.weapons : (kind === "armor" ? c.armors : (kind === "gear" ? c.gear : null));
      if (Array.isArray(col) && col[i]) {
        col[i].equipped = col[i].equipped === false ? true : false;
      }
    });
  }

  function removeItem(kind, idx) {
    if (!window.AppStore) return;
    if (kind === "deck") {
      window.AppStore.update((c) => {
        if (c.cyberdeck) {
          c.cyberdeck.active = false;
          c.cyberdeck.model = "";
        }
      });
      uiState.selectedItemKey = null;
      uiState.selectedGroupId = null;
      uiState.selectedSlot = null;
      uiState.selectedAnchor = null;
      focusRegion("full");
      return;
    }
    const i = parseInt(String(idx), 10);
    if (!Number.isFinite(i) || i < 0) return;
    window.AppStore.update((c) => {
      if (kind === "aug" && Array.isArray(c.augmentations) && i < c.augmentations.length) {
        c.augmentations.splice(i, 1);
      } else if (kind === "weapon" && Array.isArray(c.weapons) && i < c.weapons.length) {
        c.weapons.splice(i, 1);
      } else if (kind === "armor" && Array.isArray(c.armors) && i < c.armors.length) {
        c.armors.splice(i, 1);
      } else if (kind === "vehicle" && Array.isArray(c.vehicles) && i < c.vehicles.length) {
        c.vehicles.splice(i, 1);
      } else if (kind === "gear" && Array.isArray(c.gear) && i < c.gear.length) {
        c.gear.splice(i, 1);
      }
    });
    uiState.selectedItemKey = null;
    uiState.selectedGroupId = null;
    uiState.selectedSlot = null;
    uiState.selectedAnchor = null;
    focusRegion("full");
  }

  function openGroupAdd(groupId) {
    const groups = uiState.mode === "gear" ? GEAR_GROUPS : CYBER_GROUPS;
    const grp = groups.find(g => g.id === groupId);
    if (!grp) {
      openBuilderSlot(uiState.mode);
      return;
    }
    if (window.SR5CatalogModal && typeof window.SR5CatalogModal.open === "function" && window.AppStore) {
      const domain = grp.domain;
      const collection = grp.collection;
      window.SR5CatalogModal.open({
        domain,
        collection,
        extraSources: grp.extraSources || [],
        allowedCategories: grp.cats,
        title: `Add ${grp.label}`,
        onSelect: (item, opts) => window.AppStore.update((c) => {
          const effDomain = opts.augType || domain;
          if (effDomain === "cyberware" || effDomain === "bioware") {
            const g = (item.isgeneware || item.forcegrade === "Standard") ? "Standard" : (opts.grade || "Standard");
            const list = (c.augmentations = c.augmentations || []);
            const maxOrder = list.reduce((m, a) => {
              const v = parseInt(String(a?.installOrder ?? ""), 10);
              return Number.isFinite(v) && v > m ? v : m;
            }, 0);
            const isOrganic = effDomain === "bioware" || Boolean(item.isgeneware) || /geneware|genetic|bioware|cultured/i.test(String(item.category || ""));
            const entry = { id: item.id, name: item.name, type: effDomain, rating: opts.rating || 1, grade: g, wireless: !isOrganic, career: Boolean(c.careerMode), installOrder: maxOrder + 1 };
            const paired = window.SR5AugLinks?.getPairedLimbInfo?.(entry);
            if (paired && !paired.side) {
              const hasRight = list.some(a => {
                const p = window.SR5AugLinks?.getPairedLimbInfo?.(a);
                return p && p.group === paired.group && (p.side === "right" || !p.side);
              });
              entry.side = hasRight ? "left" : "right";
            }
            list.push(entry);
          } else if (domain === "weapons") {
            (c.weapons = c.weapons || []).push({ id: item.id, name: item.name, category: item.category || "", rating: opts.rating || 1, wireless: true });
          } else if (domain === "armor") {
            (c.armors = c.armors || []).push({ id: item.id, name: item.name, rating: opts.rating || 1, equipped: true });
          } else if (domain === "vehicles") {
            (c.vehicles = c.vehicles || []).push({ id: item.id, name: item.name, damage: 0 });
          } else {
            (c.gear = c.gear || []).push({ id: item.id, name: item.name, rating: opts.rating || 1, qty: 1 });
          }
        })
      });
      return;
    }
    openBuilderSlot(uiState.mode);
  }

  function snapAngle(deg) {
    const c = ensureCamera();
    c.autoSpin = false;
    uiState.autoRotate = false;
    c.targetYaw = ((Number(deg) || 0) * Math.PI) / 180;
    const btn = document.getElementById("swn-rig-auto-btn");
    if (btn) {
      btn.classList.remove("is-active");
      btn.setAttribute("aria-pressed", "false");
    }
  }

  function toggleAutoRotate() {
    const c = ensureCamera();
    uiState.autoRotate = !uiState.autoRotate;
    c.autoSpin = uiState.autoRotate;
    const btn = document.getElementById("swn-rig-auto-btn");
    if (btn) {
      btn.classList.toggle("is-active", uiState.autoRotate);
      btn.setAttribute("aria-pressed", uiState.autoRotate ? "true" : "false");
    }
  }

  function toggleWireframe() {
    uiState.wireframe = !uiState.wireframe;
    const btn = document.getElementById("swn-rig-wire-btn");
    if (btn) {
      btn.classList.toggle("is-active", uiState.wireframe);
      btn.setAttribute("aria-pressed", uiState.wireframe ? "true" : "false");
    }
  }

  function cycleXrayMode() {
    uiState.xrayMode = uiState.xrayMode === "auto" ? "on" : (uiState.xrayMode === "on" ? "off" : "auto");
    const btn = document.getElementById("swn-rig-xray-btn");
    if (btn) {
      const on = uiState.xrayMode !== "off";
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.title = `X-Ray Skeleton: ${uiState.xrayMode.toUpperCase()}`;
    }
  }

  function toggleSmoothMesh() {
    uiState.smoothMesh = !uiState.smoothMesh;
    const btn = document.getElementById("swn-rig-smooth-btn");
    if (btn) {
      btn.classList.toggle("is-active", uiState.smoothMesh);
      btn.setAttribute("aria-pressed", uiState.smoothMesh ? "true" : "false");
    }
  }

  function openBuilderSlot(mode) {
    if (!window.AppStore) return;
    window.AppStore.setView("builder");
    window.AppStore.setBuilderTab(mode === "gear" ? "gear" : "augs");
  }

  function renderHolostageFrame(canvas, ts) {
    if (!canvas || !canvas.isConnected) {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      return;
    }
    const holo = window.SR5Holo3D;
    const meshMod = window.SR5HoloHumanMesh;
    if (!holo || !meshMod) return;

    const nowTs = typeof ts === "number" ? ts : performance.now();
    const dt = lastFrameTs ? Math.min(0.06, (nowTs - lastFrameTs) / 1000) : 0.016;
    lastFrameTs = nowTs;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width || 420));
    const h = Math.max(320, Math.round(rect.height || 520));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const c = ensureCamera();
    const isDragging = Boolean(ptrCtrl && ptrCtrl.isDragging());
    holo.stepCamera(c, dt, isDragging);

    // Mjuk interpolation mot vald kroppsdels höjd & zoom
    const ease = Math.min(1, dt * 6.5);
    focusAnim.curY += (focusAnim.targetY - focusAnim.curY) * ease;
    if (focusAnim.targetZoom !== null) {
      c.zoom += (focusAnim.targetZoom - c.zoom) * ease;
      if (Math.abs(focusAnim.targetZoom - c.zoom) < 0.006) {
        c.zoom = focusAnim.targetZoom;
        focusAnim.targetZoom = null;
      }
    }

    const palette = holo.resolveThemePalette();
    const warmArr = Array.isArray(palette.accent) ? palette.accent : [245, 166, 78];
    const coolArr = Array.isArray(palette.teal) ? palette.teal : [56, 212, 232];
    const colArr = uiState.mode === "gear" ? warmArr : coolArr;
    const accentRgb = colArr.join(", ");
    const warmRgb = warmArr.join(", ");

    // Transparent bakgrund direkt på sidans yta med djup biometrisk kärnglöd
    ctx.clearRect(0, 0, w, h);
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.47, 18, w * 0.5, h * 0.48, Math.max(w, h) * 0.56);
    bgGrad.addColorStop(0, `rgba(${warmRgb}, 0.09)`);
    bgGrad.addColorStop(0.42, `rgba(${accentRgb}, 0.045)`);
    bgGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Segmenterad koncentrisk diagnostik-ring bakom figuren (långsamt motroterande bågar + gradstreck)
    const retCx = w * 0.5, retCy = h * 0.47;
    const retR = Math.min(w, h) * 0.34;
    const hudRot = nowTs * 0.000045;
    ctx.save();
    // Yttre streckad ring
    ctx.beginPath();
    ctx.setLineDash([4, 9]);
    ctx.arc(retCx, retCy, retR * 1.18, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${warmRgb}, 0.09)`;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.setLineDash([]);
    // Mellanring: 4 asymmetriska tekniska bågar som roterar långsamt
    const arcSpecs = [
      [0.15, 1.25], [1.65, 2.55], [3.10, 4.35], [4.85, 5.75]
    ];
    ctx.strokeStyle = `rgba(${warmRgb}, 0.16)`;
    ctx.lineWidth = 1.4;
    for (const [a0, a1] of arcSpecs) {
      ctx.beginPath();
      ctx.arc(retCx, retCy, retR * 1.02, a0 + hudRot, a1 + hudRot);
      ctx.stroke();
    }
    // Inre motroterande gradstreck (36 streck, var 9:e längre)
    ctx.beginPath();
    for (let t = 0; t < 36; t++) {
      const ang = (t / 36) * Math.PI * 2 - hudRot * 0.6;
      const major = (t % 9 === 0);
      const rIn = retR * (major ? 0.84 : 0.88);
      const rOut = retR * 0.93;
      ctx.moveTo(retCx + Math.cos(ang) * rIn, retCy + Math.sin(ang) * rIn);
      ctx.lineTo(retCx + Math.cos(ang) * rOut, retCy + Math.sin(ang) * rOut);
    }
    ctx.strokeStyle = `rgba(${accentRgb}, 0.15)`;
    ctx.lineWidth = 0.85;
    ctx.stroke();
    // Subtil innerring
    ctx.beginPath();
    ctx.arc(retCx, retCy, retR * 0.74, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${accentRgb}, 0.08)`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();

    // Exakt adaptiv kameracentrering & avstånd via morphPoint() — fungerar för ALLA 27 metatyper (0.45 m Pixie -> 3.30 m Giant)!
    const morphMod = window.SR5HoloMetatypeMorphs;
    const metaDef = morphMod?.METATYPE_META?.[latestMorphId] || null;
    const isPixie = latestMorphId === "pixie";
    const hoverY = isPixie ? (0.72 + Math.sin(nowTs * 0.0032) * 0.045) : 0;
    const headTopY = morphMod ? morphMod.morphPoint([0, 1.75, 0], latestMorphId, latestGender)[1] : 1.75;
    const morphedFocusY = morphMod
      ? morphMod.morphPoint([0, focusAnim.curY, 0], latestMorphId, latestGender)[1]
      : focusAnim.curY;
    const centerY = uiState.focusRegion === "full"
      ? (isPixie ? (hoverY + headTopY * 0.50) : Math.max(0.88, headTopY * 0.54))
      : (morphedFocusY + hoverY);
    // Anpassa kameraavståndet för jättar (>2.4 m) så både huvud och fötter ryms i Full-läge och Head inte klipps
    c.dist = headTopY > 2.35 ? (3.35 + (headTopY - 2.25) * 1.15) : 3.35;
    const PROJ_CENTER_Y = 0.465;
    const projWorld = (pt) => {
      const tv = holo.transformPoint([pt[0], centerY - pt[1], pt[2]], c);
      return holo.projectPoint(tv, c, w, h, PROJ_CENTER_Y);
    };

    // Holo-piedestalring under fötterna (y = 0.0)
    const drawRing = (radius, yPos, alpha, dashed) => {
      ctx.save();
      ctx.beginPath();
      const segs = 40;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const p = projWorld([Math.cos(a) * radius, yPos, Math.sin(a) * radius]);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      if (dashed) ctx.setLineDash([4, 4]);
      ctx.strokeStyle = `rgba(${accentRgb}, ${alpha})`;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    };
    drawRing(0.56, 0, 0.34, false);
    drawRing(0.42, 0, 0.20, true);
    drawRing(0.38, 0.16, 0.28, true);
    // Liten telemetri-nod på fotledsringen
    const ankleTagPt = projWorld([Math.cos(0.65) * 0.38, 0.16, Math.sin(0.65) * 0.38]);
    if (ankleTagPt) {
      ctx.save();
      ctx.fillStyle = `rgba(${warmRgb}, 0.72)`;
      ctx.fillRect(ankleTagPt.x - 2, ankleTagPt.y - 2, 4, 4);
      ctx.restore();
    }

    // Special-renderare för A.I. (3D Matrix Persona Core) & icke-humanoida Centaur/Naga (graciös fallback)
    if (metaDef && metaDef.specialRenderer) {
      const tSec = nowTs * 0.001;
      const cx2 = w * 0.5, cy2 = h * 0.46;
      const rCore = Math.min(w, h) * 0.17;
      ctx.save();
      if (metaDef.specialRenderer === "ai_core") {
        // J.A.R.V.I.S.-inspirerad 3D Neural Matrix Persona Core:
        // tät gyllene/cyan sfärisk synaps-lattice + fleraxliga gyroskopringar + pulserande röst-/datavåg
        const projCore = (p) => {
          const tv = holo.transformPoint([p[0], p[1], p[2]], c);
          const pr = holo.projectPoint(tv, c, w, h, 0.46);
          return { x: pr.x, y: pr.y, z: tv[2] };
        };
        const breath = 1 + Math.sin(tSec * 2.2) * 0.045;
        const pCenter = projCore([0, 0, 0]);

        // 1. Mjuk inre energi-halo (varm J.A.R.V.I.S.-bärnsten + elektrisk Matrix-cyan)
        const haloR = rCore * 1.15 * breath;
        const halo = ctx.createRadialGradient(pCenter.x, pCenter.y, rCore * 0.06, pCenter.x, pCenter.y, haloR);
        halo.addColorStop(0, "rgba(255, 224, 130, 0.42)");
        halo.addColorStop(0.28, "rgba(255, 178, 72, 0.18)");
        halo.addColorStop(0.62, "rgba(82, 225, 255, 0.07)");
        halo.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(pCenter.x, pCenter.y, haloR, 0, Math.PI * 2);
        ctx.fill();

        // 2. 4 fleraxliga, segmenterade gyroskopringar med gradstreck & kretsande datapunkter
        const ringDefs = [
          { r: 0.72, tiltX: 0.35, tiltZ: 0.20, spd:  0.42, col: "255, 198, 92",  dash: [14, 6, 4, 6], lw: 1.4, ticks: true },
          { r: 0.62, tiltX: -0.85, tiltZ: 0.55, spd: -0.62, col: "110, 238, 196", dash: [22, 8],       lw: 1.1, ticks: false },
          { r: 0.54, tiltX: 1.12, tiltZ: -0.68, spd:  0.78, col: "255, 182, 78",  dash: [6, 5],        lw: 1.0, ticks: false },
          { r: 0.84, tiltX: 0.12, tiltZ: -0.14, spd: -0.24, col: accentRgb,       dash: [3, 9],        lw: 0.9, ticks: true }
        ];
        const rotTilt = (x, y, z, tx, tz) => {
          const cx0 = Math.cos(tx), sx0 = Math.sin(tx);
          const y1 = y * cx0 - z * sx0, z1 = y * sx0 + z * cx0;
          const cz0 = Math.cos(tz), sz0 = Math.sin(tz);
          return [x * cz0 - y1 * sz0, x * sz0 + y1 * cz0, z1];
        };
        for (const rd of ringDefs) {
          const segs = 56;
          ctx.beginPath();
          ctx.setLineDash(rd.dash);
          for (let i = 0; i <= segs; i++) {
            const a = (i / segs) * Math.PI * 2 + tSec * rd.spd;
            const wave = rd.ticks ? (1 + Math.sin(a * 6 + tSec * 3.5) * 0.018) : 1;
            const pt = rotTilt(Math.cos(a) * rd.r * wave, 0, Math.sin(a) * rd.r * wave, rd.tiltX, rd.tiltZ);
            const p2 = projCore(pt);
            if (i === 0) ctx.moveTo(p2.x, p2.y);
            else ctx.lineTo(p2.x, p2.y);
          }
          ctx.strokeStyle = `rgba(${rd.col}, 0.52)`;
          ctx.lineWidth = rd.lw;
          ctx.stroke();
          ctx.setLineDash([]);

          // Kretsande datapaket-nod längs ringen
          const nodeA = tSec * rd.spd * 2.1;
          const np = projCore(rotTilt(Math.cos(nodeA) * rd.r, 0, Math.sin(nodeA) * rd.r, rd.tiltX, rd.tiltZ));
          ctx.beginPath();
          ctx.arc(np.x, np.y, 2.6, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${rd.col}, 0.95)`;
          ctx.fill();
        }

        // 3. 3D Fibonacci-sfär med 42 neurala noder & dynamiska synapskopplingar (J.A.R.V.I.S. neural core!)
        const N = 42;
        const golden = Math.PI * (3 - Math.sqrt(5));
        const nodes = [];
        for (let i = 0; i < N; i++) {
          const y0 = 1 - (i / (N - 1)) * 2;
          const rad = Math.sqrt(Math.max(0, 1 - y0 * y0));
          const theta = golden * i + tSec * 0.55;
          const layerR = (i % 3 === 0 ? 0.42 : 0.31) * breath;
          const pulseN = 1 + Math.sin(tSec * 3.4 + i * 0.9) * 0.06;
          const p3 = [Math.cos(theta) * rad * layerR * pulseN, y0 * layerR * pulseN, Math.sin(theta) * rad * layerR * pulseN];
          const p2 = projCore(p3);
          nodes.push({ p3, p2, outer: i % 3 === 0, idx: i });
        }

        // Synapstrådar mellan närliggande neurala noder
        for (let i = 0; i < N; i++) {
          for (let j = i + 1; j < N; j++) {
            const a = nodes[i].p3, b = nodes[j].p3;
            const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
            if (d < 0.235) {
              const synPulse = 0.5 + 0.5 * Math.sin(tSec * 4.2 + (i + j) * 0.5);
              const alpha = (1 - d / 0.235) * (0.28 + synPulse * 0.34);
              ctx.beginPath();
              ctx.moveTo(nodes[i].p2.x, nodes[i].p2.y);
              ctx.lineTo(nodes[j].p2.x, nodes[j].p2.y);
              ctx.strokeStyle = (nodes[i].outer && nodes[j].outer)
                ? `rgba(110, 238, 196, ${(alpha * 0.85).toFixed(2)})`
                : `rgba(255, 196, 86, ${alpha.toFixed(2)})`;
              ctx.lineWidth = (nodes[i].outer && nodes[j].outer) ? 0.85 : 1.05;
              ctx.stroke();
            }
          }
        }

        // Rita neurala noder djup-sorterade (ljusstarkast närmast kameran)
        nodes.sort((a, b) => a.p2.z - b.p2.z);
        for (const nd of nodes) {
          const depthA = 0.45 + Math.max(0, Math.min(0.55, (nd.p2.z + 0.45) * 0.65));
          const radPx = nd.outer ? 2.1 : 2.7;
          ctx.beginPath();
          ctx.arc(nd.p2.x, nd.p2.y, radPx, 0, Math.PI * 2);
          ctx.fillStyle = nd.outer
            ? `rgba(130, 242, 215, ${depthA.toFixed(2)})`
            : `rgba(255, 214, 118, ${depthA.toFixed(2)})`;
          ctx.fill();
        }

        // Inre lysande kärnpunkt
        ctx.beginPath();
        ctx.arc(pCenter.x, pCenter.y, 7.5 * breath, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 238, 178, 0.88)";
        ctx.fill();

        ctx.font = "700 11px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(255, 214, 118, 0.94)";
        ctx.fillText("A.I. NEURAL MATRIX PERSONA", cx2, cy2 + rCore * 1.52);
        ctx.font = "10px 'JetBrains Mono', monospace";
        ctx.fillStyle = "rgba(110, 238, 196, 0.78)";
        ctx.fillText("Non-Physical Entity · Synaptic Core & Drone Nodes Active", cx2, cy2 + rCore * 1.52 + 16);
      } else {
        // Graciös non-humanoid fallback (Centaur / Naga)
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
          const px = cx2 + Math.cos(a) * rCore;
          const py = cy2 + Math.sin(a) * rCore;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = `rgba(${accentRgb}, 0.08)`;
        ctx.fill();
        ctx.strokeStyle = `rgba(${accentRgb}, 0.65)`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.font = "700 11px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = `rgba(${accentRgb}, 0.95)`;
        ctx.fillText(`NON-HUMANOID CHASSIS · ${latestMorphId.toUpperCase()}`, cx2, cy2 + 4);
        ctx.font = "10px 'JetBrains Mono', monospace";
        ctx.fillStyle = `rgba(${accentRgb}, 0.68)`;
        ctx.fillText("All Augmentations, Gear & Essence Rules Active", cx2, cy2 + 22);
      }
      ctx.restore();
      rafId = requestAnimationFrame((nextTs) => renderHolostageFrame(canvas, nextTs));
      return;
    }

    // Shapeshifter: subtil pulserande astral dubbelnatus-ring på holostage-golvet
    if (latestIsShapeshifter) {
      const aPulse = 0.5 + 0.5 * Math.sin(nowTs * 0.004);
      ctx.save();
      ctx.beginPath();
      const segs = 48;
      for (let i = 0; i <= segs; i++) {
        const ang = (i / segs) * Math.PI * 2;
        const p = projWorld([Math.cos(ang) * 0.52, 0.02, -0.06 + Math.sin(ang) * 0.52]);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = `rgba(196, 148, 255, ${(0.28 + aPulse * 0.34).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    const scaleMarks = [
      { yM: 0.0,  label: "0.0m",     major: false },
      { yM: 1.20, label: "1.2m DWF", major: false },
      { yM: 1.70, label: "1.7m HUM", major: true },
      { yM: 1.90, label: "1.9m ORK", major: false },
      { yM: 2.50, label: "2.5m TRL", major: false }
    ];
    if (metaDef && typeof metaDef.heightMeters === "number" && !scaleMarks.some(m => Math.abs(m.yM - metaDef.heightMeters) < 0.08)) {
      scaleMarks.push({ yM: metaDef.heightMeters, label: `${metaDef.heightMeters.toFixed(2)}m ${latestMorphId.slice(0, 3).toUpperCase()}`, major: true });
    }
    ctx.save();
    ctx.font = "9px monospace";
    const rulerX = 10;
    const pFloor = projWorld([0, 0, 0]);
    const pOneM  = projWorld([0, 1.0, 0]);
    const pxPerMeter = Math.max(10, pFloor.y - pOneM.y);
    for (const sm of scaleMarks) {
      const lineY = pFloor.y - sm.yM * pxPerMeter;
      if (lineY < 14 || lineY > h - 14) continue;
      ctx.beginPath();
      ctx.moveTo(rulerX, lineY);
      ctx.lineTo(sm.major ? w - 12 : rulerX + 24, lineY);
      ctx.strokeStyle = sm.major ? `rgba(${accentRgb}, 0.22)` : `rgba(${accentRgb}, 0.14)`;
      ctx.setLineDash(sm.major ? [4, 5] : []);
      ctx.lineWidth = sm.major ? 1.0 : 0.85;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = sm.major ? `rgba(${accentRgb}, 0.58)` : `rgba(${accentRgb}, 0.36)`;
      ctx.fillText(sm.label, rulerX + 2, lineY - 3);
    }
    ctx.restore();

    // Rendera verifierad MakeHuman CC0-mesh (alla kärnmetatyper & metavarianter · Male/Female)
    const mesh = morphMod
      ? morphMod.getMorphedMesh(meshMod, latestMorphId, { smooth: uiState.smoothMesh, gender: latestGender })
      : meshMod.getMesh({ smooth: uiState.smoothMesh, gender: latestGender });
    const verts = mesh.vertices;
    const faces = mesh.faces || mesh.triangles;
    const vNorms = mesh.vertexNormals;
    const anatomy = window.SR5HoloRigAnatomy;
    const faceRegions = anatomy ? anatomy.getFaceRegions(mesh) : null;
    const vis = latestVisuals || {
      skeleton: { showAuto: false, boneLacingType: "none", neuralSpine: false, bioOrgans: false },
      cyberlimbs: { left_arm: "none", right_arm: "none", left_leg: "none", right_leg: "none", torso: "none", head: "none" },
      dermalArmor: false,
      armorShell: { active: false, style: "none", helmet: false, offsetMeters: 0.015, regions: new Set() }
    };
    const showXray = uiState.xrayMode === "on"
      || (uiState.xrayMode === "auto" && (vis.skeleton.showAuto || uiState.selectedSlot === "skeletal" || uiState.selectedSlot === "bioware" || uiState.selectedSlot === "neural"));

    // Pixie svävar / flyger i ögonhöjd med mjuk hovringspuls + fladdrande vingar!
    const projEntity = hoverY
      ? (pt) => projWorld([pt[0], pt[1] + hoverY, pt[2]])
      : projWorld;

    if (isPixie) {
      // Mjuk vertikal hovringslinje & markskugga under den flygande Pixien
      const pGround = projWorld([0, 0.01, -0.02]);
      const pFeet = projEntity([0, 0.0, -0.02]);
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([2, 4]);
      ctx.moveTo(pGround.x, pGround.y);
      ctx.lineTo(pFeet.x, pFeet.y);
      ctx.strokeStyle = "rgba(165, 225, 255, 0.38)";
      ctx.lineWidth = 1.0;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      drawRing(0.18, 0.005, 0.35, true);
    }

    // Rita bakre 3D-utrustning (t.ex. ryggsäck & gevär på ryggen) FÖRE kroppsmeshen för äkta 3D-djup
    if (uiState.mode === "gear" && anatomy && typeof anatomy.renderGearOverlay === "function") {
      anatomy.renderGearOverlay(ctx, projEntity, vis, Date.now(), latestMorphId, latestGender, uiState.selectedAnchor, "back");
    }

    // Rita anatomiskt inpassat 3D-skelett & bio-organ inuti hologrammet före ytterhöljet
    if (showXray && anatomy) {
      anatomy.renderSkeletonAndOrgans(ctx, projEntity, vis, Date.now(), latestMorphId, latestGender, uiState.selectedAnchor);
    }

    const wingStartVert = (isPixie && Number.isFinite(mesh.meta?.wingStartFace) && faces[mesh.meta.wingStartFace])
      ? faces[mesh.meta.wingStartFace][0]
      : Infinity;
    // Mjukt vingslag strikt BAKOM ryggen (0..+0.24 rad bakåt, svänger aldrig fram genom bröstet!)
    const wingFlapAng = isPixie ? (0.08 + (0.5 + 0.5 * Math.sin(nowTs * 0.020)) * 0.22) : 0;

    const transVerts = new Array(verts.length);
    const projVerts = new Array(verts.length);
    for (let i = 0; i < verts.length; i++) {
      const v = verts[i];
      let vx = v[0], vy = v[1] + hoverY, vz = v[2];
      // Fladdrande 3D-fevingar kring skulderbladsroten bakom ryggen (svänger bakåt i -Z)
      if (i >= wingStartVert) {
        const s = vx >= 0 ? 1 : -1;
        const pivX = s * 0.014;
        const pivZ = -0.058;
        const lx = Math.abs(vx) - 0.014;
        const lz = vz - pivZ;
        const ca = Math.cos(wingFlapAng), sa = Math.sin(wingFlapAng);
        vx = pivX + s * (lx * ca + lz * sa);
        vz = pivZ + (-lx * sa + lz * ca);
      }
      const tv = holo.transformPoint([vx, centerY - vy, vz], c);
      transVerts[i] = tv;
      projVerts[i] = holo.projectPoint(tv, c, w, h, PROJ_CENTER_Y);
    }

    const cosY = Math.cos(c.yaw), sinY = Math.sin(c.yaw);
    const cosP = Math.cos(c.pitch), sinP = Math.sin(c.pitch);
    const wingStart = typeof mesh.meta?.wingStartFace === "number" ? mesh.meta.wingStartFace : Infinity;

    const drawList = [];
    for (let i = 0; i < faces.length; i++) {
      const f = faces[i];
      const p0 = projVerts[f[0]], p1 = projVerts[f[1]], p2 = projVerts[f[2]];
      const p3 = f.length > 3 ? projVerts[f[3]] : null;
      if (!p0 || !p1 || !p2) continue;
      // Pixie-vingar är tunna genomskinliga blad och ritas dubbelsidigt; kropp/lemmar backface-cullas
      const isWingFace = i >= wingStart;
      const cross2d = (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x);
      if (!isWingFace && cross2d >= 0) continue;

      // Mjuk interpolerad vertexnormal i världsrymd -> rotera in i kamerarymd (+Y nedåt)
      let wnx = 0, wny = 0, wnz = 0;
      for (let k = 0; k < f.length; k++) {
        const vn = vNorms[f[k]];
        if (vn) { wnx += vn[0]; wny += vn[1]; wnz += vn[2]; }
      }
      const wnLen = Math.hypot(wnx, wny, wnz) || 1;
      wnx /= wnLen; wny = -wny / wnLen; wnz /= wnLen; // spegla Y-komponent till canvas +Y nedåt

      const rx = wnx * cosY - wnz * sinY;
      const rz0 = wnx * sinY + wnz * cosY;
      const ny = wny * cosP - rz0 * sinP;
      const nz = wny * sinP + rz0 * cosP;
      const nx = rx;

      // 3-punkts holografisk belysning: djup obsidian-kärna + varm sub-surface nyckel + skarp Fresnel-kant
      const keyDot = Math.max(0, nx * -0.44 + ny * -0.48 + nz * 0.76);
      const fillDot = Math.max(0, nx * 0.60 + ny * 0.22 + nz * 0.32);
      const fresnel = Math.pow(Math.max(0, 1 - Math.max(0, nz)), 2.55);
      const spec = Math.pow(Math.max(0, nx * -0.25 + ny * -0.35 + nz * 0.90), 14);

      let depthSum = transVerts[f[0]][2] + transVerts[f[1]][2] + transVerts[f[2]][2];
      if (p3) depthSum += transVerts[f[3]][2];
      const depth = depthSum / (p3 ? 4 : 3);
      const region = faceRegions ? faceRegions[i] : "torso";
      drawList.push({ p0, p1, p2, p3, depth, keyDot, fillDot, fresnel, spec, region, faceIdx: i });
    }

    // Painter's sort: rita längst bort först (lägre z i transformPoint är längre bort)
    drawList.sort((a, b) => a.depth - b.depth);

    const xrayAlphaMul = showXray ? 0.52 : 1.0;
    const hornStart = typeof mesh.meta?.hornStartFace === "number" ? mesh.meta.hornStartFace : Infinity;
    const dermalStart = typeof mesh.meta?.dermalStartFace === "number" ? mesh.meta.dermalStartFace : Infinity;
    const tuskStart = typeof mesh.meta?.tuskStartFace === "number" ? mesh.meta.tuskStartFace : Infinity;
    const cyclopsEyeStart = typeof mesh.meta?.cyclopsEyeStartFace === "number" ? mesh.meta.cyclopsEyeStartFace : Infinity;

    // Kartlägg vald slot -> motsvarande kroppsdel för aktiv markering på 3D-figuren
    const selSlotId = uiState.selectedSlot;
    const highlightRegions = new Set();
    if (selSlotId === "headware" || selSlotId === "eyeware" || selSlotId === "earware" || selSlotId === "optics" || selSlotId === "matrix") highlightRegions.add("head");
    else if (selSlotId === "right_arm") highlightRegions.add("right_arm");
    else if (selSlotId === "left_arm") highlightRegions.add("left_arm");
    else if (selSlotId === "cyberhands" || selSlotId === "weapons" || selSlotId === "primary" || selSlotId === "sidearm" || selSlotId === "melee") { highlightRegions.add("left_arm"); highlightRegions.add("right_arm"); }
    else if (selSlotId === "cyberlegs" || selSlotId === "cyberfeet") { highlightRegions.add("left_leg"); highlightRegions.add("right_leg"); }
    else if (selSlotId === "torso" || selSlotId === "skeletal" || selSlotId === "bioware" || selSlotId === "geneware" || selSlotId === "nanoware" || selSlotId === "neural" || selSlotId === "armor" || selSlotId === "belt" || selSlotId === "magic" || selSlotId === "pack") highlightRegions.add("torso");

    // Ren djup obsidian-indigo + elektrisk cyan Fresnel (samt subtil metavariant-ton för Oni/Xapiri/Nocturna)
    const isGearMode = uiState.mode === "gear";
    const metaTint = mesh.meta?.tint || null;
    const coolShadow = metaTint === "nocturna" ? [14, 12, 38] : (isGearMode ? [12, 18, 36] : [10, 20, 42]);
    const midKey     = metaTint === "oni"
      ? [72, 92, 168]
      : (metaTint === "xapiri" ? [28, 168, 172] : (isGearMode ? [28, 120, 162] : [32, 168, 208]));
    const rimTint    = metaTint === "oni"
      ? [235, 148, 175]
      : (metaTint === "xapiri" ? [130, 245, 208] : (metaTint === "nocturna" ? [180, 165, 255] : (isGearMode ? [185, 224, 255] : [155, 240, 255])));
    const hasMuscleAug = Boolean(vis.markers?.muscles);
    const muscleSelected = uiState.selectedAnchor === "muscles";
    const dermalSelected = uiState.selectedAnchor === "dermal";
    const dermalStyle = vis.dermalStyle || (vis.dermalArmor ? "plating" : "none");

    for (let i = 0; i < drawList.length; i++) {
      const f = drawList[i];
      const isCyclopsEye = f.faceIdx >= cyclopsEyeStart;
      const isWing = !isCyclopsEye && f.faceIdx >= wingStart;
      const isTusk = !isCyclopsEye && !isWing && f.faceIdx >= tuskStart;
      const isDermal = !isCyclopsEye && !isWing && !isTusk && f.faceIdx >= dermalStart;
      const isHorn = !isCyclopsEye && !isWing && !isTusk && !isDermal && f.faceIdx >= hornStart;
      const cyberMode = (isCyclopsEye || isWing || isHorn || isTusk || isDermal) ? "none" : (vis.cyberlimbs[f.region] || "none");
      const isObviousCyber = cyberMode === "obvious";
      const isSyntheticCyber = cyberMode === "synthetic";
      const isSelectedLimb = uiState.selectedAnchor === `limb:${f.region}`;

      let r, g, b, alpha, edgeCol = null;
      if (isCyclopsEye) {
        // Cyclops centralt 3D-öga: lysande cyan-elfenben iris/sklera
        const eLit = 0.55 + f.keyDot * 0.45 + f.spec * 0.45;
        r = Math.min(255, Math.round(185 * eLit + f.spec * 95));
        g = Math.min(255, Math.round(238 * eLit + f.spec * 75));
        b = Math.min(255, Math.round(255 * eLit + f.spec * 55));
        alpha = 0.94;
        edgeCol = "rgba(130, 238, 255, 0.55)";
      } else if (isWing) {
        // Pixie: skira, iriserande cyan-violetta fevingar med subtila vingribbor (bländar inte genom bröstkorgen)
        r = 152; g = 218; b = 255;
        alpha = 0.16 + f.fresnel * 0.18;
        edgeCol = "rgba(182, 228, 255, 0.24)";
      } else if (isTusk) {
        const tLit = 0.58 + f.keyDot * 0.42 + f.fresnel * 0.22;
        r = Math.min(255, Math.round(248 * tLit));
        g = Math.min(255, Math.round(244 * tLit));
        b = Math.min(255, Math.round(230 * tLit));
        alpha = 0.94;
        edgeCol = "rgba(255, 255, 255, 0.50)";
      } else if (isDermal) {
        // Förkalkade hudförbeningar i hudnära mineraliserad ton (växer ur huden)
        const dLit = 0.42 + f.keyDot * 0.45 + f.fresnel * 0.35;
        r = Math.min(255, Math.round((midKey[0] * 0.72 + rimTint[0] * 0.28) * dLit + f.spec * 55));
        g = Math.min(255, Math.round((midKey[1] * 0.72 + rimTint[1] * 0.28) * dLit + f.spec * 55));
        b = Math.min(255, Math.round((midKey[2] * 0.72 + rimTint[2] * 0.28) * dLit + f.spec * 55));
        alpha = Math.min(0.88, 0.62 + f.fresnel * 0.24);
        edgeCol = `rgba(${accentRgb}, ${(0.18 + f.fresnel * 0.26).toFixed(2)})`;
      } else if (isHorn) {
        const hLit = 0.34 + f.keyDot * 0.56 + f.fresnel * 0.42;
        r = Math.min(255, Math.round(244 * hLit + f.spec * 90));
        g = Math.min(255, Math.round(182 * hLit + f.spec * 80));
        b = Math.min(255, Math.round(108 * hLit + f.spec * 55));
        alpha = 0.90;
        edgeCol = `rgba(255, 216, 138, ${(0.24 + f.fresnel * 0.45).toFixed(2)})`;
      } else if (isObviousCyber) {
        // Obvious Cyberlimb: mörk borstad titan-stål med stark varm bärnstens-kantglöd
        const metalLit = 0.22 + f.keyDot * 0.68 + f.fillDot * 0.14 + f.fresnel * 0.58;
        r = Math.min(255, Math.round(158 * metalLit + f.spec * 145 + f.fresnel * 75 + (isSelectedLimb ? 55 : 0)));
        g = Math.min(255, Math.round(186 * metalLit + f.spec * 135 + f.fresnel * 50 + (isSelectedLimb ? 30 : 0)));
        b = Math.min(255, Math.round(218 * metalLit + f.spec * 125 + f.fresnel * 22));
        alpha = Math.min(0.94, 0.58 + f.keyDot * 0.22 + f.fresnel * 0.22);
        if (isSelectedLimb) edgeCol = `rgba(255, 206, 108, ${(0.45 + f.fresnel * 0.45).toFixed(2)})`;
      } else if (isSyntheticCyber) {
        // Synthetic Cyberlimb: mjuk synthskin med subtil iriserande cyan-silver kant och fasettsöm
        const synLit = 0.24 + f.keyDot * 0.54 + f.fresnel * 0.52;
        r = Math.min(255, Math.round(92 * synLit + f.spec * 120 + f.fresnel * 68 + (isSelectedLimb ? 75 : 0)));
        g = Math.min(255, Math.round(186 * synLit + f.spec * 125 + f.fresnel * 72 + (isSelectedLimb ? 35 : 0)));
        b = Math.min(255, Math.round(218 * synLit + f.spec * 135 + f.fresnel * 82));
        alpha = Math.min(0.88, (showXray ? 0.34 : 0.52) + f.keyDot * 0.16 + f.fresnel * 0.32);
        edgeCol = isSelectedLimb
          ? `rgba(255, 206, 108, ${(0.42 + f.fresnel * 0.45).toFixed(2)})`
          : `rgba(148, 232, 255, ${(0.20 + f.fresnel * 0.32).toFixed(2)})`;
      } else {
        // Ren obsidian-indigo blandning med skarp Fresnel-kantglöd (samt subtil varm muskel-subsurface vid muskelimplantat)
        const k = Math.min(1, Math.pow(f.keyDot, 1.25) * 0.72 + f.fillDot * 0.16);
        const rim = Math.min(1, f.fresnel * 1.05);
        r = coolShadow[0] * (1 - k) + midKey[0] * k + rimTint[0] * rim * 0.62 + f.spec * 125;
        g = coolShadow[1] * (1 - k) + midKey[1] * k + rimTint[1] * rim * 0.62 + f.spec * 115;
        b = coolShadow[2] * (1 - k) + midKey[2] * k + rimTint[2] * rim * 0.68 + f.spec * 130;

        // Muskel-implantat (Muscle Toner/Augmentation/Replacement) glöder varmt direkt i ytans muskelsiluett — inga flytande kristaller
        if ((hasMuscleAug || muscleSelected) && f.region !== "head" && !isGearMode) {
          const mBoost = muscleSelected ? (0.48 * f.keyDot + 0.42 * rim) : (0.20 * f.keyDot + 0.18 * rim);
          r += warmArr[0] * mBoost;
          g += warmArr[1] * mBoost * 0.48;
          b += warmArr[2] * mBoost * 0.28;
        }

        // Hudpansar: Dermal Plating (metalliska fasettplattor) eller Orthoskin (förstärkt bioware-hudväv i bärnsten/brons)
        let dermalAlphaBoost = 0;
        if (dermalStyle === "plating" && f.region !== "head" && !isGearMode) {
          const pLit = 0.25 + f.keyDot * 0.55 + rim * 0.45;
          const mix = dermalSelected ? 0.68 : 0.48;
          r = r * (1 - mix) + (178 * pLit + f.spec * 165) * mix;
          g = g * (1 - mix) + (206 * pLit + f.spec * 160) * mix;
          b = b * (1 - mix) + (232 * pLit + f.spec * 155) * mix;
          dermalAlphaBoost = dermalSelected ? 0.22 : 0.14;
          edgeCol = dermalSelected
            ? `rgba(255, 206, 108, ${(0.45 + rim * 0.45).toFixed(2)})`
            : `rgba(205, 232, 255, ${(0.28 + rim * 0.42).toFixed(2)})`;
        } else if ((dermalStyle === "orthoskin" || (dermalSelected && dermalStyle !== "none")) && f.region !== "head" && !isGearMode) {
          // SR5 Orthoskin: seg, fiberförstärkt bioware-hudväv i varm bärnstens-/koppar-ton med tydliga bio-vävsfasetter
          const oLit = 0.28 + f.keyDot * 0.58 + rim * 0.52;
          const mix = dermalSelected ? 0.66 : 0.46;
          r = r * (1 - mix) + (232 * oLit + f.spec * 135) * mix;
          g = g * (1 - mix) + (162 * oLit + f.spec * 105) * mix;
          b = b * (1 - mix) + (96  * oLit + f.spec * 65)  * mix;
          dermalAlphaBoost = dermalSelected ? 0.22 : 0.15;
          edgeCol = dermalSelected
            ? `rgba(255, 224, 128, ${(0.48 + rim * 0.44).toFixed(2)})`
            : `rgba(248, 186, 104, ${(0.26 + rim * 0.40).toFixed(2)})`;
        } else if (dermalStyle === "cosmetic" && !isGearMode) {
          // Kosmetisk hud / LED-tatueringar / Chameleon Skin / Biosculpting: iriserande violett-cyan konturskimmer
          const cBoost = 0.34 * rim + 0.14 * f.keyDot;
          r += 185 * cBoost;
          g += 130 * cBoost;
          b += 255 * cBoost;
          dermalAlphaBoost = 0.08;
          edgeCol = `rgba(188, 146, 255, ${(0.18 + rim * 0.34).toFixed(2)})`;
        }

        r = Math.min(255, Math.round(r));
        g = Math.min(255, Math.round(g));
        b = Math.min(255, Math.round(b));
        const baseAlpha = (showXray
          ? (0.16 + f.keyDot * 0.14 + f.fresnel * 0.48)
          : (0.28 + f.keyDot * 0.24 + f.fresnel * 0.46)) + dermalAlphaBoost;
        // På Pixie (med vingar bakom ryggen) håller vi kroppen tät i icke-X-Ray-läge så vingarna inte lyser igenom bröst/armar
        alpha = Math.min(0.94, (isPixie && !showXray) ? Math.max(0.88, baseAlpha) : baseAlpha);
      }
      const fillStr = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;

      ctx.beginPath();
      ctx.moveTo(f.p0.x, f.p0.y);
      ctx.lineTo(f.p1.x, f.p1.y);
      ctx.lineTo(f.p2.x, f.p2.y);
      if (f.p3) ctx.lineTo(f.p3.x, f.p3.y);
      ctx.closePath();
      ctx.fillStyle = fillStr;
      ctx.fill();

      if (edgeCol) {
        ctx.strokeStyle = edgeCol;
        ctx.lineWidth = 0.65;
        ctx.stroke();
      } else if (uiState.wireframe) {
        ctx.strokeStyle = isObviousCyber
          ? `rgba(255, 196, 80, ${(0.22 + f.fresnel * 0.45).toFixed(2)})`
          : `rgba(${accentRgb}, ${(0.12 + f.fresnel * 0.36).toFixed(2)})`;
        ctx.lineWidth = 0.45;
        ctx.stroke();
      } else if (isObviousCyber) {
        ctx.strokeStyle = `rgba(255, 196, 80, ${(0.14 + f.fresnel * 0.35).toFixed(2)})`;
        ctx.lineWidth = 0.55;
        ctx.stroke();
      } else if (f.fresnel > 0.25) {
        ctx.strokeStyle = fillStr;
        ctx.lineWidth = 0.55;
        ctx.stroke();
      }
    }

    // 3-punktsbelyst taktiskt 3D-rustningsskal i Gear-läge (riktigt gunmetal/kevlar/läder-material + skulpterad regional tjocklek — ej gult spindelnät!)
    if (vis.armorShell && vis.armorShell.active && vis.armorShell.regions && vis.armorShell.regions.size > 0) {
      const baseMesh = morphMod
        ? morphMod.getMorphedMesh(meshMod, latestMorphId, { smooth: false, gender: latestGender })
        : meshMod.getMesh({ smooth: false, gender: latestGender });
      const bVerts = baseMesh.vertices;
      const bFaces = baseMesh.faces;
      const bNorms = baseMesh.vertexNormals;
      const bRegs = anatomy ? anatomy.getFaceRegions(baseMesh) : null;
      const aStyle = vis.armorShell.style || "jacket";
      const bodyScale = Math.max(0.32, headTopY / 1.75);
      const baseOff = (vis.armorShell.offsetMeters || 0.015) * bodyScale;
      const offKey = `${aStyle}:${baseOff.toFixed(4)}`;

      if (!baseMesh._armorVertCache) baseMesh._armorVertCache = {};
      let offVerts = baseMesh._armorVertCache[offKey];
      if (!offVerts) {
        offVerts = new Array(bVerts.length);
        for (let i = 0; i < bVerts.length; i++) {
          const v = bVerts[i], vn = bNorms[i] || [0, 0, 0];
          const nx = Math.abs(v[0]) / bodyScale;
          const ny = v[1] / bodyScale;
          // Skulpterad regional pansartjocklek skalad proportionellt mot metatypens faktiska storlek (Pixie -> Giant)
          let locOff = baseOff;
          if (aStyle === "full_body") {
            const isShoulder = ny > 1.30 && ny < 1.44 && nx > 0.14 && nx < 0.27;
            const isChest = ny > 1.15 && ny < 1.38 && nx < 0.16;
            const isGreave = ny > 0.18 && ny < 0.50;
            const isHelm = ny > 1.50;
            locOff = (isShoulder ? 0.036 : (isChest ? 0.028 : (isGreave ? 0.024 : (isHelm ? 0.026 : 0.016)))) * bodyScale;
          } else if (aStyle === "jacket" || aStyle === "coat") {
            const isShoulder = ny > 1.32 && ny < 1.44 && nx > 0.14 && nx < 0.26;
            locOff = (isShoulder ? 0.026 : 0.017) * bodyScale;
          } else if (aStyle === "vest") {
            locOff = ((ny > 1.05 && ny < 1.38) ? 0.024 : 0.014) * bodyScale;
          } else if (aStyle === "chameleon" || aStyle === "suit") {
            locOff = 0.009 * bodyScale;
          }
          offVerts[i] = [v[0] + vn[0] * locOff, v[1] + vn[1] * locOff, v[2] + vn[2] * locOff];
        }
        baseMesh._armorVertCache[offKey] = offVerts;
      }

      const aTrans = new Array(offVerts.length);
      const aProj = new Array(offVerts.length);
      for (let i = 0; i < offVerts.length; i++) {
        const tv = holo.transformPoint([offVerts[i][0], centerY - (offVerts[i][1] + hoverY), offVerts[i][2]], c);
        aTrans[i] = tv;
        aProj[i] = holo.projectPoint(tv, c, w, h, PROJ_CENTER_Y);
      }

      const armorSel = uiState.selectedAnchor === "armor";
      const wristCutX = morphMod ? Math.abs(morphMod.morphPoint([0.395, 1.12, 0.0], latestMorphId, latestGender)[0]) : 0.395;
      const wristCutY = morphMod ? morphMod.morphPoint([0, 1.075, 0.0], latestMorphId, latestGender)[1] : 1.075;
      const keepHands = aStyle === "full_body" || aStyle === "chameleon";
      const vestWaistY = morphMod ? morphMod.morphPoint([0, 0.98, -0.072], latestMorphId, latestGender)[1] : 0.98;
      const isVest = aStyle === "vest";
      // Exkludera horn, betar, hudförbeningar & Pixie-vingar så rustningsskalet aldrig lindas runt dem!
      const attachStartFace = Math.min(
        typeof baseMesh.meta?.hornStartFace === "number" ? baseMesh.meta.hornStartFace : Infinity,
        typeof baseMesh.meta?.dermalStartFace === "number" ? baseMesh.meta.dermalStartFace : Infinity,
        typeof baseMesh.meta?.tuskStartFace === "number" ? baseMesh.meta.tuskStartFace : Infinity,
        typeof baseMesh.meta?.wingStartFace === "number" ? baseMesh.meta.wingStartFace : Infinity,
        typeof baseMesh.meta?.cyclopsEyeStartFace === "number" ? baseMesh.meta.cyclopsEyeStartFace : Infinity
      );

      // Distinkta Shadowrun-materialpaletter per rustningsklass
      const matPal = (aStyle === "full_body" || (aStyle === "none" && vis.armorShell.helmet))
        ? { sh: [24, 30, 42], lit: [108, 126, 152], rim: [248, 198, 108], alpha: 0.84, seam: "rgba(248, 196, 98, 0.28)" }
        : (aStyle === "chameleon"
          ? { sh: [12, 28, 34], lit: [48, 172, 168], rim: [120, 255, 224], alpha: 0.52, seam: "rgba(110, 248, 224, 0.30)" }
          : (aStyle === "suit"
            ? { sh: [22, 28, 40], lit: [78, 96, 122], rim: [188, 228, 252], alpha: 0.76, seam: "rgba(165, 224, 248, 0.20)" }
            : (aStyle === "coat"
              ? { sh: [28, 24, 28], lit: [92, 76, 68], rim: [238, 178, 108], alpha: 0.80, seam: "rgba(238, 178, 108, 0.24)" }
              : (aStyle === "vest"
                ? { sh: [24, 30, 36], lit: [84, 96, 108], rim: [248, 192, 92], alpha: 0.84, seam: "rgba(248, 192, 92, 0.28)" }
                : { sh: [30, 26, 32], lit: [104, 86, 74], rim: [248, 188, 96], alpha: 0.80, seam: "rgba(248, 188, 96, 0.26)" }))));

      const armorList = [];
      for (let i = 0; i < bFaces.length; i++) {
        if (i >= attachStartFace) continue;
        if (bRegs && !vis.armorShell.regions.has(bRegs[i])) continue;
        const bf = bFaces[i];
        if (!keepHands && (bRegs[i] === "left_arm" || bRegs[i] === "right_arm")) {
          const avgX = Math.abs((bVerts[bf[0]][0] + bVerts[bf[1]][0] + bVerts[bf[2]][0]) / 3);
          const avgY = (bVerts[bf[0]][1] + bVerts[bf[1]][1] + bVerts[bf[2]][1]) / 3;
          if (avgX > wristCutX || avgY < wristCutY) continue;
        }
        if (isVest) {
          const avgY = (bVerts[bf[0]][1] + bVerts[bf[1]][1] + bVerts[bf[2]][1]) / 3;
          if (avgY < vestWaistY) continue;
        }
        const p0 = aProj[bf[0]], p1 = aProj[bf[1]], p2 = aProj[bf[2]], p3 = bf.length > 3 ? aProj[bf[3]] : null;
        if (!p0 || !p1 || !p2) continue;
        if ((p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x) >= 0) continue;

        let wnx = 0, wny = 0, wnz = 0;
        for (let k = 0; k < bf.length; k++) {
          const vn = bNorms[bf[k]];
          if (vn) { wnx += vn[0]; wny += vn[1]; wnz += vn[2]; }
        }
        const wnLen = Math.hypot(wnx, wny, wnz) || 1;
        wnx /= wnLen; wny = -wny / wnLen; wnz /= wnLen;
        const rx = wnx * cosY - wnz * sinY;
        const rz0 = wnx * sinY + wnz * cosY;
        const ny = wny * cosP - rz0 * sinP;
        const nz = wny * sinP + rz0 * cosP;
        const nx = rx;
        const kDot = Math.max(0, nx * -0.44 + ny * -0.48 + nz * 0.76);
        const fres = Math.pow(Math.max(0, 1 - Math.max(0, nz)), 2.2);
        const sp = Math.pow(Math.max(0, nx * -0.25 + ny * -0.35 + nz * 0.90), 12);
        const depth = p3
          ? (aTrans[bf[0]][2] + aTrans[bf[1]][2] + aTrans[bf[2]][2] + aTrans[bf[3]][2]) * 0.25
          : (aTrans[bf[0]][2] + aTrans[bf[1]][2] + aTrans[bf[2]][2]) / 3;
        armorList.push({ p0, p1, p2, p3, depth, kDot, fres, sp });
      }

      armorList.sort((a, b) => a.depth - b.depth);
      for (let i = 0; i < armorList.length; i++) {
        const af = armorList[i];
        const k = Math.min(1, af.kDot * 0.85 + 0.12);
        const r = Math.min(255, Math.round(matPal.sh[0] * (1 - k) + matPal.lit[0] * k + matPal.rim[0] * af.fres * (armorSel ? 0.65 : 0.36) + af.sp * 95));
        const g = Math.min(255, Math.round(matPal.sh[1] * (1 - k) + matPal.lit[1] * k + matPal.rim[1] * af.fres * (armorSel ? 0.65 : 0.36) + af.sp * 90));
        const b = Math.min(255, Math.round(matPal.sh[2] * (1 - k) + matPal.lit[2] * k + matPal.rim[2] * af.fres * (armorSel ? 0.55 : 0.36) + af.sp * 95));
        const al = Math.min(0.92, matPal.alpha * (showXray ? 0.65 : 1.0));
        ctx.beginPath();
        ctx.moveTo(af.p0.x, af.p0.y);
        ctx.lineTo(af.p1.x, af.p1.y);
        ctx.lineTo(af.p2.x, af.p2.y);
        if (af.p3) ctx.lineTo(af.p3.x, af.p3.y);
        ctx.closePath();
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${al.toFixed(2)})`;
        ctx.fill();
        if (armorSel || uiState.wireframe || af.fres > 0.38) {
          ctx.strokeStyle = armorSel ? `rgba(255, 210, 108, ${(0.38 + af.fres * 0.45).toFixed(2)})` : matPal.seam;
          ctx.lineWidth = armorSel ? 0.85 : 0.5;
          ctx.stroke();
        }
      }
    }

    // Främre 3D-utrustning (framför kroppen i kamerarymd)
    if (uiState.mode === "gear" && anatomy && typeof anatomy.renderGearOverlay === "function") {
      anatomy.renderGearOverlay(ctx, projEntity, vis, Date.now(), latestMorphId, latestGender, uiState.selectedAnchor, "front");
    }

    // Subtil hologram-scanline-puls
    const scanY = ((Date.now() * 0.045) % h);
    const scanGrad = ctx.createLinearGradient(0, scanY - 18, 0, scanY + 18);
    scanGrad.addColorStop(0, "rgba(0,0,0,0)");
    scanGrad.addColorStop(0.5, `rgba(${accentRgb}, 0.09)`);
    scanGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = scanGrad;
    ctx.fillRect(0, scanY - 18, w, 36);

    rafId = requestAnimationFrame((nextTs) => renderHolostageFrame(canvas, nextTs));
  }

  function mountCanvas() {
    const canvas = document.getElementById("swn-rig-holo-canvas");
    if (!canvas) return;
    if (activeCanvas === canvas && rafId) return;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (ptrCtrl && typeof ptrCtrl.destroy === "function") { ptrCtrl.destroy(); ptrCtrl = null; }
    activeCanvas = canvas;
    lastFrameTs = 0;

    const c = ensureCamera();
    if (window.SR5Holo3D && typeof window.SR5Holo3D.bindPointerControls === "function") {
      ptrCtrl = window.SR5Holo3D.bindPointerControls(canvas, c, {
        onDragChange: (isDown) => {
          if (isDown) {
            uiState.autoRotate = false;
            c.autoSpin = false;
            const btn = document.getElementById("swn-rig-auto-btn");
            if (btn) {
              btn.classList.remove("is-active");
              btn.setAttribute("aria-pressed", "false");
            }
          }
        }
      });
    }
    // Avbryt automatisk zoom-animation om användaren skrollar manuellt
    canvas.addEventListener("wheel", () => { focusAnim.targetZoom = null; }, { passive: true });

    rafId = requestAnimationFrame((ts) => renderHolostageFrame(canvas, ts));
  }

  const GEAR_ARCH_ICONS = {
    visor:      `<path d="M2.5 9.5c2.5-3 16.5-3 19 0l-1.2 5.5c-3 2-5.5 1-8.3-1-2.8 2-5.3 3-8.3 1z"/><path d="M6.5 11.5h11"/>`,
    glasses:    `<rect x="2.5" y="9" width="7.5" height="5.5" rx="1.5"/><rect x="14" y="9" width="7.5" height="5.5" rx="1.5"/><path d="M10 11.5h4"/>`,
    contacts:   `<path d="M3 12c2.5-4 15.5-4 18 0-2.5 4-15.5 4-18 0z"/><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="1"/>`,
    binoculars: `<circle cx="7" cy="15" r="4"/><circle cx="17" cy="15" r="4"/><path d="M5 11.5L7 6h3v5M19 11.5L17 6h-3v5M10 9h4"/>`,
    earbuds:    `<circle cx="9" cy="10" r="3"/><path d="M9 13v6"/><circle cx="16" cy="11" r="2.5"/><path d="M16 13.5v5.5"/>`,
    headphones: `<path d="M4 13a8 8 0 0 1 16 0"/><rect x="3" y="13" width="4" height="6" rx="1.5"/><rect x="17" y="13" width="4" height="6" rx="1.5"/>`,
    helmet:     `<path d="M4 14a8 8 0 0 1 16 0v3H4z"/><path d="M7 12h10"/>`,
    shield:   `<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M12 7v10M9 10h6"/>`,
    deck:     `<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M6 10h5M6 13h8M15 9h3v4h-3z"/>`,
    commlink: `<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M10 6h4M10 17h4"/>`,
    rcc:      `<rect x="4" y="8" width="16" height="11" rx="2"/><path d="M8 8V4M16 8V4M8 13h8M8 16h5"/>`,
    medkit:   `<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M9 6V4h6v2M12 10v6M9 13h6"/>`,
    belt:     `<path d="M3 10h18M3 14h18"/><rect x="5" y="8.5" width="4" height="7" rx="1"/><rect x="15" y="8.5" width="4" height="7" rx="1"/><rect x="10.5" y="9.5" width="3" height="5" rx="0.5"/>`,
    pack:     `<rect x="6" y="6" width="12" height="14" rx="3"/><path d="M9 6V4h6v2M6 13h12M9 16h6"/>`,
    magic:    `<polygon points="12,2 19,12 12,22 5,12"/><circle cx="12" cy="12" r="2.5"/>`,
    reagent:  `<path d="M9 3h6M10 3v4l-4 9a2 2 0 0 0 1.8 3h8.4A2 2 0 0 0 18 16l-4-9V3"/><path d="M8 14h8"/>`,
    grenade:  `<circle cx="12" cy="14" r="6"/><path d="M10 8V5h4v3M14 6l3-2M9 14h6"/>`,
    knife:    `<path d="M4 20l5-5M9 15l10-10 1 4-8 8z"/><path d="M8 13l3 3"/>`,
    katana:   `<path d="M4 20l4-4M8 16L19 4l1 1-10 12z"/><path d="M6.5 14.5l3 3"/>`,
    club:     `<path d="M5 19l12-12 2 2-12 12z"/><path d="M14 6l4 4"/>`,
    bow:      `<path d="M7 4c6 2 8 6 8 8s-2 6-8 8"/><path d="M7 4v16M5 12h14M16 9l3 3-3 3"/>`
  };

  const CYBER_ARCH_ICONS = {
    brain:       `<path d="M9.5 4.5a3.5 3.5 0 0 0-3.3 4.6A3.2 3.2 0 0 0 5 14.8a3.2 3.2 0 0 0 3.2 4.7H11V4.5z"/><path d="M14.5 4.5a3.5 3.5 0 0 1 3.3 4.6 3.2 3.2 0 0 1 1.2 5.7 3.2 3.2 0 0 1-3.2 4.7H13V4.5z"/><path d="M8.5 9.5h2.5M13 13.5h2.5"/>`,
    datajack:    `<circle cx="9" cy="12" r="4"/><circle cx="9" cy="12" r="1.4"/><path d="M13 12h4.5l2-2M17.5 12l2 2M5 12H3"/>`,
    control_rig: `<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.2"/><path d="M12 4.5v5.3M5.5 15.8l4.6-2.7M18.5 15.8l-4.6-2.7"/>`,
    ear:         `<path d="M8 10a5 5 0 1 1 8.5 3.5c-1.1 1.1-1.5 2-1.5 3.5a2.5 2.5 0 0 1-5 0"/><path d="M11 10a2 2 0 1 1 3.4 1.4c-.6.6-.9 1.1-.9 2.1"/><path d="M4.5 9.5a6 6 0 0 0 0 5"/>`,
    eye:     `<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="1"/><path d="M12 6.5V4.5M12 19.5v-2"/>`,
    spine:   `<path d="M12 3v18"/><rect x="8.5" y="4.5" width="7" height="2.4" rx="1"/><rect x="8" y="9" width="8" height="2.4" rx="1"/><rect x="8.5" y="13.5" width="7" height="2.4" rx="1"/><rect x="9.5" y="18" width="5" height="2.2" rx="1"/><path d="M6 7l2.5 1M18 7l-2.5 1M5.5 12l2.5 0M18.5 12l-2.5 0M6 16.5l2.5-1M18 16.5l-2.5-1"/>`,
    heart:   `<path d="M12 20s-7.5-4.8-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.2 12 20 12 20z"/><path d="M7.5 12h2.2l1.3-2.5 2 5 1.3-2.5h2.2"/>`,
    lungs:   `<path d="M12 4v8"/><path d="M12 8c-2-2-6.5-1.5-7 3.5-.4 4 .5 7.5 3.5 7.5 1.8 0 3.5-1.2 3.5-3.5"/><path d="M12 8c2-2 6.5-1.5 7 3.5.4 4-.5 7.5-3.5 7.5-1.8 0-3.5-1.2-3.5-3.5"/>`,
    bone:    `<path d="M7 6a2.3 2.3 0 1 1 2.2 2.9l5.9 5.9a2.3 2.3 0 1 1-1.9 3.6 2.3 2.3 0 1 1-2.8-2.8l-5.9-5.9A2.3 2.3 0 1 1 7 6z"/>`,
    dermal:  `<polygon points="12,3 19.5,7.2 19.5,16.8 12,21 4.5,16.8 4.5,7.2"/><polygon points="12,7 16,9.3 16,14.7 12,17 8,14.7 8,9.3"/>`,
    muscle:  `<path d="M5 17c1-5 4-9 8-10 3-.7 5.5 1 6 3.5.5 2.8-1.5 5.5-5 6.5-3 .9-6 .5-9 0z"/><path d="M8.5 13.5c2-1.8 4.8-2.2 7.5-1.2"/>`,
    arm:     `<path d="M5 18l4.5-6.5L15 8l4-2.5"/><circle cx="9.5" cy="11.5" r="2.2"/><circle cx="15.5" cy="7.8" r="1.8"/><path d="M17.5 4.5l2.5 1-1 2.5"/>`,
    hand:    `<path d="M8 12V6.5a1 1 0 0 1 2 0V11M10 11V5a1 1 0 0 1 2 0v6M12 11V5.5a1 1 0 0 1 2 0V11M14 11V7.5a1 1 0 0 1 2 0V15a5 5 0 0 1-5 5H9.5a4 4 0 0 1-3.5-2.1L4.5 14a1.2 1.2 0 0 1 2-1.2L8 14"/>`,
    leg:     `<path d="M9 4l3 7.5L10.5 18H16"/><circle cx="12" cy="11.5" r="2"/><path d="M14.5 11.5l-1.5 5"/>`,
    foot:    `<path d="M8 5v9l-2 3.5a1.5 1.5 0 0 0 1.3 2.2H18a1.5 1.5 0 0 0 1.5-1.5v-1.2a2.5 2.5 0 0 0-2-2.4L13 13.5V5z"/>`,
    weapon:  `<path d="M4 17l5-5 11-8-3 9-6 5-3 2z"/><path d="M9 12l3 3M14 8l2 2"/>`,
    torso:   `<path d="M8 4h8l3 4-2 3v9H7v-9L5 8z"/><path d="M12 4v16M9 9h6"/>`,
    dna:     `<path d="M7 4c0 4 10 4 10 8s-10 4-10 8"/><path d="M17 4c0 4-10 4-10 8s10 4 10 8"/><path d="M8.5 7h7M8.5 17h7"/>`,
    nano:    `<polygon points="12,4 16,6.3 16,10.7 12,13 8,10.7 8,6.3"/><polygon points="7,12 10.5,14 10.5,18 7,20 3.5,18 3.5,14"/><polygon points="17,12 20.5,14 20.5,18 17,20 13.5,18 13.5,14"/>`,
    organ:   `<rect x="6" y="4" width="12" height="16" rx="5"/><path d="M8.5 12h2l1-2.5 1.5 5 1-2.5h1.5"/>`
  };

  function resolveCyberIconKey(entry) {
    const nm = String(entry?.aug?.name || "").toLowerCase();
    const slot = String(entry?.slotId || "").toLowerCase();
    if (slot === "eyeware" || /eye|ocular|retinal|vision|smartlink|flare|low-light|thermo/i.test(nm)) return "eye";
    if (slot === "earware" || /ear|audio|hearing|sound|spatial|balance/i.test(nm)) return "ear";
    if (slot === "weapons" || /spur|razor|blade|claw|fang|cybergun|shock hand|stinger|grapple/i.test(nm)) return "weapon";
    if (/datajack|chipjack|skilljack/i.test(nm)) return "datajack";
    if (/control rig|simrig|simmodule/i.test(nm)) return "control_rig";
    if (/cerebral|cerebellum|mnemonic|math spu|encephalon|sleep regulator|neocortical|attention coprocessor/i.test(nm)) return "brain";
    if (slot === "neural" || /wired|synaptic|move-by-wire|reaction|reflex|spine|pain editor|trauma|skillwire/i.test(nm)) return "spine";
    if (slot === "headware" || /skull|voice|headware/i.test(nm)) return "brain";
    if (slot === "right_arm" || slot === "left_arm" || /cyberarm|full arm|lower arm|upper arm/i.test(nm)) return "arm";
    if (slot === "cyberhands" || /hand|finger/i.test(nm)) return "hand";
    if (slot === "cyberlegs" || /cyberleg|full leg|lower leg|hydraulic/i.test(nm)) return "leg";
    if (slot === "cyberfeet" || /foot|feet|skimmer|skate/i.test(nm)) return "foot";
    if (slot === "nanoware" || /nano|nanite/i.test(nm)) return "nano";
    if (slot === "geneware" || /gene|genetic|transgenic|adapsin|symbiont|phenotype/i.test(nm)) return "dna";
    if (/dermal|orthoskin|subdermal|hide|skin|armor/i.test(nm)) return "dermal";
    if (/muscle|toner|augmentation|elastin/i.test(nm)) return "muscle";
    if (slot === "skeletal" || /bone|skeletal|joint|articulation/i.test(nm)) return "bone";
    if (/heart|cardio|platelet|blood|biomonitor/i.test(nm)) return "heart";
    if (/lung|tracheal|air|gill|respir/i.test(nm)) return "lungs";
    if (slot === "torso" || slot === "suites" || /torso|suite|smuggling|compartment/i.test(nm)) return "torso";
    return "organ";
  }

  function renderCyberIcon(aug, size) {
    const px = Number(size || 30);
    const cKey = resolveCyberIconKey({ aug: aug || {} });
    const pathSvg = CYBER_ARCH_ICONS[cKey] || CYBER_ARCH_ICONS.organ;
    return `<svg class="swn-hud-tile-icon" data-swn-cyber-icon="${cKey}" viewBox="0 0 24 24" width="${px}" height="${px}" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pathSvg}</svg>`;
  }

  function renderTileThumb(entry, isCyber) {
    const itemObj = isCyber ? entry.aug : entry.item;
    if (isCyber) {
      const cKey = resolveCyberIconKey(entry);
      const pathSvg = CYBER_ARCH_ICONS[cKey] || CYBER_ARCH_ICONS.organ;
      return `<svg class="swn-rig-arch-icon" data-swn-cyber-icon="${cKey}" viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pathSvg}</svg>`;
    }
    if (!isCyber && itemObj && window.SR5HoloRigAnatomy && typeof window.SR5HoloRigAnatomy.classifyGearArchetype === "function") {
      const arch = window.SR5HoloRigAnatomy.classifyGearArchetype(itemObj, entry.kind);
      if (GEAR_ARCH_ICONS[arch]) {
        return `<svg class="swn-rig-arch-icon" viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GEAR_ARCH_ICONS[arch]}</svg>`;
      }
    }
    const schType = entry.kind === "weapon" ? "weapon" : (entry.kind === "armor" ? "armor" : (entry.kind === "vehicle" ? "vehicle" : "gear"));
    if (window.SR5Schematics && typeof window.SR5Schematics.renderCompositeSvg === "function" && itemObj) {
      try {
        const res = window.SR5Schematics.renderCompositeSvg(schType, itemObj, { compact: true, showGrid: false });
        if (res && res.svg) {
          return `<span class="swn-rig-thumb-svg" aria-hidden="true">${res.svg}</span>`;
        }
      } catch (_) {}
    }
    // Ren M3-token platshållarikon om ingen skematik finns
    return `<svg class="swn-rig-arch-icon" viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3"/></svg>`;
  }

  // Semantiska SR5-kortkoder så man direkt ser vad varje implantat/pryl är (aldrig intetsägande "CYB"!)
  const SEMANTIC_SHORT_CODES = [
    [/cybereye|cat's eyes|troll eyes|ocular/i, "EYE"],
    [/cyberear/i, "EAR"],
    [/datajack/i, "DJ"],
    [/control\s+rig/i, "RIG"],
    [/simrig|simmodule/i, "SIM"],
    [/skilljack/i, "SKJ"],
    [/chipjack/i, "CHP"],
    [/skillwire/i, "SKW"],
    [/math\s+spu/i, "SPU"],
    [/cyberskull|skull/i, "SKL"],
    [/voice\s+mod|voice\s+mask|autovoice/i, "VOX"],
    [/cyberdeck/i, "DCK"],
    [/commlink/i, "COM"],
    [/rigger\s+command|\brcc\b/i, "RCC"],
    [/wired\s+reflex/i, "WR"],
    [/synaptic\s+booster/i, "SYN"],
    [/move-by-wire/i, "MBW"],
    [/reaction\s+enhanc/i, "REA"],
    [/cerebral\s+booster/i, "CER"],
    [/cerebellum\s+booster/i, "CBL"],
    [/mnemonic/i, "MNE"],
    [/pain\s+editor/i, "PED"],
    [/trauma\s+damper/i, "TDM"],
    [/damage\s+compensator/i, "DMC"],
    [/sleep\s+regulator/i, "SLP"],
    [/bone\s+lacing/i, "BNL"],
    [/bone\s+density/i, "BND"],
    [/dermal\s+plat|subdermal/i, "DRM"],
    [/orthoskin/i, "ORT"],
    [/muscle\s+replacement/i, "MSR"],
    [/muscle\s+augmentation/i, "MSA"],
    [/muscle\s+toner/i, "MST"],
    [/synthacardium|cardio/i, "CRD"],
    [/platelet/i, "PLT"],
    [/biomonitor/i, "BIO"],
    [/adrenaline/i, "ADR"],
    [/suprathyroid/i, "THY"],
    [/toxin\s+extract|filtration/i, "TOX"],
    [/nephritic/i, "NEP"],
    [/tracheal/i, "TRC"],
    [/internal\s+air|air\s+tank/i, "AIR"],
    [/cybergill|\bgills\b/i, "GIL"],
    [/cyberarm|full\s+arm|lower\s+arm|upper\s+arm/i, "ARM"],
    [/cyberhand|prosthetic\s+hand|flex\s+hand/i, "HND"],
    [/cyberleg|full\s+leg|lower\s+leg/i, "LEG"],
    [/cyberfoot|skimmer|skates/i, "FT"],
    [/cybertorso|\btorso\b/i, "TRS"],
    [/\bspur\b|spurs/i, "SPR"],
    [/hand\s+blade|hand\s+razor|foot\s+blade/i, "BLD"],
    [/shock\s+hand/i, "SHK"],
    [/cybergun/i, "GUN"],
    [/smuggling/i, "SMG"],
    [/auto[- ]?injector/i, "INJ"],
    [/nanohive|nanite|nano/i, "NAN"],
    [/adapsin/i, "ADP"],
    [/smartlink/i, "SML"],
    [/goggles/i, "GOG"],
    [/glasses|shades/i, "GLS"],
    [/contacts/i, "CNT"],
    [/earbuds/i, "BUD"],
    [/medkit/i, "MED"],
    [/binocular/i, "BIN"],
    [/headphone|headset/i, "HDS"]
  ];

  function makeTileShortCode(name) {
    const raw = String(name || "").trim();
    if (!raw) return "";
    for (const [rx, code] of SEMANTIC_SHORT_CODES) {
      if (rx.test(raw)) return code;
    }
    const stripped = raw
      .replace(/\([^)]*\)/g, " ")
      .replace(/^(cyber[- ]?|obvious\s+|synthetic\s+|tactical\s+|implanted\s+|enhanced\s+|bio[- ]?)/i, "")
      .replace(/[^a-z0-9\s-]/gi, " ")
      .trim();
    if (!stripped) return "";
    const parts = stripped.split(/[\s-]+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0] + (parts[2] ? parts[2][0] : "")).toUpperCase().slice(0, 3);
    }
    return parts[0].slice(0, 3).toUpperCase();
  }

  function renderTileBadges(entry, isCyber) {
    const itemObj = isCyber ? entry.aug : entry.item;
    const name = itemObj?.name || "";
    const rating = Number(itemObj?.rating || 0);
    const side = isCyber ? String(itemObj?.side || "").toLowerCase() : "";
    const topBadge = side === "left" ? "L" : (side === "right" ? "R" : (rating > 1 ? `R${rating}` : ""));
    const code = makeTileShortCode(name);
    return `${topBadge ? `<span class="swn-rig-tile-badge-top" aria-hidden="true">${esc(topBadge)}</span>` : ""}${code ? `<span class="swn-rig-tile-badge-bot" aria-hidden="true">${esc(code)}</span>` : ""}`;
  }

  function renderGroupBlock(grp, items, isCyber) {
    const isLeft = grp.side === "left";
    const count = items.length;
    const subText = count > 0 ? `${count} installed` : grp.sub;
    const alignCls = isLeft ? "swn-rig-group-left" : "swn-rig-group-right";

    const tilesHtml = items.map((entry) => {
      const itemKey = isCyber ? `aug:${entry.idx}` : `${entry.kind}:${entry.idx}:${entry.item?.name || ""}`;
      const isSelected = uiState.selectedItemKey === itemKey;
      const isStashed = !isCyber && entry.item?.equipped === false;
      const itemName = isCyber ? (entry.aug?.name || "Implant") : (entry.item?.name || "Item");
      const labelText = isStashed ? `${itemName} (Stashed)` : itemName;
      const safeKey = esc(itemKey).replace(/'/g, "\\'");
      const safeSlot = esc(entry.slotId || grp.slotIds[0]).replace(/'/g, "\\'");
      return `
        <button type="button"
          data-swn-rig-tile="${esc(itemKey)}"
          onclick="SR5CharacterRigOverview.selectTile('${grp.id}', '${safeSlot}', '${safeKey}')"
          class="swn-rig-tile swn-rig-tile-filled ${isSelected ? 'is-selected' : ''} ${isStashed ? 'is-stashed' : ''}"
          title="${esc(labelText)}"
          aria-label="${esc(labelText)}"
          aria-pressed="${isSelected ? 'true' : 'false'}">
          ${renderTileThumb(entry, isCyber)}
          ${renderTileBadges(entry, isCyber)}
        </button>
      `;
    }).join("");

    const addTileHtml = `
      <button type="button"
        onclick="SR5CharacterRigOverview.openGroupAdd('${grp.id}')"
        class="swn-rig-tile swn-rig-tile-add"
        title="Add to ${esc(grp.label)}"
        aria-label="Add to ${esc(grp.label)}">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
      </button>
    `;

    return `
      <section class="swn-rig-group ${alignCls}" aria-label="${esc(grp.label)}">
        <div class="swn-rig-group-head">
          <div class="swn-rig-group-title">${esc(grp.label)}</div>
          <div class="swn-rig-group-sub">${esc(subText)}</div>
        </div>
        <div class="swn-rig-tiles">
          ${tilesHtml}
          ${addTileHtml}
        </div>
      </section>
    `;
  }

  function render(state, sheet) {
    const isCyber = uiState.mode === "cyberware";
    const essVal = typeof sheet?.essence === "number" ? sheet.essence : 6.0;
    const essPct = Math.max(0, Math.min(100, (essVal / 6) * 100));
    const armorTotal = Number(sheet?.derived?.armor?.total || 0);
    const metaLabel = sheet?.metatypeName || state?.metatype || "Human";
    const isAI = Boolean(sheet?.isAI || (sheet?.attrs?.DEP?.total || 0) > 0);
    const autoMorphId = isAI
      ? "ai"
      : (window.SR5HoloMetatypeMorphs
        ? window.SR5HoloMetatypeMorphs.resolveMorphId(metaLabel, state?.metavariant)
        : "human");
    latestMorphId = uiState.frameOverride === "auto" ? autoMorphId : uiState.frameOverride;
    latestIsShapeshifter = Boolean(window.SR5HoloMetatypeMorphs?.isShapeshifter?.(metaLabel));
    // Synka kön direkt mot spelarkaraktären (state.sex = "M"/"F" eller bio.sex/gender)
    const rawSex = String(state?.sex || state?.bio?.sex || state?.bio?.gender || state?.gender || "").trim().toLowerCase();
    const autoGender = (rawSex === "f" || /^f\b|female|woman|she|her|kvinna/i.test(rawSex)) ? "female" : "male";
    latestGender = uiState.genderOverride === "auto" ? autoGender : uiState.genderOverride;
    const sexBadge = latestGender === "female" ? "F" : "M";

    const cyberBuckets = bucketCyberware(state);
    const gearBuckets = bucketGear(state);
    const activeBuckets = isCyber ? cyberBuckets : gearBuckets;
    const activeGroups = isCyber ? CYBER_GROUPS : GEAR_GROUPS;

    // Samla poster per presentationsgrupp (bevarar alla 16 CYBER_SLOTS i data)
    const groupItemsMap = {};
    let selectedEntry = null;
    for (const grp of activeGroups) {
      const list = [];
      for (const sid of grp.slotIds) {
        const arr = activeBuckets[sid] || [];
        for (const entry of arr) {
          const withSlot = { ...entry, slotId: sid };
          list.push(withSlot);
          const itemKey = isCyber ? `aug:${entry.idx}` : `${entry.kind}:${entry.idx}:${entry.item?.name || ""}`;
          if (uiState.selectedItemKey === itemKey) selectedEntry = { ...withSlot, groupLabel: grp.label };
        }
      }
      groupItemsMap[grp.id] = list;
    }

    const visibleGroups = uiState.hideEmptySlots
      ? activeGroups.filter((g) => (groupItemsMap[g.id] || []).length > 0)
      : activeGroups;
    const leftGroups = visibleGroups.filter((g) => g.side === "left");
    const rightGroups = visibleGroups.filter((g) => g.side === "right");

    latestVisuals = window.SR5HoloRigAnatomy
      ? window.SR5HoloRigAnatomy.analyzeCharacterRigVisuals(state, uiState.mode)
      : null;

    setTimeout(() => mountCanvas(), 0);

    const auditRep = (isCyber && window.SR5AugLinks && typeof window.SR5AugLinks.auditAugmentations === "function")
      ? window.SR5AugLinks.auditAugmentations(state, sheet)
      : null;

    // SR5 Rustnings-stacking & Encumbrance-kontroll i Gear-läge (SR5 Core p. 169)
    const gearConflicts = [];
    if (!isCyber) {
      const equippedArmors = (Array.isArray(state?.armors) ? state.armors : []).filter(a => a && a.equipped !== false);
      const baseArmors = [];
      let bonusSum = 0;
      for (const a of equippedArmors) {
        const rawR = String(a.armor ?? a.rating ?? "0");
        const isAcc = rawR.startsWith("+") || /helmet|shield|forearm|ppp|mask|securetech/i.test(String(a.name || ""));
        const val = parseInt(rawR.replace(/[^0-9-]/g, ""), 10) || 0;
        if (isAcc) bonusSum += Math.max(0, val);
        else baseArmors.push(a.name || "Armor");
      }
      if (baseArmors.length > 1) {
        gearConflicts.push(`Multiple base armors equipped — only highest base value applies (SR5 p. 169): ${baseArmors.join(" + ")}`);
      }
      const strVal = Number(sheet?.attrs?.STR?.total || state?.attributes?.STR || 3);
      if (bonusSum > strVal) {
        const pen = Math.ceil((bonusSum - strVal) / 2);
        gearConflicts.push(`Armor encumbrance: +${bonusSum} accessories exceed STR ${strVal} (-${pen} AGI/REA, SR5 p. 169)`);
      }
    }

    const activeConflictList = isCyber
      ? (auditRep?.conflicts?.map(c => c.message) || [])
      : gearConflicts;
    const conflictSummary = activeConflictList.join(" • ");

    const selectedReadoutHtml = (() => {
      if (!selectedEntry) return "";
      if (isCyber) {
        const a = selectedEntry.aug;
        const ess = getAugEssence(a);
        const isOrganic = String(a.type || "").toLowerCase() === "bioware" || /geneware|genetic|bioware|cultured/i.test(`${a.category || ""} ${a.type || ""}`);
        const itemFlags = auditRep?.byIdx?.[selectedEntry.idx]?.flags || [];
        return `
          <div class="swn-rig-readout" role="status" aria-live="polite">
            <div class="min-w-0">
              <div class="text-xs font-bold truncate">${esc(a.name)}${a.rating > 1 ? ` R${a.rating}` : ''}</div>
              <div class="text-[11px] mono opacity-75">-${ess.toFixed(2)} ESS · ${esc(a.grade || 'Standard')}${isOrganic ? ' · Organic' : (a.wireless === false ? ' · WL OFF' : ' · WL ON')}</div>
              ${itemFlags.length ? `<div class="text-[10px] mono font-bold mt-0.5" style="color: var(--md-error);">${esc(itemFlags[0])}</div>` : ''}
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${!isOrganic ? `<button type="button" onclick="SR5OmniBuilder.toggleAugWireless(${selectedEntry.idx})" class="swn-rig-ctrl-btn" title="Toggle Wireless" aria-label="Toggle Wireless">${a.wireless === false ? 'OFF' : 'WL'}</button>` : ''}
              <button type="button" onclick="SR5Workbench.open('aug', ${selectedEntry.idx})" class="swn-rig-ctrl-btn" title="Open Mod Workbench" aria-label="Modify ${esc(a.name)}">Mod</button>
              <button type="button" onclick="SR5CharacterRigOverview.removeItem('aug', ${selectedEntry.idx})" class="swn-rig-ctrl-btn" style="color: var(--md-error); border-color: var(--md-error);" title="Remove ${esc(a.name)}" aria-label="Remove ${esc(a.name)}">Remove</button>
            </div>
          </div>
        `;
      }
      const it = selectedEntry.item;
      const wbType = selectedEntry.kind === "weapon" ? "weapon" : (selectedEntry.kind === "armor" ? "armor" : (selectedEntry.kind === "vehicle" ? "vehicle" : (selectedEntry.kind === "gear" ? "gear" : null)));
      const canEquip = (wbType === "armor" || wbType === "weapon" || wbType === "gear") && selectedEntry.idx >= 0;
      const isEq = it.equipped !== false;
      return `
        <div class="swn-rig-readout" role="status" aria-live="polite">
          <div class="min-w-0">
            <div class="text-xs font-bold truncate">${esc(it.name)}${it.rating > 1 ? ` R${it.rating}` : ''}</div>
            <div class="text-[11px] mono opacity-75">${esc(selectedEntry.groupLabel)}${canEquip ? (isEq ? ' · Equipped' : ' · Stashed') : ''}</div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${canEquip ? `<button type="button" onclick="SR5CharacterRigOverview.toggleGearEquipped('${wbType}', ${selectedEntry.idx})" class="swn-rig-ctrl-btn" title="Toggle Equipped / Stashed" aria-label="Toggle Equipped">${isEq ? 'EQ' : 'OFF'}</button>` : ''}
            ${wbType && selectedEntry.idx >= 0 ? `<button type="button" onclick="SR5Workbench.open('${wbType}', ${selectedEntry.idx})" class="swn-rig-ctrl-btn" aria-label="Modify ${esc(it.name)}">Mod</button>` : ''}
            ${selectedEntry.kind === "deck" ? `<button type="button" onclick="SR5CharacterRigOverview.removeItem('deck', -1)" class="swn-rig-ctrl-btn" style="color: var(--md-error); border-color: var(--md-error);" title="Remove ${esc(it.name)}" aria-label="Remove ${esc(it.name)}">Remove</button>` : ''}
            ${wbType && selectedEntry.idx >= 0 ? `<button type="button" onclick="SR5CharacterRigOverview.removeItem('${wbType}', ${selectedEntry.idx})" class="swn-rig-ctrl-btn" style="color: var(--md-error); border-color: var(--md-error);" title="Remove ${esc(it.name)}" aria-label="Remove ${esc(it.name)}">Remove</button>` : ''}
          </div>
        </div>
      `;
    })();

    return `
      <div class="swn-rig-shell">
        <style>
          .swn-rig-shell {
            container-type: inline-size;
            container-name: swn-rig;
            display: flex;
            flex-direction: column;
            gap: 0.5rem;
            color: var(--md-on-surface);
          }
          @container swn-rig (min-width: 780px) {
            .swn-rig-shell {
              height: calc(100vh - 142px);
              min-height: 480px;
              max-height: 920px;
              overflow: hidden;
            }
          }
          .swn-rig-topbar {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 0.75rem;
            padding: 0.25rem 0 0.5rem;
            border-bottom: 1px solid var(--md-outline-variant);
            flex-shrink: 0;
          }
          .swn-rig-meter {
            display: flex;
            align-items: center;
            gap: 0.65rem;
            min-width: 0;
          }
          .swn-rig-meter-track {
            width: 88px;
            height: 6px;
            border-radius: 999px;
            background: var(--md-surface-container-highest);
            overflow: hidden;
            flex-shrink: 0;
          }
          .swn-rig-meter-fill {
            height: 100%;
            background: var(--md-primary);
            transition: width 160ms ease;
          }
          .swn-rig-mode-switch {
            display: inline-flex;
            align-items: center;
            gap: 0.25rem;
            padding: 2px;
            border-radius: 8px;
            border: 1px solid var(--md-outline-variant);
          }
          .swn-rig-mode-btn {
            min-height: 44px;
            padding: 0 0.9rem;
            border-radius: 6px;
            border: 1px solid transparent;
            background: transparent;
            color: var(--md-on-surface-variant);
            font-size: 0.75rem;
            font-family: 'JetBrains Mono', monospace;
            font-weight: 700;
            letter-spacing: 0.06em;
            text-transform: uppercase;
            cursor: pointer;
          }
          .swn-rig-mode-btn.is-active {
            background: var(--md-primary);
            color: var(--md-on-primary);
          }
          .swn-rig-mode-btn:focus-visible,
          .swn-rig-tile:focus-visible,
          .swn-rig-icon-btn:focus-visible,
          .swn-rig-ctrl-btn:focus-visible,
          .swn-rig-select:focus-visible {
            outline: 2px solid var(--md-primary);
            outline-offset: 2px;
          }
          .swn-rig-select {
            height: 44px;
            line-height: 42px;
            padding: 0 0.65rem;
            border-radius: 6px;
            border: 1px solid var(--md-outline-variant);
            background: var(--md-surface-container-low);
            color: var(--md-on-surface);
            font-size: 0.75rem;
            font-family: 'JetBrains Mono', monospace;
            cursor: pointer;
          }
          .swn-rig-stage-wrap {
            position: relative;
            flex: 1;
            min-height: 0;
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 0.85rem;
            align-items: start;
          }
          @container swn-rig (max-width: 440px) {
            .swn-rig-stage-wrap {
              grid-template-columns: 1fr;
            }
          }
          @container swn-rig (min-width: 780px) {
            .swn-rig-stage-wrap {
              grid-template-columns: minmax(190px, 1fr) minmax(280px, 1.55fr) minmax(190px, 1fr);
              gap: 0.75rem;
              align-items: stretch;
            }
          }
          .swn-rig-col {
            display: flex;
            flex-direction: column;
            justify-content: flex-start;
            gap: 0.75rem;
            min-width: 0;
            min-height: 0;
            z-index: 2;
          }
          @container swn-rig (min-width: 780px) {
            .swn-rig-col { justify-content: space-around; gap: 0.65rem; }
          }
          .swn-rig-center {
            position: relative;
            display: flex;
            flex-direction: column;
            grid-column: 1 / -1;
            min-height: 360px;
            height: 100%;
            order: -1;
            z-index: 1;
          }
          @container swn-rig (min-width: 780px) {
            .swn-rig-center { grid-column: auto; order: 0; min-height: 0; }
          }
          .swn-rig-canvas-wrap {
            position: relative;
            flex: 1;
            min-height: 320px;
          }
          @container swn-rig (min-width: 780px) {
            .swn-rig-canvas-wrap { min-height: 0; }
          }
          .swn-rig-group {
            display: flex;
            flex-direction: column;
            gap: 0.3rem;
            min-width: 0;
          }
          @container swn-rig (min-width: 780px) {
            .swn-rig-group-left { align-items: flex-end; text-align: right; }
            .swn-rig-group-left .swn-rig-tiles { justify-content: flex-end; }
            .swn-rig-group-right { align-items: flex-start; text-align: left; }
            .swn-rig-group-right .swn-rig-tiles { justify-content: flex-start; }
          }
          .swn-rig-group-title {
            font-size: 0.75rem;
            font-family: 'JetBrains Mono', monospace;
            font-weight: 700;
            letter-spacing: 0.08em;
            text-transform: uppercase;
            color: var(--md-on-surface);
            line-height: 1.15;
          }
          .swn-rig-group-sub {
            font-size: 0.6875rem;
            font-family: 'JetBrains Mono', monospace;
            color: var(--md-on-surface-variant);
            line-height: 1.2;
          }
          .swn-rig-tiles {
            display: flex;
            flex-wrap: wrap;
            gap: 0.4rem;
          }
          .swn-rig-tile {
            position: relative;
            width: 56px;
            height: 56px;
            min-width: 44px;
            min-height: 44px;
            border-radius: 3px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 5px;
            cursor: pointer;
            transition: border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease, opacity 140ms ease;
            overflow: hidden;
            background-repeat: no-repeat;
            background-size: 7px 7px;
          }
          @media (min-width: 1440px) {
            .swn-rig-tile {
              width: 60px;
              height: 60px;
            }
          }
          .swn-rig-tile-filled {
            background-color: #0e141e;
            border: 1px solid rgba(122, 212, 230, 0.38);
            color: #d6f4fb;
            box-shadow: inset 0 0 10px rgba(122, 212, 230, 0.08);
            background-image:
              linear-gradient(to right, var(--md-primary) 2px, transparent 2px),
              linear-gradient(to bottom, var(--md-primary) 2px, transparent 2px),
              linear-gradient(to left, var(--md-primary) 2px, transparent 2px),
              linear-gradient(to bottom, var(--md-primary) 2px, transparent 2px),
              linear-gradient(to right, var(--md-primary) 2px, transparent 2px),
              linear-gradient(to top, var(--md-primary) 2px, transparent 2px),
              linear-gradient(to left, var(--md-primary) 2px, transparent 2px),
              linear-gradient(to top, var(--md-primary) 2px, transparent 2px);
            background-position: 0 0, 0 0, 100% 0, 100% 0, 0 100%, 0 100%, 100% 100%, 100% 100%;
          }
          .swn-rig-tile-filled:hover {
            border-color: rgba(122, 212, 230, 0.72);
            background-color: #131c2a;
          }
          .swn-rig-tile-filled.is-stashed {
            opacity: 0.46;
            border-style: dashed;
          }
          .swn-rig-tile-filled.is-selected {
            opacity: 1;
            border-style: solid;
            background-color: var(--md-primary);
            color: var(--md-on-primary);
            border-color: var(--md-primary);
          }
          .swn-rig-arch-icon {
            filter: drop-shadow(0 0 3px rgba(122, 212, 230, 0.45));
          }
          .swn-rig-tile-filled.is-selected .swn-rig-arch-icon {
            filter: none;
          }
          .swn-rig-tile-badge-top,
          .swn-rig-tile-badge-bot {
            position: absolute;
            font-family: 'JetBrains Mono', monospace;
            font-size: 8.5px;
            font-weight: 700;
            line-height: 1;
            letter-spacing: 0.03em;
            pointer-events: none;
            padding: 1px 2.5px;
            border-radius: 2px;
            background: rgba(10, 14, 22, 0.84);
          }
          .swn-rig-tile-badge-top {
            top: 2px;
            right: 2px;
            color: var(--md-primary, #FF9442);
          }
          .swn-rig-tile-badge-bot {
            bottom: 2px;
            left: 2px;
            color: #9ce6f5;
          }
          .swn-rig-tile-filled.is-selected .swn-rig-tile-badge-top,
          .swn-rig-tile-filled.is-selected .swn-rig-tile-badge-bot {
            background: rgba(12, 14, 19, 0.2);
            color: #0c0e13;
          }
          .swn-rig-tile-add {
            background-color: transparent;
            border: 1px dashed var(--md-outline-variant);
            color: var(--md-on-surface-variant);
          }
          .swn-rig-tile-add:hover {
            border-color: var(--md-primary);
            color: var(--md-primary);
          }
          .swn-rig-thumb-svg {
            width: 48px;
            height: 48px;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
          }
          .swn-rig-thumb-svg svg {
            width: 100%;
            height: 100%;
            display: block;
            transform: scale(1.95);
            transform-origin: center;
            filter: brightness(1.35) contrast(1.2) drop-shadow(0 0 2.5px rgba(122, 212, 230, 0.5));
          }
          .swn-rig-thumb-svg svg path,
          .swn-rig-thumb-svg svg polygon,
          .swn-rig-thumb-svg svg rect,
          .swn-rig-thumb-svg svg circle,
          .swn-rig-thumb-svg svg ellipse,
          .swn-rig-thumb-svg svg line,
          .swn-rig-thumb-svg svg polyline {
            vector-effect: non-scaling-stroke;
            stroke-width: 1.35px;
          }
          .swn-rig-thumb-svg svg text {
            display: none;
          }
          .swn-rig-tile-filled.is-selected .swn-rig-thumb-svg svg {
            filter: none;
          }
          .swn-rig-tile-filled.is-selected .swn-rig-thumb-svg svg path,
          .swn-rig-tile-filled.is-selected .swn-rig-thumb-svg svg polygon,
          .swn-rig-tile-filled.is-selected .swn-rig-thumb-svg svg rect,
          .swn-rig-tile-filled.is-selected .swn-rig-thumb-svg svg circle,
          .swn-rig-tile-filled.is-selected .swn-rig-thumb-svg svg ellipse,
          .swn-rig-tile-filled.is-selected .swn-rig-thumb-svg svg line,
          .swn-rig-tile-filled.is-selected .swn-rig-thumb-svg svg polyline {
            stroke: #0c0e13 !important;
          }
          .swn-rig-corner-tools {
            position: absolute;
            top: 4px;
            right: 4px;
            display: flex;
            gap: 0.25rem;
            z-index: 4;
          }
          .swn-rig-icon-btn {
            position: relative;
            width: 44px;
            height: 44px;
            border-radius: 6px;
            border: 1px solid var(--md-outline-variant);
            background: var(--md-surface-container-low);
            color: var(--md-on-surface-variant);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
          }
          .swn-rig-icon-btn.is-active {
            border-color: var(--md-primary);
            color: var(--md-primary);
          }
          .swn-rig-icon-btn.is-active::after {
            content: "";
            position: absolute;
            top: 5px;
            right: 5px;
            width: 5px;
            height: 5px;
            border-radius: 999px;
            background: var(--md-primary);
          }
          .swn-rig-bottom-bar {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: center;
            gap: 0.65rem;
            padding-top: 0.25rem;
            flex-shrink: 0;
            z-index: 3;
          }
          .swn-rig-pill-group {
            display: inline-flex;
            align-items: center;
            gap: 2px;
            padding: 2px;
            border-radius: 8px;
            border: 1px solid var(--md-outline-variant);
            background: var(--md-surface-container-low);
          }
          .swn-rig-pill-group.is-orbit {
            background: transparent;
            border-style: dashed;
          }
          .swn-rig-pill-label {
            display: inline-flex;
            align-items: center;
            gap: 0.25rem;
            padding: 0 0.45rem;
            font-size: 0.625rem;
            font-family: 'JetBrains Mono', monospace;
            font-weight: 700;
            letter-spacing: 0.08em;
            text-transform: uppercase;
            color: var(--md-on-surface-variant);
            opacity: 0.75;
            user-select: none;
          }
          .swn-rig-ctrl-btn {
            min-height: 44px;
            min-width: 44px;
            padding: 0 0.55rem;
            border-radius: 6px;
            border: 1px solid var(--md-outline-variant);
            background: transparent;
            color: var(--md-on-surface-variant);
            font-size: 0.6875rem;
            font-family: 'JetBrains Mono', monospace;
            cursor: pointer;
            transition: border-color 120ms ease, color 120ms ease, background-color 120ms ease;
          }
          .swn-rig-pill-group .swn-rig-ctrl-btn {
            min-height: 44px;
            min-width: 44px;
            border-color: transparent;
          }
          @media (min-width: 1024px) {
            .swn-rig-pill-group .swn-rig-ctrl-btn {
              min-height: 38px;
            }
          }
          .swn-rig-pill-group .swn-rig-ctrl-btn:hover {
            color: var(--md-on-surface);
          }
          .swn-rig-ctrl-btn.is-active {
            border-color: var(--md-primary);
            color: var(--md-primary);
          }
          .swn-rig-pill-group.is-focus .swn-rig-ctrl-btn.is-active {
            background: var(--md-surface-container-high);
            border-color: var(--md-primary);
            color: var(--md-primary);
            font-weight: 700;
          }
          .swn-rig-readout {
            position: static;
            margin-top: 0.4rem;
            z-index: 5;
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 0.5rem;
            padding: 0.45rem 0.65rem;
            border-radius: 8px;
            border: 1px solid var(--md-primary);
            background: var(--md-surface-container-low);
            width: 100%;
          }
          @container swn-rig (min-width: 560px) {
            .swn-rig-readout {
              position: absolute;
              top: 4px;
              left: 8px;
              margin-top: 0;
              width: auto;
              flex-wrap: nowrap;
              max-width: calc(100% - 210px);
            }
          }
          .swn-rig-leader-svg {
            display: none;
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: 3;
            opacity: 0;
            transition: opacity 120ms ease;
          }
          @container swn-rig (min-width: 780px) {
            .swn-rig-leader-svg { display: block; }
          }
        </style>

        <!-- SINGLE LOW HEADER ROW -->
        <header class="swn-rig-topbar">
          <div class="swn-rig-meter">
            <span class="text-xs mono font-bold uppercase tracking-wider" style="color: var(--md-primary);">
              ${isCyber ? `ESS ${essVal.toFixed(2)} / 6.00` : `${armorTotal} Armor`}
            </span>
            <div class="swn-rig-meter-track" role="progressbar" aria-label="${isCyber ? 'Essence Integrity' : 'Armor Stack'}" aria-valuenow="${isCyber ? essVal.toFixed(2) : armorTotal}" aria-valuemin="0" aria-valuemax="${isCyber ? 6 : 25}">
              <div class="swn-rig-meter-fill" style="width: ${isCyber ? essPct.toFixed(1) : Math.min(100, armorTotal * 4).toFixed(1)}%;"></div>
            </div>
            <span class="text-xs mono truncate opacity-80">${esc(state?.name || "Unnamed Runner")} · ${esc(metaLabel)} (${sexBadge})</span>
            ${conflictSummary ? `<span class="text-[11px] mono font-bold px-2 py-0.5 rounded" style="background: var(--md-error-container); color: var(--md-on-error-container);" title="${esc(conflictSummary)}">${activeConflictList.length} Conflict${activeConflictList.length > 1 ? 's' : ''}</span>` : ''}
          </div>

          <div class="swn-rig-mode-switch" role="tablist" aria-label="Character Rig Mode">
            <button type="button" role="tab" aria-selected="${isCyber ? 'true' : 'false'}" onclick="SR5CharacterRigOverview.setMode('cyberware')" class="swn-rig-mode-btn ${isCyber ? 'is-active' : ''}">Cyberware</button>
            <button type="button" role="tab" aria-selected="${!isCyber ? 'true' : 'false'}" onclick="SR5CharacterRigOverview.setMode('gear')" class="swn-rig-mode-btn ${!isCyber ? 'is-active' : ''}">Gear</button>
          </div>
        </header>

        <!-- BORDERLESS 3-COLUMN STAGE (LEFT GROUPS · 3D FIGURE · RIGHT GROUPS) -->
        <div id="swn-rig-stage-wrap" class="swn-rig-stage-wrap">
          <!-- LEFT GROUPS -->
          <div class="swn-rig-col">
            ${leftGroups.map((grp) => renderGroupBlock(grp, groupItemsMap[grp.id] || [], isCyber)).join("")}
          </div>

          <!-- CENTER 3D FIGURE (DIRECTLY ON BACKGROUND) -->
          <div class="swn-rig-center">
            <div class="swn-rig-canvas-wrap">
              <canvas id="swn-rig-holo-canvas" style="width: 100%; height: 100%; display: block; cursor: grab; touch-action: none;"></canvas>

              <!-- CORNER ICON CONTROLS (X-RAY, SMOOTH, MESH, AUTO) -->
              <div class="swn-rig-corner-tools" role="toolbar" aria-label="3D Display Options">
                <button type="button" id="swn-rig-xray-btn" onclick="SR5CharacterRigOverview.cycleXrayMode()" class="swn-rig-icon-btn ${uiState.xrayMode !== 'off' ? 'is-active' : ''}" aria-pressed="${uiState.xrayMode !== 'off' ? 'true' : 'false'}" aria-label="Toggle X-Ray Skeleton" title="X-Ray Skeleton (${uiState.xrayMode.toUpperCase()})">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="5" r="2.2"/><path d="M12 7.5v9M8 10h8M8.5 13h7M9 16.5l-1.5 4M15 16.5l1.5 4"/></svg>
                </button>
                <button type="button" id="swn-rig-smooth-btn" onclick="SR5CharacterRigOverview.toggleSmoothMesh()" class="swn-rig-icon-btn ${uiState.smoothMesh ? 'is-active' : ''}" aria-pressed="${uiState.smoothMesh ? 'true' : 'false'}" aria-label="Toggle Smooth Shading" title="Smooth Mesh (${uiState.smoothMesh ? 'ON' : 'OFF'})">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><path d="M9.5 8.5a4.5 4.5 0 0 1 6 6"/></svg>
                </button>
                <button type="button" id="swn-rig-wire-btn" onclick="SR5CharacterRigOverview.toggleWireframe()" class="swn-rig-icon-btn ${uiState.wireframe ? 'is-active' : ''}" aria-pressed="${uiState.wireframe ? 'true' : 'false'}" aria-label="Toggle Wireframe Mesh" title="Wireframe Mesh (${uiState.wireframe ? 'ON' : 'OFF'})">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><polygon points="12,3 20,8 20,16 12,21 4,16 4,8"/><path d="M12 3v18M4 8l16 8M20 8L4 16"/></svg>
                </button>
                <button type="button" id="swn-rig-auto-btn" onclick="SR5CharacterRigOverview.toggleAutoRotate()" class="swn-rig-icon-btn ${uiState.autoRotate ? 'is-active' : ''}" aria-pressed="${uiState.autoRotate ? 'true' : 'false'}" aria-label="Toggle Auto Rotate" title="Auto Rotate (${uiState.autoRotate ? 'ON' : 'OFF'})">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/></svg>
                </button>
              </div>

              ${selectedReadoutHtml}
            </div>

            <!-- TWO DISTINCT COMPACT CAPSULES: ORBIT ANGLE vs. BODY ZOOM -->
            <div class="swn-rig-bottom-bar" role="toolbar" aria-label="Camera Orbit and Body Focus">
              <div class="swn-rig-pill-group is-orbit" role="group" aria-label="Camera Angle">
                <span class="swn-rig-pill-label" title="Rotate Camera Angle">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/></svg>
                  Orbit
                </span>
                <button type="button" onclick="SR5CharacterRigOverview.snapAngle(0)" class="swn-rig-ctrl-btn" aria-label="Front View">Front</button>
                <button type="button" onclick="SR5CharacterRigOverview.snapAngle(-32)" class="swn-rig-ctrl-btn" aria-label="Three-Quarter View">3/4</button>
                <button type="button" onclick="SR5CharacterRigOverview.snapAngle(90)" class="swn-rig-ctrl-btn" aria-label="Side View">Side</button>
                <button type="button" onclick="SR5CharacterRigOverview.snapAngle(180)" class="swn-rig-ctrl-btn" aria-label="Back View">Back</button>
              </div>
              <div class="swn-rig-pill-group is-focus" role="group" aria-label="Body Zoom Region">
                <span class="swn-rig-pill-label" title="Zoom to Body Region">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.2-4.2M11 8v6M8 11h6"/></svg>
                  Zoom
                </span>
                ${Object.entries(FOCUS_PRESETS).map(([k, fp]) => `
                  <button type="button" id="swn-rig-focus-${k}" onclick="SR5CharacterRigOverview.focusRegion('${k}')" class="swn-rig-ctrl-btn ${uiState.focusRegion === k ? 'is-active' : ''}" aria-pressed="${uiState.focusRegion === k ? 'true' : 'false'}" aria-label="Zoom ${esc(fp.label)}">${esc(fp.label)}</button>
                `).join("")}
              </div>
            </div>
          </div>

          <!-- RIGHT GROUPS -->
          <div class="swn-rig-col">
            ${rightGroups.map((grp) => renderGroupBlock(grp, groupItemsMap[grp.id] || [], isCyber)).join("")}
          </div>
        </div>
      </div>
    `;
  }

  return {
    render,
    renderCyberIcon,
    setMode,
    toggleHideEmptySlots,
    setFrameOverride,
    setGenderOverride,
    selectSlot,
    selectTile,
    toggleGearEquipped,
    removeItem,
    openGroupAdd,
    focusRegion,
    snapAngle,
    toggleAutoRotate,
    toggleWireframe,
    toggleSmoothMesh,
    cycleXrayMode,
    openBuilderSlot,
    CYBER_SLOTS,
    CYBER_GROUPS,
    GEAR_SLOTS,
    GEAR_GROUPS
  };
})();
