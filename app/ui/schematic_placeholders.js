// @ts-check
/**
 * SIXTH WORLD NEXUS UI - MOD WORKBENCH PLACEHOLDER SCHEMATICS (SVG)
 * Genererar taktiska wireframe-platshållare (920x220) för varje DB-kategori:
 * - 10 vapentyper (Pistol, SMG, Rifle, Shotgun, Sniper, Heavy/LMG, Launcher, Bow/Crossbow, Blade, Club)
 * - 12 fordons- & drönartyper (Bike, Car, Truck/Van, Boat, Submarine, Aircraft/VTOL, Rotorcraft,
 *   Micro/Mini Drone, Rotor Drone, Tracked Ground Drone, Anthro Drone, Missile Drone)
 * - 7 elektronik- & utrustningstyper (Vision, Audio, Commlink, Cyberdeck, RCC, Sensor, Generic)
 * - 4 cyberware-/implantattyper (Cyberlimb, Eyeware, Earware, Core Implant)
 * 100% offline (file:///), noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5Schematics = (function() {
  /** @type {Record<string, string>} */
  const WEAPON_CATEGORY_MAP = {
    "Holdouts": "holdout",
    "Light Pistols": "pistol",
    "Heavy Pistols": "pistol",
    "Machine Pistols": "machine_pistol",
    "Tasers": "taser",
    "Submachine Guns": "smg",
    "Carbines": "carbine",
    "Assault Rifles": "rifle",
    "Sporting Rifles": "rifle",
    "Laser Weapons": "bullpup",
    "Exotic Ranged Weapons": "rifle",
    "Shotguns": "shotgun",
    "Sniper Rifles": "sniper",
    "Light Machine Guns": "heavy",
    "Medium Machine Guns": "heavy",
    "Heavy Machine Guns": "heavy",
    "Assault Cannons": "assault_cannon",
    "Missile Launchers": "launcher",
    "Grenade Launchers": "launcher",
    "Flamethrowers": "launcher",
    "Underbarrel Weapons": "launcher",
    "Bows": "bow",
    "Crossbows": "bow",
    "Blades": "blade",
    "Cyberweapon": "blade",
    "Bio-Weapon": "blade",
    "Clubs": "club",
    "Exotic Melee Weapons": "club",
    "Improvised Weapons": "club",
    "Unarmed": "club"
  };

  /** @type {Record<string, string>} */
  const VEHICLE_CATEGORY_MAP = {
    "Bikes": "bike",
    "Cars": "car",
    "Trucks": "truck",
    "Corpsec/Police/Military": "truck",
    "Municipal/Construction": "truck",
    "Boats": "boat",
    "Hovercraft": "boat",
    "Submarines": "submarine",
    "Fixed-Wing Aircraft": "aircraft",
    "VTOL/VSTOL": "aircraft",
    "LTAV": "aircraft",
    "Rotorcraft": "rotorcraft",
    "Drones: Micro": "drone_micro",
    "Drones: Mini": "drone_micro",
    "Drones: Small": "drone_rotor",
    "Drones: Medium": "drone_rotor",
    "Drones: Large": "drone_ground",
    "Drones: Huge": "drone_ground",
    "Drones: Anthro": "drone_anthro",
    "Drones: Missile": "drone_missile"
  };

  /** @type {Record<string, string>} */
  const GEAR_CATEGORY_MAP = {
    "Vision Devices": "vision",
    "Audio Devices": "audio",
    "Commlinks": "commlink",
    "Cyberdecks": "cyberdeck",
    "Cyberterminals": "cyberdeck",
    "Rigger Command Consoles": "rcc",
    "Sensor Housings": "sensor",
    "Sensors": "sensor",
    "Communications and Countermeasures": "sensor",
    "Security Devices": "sensor"
  };

  /** @type {Record<string, string>} */
  const AUG_CATEGORY_MAP = {
    "Cyberlimb": "cyberlimb",
    "Eyeware": "eyeware",
    "Earware": "earware"
  };

  /** @type {Record<string, string>} */
  const ARMOR_CATEGORY_MAP = {
    "Clothing": "armor_light",
    "Fashion": "armor_light",
    "High-Fashion Armor Clothing": "armor_light",
    "Armor": "armor_tactical",
    "Cloaks": "armor_tactical",
    "Full Body Armor": "armor_heavy",
    "Specialty Armor": "armor_heavy",
    "Military Armor": "armor_heavy",
    "Helmets": "armor_helmet_shield",
    "Shields": "armor_helmet_shield"
  };

  /**
   * Löser ut rätt platshållarnyckel direkt från DB-kategorin.
   * @param {string} type
   * @param {string} [category]
   * @param {boolean} [isMelee]
   * @param {string} [itemName]
   * @returns {string}
   */
  function resolveKey(type, category, isMelee, itemName) {
    const cat = String(category || "").trim();
    const nm = String(itemName || "").toLowerCase();
    if (type === "weapon") {
      if (!isMelee) {
        if (/revolver|warhawk|lemat|python|taurus|single[- ]?action|deputy/i.test(nm)) return "revolver";
        if (/taser|shocker|pulsar|defiance ex/i.test(nm)) return "taser";
        if (/crusader|tmp|machine pistol/i.test(nm) || cat === "Machine Pistols") return "machine_pistol";
        if (/cannon|panther|krime cannon/i.test(nm)) return "assault_cannon";
        if (/bullpup|raiden|steyr|famas|fn\s+har|aug/i.test(nm)) return "bullpup";
        if (/derringer|palm pistol|hold-?out/i.test(nm)) return "holdout";
      }
      if (WEAPON_CATEGORY_MAP[cat]) return WEAPON_CATEGORY_MAP[cat];
      return isMelee ? "blade" : "rifle";
    }
    if (type === "vehicle") {
      return VEHICLE_CATEGORY_MAP[cat] || "car";
    }
    if (type === "armor") {
      if (ARMOR_CATEGORY_MAP[cat]) return ARMOR_CATEGORY_MAP[cat];
      if (/helmet|mask|shield/i.test(nm)) return "armor_helmet_shield";
      if (/full body|mil-?spec|riot|swat|hardened/i.test(nm)) return "armor_heavy";
      if (/actioneer|berwick|suit|coat|clothing|zo[eé]|mortimer|armant/i.test(nm)) return "armor_light";
      return "armor_tactical";
    }
    if (type === "gear") {
      return GEAR_CATEGORY_MAP[cat] || "gear_generic";
    }
    if (type === "aug") {
      return AUG_CATEGORY_MAP[cat] || "implant_core";
    }
    return "gear_generic";
  }

  /**
   * @param {string} type
   * @param {{ name?: string, category?: string, isMelee?: boolean }} [meta]
   * @returns {{ key: string, label: string, silhouette: string, anchors: Array<{ id: string, cx: number, cy: number, x2: number, y2: number, x3: number, tx: number, ty: number }> }}
   */
  function getPlaceholder(type, meta) {
    const m = meta || {};
    const key = resolveKey(type, m.category, m.isMelee, m.name);

    const DEFAULT_WEAPON_ANCHORS = [
      { id: "Top",      cx: 410, cy: 88,  x2: 435, y2: 36,  x3: 560, tx: 442, ty: 31 },
      { id: "Barrel",   cx: 740, cy: 109, x2: 775, y2: 50,  x3: 895, tx: 780, ty: 44 },
      { id: "Under",    cx: 575, cy: 126, x2: 605, y2: 178, x3: 740, tx: 612, ty: 172 },
      { id: "Side",     cx: 540, cy: 108, x2: 575, y2: 54,  x3: 700, tx: 582, ty: 48 },
      { id: "Stock",    cx: 205, cy: 118, x2: 165, y2: 50,  x3: 32,  tx: 36,  ty: 44 },
      { id: "Internal", cx: 350, cy: 112, x2: 245, y2: 184, x3: 46,  tx: 52,  ty: 178 }
    ];

    const DEFAULT_VEHICLE_ANCHORS = [
      { id: "Powertrain",      cx: 350, cy: 132, x2: 205, y2: 184, x3: 24,  tx: 28,  ty: 178 },
      { id: "Protection",      cx: 455, cy: 118, x2: 205, y2: 112, x3: 24,  tx: 28,  ty: 106 },
      { id: "Weapons",         cx: 460, cy: 68,  x2: 225, y2: 40,  x3: 24,  tx: 28,  ty: 34  },
      { id: "Body",            cx: 565, cy: 112, x2: 715, y2: 112, x3: 896, tx: 722, ty: 106 },
      { id: "Electromagnetic", cx: 615, cy: 92,  x2: 715, y2: 40,  x3: 896, tx: 722, ty: 34  },
      { id: "Cosmetic",        cx: 580, cy: 144, x2: 715, y2: 184, x3: 896, tx: 722, ty: 178 }
    ];

    /** @type {Record<string, { label: string, silhouette: string, anchors?: Array<any> }>} */
    const TEMPLATES = {
      // === VAPENTYPER (TONAL TACTICAL CAD) ===
      holdout: {
        label: "HOLDOUT / DERRINGER",
        silhouette: `
          <polygon points="530,84 538,79 542,84" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.2" />
          <path d="M 392 84 L 542 84 Q 554 84 554 95 L 554 106 Q 550 114 540 114 L 446 114 L 432 160 L 392 160 L 404 116 Q 402 110 386 108 L 386 92 Q 388 84 392 84 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M 398 89 L 540 89 Q 548 92 548 99 L 544 105 L 396 105 Z" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <polygon points="468,90 502,90 498,98 464,98" fill="#0d1118" stroke="#7ad4e6" stroke-width="1" />
          <polygon points="508,99 532,99 528,103 504,103" fill="#F0C06E" />
          <g stroke="#7ad4e6" stroke-width="1">
            <line x1="408" y1="90" x2="404" y2="103" /><line x1="416" y1="90" x2="412" y2="103" /><line x1="424" y1="90" x2="420" y2="103" />
          </g>
          <path d="M 446 114 L 488 114 Q 484 134 456 134 L 440 134" fill="none" stroke="#7ad4e6" stroke-width="1.5" />
          <path d="M 464 114 Q 458 122 462 128" fill="none" stroke="#F0C06E" stroke-width="1.3" />
          <polygon points="404,120 432,120 424,154 398,154" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <g stroke="rgba(122,212,230,0.45)" stroke-width="0.85">
            <line x1="402" y1="128" x2="426" y2="138" /><line x1="428" y1="128" x2="400" y2="138" />
            <line x1="400" y1="140" x2="422" y2="150" /><line x1="424" y1="140" x2="398" y2="150" />
          </g>
        `,
        anchors: [
          { id: "Top",      cx: 468, cy: 84,  x2: 488, y2: 36,  x3: 620, tx: 495, ty: 30 },
          { id: "Barrel",   cx: 550, cy: 96,  x2: 635, y2: 52,  x3: 880, tx: 642, ty: 46 },
          { id: "Under",    cx: 506, cy: 114, x2: 556, y2: 176, x3: 750, tx: 564, ty: 170 },
          { id: "Side",     cx: 494, cy: 98,  x2: 635, y2: 112, x3: 880, tx: 642, ty: 106 },
          { id: "Stock",    cx: 392, cy: 112, x2: 245, y2: 52,  x3: 32,  tx: 36,  ty: 46 },
          { id: "Internal", cx: 414, cy: 140, x2: 245, y2: 184, x3: 46,  tx: 52,  ty: 178 }
        ]
      },
      revolver: {
        label: "REVOLVER",
        silhouette: `
          <!-- Referensklassad RUGER // REVOLVER: svängd hane, bågformad trumma, 5 parallelogram-ventiler, kryssräfflat kolvgrepp + skruvar -->
          <path d="M 388 84 Q 380 74 372 72 Q 382 70 396 82 Z" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.4" />
          <polygon points="604,80 612,72 622,72 626,80" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.3" />
          <!-- Revolverram + tung ventilerad pipmantel + rundat ergonomiskt grepp -->
          <path d="M 382 106 L 388 86 Q 394 74 416 74 L 502 74 L 512 80 L 624 80 L 634 88 L 634 104 L 622 108 L 512 108 L 502 120 L 424 120 Q 414 148 394 172 Q 372 178 354 166 Q 368 134 382 106 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <!-- Rundad 6-skotts trumma med bågändar & flöjtlinjer -->
          <path d="M 432 82 L 494 82 Q 502 98 494 114 L 432 114 Q 424 98 432 82 Z" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.5" />
          <line x1="438" y1="91" x2="488" y2="91" stroke="#7ad4e6" stroke-width="1.1" />
          <line x1="438" y1="105" x2="488" y2="105" stroke="#7ad4e6" stroke-width="1.1" />
          <!-- Pipmantelns 5 parallelogram-kylslitsar -->
          <rect x="514" y="84" width="98" height="18" rx="1" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <g fill="#0d1118" stroke="#7ad4e6" stroke-width="1">
            <polygon points="526,87 533,87 529,99 522,99" /><polygon points="542,87 549,87 545,99 538,99" />
            <polygon points="558,87 565,87 561,99 554,99" /><polygon points="574,87 581,87 577,99 570,99" />
            <polygon points="590,87 597,87 593,99 586,99" />
          </g>
          <!-- Utstötarstång / underlug -->
          <rect x="466" y="114" width="44" height="8" rx="1" fill="#1f2836" stroke="rgba(122,212,230,0.5)" stroke-width="1" />
          <!-- Svängd varbygel + svängd avtryckare -->
          <path d="M 430 120 L 478 120 Q 478 142 456 144 L 424 144" fill="none" stroke="#7ad4e6" stroke-width="1.6" />
          <path d="M 452 120 Q 444 130 452 138" fill="none" stroke="#7ad4e6" stroke-width="1.4" />
          <!-- Kryssräfflat grepp + 2 skruvhuvuden -->
          <path d="M 386 116 L 412 116 Q 402 146 388 166 Q 374 168 364 160 Q 376 138 386 116 Z" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <g stroke="rgba(122,212,230,0.45)" stroke-width="0.85">
            <line x1="382" y1="124" x2="404" y2="134" /><line x1="406" y1="124" x2="378" y2="134" />
            <line x1="376" y1="138" x2="398" y2="148" /><line x1="400" y1="138" x2="372" y2="148" />
            <line x1="370" y1="152" x2="390" y2="160" /><line x1="392" y1="152" x2="366" y2="160" />
          </g>
          <g stroke="#7ad4e6" stroke-width="0.9" fill="#0d1118">
            <circle cx="396" cy="122" r="3" /><line x1="394.5" y1="122" x2="397.5" y2="122" /><line x1="396" y1="120.5" x2="396" y2="123.5" />
            <circle cx="378" cy="158" r="3" /><line x1="376.5" y1="158" x2="379.5" y2="158" /><line x1="378" y1="156.5" x2="378" y2="159.5" />
          </g>
        `,
        anchors: [
          { id: "Top",      cx: 486, cy: 82,  x2: 506, y2: 36,  x3: 640, tx: 512, ty: 30 },
          { id: "Barrel",   cx: 628, cy: 92,  x2: 675, y2: 52,  x3: 880, tx: 682, ty: 46 },
          { id: "Under",    cx: 556, cy: 106, x2: 596, y2: 176, x3: 760, tx: 604, ty: 170 },
          { id: "Side",     cx: 536, cy: 94,  x2: 645, y2: 112, x3: 880, tx: 652, ty: 106 },
          { id: "Stock",    cx: 366, cy: 132, x2: 245, y2: 52,  x3: 32,  tx: 36,  ty: 46 },
          { id: "Internal", cx: 458, cy: 100, x2: 245, y2: 184, x3: 46,  tx: 52,  ty: 178 }
        ]
      },
      machine_pistol: {
        label: "MACHINE PISTOL",
        silhouette: `
          <polygon points="346,76 356,70 362,76" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.2" />
          <polygon points="582,76 590,71 594,76" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.2" />
          <path d="M 334 76 L 594 76 L 604 84 L 636 84 L 636 104 L 602 104 L 590 114 L 420 114 L 402 172 L 358 172 L 372 118 Q 372 114 334 114 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <line x1="342" y1="76" x2="588" y2="76" stroke="#5EEAD4" stroke-width="1.6" stroke-dasharray="5 3" />
          <rect x="346" y="84" width="238" height="20" rx="1" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <rect x="436" y="87" width="44" height="10" rx="1" fill="#18202c" stroke="rgba(122,212,230,0.5)" stroke-width="1" />
          <g stroke="#F0C06E" stroke-width="1.2">
            <line x1="612" y1="84" x2="612" y2="104" /><line x1="624" y1="84" x2="624" y2="104" />
          </g>
          <path d="M 412 114 L 452 114 L 446 132 L 408 132" fill="none" stroke="#7ad4e6" stroke-width="1.4" />
          <path d="M 432 114 Q 426 122 430 128" fill="none" stroke="#F0C06E" stroke-width="1.3" />
          <!-- Långt fram-magasin -->
          <path d="M 458 114 L 488 114 L 478 186 L 448 186 Z" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.6" />
          <line x1="472" y1="120" x2="464" y2="180" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
        `,
        anchors: [
          { id: "Top",      cx: 455, cy: 76,  x2: 475, y2: 36,  x3: 600, tx: 482, ty: 30 },
          { id: "Barrel",   cx: 634, cy: 94,  x2: 680, y2: 52,  x3: 880, tx: 688, ty: 46 },
          { id: "Under",    cx: 540, cy: 114, x2: 580, y2: 176, x3: 760, tx: 588, ty: 170 },
          { id: "Side",     cx: 520, cy: 96,  x2: 635, y2: 112, x3: 880, tx: 642, ty: 106 },
          { id: "Stock",    cx: 334, cy: 102, x2: 245, y2: 52,  x3: 32,  tx: 36,  ty: 46 },
          { id: "Internal", cx: 382, cy: 146, x2: 245, y2: 184, x3: 46,  tx: 52,  ty: 178 }
        ]
      },
      taser: {
        label: "TASER / STUNNER",
        silhouette: `
          <path d="M 366 78 L 552 78 L 574 88 L 574 114 L 548 118 L 446 118 L 428 172 L 382 172 L 396 122 Q 396 116 366 114 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <rect x="396" y="86" width="144" height="22" rx="3" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.2" />
          <line x1="414" y1="97" x2="524" y2="97" stroke="rgba(94,234,212,0.5)" stroke-width="1.1" stroke-dasharray="8 4" />
          <rect x="574" y="88" width="16" height="24" rx="1" fill="#1f2836" stroke="#F0C06E" stroke-width="1.3" />
          <line x1="590" y1="93" x2="614" y2="93" stroke="#5EEAD4" stroke-width="2" />
          <line x1="590" y1="107" x2="614" y2="107" stroke="#5EEAD4" stroke-width="2" />
          <polyline points="602,88 610,100 602,112" fill="none" stroke="#F0C06E" stroke-width="1.4" />
          <path d="M 442 118 L 490 118 L 484 138 L 436 138" fill="none" stroke="#7ad4e6" stroke-width="1.4" />
          <path d="M 464 118 Q 458 126 462 132" fill="none" stroke="#F0C06E" stroke-width="1.3" />
        `,
        anchors: [
          { id: "Top",      cx: 462, cy: 78,  x2: 482, y2: 36,  x3: 610, tx: 488, ty: 30 },
          { id: "Barrel",   cx: 608, cy: 100, x2: 655, y2: 52,  x3: 880, tx: 662, ty: 46 },
          { id: "Under",    cx: 516, cy: 118, x2: 566, y2: 176, x3: 750, tx: 574, ty: 170 },
          { id: "Side",     cx: 506, cy: 98,  x2: 635, y2: 112, x3: 880, tx: 642, ty: 106 },
          { id: "Stock",    cx: 366, cy: 102, x2: 245, y2: 52,  x3: 32,  tx: 36,  ty: 46 },
          { id: "Internal", cx: 410, cy: 146, x2: 245, y2: 184, x3: 46,  tx: 52,  ty: 178 }
        ]
      },
      carbine: {
        label: "TACTICAL CARBINE",
        silhouette: `
          <g data-swn-default-stock="true">
            <path d="M 196 96 L 314 88 L 314 118 L 204 136 L 196 128 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
            <polygon points="214,104 294,98 294,110 214,120" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
            <rect x="198" y="98" width="5" height="34" fill="#F0C06E" />
          </g>
          <g data-swn-default-barrel="true">
            <path d="M 624 94 L 672 94 L 676 90 L 690 90 L 690 108 L 676 108 L 672 104 L 624 104 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
            <line x1="680" y1="91" x2="680" y2="107" stroke="#F0C06E" stroke-width="1.2" />
            <polygon points="656,94 664,84 668,94" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.2" />
          </g>
          <!-- Referensklassad fräst karbinlåda + parallelogram-ventiler + skruvhuvuden + kryssräfflat grepp -->
          <path d="M 314 88 L 332 82 L 528 82 L 544 88 L 624 88 L 630 94 L 630 104 L 618 118 L 430 118 L 414 166 L 384 166 L 398 118 L 314 118 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M 324 92 L 336 88 L 524 88 L 538 93 L 618 93 L 622 98 L 614 112 L 324 112 Z" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <line x1="340" y1="82" x2="618" y2="82" stroke="#5EEAD4" stroke-width="1.8" stroke-dasharray="5 3" />
          <polygon points="434,88 486,88 482,98 430,98" fill="#0d1118" stroke="#7ad4e6" stroke-width="1.1" />
          <text x="438" y="108" fill="rgba(122,212,230,0.55)" font-family="JetBrains Mono, monospace" font-size="6.5" font-weight="700">CRB-09</text>
          <polygon points="494,102 522,102 518,107 490,107" fill="#F0C06E" />
          <g fill="#0d1118" stroke="#7ad4e6" stroke-width="1">
            <polygon points="546,95 552,95 549,109 543,109" /><polygon points="560,95 566,95 563,109 557,109" />
            <polygon points="574,95 580,95 577,109 571,109" /><polygon points="588,95 594,95 591,109 585,109" />
            <polygon points="602,95 608,95 605,109 599,109" />
          </g>
          <g stroke="#7ad4e6" stroke-width="0.9" fill="#0d1118">
            <circle cx="334" cy="100" r="2.8" /><line x1="332.6" y1="100" x2="335.4" y2="100" /><line x1="334" y1="98.6" x2="334" y2="101.4" />
            <circle cx="530" cy="100" r="2.8" /><line x1="528.6" y1="100" x2="531.4" y2="100" /><line x1="530" y1="98.6" x2="530" y2="101.4" />
          </g>
          <polygon points="398,122 420,122 408,160 388,160" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <g stroke="rgba(122,212,230,0.45)" stroke-width="0.85">
            <line x1="394" y1="130" x2="414" y2="140" /><line x1="416" y1="130" x2="392" y2="140" />
            <line x1="391" y1="144" x2="411" y2="154" /><line x1="413" y1="144" x2="389" y2="154" />
          </g>
          <path d="M 418 118 L 456 118 L 450 134 L 414 134" fill="none" stroke="#7ad4e6" stroke-width="1.5" />
          <path d="M 436 118 Q 430 125 434 130" fill="none" stroke="#F0C06E" stroke-width="1.3" />
          <path d="M 462 118 L 496 118 L 508 174 L 474 176 Z" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.6" />
          <line x1="476" y1="124" x2="486" y2="170" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <line x1="488" y1="124" x2="498" y2="170" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
        `,
        anchors: DEFAULT_WEAPON_ANCHORS
      },
      bullpup: {
        label: "BULLPUP RIFLE",
        silhouette: `
          <g data-swn-default-barrel="true">
            <path d="M 612 90 L 682 90 L 686 86 L 700 86 L 700 104 L 686 104 L 682 100 L 612 100 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
            <line x1="690" y1="87" x2="690" y2="103" stroke="#F0C06E" stroke-width="1.2" />
          </g>
          <path d="M 234 88 L 328 78 L 584 78 L 614 90 L 614 102 L 598 120 L 486 120 L 472 166 L 440 166 L 454 120 L 342 120 L 330 176 L 294 176 L 304 124 L 234 134 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M 248 94 L 332 84 L 580 84 L 604 94 L 594 114 L 248 124 Z" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <line x1="340" y1="78" x2="578" y2="78" stroke="#5EEAD4" stroke-width="1.8" stroke-dasharray="5 3" />
          <polygon points="348,88 398,88 394,98 344,98" fill="#0d1118" stroke="#7ad4e6" stroke-width="1.1" />
          <text x="352" y="110" fill="rgba(122,212,230,0.55)" font-family="JetBrains Mono, monospace" font-size="6.5" font-weight="700">BLP-88</text>
          <polygon points="416,104 452,104 448,109 412,109" fill="#F0C06E" />
          <g fill="#0d1118" stroke="#7ad4e6" stroke-width="1">
            <polygon points="520,90 526,90 523,106 517,106" /><polygon points="534,90 540,90 537,106 531,106" />
            <polygon points="548,90 554,90 551,106 545,106" /><polygon points="562,90 568,90 565,106 559,106" />
          </g>
          <rect x="236" y="90" width="5" height="42" fill="#F0C06E" />
          <path d="M 480 120 L 522 120 L 516 138 L 476 138" fill="none" stroke="#7ad4e6" stroke-width="1.5" />
          <path d="M 500 120 Q 494 128 498 134" fill="none" stroke="#F0C06E" stroke-width="1.3" />
          <line x1="310" y1="128" x2="304" y2="170" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <line x1="322" y1="128" x2="316" y2="170" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
        `,
        anchors: DEFAULT_WEAPON_ANCHORS
      },
      assault_cannon: {
        label: "ASSAULT CANNON",
        silhouette: `
          <g data-swn-default-stock="true">
            <path d="M 124 90 L 264 82 L 264 136 L 132 148 L 124 138 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="2" stroke-linejoin="round" />
            <rect x="148" y="102" width="96" height="22" rx="2" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
            <rect x="128" y="92" width="6" height="52" fill="#F0C06E" />
          </g>
          <!-- Referensklassad KRIME / ASSAULT CANNON: nitade stålplåtar, 3 orange snedstreck, 3 cirkulära pipportar -->
          <path d="M 264 82 L 288 74 L 554 74 L 574 84 L 744 84 L 786 78 L 796 86 L 796 118 L 786 126 L 744 118 L 574 120 L 554 136 L 336 136 L 320 178 L 284 178 L 298 136 L 264 136 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="2" stroke-linejoin="round" />
          <rect x="294" y="84" width="128" height="36" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.2" />
          <rect x="434" y="88" width="68" height="24" fill="#0d1118" stroke="#7ad4e6" stroke-width="1.2" />
          <!-- 3 kraftiga Krime-snedstreck i amber -->
          <g fill="#F0C06E">
            <polygon points="512,86 518,86 512,114 506,114" />
            <polygon points="524,86 530,86 524,114 518,114" />
            <polygon points="536,86 542,86 536,114 530,114" />
          </g>
          <!-- 3 cirkulära mynningsportar -->
          <circle cx="628" cy="102" r="9" fill="#0d1118" stroke="#7ad4e6" stroke-width="1.4" />
          <circle cx="668" cy="102" r="9" fill="#0d1118" stroke="#7ad4e6" stroke-width="1.4" />
          <circle cx="708" cy="102" r="9" fill="#0d1118" stroke="#7ad4e6" stroke-width="1.4" />
          <rect x="752" y="84" width="34" height="34" fill="#1f2836" stroke="#F0C06E" stroke-width="1.5" />
          <line x1="762" y1="86" x2="762" y2="116" stroke="#F0C06E" stroke-width="1.4" />
          <line x1="774" y1="86" x2="774" y2="116" stroke="#F0C06E" stroke-width="1.4" />
          <!-- Nitar + kryssräfflat grepp + varbygel -->
          <g fill="#7ad4e6">
            <circle cx="302" cy="92" r="2" /><circle cx="414" cy="92" r="2" />
            <circle cx="302" cy="112" r="2" /><circle cx="414" cy="112" r="2" />
          </g>
          <path d="M 332 136 L 378 136 L 372 154 L 328 154" fill="none" stroke="#7ad4e6" stroke-width="1.5" />
          <path d="M 352 136 Q 346 144 350 150" fill="none" stroke="#F0C06E" stroke-width="1.4" />
          <rect x="416" y="136" width="78" height="38" rx="2" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.5" />
          <polygon points="432,144 478,144 474,150 428,150" fill="#F0C06E" />
        `,
        anchors: DEFAULT_WEAPON_ANCHORS
      },
      pistol: {
        label: "PISTOL",
        silhouette: `
          <!-- Referensklassad COLT // 2066 CAD: rundad hane, 5 mantelräfflor, skruvhuvuden, beaver-tail, kryssräfflat grepp -->
          <ellipse cx="336" cy="84" rx="7" ry="5" transform="rotate(28 336 84)" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.4" />
          <rect x="354" y="70" width="12" height="6" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.2" />
          <polygon points="586,76 594,70 598,76" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.2" />
          <path d="M 344 76 L 598 76 L 598 82 L 608 82 L 608 96 L 598 96 L 598 102 L 586 114 L 494 114 L 482 106 L 424 106 L 410 176 L 354 176 L 372 114 Q 368 106 340 104 L 344 98 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <line x1="344" y1="100" x2="598" y2="100" stroke="#7ad4e6" stroke-width="1.3" />
          <polygon points="444,81 498,81 492,92 438,92" fill="#0d1118" stroke="#7ad4e6" stroke-width="1.1" />
          <g stroke="#7ad4e6" stroke-width="1.1">
            <line x1="364" y1="81" x2="358" y2="96" /><line x1="372" y1="81" x2="366" y2="96" />
            <line x1="380" y1="81" x2="374" y2="96" /><line x1="388" y1="81" x2="382" y2="96" />
            <line x1="396" y1="81" x2="390" y2="96" />
          </g>
          <g stroke="#7ad4e6" stroke-width="0.9" fill="#0d1118">
            <circle cx="352" cy="92" r="3" /><line x1="350.5" y1="92" x2="353.5" y2="92" /><line x1="352" y1="90.5" x2="352" y2="93.5" />
            <circle cx="586" cy="92" r="3" /><line x1="584.5" y1="92" x2="587.5" y2="92" /><line x1="586" y1="90.5" x2="586" y2="93.5" />
          </g>
          <rect x="498" y="104" width="84" height="7" rx="1" fill="#1f2836" stroke="rgba(122,212,230,0.5)" stroke-width="1" />
          <path d="M 424 106 L 490 106 Q 486 134 456 136 L 420 136" fill="none" stroke="#7ad4e6" stroke-width="1.6" />
          <path d="M 450 106 Q 442 118 450 128" fill="none" stroke="#7ad4e6" stroke-width="1.4" />
          <polygon points="376,116 406,116 394,170 362,170" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <g stroke="rgba(122,212,230,0.45)" stroke-width="0.85">
            <line x1="373" y1="126" x2="401" y2="136" /><line x1="403" y1="126" x2="371" y2="136" />
            <line x1="370" y1="140" x2="398" y2="150" /><line x1="400" y1="140" x2="368" y2="150" />
            <line x1="367" y1="154" x2="395" y2="164" /><line x1="397" y1="154" x2="365" y2="164" />
          </g>
          <g stroke="#7ad4e6" stroke-width="0.9" fill="#0d1118">
            <circle cx="390" cy="122" r="3" /><line x1="388.5" y1="122" x2="391.5" y2="122" /><line x1="390" y1="120.5" x2="390" y2="123.5" />
            <circle cx="378" cy="164" r="3" /><line x1="376.5" y1="164" x2="379.5" y2="164" /><line x1="378" y1="162.5" x2="378" y2="165.5" />
          </g>
        `,
        anchors: [
          { id: "Top",      cx: 455, cy: 76,  x2: 475, y2: 36,  x3: 600, tx: 482, ty: 30 },
          { id: "Barrel",   cx: 600, cy: 90,  x2: 650, y2: 52,  x3: 880, tx: 658, ty: 46 },
          { id: "Under",    cx: 540, cy: 112, x2: 580, y2: 176, x3: 760, tx: 588, ty: 170 },
          { id: "Side",     cx: 520, cy: 96,  x2: 635, y2: 112, x3: 880, tx: 642, ty: 106 },
          { id: "Stock",    cx: 344, cy: 120, x2: 245, y2: 52,  x3: 32,  tx: 36,  ty: 46 },
          { id: "Internal", cx: 382, cy: 146, x2: 245, y2: 184, x3: 46,  tx: 52,  ty: 178 }
        ]
      },
      smg: {
        label: "SMG / CARBINE",
        silhouette: `
          <g data-swn-default-stock="true">
            <rect x="216" y="92" width="16" height="34" rx="1" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.6" />
            <rect x="217" y="94" width="4" height="30" fill="#F0C06E" />
            <line x1="232" y1="98" x2="312" y2="94" stroke="#7ad4e6" stroke-width="2" />
            <line x1="232" y1="118" x2="312" y2="114" stroke="#7ad4e6" stroke-width="2" />
          </g>
          <g data-swn-default-barrel="true">
            <path d="M 612 96 L 660 96 L 660 110 L 612 110 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
            <circle cx="634" cy="103" r="3" fill="#0d1118" stroke="#F0C06E" stroke-width="1.1" />
            <circle cx="648" cy="103" r="3" fill="#0d1118" stroke="#F0C06E" stroke-width="1.1" />
          </g>
          <path d="M 312 86 L 524 84 L 612 90 L 616 96 L 616 110 L 606 120 L 444 120 L 428 166 L 398 166 L 410 120 L 312 120 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M 322 92 L 520 90 L 606 96 L 602 114 L 322 114 Z" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <line x1="326" y1="84" x2="594" y2="84" stroke="#5EEAD4" stroke-width="1.8" stroke-dasharray="5 3" />
          <polygon points="424,92 474,92 470,102 420,102" fill="#0d1118" stroke="#7ad4e6" stroke-width="1.1" />
          <text x="336" y="106" fill="rgba(122,212,230,0.55)" font-family="JetBrains Mono, monospace" font-size="6.5" font-weight="700">SMG-04</text>
          <polygon points="484,104 514,104 510,109 480,109" fill="#F0C06E" />
          <g fill="#0d1118" stroke="#7ad4e6" stroke-width="1">
            <polygon points="538,96 544,96 541,110 535,110" /><polygon points="552,96 558,96 555,110 549,110" />
            <polygon points="566,96 572,96 569,110 563,110" /><polygon points="580,96 586,96 583,110 577,110" />
          </g>
          <path d="M 432 120 L 462 120 L 456 136 L 426 136" fill="none" stroke="#7ad4e6" stroke-width="1.5" />
          <path d="M 446 120 Q 441 127 445 132" fill="none" stroke="#F0C06E" stroke-width="1.3" />
          <path d="M 464 120 L 494 120 Q 502 152 506 182 L 478 184 Q 472 154 464 120 Z" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.6" />
        `,
        anchors: [
          { id: "Top",      cx: 410, cy: 84,  x2: 435, y2: 36,  x3: 560, tx: 442, ty: 30 },
          { id: "Barrel",   cx: 654, cy: 104, x2: 710, y2: 52,  x3: 895, tx: 718, ty: 46 },
          { id: "Under",    cx: 554, cy: 120, x2: 605, y2: 178, x3: 750, tx: 612, ty: 172 },
          { id: "Side",     cx: 540, cy: 106, x2: 635, y2: 96,  x3: 895, tx: 642, ty: 90 },
          { id: "Stock",    cx: 235, cy: 112, x2: 165, y2: 52,  x3: 32,  tx: 36,  ty: 46 },
          { id: "Internal", cx: 365, cy: 112, x2: 245, y2: 184, x3: 46,  tx: 52,  ty: 178 }
        ]
      },
      rifle: {
        label: "ASSAULT RIFLE",
        silhouette: `
          <g data-swn-default-stock="true">
            <path d="M 164 100 L 308 88 L 308 118 L 172 142 L 162 134 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
            <polygon points="184,108 286,100 286,112 184,124" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
            <rect x="166" y="102" width="5" height="36" fill="#F0C06E" />
          </g>
          <g data-swn-default-barrel="true">
            <path d="M 654 96 L 728 96 L 732 92 L 748 92 L 748 110 L 732 110 L 728 106 L 654 106 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
            <line x1="738" y1="93" x2="738" y2="109" stroke="#F0C06E" stroke-width="1.2" />
            <polygon points="688,96 696,82 702,82 704,96" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.3" />
          </g>
          <path d="M 308 88 L 326 84 L 538 84 L 550 90 L 656 90 L 660 96 L 660 106 L 648 120 L 426 120 L 410 168 L 382 168 L 394 120 L 308 118 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M 318 92 L 332 89 L 534 89 L 548 95 L 650 95 L 644 114 L 318 114 Z" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <line x1="336" y1="84" x2="646" y2="84" stroke="#5EEAD4" stroke-width="1.8" stroke-dasharray="5 3" />
          <polygon points="424,92 476,92 472,102 420,102" fill="#0d1118" stroke="#7ad4e6" stroke-width="1.1" />
          <text x="332" y="106" fill="rgba(122,212,230,0.55)" font-family="JetBrains Mono, monospace" font-size="6.5" font-weight="700">RFL-75</text>
          <polygon points="486,104 520,104 516,109 482,109" fill="#F0C06E" />
          <g fill="#0d1118" stroke="#7ad4e6" stroke-width="1">
            <polygon points="558,97 564,97 561,111 555,111" /><polygon points="574,97 580,97 577,111 571,111" />
            <polygon points="590,97 596,97 593,111 587,111" /><polygon points="606,97 612,97 609,111 603,111" />
            <polygon points="622,97 628,97 625,111 619,111" />
          </g>
          <g stroke="#7ad4e6" stroke-width="0.9" fill="#0d1118">
            <circle cx="326" cy="102" r="2.8" /><line x1="324.6" y1="102" x2="327.4" y2="102" /><line x1="326" y1="100.6" x2="326" y2="103.4" />
            <circle cx="534" cy="102" r="2.8" /><line x1="532.6" y1="102" x2="535.4" y2="102" /><line x1="534" y1="100.6" x2="534" y2="103.4" />
          </g>
          <polygon points="394,124 416,124 404,162 384,162" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <g stroke="rgba(122,212,230,0.45)" stroke-width="0.85">
            <line x1="390" y1="132" x2="410" y2="142" /><line x1="412" y1="132" x2="388" y2="142" />
            <line x1="387" y1="146" x2="407" y2="156" /><line x1="409" y1="146" x2="385" y2="156" />
          </g>
          <path d="M 416 120 L 456 120 L 450 136 L 412 136" fill="none" stroke="#7ad4e6" stroke-width="1.5" />
          <path d="M 434 120 Q 428 128 432 132" fill="none" stroke="#F0C06E" stroke-width="1.3" />
          <path d="M 462 120 L 494 120 Q 508 152 516 178 L 484 182 Q 472 154 462 120 Z" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.6" />
          <line x1="478" y1="126" x2="496" y2="174" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
        `,
        anchors: DEFAULT_WEAPON_ANCHORS
      },
      shotgun: {
        label: "SHOTGUN",
        silhouette: `
          <g data-swn-default-stock="true">
            <path d="M 158 114 L 306 92 L 306 122 Q 284 120 264 128 L 166 152 L 154 142 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
            <line x1="164" y1="115" x2="170" y2="150" stroke="#F0C06E" stroke-width="1.4" />
          </g>
          <g data-swn-default-barrel="true">
            <path d="M 632 91 L 736 92 L 736 104 L 692 104 L 692 118 L 632 118 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
            <circle cx="728" cy="90" r="2.2" fill="#5EEAD4" />
          </g>
          <path d="M 306 92 L 488 88 L 634 91 L 634 118 L 488 118 L 424 122 L 306 122 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <rect x="318" y="96" width="156" height="16" rx="1" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <rect x="386" y="98" width="46" height="10" rx="1" fill="#18202c" stroke="rgba(122,212,230,0.5)" stroke-width="1" />
          <path d="M 342 122 L 386 122 L 380 138 L 336 138" fill="none" stroke="#7ad4e6" stroke-width="1.4" />
          <path d="M 362 122 Q 356 129 360 134" fill="none" stroke="#F0C06E" stroke-width="1.3" />
          <!-- Räfflat pumpgrepp -->
          <rect x="518" y="104" width="112" height="22" rx="3" fill="#1f2836" stroke="#F0C06E" stroke-width="1.4" />
          <g stroke="rgba(122,212,230,0.5)" stroke-width="1.1">
            <line x1="534" y1="106" x2="534" y2="124" /><line x1="550" y1="106" x2="550" y2="124" />
            <line x1="566" y1="106" x2="566" y2="124" /><line x1="582" y1="106" x2="582" y2="124" />
            <line x1="598" y1="106" x2="598" y2="124" /><line x1="614" y1="106" x2="614" y2="124" />
          </g>
        `,
        anchors: DEFAULT_WEAPON_ANCHORS
      },
      sniper: {
        label: "SNIPER RIFLE",
        silhouette: `
          <g data-swn-default-stock="true">
            <path d="M 124 102 L 278 90 L 278 120 L 222 126 L 136 144 L 124 134 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
            <rect x="164" y="84" width="80" height="8" rx="2" fill="#1f2836" stroke="#F0C06E" stroke-width="1.2" />
            <rect x="174" y="114" width="64" height="12" rx="2" fill="#0d1118" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
            <rect x="126" y="103" width="5" height="38" fill="#F0C06E" />
          </g>
          <g data-swn-default-barrel="true">
            <path d="M 624 92 L 766 92 L 772 86 L 798 86 L 798 106 L 772 106 L 766 102 L 624 102 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
            <line x1="779" y1="87" x2="779" y2="105" stroke="#F0C06E" stroke-width="1.4" />
            <line x1="789" y1="87" x2="789" y2="105" stroke="#F0C06E" stroke-width="1.4" />
          </g>
          <path d="M 278 90 L 302 86 L 510 86 L 526 92 L 626 92 L 626 102 L 526 106 L 508 118 L 392 118 L 376 164 L 348 164 L 362 118 L 278 120 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M 288 94 L 306 91 L 506 91 L 520 96 L 520 110 L 288 114 Z" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <line x1="310" y1="86" x2="504" y2="86" stroke="#5EEAD4" stroke-width="1.8" stroke-dasharray="5 3" />
          <polygon points="396,92 448,92 444,102 392,102" fill="#0d1118" stroke="#7ad4e6" stroke-width="1.1" />
          <text x="310" y="106" fill="rgba(122,212,230,0.55)" font-family="JetBrains Mono, monospace" font-size="6.5" font-weight="700">SNP-50</text>
          <polygon points="458,104 494,104 490,109 454,109" fill="#F0C06E" />
          <path d="M 382 118 L 418 118 L 414 134 L 378 134" fill="none" stroke="#7ad4e6" stroke-width="1.4" />
          <path d="M 398 118 Q 393 125 397 130" fill="none" stroke="#F0C06E" stroke-width="1.3" />
          <rect x="424" y="118" width="48" height="32" rx="1" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.5" />
          <line x1="440" y1="122" x2="440" y2="146" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <line x1="456" y1="122" x2="456" y2="146" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
        `,
        anchors: [
          { id: "Top",      cx: 400, cy: 84,  x2: 435, y2: 34,  x3: 560, tx: 442, ty: 28 },
          { id: "Barrel",   cx: 788, cy: 98,  x2: 805, y2: 50,  x3: 900, tx: 810, ty: 44 },
          { id: "Under",    cx: 590, cy: 114, x2: 635, y2: 178, x3: 775, tx: 642, ty: 172 },
          { id: "Side",     cx: 530, cy: 100, x2: 600, y2: 54,  x3: 730, tx: 608, ty: 48 },
          { id: "Stock",    cx: 182, cy: 112, x2: 150, y2: 50,  x3: 24,  tx: 28,  ty: 44 },
          { id: "Internal", cx: 340, cy: 110, x2: 245, y2: 184, x3: 46,  tx: 52,  ty: 178 }
        ]
      },
      heavy: {
        label: "HEAVY / MG",
        silhouette: `
          <g data-swn-default-stock="true">
            <path d="M 152 96 L 274 88 L 274 132 L 160 144 L 152 134 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
            <line x1="158" y1="98" x2="164" y2="142" stroke="#F0C06E" stroke-width="1.5" />
          </g>
          <path d="M 274 88 L 294 80 L 544 80 L 560 88 L 726 88 L 756 84 L 756 116 L 726 112 L 560 114 L 544 132 L 336 132 L 322 172 L 292 172 L 304 132 L 274 132 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polyline points="340,80 356,60 472,60 486,80" fill="none" stroke="#7ad4e6" stroke-width="1.8" />
          <rect x="304" y="88" width="230" height="34" rx="1" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <g stroke="rgba(122,212,230,0.5)" stroke-width="1.2">
            <line x1="576" y1="92" x2="576" y2="108" /><line x1="592" y1="92" x2="592" y2="108" />
            <line x1="608" y1="92" x2="608" y2="108" /><line x1="624" y1="92" x2="624" y2="108" />
            <line x1="640" y1="92" x2="640" y2="108" /><line x1="656" y1="92" x2="656" y2="108" />
          </g>
          <path d="M 332 132 L 372 132 L 368 148 L 328 148" fill="none" stroke="#7ad4e6" stroke-width="1.4" />
          <path d="M 350 132 Q 344 139 348 144" fill="none" stroke="#F0C06E" stroke-width="1.3" />
          <polygon points="402,132 492,132 486,178 408,178" fill="#1f2836" stroke="#F0C06E" stroke-width="1.5" />
          <line x1="416" y1="146" x2="478" y2="146" stroke="#F0C06E" stroke-width="1.2" stroke-dasharray="5 3" />
          <line x1="416" y1="160" x2="476" y2="160" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
        `,
        anchors: DEFAULT_WEAPON_ANCHORS
      },
      launcher: {
        label: "LAUNCHER / EXOTIC",
        silhouette: `
          <polygon points="184,78 214,84 706,84 734,76 742,84 742,134 734,142 706,132 214,132 184,138 176,130 176,86" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="224,92 696,92 696,124 224,124" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <polygon points="348,132 378,132 364,174 338,174" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.5" />
          <polygon points="528,132 554,132 548,168 524,168" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.5" />
          <circle cx="448" cy="108" r="18" fill="none" stroke="#F0C06E" stroke-width="1.3" stroke-dasharray="5 3" />
        `,
        anchors: DEFAULT_WEAPON_ANCHORS
      },
      bow: {
        label: "BOW / CROSSBOW",
        silhouette: `
          <path d="M 278 46 Q 478 64 644 46" fill="none" stroke="#7ad4e6" stroke-width="2.4" />
          <path d="M 278 174 Q 478 156 644 174" fill="none" stroke="#7ad4e6" stroke-width="2.4" />
          <line x1="278" y1="46" x2="278" y2="174" stroke="rgba(122,212,230,0.5)" stroke-width="1.2" stroke-dasharray="5 3" />
          <line x1="644" y1="46" x2="644" y2="174" stroke="rgba(122,212,230,0.5)" stroke-width="1.2" stroke-dasharray="5 3" />
          <polygon points="296,102 626,102 674,110 626,118 296,118" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="626,104 674,110 626,116" fill="#1f2836" stroke="#F0C06E" stroke-width="1.3" />
          <circle cx="460" cy="110" r="14" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.3" />
        `,
        anchors: DEFAULT_WEAPON_ANCHORS
      },
      blade: {
        label: "BLADE / MELEE",
        silhouette: `
          <polygon points="262,112 652,92 718,108 652,122 262,124" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <line x1="274" y1="112" x2="682" y2="108" stroke="#5EEAD4" stroke-width="1.1" stroke-dasharray="8 4" />
          <polygon points="236,88 262,92 262,140 236,144" fill="#1f2836" stroke="#F0C06E" stroke-width="1.5" />
          <polygon points="154,108 236,106 236,126 154,124" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.6" />
        `,
        anchors: [
          { id: "Internal", cx: 460, cy: 110, x2: 495, y2: 52, x3: 660, tx: 502, ty: 46 }
        ]
      },
      club: {
        label: "CLUB / IMPACT",
        silhouette: `
          <polygon points="204,104 344,100 356,94 676,90 688,100 688,122 676,132 356,128 344,122 204,118" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="612,92 676,92 676,130 612,130" fill="#1f2836" stroke="#F0C06E" stroke-width="1.4" />
          <line x1="364" y1="111" x2="604" y2="111" stroke="rgba(122,212,230,0.45)" stroke-width="1" stroke-dasharray="8 4" />
        `,
        anchors: [
          { id: "Internal", cx: 480, cy: 111, x2: 520, y2: 52, x3: 685, tx: 528, ty: 46 }
        ]
      },

      // === FORDON & DRÖNARE (TONAL TACTICAL CAD) ===
      bike: {
        label: "BIKE / SCOOTER",
        silhouette: `
          <path d="M 316 144 L 368 96 Q 408 88 456 96 L 516 84 L 564 76 L 594 102 L 606 144 L 516 144 L 434 144 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="396,100 504,92 544,114 426,132" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <line x1="528" y1="82" x2="598" y2="148" stroke="#F0C06E" stroke-width="1.8" />
          <line x1="518" y1="84" x2="554" y2="62" stroke="#7ad4e6" stroke-width="1.8" />
          <polygon points="564,76 594,94 584,102 558,86" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.2" />
          <circle cx="322" cy="148" r="28" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" />
          <circle cx="322" cy="148" r="14" fill="#1f2836" stroke="#F0C06E" stroke-width="1.2" />
          <circle cx="322" cy="148" r="4" fill="#5EEAD4" />
          <circle cx="598" cy="148" r="28" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" />
          <circle cx="598" cy="148" r="14" fill="#1f2836" stroke="#F0C06E" stroke-width="1.2" />
          <circle cx="598" cy="148" r="4" fill="#5EEAD4" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      car: {
        label: "CAR / SEDAN",
        silhouette: `
          <path d="M 232 118 L 262 104 L 348 100 L 402 70 L 540 70 L 604 100 L 688 108 L 696 128 L 684 148 L 236 148 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="408,76 534,76 584,102 368,102" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.3" />
          <line x1="470" y1="76" x2="470" y2="144" stroke="rgba(122,212,230,0.45)" stroke-width="1.1" />
          <line x1="252" y1="124" x2="674" y2="124" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <rect x="676" y="114" width="14" height="8" rx="1" fill="#1f2836" stroke="#F0C06E" stroke-width="1.2" />
          <rect x="480" y="110" width="12" height="3" rx="1" fill="#F0C06E" />
          <path d="M 300 148 A 32 32 0 0 1 364 148" fill="#0a0d14" stroke="#7ad4e6" stroke-width="1.3" />
          <path d="M 562 148 A 32 32 0 0 1 626 148" fill="#0a0d14" stroke="#7ad4e6" stroke-width="1.3" />
          <circle cx="332" cy="150" r="23" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" />
          <circle cx="332" cy="150" r="11" fill="#1f2836" stroke="#F0C06E" stroke-width="1.2" />
          <circle cx="594" cy="150" r="23" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" />
          <circle cx="594" cy="150" r="11" fill="#1f2836" stroke="#F0C06E" stroke-width="1.2" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      truck: {
        label: "TRUCK / VAN / ARMORED",
        silhouette: `
          <polygon points="228,148 228,58 574,58 624,90 692,100 692,148" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="246,72 524,72 524,130 246,130" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <polygon points="540,68 572,68 614,96 540,96" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.2" />
          <circle cx="328" cy="150" r="26" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" />
          <circle cx="328" cy="150" r="11" fill="none" stroke="#F0C06E" stroke-width="1.2" />
          <circle cx="598" cy="150" r="26" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" />
          <circle cx="598" cy="150" r="11" fill="none" stroke="#F0C06E" stroke-width="1.2" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      boat: {
        label: "WATERCRAFT / HOVERCRAFT",
        silhouette: `
          <polygon points="228,118 692,118 650,158 268,158" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="338,118 378,76 530,76 582,118" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.6" stroke-linejoin="round" />
          <polygon points="468,84 524,84 558,112 468,112" fill="#18202c" stroke="#5EEAD4" stroke-width="1.2" />
          <path d="M 220 168 Q 310 158 395 168 T 565 168 T 705 168" fill="none" stroke="rgba(122,212,230,0.45)" stroke-width="1.2" stroke-dasharray="8 4" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      submarine: {
        label: "SUBMARINE",
        silhouette: `
          <polygon points="256,104 330,90 618,90 688,114 688,136 618,156 330,156 256,142" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="416,90 432,54 504,54 518,90" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.6" />
          <line x1="466" y1="54" x2="466" y2="36" stroke="#5EEAD4" stroke-width="1.6" />
          <polygon points="256,108 224,94 224,152 256,138" fill="#1f2836" stroke="#F0C06E" stroke-width="1.4" />
          <line x1="304" y1="123" x2="646" y2="123" stroke="rgba(122,212,230,0.45)" stroke-width="1" stroke-dasharray="8 4" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      aircraft: {
        label: "AIRCRAFT / VTOL",
        silhouette: `
          <polygon points="228,116 318,94 636,94 712,116 636,134 318,134" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="244,94 276,54 322,54 306,94" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.5" />
          <polygon points="418,94 476,52 536,52 510,94" fill="#1f2836" stroke="rgba(122,212,230,0.55)" stroke-width="1.3" />
          <polygon points="418,134 476,172 536,172 510,134" fill="#1f2836" stroke="rgba(122,212,230,0.55)" stroke-width="1.3" />
          <polygon points="574,100 634,100 680,114 574,114" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.3" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      rotorcraft: {
        label: "ROTORCRAFT",
        silhouette: `
          <line x1="252" y1="54" x2="668" y2="54" stroke="#F0C06E" stroke-width="2.2" stroke-dasharray="16 6" />
          <rect x="458" y="54" width="14" height="28" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.4" />
          <polygon points="366,82 550,82 622,114 592,144 374,144" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="520,88 548,88 604,114 520,114" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.2" />
          <polygon points="244,108 374,102 374,126 244,120" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.5" />
          <circle cx="244" cy="114" r="16" fill="none" stroke="#F0C06E" stroke-width="1.4" stroke-dasharray="5 3" />
          <polyline points="404,144 388,168 576,168 558,144" fill="none" stroke="#7ad4e6" stroke-width="1.8" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      drone_micro: {
        label: "MICRO / MINI DRONE",
        silhouette: `
          <polygon points="416,96 504,96 522,114 504,132 416,132 398,114" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <circle cx="492" cy="114" r="9" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.4" />
          <line x1="340" y1="78" x2="416" y2="100" stroke="#7ad4e6" stroke-width="1.6" />
          <line x1="580" y1="78" x2="504" y2="100" stroke="#7ad4e6" stroke-width="1.6" />
          <line x1="340" y1="150" x2="416" y2="128" stroke="#7ad4e6" stroke-width="1.6" />
          <line x1="580" y1="150" x2="504" y2="128" stroke="#7ad4e6" stroke-width="1.6" />
          <ellipse cx="340" cy="78" rx="44" ry="9" fill="none" stroke="#F0C06E" stroke-width="1.3" stroke-dasharray="6 3" />
          <ellipse cx="580" cy="78" rx="44" ry="9" fill="none" stroke="#F0C06E" stroke-width="1.3" stroke-dasharray="6 3" />
          <ellipse cx="340" cy="150" rx="44" ry="9" fill="none" stroke="#F0C06E" stroke-width="1.3" stroke-dasharray="6 3" />
          <ellipse cx="580" cy="150" rx="44" ry="9" fill="none" stroke="#F0C06E" stroke-width="1.3" stroke-dasharray="6 3" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      drone_rotor: {
        label: "ROTOR DRONE",
        silhouette: `
          <line x1="258" y1="64" x2="662" y2="64" stroke="#F0C06E" stroke-width="2" stroke-dasharray="14 6" />
          <rect x="453" y="64" width="14" height="26" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.4" />
          <polygon points="368,90 552,90 580,116 544,140 376,140 340,116" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <circle cx="524" cy="116" r="11" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.4" />
          <polyline points="388,140 364,172 556,172 532,140" fill="none" stroke="#7ad4e6" stroke-width="1.6" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      drone_ground: {
        label: "COMBAT GROUND DRONE",
        silhouette: `
          <polygon points="312,126 346,84 574,84 608,126" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="414,62 506,62 518,84 402,84" fill="#1f2836" stroke="#F0C06E" stroke-width="1.4" />
          <rect x="294" y="126" width="332" height="40" rx="20" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.8" />
          <circle cx="330" cy="146" r="12" fill="none" stroke="#F0C06E" stroke-width="1.3" />
          <circle cx="395" cy="146" r="12" fill="none" stroke="rgba(122,212,230,0.5)" stroke-width="1.2" />
          <circle cx="460" cy="146" r="12" fill="none" stroke="rgba(122,212,230,0.5)" stroke-width="1.2" />
          <circle cx="525" cy="146" r="12" fill="none" stroke="rgba(122,212,230,0.5)" stroke-width="1.2" />
          <circle cx="590" cy="146" r="12" fill="none" stroke="#F0C06E" stroke-width="1.3" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      drone_anthro: {
        label: "ANTHRO DRONE",
        silhouette: `
          <polygon points="444,36 476,36 484,54 474,68 446,68 436,54" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.6" />
          <line x1="448" y1="52" x2="472" y2="52" stroke="#5EEAD4" stroke-width="1.6" />
          <polygon points="420,74 500,74 492,134 428,134" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polyline points="420,82 372,112 362,142" fill="none" stroke="#7ad4e6" stroke-width="2" />
          <polyline points="500,82 548,112 558,142" fill="none" stroke="#7ad4e6" stroke-width="2" />
          <polyline points="440,134 432,184 418,184" fill="none" stroke="#7ad4e6" stroke-width="2" />
          <polyline points="480,134 488,184 502,184" fill="none" stroke="#7ad4e6" stroke-width="2" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      drone_missile: {
        label: "MISSILE DRONE",
        silhouette: `
          <polygon points="244,98 620,98 702,114 620,130 244,130" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="254,98 220,66 286,66 306,98" fill="#1f2836" stroke="#F0C06E" stroke-width="1.4" />
          <polygon points="254,130 220,162 286,162 306,130" fill="#1f2836" stroke="#F0C06E" stroke-width="1.4" />
          <polygon points="444,98 476,72 516,72 496,98" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.3" />
          <polygon points="444,130 476,156 516,156 496,130" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.3" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },

      // === ELEKTRONIK & UTRUSTNING (TONAL TACTICAL CAD) ===
      vision: {
        label: "VISION / OPTICS",
        silhouette: `
          <polygon points="312,86 336,72 436,72 454,92 466,92 484,72 584,72 608,86 602,140 578,150 486,150 468,128 452,128 434,150 342,150 318,140" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <circle cx="386" cy="112" r="24" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.4" />
          <circle cx="534" cy="112" r="24" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.4" />
          <circle cx="386" cy="112" r="9" fill="none" stroke="#F0C06E" stroke-width="1.2" />
          <circle cx="534" cy="112" r="9" fill="none" stroke="#F0C06E" stroke-width="1.2" />
        `
      },
      audio: {
        label: "AUDIO DEVICE",
        silhouette: `
          <path d="M 358 118 C 358 52 562 52 562 118" fill="none" stroke="#7ad4e6" stroke-width="2.4" />
          <polygon points="336,102 372,96 378,154 342,158" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="548,96 584,102 578,158 542,154" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polyline points="376,144 434,164 476,164" fill="none" stroke="#F0C06E" stroke-width="1.5" />
          <circle cx="480" cy="164" r="5" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.3" />
        `
      },
      commlink: {
        label: "COMMLINK",
        silhouette: `
          <polygon points="384,48 536,48 548,60 548,162 536,174 384,174 372,162 372,60" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <rect x="388" y="64" width="124" height="92" rx="3" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.2" />
          <circle cx="528" cy="110" r="8" fill="#1f2836" stroke="#F0C06E" stroke-width="1.3" />
          <line x1="402" y1="86" x2="496" y2="86" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <line x1="402" y1="106" x2="482" y2="106" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <line x1="402" y1="126" x2="466" y2="126" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
        `
      },
      cyberdeck: {
        label: "CYBERDECK",
        silhouette: `
          <polygon points="312,68 608,68 632,156 288,156" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <rect x="332" y="80" width="164" height="30" rx="2" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.3" />
          <rect x="506" y="80" width="84" height="30" rx="2" fill="#1f2836" stroke="#F0C06E" stroke-width="1.3" />
          <rect x="320" y="120" width="280" height="24" rx="2" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" stroke-dasharray="10 4" />
        `
      },
      rcc: {
        label: "RIGGER CONSOLE",
        silhouette: `
          <polygon points="316,66 604,66 616,78 616,154 604,166 316,166 304,154 304,78" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <line x1="344" y1="66" x2="344" y2="36" stroke="#5EEAD4" stroke-width="1.8" />
          <line x1="576" y1="66" x2="576" y2="36" stroke="#5EEAD4" stroke-width="1.8" />
          <rect x="328" y="82" width="152" height="68" rx="3" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.2" />
          <circle cx="546" cy="116" r="24" fill="#1f2836" stroke="#F0C06E" stroke-width="1.5" />
          <line x1="546" y1="116" x2="562" y2="100" stroke="#F0C06E" stroke-width="1.6" />
        `
      },
      sensor: {
        label: "SENSOR / SECURITY",
        silhouette: `
          <polygon points="358,70 562,70 594,112 562,154 358,154 326,112" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <circle cx="460" cy="112" r="28" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.4" />
          <circle cx="460" cy="112" r="11" fill="#18202c" stroke="#F0C06E" stroke-width="1.4" />
          <line x1="416" y1="112" x2="504" y2="112" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <line x1="460" y1="76" x2="460" y2="148" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
        `
      },
      gear_generic: {
        label: "GEAR MODULE",
        silhouette: `
          <polygon points="336,64 584,64 602,82 602,142 584,160 336,160 318,142 318,82" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <rect x="346" y="80" width="136" height="64" rx="3" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.2" />
          <circle cx="538" cy="112" r="24" fill="#1f2836" stroke="#F0C06E" stroke-width="1.4" />
          <circle cx="538" cy="112" r="9" fill="none" stroke="#5EEAD4" stroke-width="1.2" />
          <line x1="360" y1="100" x2="468" y2="100" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <line x1="360" y1="118" x2="450" y2="118" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
        `
      },

      // === CYBERWARE / AUGMENTATIONS (TONAL TACTICAL CAD) ===
      cyberlimb: {
        label: "CYBERLIMB",
        silhouette: `
          <path d="M 264 94 L 422 84 L 438 128 L 276 134 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <rect x="284" y="98" width="124" height="22" rx="2" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <line x1="298" y1="109" x2="398" y2="109" stroke="#5EEAD4" stroke-width="1.4" stroke-dasharray="10 4" />
          <circle cx="442" cy="108" r="19" fill="#1f2836" stroke="#F0C06E" stroke-width="1.7" />
          <circle cx="442" cy="108" r="8" fill="#18202c" stroke="#5EEAD4" stroke-width="1.3" />
          <path d="M 460 92 L 612 96 L 608 124 L 458 126 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <rect x="476" y="101" width="118" height="16" rx="2" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <path d="M 612 94 L 656 88 L 668 104 L 664 126 L 608 124 Z" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.5" />
          <line x1="636" y1="92" x2="636" y2="124" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
        `
      },
      eyeware: {
        label: "CYBEREYE",
        silhouette: `
          <circle cx="460" cy="110" r="56" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" />
          <circle cx="460" cy="110" r="34" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.4" stroke-dasharray="6 3" />
          <circle cx="460" cy="110" r="14" fill="#18202c" stroke="#F0C06E" stroke-width="1.6" />
          <line x1="380" y1="110" x2="416" y2="110" stroke="#7ad4e6" stroke-width="1.2" />
          <line x1="504" y1="110" x2="540" y2="110" stroke="#7ad4e6" stroke-width="1.2" />
        `
      },
      earware: {
        label: "CYBEREAR",
        silhouette: `
          <path d="M 432 60 C 492 52 520 96 494 142 C 478 170 432 166 432 136 Z" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" />
          <circle cx="458" cy="110" r="18" fill="#1f2836" stroke="#F0C06E" stroke-width="1.5" />
          <path d="M 380 92 Q 396 110 380 128 M 360 80 Q 384 110 360 140" fill="none" stroke="#5EEAD4" stroke-width="1.5" />
        `
      },
      implant_core: {
        label: "IMPLANT CORE",
        silhouette: `
          <polygon points="364,68 556,68 588,112 556,156 364,156 332,112" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <rect x="412" y="86" width="96" height="52" rx="3" fill="#1f2836" stroke="#F0C06E" stroke-width="1.4" />
          <line x1="348" y1="112" x2="412" y2="112" stroke="#5EEAD4" stroke-width="1.4" />
          <line x1="508" y1="112" x2="572" y2="112" stroke="#5EEAD4" stroke-width="1.4" />
        `
      },

      // === RUSTNING (TONAL TACTICAL CAD) ===
      armor_light: {
        label: "FASHION / LIGHT ARMOR",
        silhouette: `
          <polygon points="402,38 442,38 460,54 478,38 518,38 548,74 530,96 516,84 522,188 398,188 404,84 390,96 372,74" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polyline points="442,38 460,84 478,38" fill="none" stroke="#F0C06E" stroke-width="1.2" />
          <line x1="460" y1="84" x2="460" y2="188" stroke="rgba(122,212,230,0.45)" stroke-width="1" stroke-dasharray="6 3" />
          <rect x="414" y="114" width="32" height="18" rx="2" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <rect x="474" y="114" width="32" height="18" rx="2" fill="#1f2836" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
        `
      },
      armor_tactical: {
        label: "TACTICAL JACKET / VEST",
        silhouette: `
          <polygon points="396,36 440,36 460,52 480,36 524,36 558,72 538,104 522,90 526,184 394,184 398,90 382,104 362,72" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="414,62 506,62 512,134 408,134" fill="#1f2836" stroke="rgba(122,212,230,0.55)" stroke-width="1.1" />
          <line x1="414" y1="96" x2="506" y2="96" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
          <rect x="416" y="142" width="24" height="28" rx="2" fill="#1f2836" stroke="#F0C06E" stroke-width="1.2" />
          <rect x="448" y="142" width="24" height="28" rx="2" fill="#1f2836" stroke="#F0C06E" stroke-width="1.2" />
          <rect x="480" y="142" width="24" height="28" rx="2" fill="#1f2836" stroke="#F0C06E" stroke-width="1.2" />
        `
      },
      armor_heavy: {
        label: "FULL BODY / MIL-SPEC",
        silhouette: `
          <polygon points="434,26 486,26 494,48 426,48" fill="#1f2836" stroke="#7ad4e6" stroke-width="1.6" />
          <polygon points="376,52 544,52 566,86 540,114 526,100 532,192 478,192 468,144 452,144 442,192 388,192 394,100 380,114 354,86" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="406,64 514,64 504,126 416,126" fill="#1f2836" stroke="#F0C06E" stroke-width="1.2" />
          <line x1="460" y1="64" x2="460" y2="126" stroke="rgba(122,212,230,0.5)" stroke-width="1" />
        `
      },
      armor_helmet_shield: {
        label: "HELMET / BALLISTIC SHIELD",
        silhouette: `
          <polygon points="418,46 502,46 522,82 516,158 460,182 404,158 398,82" fill="#18202c" stroke="#7ad4e6" stroke-width="1.8" stroke-linejoin="round" />
          <rect x="424" y="72" width="72" height="22" rx="3" fill="#1f2836" stroke="#5EEAD4" stroke-width="1.3" />
          <line x1="460" y1="104" x2="460" y2="168" stroke="rgba(122,212,230,0.45)" stroke-width="1" />
        `
      }
    };

    const tpl = TEMPLATES[key] || TEMPLATES.gear_generic;
    return {
      key,
      label: tpl.label,
      silhouette: tpl.silhouette,
      anchors: tpl.anchors || []
    };
  }

  /**
   * Standardiserade [x, y]-modankare per chassinyckel så alla mod-lager snäpper exakt mot polygonkanter.
   * @param {string} type
   * @param {string} key
   * @returns {Record<string, [number, number]>}
   */
  function getDefaultModAnchors(type, key) {
    if (type === "weapon") {
      if (key === "holdout") {
        return { barrel: [552, 96], top: [468, 84], under: [506, 114], side: [494, 98], stock: [396, 152], stockMount: [396, 152], stockButt: [396, 152], grip: [414, 134], internal: [436, 106] };
      }
      if (key === "revolver") {
        return { barrel: [632, 92], top: [486, 82], under: [556, 108], side: [548, 94], stock: [364, 162], stockMount: [364, 162], stockButt: [364, 162], grip: [384, 142], internal: [458, 100] };
      }
      if (key === "taser") {
        return { barrel: [614, 100], top: [462, 78], under: [516, 118], side: [506, 98], stock: [386, 166], stockMount: [386, 166], stockButt: [386, 166], grip: [406, 144], internal: [438, 106] };
      }
      if (key === "machine_pistol") {
        return { barrel: [636, 94], top: [455, 76], under: [540, 114], side: [520, 96], stock: [334, 102], stockMount: [334, 98], stockButt: [334, 98], grip: [384, 142], internal: [426, 108] };
      }
      if (key === "pistol") {
        return { barrel: [604, 90], top: [455, 76], under: [540, 112], side: [520, 96], stock: [362, 168], stockMount: [362, 168], stockButt: [362, 168], grip: [388, 140], internal: [430, 106] };
      }
      if (key === "smg") {
        return { barrel: [660, 103], shortBarrel: [616, 103], top: [420, 84], under: [554, 120], side: [540, 106], stock: [220, 112], stockMount: [312, 104], stockButt: [218, 112], grip: [414, 142], internal: [446, 108] };
      }
      if (key === "carbine") {
        return { barrel: [690, 99], shortBarrel: [630, 99], top: [430, 82], under: [556, 118], side: [544, 102], stock: [210, 114], stockMount: [314, 104], stockButt: [196, 116], grip: [404, 142], internal: [436, 106] };
      }
      if (key === "bullpup") {
        return { barrel: [700, 95], shortBarrel: [614, 95], top: [460, 78], under: [540, 120], side: [520, 100], stock: [236, 110], stockMount: [236, 108], stockButt: [236, 110], grip: [458, 142], internal: [410, 104] };
      }
      if (key === "shotgun") {
        return { barrel: [736, 98], shortBarrel: [634, 98], top: [430, 89], under: [572, 126], side: [524, 104], stock: [185, 128], stockMount: [306, 108], stockButt: [162, 130], grip: [364, 116], internal: [420, 106] };
      }
      if (key === "sniper") {
        return { barrel: [798, 98], shortBarrel: [626, 98], top: [420, 86], under: [590, 108], side: [530, 100], stock: [182, 116], stockMount: [278, 106], stockButt: [128, 120], grip: [364, 140], internal: [396, 106] };
      }
      if (key === "heavy") {
        return { barrel: [756, 100], top: [416, 80], under: [590, 114], side: [540, 102], stock: [185, 116], stockMount: [274, 110], stockButt: [154, 120], grip: [308, 152], internal: [370, 110] };
      }
      if (key === "assault_cannon") {
        return { barrel: [796, 102], top: [430, 74], under: [610, 120], side: [540, 102], stock: [175, 116], stockMount: [264, 110], stockButt: [126, 118], grip: [304, 156], internal: [368, 110] };
      }
      if (key === "launcher") {
        return { barrel: [742, 108], top: [448, 84], under: [560, 132], side: [520, 108], stock: [184, 108], stockMount: [214, 108], stockButt: [176, 108], grip: [358, 152], internal: [448, 108] };
      }
      if (key === "bow") {
        return { barrel: [674, 110], top: [460, 102], under: [520, 118], side: [490, 110], stock: [300, 110], stockMount: [300, 110], stockButt: [296, 110], grip: [350, 110], internal: [460, 110] };
      }
      if (key === "blade" || key === "club") {
        return { barrel: [688, 110], top: [460, 96], under: [460, 124], side: [460, 110], stock: [220, 114], stockMount: [220, 114], stockButt: [204, 114], grip: [220, 114], internal: [460, 110] };
      }
      return { barrel: [748, 102], shortBarrel: [660, 102], top: [446, 84], under: [580, 120], side: [540, 104], stock: [185, 114], stockMount: [308, 106], stockButt: [168, 122], grip: [400, 144], internal: [436, 108] };
    }
    if (type === "vehicle") {
      /** @type {Record<string, Record<string, [number, number]>>} */
      const VEH_ANCHORS = {
        bike:          { turret: [460, 88], armor: [460, 114], powertrain: [460, 144], sensor: [558, 78] },
        car:           { turret: [468, 70], armor: [460, 120], powertrain: [460, 148], sensor: [540, 70] },
        truck:         { turret: [440, 58], armor: [420, 108], powertrain: [450, 148], sensor: [564, 58] },
        boat:          { turret: [454, 76], armor: [460, 134], powertrain: [460, 156], sensor: [530, 76] },
        submarine:     { turret: [466, 54], armor: [460, 122], powertrain: [460, 152], sensor: [504, 54] },
        aircraft:      { turret: [460, 94], armor: [460, 114], powertrain: [460, 134], sensor: [610, 94] },
        rotorcraft:    { turret: [460, 82], armor: [460, 116], powertrain: [460, 144], sensor: [550, 82] },
        drone_micro:   { turret: [460, 96], armor: [460, 114], powertrain: [460, 132], sensor: [504, 96] },
        drone_rotor:   { turret: [460, 90], armor: [460, 116], powertrain: [460, 140], sensor: [552, 90] },
        drone_ground:  { turret: [460, 62], armor: [460, 108], powertrain: [460, 148], sensor: [518, 84] },
        drone_anthro:  { turret: [460, 74], armor: [460, 104], powertrain: [460, 134], sensor: [476, 36] },
        drone_missile: { turret: [460, 98], armor: [460, 114], powertrain: [460, 130], sensor: [600, 98] }
      };
      return VEH_ANCHORS[key] || VEH_ANCHORS.car;
    }
    if (type === "armor") {
      return { lining: [460, 108], coating: [460, 108], tactical: [460, 152] };
    }
    if (type === "aug") {
      if (key === "eyeware") return { lens: [460, 110], sensor: [460, 110] };
      if (key === "earware") return { audio: [458, 110], sensor: [458, 110] };
      return { plating: [450, 110], servo: [534, 110], lens: [460, 110], audio: [460, 110] };
    }
    if (key === "vision") return { lens: [460, 108], sensor: [460, 108] };
    if (key === "audio") return { audio: [360, 128], lens: [560, 128], sensor: [560, 128] };
    return { sensor: [460, 112], lens: [460, 112], audio: [460, 112] };
  }

  /**
   * Exakta ytterramar (bounding boxes) per chassi så callout-linjer aldrig korsar siluetten.
   * @param {string} type
   * @param {string} key
   * @returns {{ left: number, right: number, top: number, bottom: number }}
   */
  function getDefaultBounds(type, key) {
    if (type === "weapon") {
      /** @type {Record<string, { left: number, right: number, top: number, bottom: number }>} */
      const W_BOUNDS = {
        holdout:        { left: 388, right: 552, top: 84, bottom: 158 },
        revolver:       { left: 352, right: 630, top: 72, bottom: 174 },
        machine_pistol: { left: 334, right: 636, top: 76, bottom: 186 },
        taser:          { left: 366, right: 612, top: 78, bottom: 172 },
        pistol:         { left: 340, right: 604, top: 76, bottom: 174 },
        smg:            { left: 218, right: 658, top: 84, bottom: 184 },
        carbine:        { left: 196, right: 688, top: 82, bottom: 176 },
        bullpup:        { left: 236, right: 698, top: 78, bottom: 176 },
        rifle:          { left: 162, right: 748, top: 84, bottom: 182 },
        shotgun:        { left: 156, right: 736, top: 88, bottom: 154 },
        sniper:         { left: 124, right: 798, top: 86, bottom: 162 },
        heavy:          { left: 154, right: 756, top: 60, bottom: 178 },
        assault_cannon: { left: 126, right: 796, top: 74, bottom: 178 },
        launcher:       { left: 176, right: 742, top: 76, bottom: 174 },
        bow:            { left: 278, right: 674, top: 46, bottom: 174 },
        blade:          { left: 154, right: 718, top: 88, bottom: 144 },
        club:           { left: 204, right: 688, top: 90, bottom: 132 }
      };
      return W_BOUNDS[key] || W_BOUNDS.rifle;
    }
    if (type === "vehicle") return { left: 224, right: 696, top: 52, bottom: 174 };
    if (type === "armor")   return { left: 362, right: 566, top: 26, bottom: 188 };
    if (type === "aug")     return { left: 264, right: 666, top: 54, bottom: 166 };
    return { left: 304, right: 632, top: 48, bottom: 174 };
  }

  /**
   * Smart SR5-förkortning för mod-namn i callout-etiketter så de aldrig klipps mitt i ett ord.
   * @param {string} raw
   * @returns {string}
   */
  function abbreviateModName(raw) {
    let s = String(raw || "").trim();
    if (!s) return "";
    s = s
      .replace(/^Smartgun System,\s*Internal$/i, "Internal Smartgun")
      .replace(/^Smartgun System,\s*External$/i, "External Smartgun")
      .replace(/^Flashlight,\s*Infrared$/i, "IR Flashlight")
      .replace(/^Flashlight,\s*Low-Light$/i, "Low-Light Flash")
      .replace(/^Flashlight,\s*Thermographic$/i, "Thermo Flash")
      .replace(/^Underbarrel Grenade Launcher$/i, "UBGL")
      .replace(/^Underbarrel Shotgun$/i, "UB Shotgun")
      .replace(/^Underbarrel Flamethrower$/i, "UB Flamethrower")
      .replace(/^Special Modification:\s*/i, "Spec. Mod: ")
      .replace(/^Silencer\s*\/\s*Sound Suppressor$/i, "Silencer")
      .replace(/^Ruthenium Polymer Coating$/i, "Ruthenium Coating")
      .replace(/^Chameleon Coating\s*\(([^)]+)\)$/i, "Chameleon ($1)")
      .replace(/^Sawed Off\/Shortbarrel and Stock Removal$/i, "Sawed-Off + No Stock")
      .replace(/^Sawed Off\/Shortbarrel$/i, "Sawed-Off Barrel")
      .replace(/^Weapon Mount\s*\(([^)]+)\)$/i, "Weapon Mount ($1)");
    return s.length > 24 ? s.slice(0, 23) + "…" : s;
  }

  /**
   * Skapar färgpalett för mörk Tonal Tactical CAD (med valbar Finish) eller bläcksnål A4-utskrift (printMode).
   * @param {boolean} printMode
   * @param {string} [finishKey]
   */
  function getPalette(printMode, finishKey) {
    if (printMode) {
      return {
        bg: "#ffffff",
        gridStroke: "rgba(15,23,42,0.06)",
        fill1: "#f1f5f9",
        fill2: "#e2e8f0",
        outer: "#0f172a",
        panel: "#475569",
        accent: "#b45309",
        teal: "#0f766e",
        modStroke: "#b45309",
        modFill: "rgba(180,83,9,0.12)",
        activeStroke: "#0f766e",
        footer: "#475569",
        bracket: "#64748b"
      };
    }
    const f = String(finishKey || "default").toLowerCase();
    /** @type {Record<string, any>} */
    const FINISHES = {
      stealth: {
        bg: "radial-gradient(circle at 50% 45%, rgba(16,19,26,0.98), rgba(7,9,13,0.99))",
        gridStroke: "rgba(148,163,184,0.045)",
        fill1: "#11151d",
        fill2: "#191f2a",
        outer: "#94a3b8",
        panel: "rgba(148,163,184,0.42)",
        accent: "#38bdf8",
        teal: "#2dd4bf",
        modStroke: "#38bdf8",
        modFill: "rgba(56,189,248,0.16)",
        activeStroke: "#2dd4bf",
        footer: "#7c8899",
        bracket: "#525c6b"
      },
      chrome: {
        bg: "radial-gradient(circle at 50% 45%, rgba(30,36,48,0.96), rgba(14,17,24,0.99))",
        gridStroke: "rgba(226,232,240,0.06)",
        fill1: "#232a36",
        fill2: "#333d4f",
        outer: "#e2e8f0",
        panel: "rgba(226,232,240,0.5)",
        accent: "#7dd3fc",
        teal: "#99f6e4",
        modStroke: "#7dd3fc",
        modFill: "rgba(125,211,252,0.18)",
        activeStroke: "#99f6e4",
        footer: "#94a3b8",
        bracket: "#cbd5e1"
      },
      desert: {
        bg: "radial-gradient(circle at 50% 45%, rgba(34,29,22,0.96), rgba(15,12,9,0.99))",
        gridStroke: "rgba(217,185,130,0.06)",
        fill1: "#262018",
        fill2: "#332a1e",
        outer: "#d6b888",
        panel: "rgba(214,184,136,0.48)",
        accent: "#f59e0b",
        teal: "#a3e635",
        modStroke: "#f59e0b",
        modFill: "rgba(245,158,11,0.18)",
        activeStroke: "#a3e635",
        footer: "#a8977c",
        bracket: "#786953"
      },
      crimson: {
        bg: "radial-gradient(circle at 50% 45%, rgba(34,18,22,0.96), rgba(14,8,10,0.99))",
        gridStroke: "rgba(248,113,113,0.055)",
        fill1: "#241418",
        fill2: "#331a20",
        outer: "#fca5a5",
        panel: "rgba(252,165,165,0.45)",
        accent: "#fb923c",
        teal: "#f43f5e",
        modStroke: "#fb923c",
        modFill: "rgba(251,146,60,0.18)",
        activeStroke: "#f43f5e",
        footer: "#b58b92",
        bracket: "#7a535a"
      },
      corp: {
        bg: "radial-gradient(circle at 50% 45%, rgba(16,28,36,0.96), rgba(8,14,20,0.99))",
        gridStroke: "rgba(52,211,153,0.06)",
        fill1: "#13222b",
        fill2: "#1b303d",
        outer: "#6ee7b7",
        panel: "rgba(110,231,183,0.45)",
        accent: "#fbbf24",
        teal: "#34d399",
        modStroke: "#fbbf24",
        modFill: "rgba(251,191,36,0.18)",
        activeStroke: "#34d399",
        footer: "#7fa89b",
        bracket: "#4d786b"
      }
    };
    if (FINISHES[f]) return FINISHES[f];
    return {
      bg: "radial-gradient(circle at 50% 45%, rgba(24,32,44,0.96), rgba(10,13,20,0.99))",
      gridStroke: "rgba(122,212,230,0.055)",
      fill1: "#18202c",
      fill2: "#1f2836",
      outer: "#7ad4e6",
      panel: "rgba(122,212,230,0.45)",
      accent: "#F0C06E",
      teal: "#5EEAD4",
      modStroke: "#F0C06E",
      modFill: "rgba(240,192,110,0.18)",
      activeStroke: "#5EEAD4",
      footer: "#8b95a5",
      bracket: "#656d7a"
    };
  }

  /**
   * Bygger en komplett komposit-SVG (Base Chassis / Hero Classic + Tillverkar-designspråk +
   * Live Mod-lager + CAD-hörnstämpel + valfria Mod Workbench-callouts & per-item Finish/Callsign).
   * @param {string} type
   * @param {{ name?: string, category?: string, isMelee?: boolean, hudFooter?: string, manufacturerKey?: string, schematicStyle?: { finish?: string, callsign?: string, showGrid?: boolean, showCallouts?: boolean } }} [meta]
   * @param {{
   *   installedMods?: Array<{ name?: string, mount?: string } | string>,
   *   zones?: Array<any>,
   *   showCallouts?: boolean,
   *   showGrid?: boolean,
   *   schematicStyle?: { finish?: string, callsign?: string, showGrid?: boolean, showCallouts?: boolean },
   *   compact?: boolean,
   *   printMode?: boolean,
   *   uid?: string
   * }} [opts]
   */
  function renderCompositeSvg(type, meta, opts) {
    const m = meta || {};
    const o = opts || {};
    const styleCfg = o.schematicStyle || m.schematicStyle || {};
    const printMode = Boolean(o.printMode);
    const compact = Boolean(o.compact);
    const showGrid = styleCfg.showGrid !== undefined ? Boolean(styleCfg.showGrid) : (o.showGrid !== undefined ? Boolean(o.showGrid) : true);
    const showCallouts = styleCfg.showCallouts !== undefined ? (Boolean(o.showCallouts) && Boolean(styleCfg.showCallouts)) : Boolean(o.showCallouts);
    const finishKey = String(styleCfg.finish || "default");
    const callsign = String(styleCfg.callsign || "").trim().slice(0, 18).toUpperCase();
    const pal = getPalette(printMode, finishKey);
    const esc = (/** @type {unknown} */ s) => (/** @type {any} */ (window).escHtml || ((v) => String(v ?? "")))(s);
    const W = 920;
    const H = 220;

    const ph = getPlaceholder(type, m);
    const heroMod = (/** @type {any} */ (window)).SR5SchematicHeroes;
    const mfrMod = (/** @type {any} */ (window)).SR5SchematicManufacturers;
    const modLayers = (/** @type {any} */ (window)).SR5SchematicModLayers;
    const modularWeapons = (/** @type {any} */ (window)).SR5SchematicModularWeapons;
    const modularMelee = (/** @type {any} */ (window)).SR5SchematicModularMelee;
    const modularVehicles = (/** @type {any} */ (window)).SR5SchematicModularVehicles;
    const modularArmorCyber = (/** @type {any} */ (window)).SR5SchematicModularArmorCyber;
    const modularElectronics = (/** @type {any} */ (window)).SR5SchematicModularElectronics;

    const hero = heroMod?.matchHero ? heroMod.matchHero(m.name) : null;
    const mfr = mfrMod?.detectManufacturer
      ? mfrMod.detectManufacturer(m.name, m.manufacturerKey || hero?.mfrKey)
      : { key: "generic", name: "Sixth World Standard", code: "SWN", aesthetic: "SPEC-CAD", dossierQuery: "", glyph: "" };

    let modularRes = null;
    if (!hero) {
      if (type === "weapon") {
        if (modularMelee?.renderModularMelee) {
          modularRes = modularMelee.renderModularMelee(m.name || ph.label, ph.key, mfr.key, pal, m);
        }
        if (!modularRes && modularWeapons?.renderModularWeapon) {
          modularRes = modularWeapons.renderModularWeapon(m.name || ph.label, ph.key, mfr.key, pal, { ammo: /** @type {any} */ (m).ammo, category: m.category || "" });
        }
      } else if (type === "vehicle" && modularVehicles?.renderModularVehicle) {
        modularRes = modularVehicles.renderModularVehicle(m.name || ph.label, ph.key, mfr.key, pal, m);
      } else if (type === "armor" && modularArmorCyber?.renderModularArmor) {
        modularRes = modularArmorCyber.renderModularArmor(m.name || ph.label, ph.key, mfr.key, pal, m);
      } else if (type === "aug" && modularArmorCyber?.renderModularCyberware) {
        modularRes = modularArmorCyber.renderModularCyberware(m.name || ph.label, ph.key, mfr.key, pal, m);
      } else if (type === "gear" && modularElectronics?.renderModularElectronics) {
        modularRes = modularElectronics.renderModularElectronics(m.name || ph.label, ph.key, mfr.key, pal, m);
      }
    }

    let baseSvg = hero ? hero.render(pal) : (modularRes ? modularRes.svg : ph.silhouette);
    // I printMode: byt mörka platshållarfärger mot bläcksnåla mörka konturer på vitt papper
    if (printMode && !hero && !modularRes) {
      baseSvg = baseSvg
        .replace(/stroke="#b8c4d4"/gi, `stroke="${pal.outer}"`)
        .replace(/stroke="#7ad4e6"/gi, `stroke="${pal.outer}"`)
        .replace(/stroke="#9aa8ba"/gi, `stroke="${pal.panel}"`)
        .replace(/stroke="#FF9442"/gi, `stroke="${pal.accent}"`)
        .replace(/fill="#18202c"/gi, `fill="${pal.fill1}"`)
        .replace(/fill="#1f2836"/gi, `fill="${pal.fill2}"`);
    }

    const mfrOverlay = (!hero && mfrMod?.renderManufacturerOverlay)
      ? mfrMod.renderManufacturerOverlay(mfr.key, type, { panelStroke: pal.panel, accentStroke: pal.accent, outerStroke: pal.outer, fill2: pal.fill2, tealStroke: pal.teal, chassisKey: ph.key })
      : "";

    const modAnchors = hero?.modAnchors || modularRes?.modAnchors || getDefaultModAnchors(type, ph.key);
    const modsResult = (modLayers?.renderInstalledModLayers && Array.isArray(o.installedMods) && o.installedMods.length)
      ? modLayers.renderInstalledModLayers(type, modAnchors, o.installedMods, {
          modStroke: pal.modStroke,
          modFill: pal.modFill,
          activeStroke: pal.activeStroke
        })
      : { svg: "", rendered: [], replacesStock: false };

    // Äkta del-utbyte: ta bort standardkolv och/eller lång pipa vid Stock Removal / Sawed-Off!
    if (modsResult.replacesStock) {
      baseSvg = baseSvg.replace(/<g data-swn-default-stock="true">[\s\S]*?<\/g>/g, "");
    }
    if (modsResult.shortensBarrel) {
      baseSvg = baseSvg.replace(/<g data-swn-default-barrel="true">[\s\S]*?<\/g>/g, "");
    }

    const cornerBadge = (!compact && mfrMod?.renderCornerBadge)
      ? mfrMod.renderCornerBadge(mfr, hero ? hero.tag : ph.label, { printMode })
      : "";

    // Valfria Mod Workbench-callouts med bounding-box-medveten ruttning (noll korsningar över siluett/moddar)
    const bounds = hero?.bounds || modularRes?.bounds || getDefaultBounds(type, ph.key);
    let callouts = "";
    if (showCallouts && Array.isArray(o.zones) && o.zones.length > 0) {
      const zones = o.zones;
      const isModded = (zId) => {
        const z = zones.find((x) => x.id === zId);
        return Boolean(z && (z.installed.length > 0 || (z.builtIn && z.builtIn.length > 0)));
      };
      const zoneColor = (zId) => isModded(zId) ? pal.accent : pal.outer;
      const zoneLabel = (zId, fallback) => {
        const z = zones.find((x) => x.id === zId);
        if (!z) return fallback;
        const names = [
          ...(z.builtIn || []).map((b) => (typeof b === "string" ? b : (b?.name || b?.label || ""))),
          ...(z.installed || []).map((inst) => (typeof inst === "string" ? inst : (inst?.name || inst?.label || "")))
        ].filter(Boolean);
        const base = z.shortLabel || z.label || fallback;
        if (names.length === 0) return base;
        const first = abbreviateModName(names[0]);
        return names.length === 1 ? `${base}: ${first}` : `${base}: ${first} +${names.length - 1}`;
      };

      // Rutta callouts kollisionsfritt för ALLA domäner utifrån bounding box
      /** @type {Array<{ id: string, cx: number, cy: number, x2: number, y2: number, x3: number, tx: number, ty: number, anchor?: string }>} */
      let pts = [];
      const usedRightY = [];
      const usedLeftY = [];
      const claimLaneY = (side, desiredY) => {
        const arr = side === "left" ? usedLeftY : (side === "right" ? usedRightY : null);
        let y = side === "left" ? Math.max(66, desiredY) : Math.max(30, desiredY);
        if (arr) {
          while (arr.some((prev) => Math.abs(prev - y) < 28)) y += 28;
          arr.push(y);
        }
        return y;
      };

      if (type === "weapon") {
        // Sortera vapenzoner så högerkolumn alltid får Barrel -> Side -> Under uppifrån och ner
        const order = ["Top", "Barrel", "Side", "Under", "Stock", "Internal"];
        const sortedZones = [...zones].sort((a, b) => {
          const ia = order.indexOf(a.id);
          const ib = order.indexOf(b.id);
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        });
        for (const z of sortedZones) {
          const modded = isModded(z.id);
          if (z.id === "Top") {
            const pt = modAnchors.top;
            if (!pt) continue;
            const cx = pt[0];
            const cy = pt[1] - (modded ? 16 : 0);
            const y2 = 26;
            const x2 = cx + 16;
            const x3 = Math.max(x2 + 150, 620);
            pts.push({ id: z.id, cx, cy, x2, y2, x3, tx: x2 + 6, ty: y2 - 6, anchor: "start" });
          } else if (z.id === "Barrel") {
            const pt = (modsResult.shortensBarrel && modAnchors.shortBarrel) ? modAnchors.shortBarrel : modAnchors.barrel;
            if (!pt) continue;
            const cx = pt[0] + (modded ? 6 : 0);
            const cy = pt[1] - 2;
            const y2 = claimLaneY("right", 52);
            const x2 = Math.min(736, Math.max(bounds.right + 22, cx + 18));
            pts.push({ id: z.id, cx, cy, x2, y2, x3: 896, tx: 892, ty: y2 - 6, anchor: "end" });
          } else if (z.id === "Side") {
            const pt = modAnchors.side;
            if (!pt) continue;
            const cx = pt[0] + (modded ? 6 : 0);
            const cy = pt[1];
            const y2 = claimLaneY("right", 136);
            const x2 = Math.min(736, Math.max(bounds.right + 22, cx + 36));
            pts.push({ id: z.id, cx, cy, x2, y2, x3: 896, tx: 892, ty: y2 - 6, anchor: "end" });
          } else if (z.id === "Under") {
            const pt = modAnchors.under;
            if (!pt) continue;
            const cx = pt[0];
            const cy = pt[1] + (modded ? 12 : 0);
            const y2 = claimLaneY("right", 180);
            // Rakt ned från underbarrel och sedan horisontellt höger — korsar aldrig pipa eller tripod
            pts.push({ id: z.id, cx, cy, x2: cx, y2, x3: 896, tx: 892, ty: y2 - 6, anchor: "end" });
          } else if (z.id === "Stock") {
            const isHandgun = ["holdout", "revolver", "taser", "pistol", "machine_pistol"].includes(ph.key);
            const anchorKey = modsResult.replacesStock ? "stockMount" : (isHandgun ? "grip" : "stock");
            const pt = modAnchors[anchorKey] || modAnchors.stock || modAnchors.grip;
            if (!pt) continue;
            const cx = pt[0] - (modded ? 6 : 0);
            const cy = pt[1] - (modded && !modsResult.replacesStock ? 4 : 0);
            const y2 = claimLaneY("left", 66);
            const x2 = Math.max(180, Math.min(bounds.left - 18, cx - 20));
            pts.push({ id: z.id, cx, cy, x2, y2, x3: 24, tx: 28, ty: y2 - 6, anchor: "start" });
          } else if (z.id === "Internal") {
            const pt = modAnchors.internal;
            if (!pt) continue;
            const cx = pt[0];
            const cy = pt[1] + (modded ? 10 : 0);
            const y2 = claimLaneY("left", Math.max(bounds.bottom + 8, 184));
            // Rakt vertikalt ned under greppet, sedan horisontellt vänster — noll diagonal korsning över kolv/grepp!
            pts.push({ id: z.id, cx, cy, x2: cx, y2: Math.min(188, y2), x3: 24, tx: 28, ty: Math.min(188, y2) - 6, anchor: "start" });
          }
        }
      } else {
        const domainMap = {
          Weapons: "turret", Protection: "armor", Powertrain: "powertrain",
          Electromagnetic: "sensor", Body: "armor", Cosmetic: "powertrain",
          Lining: "lining", Coating: "coating", Tactical: "tactical",
          Plating: "plating", Servo: "servo", Lens: "lens", Audio: "audio", Sensor: "sensor"
        };
        const leftElbow = Math.max(190, Math.min(248, bounds.left - 18));
        const rightElbow = Math.min(730, Math.max(672, bounds.right + 18));
        const centerX = (bounds.left + bounds.right) / 2;
        let leftIdx = 0;
        let rightIdx = 0;
        zones.slice(0, 6).forEach((z, idx) => {
          const aKey = domainMap[z.id] || Object.keys(modAnchors)[idx % Math.max(1, Object.keys(modAnchors).length)];
          const pt = modAnchors[aKey] || [idx % 2 === 0 ? 390 : 530, 108];
          const isLeft = Math.abs(pt[0] - centerX) > 24 ? (pt[0] < centerX) : (idx % 2 === 0);
          const side = isLeft ? "left" : "right";
          const cx = pt[0] + (isLeft ? -14 : 14);
          const cy = pt[1];
          const row = isLeft ? leftIdx++ : rightIdx++;
          const desiredY = isLeft ? (66 + row * 56) : (48 + row * 60);
          const y2 = claimLaneY(side, desiredY);
          const x2 = isLeft ? leftElbow : rightElbow;
          const x3 = isLeft ? 24 : 896;
          const tx = isLeft ? 28 : 892;
          pts.push({ id: z.id, cx, cy, x2, y2, x3, tx, ty: y2 - 6, anchor: isLeft ? "start" : "end" });
        });
      }

      callouts = pts.map((p) => `
        <g>
          <circle cx="${p.cx}" cy="${p.cy}" r="3.5" fill="${zoneColor(p.id)}" />
          <polyline points="${p.cx},${p.cy} ${p.x2},${p.y2} ${p.x3},${p.y2}" fill="none" stroke="${zoneColor(p.id)}" stroke-width="1.2" opacity="0.9" />
          <text x="${p.tx}" y="${p.ty}"${p.anchor === "end" ? ' text-anchor="end"' : ""} fill="${zoneColor(p.id)}" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="700">${esc(zoneLabel(p.id, p.id.toUpperCase()))}</text>
        </g>`).join("");
    }

    const patId = `swn-cad-grid-${String(o.uid || (type + "_" + ph.key)).replace(/[^a-z0-9_-]/gi, "_")}`;
    const footerRight = modularRes?.label || ph.label;
    const callsignStencil = callsign ? `
      <g data-swn-callsign-stencil="true">
        <rect x="748" y="16" width="148" height="22" rx="3" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.1" opacity="0.92" />
        <text x="822" y="30.5" text-anchor="middle" fill="${pal.accent}" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700" letter-spacing="1.4">// ${esc(callsign)}</text>
      </g>` : "";
    const svg = `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto block select-none" role="img" aria-label="${esc(m.name || ph.label)} Tactical Blueprint" data-swn-schematic-key="${esc(hero ? hero.key : ph.key)}" data-swn-schematic-mfr="${esc(mfr.key)}" data-swn-finish="${esc(finishKey)}" data-swn-print-mode="${printMode ? "true" : "false"}">
      <defs>
        <pattern id="${patId}" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="${pal.gridStroke}" stroke-width="1" />
        </pattern>
      </defs>
      ${printMode ? `<rect width="${W}" height="${H}" fill="#ffffff" />` : ""}
      ${showGrid ? `<rect width="${W}" height="${H}" fill="url(#${patId})" />` : ""}
      ${!compact ? `<path d="M 12 28 L 12 12 L 28 12 M 892 12 L 908 12 L 908 28 M 12 192 L 12 208 L 28 208 M 892 208 L 908 208 L 908 192" fill="none" stroke="${pal.bracket}" stroke-width="1.4" />` : ""}
      ${cornerBadge}
      ${callsignStencil}
      ${baseSvg}
      ${mfrOverlay}
      ${modsResult.svg}
      ${callouts}
      ${!compact ? `<text x="24" y="200" fill="${pal.footer}" font-family="JetBrains Mono, monospace" font-size="10">${esc(m.hudFooter || "")}</text>` : ""}
      ${!compact ? `<text x="896" y="200" text-anchor="end" fill="${pal.footer}" font-family="JetBrains Mono, monospace" font-size="10">${esc(footerRight)}</text>` : ""}
    </svg>`;

    return {
      svg,
      key: hero ? hero.key : ph.key,
      label: hero ? hero.name : ph.label,
      mfr,
      hero,
      renderedMods: modsResult.rendered,
      backgroundStyle: printMode
        ? "background: #ffffff; border: 1px solid #cbd5e1;"
        : `background: radial-gradient(circle at 50% 48%, rgba(122,212,230,0.11) 0%, rgba(11,14,20,0.96) 72%), ${pal.bg}; border: 1px solid rgba(122,212,230,0.28);`
    };
  }

  return {
    WEAPON_CATEGORY_MAP,
    VEHICLE_CATEGORY_MAP,
    ARMOR_CATEGORY_MAP,
    GEAR_CATEGORY_MAP,
    AUG_CATEGORY_MAP,
    resolveKey,
    getPlaceholder,
    getDefaultModAnchors,
    getDefaultBounds,
    abbreviateModName,
    renderCompositeSvg
  };
})();
