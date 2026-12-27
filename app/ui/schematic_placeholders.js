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
    "Holdouts": "pistol",
    "Light Pistols": "pistol",
    "Heavy Pistols": "pistol",
    "Machine Pistols": "pistol",
    "Tasers": "pistol",
    "Submachine Guns": "smg",
    "Carbines": "smg",
    "Assault Rifles": "rifle",
    "Sporting Rifles": "rifle",
    "Laser Weapons": "rifle",
    "Exotic Ranged Weapons": "rifle",
    "Shotguns": "shotgun",
    "Sniper Rifles": "sniper",
    "Light Machine Guns": "heavy",
    "Medium Machine Guns": "heavy",
    "Heavy Machine Guns": "heavy",
    "Assault Cannons": "heavy",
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

  /**
   * Löser ut rätt platshållarnyckel direkt från DB-kategorin.
   * @param {string} type
   * @param {string} [category]
   * @param {boolean} [isMelee]
   * @returns {string}
   */
  function resolveKey(type, category, isMelee) {
    const cat = String(category || "").trim();
    if (type === "weapon") {
      if (WEAPON_CATEGORY_MAP[cat]) return WEAPON_CATEGORY_MAP[cat];
      return isMelee ? "blade" : "rifle";
    }
    if (type === "vehicle") {
      return VEHICLE_CATEGORY_MAP[cat] || "car";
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
   * @param {{ category?: string, isMelee?: boolean }} [meta]
   * @returns {{ key: string, label: string, silhouette: string, anchors: Array<{ id: string, cx: number, cy: number, x2: number, y2: number, x3: number, tx: number, ty: number }> }}
   */
  function getPlaceholder(type, meta) {
    const m = meta || {};
    const key = resolveKey(type, m.category, m.isMelee);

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
      // === VAPENTYPER ===
      pistol: {
        label: "PISTOL",
        silhouette: `
          <rect x="335" y="72" width="245" height="36" rx="4" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.2" />
          <line x1="348" y1="84" x2="565" y2="84" stroke="rgba(122,212,230,0.45)" stroke-width="1.3" stroke-dasharray="7 4" />
          <rect x="580" y="79" width="22" height="16" rx="1" fill="rgba(255,148,66,0.16)" stroke="#9aa8ba" stroke-width="1.6" />
          <rect x="345" y="108" width="180" height="16" rx="2" fill="rgba(122,212,230,0.06)" stroke="#9aa8ba" stroke-width="1.8" />
          <path d="M 412 124 L 412 146 Q 438 150 452 124" fill="none" stroke="#9aa8ba" stroke-width="1.6" />
          <polygon points="348,124 404,124 384,186 334,184" fill="rgba(154,168,186,0.12)" stroke="#b8c4d4" stroke-width="2" />
          <line x1="354" y1="142" x2="390" y2="142" stroke="rgba(122,212,230,0.35)" stroke-width="1.2" />
          <line x1="348" y1="160" x2="384" y2="160" stroke="rgba(122,212,230,0.35)" stroke-width="1.2" />
        `,
        anchors: [
          { id: "Top",      cx: 455, cy: 72,  x2: 475, y2: 36,  x3: 600, tx: 482, ty: 30 },
          { id: "Barrel",   cx: 595, cy: 87,  x2: 650, y2: 52,  x3: 880, tx: 658, ty: 46 },
          { id: "Under",    cx: 500, cy: 124, x2: 550, y2: 176, x3: 740, tx: 558, ty: 170 },
          { id: "Side",     cx: 520, cy: 96,  x2: 635, y2: 112, x3: 880, tx: 642, ty: 106 },
          { id: "Stock",    cx: 342, cy: 130, x2: 245, y2: 52,  x3: 32,  tx: 36,  ty: 46 },
          { id: "Internal", cx: 372, cy: 148, x2: 245, y2: 184, x3: 46,  tx: 52,  ty: 178 }
        ]
      },
      smg: {
        label: "SMG / CARBINE",
        silhouette: `
          <polyline points="205,104 285,104 285,126 205,134 205,104" fill="rgba(122,212,230,0.05)" stroke="#9aa8ba" stroke-width="2" />
          <line x1="215" y1="115" x2="280" y2="115" stroke="rgba(122,212,230,0.35)" stroke-width="1.2" />
          <rect x="285" y="88" width="230" height="44" rx="4" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.2" />
          <rect x="515" y="96" width="95" height="24" rx="2" fill="rgba(122,212,230,0.07)" stroke="#9aa8ba" stroke-width="1.8" />
          <rect x="610" y="101" width="44" height="13" rx="1" fill="rgba(255,148,66,0.16)" stroke="#b8c4d4" stroke-width="1.6" />
          <polygon points="315,132 344,132 330,176 302,174" fill="rgba(154,168,186,0.12)" stroke="#9aa8ba" stroke-width="1.8" />
          <polygon points="440,132 468,132 478,192 450,194" fill="rgba(122,212,230,0.1)" stroke="#b8c4d4" stroke-width="1.8" />
          <polygon points="538,120 558,120 554,156 534,156" fill="rgba(154,168,186,0.09)" stroke="#9aa8ba" stroke-width="1.5" />
          <line x1="295" y1="84" x2="595" y2="84" stroke="rgba(122,212,230,0.5)" stroke-width="1.5" stroke-dasharray="8 4" />
        `,
        anchors: [
          { id: "Top",      cx: 410, cy: 84,  x2: 435, y2: 36,  x3: 560, tx: 442, ty: 30 },
          { id: "Barrel",   cx: 645, cy: 108, x2: 710, y2: 52,  x3: 895, tx: 718, ty: 46 },
          { id: "Under",    cx: 548, cy: 138, x2: 605, y2: 178, x3: 750, tx: 612, ty: 172 },
          { id: "Side",     cx: 540, cy: 106, x2: 635, y2: 96,  x3: 895, tx: 642, ty: 90 },
          { id: "Stock",    cx: 235, cy: 116, x2: 165, y2: 52,  x3: 32,  tx: 36,  ty: 46 },
          { id: "Internal", cx: 365, cy: 112, x2: 245, y2: 184, x3: 46,  tx: 52,  ty: 178 }
        ]
      },
      rifle: {
        label: "ASSAULT RIFLE",
        silhouette: `
          <polygon points="150,104 265,98 265,126 160,148 145,142" fill="rgba(122,212,230,0.06)" stroke="#9aa8ba" stroke-width="2" />
          <rect x="265" y="92" width="235" height="42" rx="3" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2" />
          <rect x="500" y="98" width="165" height="26" rx="2" fill="rgba(122,212,230,0.06)" stroke="#9aa8ba" stroke-width="1.8" />
          <rect x="665" y="104" width="85" height="11" rx="1" fill="rgba(154,168,186,0.14)" stroke="#b8c4d4" stroke-width="1.8" />
          <rect x="750" y="102" width="18" height="15" rx="1" fill="rgba(255,148,66,0.16)" stroke="#9aa8ba" stroke-width="1.5" />
          <polygon points="295,134 322,134 308,176 282,174" fill="rgba(154,168,186,0.1)" stroke="#9aa8ba" stroke-width="1.8" />
          <polygon points="415,134 452,134 468,184 432,188" fill="rgba(122,212,230,0.08)" stroke="#9aa8ba" stroke-width="1.8" />
          <line x1="275" y1="88" x2="655" y2="88" stroke="rgba(122,212,230,0.45)" stroke-width="1.5" stroke-dasharray="8 4" />
        `,
        anchors: DEFAULT_WEAPON_ANCHORS
      },
      shotgun: {
        label: "SHOTGUN",
        silhouette: `
          <polygon points="150,118 285,96 285,126 164,156 146,148" fill="rgba(122,212,230,0.06)" stroke="#9aa8ba" stroke-width="2" />
          <rect x="285" y="90" width="190" height="36" rx="3" fill="rgba(122,212,230,0.1)" stroke="#b8c4d4" stroke-width="2.2" />
          <rect x="475" y="93" width="265" height="14" rx="1" fill="rgba(154,168,186,0.14)" stroke="#b8c4d4" stroke-width="2" />
          <rect x="475" y="109" width="215" height="12" rx="1" fill="rgba(122,212,230,0.07)" stroke="#9aa8ba" stroke-width="1.6" />
          <rect x="520" y="106" width="95" height="22" rx="3" fill="rgba(255,148,66,0.14)" stroke="#b8c4d4" stroke-width="1.8" />
          <line x1="535" y1="108" x2="535" y2="126" stroke="#9aa8ba" stroke-width="1.2" />
          <line x1="555" y1="108" x2="555" y2="126" stroke="#9aa8ba" stroke-width="1.2" />
          <line x1="575" y1="108" x2="575" y2="126" stroke="#9aa8ba" stroke-width="1.2" />
          <line x1="595" y1="108" x2="595" y2="126" stroke="#9aa8ba" stroke-width="1.2" />
          <line x1="298" y1="86" x2="465" y2="86" stroke="rgba(122,212,230,0.45)" stroke-width="1.5" stroke-dasharray="8 4" />
        `,
        anchors: DEFAULT_WEAPON_ANCHORS
      },
      sniper: {
        label: "SNIPER RIFLE",
        silhouette: `
          <polygon points="118,100 250,94 250,126 125,148 112,138" fill="rgba(122,212,230,0.06)" stroke="#9aa8ba" stroke-width="2" />
          <rect x="148" y="84" width="68" height="10" rx="2" fill="rgba(255,148,66,0.14)" stroke="#9aa8ba" stroke-width="1.4" />
          <rect x="250" y="92" width="210" height="36" rx="3" fill="rgba(122,212,230,0.1)" stroke="#b8c4d4" stroke-width="2.2" />
          <rect x="460" y="96" width="150" height="22" rx="2" fill="rgba(122,212,230,0.07)" stroke="#9aa8ba" stroke-width="1.8" />
          <rect x="610" y="100" width="168" height="10" rx="1" fill="rgba(154,168,186,0.16)" stroke="#b8c4d4" stroke-width="2" />
          <rect x="778" y="96" width="28" height="18" rx="1" fill="rgba(255,148,66,0.18)" stroke="#b8c4d4" stroke-width="1.6" />
          <rect x="330" y="64" width="135" height="18" rx="4" fill="rgba(122,212,230,0.12)" stroke="#7ad4e6" stroke-width="1.5" stroke-dasharray="5 3" />
          <polygon points="278,128 302,128 292,168 268,166" fill="rgba(154,168,186,0.1)" stroke="#9aa8ba" stroke-width="1.8" />
          <rect x="368" y="128" width="44" height="30" rx="2" fill="rgba(122,212,230,0.08)" stroke="#9aa8ba" stroke-width="1.6" />
          <line x1="590" y1="118" x2="625" y2="164" stroke="#9aa8ba" stroke-width="2" />
          <line x1="590" y1="118" x2="572" y2="164" stroke="#9aa8ba" stroke-width="1.6" stroke-dasharray="4 3" />
        `,
        anchors: [
          { id: "Top",      cx: 400, cy: 72,  x2: 435, y2: 34,  x3: 560, tx: 442, ty: 28 },
          { id: "Barrel",   cx: 788, cy: 105, x2: 805, y2: 50,  x3: 900, tx: 810, ty: 44 },
          { id: "Under",    cx: 590, cy: 122, x2: 635, y2: 178, x3: 775, tx: 642, ty: 172 },
          { id: "Side",     cx: 530, cy: 106, x2: 600, y2: 54,  x3: 730, tx: 608, ty: 48 },
          { id: "Stock",    cx: 182, cy: 112, x2: 150, y2: 50,  x3: 24,  tx: 28,  ty: 44 },
          { id: "Internal", cx: 340, cy: 112, x2: 245, y2: 184, x3: 46,  tx: 52,  ty: 178 }
        ]
      },
      heavy: {
        label: "HEAVY / MG",
        silhouette: `
          <polygon points="140,98 250,92 250,132 146,144" fill="rgba(122,212,230,0.06)" stroke="#9aa8ba" stroke-width="2" />
          <rect x="250" y="84" width="290" height="54" rx="4" fill="rgba(122,212,230,0.11)" stroke="#b8c4d4" stroke-width="2.4" />
          <path d="M 320 84 L 334 64 L 465 64 L 478 84" fill="none" stroke="#9aa8ba" stroke-width="2.2" />
          <rect x="540" y="92" width="185" height="22" rx="2" fill="rgba(154,168,186,0.14)" stroke="#b8c4d4" stroke-width="2.2" />
          <rect x="540" y="116" width="140" height="10" rx="1" fill="rgba(122,212,230,0.08)" stroke="#9aa8ba" stroke-width="1.5" />
          <rect x="725" y="89" width="32" height="28" rx="2" fill="rgba(255,148,66,0.18)" stroke="#b8c4d4" stroke-width="1.8" />
          <rect x="375" y="138" width="96" height="48" rx="3" fill="rgba(255,148,66,0.12)" stroke="#b8c4d4" stroke-width="2" />
          <line x1="395" y1="148" x2="452" y2="148" stroke="#FF9442" stroke-width="1.4" stroke-dasharray="6 4" />
          <polygon points="278,138 308,138 296,178 268,176" fill="rgba(154,168,186,0.1)" stroke="#9aa8ba" stroke-width="1.8" />
        `,
        anchors: DEFAULT_WEAPON_ANCHORS
      },
      launcher: {
        label: "LAUNCHER / EXOTIC",
        silhouette: `
          <rect x="195" y="82" width="520" height="52" rx="10" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.4" />
          <rect x="172" y="76" width="24" height="64" rx="3" fill="rgba(154,168,186,0.14)" stroke="#9aa8ba" stroke-width="2" />
          <rect x="715" y="74" width="28" height="68" rx="3" fill="rgba(255,148,66,0.16)" stroke="#b8c4d4" stroke-width="2" />
          <circle cx="430" cy="108" r="24" fill="rgba(122,212,230,0.1)" stroke="#7ad4e6" stroke-width="1.5" stroke-dasharray="6 3" />
          <polygon points="328,134 358,134 344,178 318,176" fill="rgba(154,168,186,0.12)" stroke="#9aa8ba" stroke-width="1.8" />
          <polygon points="518,134 544,134 538,172 514,172" fill="rgba(154,168,186,0.12)" stroke="#9aa8ba" stroke-width="1.8" />
          <line x1="250" y1="78" x2="660" y2="78" stroke="rgba(122,212,230,0.45)" stroke-width="1.5" stroke-dasharray="8 4" />
        `,
        anchors: DEFAULT_WEAPON_ANCHORS
      },
      bow: {
        label: "BOW / CROSSBOW",
        silhouette: `
          <path d="M 275 46 Q 480 62 645 46" fill="none" stroke="#b8c4d4" stroke-width="3" />
          <path d="M 275 174 Q 480 158 645 174" fill="none" stroke="#b8c4d4" stroke-width="3" />
          <line x1="275" y1="46" x2="275" y2="174" stroke="rgba(122,212,230,0.55)" stroke-width="1.4" stroke-dasharray="5 4" />
          <line x1="645" y1="46" x2="645" y2="174" stroke="rgba(122,212,230,0.55)" stroke-width="1.4" stroke-dasharray="5 4" />
          <rect x="305" y="102" width="320" height="16" rx="3" fill="rgba(122,212,230,0.1)" stroke="#b8c4d4" stroke-width="2" />
          <polygon points="625,104 675,110 625,116" fill="rgba(255,148,66,0.22)" stroke="#FF9442" stroke-width="1.6" />
          <circle cx="460" cy="110" r="14" fill="rgba(122,212,230,0.12)" stroke="#7ad4e6" stroke-width="1.5" />
        `,
        anchors: DEFAULT_WEAPON_ANCHORS
      },
      blade: {
        label: "BLADE / MELEE",
        silhouette: `
          <polygon points="260,118 650,96 715,108 650,122 260,126" fill="rgba(122,212,230,0.08)" stroke="#b8c4d4" stroke-width="2.2" />
          <line x1="270" y1="112" x2="675" y2="108" stroke="rgba(122,212,230,0.45)" stroke-width="1.2" stroke-dasharray="6 4" />
          <rect x="235" y="92" width="24" height="50" rx="2" fill="rgba(255,148,66,0.16)" stroke="#b8c4d4" stroke-width="2" />
          <rect x="155" y="109" width="80" height="18" rx="3" fill="rgba(154,168,186,0.14)" stroke="#9aa8ba" stroke-width="2" />
        `,
        anchors: [
          { id: "Internal", cx: 460, cy: 110, x2: 495, y2: 52, x3: 660, tx: 502, ty: 46 }
        ]
      },
      club: {
        label: "CLUB / IMPACT",
        silhouette: `
          <rect x="220" y="102" width="130" height="18" rx="4" fill="rgba(154,168,186,0.14)" stroke="#9aa8ba" stroke-width="2" />
          <rect x="350" y="96" width="320" height="30" rx="6" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.2" />
          <rect x="615" y="92" width="68" height="38" rx="5" fill="rgba(255,148,66,0.15)" stroke="#FF9442" stroke-width="1.8" />
          <line x1="372" y1="111" x2="600" y2="111" stroke="rgba(122,212,230,0.4)" stroke-width="1.4" stroke-dasharray="8 4" />
        `,
        anchors: [
          { id: "Internal", cx: 480, cy: 111, x2: 520, y2: 52, x3: 685, tx: 528, ty: 46 }
        ]
      },

      // === FORDON & DRÖNARE ===
      bike: {
        label: "BIKE / SCOOTER",
        silhouette: `
          <circle cx="320" cy="148" r="32" fill="rgba(122,212,230,0.06)" stroke="#b8c4d4" stroke-width="2.2" />
          <circle cx="320" cy="148" r="14" fill="none" stroke="#7ad4e6" stroke-width="1.3" stroke-dasharray="4 3" />
          <circle cx="600" cy="148" r="32" fill="rgba(122,212,230,0.06)" stroke="#b8c4d4" stroke-width="2.2" />
          <circle cx="600" cy="148" r="14" fill="none" stroke="#7ad4e6" stroke-width="1.3" stroke-dasharray="4 3" />
          <polygon points="320,148 390,94 520,88 575,112 600,148 505,148 420,148" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2" />
          <line x1="510" y1="88" x2="555" y2="66" stroke="#b8c4d4" stroke-width="2.2" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      car: {
        label: "CAR / SEDAN",
        silhouette: `
          <polygon points="245,144 262,98 345,68 548,68 628,100 688,112 688,144" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.2" />
          <polygon points="356,78 468,78 468,102 332,102" fill="rgba(122,212,230,0.13)" stroke="#7ad4e6" stroke-width="1.2" />
          <polygon points="480,78 546,78 606,102 480,102" fill="rgba(122,212,230,0.13)" stroke="#7ad4e6" stroke-width="1.2" />
          <circle cx="345" cy="148" r="28" fill="#12151c" stroke="#b8c4d4" stroke-width="2.2" />
          <circle cx="345" cy="148" r="12" fill="none" stroke="#7ad4e6" stroke-width="1.3" stroke-dasharray="4 3" />
          <circle cx="592" cy="148" r="28" fill="#12151c" stroke="#b8c4d4" stroke-width="2.2" />
          <circle cx="592" cy="148" r="12" fill="none" stroke="#7ad4e6" stroke-width="1.3" stroke-dasharray="4 3" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      truck: {
        label: "TRUCK / VAN / ARMORED",
        silhouette: `
          <polygon points="235,146 235,62 565,62 615,96 688,104 688,146" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.4" />
          <rect x="258" y="76" width="248" height="36" rx="2" fill="rgba(122,212,230,0.07)" stroke="#7ad4e6" stroke-width="1.3" stroke-dasharray="6 3" />
          <polygon points="524,74 562,74 606,104 524,104" fill="rgba(122,212,230,0.14)" stroke="#7ad4e6" stroke-width="1.4" />
          <circle cx="335" cy="150" r="30" fill="#12151c" stroke="#b8c4d4" stroke-width="2.4" />
          <circle cx="335" cy="150" r="13" fill="none" stroke="#7ad4e6" stroke-width="1.4" stroke-dasharray="4 3" />
          <circle cx="598" cy="150" r="30" fill="#12151c" stroke="#b8c4d4" stroke-width="2.4" />
          <circle cx="598" cy="150" r="13" fill="none" stroke="#7ad4e6" stroke-width="1.4" stroke-dasharray="4 3" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      boat: {
        label: "WATERCRAFT / HOVERCRAFT",
        silhouette: `
          <polygon points="235,120 685,120 645,160 275,160" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.2" />
          <polygon points="340,120 375,78 525,78 575,120" fill="rgba(122,212,230,0.12)" stroke="#b8c4d4" stroke-width="2" />
          <polygon points="465,86 520,86 552,114 465,114" fill="rgba(122,212,230,0.18)" stroke="#7ad4e6" stroke-width="1.3" />
          <path d="M 225 168 Q 310 158 395 168 T 565 168 T 705 168" fill="none" stroke="rgba(122,212,230,0.45)" stroke-width="1.5" stroke-dasharray="8 4" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      submarine: {
        label: "SUBMARINE",
        silhouette: `
          <ellipse cx="465" cy="126" rx="220" ry="34" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.2" />
          <polygon points="415,92 430,56 502,56 516,92" fill="rgba(122,212,230,0.12)" stroke="#b8c4d4" stroke-width="2" />
          <line x1="465" y1="56" x2="465" y2="38" stroke="#7ad4e6" stroke-width="2" />
          <polygon points="245,112 220,96 220,156 245,140" fill="rgba(255,148,66,0.14)" stroke="#9aa8ba" stroke-width="1.8" />
          <line x1="300" y1="126" x2="645" y2="126" stroke="rgba(122,212,230,0.35)" stroke-width="1.3" stroke-dasharray="8 4" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      aircraft: {
        label: "AIRCRAFT / VTOL",
        silhouette: `
          <polygon points="235,118 320,96 635,96 710,118 635,134 320,134" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.2" />
          <polygon points="248,96 278,56 322,56 306,96" fill="rgba(122,212,230,0.1)" stroke="#9aa8ba" stroke-width="2" />
          <polygon points="420,96 475,54 535,54 510,96" fill="rgba(122,212,230,0.07)" stroke="#7ad4e6" stroke-width="1.6" />
          <polygon points="420,134 475,172 535,172 510,134" fill="rgba(122,212,230,0.07)" stroke="#7ad4e6" stroke-width="1.6" />
          <polygon points="572,102 632,102 678,116 572,116" fill="rgba(122,212,230,0.2)" stroke="#7ad4e6" stroke-width="1.4" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      rotorcraft: {
        label: "ROTORCRAFT",
        silhouette: `
          <line x1="255" y1="54" x2="665" y2="54" stroke="#FF9442" stroke-width="2.6" stroke-dasharray="16 6" />
          <line x1="465" y1="54" x2="465" y2="82" stroke="#b8c4d4" stroke-width="3" />
          <polygon points="365,82 548,82 618,114 590,144 375,144" fill="rgba(122,212,230,0.1)" stroke="#b8c4d4" stroke-width="2.2" />
          <polygon points="245,108 375,102 375,126 245,120" fill="rgba(122,212,230,0.07)" stroke="#9aa8ba" stroke-width="2" />
          <circle cx="245" cy="114" r="18" fill="none" stroke="#7ad4e6" stroke-width="1.6" stroke-dasharray="5 3" />
          <polyline points="405,144 388,168 575,168 558,144" fill="none" stroke="#9aa8ba" stroke-width="2.2" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      drone_micro: {
        label: "MICRO / MINI DRONE",
        silhouette: `
          <ellipse cx="460" cy="114" rx="54" ry="26" fill="rgba(122,212,230,0.11)" stroke="#b8c4d4" stroke-width="2.2" />
          <circle cx="492" cy="114" r="10" fill="rgba(255,148,66,0.2)" stroke="#FF9442" stroke-width="1.6" />
          <line x1="340" y1="78" x2="418" y2="100" stroke="#9aa8ba" stroke-width="2" />
          <line x1="580" y1="78" x2="502" y2="100" stroke="#9aa8ba" stroke-width="2" />
          <line x1="340" y1="150" x2="418" y2="128" stroke="#9aa8ba" stroke-width="2" />
          <line x1="580" y1="150" x2="502" y2="128" stroke="#9aa8ba" stroke-width="2" />
          <ellipse cx="340" cy="78" rx="44" ry="10" fill="none" stroke="#7ad4e6" stroke-width="1.6" stroke-dasharray="6 4" />
          <ellipse cx="580" cy="78" rx="44" ry="10" fill="none" stroke="#7ad4e6" stroke-width="1.6" stroke-dasharray="6 4" />
          <ellipse cx="340" cy="150" rx="44" ry="10" fill="none" stroke="#7ad4e6" stroke-width="1.6" stroke-dasharray="6 4" />
          <ellipse cx="580" cy="150" rx="44" ry="10" fill="none" stroke="#7ad4e6" stroke-width="1.6" stroke-dasharray="6 4" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      drone_rotor: {
        label: "ROTOR DRONE",
        silhouette: `
          <line x1="250" y1="68" x2="670" y2="68" stroke="#FF9442" stroke-width="2.4" stroke-dasharray="14 6" />
          <line x1="460" y1="68" x2="460" y2="92" stroke="#b8c4d4" stroke-width="2.5" />
          <ellipse cx="460" cy="116" rx="110" ry="28" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2" />
          <circle cx="525" cy="116" r="11" fill="rgba(122,212,230,0.2)" stroke="#7ad4e6" stroke-width="1.5" />
          <polyline points="385,140 360,174 560,174 535,140" fill="none" stroke="#9aa8ba" stroke-width="2" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      drone_ground: {
        label: "COMBAT GROUND DRONE",
        silhouette: `
          <polygon points="315,126 345,84 575,84 605,126" fill="rgba(122,212,230,0.1)" stroke="#b8c4d4" stroke-width="2.2" />
          <rect x="412" y="60" width="96" height="24" rx="4" fill="rgba(255,148,66,0.14)" stroke="#b8c4d4" stroke-width="1.8" />
          <rect x="295" y="126" width="330" height="42" rx="21" fill="#12151c" stroke="#b8c4d4" stroke-width="2.4" />
          <circle cx="332" cy="147" r="13" fill="none" stroke="#7ad4e6" stroke-width="1.5" />
          <circle cx="396" cy="147" r="13" fill="none" stroke="#7ad4e6" stroke-width="1.5" />
          <circle cx="460" cy="147" r="13" fill="none" stroke="#7ad4e6" stroke-width="1.5" />
          <circle cx="524" cy="147" r="13" fill="none" stroke="#7ad4e6" stroke-width="1.5" />
          <circle cx="588" cy="147" r="13" fill="none" stroke="#7ad4e6" stroke-width="1.5" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      drone_anthro: {
        label: "ANTHRO DRONE",
        silhouette: `
          <circle cx="460" cy="52" r="18" fill="rgba(122,212,230,0.11)" stroke="#b8c4d4" stroke-width="2" />
          <rect x="424" y="76" width="72" height="58" rx="6" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2" />
          <line x1="424" y1="88" x2="365" y2="128" stroke="#9aa8ba" stroke-width="2.5" />
          <line x1="496" y1="88" x2="555" y2="128" stroke="#9aa8ba" stroke-width="2.5" />
          <line x1="442" y1="134" x2="428" y2="184" stroke="#9aa8ba" stroke-width="2.5" />
          <line x1="478" y1="134" x2="492" y2="184" stroke="#9aa8ba" stroke-width="2.5" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },
      drone_missile: {
        label: "MISSILE DRONE",
        silhouette: `
          <polygon points="245,98 620,98 700,114 620,130 245,130" fill="rgba(122,212,230,0.1)" stroke="#b8c4d4" stroke-width="2.2" />
          <polygon points="255,98 220,66 285,66 305,98" fill="rgba(255,148,66,0.15)" stroke="#9aa8ba" stroke-width="1.8" />
          <polygon points="255,130 220,162 285,162 305,130" fill="rgba(255,148,66,0.15)" stroke="#9aa8ba" stroke-width="1.8" />
          <polygon points="445,98 475,72 515,72 495,98" fill="rgba(122,212,230,0.08)" stroke="#7ad4e6" stroke-width="1.4" />
          <polygon points="445,130 475,156 515,156 495,130" fill="rgba(122,212,230,0.08)" stroke="#7ad4e6" stroke-width="1.4" />
        `,
        anchors: DEFAULT_VEHICLE_ANCHORS
      },

      // === ELEKTRONIK & UTRUSTNING ===
      vision: {
        label: "VISION / OPTICS",
        silhouette: `
          <rect x="315" y="72" width="128" height="74" rx="18" fill="rgba(122,212,230,0.1)" stroke="#b8c4d4" stroke-width="2.2" />
          <rect x="477" y="72" width="128" height="74" rx="18" fill="rgba(122,212,230,0.1)" stroke="#b8c4d4" stroke-width="2.2" />
          <path d="M 443 102 Q 460 88 477 102" fill="none" stroke="#b8c4d4" stroke-width="2.4" />
          <circle cx="379" cy="109" r="22" fill="none" stroke="#7ad4e6" stroke-width="1.5" stroke-dasharray="5 3" />
          <circle cx="541" cy="109" r="22" fill="none" stroke="#7ad4e6" stroke-width="1.5" stroke-dasharray="5 3" />
          <circle cx="541" cy="109" r="8" fill="rgba(255,148,66,0.22)" stroke="#FF9442" stroke-width="1.4" />
        `
      },
      audio: {
        label: "AUDIO DEVICE",
        silhouette: `
          <path d="M 358 122 A 102 74 0 0 1 562 122" fill="none" stroke="#b8c4d4" stroke-width="3" />
          <rect x="336" y="106" width="38" height="62" rx="12" fill="rgba(122,212,230,0.12)" stroke="#b8c4d4" stroke-width="2.2" />
          <rect x="546" y="106" width="38" height="62" rx="12" fill="rgba(122,212,230,0.12)" stroke="#b8c4d4" stroke-width="2.2" />
          <path d="M 418 118 Q 460 82 502 118" fill="none" stroke="#7ad4e6" stroke-width="1.6" stroke-dasharray="4 3" />
          <path d="M 432 132 Q 460 108 488 132" fill="none" stroke="#FF9442" stroke-width="1.6" />
        `
      },
      commlink: {
        label: "COMMLINK",
        silhouette: `
          <rect x="372" y="54" width="176" height="114" rx="10" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.2" />
          <rect x="388" y="68" width="122" height="86" rx="4" fill="rgba(122,212,230,0.12)" stroke="#7ad4e6" stroke-width="1.4" />
          <circle cx="528" cy="111" r="8" fill="rgba(255,148,66,0.2)" stroke="#FF9442" stroke-width="1.4" />
          <line x1="402" y1="88" x2="494" y2="88" stroke="rgba(122,212,230,0.45)" stroke-width="1.3" />
          <line x1="402" y1="106" x2="478" y2="106" stroke="rgba(122,212,230,0.45)" stroke-width="1.3" />
          <line x1="402" y1="124" x2="462" y2="124" stroke="rgba(122,212,230,0.45)" stroke-width="1.3" />
        `
      },
      cyberdeck: {
        label: "CYBERDECK",
        silhouette: `
          <polygon points="315,72 605,72 628,154 292,154" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.2" />
          <rect x="334" y="84" width="160" height="28" rx="3" fill="rgba(122,212,230,0.14)" stroke="#7ad4e6" stroke-width="1.4" />
          <rect x="506" y="84" width="84" height="28" rx="3" fill="rgba(255,148,66,0.14)" stroke="#FF9442" stroke-width="1.4" />
          <rect x="322" y="122" width="276" height="22" rx="2" fill="rgba(154,168,186,0.1)" stroke="#9aa8ba" stroke-width="1.4" stroke-dasharray="10 4" />
        `
      },
      rcc: {
        label: "RIGGER CONSOLE",
        silhouette: `
          <rect x="318" y="68" width="284" height="96" rx="8" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.2" />
          <line x1="348" y1="68" x2="348" y2="38" stroke="#7ad4e6" stroke-width="2" />
          <line x1="572" y1="68" x2="572" y2="38" stroke="#7ad4e6" stroke-width="2" />
          <rect x="338" y="84" width="144" height="64" rx="4" fill="rgba(122,212,230,0.12)" stroke="#7ad4e6" stroke-width="1.4" />
          <circle cx="540" cy="116" r="24" fill="rgba(255,148,66,0.1)" stroke="#FF9442" stroke-width="1.8" />
          <line x1="540" y1="116" x2="556" y2="100" stroke="#FF9442" stroke-width="2" />
        `
      },
      sensor: {
        label: "SENSOR / SECURITY",
        silhouette: `
          <polygon points="360,72 560,72 590,112 560,152 360,152 330,112" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.2" />
          <circle cx="460" cy="112" r="28" fill="rgba(122,212,230,0.12)" stroke="#7ad4e6" stroke-width="1.6" />
          <circle cx="460" cy="112" r="12" fill="rgba(255,148,66,0.2)" stroke="#FF9442" stroke-width="1.5" />
          <line x1="418" y1="112" x2="502" y2="112" stroke="rgba(122,212,230,0.4)" stroke-width="1.2" />
          <line x1="460" y1="78" x2="460" y2="146" stroke="rgba(122,212,230,0.4)" stroke-width="1.2" />
        `
      },
      gear_generic: {
        label: "GEAR MODULE",
        silhouette: `
          <rect x="330" y="64" width="260" height="96" rx="8" fill="rgba(122,212,230,0.08)" stroke="#b8c4d4" stroke-width="2" />
          <rect x="352" y="82" width="132" height="60" rx="3" fill="rgba(122,212,230,0.1)" stroke="#7ad4e6" stroke-width="1.3" />
          <circle cx="536" cy="112" r="24" fill="rgba(255,148,66,0.08)" stroke="#b8c4d4" stroke-width="1.8" />
          <circle cx="536" cy="112" r="10" fill="none" stroke="#FF9442" stroke-width="1.3" />
          <line x1="362" y1="100" x2="472" y2="100" stroke="rgba(122,212,230,0.4)" stroke-width="1" />
          <line x1="362" y1="116" x2="452" y2="116" stroke="rgba(122,212,230,0.4)" stroke-width="1" />
        `
      },

      // === CYBERWARE / AUGMENTATIONS ===
      cyberlimb: {
        label: "CYBERLIMB",
        silhouette: `
          <polygon points="270,96 420,86 436,126 280,132" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.2" />
          <circle cx="440" cy="108" r="18" fill="rgba(255,148,66,0.16)" stroke="#FF9442" stroke-width="2" />
          <polygon points="458,92 610,98 606,124 456,126" fill="rgba(122,212,230,0.1)" stroke="#b8c4d4" stroke-width="2.2" />
          <polygon points="610,96 654,90 664,110 652,128 606,124" fill="rgba(154,168,186,0.12)" stroke="#7ad4e6" stroke-width="1.8" />
        `
      },
      eyeware: {
        label: "CYBEREYE",
        silhouette: `
          <circle cx="460" cy="110" r="56" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.2" />
          <circle cx="460" cy="110" r="34" fill="rgba(122,212,230,0.12)" stroke="#7ad4e6" stroke-width="1.6" stroke-dasharray="6 3" />
          <circle cx="460" cy="110" r="14" fill="rgba(255,148,66,0.22)" stroke="#FF9442" stroke-width="1.8" />
          <line x1="382" y1="110" x2="416" y2="110" stroke="#7ad4e6" stroke-width="1.4" />
          <line x1="504" y1="110" x2="538" y2="110" stroke="#7ad4e6" stroke-width="1.4" />
        `
      },
      earware: {
        label: "CYBEREAR",
        silhouette: `
          <path d="M 432 62 C 488 54 516 96 492 140 C 476 168 432 164 432 136" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.4" />
          <circle cx="458" cy="110" r="18" fill="rgba(255,148,66,0.16)" stroke="#FF9442" stroke-width="1.8" />
          <path d="M 380 92 Q 396 110 380 128 M 360 80 Q 384 110 360 140" fill="none" stroke="#7ad4e6" stroke-width="1.6" />
        `
      },
      implant_core: {
        label: "IMPLANT CORE",
        silhouette: `
          <polygon points="365,68 555,68 585,112 555,156 365,156 335,112" fill="rgba(122,212,230,0.09)" stroke="#b8c4d4" stroke-width="2.2" />
          <rect x="412" y="86" width="96" height="52" rx="4" fill="rgba(255,148,66,0.12)" stroke="#FF9442" stroke-width="1.6" />
          <line x1="350" y1="112" x2="412" y2="112" stroke="#7ad4e6" stroke-width="1.6" />
          <line x1="508" y1="112" x2="570" y2="112" stroke="#7ad4e6" stroke-width="1.6" />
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

  return {
    WEAPON_CATEGORY_MAP,
    VEHICLE_CATEGORY_MAP,
    GEAR_CATEGORY_MAP,
    AUG_CATEGORY_MAP,
    resolveKey,
    getPlaceholder
  };
})();
