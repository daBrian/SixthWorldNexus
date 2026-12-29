// @ts-check
/**
 * SIXTH WORLD NEXUS UI — v3.1.3 WAVE 4: MODULAR PARAMETRIC CAD ARMOR & CYBERWARE ENGINE
 * Genererar detaljerade, kollisionsfria CAD-ritningar (920x220) för samtliga ~564 rustningar & implantat:
 * - 8 rustningssiluetter (Jacket, Coat/Duster, Vest, Suit/Fashion, Full Body/Mil-Spec, Chameleon, Helmet, Shield)
 * - 8 anatomiska cyberware-/bioware-siluetter (Cyberarm, Cyberleg, Cybertorso, Cyberskull,
 *   Cybereye, Cyberear, Neural/Headware, Bodyware/Organs) med exakta anatomiska modAnchors.
 * 100 % offline, noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5SchematicModularArmorCyber = (function () {
  function makeCode(name, fallback) {
    const clean = String(name || fallback || "CAD-01").replace(/[^a-z0-9\s-]/gi, " ").trim();
    const parts = clean.split(/[\s-]+/).filter(Boolean);
    if (!parts.length) return fallback || "CAD-01";
    return parts.slice(0, 2).map(p => p.slice(0, 3).toUpperCase()).join("-");
  }

  function resolveArmorClass(name, category) {
    const hay = `${name || ""} ${category || ""}`.toLowerCase();
    if (/shield/.test(hay)) return "shield";
    if (/helmet|mask|ballistic mask/.test(hay)) return "helmet";
    if (/full body|mil-spec|hardened|security armor|swat|riot|hazmat|diving|coldsuit|bunker/.test(hay)) return "full_body";
    if (/chameleon|sneaking|stealth|ruthenium/.test(hay)) return "chameleon";
    if (/\bcoat\b|duster|trench|cloak|overcoat|greatcoat/.test(hay)) return "coat";
    if (/\bvest\b|concealable|vitals/.test(hay)) return "vest";
    if (/suit|actioneer|synergist|fashion|mortimer|berwick|zoé|vashon|executive|clothing|dress/.test(hay)) return "suit";
    return "jacket";
  }

  function resolveCyberClass(name, category) {
    const hay = `${name || ""} ${category || ""}`.toLowerCase();
    if (/cyberarm|full arm|lower arm|upper arm|cyberhand|hand razor|spur|cyberfinger|arm/.test(hay)) return "cyberarm";
    if (/cyberleg|full leg|lower leg|cyberfoot|skimmer|hydraulic jack|leg/.test(hay)) return "cyberleg";
    if (/cybertorso|torso/.test(hay)) return "cybertorso";
    if (/cyberskull|skull/.test(hay)) return "cyberskull";
    if (/eyeware|cybereye|cat's eyes|smartlink|low-light|thermographic|vision|ocular|retinal/.test(hay)) return "cybereye";
    if (/earware|cyberear|audio|hearing|damper|select sound|spatial|balance/.test(hay)) return "cyberear";
    if (/headware|datajack|control rig|simrig|wired reflexes|synaptic|move-by-wire|cerebral|mnemonic|pain editor|skillwire|neural/.test(hay)) return "neural";
    return "bodyware";
  }

  function renderModularArmor(name, key, mfrKey, pal, meta) {
    const cls = resolveArmorClass(name, meta?.category);
    const code = makeCode(name, "ARM");
    const ratingStr = meta?.armor ? `A:${meta.armor}` : "";
    let svg = "";
    let bounds = { left: 368, right: 552, top: 26, bottom: 194 };
    let modAnchors = { lining: [460, 114], coating: [418, 72], tactical: [506, 134], sensor: [460, 48] };

    if (cls === "helmet") {
      bounds = { left: 386, right: 534, top: 34, bottom: 184 };
      modAnchors = { lining: [460, 80], coating: [420, 66], tactical: [460, 146], sensor: [508, 102] };
      svg = `<g data-swn-modular-armor="helmet">
        <path d="M 398 122 C 394 64, 424 38, 460 38 C 496 38, 526 64, 522 122 L 512 168 L 408 168 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2.2" />
        <path d="M 416 96 H 504 L 496 126 H 424 Z" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.8" />
        <line x1="428" y1="110" x2="492" y2="110" stroke="${pal.accent}" stroke-width="1.1" stroke-dasharray="6 4" />
        <text x="460" y="156" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">${code} ${ratingStr}</text>
      </g>`;
    } else if (cls === "shield") {
      bounds = { left: 392, right: 528, top: 26, bottom: 194 };
      modAnchors = { lining: [460, 126], coating: [422, 82], tactical: [498, 142], sensor: [460, 62] };
      svg = `<g data-swn-modular-armor="shield">
        <path d="M 404 34 H 516 L 522 134 L 460 188 L 398 134 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2.2" />
        <rect x="422" y="54" width="76" height="22" rx="4" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.6" />
        <path d="M 460 88 V 168 M 424 122 H 496" stroke="${pal.panel}" stroke-width="1.2" />
        <text x="460" y="148" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">${code} ${ratingStr}</text>
      </g>`;
    } else if (cls === "full_body" || cls === "chameleon") {
      const isCham = cls === "chameleon";
      bounds = { left: 344, right: 576, top: 22, bottom: 196 };
      modAnchors = { lining: [460, 108], coating: [414, 72], tactical: [506, 128], sensor: [460, 42] };
      svg = `<g data-swn-modular-armor="${cls}">
        <!-- Hjälm / huva -->
        <ellipse cx="460" cy="40" rx="18" ry="16" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.8" />
        <line x1="448" y1="40" x2="472" y2="40" stroke="${pal.teal}" stroke-width="2" />
        <!-- Pansarkropp & axelplåtar -->
        <path d="M 426 60 L 368 78 L 352 132 L 378 138 L 404 94 L 414 140 L 404 192 H 442 L 456 148 H 464 L 478 192 H 516 L 506 140 L 516 94 L 542 138 L 568 132 L 552 78 L 494 60 Z"
          fill="${pal.fill1}" stroke="${isCham ? pal.teal : pal.outer}" stroke-width="2" stroke-dasharray="${isCham ? "6 3" : ""}" stroke-linejoin="round" />
        <polygon points="424,72 496,72 486,120 434,120" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.3" />
        <text x="460" y="100" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">${code} ${ratingStr}</text>
      </g>`;
    } else if (cls === "coat") {
      bounds = { left: 350, right: 570, top: 28, bottom: 194 };
      modAnchors = { lining: [460, 112], coating: [414, 72], tactical: [502, 138], sensor: [460, 46] };
      svg = `<g data-swn-modular-armor="coat">
        <!-- Hög uppvikt noir-krage + utställd trenchcoat med frontslits -->
        <path d="M 432 34 L 460 54 L 488 34 L 504 54 L 560 76 L 546 132 L 520 126 L 512 88 L 526 190 H 468 L 460 138 L 452 190 H 394 L 408 88 L 400 126 L 374 132 L 360 76 L 416 54 Z"
          fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
        <line x1="460" y1="54" x2="460" y2="138" stroke="${pal.accent}" stroke-width="1.4" />
        <line x1="406" y1="118" x2="514" y2="118" stroke="${pal.panel}" stroke-width="2" />
        <text x="460" y="96" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">${code} ${ratingStr}</text>
      </g>`;
    } else if (cls === "vest") {
      bounds = { left: 394, right: 526, top: 40, bottom: 176 };
      modAnchors = { lining: [460, 112], coating: [424, 76], tactical: [494, 134], sensor: [460, 62] };
      svg = `<g data-swn-modular-armor="vest">
        <path d="M 424 46 H 444 L 460 70 L 476 46 H 496 L 518 76 L 512 168 H 408 L 402 76 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2.1" />
        <rect x="424" y="84" width="72" height="54" rx="4" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.3" />
        <path d="M 428 102 H 492 M 428 118 H 492" stroke="${pal.panel}" stroke-width="1.2" stroke-dasharray="8 4" />
        <text x="460" y="156" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">${code} ${ratingStr}</text>
      </g>`;
    } else {
      // jacket eller suit
      const isSuit = cls === "suit";
      bounds = { left: 356, right: 564, top: 32, bottom: 184 };
      modAnchors = { lining: [460, 110], coating: [414, 72], tactical: [502, 132], sensor: [460, 52] };
      svg = `<g data-swn-modular-armor="${cls}">
        <path d="M 430 40 L 460 66 L 490 40 L 554 68 L 544 134 L 516 128 L 510 86 L 512 174 H 408 L 410 86 L 404 128 L 376 134 L 366 68 Z"
          fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
        ${isSuit
          ? `<path d="M 436 46 L 460 98 L 484 46" fill="none" stroke="${pal.teal}" stroke-width="1.6" />`
          : `<polygon points="424,74 496,74 490,126 430,126" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.3" />`}
        <text x="460" y="154" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">${code} ${ratingStr}</text>
      </g>`;
    }

    return { svg, armorClass: cls, bounds, modAnchors };
  }

  function renderModularCyberware(name, key, mfrKey, pal, meta) {
    const cls = resolveCyberClass(name, meta?.category);
    const code = makeCode(name, "AUG");
    let svg = "";
    let bounds = { left: 260, right: 660, top: 44, bottom: 176 };
    let modAnchors = { plating: [460, 74], servo: [460, 118], tactical: [548, 112], sensor: [372, 92] };

    if (cls === "cyberarm" || cls === "cyberleg") {
      const isArm = cls === "cyberarm";
      bounds = { left: 248, right: 672, top: 56, bottom: 164 };
      modAnchors = { plating: [430, 82], servo: [460, 112], tactical: [570, 112], sensor: [340, 96] };
      svg = `<g data-swn-modular-cyber="${cls}">
        <!-- Proximalt fäste (axel/höft) + överarm/lårben -->
        <circle cx="294" cy="108" r="24" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.8" />
        <path d="M 314 90 L 456 92 L 456 126 L 314 128 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" />
        <!-- Armbåge / knä-servo -->
        <circle cx="468" cy="109" r="18" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.8" />
        <!-- Underarm / skenben -->
        <path d="M 484 95 L 604 98 L 604 122 L 484 124 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" />
        ${isArm
          ? `<path d="M 604 98 L 648 92 L 664 102 L 664 118 L 644 126 L 604 122 Z" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.8" />`
          : `<path d="M 604 96 L 634 96 L 658 148 L 614 152 L 604 124 Z" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.8" />`}
        <line x1="330" y1="109" x2="588" y2="109" stroke="${pal.panel}" stroke-width="1.2" stroke-dasharray="8 4" />
        <text x="386" y="113" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">${code}</text>
      </g>`;
    } else if (cls === "cybereye") {
      bounds = { left: 372, right: 548, top: 34, bottom: 186 };
      modAnchors = { lens: [460, 110], sensor: [516, 86], plating: [404, 86], servo: [460, 160] };
      svg = `<g data-swn-modular-cyber="cybereye">
        <circle cx="460" cy="110" r="68" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2.2" />
        <circle cx="460" cy="110" r="44" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.8" />
        <circle cx="460" cy="110" r="20" fill="${pal.fill1}" stroke="${pal.accent}" stroke-width="1.8" />
        <path d="M 460 46 V 66 M 460 154 V 174 M 396 110 H 416 M 504 110 H 524" stroke="${pal.panel}" stroke-width="1.4" />
        <text x="460" y="113" text-anchor="middle" fill="${pal.accent}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
      </g>`;
    } else if (cls === "cyberear") {
      bounds = { left: 386, right: 534, top: 32, bottom: 188 };
      modAnchors = { audio: [460, 110], sensor: [506, 82], plating: [416, 82], servo: [460, 160] };
      svg = `<g data-swn-modular-cyber="cyberear">
        <path d="M 454 38 C 504 38, 526 76, 514 126 C 504 166, 466 184, 434 176 C 414 170, 404 152, 412 134 C 420 116, 434 116, 434 96 C 434 74, 424 54, 454 38 Z"
          fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2.2" />
        <circle cx="464" cy="108" r="22" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.6" />
        <circle cx="464" cy="108" r="9" fill="${pal.accent}" opacity="0.8" />
        <text x="460" y="154" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
      </g>`;
    } else if (cls === "cyberskull" || cls === "cybertorso") {
      const isSkull = cls === "cyberskull";
      bounds = { left: 374, right: 546, top: 28, bottom: 192 };
      modAnchors = { plating: [460, 74], servo: [460, 128], tactical: [516, 116], sensor: [460, 56] };
      svg = `<g data-swn-modular-cyber="${cls}">
        ${isSkull ? `
          <path d="M 404 106 C 400 54, 426 32, 460 32 C 494 32, 520 54, 516 106 L 502 152 L 486 178 H 434 L 418 152 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2.2" />
          <ellipse cx="436" cy="104" rx="14" ry="10" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.5" />
          <ellipse cx="484" cy="104" rx="14" ry="10" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.5" />
          <line x1="436" y1="154" x2="484" y2="154" stroke="${pal.accent}" stroke-width="1.5" />
        ` : `
          <polygon points="396,46 524,46 508,180 412,180" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2.2" />
          <rect x="422" y="66" width="76" height="44" rx="5" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.4" />
          <path d="M 426 126 H 494 M 430 144 H 490 M 434 162 H 486" stroke="${pal.teal}" stroke-width="1.4" />
        `}
        <text x="460" y="92" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">${code}</text>
      </g>`;
    } else if (cls === "neural") {
      bounds = { left: 294, right: 626, top: 44, bottom: 176 };
      modAnchors = { plating: [460, 62], servo: [460, 110], tactical: [572, 110], sensor: [346, 110] };
      svg = `<g data-swn-modular-cyber="neural">
        <polygon points="366,74 554,74 584,110 554,146 366,146 336,110" fill="${pal.fill1}" stroke="${pal.teal}" stroke-width="2" />
        <path d="M 304 94 H 348 M 304 110 H 336 M 304 126 H 348 M 572 94 H 616 M 584 110 H 616 M 572 126 H 616" stroke="${pal.accent}" stroke-width="1.8" />
        <circle cx="460" cy="110" r="24" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.6" />
        <text x="460" y="113" text-anchor="middle" fill="${pal.teal}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">${code}</text>
      </g>`;
    } else {
      // bodyware / bioware organ module
      bounds = { left: 326, right: 594, top: 48, bottom: 172 };
      modAnchors = { plating: [460, 66], servo: [460, 112], tactical: [544, 112], sensor: [376, 112] };
      svg = `<g data-swn-modular-cyber="bodyware">
        <rect x="346" y="64" width="228" height="92" rx="22" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" />
        <path d="M 374 110 H 418 L 434 82 L 456 138 L 478 92 L 494 110 H 546" fill="none" stroke="${pal.teal}" stroke-width="2" stroke-linejoin="round" />
        <text x="460" y="148" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">${code}</text>
      </g>`;
    }

    return { svg, cyberClass: cls, bounds, modAnchors };
  }

  return {
    resolveArmorClass,
    resolveCyberClass,
    renderModularArmor,
    renderModularCyberware
  };
})();
