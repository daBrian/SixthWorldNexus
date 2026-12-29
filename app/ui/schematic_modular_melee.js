// @ts-check
/**
 * SIXTH WORLD NEXUS UI — v3.1.3 WAVE 3: MODULAR PARAMETRIC CAD MELEE, ARCHERY & LAUNCHER ENGINE
 * Genererar detaljerade, kollisionsfria CAD-ritningar (920x220) för samtliga ~190+ närstrids-,
 * båg-, armborst-, granatkastar-, raketkastar- och eldkastarvapen:
 *   Katana, Straight Sword, Combat Knife, Polearm/Spear, Axe, Monowhip, Club/Stun Baton,
 *   Compound/Recurve Bow, Crossbow, Grenade/Missile Launcher & Flamethrower.
 * 100 % offline, noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5SchematicModularMelee = (function () {
  function hashStr(str) {
    let h = 2166136261;
    const s = String(str || "").toLowerCase();
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function makeCode(name) {
    const clean = String(name || "MLE-01").replace(/[^a-z0-9\s-]/gi, " ").trim();
    const parts = clean.split(/[\s-]+/).filter(Boolean);
    if (!parts.length) return "MLE-01";
    return parts.slice(0, 2).map(p => p.slice(0, 3).toUpperCase()).join("-");
  }

  function resolveMeleeClass(name, category, fallbackKey) {
    const cat = String(category || "").toLowerCase();
    // Standard-skjutvapenkategorier får ALDRIG kapas av närstrids-/kastar-/exotiska namn-regex (t.ex. "Crockett" -> rocket, "Hammerli" -> hammer, "Urban Striker" -> striker)!
    if (/^(sniper rifles|assault rifles|submachine guns|heavy pistols|light pistols|holdouts|machine pistols|shotguns|light machine guns|medium machine guns|heavy machine guns|assault cannons|sporting rifles|carbines|tasers|laser weapons)$/i.test(cat)) {
      return null;
    }
    const hay = `${name || ""} ${category || ""}`.toLowerCase();
    const nm = String(name || "").toLowerCase();
    // Exotiska närstrids- och avståndsvapen (unika special-CAD-siluetter)
    if (/chainsaw/i.test(nm)) return "exotic_chainsaw";
    if (/battering\s+ram/i.test(nm)) return "exotic_battering_ram";
    if (/shield/i.test(nm)) return "exotic_shield";
    if (/garrote/i.test(nm)) return "exotic_garrote";
    if (/chakram/i.test(nm)) return "exotic_chakram";
    if (/yo-?yo/i.test(nm)) return "exotic_yoyo";
    if (/skateboard|rolling\s+blades/i.test(nm)) return "exotic_skateboard";
    if (/injector\s+pen|pepper\s+punch\s+pen|spray\s+pen/i.test(nm)) return "exotic_pen";
    if (/fishing\s+rod/i.test(nm)) return "exotic_fishing_rod";
    if (/man-?catcher/i.test(nm)) return "exotic_mancatcher";
    if (/grapple\s+gun/i.test(nm)) return "exotic_grapple";
    if (/net\s+gun|retiarius/i.test(nm)) return "exotic_netgun";
    if (/sonic|screamer|screech|microwave|pain\s+inducer/i.test(nm)) return "exotic_sonic";
    if (/super\s+squirt|sprayer|firefighting|narcoject/i.test(nm)) return "exotic_sprayer";
    if (/dart\s+(pistol|rifle)|parashield/i.test(nm)) return "exotic_dart";
    if (/bracer/i.test(nm)) return "exotic_bracer";
    if (/gun\s+cane/i.test(nm)) return "exotic_cane";
    if (/blowgun/i.test(nm)) return "exotic_blowgun";
    if (/gyrojet|flare\s+launcher|simoom|puncheon/i.test(nm)) return "exotic_gyrojet";
    if (/stimtouch|hosiery/i.test(nm)) return "exotic_stimtouch";

    if (/flamethrower|flame/.test(hay)) return "flamethrower";
    if (/grenade\s+launcher|mgl|antioch|thumper|krime\s+(carpet|soldier\s+gl)|gl\b/.test(hay)) return "grenade_launcher";
    if (/missile|rocket|panzer|striker|ballista|launcher/.test(hay) || fallbackKey === "launcher") return "launcher";
    if (/crossbow/.test(hay)) return "crossbow";
    if (/\bbow\b|bows/.test(hay) || fallbackKey === "bow") return "bow";
    if (/monofilament whip|monowhip|\bwhip\b/.test(hay)) return "monowhip";
    if (/polearm|spear|halberd|glaive|naginata|lance|pitchfork/.test(hay)) return "polearm";
    if (/\baxe\b|tomahawk|hatchet|cleaver/.test(hay)) return "axe";
    if (/katana|nodachi|wakizashi|tanto|dikote.*blade/.test(hay)) return "katana";
    if (/knife|dagger|cougar|shuriken|blade.*compact|bayonet|razor|spur|claw/.test(hay)) return "knife";
    if (/sword|claymore|rapier|saber|blade|machete|vibroblade/.test(hay) || fallbackKey === "blade") return "sword";
    if (/baton|club|tonfa|nunchaku|sap|staff|knucks|glove|boot|unarmed|crowbar|hammer|mace|telescoping|knob|wrecking|dongle|shocker/.test(hay) || fallbackKey === "club") return "club";
    return null;
  }

  function renderModularMelee(name, key, mfrKey, pal, meta) {
    const cls = resolveMeleeClass(name, meta?.category, key);
    if (!cls) return null;
    const h = hashStr(name || key);
    const code = makeCode(name);
    const isElectric = /stun|shock|taser|vibro|mono/i.test(String(name || ""));
    const edgeAccent = isElectric ? pal.teal : pal.accent;

    let svg = "";
    let bounds = { left: 210, right: 710, top: 68, bottom: 152 };
    let modAnchors = { top: [460, 86], barrel: [680, 108], side: [480, 114], under: [460, 132], stock: [280, 116], grip: [290, 122], internal: [380, 116] };

    if (cls.startsWith("exotic_")) {
      const nmLow = String(name || "").toLowerCase();
      if (cls === "exotic_chainsaw") {
        const isMono = /mono/i.test(nmLow);
        bounds = { left: 214, right: 718, top: 60, bottom: 162 };
        modAnchors = { top: [330, 68], barrel: [708, 112], side: [480, 112], under: [460, 148], stock: [232, 112], grip: [272, 126], internal: [334, 112] };
        svg = `<g data-swn-modular-melee="exotic_chainsaw">
          <!-- Bakre motorhus + toppbygel (D-handtag) + bakre grepp -->
          <path d="M 222 104 L 254 96 L 266 78 L 398 78 L 414 96 L 414 146 L 254 146 L 222 134 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
          <path d="M 284 78 L 296 62 L 384 62 L 396 78" fill="none" stroke="${pal.outer}" stroke-width="2.4" />
          <rect x="278" y="92" width="114" height="40" rx="3" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1.1" />
          <circle cx="312" cy="112" r="10" fill="#0d1118" stroke="${pal.accent}" stroke-width="1.3" />
          <!-- Långt sågsvärd + sågtänder / monofilamentkedja -->
          <path d="M 414 96 L 686 96 Q 714 112 686 128 L 414 128 Z" fill="${pal.fill2}" stroke="${isMono ? pal.teal : pal.outer}" stroke-width="2" />
          <path d="M 424 92 L 434 96 L 444 92 L 454 96 L 464 92 L 474 96 L 484 92 L 494 96 L 504 92 L 514 96 L 524 92 L 534 96 L 544 92 L 554 96 L 564 92 L 574 96 L 584 92 L 594 96 L 604 92 L 614 96 L 624 92 L 634 96 L 644 92 L 654 96 L 664 92 L 674 96" fill="none" stroke="${isMono ? pal.teal : pal.accent}" stroke-width="1.5" />
          <path d="M 424 132 L 434 128 L 444 132 L 454 128 L 464 132 L 474 128 L 484 132 L 494 128 L 504 132 L 514 128 L 524 132 L 534 128 L 544 132 L 554 128 L 564 132 L 574 128 L 584 132 L 594 128 L 604 132 L 614 128 L 624 132 L 634 128 L 644 132 L 654 128 L 664 132 L 674 128" fill="none" stroke="${isMono ? pal.teal : pal.accent}" stroke-width="1.5" />
          <text x="544" y="116" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_shield") {
        const isBrief = /briefcase/i.test(nmLow);
        bounds = { left: 374, right: 546, top: 26, bottom: 194 };
        modAnchors = { top: [460, 42], barrel: [534, 110], side: [524, 110], under: [460, 184], stock: [396, 110], grip: [460, 128], internal: [460, 110] };
        svg = `<g data-swn-modular-melee="exotic_shield">
          <polygon points="396,34 524,34 536,52 536,154 460,188 384,154 384,52" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2.2" stroke-linejoin="round" />
          <rect x="408" y="54" width="104" height="26" rx="3" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.6" />
          ${isBrief ? `<line x1="384" y1="110" x2="536" y2="110" stroke="${pal.accent}" stroke-width="1.5" stroke-dasharray="8 4" />` : `<line x1="460" y1="88" x2="460" y2="174" stroke="${pal.panel}" stroke-width="1.2" />`}
          <rect x="414" y="102" width="92" height="44" rx="3" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1" />
          <text x="460" y="128" text-anchor="middle" fill="${pal.accent}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_battering_ram") {
        bounds = { left: 234, right: 686, top: 68, bottom: 156 };
        svg = `<g data-swn-modular-melee="exotic_battering_ram">
          <rect x="246" y="88" width="414" height="44" rx="6" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2.2" />
          <!-- Slagplatta längst fram -->
          <rect x="658" y="78" width="22" height="64" rx="3" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="2" />
          <!-- Dubbla svetsade bärhandtag -->
          <path d="M 314 88 L 324 68 L 414 68 L 424 88 M 494 88 L 504 68 L 594 68 L 604 88" fill="none" stroke="${pal.outer}" stroke-width="2.2" />
          ${isElectric ? `<polyline points="680,88 690,100 680,112 690,124 680,136" fill="none" stroke="${pal.teal}" stroke-width="1.8" />` : ""}
          <line x1="268" y1="110" x2="644" y2="110" stroke="${pal.panel}" stroke-width="1.2" stroke-dasharray="12 6" />
          <text x="454" y="114" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_garrote") {
        bounds = { left: 296, right: 624, top: 76, bottom: 146 };
        svg = `<g data-swn-modular-melee="exotic_garrote">
          <rect x="304" y="88" width="18" height="44" rx="4" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" />
          <rect x="598" y="88" width="18" height="44" rx="4" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" />
          <path d="M 322 110 C 374 72, 546 72, 598 110 C 546 144, 374 144, 322 110" fill="none" stroke="${pal.teal}" stroke-width="1.5" stroke-dasharray="${/mono/i.test(nmLow) ? "5 2" : ""}" />
          <circle cx="313" cy="110" r="3" fill="${pal.accent}" /><circle cx="607" cy="110" r="3" fill="${pal.accent}" />
          <text x="460" y="113" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_chakram") {
        bounds = { left: 386, right: 534, top: 38, bottom: 182 };
        svg = `<g data-swn-modular-melee="exotic_chakram">
          <circle cx="460" cy="110" r="64" fill="${pal.fill1}" stroke="${pal.accent}" stroke-width="2.4" />
          <circle cx="460" cy="110" r="54" fill="none" stroke="${pal.outer}" stroke-width="1.4" />
          <circle cx="460" cy="110" r="34" fill="#0d1118" stroke="${pal.outer}" stroke-width="2" />
          <line x1="460" y1="46" x2="460" y2="76" stroke="${pal.teal}" stroke-width="1.3" />
          <line x1="460" y1="144" x2="460" y2="174" stroke="${pal.teal}" stroke-width="1.3" />
          <line x1="396" y1="110" x2="426" y2="110" stroke="${pal.teal}" stroke-width="1.3" />
          <line x1="494" y1="110" x2="524" y2="110" stroke="${pal.teal}" stroke-width="1.3" />
          <text x="460" y="113" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_yoyo") {
        const isBladed = /blade|mono/i.test(nmLow);
        bounds = { left: 334, right: 586, top: 44, bottom: 176 };
        svg = `<g data-swn-modular-melee="exotic_yoyo">
          <line x1="344" y1="54" x2="486" y2="118" stroke="${pal.teal}" stroke-width="1.4" stroke-dasharray="5 3" />
          <circle cx="344" cy="54" r="7" fill="none" stroke="${pal.accent}" stroke-width="1.5" />
          <circle cx="514" cy="126" r="42" fill="${pal.fill1}" stroke="${isBladed ? pal.accent : pal.outer}" stroke-width="2.2" stroke-dasharray="${isBladed ? "8 4" : ""}" />
          <circle cx="514" cy="126" r="28" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.6" />
          <circle cx="514" cy="126" r="9" fill="#0d1118" stroke="${pal.teal}" stroke-width="1.4" />
          <text x="514" y="160" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.5" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_skateboard") {
        const isBladed = /blade/i.test(nmLow);
        bounds = { left: 244, right: 676, top: 76, bottom: 158 };
        svg = `<g data-swn-modular-melee="exotic_skateboard">
          <path d="M 254 96 L 296 108 L 624 108 L 666 96 L 672 106 L 628 120 L 292 120 L 248 106 Z" fill="${pal.fill1}" stroke="${isBladed ? pal.accent : pal.outer}" stroke-width="2" stroke-linejoin="round" />
          <circle cx="342" cy="138" r="14" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.7" />
          <circle cx="578" cy="138" r="14" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.7" />
          <rect x="334" y="120" width="16" height="12" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.2" />
          <rect x="570" y="120" width="16" height="12" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.2" />
          <text x="460" y="117" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.5" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_pen") {
        bounds = { left: 286, right: 634, top: 86, bottom: 134 };
        svg = `<g data-swn-modular-melee="exotic_pen">
          <path d="M 296 102 L 574 102 L 628 110 L 574 118 L 296 118 Q 288 110 296 102 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.8" />
          <path d="M 322 102 L 322 92 L 418 92 L 418 98" fill="none" stroke="${pal.accent}" stroke-width="1.5" />
          <rect x="444" y="105" width="84" height="10" rx="2" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.3" />
          <text x="486" y="113" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_fishing_rod") {
        bounds = { left: 196, right: 726, top: 72, bottom: 158 };
        svg = `<g data-swn-modular-melee="exotic_fishing_rod">
          <path d="M 204 116 L 340 112 L 716 92" fill="none" stroke="${pal.outer}" stroke-width="2.4" stroke-linecap="round" />
          <rect x="204" y="110" width="96" height="12" rx="3" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.7" />
          <circle cx="318" cy="132" r="14" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.6" />
          <path d="M 716 92 Q 706 124 722 146" fill="none" stroke="${pal.teal}" stroke-width="1.4" stroke-dasharray="4 3" />
          <circle cx="722" cy="148" r="5" fill="${pal.accent}" />
          <text x="460" y="128" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_mancatcher") {
        bounds = { left: 194, right: 726, top: 64, bottom: 156 };
        svg = `<g data-swn-modular-melee="exotic_mancatcher">
          <rect x="204" y="104" width="414" height="12" rx="3" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" />
          <!-- U-formad gripklo (Man-Catcher) -->
          <path d="M 618 104 C 638 68, 696 64, 718 82 L 708 92 C 690 78, 650 82, 636 110 C 650 138, 690 142, 708 128 L 718 138 C 696 156, 638 152, 618 116 Z" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="2" stroke-linejoin="round" />
          <line x1="654" y1="90" x2="668" y2="104" stroke="${pal.teal}" stroke-width="1.4" />
          <line x1="654" y1="130" x2="668" y2="116" stroke="${pal.teal}" stroke-width="1.4" />
          <text x="410" y="113" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_grapple") {
        bounds = { left: 304, right: 656, top: 66, bottom: 174 };
        modAnchors = { top: [460, 80], barrel: [646, 98], side: [516, 98], under: [506, 134], stock: [336, 152], grip: [378, 146], internal: [436, 108] };
        svg = `<g data-swn-modular-melee="exotic_grapple">
          <!-- Pistol/karbin-chassi + undre vinschtrumma -->
          <path d="M 344 82 L 562 82 L 570 90 L 570 110 L 424 110 L 408 168 L 364 168 L 382 114 L 344 110 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <circle cx="514" cy="128" r="18" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.6" />
          <circle cx="514" cy="128" r="6" fill="#0d1118" stroke="${pal.accent}" stroke-width="1.3" />
          <!-- 3-kloig änterhake (Grappling Hook) i mynningen -->
          <line x1="570" y1="96" x2="646" y2="96" stroke="${pal.accent}" stroke-width="2.4" />
          <path d="M 642 96 L 616 70 L 604 82 M 642 96 L 616 122 L 604 110" fill="none" stroke="${pal.accent}" stroke-width="2.2" stroke-linejoin="round" />
          <text x="454" y="100" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.5" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_netgun") {
        bounds = { left: 266, right: 686, top: 64, bottom: 170 };
        modAnchors = { top: [454, 78], barrel: [676, 102], side: [516, 102], under: [506, 130], stock: [284, 114], grip: [396, 148], internal: [446, 108] };
        svg = `<g data-swn-modular-melee="exotic_netgun">
          <path d="M 276 92 L 566 84 L 566 120 L 424 120 L 408 166 L 374 166 L 388 122 L 276 124 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <!-- Bred fyrkloig nätskjutartratt -->
          <polygon points="566,84 662,64 674,102 662,140 566,120" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
          <line x1="600" y1="78" x2="662" y2="128" stroke="${pal.teal}" stroke-width="1.1" stroke-dasharray="4 3" />
          <line x1="600" y1="126" x2="662" y2="76" stroke="${pal.teal}" stroke-width="1.1" stroke-dasharray="4 3" />
          <circle cx="662" cy="68" r="4" fill="${pal.accent}" /><circle cx="662" cy="136" r="4" fill="${pal.accent}" />
          <text x="456" y="106" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_sonic") {
        bounds = { left: 226, right: 706, top: 64, bottom: 168 };
        modAnchors = { top: [454, 78], barrel: [696, 102], side: [524, 102], under: [514, 130], stock: [246, 114], grip: [396, 148], internal: [446, 108] };
        svg = `<g data-swn-modular-melee="exotic_sonic">
          <!-- Futuristiskt akustiskt / mikrovågschassi + parabolisk sändarkon -->
          <path d="M 236 92 L 574 82 L 574 122 L 424 122 L 408 164 L 374 164 L 388 122 L 236 126 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <polygon points="574,84 652,66 652,138 574,120" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.9" stroke-linejoin="round" />
          <ellipse cx="652" cy="102" rx="8" ry="34" fill="#0d1118" stroke="${pal.accent}" stroke-width="1.6" />
          <!-- Akustiska / EM-vågbågar -->
          <path d="M 668 84 Q 684 102 668 120 M 682 74 Q 704 102 682 130" fill="none" stroke="${pal.teal}" stroke-width="1.6" stroke-dasharray="5 3" />
          <rect x="444" y="92" width="96" height="20" rx="2" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1" />
          <text x="492" y="105" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.5" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_sprayer") {
        bounds = { left: 256, right: 676, top: 64, bottom: 170 };
        modAnchors = { top: [460, 72], barrel: [668, 102], side: [524, 102], under: [504, 138], stock: [284, 114], grip: [396, 148], internal: [446, 108] };
        svg = `<g data-swn-modular-melee="exotic_sprayer">
          <!-- Trycksatt kemikalietank upptill + sprutmunstycke -->
          <rect x="382" y="66" width="166" height="24" rx="10" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.7" />
          <circle cx="408" cy="78" r="6" fill="#0d1118" stroke="${pal.teal}" stroke-width="1.2" />
          <path d="M 274 96 L 614 92 L 664 88 L 664 114 L 614 110 L 424 116 L 408 164 L 372 164 L 386 118 L 274 122 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <path d="M 664 94 L 682 86 M 664 102 L 686 102 M 664 110 L 682 118" stroke="${pal.teal}" stroke-width="1.4" stroke-dasharray="4 2" />
          <text x="486" y="108" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.5" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_dart") {
        const isRifle = /rifle/i.test(nmLow);
        bounds = isRifle ? { left: 204, right: 742, top: 76, bottom: 168 } : { left: 326, right: 642, top: 76, bottom: 168 };
        modAnchors = isRifle
          ? { top: [460, 82], barrel: [736, 94], side: [556, 96], under: [544, 120], stock: [224, 114], grip: [396, 146], internal: [446, 106] }
          : { top: [472, 82], barrel: [636, 94], side: [534, 96], under: [534, 116], stock: [358, 152], grip: [388, 144], internal: [446, 106] };
        const xL = isRifle ? 214 : 346;
        const xR = isRifle ? 734 : 634;
        svg = `<g data-swn-modular-melee="exotic_dart">
          <!-- Slimmad pneumatisk dartpipa + undre CO2-tub -->
          <path d="M ${xL} 92 L ${xR} 88 L ${xR} 100 L ${xL + 160} 106 L 424 114 L 408 164 L 372 164 L 386 116 L ${xL} 122 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <rect x="478" y="102" width="${isRifle ? 148 : 96}" height="14" rx="6" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.4" />
          <polygon points="${xR + 8},94 ${xR - 4},90 ${xR - 4},98" fill="${pal.accent}" />
          <text x="456" y="102" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_bracer") {
        bounds = { left: 326, right: 616, top: 72, bottom: 150 };
        svg = `<g data-swn-modular-melee="exotic_bracer">
          <!-- Underarms-skena (Shooting / Flame Bracer) med dubbla mikropipor -->
          <polygon points="344,82 544,86 552,134 344,138" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <rect x="544" y="92" width="54" height="10" rx="2" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.5" />
          <rect x="544" y="114" width="54" height="10" rx="2" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.5" />
          <line x1="390" y1="84" x2="390" y2="136" stroke="${pal.teal}" stroke-width="1.4" />
          <line x1="484" y1="86" x2="484" y2="134" stroke="${pal.teal}" stroke-width="1.4" />
          <text x="438" y="114" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.8" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_cane") {
        bounds = { left: 194, right: 726, top: 78, bottom: 152 };
        svg = `<g data-swn-modular-melee="exotic_cane">
          <!-- Elegant käpp med böjt kryckhandtag & dold mynning -->
          <path d="M 244 134 C 200 134, 200 88, 254 88 L 714 96 L 714 112 L 264 106 C 234 106, 234 120, 254 120" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
          <rect x="692" y="95" width="24" height="18" rx="2" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.5" />
          <circle cx="288" cy="108" r="3.5" fill="${pal.teal}" />
          <text x="490" y="106" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.5" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_blowgun") {
        bounds = { left: 184, right: 736, top: 92, bottom: 128 };
        svg = `<g data-swn-modular-melee="exotic_blowgun">
          <polygon points="196,98 224,104 726,105 726,115 224,116 196,122" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <rect x="404" y="116" width="88" height="10" rx="2" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.2" />
          <polygon points="736,110 718,106 718,114" fill="${pal.teal}" />
          <text x="456" y="113" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7" font-weight="700">${code}</text>
        </g>`;
      } else if (cls === "exotic_gyrojet") {
        bounds = { left: 326, right: 644, top: 72, bottom: 174 };
        modAnchors = { top: [478, 78], barrel: [638, 94], side: [534, 96], under: [534, 118], stock: [358, 162], grip: [392, 146], internal: [446, 108] };
        svg = `<g data-swn-modular-melee="exotic_gyrojet">
          <!-- Ventilerad raketpistol / flare launcher med tjock portad pipa -->
          <path d="M 344 78 L 626 78 L 638 88 L 638 108 L 626 116 L 424 116 L 408 170 L 358 170 L 378 114 L 344 108 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
          <g fill="#0d1118" stroke="${pal.accent}" stroke-width="1.2">
            <circle cx="546" cy="96" r="4" /><circle cx="566" cy="96" r="4" /><circle cx="586" cy="96" r="4" /><circle cx="606" cy="96" r="4" />
          </g>
          <path d="M 424 116 L 482 116 L 474 140 L 418 140" fill="none" stroke="${pal.outer}" stroke-width="1.6" />
          <text x="456" y="100" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.5" font-weight="700">${code}</text>
        </g>`;
      } else {
        // exotic_stimtouch / övrigt exotiskt
        bounds = { left: 344, right: 576, top: 68, bottom: 156 };
        svg = `<g data-swn-modular-melee="exotic_stimtouch">
          <polygon points="366,78 554,78 568,112 554,146 366,146 352,112" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <polyline points="384,112 414,94 444,128 474,94 504,128 534,112" fill="none" stroke="${pal.teal}" stroke-width="1.7" />
          <text x="460" y="140" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.5" font-weight="700">${code}</text>
        </g>`;
      }
    } else if (cls === "katana" || cls === "sword") {
      const isKatana = cls === "katana";
      bounds = { left: 212, right: 716, top: 82, bottom: 138 };
      modAnchors = { top: [490, 96], barrel: [706, 104], side: [470, 110], under: [490, 120], stock: [228, 112], grip: [286, 114], internal: [358, 112] };
      svg = `<g data-swn-modular-melee="${cls}">
        <!-- Grepp (tsuka / hjalt) med diamantlindning -->
        <rect x="218" y="103" width="122" height="16" rx="3" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.8" />
        <path d="M 232 103 L 244 119 M 248 103 L 260 119 M 264 103 L 276 119 M 280 103 L 292 119 M 296 103 L 308 119 M 312 103 L 324 119" stroke="${pal.panel}" stroke-width="1.1" />
        <!-- Parerstång / Tsuba -->
        <rect x="340" y="${isKatana ? 86 : 80}" width="${isKatana ? 10 : 12}" height="${isKatana ? 50 : 62}" rx="3" fill="${pal.fill2}" stroke="${edgeAccent}" stroke-width="1.6" />
        <!-- Klämmande blad (lätt böjd katana eller rakt tveeggat blad) -->
        <path d="${isKatana
          ? "M 350 102 Q 530 96, 712 94 L 686 114 Q 520 116, 350 118 Z"
          : "M 352 101 L 668 101 L 712 111 L 668 121 L 352 121 Z"}"
          fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
        <!-- Hamon / blodskåra -->
        <path d="${isKatana ? "M 360 111 Q 530 109, 682 106" : "M 364 111 H 656"}" fill="none" stroke="${edgeAccent}" stroke-width="1.2" stroke-dasharray="${isElectric ? "6 3" : ""}" />
        <text x="456" y="114" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
      </g>`;
    } else if (cls === "knife") {
      bounds = { left: 296, right: 626, top: 82, bottom: 138 };
      modAnchors = { top: [490, 96], barrel: [618, 108], side: [480, 112], under: [490, 126], stock: [312, 112], grip: [358, 114], internal: [420, 112] };
      svg = `<g data-swn-modular-melee="knife">
        <path d="M 304 102 L 414 100 L 420 122 L 304 120 Q 296 111, 304 102 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" />
        <rect x="414" y="88" width="10" height="46" rx="2" fill="${pal.fill2}" stroke="${edgeAccent}" stroke-width="1.5" />
        <path d="M 424 100 L 552 98 L 622 110 L 548 124 L 424 120 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
        <path d="M 434 105 H 526 M 440 100 l 6 -4 l 6 4 l 6 -4 l 6 4 l 6 -4 l 6 4" fill="none" stroke="${pal.panel}" stroke-width="1.1" />
        <text x="492" y="116" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
      </g>`;
    } else if (cls === "axe") {
      const nmLow = String(name || "").toLowerCase();
      const isDoubleBit = /battle\s*axe|great\s*axe|double|labrys/i.test(nmLow);
      const isCompact = /hatchet|tomahawk|throwing/i.test(nmLow);
      const haftStart = isCompact ? 286 : 214;
      const headX = isCompact ? 574 : 592;
      bounds = { left: haftStart - 8, right: headX + 64, top: 44, bottom: 176 };
      modAnchors = { top: [headX, 62], barrel: [headX + 46, 138], side: [headX - 80, 108], under: [headX, 166], stock: [haftStart + 14, 112], grip: [haftStart + 72, 114], internal: [headX - 110, 108] };

      const headSvg = isDoubleBit ? `
        <!-- Dubbeleggad stridsyxa (timglasformad med utsvängda halvmåneblad) -->
        <path d="M ${headX - 18} 96 C ${headX - 14} 78, ${headX - 38} 60, ${headX - 42} 50 Q ${headX} 42, ${headX + 44} 50 C ${headX + 38} 60, ${headX + 16} 78, ${headX + 20} 96 L ${headX + 20} 118 C ${headX + 16} 136, ${headX + 38} 154, ${headX + 44} 164 Q ${headX} 172, ${headX - 42} 164 C ${headX - 38} 154, ${headX - 14} 136, ${headX - 18} 118 Z"
          fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
        <!-- Skarpa fasade eggar (övre & undre) -->
        <path d="M ${headX - 40} 52 Q ${headX} 45, ${headX + 42} 52" fill="none" stroke="${edgeAccent}" stroke-width="2.2" />
        <path d="M ${headX - 40} 162 Q ${headX} 169, ${headX + 42} 162" fill="none" stroke="${edgeAccent}" stroke-width="2.2" />
        <polygon points="${headX - 12},100 ${headX + 12},100 ${headX + 12},114 ${headX - 12},114" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.3" />
      ` : `
        <!-- Asymmetrisk taktisk yxa / stridstomahawk: skäggigt nedre blad + bakre slagspets -->
        <path d="M ${headX - 24} 96 L ${headX - 18} 82 L ${headX + 16} 70 L ${headX + 30} 64 L ${headX + 20} 88 L ${headX + 26} 98 L ${headX + 26} 114 C ${headX + 36} 126, ${headX + 52} 142, ${headX + 56} 158 Q ${headX + 14} 174, ${headX - 32} 156 C ${headX - 18} 142, ${headX - 14} 126, ${headX - 24} 116 Z"
          fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
        <!-- Fasat skärblad (bevel) längs nedre eggen -->
        <path d="M ${headX + 54} 157 Q ${headX + 14} 171, ${headX - 30} 155" fill="none" stroke="${edgeAccent}" stroke-width="2.4" />
        <path d="M ${headX + 42} 148 Q ${headX + 12} 160, ${headX - 20} 146" fill="none" stroke="${pal.panel}" stroke-width="1.1" />
        <!-- Lättningsurtag i yxbladet + bultad skafthylsa (eye) -->
        <polygon points="${headX - 4},122 ${headX + 24},124 ${headX + 30},138 ${headX - 2},136" fill="#0d1118" stroke="${pal.panel}" stroke-width="1" />
        <rect x="${headX - 16}" y="96" width="34" height="18" rx="2" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.4" />
        <circle cx="${headX - 6}" cy="105" r="2.2" fill="${pal.accent}" />
        <circle cx="${headX + 8}" cy="105" r="2.2" fill="${pal.accent}" />
      `;

      svg = `<g data-swn-modular-melee="axe">
        <!-- Ergonomiskt konturerat skaft (haft) som går igenom yxhuvudets öga + framstickande ändhylsa -->
        <path d="M ${haftStart} 104 Q ${haftStart + 44} 99, ${haftStart + 120} 101 L ${headX + 38} 99 L ${headX + 44} 107 L ${headX + 38} 114 L ${haftStart + 120} 113 Q ${haftStart + 44} 117, ${haftStart} 118 Q ${haftStart - 8} 111, ${haftStart} 104 Z"
          fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" stroke-linejoin="round" />
        <!-- Taktisk grepplindning + fånglina-ögla vid skaftänden -->
        <rect x="${haftStart + 16}" y="102" width="112" height="13" rx="2" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1" />
        <g stroke="${pal.panel}" stroke-width="1">
          <line x1="${haftStart + 28}" y1="102" x2="${haftStart + 36}" y2="115" />
          <line x1="${haftStart + 44}" y1="102" x2="${haftStart + 52}" y2="115" />
          <line x1="${haftStart + 60}" y1="102" x2="${haftStart + 68}" y2="115" />
          <line x1="${haftStart + 76}" y1="102" x2="${haftStart + 84}" y2="115" />
          <line x1="${haftStart + 92}" y1="102" x2="${haftStart + 100}" y2="115" />
          <line x1="${haftStart + 108}" y1="102" x2="${haftStart + 116}" y2="115" />
        </g>
        <circle cx="${haftStart + 6}" cy="111" r="3" fill="#0d1118" stroke="${pal.accent}" stroke-width="1.2" />
        ${headSvg}
        <text x="${haftStart + 214}" y="110" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.5" font-weight="700">${code}</text>
      </g>`;
    } else if (cls === "polearm") {
      bounds = { left: 210, right: 712, top: 74, bottom: 146 };
      modAnchors = { top: [610, 88], barrel: [706, 110], side: [480, 110], under: [610, 132], stock: [228, 110], grip: [340, 112], internal: [460, 110] };
      svg = `<g data-swn-modular-melee="polearm">
        <rect x="218" y="104" width="408" height="12" rx="4" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" />
        <rect x="598" y="99" width="24" height="22" rx="2" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.4" />
        <path d="M 622 96 L 708 110 L 622 124 L 634 110 Z" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
        <line x1="634" y1="110" x2="698" y2="110" stroke="${edgeAccent}" stroke-width="1.5" />
        <text x="410" y="113" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
      </g>`;
    } else if (cls === "monowhip") {
      bounds = { left: 266, right: 656, top: 64, bottom: 162 };
      modAnchors = { top: [460, 74], barrel: [646, 108], side: [460, 112], under: [460, 150], stock: [284, 116], grip: [316, 120], internal: [332, 116] };
      svg = `<g data-swn-modular-melee="monowhip">
        <rect x="274" y="102" width="76" height="22" rx="6" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" />
        <path d="M 350 113 C 410 56, 480 168, 558 84 C 594 48, 628 122, 648 108" fill="none" stroke="${pal.teal}" stroke-width="1.8" stroke-dasharray="6 2" />
        <circle cx="648" cy="108" r="7" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.6" />
        <text x="312" y="116" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
      </g>`;
    } else if (cls === "club") {
      const nmLow = String(name || "").toLowerCase();
      bounds = { left: 224, right: 696, top: 60, bottom: 162 };
      modAnchors = { top: [460, 84], barrel: [668, 110], side: [480, 110], under: [460, 136], stock: [256, 110], grip: [314, 114], internal: [420, 110] };

      if (/tonfa/i.test(nmLow)) {
        // Klassisk sido-handtags-tonfa (T-profil)
        bounds = { left: 256, right: 668, top: 78, bottom: 174 };
        modAnchors = { top: [480, 94], barrel: [660, 106], side: [480, 106], under: [374, 168], stock: [268, 106], grip: [374, 146], internal: [460, 106] };
        svg = `<g data-swn-modular-melee="tonfa">
          <rect x="262" y="96" width="396" height="20" rx="6" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" />
          <rect x="278" y="99" width="364" height="14" rx="3" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1" />
          <!-- Sidohandtag med räfflat grepp + ändknopp -->
          <rect x="364" y="114" width="20" height="54" rx="5" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" />
          <rect x="360" y="160" width="28" height="10" rx="4" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.4" />
          <line x1="365" y1="128" x2="383" y2="128" stroke="${pal.panel}" stroke-width="1.1" />
          <line x1="365" y1="138" x2="383" y2="138" stroke="${pal.panel}" stroke-width="1.1" />
          <line x1="365" y1="148" x2="383" y2="148" stroke="${pal.panel}" stroke-width="1.1" />
          <rect x="642" y="96" width="16" height="20" rx="4" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.4" />
          <text x="518" y="109" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
        </g>`;
      } else if (/nunchaku/i.test(nmLow)) {
        // Två vinklade nunchaku-skaft sammanlänkade med stålkedja
        bounds = { left: 266, right: 656, top: 68, bottom: 160 };
        svg = `<g data-swn-modular-melee="nunchaku">
          <polygon points="274,132 414,82 422,102 282,152" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <polygon points="506,82 646,132 638,152 498,102" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <!-- Kedjelänkar mellan skaften -->
          <ellipse cx="436" cy="90" rx="10" ry="5" fill="none" stroke="${pal.accent}" stroke-width="1.6" />
          <ellipse cx="460" cy="88" rx="10" ry="5" fill="none" stroke="${pal.teal}" stroke-width="1.6" />
          <ellipse cx="484" cy="90" rx="10" ry="5" fill="none" stroke="${pal.accent}" stroke-width="1.6" />
          <line x1="306" y1="126" x2="314" y2="140" stroke="${pal.panel}" stroke-width="1.1" />
          <line x1="324" y1="120" x2="332" y2="134" stroke="${pal.panel}" stroke-width="1.1" />
          <line x1="606" y1="120" x2="598" y2="134" stroke="${pal.panel}" stroke-width="1.1" />
          <line x1="624" y1="126" x2="616" y2="140" stroke="${pal.panel}" stroke-width="1.1" />
          <text x="460" y="138" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
        </g>`;
      } else if (/mace|reaver\s+knob|wrecking\s+ball/i.test(nmLow)) {
        // Flänsad stridsklubba / Osmium Mace / Wrecking Ball
        const isBall = /wrecking\s+ball/i.test(nmLow);
        bounds = { left: 236, right: 680, top: 56, bottom: 164 };
        svg = `<g data-swn-modular-melee="mace">
          <path d="M 244 103 L 574 101 L 574 119 L 244 117 Q 236 110 244 103 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" />
          <rect x="256" y="102" width="118" height="16" rx="3" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1.1" />
          <circle cx="248" cy="110" r="6" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.4" />
          ${isBall ? `
            <circle cx="628" cy="110" r="42" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="2.2" />
            <circle cx="628" cy="110" r="26" fill="none" stroke="${pal.accent}" stroke-width="1.3" stroke-dasharray="6 4" />
            <circle cx="628" cy="110" r="8" fill="${pal.accent}" />
          ` : `
            <!-- 6-flänsat pansarkrossarhuvud -->
            <polygon points="566,94 614,66 648,74 674,110 648,146 614,154 566,126" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
            <line x1="574" y1="110" x2="674" y2="110" stroke="${pal.accent}" stroke-width="1.8" />
            <line x1="614" y1="66" x2="614" y2="154" stroke="${pal.panel}" stroke-width="1.2" />
            <polygon points="614,66 638,88 614,110 590,88" fill="${pal.fill1}" stroke="${pal.accent}" stroke-width="1.2" />
            <polygon points="614,154 638,132 614,110 590,132" fill="${pal.fill1}" stroke="${pal.accent}" stroke-width="1.2" />
          `}
          <text x="456" y="113" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
        </g>`;
      } else if (/gunstock/i.test(nmLow)) {
        // NAN Gunstock War Club med vinklad kolvprofil + inbyggd stålspets
        bounds = { left: 234, right: 676, top: 64, bottom: 162 };
        svg = `<g data-swn-modular-melee="gunstock_club">
          <path d="M 244 128 L 468 96 L 568 88 L 656 124 L 642 152 L 556 122 L 466 124 L 248 144 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
          <path d="M 262 130 L 464 102 L 562 96 L 638 128 L 632 142 L 558 114 L 466 116 L 264 138 Z" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1" />
          <!-- Inbyggd spik/bladspets i armbågen -->
          <polygon points="546,90 572,64 592,94" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.7" stroke-linejoin="round" />
          <line x1="572" y1="68" x2="572" y2="92" stroke="${pal.teal}" stroke-width="1.2" />
          <text x="424" y="118" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.5" font-weight="700">${code}</text>
        </g>`;
      } else if (/boot|plasteel\s+toe/i.test(nmLow)) {
        // Pansrad taktisk stridskänga (Plasteel Toe / Combat Boots)
        bounds = { left: 344, right: 586, top: 52, bottom: 174 };
        modAnchors = { top: [430, 62], barrel: [576, 148], side: [460, 128], under: [460, 170], stock: [364, 114], grip: [414, 96], internal: [440, 124] };
        svg = `<g data-swn-modular-melee="boots">
          <path d="M 366 56 L 456 56 L 468 114 L 548 124 Q 582 130 582 156 L 574 168 L 358 168 L 352 148 L 366 114 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
          <!-- Plasteel-tåhätta -->
          <path d="M 526 122 L 548 124 Q 582 130 582 156 L 526 156 Z" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.7" />
          <!-- Vristpansar + snörning + sulmönster -->
          <rect x="378" y="70" width="66" height="36" rx="3" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1.1" />
          <line x1="464" y1="84" x2="482" y2="88" stroke="${pal.teal}" stroke-width="1.4" />
          <line x1="466" y1="98" x2="486" y2="102" stroke="${pal.teal}" stroke-width="1.4" />
          <line x1="360" y1="158" x2="574" y2="158" stroke="${pal.accent}" stroke-width="2" stroke-dasharray="10 5" />
          <text x="412" y="92" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.5" font-weight="700">${code}</text>
        </g>`;
      } else if (/glove|knuck|shock\s+hand|unarmed/i.test(nmLow)) {
        // Shock Gloves / Knucks / Krime Gloves
        bounds = { left: 344, right: 576, top: 56, bottom: 168 };
        modAnchors = { top: [460, 68], barrel: [560, 108], side: [460, 114], under: [460, 158], stock: [364, 114], grip: [460, 126], internal: [460, 112] };
        svg = `<g data-swn-modular-melee="gloves">
          <polygon points="366,92 414,72 526,72 562,92 562,138 526,158 414,158 366,138" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
          <!-- 4 pansrade knogringar -->
          <circle cx="426" cy="96" r="14" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.6" />
          <circle cx="458" cy="92" r="14" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.6" />
          <circle cx="490" cy="94" r="14" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.6" />
          <circle cx="520" cy="100" r="12" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.6" />
          ${isElectric ? `<polyline points="416,74 440,62 464,76 488,62 512,76 534,66" fill="none" stroke="${pal.teal}" stroke-width="1.8" />` : ""}
          <rect x="404" y="122" width="114" height="22" rx="4" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1.2" />
          <text x="460" y="136" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.5" font-weight="700">${code}</text>
        </g>`;
      } else if (/sap/i.test(nmLow)) {
        // Kompakt blyfylld läder-sap / blackjack med handledsögla
        bounds = { left: 318, right: 610, top: 82, bottom: 138 };
        svg = `<g data-swn-modular-melee="sap">
          <path d="M 326 108 Q 348 100 374 104 L 520 94 Q 596 86 602 110 Q 596 134 520 126 L 374 116 Q 348 120 326 112 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <ellipse cx="556" cy="110" rx="34" ry="13" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.3" stroke-dasharray="5 3" />
          <circle cx="332" cy="110" r="8" fill="none" stroke="${pal.teal}" stroke-width="1.5" />
          <text x="454" y="113" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
        </g>`;
      } else if (/staff/i.test(nmLow)) {
        // Lång teleskopstav / Stun Staff
        bounds = { left: 176, right: 744, top: 88, bottom: 132 };
        svg = `<g data-swn-modular-melee="staff">
          <rect x="184" y="103" width="552" height="14" rx="5" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" />
          <rect x="386" y="101" width="148" height="18" rx="3" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1.2" />
          <rect x="290" y="101" width="10" height="18" rx="1" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.2" />
          <rect x="620" y="101" width="10" height="18" rx="1" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.2" />
          ${isElectric ? `<path d="M 736 104 L 748 104 M 736 116 L 748 116 M 744 104 L 740 110 L 746 116" fill="none" stroke="${pal.teal}" stroke-width="1.9" />` : ""}
          <text x="460" y="113" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.8" font-weight="700">${code}</text>
        </g>`;
      } else if (/baton|stun|shocker|dongle/i.test(nmLow)) {
        // Teleskopbatong / Stun Baton med stegad pipa, strömbrytare & dubbla elektroder
        bounds = { left: 244, right: 682, top: 84, bottom: 138 };
        svg = `<g data-swn-modular-melee="stun_baton">
          <!-- Ergonomiskt gummigrepp + fångrem -->
          <rect x="262" y="99" width="136" height="22" rx="4" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" />
          <g stroke="${pal.panel}" stroke-width="1.1">
            <line x1="280" y1="100" x2="280" y2="120" /><line x1="296" y1="100" x2="296" y2="120" />
            <line x1="312" y1="100" x2="312" y2="120" /><line x1="328" y1="100" x2="328" y2="120" />
          </g>
          <path d="M 262 106 Q 244 110 262 114" fill="none" stroke="${pal.accent}" stroke-width="1.5" />
          <!-- Parerkrage + strömbrytare -->
          <rect x="398" y="94" width="18" height="32" rx="3" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.5" />
          <rect x="366" y="95" width="22" height="5" rx="1" fill="${pal.teal}" />
          <!-- Stegad teleskopsektion -->
          <rect x="416" y="101" width="132" height="18" rx="2" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.8" />
          <rect x="548" y="103" width="108" height="14" rx="2" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.7" />
          <!-- Dubbla el-elektroder & ljusbåge -->
          <line x1="656" y1="104" x2="674" y2="104" stroke="${pal.teal}" stroke-width="2.2" />
          <line x1="656" y1="116" x2="674" y2="116" stroke="${pal.teal}" stroke-width="2.2" />
          <polyline points="670,104 664,110 672,116" fill="none" stroke="${pal.accent}" stroke-width="1.5" />
          <text x="482" y="113" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.8" font-weight="700">${code}</text>
        </g>`;
      } else {
        // Standardkonturerad klubba / batong (avsmalnande grepp -> tjock förstärkt slagdel)
        bounds = { left: 244, right: 676, top: 82, bottom: 138 };
        svg = `<g data-swn-modular-melee="club">
          <path d="M 252 104 L 386 102 L 586 92 Q 664 90 668 110 Q 664 130 586 128 L 386 118 L 252 116 Q 244 110 252 104 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
          <rect x="268" y="104" width="106" height="12" rx="2" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1" />
          <line x1="596" y1="93" x2="596" y2="127" stroke="${pal.accent}" stroke-width="1.6" />
          <line x1="616" y1="94" x2="616" y2="126" stroke="${pal.accent}" stroke-width="1.6" />
          <circle cx="256" cy="110" r="5" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.3" />
          <text x="496" y="113" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">${code}</text>
        </g>`;
      }
    } else if (cls === "crossbow") {
      const nmLow = String(name || "").toLowerCase();
      const isPistol = /pistol|light|mini|hand/i.test(nmLow);
      const isHeavy = /heavy|repeating|assault|sniper/i.test(nmLow);
      const isRepeating = /repeat|mag|auto/i.test(nmLow);
      bounds = isPistol
        ? { left: 320, right: 660, top: 52, bottom: 168 }
        : { left: 204, right: 716, top: 44, bottom: 174 };
      modAnchors = isPistol
        ? { top: [478, 86], barrel: [646, 102], side: [544, 104], under: [534, 126], stock: [338, 124], stockMount: [348, 114], stockButt: [334, 148], grip: [388, 146], internal: [446, 112] }
        : { top: [468, 82], barrel: [704, 100], side: [564, 102], under: [552, 126], stock: [224, 112], stockMount: [320, 108], stockButt: [208, 116], grip: [396, 148], internal: [444, 110] };

      const noseX = isPistol ? 626 : 676;
      const riserX = isPistol ? 586 : 626;
      const camX = isPistol ? 514 : 532;
      const camYTop = isPistol ? 60 : 52;
      const camYBot = isPistol ? 148 : 156;
      const latchX = isPistol ? 432 : 434;

      const stockSvg = isPistol ? "" : `
        <!-- Skeletterad taktisk armborstkolv med kindstöd & bakkappa -->
        <g data-swn-default-stock="true">
          <path d="M 208 98 L 326 92 L 326 122 L 244 138 L 208 140 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="228,108 304,102 304,116 228,126" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1" />
          <path d="M 248 94 L 306 90 L 306 96 L 248 98 Z" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.2" />
          <rect x="208" y="100" width="6" height="38" rx="1" fill="${pal.accent}" />
        </g>`;

      const hopperSvg = isRepeating ? `
        <!-- Toppmonterat repeteringsmagasin för bultar -->
        <polygon points="444,74 558,74 566,88 438,88" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.4" stroke-linejoin="round" />
        <line x1="456" y1="81" x2="548" y2="81" stroke="${pal.panel}" stroke-width="1" stroke-dasharray="6 3" />` : "";

      svg = `<g data-swn-modular-melee="crossbow">
        ${stockSvg}
        <!-- Fotbygel (Foot Stirrup) längst fram -->
        <path d="M ${noseX} 92 L ${noseX + 26} 84 Q ${noseX + 38} 102 ${noseX + 26} 120 L ${noseX} 112" fill="none" stroke="${pal.outer}" stroke-width="2" stroke-linejoin="round" />
        <!-- Kompound-lemmar (övre & undre split-limbs i perspektiv) + excentriska kamhjul -->
        <path d="M ${riserX} 92 Q ${riserX - 34} ${camYTop + 6} ${camX} ${camYTop}" fill="none" stroke="${pal.outer}" stroke-width="${isHeavy ? 4.2 : 3.2}" stroke-linecap="round" />
        <path d="M ${riserX} 97 Q ${riserX - 36} ${camYTop + 14} ${camX + 4} ${camYTop + 6}" fill="none" stroke="${pal.panel}" stroke-width="1.6" stroke-linecap="round" />
        <path d="M ${riserX} 112 Q ${riserX - 34} ${camYBot - 6} ${camX} ${camYBot}" fill="none" stroke="${pal.outer}" stroke-width="${isHeavy ? 4.2 : 3.2}" stroke-linecap="round" />
        <path d="M ${riserX} 107 Q ${riserX - 36} ${camYBot - 14} ${camX + 4} ${camYBot - 6}" fill="none" stroke="${pal.panel}" stroke-width="1.6" stroke-linecap="round" />
        <!-- Kamhjul (Compound Cams) -->
        <circle cx="${camX}" cy="${camYTop}" r="${isHeavy ? 10 : 8}" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.6" />
        <circle cx="${camX}" cy="${camYTop}" r="3" fill="${pal.teal}" />
        <circle cx="${camX}" cy="${camYBot}" r="${isHeavy ? 10 : 8}" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.6" />
        <circle cx="${camX}" cy="${camYBot}" r="3" fill="${pal.teal}" />
        <!-- Spänd bågsträng + kraftkablar -->
        <line x1="${camX}" y1="${camYTop}" x2="${latchX}" y2="100" stroke="${pal.teal}" stroke-width="1.4" />
        <line x1="${camX}" y1="${camYBot}" x2="${latchX}" y2="104" stroke="${pal.teal}" stroke-width="1.4" />
        <line x1="${camX + 4}" y1="${camYTop + 6}" x2="${riserX - 24}" y2="108" stroke="${pal.panel}" stroke-width="1" stroke-dasharray="4 3" />
        <line x1="${camX + 4}" y1="${camYBot - 6}" x2="${riserX - 24}" y2="96" stroke="${pal.panel}" stroke-width="1" stroke-dasharray="4 3" />
        <!-- Huvudchassi / flight rail / låda + ergonomiskt pistolgrepp -->
        <path d="M ${isPistol ? 344 : 326} 92 L ${noseX} 92 L ${noseX + 4} 102 L ${noseX} 114 L ${isPistol ? 470 : 596} 114 L ${isPistol ? 458 : 576} 124 L 418 124 L 402 164 L 372 164 L 386 122 L ${isPistol ? 344 : 326} 122 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" stroke-linejoin="round" />
        <!-- Fräst sidopanel + lättningsurtag -->
        <rect x="${isPistol ? 356 : 338}" y="97" width="${noseX - (isPistol ? 368 : 350)}" height="12" rx="2" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1" />
        <!-- Taktisk Picatinny-skena upptill -->
        <line x1="418" y1="90" x2="${riserX - 18}" y2="90" stroke="${pal.teal}" stroke-width="2" stroke-dasharray="5 3" />
        <!-- Framstock / handskydd -->
        <polygon points="${isPistol ? 478 : 510},114 ${riserX - 6},114 ${riserX - 14},126 ${isPistol ? 484 : 518},126" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.3" />
        <!-- Laddad kolbult med bredspets (broadhead) & styrfjädrar -->
        <line x1="${latchX}" y1="100" x2="${noseX + 20}" y2="100" stroke="${pal.accent}" stroke-width="2" />
        <polygon points="${noseX + 28},100 ${noseX + 12},95 ${noseX + 15},100 ${noseX + 12},105" fill="${pal.accent}" />
        <polygon points="${latchX + 6},100 ${latchX + 20},95 ${latchX + 24},100" fill="${pal.teal}" opacity="0.85" />
        <!-- Varbygel + avtryckare + greppanel -->
        <path d="M 412 122 L 462 122 L 454 140 L 408 140" fill="none" stroke="${pal.outer}" stroke-width="1.5" />
        <path d="M 434 122 Q 428 130 434 136" fill="none" stroke="${pal.accent}" stroke-width="1.3" />
        <polygon points="388,126 408,126 396,158 378,158" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1" />
        <!-- Främre riser-block med skruvhuvud -->
        <rect x="${riserX - 8}" y="89" width="18" height="26" rx="2" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.5" />
        <circle cx="${riserX + 1}" cy="102" r="3" fill="#0d1118" stroke="${pal.accent}" stroke-width="1.1" />
        ${hopperSvg}
        <text x="486" y="111" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7" font-weight="700">${code}</text>
      </g>`;
    } else if (cls === "bow") {
      const nmLow = String(name || "").toLowerCase();
      const isTrad = /longbow|recurve|traditional|wooden|elven|ash|yew/i.test(nmLow);
      bounds = { left: 326, right: 618, top: 22, bottom: 198 };
      modAnchors = {
        top: [492, 82],
        barrel: [604, 110],
        side: [492, 110],
        under: [548, 134],
        stock: [404, 110],
        grip: [478, 122],
        internal: [478, 108]
      };

      if (isTrad) {
        svg = `<g data-swn-modular-melee="bow">
          <!-- Klassisk recurve-/långbåge med svängda lemspetsar -->
          <path d="M 412 28 C 430 42, 466 48, 482 78 L 486 110 L 482 142 C 466 172, 430 178, 412 192"
            fill="none" stroke="${pal.outer}" stroke-width="4.5" stroke-linecap="round" />
          <path d="M 416 32 C 432 45, 464 52, 478 80 L 482 110 L 478 140 C 464 168, 432 175, 416 188"
            fill="none" stroke="${pal.panel}" stroke-width="1.3" stroke-linecap="round" />
          <!-- Lindat lädergrepp + pilhylla -->
          <rect x="476" y="102" width="14" height="30" rx="4" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.4" />
          <line x1="477" y1="110" x2="489" y2="110" stroke="${pal.panel}" stroke-width="1" />
          <line x1="477" y1="118" x2="489" y2="118" stroke="${pal.panel}" stroke-width="1" />
          <line x1="477" y1="126" x2="489" y2="126" stroke="${pal.panel}" stroke-width="1" />
          <!-- Sträng + nockad pil med fjädrar & bredspets -->
          <line x1="412" y1="28" x2="412" y2="192" stroke="${pal.teal}" stroke-width="1.4" />
          <line x1="406" y1="104" x2="594" y2="104" stroke="${pal.accent}" stroke-width="2" />
          <polygon points="608,104 588,98 592,104 588,110" fill="${pal.accent}" />
          <polygon points="416,104 434,97 440,104" fill="${pal.teal}" opacity="0.85" />
          <polygon points="416,104 434,111 440,104" fill="${pal.teal}" opacity="0.85" />
          <text x="518" y="96" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.5" font-weight="700">${code}</text>
        </g>`;
      } else {
        svg = `<g data-swn-modular-melee="bow">
          <!-- CNC-fräst taktisk compound-riser med lättningsfönster & grepp -->
          <path d="M 466 56 L 490 54 L 496 86 L 486 106 L 490 134 L 496 154 L 490 166 L 466 164 L 474 134 L 468 110 L 474 86 Z"
            fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <!-- Lättningsurtag i risern -->
          <polygon points="476,66 486,66 488,84 478,84" fill="#0d1118" stroke="${pal.panel}" stroke-width="1" />
          <polygon points="478,138 488,138 486,156 476,156" fill="#0d1118" stroke="${pal.panel}" stroke-width="1" />
          <!-- Split-limbs (dubbla kolfiberlemmar upptill & nedtill) -->
          <path d="M 476 56 Q 444 42, 404 34" fill="none" stroke="${pal.outer}" stroke-width="3.8" stroke-linecap="round" />
          <path d="M 472 62 Q 442 50, 408 40" fill="none" stroke="${pal.panel}" stroke-width="1.5" stroke-linecap="round" />
          <path d="M 476 164 Q 444 178, 404 186" fill="none" stroke="${pal.outer}" stroke-width="3.8" stroke-linecap="round" />
          <path d="M 472 158 Q 442 170, 408 180" fill="none" stroke="${pal.panel}" stroke-width="1.5" stroke-linecap="round" />
          <!-- Excentriska kamhjul (Dual Cams) med ekrar -->
          <circle cx="404" cy="36" r="12" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.7" />
          <circle cx="404" cy="36" r="4" fill="${pal.teal}" />
          <line x1="394" y1="36" x2="414" y2="36" stroke="${pal.panel}" stroke-width="1" />
          <circle cx="404" cy="184" r="12" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.7" />
          <circle cx="404" cy="184" r="4" fill="${pal.teal}" />
          <line x1="394" y1="184" x2="414" y2="184" stroke="${pal.panel}" stroke-width="1" />
          <!-- Huvudsträng + dubbla kraftkablar + kabelstyrning -->
          <line x1="396" y1="36" x2="396" y2="184" stroke="${pal.teal}" stroke-width="1.5" />
          <line x1="408" y1="42" x2="416" y2="178" stroke="${pal.panel}" stroke-width="1.1" stroke-dasharray="4 3" />
          <line x1="416" y1="42" x2="408" y2="178" stroke="${pal.panel}" stroke-width="1.1" stroke-dasharray="4 3" />
          <line x1="472" y1="120" x2="414" y2="120" stroke="${pal.outer}" stroke-width="1.4" />
          <rect x="410" y="116" width="8" height="8" rx="1" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.1" />
          <!-- Främre stabilisatorstång + viktdämpare -->
          <line x1="490" y1="132" x2="574" y2="132" stroke="${pal.outer}" stroke-width="2.4" />
          <rect x="572" y="126" width="16" height="12" rx="3" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.4" />
          <!-- Sikte & pilstöd (Optic Sight Housing) -->
          <rect x="494" y="88" width="22" height="12" rx="2" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.3" />
          <circle cx="512" cy="94" r="3" fill="${pal.teal}" />
          <!-- Nockad kolfiberpil med bredspets & styrfjädrar -->
          <line x1="392" y1="106" x2="598" y2="106" stroke="${pal.accent}" stroke-width="2" />
          <polygon points="614,106 592,100 596,106 592,112" fill="${pal.accent}" />
          <polygon points="402,106 420,99 426,106" fill="${pal.teal}" opacity="0.88" />
          <polygon points="402,106 420,113 426,106" fill="${pal.teal}" opacity="0.88" />
          <text x="536" y="96" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.5" font-weight="700">${code}</text>
        </g>`;
      }
    } else if (cls === "flamethrower") {
      bounds = { left: 214, right: 744, top: 62, bottom: 174 };
      modAnchors = { top: [452, 74], barrel: [724, 96], side: [534, 96], under: [494, 146], stock: [244, 114], grip: [358, 152], internal: [414, 108] };
      svg = `<g data-swn-modular-melee="flamethrower">
        <!-- Bakre bränsleslang + trycksatt rygg-/under-tank med manometer -->
        <path d="M 224 146 C 248 168, 294 168, 314 134" fill="none" stroke="${pal.accent}" stroke-width="2.2" stroke-dasharray="6 3" />
        <rect x="424" y="122" width="144" height="36" rx="16" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.9" />
        <line x1="454" y1="122" x2="454" y2="158" stroke="${pal.outer}" stroke-width="1.4" />
        <line x1="538" y1="122" x2="538" y2="158" stroke="${pal.outer}" stroke-width="1.4" />
        <circle cx="496" cy="140" r="9" fill="#0d1118" stroke="${pal.teal}" stroke-width="1.4" />
        <line x1="496" y1="140" x2="502" y2="134" stroke="${pal.accent}" stroke-width="1.4" />
        <!-- Ventilationsmantlad eldkastarpipa + styrhandtag -->
        <path d="M 278 96 L 344 88 L 494 88 L 494 114 L 386 114 L 372 162 L 342 162 L 356 118 L 278 122 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" stroke-linejoin="round" />
        <rect x="494" y="88" width="194" height="20" rx="3" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" />
        <g fill="#0d1118" stroke="${pal.panel}" stroke-width="1">
          <circle cx="524" cy="98" r="4" /><circle cx="548" cy="98" r="4" /><circle cx="572" cy="98" r="4" />
          <circle cx="596" cy="98" r="4" /><circle cx="620" cy="98" r="4" /><circle cx="644" cy="98" r="4" />
        </g>
        <!-- Topp-bärbygel -->
        <path d="M 358 88 L 370 70 L 474 70 L 486 88" fill="none" stroke="${pal.outer}" stroke-width="2" />
        <!-- Tändlåga / Pilot-Light Igniter & eldkon vid mynningen -->
        <polygon points="688,84 714,88 714,108 688,112" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.7" />
        <path d="M 696 112 L 696 122 L 716 118" fill="none" stroke="${pal.teal}" stroke-width="1.6" />
        <path d="M 720 96 C 734 86, 744 94, 738 100 C 748 104, 736 114, 720 104" fill="none" stroke="${pal.accent}" stroke-width="1.8" />
        <text x="418" y="105" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.8" font-weight="700">${code}</text>
      </g>`;
    } else if (cls === "grenade_launcher") {
      // 40mm Granatkastare (revolvertrumma / MGL-profil, helt skild från raketgevär!)
      bounds = { left: 196, right: 716, top: 68, bottom: 174 };
      modAnchors = { top: [460, 74], barrel: [708, 94], side: [564, 98], under: [564, 124], stock: [224, 114], stockMount: [314, 108], stockButt: [198, 118], grip: [376, 152], internal: [446, 108] };
      svg = `<g data-swn-modular-melee="grenade_launcher">
        <!-- Teleskopisk taktisk kolv med rekylplatta -->
        <g data-swn-default-stock="true">
          <path d="M 200 96 L 314 90 L 314 120 L 228 136 L 200 138 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <polygon points="218,106 294,100 294,114 218,124" fill="${pal.fill2}" stroke="${pal.panel}" stroke-width="1" />
          <rect x="200" y="98" width="6" height="38" fill="${pal.accent}" />
        </g>
        <!-- Tjock 40mm räfflad pipa + övre siktskena + framgrepp -->
        <g data-swn-default-barrel="true">
          <rect x="524" y="80" width="184" height="28" rx="3" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2" />
          <line x1="534" y1="80" x2="692" y2="80" stroke="${pal.teal}" stroke-width="2" stroke-dasharray="6 3" />
          <line x1="696" y1="82" x2="696" y2="106" stroke="${pal.accent}" stroke-width="1.6" />
          <polygon points="576,108 606,108 596,144 568,144" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.6" />
        </g>
        <!-- Stor 6-skotts 40mm revolvertrumma -->
        <rect x="412" y="86" width="114" height="58" rx="14" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="2.1" />
        <line x1="418" y1="100" x2="520" y2="100" stroke="${pal.accent}" stroke-width="1.4" />
        <line x1="418" y1="115" x2="520" y2="115" stroke="${pal.panel}" stroke-width="1.3" />
        <line x1="418" y1="130" x2="520" y2="130" stroke="${pal.accent}" stroke-width="1.4" />
        <!-- Övre brygga + bakre låda + pistolgrepp -->
        <path d="M 314 82 L 528 82 L 528 92 L 412 92 L 412 122 L 392 168 L 358 168 L 374 122 L 314 122 Z" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="1.9" stroke-linejoin="round" />
        <path d="M 384 122 L 424 122 L 418 144 L 378 144" fill="none" stroke="${pal.outer}" stroke-width="1.5" />
        <text x="614" y="98" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="7.8" font-weight="700">${code} // 40MM</text>
      </g>`;
    } else {
      // missile / rocket launcher (axelburen raket-/robotkastare med bakre utblåskon & stridsspets)
      bounds = { left: 196, right: 736, top: 60, bottom: 168 };
      modAnchors = { top: [452, 74], barrel: [724, 102], side: [506, 108], under: [524, 136], stock: [224, 104], grip: [396, 148], internal: [432, 114] };
      svg = `<g data-swn-modular-melee="${cls}">
        <!-- Bakre venturi-utblåskon -->
        <polygon points="200,72 246,84 246,120 200,132" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.9" stroke-linejoin="round" />
        <!-- Huvudtub + främre mynningskrage + synlig raketnos -->
        <rect x="246" y="82" width="444" height="40" rx="4" fill="${pal.fill1}" stroke="${pal.outer}" stroke-width="2.2" />
        <rect x="676" y="76" width="22" height="52" rx="3" fill="${pal.fill2}" stroke="${pal.accent}" stroke-width="1.8" />
        <polygon points="698,88 732,102 698,116" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.7" />
        <!-- Målsökarsikte (Optic Pod) upptill + axelstöd & dubbla grepp -->
        <rect x="404" y="64" width="96" height="18" rx="3" fill="${pal.fill2}" stroke="${pal.teal}" stroke-width="1.5" />
        <circle cx="486" cy="73" r="4.5" fill="${pal.teal}" />
        <path d="M 382 122 L 366 160 L 392 160 L 408 122 Z M 516 122 L 506 156 L 528 156 L 538 122 Z" fill="${pal.fill2}" stroke="${pal.outer}" stroke-width="1.6" />
        <text x="458" y="106" text-anchor="middle" fill="${pal.panel}" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700">${code}</text>
      </g>`;
    }

    return { svg, meleeClass: cls, bounds, modAnchors };
  }

  return {
    resolveMeleeClass,
    renderModularMelee
  };
})();
