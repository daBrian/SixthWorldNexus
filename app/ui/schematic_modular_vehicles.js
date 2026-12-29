// @ts-check
/**
 * SIXTH WORLD NEXUS UI — v3.1.3 WAVE 2: MODULAR PARAMETRIC CAD VEHICLE & DRONE ENGINE
 * Genererar detaljerade, kollisionsfria CAD-ritningar (920x220) för samtliga 380+ fordon & drönare
 * över 16+ skrovklasser med deterministiska FNV-1a-variationer (fälgar, luftintag, takräcken,
 * vingar, pansarplåtar, stämplad modellkod) samt exakta kontaktankare (modAnchors) och bounds.
 * 100 % offline, noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5SchematicModularVehicles = (function () {
  function hashStr(str) {
    let h = 2166136261;
    const s = String(str || "").toLowerCase();
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function makeModelCode(name) {
    const clean = String(name || "VEH-01").replace(/[^a-z0-9\s-]/gi, " ").trim();
    const parts = clean.split(/[\s-]+/).filter(Boolean);
    if (!parts.length) return "VEH-01";
    const num = parts.find((p) => /\d/.test(p));
    const p0 = parts[0].slice(0, 3).toUpperCase();
    if (num && num !== parts[0]) return `${p0}-${num.slice(0, 4).toUpperCase()}`;
    if (parts.length >= 2) return `${p0}-${parts[1].slice(0, 3).toUpperCase()}`;
    return parts[0].slice(0, 6).toUpperCase();
  }

  /**
   * Ritar ett detaljerat CAD-hjul (3 eker-/fälgstilar).
   */
  function drawWheel(cx, cy, r, style, pal) {
    const rim = Math.round(r * 0.62);
    const hub = Math.round(r * 0.24);
    let spokes = "";
    if (style === 0) {
      // 5-ekrad taktisk fälg
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        spokes += `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(a) * rim).toFixed(1)}" y2="${(cy + Math.sin(a) * rim).toFixed(1)}" stroke="${pal.panel}" stroke-width="1.4" />`;
      }
    } else if (style === 1) {
      // Solid bepansrad navkapsel med bultkrans
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        spokes += `<circle cx="${(cx + Math.cos(a) * rim * 0.68).toFixed(1)}" cy="${(cy + Math.sin(a) * rim * 0.68).toFixed(1)}" r="1.4" fill="${pal.outer}" />`;
      }
    } else {
      // Off-road kors-ekrar + grov däckring
      spokes += `<line x1="${cx - rim}" y1="${cy}" x2="${cx + rim}" y2="${cy}" stroke="${pal.panel}" stroke-width="1.3" />`;
      spokes += `<line x1="${cx}" y1="${cy - rim}" x2="${cx}" y2="${cy + rim}" stroke="${pal.panel}" stroke-width="1.3" />`;
      spokes += `<circle cx="${cx}" cy="${cy}" r="${r - 2}" fill="none" stroke="${pal.panel}" stroke-width="1.2" stroke-dasharray="4 3" />`;
    }
    return `<g>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" />
      <circle cx="${cx}" cy="${cy}" r="${rim}" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1.2" />
      ${spokes}
      <circle cx="${cx}" cy="${cy}" r="${hub}" fill="${pal.fill1}" stroke="${pal.accent}" stroke-width="1.1" />
    </g>`;
  }

  /**
   * Avgör exakt skrovklass (17 klasser) utifrån fordonsnamn + DB-kategori.
   */
  function resolveHullClass(name, category, fallbackKey) {
    const nm = String(name || "").toLowerCase();
    const cat = String(category || "").toLowerCase();
    const hay = `${nm} ${cat}`;

    if (/missile|loiter|torpedo/.test(hay) || fallbackKey === "drone_missile") return "drone_missile";
    if (/anthro|orderly|i-doll|kenchiku|walker|biped|humanoid/.test(hay) || fallbackKey === "drone_anthro") return "drone_anthro";
    if (/drones:\s*(micro|mini)|fly-?spy|kanmushi|noizquito|gnat|pelican|microdrone|minidrone/.test(hay) || fallbackKey === "drone_micro") return "drone_micro";
    if (/roto-?drone|optic-?x|hornet|wasp|dalmatian|condor|cyberspace|hover.*drone|drones:\s*(small|medium)/.test(hay) || fallbackKey === "drone_rotor") return "drone_rotor";
    if (/lynx|doberman|duelist|paladin|proletarian|drones:\s*(large|huge)|crawler|tracked/.test(hay) || fallbackKey === "drone_ground") return "drone_ground";
    if (/submarin|submers|triton|proteus|kraken|nautilus/.test(hay) || fallbackKey === "submarine") return "submarine";
    if (/boat|yacht|hovercraft|zodiac|cutter|patrol.*craft|gunboat|hydrofoil|jet ski|wave/.test(hay) || fallbackKey === "boat") return "boat_speed";
    if (/vtol|vstol|osprey|tilt|banshee|t-?bird|thunderbird|yellowjacket|ltav|blimp|zep/.test(hay)) return "aircraft_vtol";
    if (/rotorcraft|helicop|stallion|dragon|northrup|hughes|sikorsky|apache|cobra/.test(hay) || fallbackKey === "rotorcraft") return "rotorcraft";
    if (/aircraft|jet|plane|cessna|lear|fighter|federated-?boeing|fixed-?wing/.test(hay) || fallbackKey === "aircraft") return "aircraft_jet";
    if (/tank|apc|lav|mobmaster|citymaster|goliath|bulldog|roadmaster|conestoga|semi|hauler|rig|bus|armored/.test(hay)) {
      if (/tank|apc|lav|citymaster|mobmaster|armored/.test(hay)) return "truck_heavy";
      return "truck_van";
    }
    if (/van|step-?van|ambulance|camper|rv|municipal|construction/.test(hay)) return "truck_van";
    if (/truck|pickup|suv|bison|hummer|jeep|rover|ranger|off-?road|4x4|corpsec|police|military/.test(hay) || fallbackKey === "truck") return "truck_pickup";
    if (/bike|cycle|scooter|chopper|growler|mirage|scorpion|rapier|scoot|dodge scoot|suzuki|yamaha|harley|ducati|bmw.*c/.test(hay) || fallbackKey === "bike") {
      return /chopper|cruiser|harley|scorpion|tour|scoot/.test(hay) ? "bike_cruiser" : "bike_sport";
    }
    if (/westwind|sport|coupe|roadster|porsche|ferrari|nightsky|mercury|corsair|gt\b|turbo|race|luxury|limo/.test(hay)) return "car_coupe";
    return "car_sedan";
  }

  /**
   * Renderar komplett modulär CAD-ritning (920x220) för ett fordon eller en drönare.
   */
  function renderModularVehicle(name, key, mfrKey, pal, meta) {
    const h = hashStr(name || key || "vehicle");
    const hull = resolveHullClass(name, meta?.category, key);
    const code = makeModelCode(name);
    const wheelStyle = h % 3;
    const hasSpoiler = (h >> 2) % 2 === 0;
    const hasRoofRack = (h >> 3) % 2 === 0;
    const hasVents = (h >> 4) % 2 === 0;
    const bodyVal = Number(meta?.body || 0);
    const isHeavy = bodyVal >= 14;

    let svg = "";
    let bounds = { left: 260, right: 660, top: 56, bottom: 174 };
    let modAnchors = { turret: [460, 62], armor: [450, 118], powertrain: [340, 134], sensor: [590, 86] };

    if (hull === "bike_sport" || hull === "bike_cruiser") {
      const isCruiser = hull === "bike_cruiser";
      const fWx = isCruiser ? 578 : 562;
      const rWx = isCruiser ? 336 : 350;
      const wy = 148;
      bounds = { left: rWx - 34, right: fWx + 34, top: 68, bottom: 180 };
      modAnchors = { turret: [515, 86], armor: [456, 114], powertrain: [435, 144], sensor: [555, 92] };
      svg = `<g data-swn-modular-vehicle="${hull}">
        ${drawWheel(rWx, wy, 30, wheelStyle, pal)}
        ${drawWheel(fWx, wy, 29, wheelStyle, pal)}
        <!-- Ram, svingarm & gaffel -->
        <path d="M ${rWx} ${wy} L 424 140 L 478 106 L 522 86 L ${fWx} ${wy}" fill="none" stroke="${pal.outer}" stroke-width="2.4" stroke-linejoin="round" />
        <!-- Kåpa / bränsletank / sadel -->
        <path d="${isCruiser
          ? `M 340 122 L 386 116 L 418 128 L 462 104 L 516 96 L 542 114 L 520 132 L 420 144 L 352 134 Z`
          : `M 334 106 L 392 114 L 424 118 L 468 92 L 538 90 L 568 118 L 542 136 L 426 144 L 366 126 Z`}"
          fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" stroke-linejoin="round" />
        <!-- Vindruta / kåpglas -->
        <path d="M ${isCruiser ? "504 94 L 526 72 L 534 78 L 518 98" : "496 90 L 524 72 L 548 88 L 536 94"} Z" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.3" />
        <!-- Motorblock & avgasrör -->
        <rect x="418" y="122" width="54" height="24" rx="4" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1.2" />
        <path d="M 326 142 L 418 144 L 418 150 L 326 150 Z" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1.1" />
        <text x="466" y="114" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">${code}</text>
      </g>`;
    } else if (hull === "car_coupe" || hull === "car_sedan") {
      const isCoupe = hull === "car_coupe";
      const roofY = isCoupe ? 72 : 64;
      const bodyTop = isCoupe ? 104 : 98;
      bounds = { left: 248, right: 672, top: roofY - 4, bottom: 174 };
      modAnchors = { turret: [452, roofY], armor: [460, 124], powertrain: [576, 128], sensor: [648, 114] };
      svg = `<g data-swn-modular-vehicle="${hull}">
        <!-- Kaross -->
        <path d="${isCoupe
          ? `M 254 148 L 260 112 L 296 102 L 368 ${roofY} L 494 ${roofY} L 560 100 L 652 108 L 668 128 L 664 150 L 254 150 Z`
          : `M 254 148 L 258 106 L 314 98 L 358 ${roofY} L 516 ${roofY} L 564 98 L 652 106 L 668 126 L 666 150 L 254 150 Z`}"
          fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
        <!-- Rutor & kupé -->
        <path d="M 326 100 L 368 ${roofY + 7} L 498 ${roofY + 7} L 552 100 Z" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.3" />
        <line x1="436" y1="${roofY + 7}" x2="432" y2="100" stroke="${pal.outer}" stroke-width="1.8" />
        ${!isCoupe ? `<line x1="494" y1="${roofY + 7}" x2="498" y2="100" stroke="${pal.outer}" stroke-width="1.5" />` : ""}
        <!-- Dörrlinjer, sidokjol & lyktor -->
        <line x1="274" y1="${bodyTop + 20}" x2="646" y2="${bodyTop + 20}" stroke="${pal.panel}" stroke-width="1" stroke-dasharray="6 3" />
        <rect x="646" y="114" width="16" height="8" rx="2" fill="${pal.accent}" opacity="0.85" />
        <rect x="258" y="112" width="12" height="10" rx="2" fill="${pal.accent}" opacity="0.55" />
        ${isCoupe && hasSpoiler ? `<path d="M 252 104 L 274 104 L 266 90 L 246 92 Z" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.2" />` : ""}
        ${hasVents ? `<path d="M 568 118 h 22 m -22 5 h 18" stroke="${pal.panel}" stroke-width="1.2" />` : ""}
        ${drawWheel(336, 150, 24, wheelStyle, pal)}
        ${drawWheel(586, 150, 24, wheelStyle, pal)}
        <text x="462" y="132" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700">${code}</text>
      </g>`;
    } else if (hull === "truck_pickup" || hull === "truck_van" || hull === "truck_heavy") {
      const isHeavyHull = hull === "truck_heavy";
      const isVan = hull === "truck_van";
      bounds = { left: 232, right: 688, top: 52, bottom: 176 };
      modAnchors = { turret: [446, 56], armor: [452, 114], powertrain: [596, 124], sensor: [668, 96] };
      svg = `<g data-swn-modular-vehicle="${hull}">
        ${isVan ? `
          <path d="M 244 150 L 244 62 L 574 62 L 626 98 L 672 106 L 678 150 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2.1" stroke-linejoin="round" />
          <path d="M 526 70 L 572 70 L 616 100 L 526 100 Z" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.4" />
          <rect x="262" y="76" width="246" height="44" rx="4" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1.2" />
          ${hasRoofRack ? `<path d="M 264 62 V 54 H 556 V 62 M 340 54 V 62 M 448 54 V 62" fill="none" stroke="${pal.panel}" stroke-width="1.2" />` : ""}
        ` : (isHeavyHull ? `
          <path d="M 238 148 L 248 76 L 544 76 L 610 92 L 682 116 L 674 148 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2.2" stroke-linejoin="round" />
          <!-- Sluttande frontpansar + taklucka/tornring -->
          <rect x="378" y="56" width="112" height="20" rx="3" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.5" />
          <path d="M 548 86 L 598 96 L 594 112 L 548 112 Z" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.4" />
          <path d="M 264 94 H 524 M 264 116 H 524 M 332 76 V 134 M 446 76 V 134" stroke="${pal.panel}" stroke-width="1.1" />
        ` : `
          <path d="M 244 148 L 244 102 L 424 102 L 434 62 L 552 62 L 588 98 L 672 106 L 676 148 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
          <path d="M 446 70 L 546 70 L 578 100 L 446 100 Z" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.3" />
          <line x1="252" y1="112" x2="418" y2="112" stroke="${pal.panel}" stroke-width="1.2" />
          <path d="M 418 102 L 402 68 L 432 68" fill="none" stroke="${pal.accent}" stroke-width="1.6" />
        `)}
        ${isHeavyHull || isHeavy
          ? `${drawWheel(304, 152, 24, 1, pal)}${drawWheel(386, 152, 24, 1, pal)}${drawWheel(594, 152, 24, 1, pal)}`
          : `${drawWheel(322, 152, 25, wheelStyle, pal)}${drawWheel(596, 152, 25, wheelStyle, pal)}`}
        <text x="412" y="128" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700">${code}</text>
      </g>`;
    } else if (hull === "boat_speed" || hull === "submarine") {
      const isSub = hull === "submarine";
      bounds = { left: 236, right: 684, top: 64, bottom: 168 };
      modAnchors = { turret: [460, 74], armor: [446, 122], powertrain: [272, 132], sensor: [536, 82] };
      svg = `<g data-swn-modular-vehicle="${hull}">
        ${isSub ? `
          <path d="M 252 128 C 252 94, 650 92, 678 128 C 650 164, 252 162, 252 128 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2.1" />
          <path d="M 426 96 L 440 66 L 512 66 L 526 96 Z" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.6" />
          <line x1="476" y1="66" x2="476" y2="52" stroke="${pal.teal}" stroke-width="1.8" />
          <path d="M 238 112 L 260 128 L 238 144 Z" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.3" />
          <line x1="306" y1="128" x2="626" y2="128" stroke="${pal.panel}" stroke-width="1.1" stroke-dasharray="8 4" />
        ` : `
          <path d="M 244 128 L 626 128 L 680 108 L 642 152 L 258 152 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
          <path d="M 358 128 L 414 88 L 538 88 L 594 128 Z" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.4" />
          <line x1="252" y1="142" x2="648" y2="142" stroke="${pal.teal}" stroke-width="1.1" stroke-dasharray="8 5" />
          <rect x="236" y="132" width="14" height="18" rx="2" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.2" />
        `}
        <text x="462" y="134" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700">${code}</text>
      </g>`;
    } else if (hull === "aircraft_jet" || hull === "aircraft_vtol" || hull === "rotorcraft") {
      bounds = { left: 226, right: 694, top: 44, bottom: 174 };
      modAnchors = { turret: [478, 138], armor: [460, 108], powertrain: [332, 108], sensor: [646, 114] };
      svg = `<g data-swn-modular-vehicle="${hull}">
        ${hull === "rotorcraft" ? `
          <!-- Huvudrotor & rotoraxel -->
          <line x1="286" y1="54" x2="642" y2="54" stroke="${pal.teal}" stroke-width="2.2" />
          <rect x="458" y="54" width="12" height="22" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.4" />
          <!-- Helikopterkropp + stjärtbom -->
          <path d="M 244 98 L 392 98 L 424 76 L 548 78 L 626 112 L 604 134 L 408 134 L 382 114 L 244 108 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
          <path d="M 526 84 L 610 112 L 546 118 L 526 106 Z" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.4" />
          <circle cx="244" cy="100" r="16" fill="none" stroke="${pal.accent}" stroke-width="1.4" stroke-dasharray="4 3" />
          <!-- Landningsmedar -->
          <path d="M 424 134 L 414 158 M 546 134 L 556 158 M 388 158 H 584 L 598 150" fill="none" stroke="${pal.panel}" stroke-width="2" />
        ` : (hull === "aircraft_vtol" ? `
          <!-- VTOL / Tilt-rotor / T-Bird -->
          <path d="M 242 126 L 310 86 L 542 82 L 664 114 L 634 140 L 266 140 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
          <path d="M 538 88 L 636 112 L 560 118 L 538 106 Z" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.4" />
          <!-- Tilt-naceller -->
          <rect x="382" y="64" width="54" height="22" rx="6" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.5" />
          <line x1="364" y1="58" x2="454" y2="58" stroke="${pal.teal}" stroke-width="2" />
          <path d="M 246 86 L 284 54 L 312 86 Z" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.5" />
        ` : `
          <!-- Fixed-Wing Jet -->
          <path d="M 234 118 L 326 104 L 584 100 L 686 118 L 584 132 L 326 130 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
          <path d="M 382 104 L 462 56 L 516 100" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.6" />
          <path d="M 382 130 L 462 172 L 516 132" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.6" />
          <path d="M 538 102 C 562 88, 608 92, 628 108 L 538 112 Z" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.4" />
          <path d="M 246 110 L 284 68 L 316 106 Z" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.5" />
        `)}
        <text x="466" y="122" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700">${code}</text>
      </g>`;
    } else if (hull === "drone_anthro") {
      bounds = { left: 374, right: 546, top: 24, bottom: 196 };
      modAnchors = { turret: [518, 86], armor: [460, 88], powertrain: [460, 148], sensor: [460, 38] };
      svg = `<g data-swn-modular-vehicle="drone_anthro">
        <!-- Huvud + sensorvisir -->
        <polygon points="444,28 476,28 484,48 474,56 446,56 436,48" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.8" />
        <rect x="444" y="38" width="32" height="7" rx="2" fill="${pal.teal}" opacity="0.85" />
        <!-- Torso & axelpaneler -->
        <polygon points="420,62 500,62 490,118 430,118" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" />
        <rect x="438" y="74" width="44" height="24" rx="3" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1.2" />
        <!-- Artikulerade armar -->
        <path d="M 420 68 L 390 88 L 382 132 M 500 68 L 530 88 L 538 132" fill="none" stroke="${pal.outer}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="420" cy="68" r="6" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.3" />
        <circle cx="500" cy="68" r="6" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.3" />
        <!-- Ben & fotplattor -->
        <path d="M 442 118 L 434 156 L 438 190 H 422 M 478 118 L 486 156 L 482 190 H 498" fill="none" stroke="${pal.outer}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" />
        <text x="460" y="90" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
      </g>`;
    } else if (hull === "drone_missile") {
      bounds = { left: 266, right: 654, top: 74, bottom: 146 };
      modAnchors = { turret: [460, 86], armor: [456, 110], powertrain: [286, 110], sensor: [634, 110] };
      svg = `<g data-swn-modular-vehicle="drone_missile">
        <path d="M 274 98 L 598 98 L 650 110 L 598 122 L 274 122 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" />
        <path d="M 424 98 L 468 74 L 496 98 M 424 122 L 468 146 L 496 122" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.5" />
        <path d="M 274 98 L 296 80 L 314 98 M 274 122 L 296 140 L 314 122" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.3" />
        <circle cx="628" cy="110" r="6" fill="${pal.teal}" opacity="0.8" />
        <text x="458" y="114" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700">${code}</text>
      </g>`;
    } else if (hull === "drone_ground") {
      bounds = { left: 292, right: 628, top: 58, bottom: 174 };
      modAnchors = { turret: [462, 66], armor: [460, 116], powertrain: [360, 152], sensor: [568, 102] };
      svg = `<g data-swn-modular-vehicle="drone_ground">
        <!-- Taktiskt band- / hjulunderrede -->
        <rect x="304" y="132" width="312" height="36" rx="18" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2.2" />
        ${drawWheel(336, 150, 14, 1, pal)}
        ${drawWheel(418, 150, 14, 1, pal)}
        ${drawWheel(502, 150, 14, 1, pal)}
        ${drawWheel(584, 150, 14, 1, pal)}
        <!-- Bepansrat drönarskrov + vapentorn -->
        <polygon points="328,132 356,94 568,94 606,132" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" />
        <rect x="412" y="64" width="102" height="30" rx="5" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.6" />
        <line x1="514" y1="78" x2="594" y2="78" stroke="${pal.outer}" stroke-width="4" stroke-linecap="round" />
        <rect x="550" y="102" width="26" height="9" rx="2" fill="${pal.teal}" opacity="0.85" />
        <text x="462" y="118" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700">${code}</text>
      </g>`;
    } else {
      // drone_rotor eller drone_micro
      const isMicro = hull === "drone_micro";
      const span = isMicro ? 110 : 175;
      bounds = { left: 460 - span, right: 460 + span, top: 58, bottom: 168 };
      modAnchors = { turret: [460, 138], armor: [460, 102], powertrain: [460 - span + 26, 76], sensor: [460 + 36, 118] };
      svg = `<g data-swn-modular-vehicle="${hull}">
        <!-- Rotorblad & bärarmar -->
        <line x1="${460 - span}" y1="70" x2="${460 - span + 86}" y2="70" stroke="${pal.teal}" stroke-width="2.2" />
        <line x1="${460 + span - 86}" y1="70" x2="${460 + span}" y2="70" stroke="${pal.teal}" stroke-width="2.2" />
        <path d="M ${460 - span + 43} 70 V 92 H ${460 + span - 43} V 70" fill="none" stroke="${pal.outer}" stroke-width="2" />
        <!-- Centralt drönarskrov + gimbal-kapsel -->
        <polygon points="416,86 504,86 520,108 498,124 422,124 400,108" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" />
        <circle cx="460" cy="136" r="${isMicro ? 12 : 16}" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.5" />
        <circle cx="466" cy="136" r="${isMicro ? 4 : 6}" fill="${pal.teal}" opacity="0.88" />
        ${!isMicro ? `<path d="M 418 124 L 392 160 H 432 M 502 124 L 528 160 H 488" fill="none" stroke="${pal.panel}" stroke-width="2" />` : ""}
        <text x="460" y="109" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">${code}</text>
      </g>`;
    }

    return { svg, hullClass: hull, bounds, modAnchors };
  }

  return {
    resolveHullClass,
    renderModularVehicle
  };
})();
