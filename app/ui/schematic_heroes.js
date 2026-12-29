// @ts-check
/**
 * SIXTH WORLD NEXUS UI - v3.0 (3.1): 12 IKONISKA SR5 HERO CLASSICS (TONAL TACTICAL CAD)
 * Originella ortografiska sidoprofiler (920x220) med verkliga industriproportioner + 2075 CAD-markörer,
 * 3 fasta linjetjocklekar (1.8px ytter, 1.0px panel, 1.2px detalj) och exakta [x, y]-modankare.
 * 100 % offline, noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5SchematicHeroes = (function () {
  /**
   * @typedef {{
   *   key: string,
   *   name: string,
   *   tag: string,
   *   domain: "weapon" | "vehicle",
   *   mfrKey: string,
   *   pattern: RegExp,
   *   bounds: { left: number, right: number, top: number, bottom: number },
   *   modAnchors: Record<string, [number, number]>,
   *   render: (p: { fill1: string, fill2: string, outer: string, panel: string, accent: string, teal: string }) => string
   * }} HeroSpec
   */

  /** @type {HeroSpec[]} */
  const HEROES = [
    // 1. ARES PREDATOR V — referensklassad Neo-Mil CAD: dubbelfasad mantel, främre parallelogram-ventiler, ARS-05-stämpel, skruvhuvuden & amber-markörer
    {
      key: "ares_predator_v",
      name: "Ares Predator V",
      tag: "HP-05 // PREDATOR",
      domain: "weapon",
      mfrKey: "ares",
      pattern: /\bares\s+predator\b/i,
      bounds: { left: 332, right: 626, top: 70, bottom: 178 },
      modAnchors: { barrel: [626, 90], top: [472, 74], under: [566, 118], side: [524, 94], stock: [358, 170], stockMount: [358, 170], stockButt: [358, 170], grip: [386, 142], internal: [436, 108] },
      render: (p) => `
        <g data-swn-hero="ares_predator_v">
          <!-- Ytterkontur mantel + fasad nos + beaver-tail + ergonomiskt grepp -->
          <path d="M 348 74 L 408 74 L 414 78 L 548 78 L 558 70 L 614 70 L 626 80 L 626 98 L 616 106 L 598 106 L 586 118 L 494 118 L 484 108 L 424 108 L 410 176 L 352 176 L 372 114 Q 368 106 346 104 L 334 94 L 334 82 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <!-- Inre fräst mantelram (dubbelkontur) -->
          <path d="M 352 80 L 406 80 L 412 84 L 550 84 L 560 76 L 610 76 L 620 84 L 620 96 L 612 102 L 344 102 L 340 94 L 340 86 Z" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <!-- Utkastarport & stämplad modellkod -->
          <polygon points="444,82 496,82 492,92 440,92" fill="#0d1118" stroke="${p.outer}" stroke-width="1.1" />
          <text x="454" y="100" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.5" font-weight="700">ARS-05</text>
          <!-- Bakre räfflor + främre parallelogram-kylslitsar -->
          <g stroke="${p.outer}" stroke-width="1.1">
            <line x1="364" y1="84" x2="358" y2="98" /><line x1="372" y1="84" x2="366" y2="98" />
            <line x1="380" y1="84" x2="374" y2="98" /><line x1="388" y1="84" x2="382" y2="98" />
          </g>
          <g fill="#0d1118" stroke="${p.outer}" stroke-width="1">
            <polygon points="562,82 568,82 565,98 559,98" />
            <polygon points="574,82 580,82 577,98 571,98" />
            <polygon points="586,82 592,82 589,98 583,98" />
            <polygon points="598,82 604,82 601,98 595,98" />
          </g>
          <!-- Skruvhuvuden (Phillips +) på mantel -->
          <g stroke="${p.outer}" stroke-width="0.9" fill="#0d1118">
            <circle cx="348" cy="90" r="3" /><line x1="346.5" y1="90" x2="349.5" y2="90" /><line x1="348" y1="88.5" x2="348" y2="91.5" />
            <circle cx="612" cy="90" r="3" /><line x1="610.5" y1="90" x2="613.5" y2="90" /><line x1="612" y1="88.5" x2="612" y2="91.5" />
          </g>
          <!-- Amber taktiska accent-indikatorer (mantel + smartgun-underlug) -->
          <polygon points="514,94 544,94 540,99 510,99" fill="${p.accent}" />
          <polygon points="502,106 594,106 584,118 502,118" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.3" />
          <polygon points="522,110 568,110 564,115 518,115" fill="${p.accent}" />
          <!-- Kantig Ares-varbygel + avtryckare -->
          <path d="M 424 108 L 490 108 L 480 136 L 420 136" fill="none" stroke="${p.outer}" stroke-width="1.6" />
          <path d="M 454 108 L 444 122 L 452 130" fill="none" stroke="${p.outer}" stroke-width="1.4" />
          <!-- Greppanel med horisontella räfflor + 2 skruvhuvuden -->
          <polygon points="376,116 408,116 394,170 360,170" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1.1" />
          <g stroke="${p.panel}" stroke-width="0.9">
            <line x1="373" y1="128" x2="403" y2="128" /><line x1="371" y1="136" x2="401" y2="136" />
            <line x1="369" y1="144" x2="399" y2="144" /><line x1="367" y1="152" x2="397" y2="152" />
            <line x1="365" y1="160" x2="395" y2="160" />
          </g>
          <g stroke="${p.outer}" stroke-width="0.9" fill="#0d1118">
            <circle cx="390" cy="121" r="3" /><line x1="388.5" y1="121" x2="391.5" y2="121" /><line x1="390" y1="119.5" x2="390" y2="122.5" />
            <circle cx="378" cy="165" r="3" /><line x1="376.5" y1="165" x2="379.5" y2="165" /><line x1="378" y1="163.5" x2="378" y2="166.5" />
          </g>
        </g>`
    },

    // 2. ARES ALPHA — referensklassad automatkarbin med äkta kolv- OCH pip-utbyte (Sawed Off/Shortbarrel) + 40mm UBGL + kryssräfflat grepp
    {
      key: "ares_alpha",
      name: "Ares Alpha",
      tag: "AR-01 // ALPHA",
      domain: "weapon",
      mfrKey: "ares",
      pattern: /\bares\s+alpha\b/i,
      bounds: { left: 206, right: 726, top: 74, bottom: 170 },
      modAnchors: { barrel: [726, 92], shortBarrel: [648, 92], top: [488, 74], under: [586, 130], side: [562, 98], stock: [238, 108], stockMount: [324, 102], stockButt: [206, 112], grip: [396, 144], internal: [446, 106] },
      render: (p) => `
        <g data-swn-hero="ares_alpha">
          <!-- Standardkolv (utbytbar vid Folding Stock / Stock Removal) -->
          <g data-swn-default-stock="true">
            <path d="M 206 90 L 324 84 L 324 116 L 242 132 L 210 134 L 206 128 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
            <polygon points="222,100 302,94 302,110 222,120" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
            <rect x="208" y="92" width="5" height="38" fill="${p.accent}" />
          </g>
          <!-- Standardpipa + mynningsbroms + korn (tas bort vid Sawed Off/Shortbarrel!) -->
          <g data-swn-default-barrel="true">
            <path d="M 644 82 L 698 84 L 702 80 L 726 80 L 726 98 L 702 98 L 698 94 L 644 96 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
            <line x1="708" y1="81" x2="708" y2="97" stroke="${p.accent}" stroke-width="1.3" />
            <line x1="717" y1="81" x2="717" y2="97" stroke="${p.accent}" stroke-width="1.3" />
            <polygon points="674,84 684,73 688,84" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.3" />
          </g>
          <!-- Fräst låda + framstock + ergonomiskt pistolgrepp -->
          <path d="M 324 84 L 354 80 L 366 74 L 644 74 L 652 82 L 652 98 L 644 106 L 522 106 L 516 114 L 414 114 L 398 164 L 366 164 L 382 118 Q 382 112 368 112 L 324 116 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M 334 88 L 368 80 L 638 80 L 644 86 L 644 100 L 334 108 Z" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <line x1="372" y1="74" x2="638" y2="74" stroke="${p.teal}" stroke-width="2" stroke-dasharray="5 3" />
          <!-- Utkastarport, modellkod, skruvhuvuden & amber-markör -->
          <polygon points="444,82 496,82 492,92 440,92" fill="#0d1118" stroke="${p.outer}" stroke-width="1.1" />
          <text x="448" y="102" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.5" font-weight="700">ARS-A1</text>
          <polygon points="506,96 534,96 530,101 502,101" fill="${p.accent}" />
          <g fill="#0d1118" stroke="${p.outer}" stroke-width="1">
            <polygon points="546,84 552,84 549,98 543,98" /><polygon points="560,84 566,84 563,98 557,98" />
            <polygon points="574,84 580,84 577,98 571,98" /><polygon points="588,84 594,84 591,98 585,98" />
            <polygon points="602,84 608,84 605,98 599,98" />
          </g>
          <g stroke="${p.outer}" stroke-width="0.9" fill="#0d1118">
            <circle cx="346" cy="96" r="2.8" /><line x1="344.6" y1="96" x2="347.4" y2="96" /><line x1="346" y1="94.6" x2="346" y2="97.4" />
            <circle cx="630" cy="91" r="2.8" /><line x1="628.6" y1="91" x2="631.4" y2="91" /><line x1="630" y1="89.6" x2="630" y2="92.4" />
          </g>
          <!-- Kryssräfflat grepp + varbygel + avtryckare -->
          <polygon points="384,120 406,120 394,158 372,158" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <line x1="378" y1="128" x2="400" y2="140" stroke="${p.panel}" stroke-width="0.8" />
          <line x1="402" y1="128" x2="376" y2="140" stroke="${p.panel}" stroke-width="0.8" />
          <line x1="375" y1="142" x2="397" y2="154" stroke="${p.panel}" stroke-width="0.8" />
          <line x1="399" y1="142" x2="373" y2="154" stroke="${p.panel}" stroke-width="0.8" />
          <path d="M 410 114 L 456 114 L 450 132 L 404 132" fill="none" stroke="${p.outer}" stroke-width="1.5" />
          <path d="M 432 114 Q 426 122 430 128" fill="none" stroke="${p.accent}" stroke-width="1.4" />
          <!-- Räfflat 42-skotts magasin -->
          <path d="M 464 114 L 502 114 L 510 168 L 474 170 Z" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.6" />
          <line x1="478" y1="120" x2="484" y2="164" stroke="${p.panel}" stroke-width="1" />
          <line x1="490" y1="120" x2="496" y2="164" stroke="${p.panel}" stroke-width="1" />
          <!-- Integrerad 40mm UBGL med räfflat pumpgrepp -->
          <path d="M 520 106 L 656 106 L 664 112 L 664 126 L 656 130 L 520 130 Z" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.4" />
          <rect x="546" y="112" width="76" height="14" rx="2" fill="${p.fill1}" stroke="${p.panel}" stroke-width="1" />
          <line x1="560" y1="112" x2="560" y2="126" stroke="${p.accent}" stroke-width="1" />
          <line x1="574" y1="112" x2="574" y2="126" stroke="${p.accent}" stroke-width="1" />
          <line x1="588" y1="112" x2="588" y2="126" stroke="${p.accent}" stroke-width="1" />
          <line x1="602" y1="112" x2="602" y2="126" stroke="${p.accent}" stroke-width="1" />
        </g>`
    },

    // 3. AK-97 — klassisk Kalasjnikov-siluett med äkta kolv- OCH pip-utbyte (Sawed Off/Shortbarrel)
    {
      key: "ak_97",
      name: "AK-97",
      tag: "AR-97 // AK-97",
      domain: "weapon",
      mfrKey: "classic",
      pattern: /\bak[-\s]?9[78]\b/i,
      bounds: { left: 206, right: 726, top: 76, bottom: 180 },
      modAnchors: { barrel: [726, 98], shortBarrel: [648, 98], top: [464, 84], under: [592, 114], side: [548, 98], stock: [228, 112], stockMount: [360, 100], stockButt: [206, 118], grip: [414, 140], internal: [452, 104] },
      render: (p) => `
        <g data-swn-hero="ak_97">
          <g data-swn-default-stock="true">
            <path d="M 206 102 L 360 90 L 360 112 L 210 138 L 206 130 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
            <line x1="214" y1="103" x2="216" y2="136" stroke="${p.accent}" stroke-width="1.4" />
          </g>
          <g data-swn-default-barrel="true">
            <path d="M 642 92 L 710 92 L 726 88 L 722 104 L 642 104 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
            <polygon points="682,92 690,76 696,76 698,92" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.4" />
          </g>
          <!-- Låda + gasrör + framstock + pistolgrepp -->
          <path d="M 360 90 L 376 84 L 534 84 L 544 78 L 642 78 L 650 92 L 650 104 L 634 114 L 444 114 L 424 162 L 396 162 L 410 114 L 360 112 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <rect x="546" y="81" width="90" height="10" rx="1" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <rect x="536" y="96" width="96" height="14" rx="1" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <rect x="384" y="92" width="134" height="14" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <line x1="416" y1="98" x2="496" y2="98" stroke="${p.accent}" stroke-width="1.5" />
          <path d="M 432 114 L 472 114 L 466 132 L 426 132" fill="none" stroke="${p.outer}" stroke-width="1.4" />
          <path d="M 450 114 Q 444 122 448 128" fill="none" stroke="${p.accent}" stroke-width="1.3" />
          <path d="M 480 114 L 516 114 Q 532 146 546 174 L 514 180 Q 496 148 480 114 Z" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.6" />
          <path d="M 494 120 Q 508 148 522 174" fill="none" stroke="${p.panel}" stroke-width="1" />
          <path d="M 506 120 Q 520 148 534 172" fill="none" stroke="${p.panel}" stroke-width="1" />
        </g>`
    },

    // 4. HK-227 — referensklassad MP5/UMP-kulsprutepistol med dubbelfasad låda, parallelogram-ventiler, HK-227-stämpel & skruvhuvuden
    {
      key: "hk_227",
      name: "HK-227",
      tag: "SMG-27 // HK-227",
      domain: "weapon",
      mfrKey: "hk_sk",
      pattern: /\bhk[-\s]?227\b/i,
      bounds: { left: 268, right: 674, top: 74, bottom: 176 },
      modAnchors: { barrel: [674, 96], shortBarrel: [626, 96], top: [468, 82], under: [576, 114], side: [556, 98], stock: [286, 102], stockMount: [356, 98], stockButt: [268, 104], grip: [414, 138], internal: [454, 102] },
      render: (p) => `
        <g data-swn-hero="hk_227">
          <g data-swn-default-stock="true">
            <rect x="268" y="88" width="16" height="32" rx="1" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.6" />
            <rect x="269" y="90" width="4" height="28" fill="${p.accent}" />
            <line x1="284" y1="93" x2="356" y2="90" stroke="${p.outer}" stroke-width="2" />
            <line x1="284" y1="112" x2="356" y2="108" stroke="${p.outer}" stroke-width="2" />
          </g>
          <g data-swn-default-barrel="true">
            <path d="M 624 90 L 674 90 L 674 102 L 624 102 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
            <polygon points="622,84 628,74 634,84" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.3" />
          </g>
          <path d="M 356 84 L 534 80 L 624 84 L 630 90 L 630 102 L 618 114 L 444 114 L 428 160 L 398 160 L 412 114 L 356 112 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M 364 88 L 532 85 L 618 89 L 614 108 L 364 108 Z" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <polygon points="434,88 482,88 478,98 430,98" fill="#0d1118" stroke="${p.outer}" stroke-width="1.1" />
          <text x="438" y="106" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.5" font-weight="700">HK-227</text>
          <polygon points="494,100 524,100 520,105 490,105" fill="${p.accent}" />
          <g fill="#0d1118" stroke="${p.outer}" stroke-width="1">
            <polygon points="544,90 550,90 547,104 541,104" /><polygon points="558,90 564,90 561,104 555,104" />
            <polygon points="572,90 578,90 575,104 569,104" /><polygon points="586,90 592,90 589,104 583,104" />
          </g>
          <g stroke="${p.outer}" stroke-width="0.9" fill="#0d1118">
            <circle cx="372" cy="98" r="2.8" /><line x1="370.6" y1="98" x2="373.4" y2="98" /><line x1="372" y1="96.6" x2="372" y2="99.4" />
            <circle cx="606" cy="98" r="2.8" /><line x1="604.6" y1="98" x2="607.4" y2="98" /><line x1="606" y1="96.6" x2="606" y2="99.4" />
          </g>
          <polygon points="410,120 432,120 420,156 402,156" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <line x1="406" y1="128" x2="426" y2="138" stroke="${p.panel}" stroke-width="0.85" /><line x1="428" y1="128" x2="404" y2="138" stroke="${p.panel}" stroke-width="0.85" />
          <line x1="404" y1="142" x2="424" y2="152" stroke="${p.panel}" stroke-width="0.85" /><line x1="426" y1="142" x2="402" y2="152" stroke="${p.panel}" stroke-width="0.85" />
          <path d="M 434 114 L 474 114 L 468 132 L 428 132" fill="none" stroke="${p.outer}" stroke-width="1.5" />
          <path d="M 452 114 Q 446 122 450 128" fill="none" stroke="${p.accent}" stroke-width="1.3" />
          <path d="M 484 114 L 512 114 Q 522 146 526 174 L 498 176 Q 492 146 484 114 Z" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.6" />
          <path d="M 498 120 Q 508 148 512 170" fill="none" stroke="${p.panel}" stroke-width="1" />
        </g>`
    },

    // 5. STREETLINE SPECIAL — referensklassad strömlinjeformad Mitsuhama/Fichetti komposit-holdout med prickgrepp & sensorpunkt
    {
      key: "streetline_special",
      name: "Streetline Special",
      tag: "HO-01 // STREETLINE",
      domain: "weapon",
      mfrKey: "sleek",
      pattern: /\bstreetline\s+special\b/i,
      bounds: { left: 374, right: 564, top: 82, bottom: 162 },
      modAnchors: { barrel: [564, 96], top: [466, 84], under: [516, 114], side: [484, 98], stock: [390, 152], stockMount: [390, 152], stockButt: [390, 152], grip: [406, 138], internal: [446, 102] },
      render: (p) => `
        <g data-swn-hero="streetline_special">
          <path d="M 388 84 L 544 84 Q 564 84 564 96 L 564 104 Q 560 114 544 114 L 444 114 L 428 160 L 384 160 L 396 116 Q 394 110 376 108 L 374 94 Q 376 84 388 84 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M 392 89 L 544 89 Q 556 89 556 97 Q 554 106 542 106 L 386 106 Q 382 98 392 89 Z" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <polyline points="392,102 454,102 464,94 528,94" fill="none" stroke="${p.teal}" stroke-width="1.2" />
          <polygon points="484,89 524,89 520,97 480,97" fill="#0d1118" stroke="${p.outer}" stroke-width="1.1" />
          <circle cx="546" cy="97" r="4.5" fill="#0d1118" stroke="${p.outer}" stroke-width="1.1" />
          <circle cx="546" cy="97" r="2.2" fill="${p.accent}" />
          <text x="404" y="96" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6" font-weight="700">COMP-HO</text>
          <path d="M 442 114 L 488 114 Q 484 134 456 134 L 436 134" fill="none" stroke="${p.outer}" stroke-width="1.5" />
          <path d="M 462 114 Q 456 122 460 128" fill="none" stroke="${p.accent}" stroke-width="1.3" />
          <polygon points="398,120 426,120 416,154 390,154" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <g fill="${p.panel}">
            <circle cx="404" cy="128" r="1.1" /><circle cx="412" cy="128" r="1.1" /><circle cx="420" cy="128" r="1.1" />
            <circle cx="402" cy="136" r="1.1" /><circle cx="410" cy="136" r="1.1" /><circle cx="418" cy="136" r="1.1" />
            <circle cx="400" cy="144" r="1.1" /><circle cx="408" cy="144" r="1.1" /><circle cx="416" cy="144" r="1.1" />
          </g>
        </g>`
    },

    // 6. REMINGTON 950 — referensklassad lång jakt-/repeterstudsare med äkta kolv- OCH pip-utbyte + skruvhuvuden + slutstycke
    {
      key: "remington_950",
      name: "Remington 950",
      tag: "SR-50 // REM-950",
      domain: "weapon",
      mfrKey: "classic",
      pattern: /\bremington\s+950\b/i,
      bounds: { left: 182, right: 770, top: 82, bottom: 146 },
      modAnchors: { barrel: [770, 94], shortBarrel: [640, 94], top: [468, 86], under: [604, 108], side: [524, 96], stock: [204, 116], stockMount: [352, 106], stockButt: [182, 124], grip: [370, 120], internal: [444, 102] },
      render: (p) => `
        <g data-swn-hero="remington_950">
          <g data-swn-default-stock="true">
            <path d="M 182 106 L 310 98 Q 334 98 352 96 L 352 126 Q 326 120 296 126 L 186 144 L 182 134 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
            <path d="M 206 106 Q 248 96 290 102 L 290 116 L 206 128 Z" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
            <rect x="184" y="108" width="5" height="34" fill="${p.accent}" />
          </g>
          <g data-swn-default-barrel="true">
            <path d="M 638 90 L 770 90 L 770 98 L 638 100 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
            <polygon points="750,90 758,82 764,90" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.2" />
          </g>
          <path d="M 352 96 L 382 86 L 552 86 L 566 90 L 640 90 L 640 100 L 566 102 L 552 110 L 422 112 L 376 126 L 352 126 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <rect x="404" y="90" width="136" height="16" rx="1" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <polygon points="440,92 490,92 486,100 436,100" fill="#0d1118" stroke="${p.outer}" stroke-width="1" />
          <text x="494" y="103" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.5" font-weight="700">R-950</text>
          <line x1="442" y1="98" x2="454" y2="112" stroke="${p.accent}" stroke-width="1.7" />
          <circle cx="456" cy="114" r="3.5" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.4" />
          <path d="M 404 112 L 448 112 Q 444 130 422 130 L 398 130" fill="none" stroke="${p.outer}" stroke-width="1.5" />
          <path d="M 424 112 Q 418 120 422 126" fill="none" stroke="${p.accent}" stroke-width="1.3" />
        </g>`
    },

    // 7. INGRAM SMARTGUN X — referensklassad kompakt SMG med smartgun-puck, cirkulära pipportar & prickgrepp
    {
      key: "ingram_smartgun_x",
      name: "Ingram Smartgun X",
      tag: "SMG-X // INGRAM",
      domain: "weapon",
      mfrKey: "monoblock",
      pattern: /\bingram\s+smartgun\b/i,
      bounds: { left: 278, right: 688, top: 70, bottom: 176 },
      modAnchors: { barrel: [688, 96], shortBarrel: [622, 96], top: [484, 72], under: [576, 116], side: [534, 98], stock: [288, 104], stockMount: [362, 100], stockButt: [278, 106], grip: [460, 144], internal: [424, 104] },
      render: (p) => `
        <g data-swn-hero="ingram_smartgun_x">
          <g data-swn-default-stock="true">
            <rect x="278" y="90" width="16" height="32" rx="1" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.6" />
            <rect x="279" y="92" width="4" height="28" fill="${p.accent}" />
            <line x1="294" y1="96" x2="362" y2="92" stroke="${p.outer}" stroke-width="2" />
            <line x1="294" y1="114" x2="362" y2="110" stroke="${p.outer}" stroke-width="2" />
          </g>
          <g data-swn-default-barrel="true">
            <path d="M 622 90 L 688 90 L 688 104 L 622 104 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
            <circle cx="640" cy="97" r="3.5" fill="#0d1118" stroke="${p.accent}" stroke-width="1.2" />
            <circle cx="656" cy="97" r="3.5" fill="#0d1118" stroke="${p.accent}" stroke-width="1.2" />
            <circle cx="672" cy="97" r="3.5" fill="#0d1118" stroke="${p.accent}" stroke-width="1.2" />
          </g>
          <path d="M 362 84 L 536 80 L 618 84 L 626 90 L 626 104 L 614 116 L 492 116 L 478 174 L 444 174 L 456 116 L 362 116 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M 370 88 L 534 85 L 614 90 L 610 110 L 370 110 Z" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <polygon points="448,72 522,72 532,82 440,82" fill="${p.fill2}" stroke="${p.teal}" stroke-width="1.4" />
          <circle cx="518" cy="77" r="2.8" fill="${p.accent}" />
          <text x="380" y="102" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.5" font-weight="700">ING-X</text>
          <polygon points="484,100 520,100 516,105 480,105" fill="${p.accent}" />
          <g fill="#0d1118" stroke="${p.outer}" stroke-width="1">
            <polygon points="546,92 552,92 549,106 543,106" /><polygon points="560,92 566,92 563,106 557,106" />
            <polygon points="574,92 580,92 577,106 571,106" /><polygon points="588,92 594,92 591,106 585,106" />
          </g>
          <path d="M 488 116 L 534 116 L 528 134 L 484 134" fill="none" stroke="${p.outer}" stroke-width="1.5" />
          <path d="M 508 116 Q 502 124 506 130" fill="none" stroke="${p.accent}" stroke-width="1.3" />
        </g>`
    },

    // 8. PANTHER XXL — 100 % distinkt anti-materiel automatkanon (helt olik Krime Cannon): tung bärbrygga, teleskopisk rekylhylsa, trapetsformad 2-kammar stridsvagnsbroms & hydraulkolv
    {
      key: "panther_xxl",
      name: "Panther XXL",
      tag: "AC-XXL // PANTHER",
      domain: "weapon",
      mfrKey: "ares",
      pattern: /\bpanther\s*x+l\b/i,
      bounds: { left: 112, right: 816, top: 58, bottom: 184 },
      modAnchors: { barrel: [816, 98], shortBarrel: [614, 98], top: [436, 60], under: [576, 124], side: [524, 102], stock: [164, 114], stockMount: [262, 108], stockButt: [112, 118], grip: [316, 152], internal: [376, 110] },
      render: (p) => `
        <g data-swn-hero="panther_xxl">
          <!-- Hydraulisk rekyldämpad skelettkolv + bakre monopod-fot (utbytbar) -->
          <g data-swn-default-stock="true">
            <path d="M 112 88 L 136 88 L 146 96 L 262 84 L 262 128 L 210 132 L 136 146 L 112 146 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="2" stroke-linejoin="round" />
            <!-- Synlig hydraulisk rekylkolv inuti kolven -->
            <rect x="148" y="102" width="96" height="16" rx="2" fill="#0d1118" stroke="${p.outer}" stroke-width="1.2" />
            <line x1="154" y1="110" x2="238" y2="110" stroke="${p.teal}" stroke-width="2" />
            <rect x="176" y="104" width="22" height="12" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.2" />
            <!-- Tung gummerad bakkappa + nedfällbar monopod -->
            <rect x="114" y="90" width="8" height="54" fill="${p.accent}" />
            <rect x="132" y="146" width="14" height="14" rx="1" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1.2" />
          </g>
          <!-- Teleskopisk tung anti-materiel-pipa + massiv trapetsformad 2-kammar stridsvagnsbroms (kortas vid Sawed-Off) -->
          <g data-swn-default-barrel="true">
            <!-- Rekylhylsa/pipkrage -->
            <rect x="612" y="84" width="46" height="28" rx="2" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.8" />
            <line x1="624" y1="84" x2="624" y2="112" stroke="${p.panel}" stroke-width="1.1" />
            <line x1="646" y1="84" x2="646" y2="112" stroke="${p.panel}" stroke-width="1.1" />
            <!-- Tjock flöjtad pipa -->
            <rect x="658" y="89" width="82" height="18" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" />
            <line x1="666" y1="95" x2="732" y2="95" stroke="${p.teal}" stroke-width="1.1" />
            <line x1="666" y1="101" x2="732" y2="101" stroke="${p.panel}" stroke-width="1" />
            <!-- Stram, proportionerlig 2-kammar anti-materiel mynningsbroms (nära pipprofilen) -->
            <path d="M 740 88 L 746 85 L 798 85 L 804 88 L 804 108 L 798 111 L 746 111 L 740 108 Z" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
            <polygon points="752,89 767,89 763,107 748,107" fill="#0d1118" stroke="${p.accent}" stroke-width="1.2" />
            <polygon points="775,89 790,89 786,107 771,107" fill="#0d1118" stroke="${p.accent}" stroke-width="1.2" />
          </g>
          <!-- Hög integrerad bär-/optikbrygga med lättningsurtag -->
          <path d="M 312 76 L 330 60 L 538 60 L 558 76 Z" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.7" stroke-linejoin="round" />
          <polygon points="342,74 352,65 424,65 424,74" fill="#0d1118" stroke="${p.panel}" stroke-width="1" />
          <polygon points="444,74 444,65 524,65 534,74" fill="#0d1118" stroke="${p.panel}" stroke-width="1" />
          <line x1="336" y1="60" x2="532" y2="60" stroke="${p.teal}" stroke-width="2" stroke-dasharray="6 3" />
          <!-- Massiv dubbelfasad låda + snedskuren tung framstock -->
          <path d="M 262 84 L 292 76 L 574 76 L 614 84 L 614 114 L 584 124 L 348 126 L 332 174 L 296 174 L 310 126 L 262 128 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="2" stroke-linejoin="round" />
          <path d="M 274 90 L 298 83 L 570 83 L 604 90 L 604 108 L 578 118 L 274 120 Z" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <!-- Stor utkastarport + sidomonterat tungt manöverhandtag + PNT-XXL-stämpel -->
          <polygon points="384,87 464,87 458,103 378,103" fill="#0d1118" stroke="${p.outer}" stroke-width="1.3" />
          <rect x="336" y="88" width="26" height="6" rx="2" fill="${p.accent}" />
          <text x="382" y="114" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.8" font-weight="700">PNT-XXL // 14.5MM</text>
          <!-- 4 horisontella långsmala kylgaller på framstocken (helt olikt Krime!) -->
          <g fill="#0d1118" stroke="${p.teal}" stroke-width="1">
            <rect x="498" y="89" width="38" height="5" rx="1" />
            <rect x="498" y="98" width="46" height="5" rx="1" />
            <rect x="498" y="107" width="38" height="5" rx="1" />
          </g>
          <polygon points="554,96 592,96 588,102 550,102" fill="${p.accent}" />
          <!-- Skruvhuvuden (Phillips +) -->
          <g stroke="${p.outer}" stroke-width="0.9" fill="#0d1118">
            <circle cx="286" cy="96" r="3" /><line x1="284.5" y1="96" x2="287.5" y2="96" /><line x1="286" y1="94.5" x2="286" y2="97.5" />
            <circle cx="286" cy="114" r="3" /><line x1="284.5" y1="114" x2="287.5" y2="114" /><line x1="286" y1="112.5" x2="286" y2="115.5" />
          </g>
          <!-- Kryssräfflat ergonomiskt grepp + stor vintervarbygel + snett 15-skotts anti-materiel-magasin med patronfönster -->
          <polygon points="310,132 336,132 324,168 302,168" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <line x1="306" y1="142" x2="328" y2="152" stroke="${p.panel}" stroke-width="0.85" /><line x1="330" y1="142" x2="304" y2="152" stroke="${p.panel}" stroke-width="0.85" />
          <path d="M 344 126 L 394 126 L 386 150 L 338 150" fill="none" stroke="${p.outer}" stroke-width="1.6" />
          <path d="M 366 126 Q 360 135 364 142" fill="none" stroke="${p.accent}" stroke-width="1.4" />
          <path d="M 412 126 L 502 126 L 514 182 L 424 182 Z" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.7" />
          <!-- Patronfönster i magasinet -->
          <polygon points="434,136 488,136 494,168 440,168" fill="#0d1118" stroke="${p.panel}" stroke-width="1" />
          <line x1="440" y1="144" x2="486" y2="144" stroke="${p.accent}" stroke-width="2" />
          <line x1="442" y1="152" x2="488" y2="152" stroke="${p.accent}" stroke-width="2" />
          <line x1="444" y1="160" x2="490" y2="160" stroke="${p.accent}" stroke-width="2" />
        </g>`
    },

    // 8. GMC BULLDOG STEP-VAN — hög kantig pansrad paketbil/step-van med kraftiga hjulhus, strålkastare & lastdörrar
    {
      key: "gmc_bulldog",
      name: "GMC Bulldog Step-Van",
      tag: "VAN-01 // BULLDOG",
      domain: "vehicle",
      mfrKey: "classic",
      pattern: /\bbulldog\b/i,
      bounds: { left: 234, right: 682, top: 52, bottom: 174 },
      modAnchors: { turret: [452, 52], armor: [458, 112], powertrain: [458, 152], sensor: [596, 52] },
      render: (p) => `
        <g data-swn-hero="gmc_bulldog">
          <path d="M 236 52 L 608 52 L 648 82 L 678 94 L 682 142 L 672 150 L 234 150 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="574,60 604,60 638,86 574,86" fill="${p.fill2}" stroke="${p.teal}" stroke-width="1.3" />
          <rect x="668" y="102" width="10" height="16" rx="1" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.3" />
          <rect x="250" y="64" width="310" height="72" rx="1" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <line x1="354" y1="64" x2="354" y2="136" stroke="${p.panel}" stroke-width="1.1" />
          <line x1="458" y1="64" x2="458" y2="136" stroke="${p.panel}" stroke-width="1.1" />
          <line x1="250" y1="106" x2="672" y2="106" stroke="${p.panel}" stroke-width="1" />
          <rect x="576" y="94" width="14" height="4" rx="1" fill="${p.accent}" />
          <!-- Hjulhus + hjul med bromsskivor -->
          <path d="M 290 150 A 32 32 0 0 1 354 150" fill="#0a0d14" stroke="${p.outer}" stroke-width="1.4" />
          <path d="M 560 150 A 32 32 0 0 1 624 150" fill="#0a0d14" stroke="${p.outer}" stroke-width="1.4" />
          <circle cx="322" cy="150" r="23" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" />
          <circle cx="322" cy="150" r="12" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.2" />
          <circle cx="322" cy="150" r="4" fill="${p.teal}" />
          <circle cx="592" cy="150" r="23" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" />
          <circle cx="592" cy="150" r="12" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.2" />
          <circle cx="592" cy="150" r="4" fill="${p.teal}" />
        </g>`
    },

    // 9. ARES ROADMASTER — kantig 6x6 pansrad värdetransport med sluttande front, pansargaller & 3 axlar
    {
      key: "ares_roadmaster",
      name: "Ares Roadmaster",
      tag: "APC-06 // ROADMASTER",
      domain: "vehicle",
      mfrKey: "ares",
      pattern: /\broadmaster\b/i,
      bounds: { left: 214, right: 696, top: 52, bottom: 175 },
      modAnchors: { turret: [444, 52], armor: [452, 110], powertrain: [452, 152], sensor: [586, 54] },
      render: (p) => `
        <g data-swn-hero="ares_roadmaster">
          <path d="M 214 62 L 240 52 L 586 52 L 634 82 L 694 96 L 696 142 L 664 152 L 214 152 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="558,60 584,60 622,86 558,86" fill="${p.fill2}" stroke="${p.teal}" stroke-width="1.3" />
          <polygon points="238,68 542,68 542,130 238,130" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <line x1="238" y1="98" x2="678" y2="98" stroke="${p.accent}" stroke-width="1.3" />
          <rect x="680" y="106" width="12" height="14" rx="1" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.3" />
          <line x1="340" y1="68" x2="340" y2="130" stroke="${p.panel}" stroke-width="1" />
          <line x1="444" y1="68" x2="444" y2="130" stroke="${p.panel}" stroke-width="1" />
          <circle cx="294" cy="152" r="23" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" />
          <circle cx="364" cy="152" r="23" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" />
          <circle cx="604" cy="152" r="23" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" />
          <circle cx="294" cy="152" r="10" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.2" />
          <circle cx="364" cy="152" r="10" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.2" />
          <circle cx="604" cy="152" r="10" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.2" />
        </g>`
    },

    // 10. FORD AMERICAR — klassisk 4-dörrars 2075-sedan med fasade skärmar
    {
      key: "ford_americar",
      name: "Ford Americar",
      tag: "SED-75 // AMERICAR",
      domain: "vehicle",
      mfrKey: "classic",
      pattern: /\bamericar\b/i,
      bounds: { left: 224, right: 696, top: 72, bottom: 172 },
      modAnchors: { turret: [452, 72], armor: [456, 120], powertrain: [456, 152], sensor: [540, 74] },
      render: (p) => `
        <g data-swn-hero="ford_americar">
          <polygon points="224,116 254,104 346,102 396,72 536,72 596,102 686,108 696,128 684,148 228,148" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="404,78 530,78 580,104 366,104" fill="${p.fill2}" stroke="${p.teal}" stroke-width="1.2" />
          <line x1="468" y1="78" x2="468" y2="144" stroke="${p.panel}" stroke-width="1" />
          <line x1="244" y1="124" x2="676" y2="124" stroke="${p.panel}" stroke-width="1" />
          <circle cx="326" cy="150" r="22" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" />
          <circle cx="596" cy="150" r="22" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" />
          <circle cx="326" cy="150" r="9" fill="none" stroke="${p.accent}" stroke-width="1.2" />
          <circle cx="596" cy="150" r="9" fill="none" stroke="${p.accent}" stroke-width="1.2" />
        </g>`
    },

    // 11. MCT-NISSAN ROTO-DRONE — koaxial dubbelrotor-drönare med kamera-/vapenpod under buken
    {
      key: "mct_rotodrone",
      name: "MCT-Nissan Roto-Drone",
      tag: "DRN-04 // ROTO-DRONE",
      domain: "vehicle",
      mfrKey: "monoblock",
      pattern: /\broto[-\s]?drone\b/i,
      bounds: { left: 306, right: 614, top: 54, bottom: 166 },
      modAnchors: { turret: [460, 148], armor: [460, 108], powertrain: [460, 62], sensor: [534, 96] },
      render: (p) => `
        <g data-swn-hero="mct_rotodrone">
          <line x1="306" y1="54" x2="614" y2="54" stroke="${p.teal}" stroke-width="2.2" />
          <line x1="336" y1="64" x2="584" y2="64" stroke="${p.panel}" stroke-width="1.6" />
          <rect x="452" y="54" width="16" height="28" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.4" />
          <polygon points="396,82 524,82 544,108 518,134 402,134 376,108" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <circle cx="460" cy="108" r="16" fill="${p.fill2}" stroke="${p.teal}" stroke-width="1.3" />
          <polygon points="434,134 486,134 476,154 444,154" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.3" />
          <polyline points="410,134 392,166 528,166 510,134" fill="none" stroke="${p.outer}" stroke-width="1.5" />
        </g>`
    },

    // 12. STEEL LYNX — låg bandgående stridsdrönare med centralt pansrat vapentorn
    {
      key: "steel_lynx",
      name: "Steel Lynx",
      tag: "DRN-09 // STEEL LYNX",
      domain: "vehicle",
      mfrKey: "cyber_tech",
      pattern: /\bsteel\s+lynx\b/i,
      bounds: { left: 276, right: 654, top: 74, bottom: 164 },
      modAnchors: { turret: [460, 74], armor: [460, 114], powertrain: [460, 152], sensor: [534, 92] },
      render: (p) => `
        <g data-swn-hero="steel_lynx">
          <polygon points="368,74 524,74 548,96 348,96" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.6" stroke-linejoin="round" />
          <polygon points="296,96 624,96 654,126 276,126" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <rect x="288" y="128" width="344" height="36" rx="18" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.8" />
          <circle cx="316" cy="146" r="12" fill="none" stroke="${p.accent}" stroke-width="1.3" />
          <circle cx="388" cy="146" r="12" fill="none" stroke="${p.panel}" stroke-width="1.2" />
          <circle cx="460" cy="146" r="12" fill="none" stroke="${p.panel}" stroke-width="1.2" />
          <circle cx="532" cy="146" r="12" fill="none" stroke="${p.panel}" stroke-width="1.2" />
          <circle cx="604" cy="146" r="12" fill="none" stroke="${p.accent}" stroke-width="1.3" />
          <circle cx="532" cy="85" r="4" fill="${p.teal}" />
        </g>`
    },

    // 13. REMINGTON ROOMSWEEPER — ikonisk avsågad hagelpistol ("not-a-shotgun" Heavy Pistol, 8(m) tubmagasin)
    {
      key: "remington_roomsweeper",
      name: "Remington Roomsweeper",
      tag: "HP-SG // ROOMSWEEPER",
      domain: "weapon",
      mfrKey: "remington",
      pattern: /\bremington\s+roomsweeper\b/i,
      bounds: { left: 300, right: 648, top: 70, bottom: 174 },
      modAnchors: { barrel: [648, 86], top: [464, 72], under: [564, 118], side: [544, 96], stock: [316, 152], stockMount: [338, 116], stockButt: [306, 162], grip: [348, 146], internal: [436, 102] },
      render: (p) => `
        <g data-swn-hero="remington_roomsweeper">
          <!-- Tung grovkalibrig hagelpipa med övre kylribba + korn -->
          <path d="M 516 74 L 642 74 L 648 80 L 648 96 L 642 98 L 516 98 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <line x1="522" y1="74" x2="634" y2="74" stroke="${p.teal}" stroke-width="1.6" stroke-dasharray="6 3" />
          <circle cx="640" cy="72" r="2.4" fill="${p.accent}" />
          <!-- Undre 8-skotts tubmagasin + räfflad framstock/pump-handtag -->
          <path d="M 516 98 L 626 98 L 630 104 L 626 112 L 516 112 Z" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.5" stroke-linejoin="round" />
          <rect x="526" y="97" width="76" height="20" rx="3" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.4" />
          <g stroke="${p.panel}" stroke-width="1.1">
            <line x1="538" y1="99" x2="538" y2="115" /><line x1="550" y1="99" x2="550" y2="115" />
            <line x1="562" y1="99" x2="562" y2="115" /><line x1="574" y1="99" x2="574" y2="115" />
            <line x1="586" y1="99" x2="586" y2="115" />
          </g>
          <!-- Kraftig hagellåda + svept avsågat pistolgrepp (Raptor-grepp) -->
          <path d="M 358 80 L 386 72 L 520 72 L 524 80 L 524 114 L 408 114 Q 382 118 368 158 L 326 172 Q 302 158 308 142 Q 332 118 354 100 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <path d="M 378 78 L 516 78 L 516 108 L 372 108 Z" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <!-- Stor hagelpatron-utkastarport + stämplad kod -->
          <polygon points="434,82 496,82 492,95 430,95" fill="#0d1118" stroke="${p.outer}" stroke-width="1.2" />
          <text x="434" y="105" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.2" font-weight="700">REM-RSW // 12G</text>
          <!-- Räfflad greppanel på det avsågade hagelgreppet -->
          <polygon points="354,116 376,120 356,154 328,162 320,146" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1.1" />
          <g stroke="${p.panel}" stroke-width="0.9">
            <line x1="342" y1="126" x2="366" y2="132" /><line x1="336" y1="136" x2="360" y2="142" /><line x1="330" y1="146" x2="354" y2="152" />
          </g>
          <!-- Rundad varbygel + avtryckare -->
          <path d="M 392 114 L 444 114 Q 440 138 416 138 L 386 138" fill="none" stroke="${p.outer}" stroke-width="1.6" />
          <path d="M 416 114 Q 408 126 416 133" fill="none" stroke="${p.accent}" stroke-width="1.4" />
          <!-- Remington amber-markör + skruvhuvud -->
          <polygon points="384,96 420,96 416,101 380,101" fill="${p.accent}" />
          <circle cx="388" cy="86" r="2.8" fill="#0d1118" stroke="${p.outer}" stroke-width="0.9" />
          <circle cx="508" cy="86" r="2.8" fill="#0d1118" stroke="${p.outer}" stroke-width="0.9" />
        </g>`
    },

    // 14. KRIME CANNON / KRIME BOMB — massiv trollskalad bultad stålkanon (Brutalist CAD)
    {
      key: "krime_cannon",
      name: "Krime Cannon",
      tag: "KRM-AC // KRIME CANNON",
      domain: "weapon",
      mfrKey: "krime",
      pattern: /\bkrime\s+(cannon|bomb|confederate)\b/i,
      bounds: { left: 158, right: 778, top: 64, bottom: 174 },
      modAnchors: { barrel: [778, 96], top: [460, 68], under: [596, 126], side: [556, 102], stock: [192, 114], stockMount: [294, 106], stockButt: [158, 118], grip: [358, 152], internal: [430, 108] },
      render: (p) => `
        <g data-swn-hero="krime_cannon">
          <!-- Förstärkt bultad troll-kolv med tung rekylplatta -->
          <g data-swn-default-stock="true">
            <path d="M 158 92 L 296 86 L 296 124 L 210 140 L 158 144 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="2" stroke-linejoin="round" />
            <rect x="180" y="102" width="94" height="20" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.2" />
            <rect x="160" y="94" width="8" height="48" fill="${p.accent}" />
            <circle cx="190" cy="112" r="2.5" fill="${p.accent}" /><circle cx="264" cy="112" r="2.5" fill="${p.accent}" />
          </g>
          <!-- Grovkalibrig 25mm kanonpipa + kompakt mynningsbroms -->
          <g data-swn-default-barrel="true">
            <path d="M 624 87 L 736 87 L 740 84 L 776 84 L 776 106 L 740 106 L 736 103 L 624 103 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.9" stroke-linejoin="round" />
            <line x1="750" y1="86" x2="750" y2="104" stroke="${p.accent}" stroke-width="1.4" />
            <line x1="762" y1="86" x2="762" y2="104" stroke="${p.accent}" stroke-width="1.4" />
            <circle cx="654" cy="95" r="4.5" fill="#0d1118" stroke="${p.outer}" stroke-width="1.2" />
            <circle cx="678" cy="95" r="4.5" fill="#0d1118" stroke="${p.outer}" stroke-width="1.2" />
            <circle cx="702" cy="95" r="4.5" fill="#0d1118" stroke="${p.outer}" stroke-width="1.2" />
          </g>
          <!-- Svetsat bärhandtag / skena -->
          <path d="M 374 78 L 386 64 L 542 64 L 554 78" fill="none" stroke="${p.outer}" stroke-width="2.2" />
          <line x1="392" y1="68" x2="536" y2="68" stroke="${p.teal}" stroke-width="1.6" stroke-dasharray="6 3" />
          <!-- Pansrad bultad kanonlåda + troll-grepp -->
          <path d="M 296 78 L 624 78 L 634 86 L 634 114 L 624 124 L 392 124 L 372 172 L 336 172 L 352 124 L 296 124 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="2" stroke-linejoin="round" />
          <rect x="312" y="86" width="302" height="30" rx="2" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1.1" />
          <!-- Varningsränder (Krime Hazard Stripes) -->
          <g fill="${p.accent}">
            <polygon points="544,90 554,90 546,112 536,112" />
            <polygon points="562,90 572,90 564,112 554,112" />
            <polygon points="580,90 590,90 582,112 572,112" />
          </g>
          <!-- Stor granat-/kanonutkastarport & stämpel -->
          <polygon points="416,88 492,88 486,102 410,102" fill="#0d1118" stroke="${p.outer}" stroke-width="1.3" />
          <text x="416" y="112" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.8" font-weight="700">KRM-CN // 25MM</text>
          <!-- Nitar / bultar längs lådan -->
          <g fill="${p.accent}">
            <circle cx="322" cy="92" r="2.2" /><circle cx="322" cy="110" r="2.2" />
            <circle cx="604" cy="92" r="2.2" /><circle cx="604" cy="110" r="2.2" />
          </g>
          <!-- Boxmagasin + troll-varbygel -->
          <rect x="444" y="124" width="66" height="44" rx="2" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.8" />
          <line x1="454" y1="138" x2="500" y2="138" stroke="${p.accent}" stroke-width="1.4" />
          <path d="M 382 124 L 434 124 L 426 148 L 374 148" fill="none" stroke="${p.outer}" stroke-width="1.8" />
          <path d="M 406 124 L 398 138 L 406 144" fill="none" stroke="${p.accent}" stroke-width="1.5" />
        </g>`
    },

    // 15. KRIME BOSS — ikonisk troll-hagelbössa med 15-skotts gigantiskt trummagasin
    {
      key: "krime_boss",
      name: "Krime Boss",
      tag: "KRM-SG // KRIME BOSS",
      domain: "weapon",
      mfrKey: "krime",
      pattern: /\bkrime\s+(boss|boom)\b/i,
      bounds: { left: 174, right: 744, top: 74, bottom: 184 },
      modAnchors: { barrel: [744, 96], shortBarrel: [646, 96], top: [460, 76], under: [586, 126], side: [556, 102], stock: [204, 114], stockMount: [306, 106], stockButt: [174, 118], grip: [376, 152], internal: [438, 108] },
      render: (p) => `
        <g data-swn-hero="krime_boss">
          <g data-swn-default-stock="true">
            <path d="M 174 96 L 306 88 L 306 124 L 204 142 L 174 140 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="2" stroke-linejoin="round" />
            <rect x="196" y="106" width="88" height="18" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1.1" />
            <rect x="176" y="98" width="7" height="40" fill="${p.accent}" />
          </g>
          <!-- Tung hagelpipa med kylmantel & spikad breacher-mynning -->
          <g data-swn-default-barrel="true">
            <path d="M 632 84 L 732 84 L 744 80 L 744 108 L 732 104 L 632 104 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="2" stroke-linejoin="round" />
            <line x1="646" y1="94" x2="722" y2="94" stroke="${p.accent}" stroke-width="1.5" stroke-dasharray="10 6" />
          </g>
          <!-- Pansrad hagellåda + framstock -->
          <path d="M 306 82 L 632 82 L 640 90 L 640 116 L 632 124 L 402 124 L 386 170 L 352 170 L 368 124 L 306 124 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="2" stroke-linejoin="round" />
          <rect x="320" y="90" width="302" height="26" rx="2" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <line x1="336" y1="82" x2="616" y2="82" stroke="${p.teal}" stroke-width="2" stroke-dasharray="6 3" />
          <!-- Gigantiskt 15(d) trummagasin -->
          <circle cx="496" cy="148" r="34" fill="${p.fill2}" stroke="${p.outer}" stroke-width="2" />
          <circle cx="496" cy="148" r="22" fill="none" stroke="${p.panel}" stroke-width="1.1" stroke-dasharray="5 3" />
          <circle cx="496" cy="148" r="10" fill="#0d1118" stroke="${p.accent}" stroke-width="1.6" />
          <!-- Krime Hazard Stripes på framstock -->
          <g fill="${p.accent}">
            <polygon points="562,94 570,94 564,112 556,112" />
            <polygon points="578,94 586,94 580,112 572,112" />
            <polygon points="594,94 602,94 596,112 588,112" />
          </g>
          <polygon points="418,92 486,92 480,104 412,104" fill="#0d1118" stroke="${p.outer}" stroke-width="1.2" />
          <text x="418" y="114" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.5" font-weight="700">KRM-BS // 10G</text>
          <path d="M 396 124 L 448 124 L 442 146 L 390 146" fill="none" stroke="${p.outer}" stroke-width="1.7" />
        </g>`
    },

    // 16. KRIME WAVE / MONSTER — tung bultad kulspruta (LMG/HMG) med perforerad pipmantel & 50-100 skotts kasettmagasin
    {
      key: "krime_wave",
      name: "Krime Wave",
      tag: "KRM-MG // KRIME WAVE",
      domain: "weapon",
      mfrKey: "krime",
      pattern: /\bkrime\s+(wave|monster|happiness|kar-97)\b/i,
      bounds: { left: 162, right: 774, top: 64, bottom: 180 },
      modAnchors: { barrel: [774, 96], top: [452, 72], under: [592, 126], side: [560, 102], stock: [194, 114], stockMount: [298, 108], stockButt: [162, 118], grip: [358, 152], internal: [432, 110] },
      render: (p) => `
        <g data-swn-hero="krime_wave">
          <g data-swn-default-stock="true">
            <path d="M 162 94 L 298 88 L 298 124 L 204 142 L 162 142 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="2" stroke-linejoin="round" />
            <rect x="184" y="104" width="90" height="18" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1.1" />
            <rect x="164" y="96" width="7" height="44" fill="${p.accent}" />
          </g>
          <!-- Tung LMG-pipa med kylflänsar + mynningsdämpare -->
          <g data-swn-default-barrel="true">
            <path d="M 626 86 L 748 86 L 754 80 L 774 80 L 774 108 L 754 108 L 748 102 L 626 102 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.9" stroke-linejoin="round" />
            <g stroke="${p.accent}" stroke-width="1.4">
              <line x1="654" y1="86" x2="654" y2="102" /><line x1="672" y1="86" x2="672" y2="102" />
              <line x1="690" y1="86" x2="690" y2="102" /><line x1="708" y1="86" x2="708" y2="102" />
            </g>
          </g>
          <!-- Svetsat bärhandtag -->
          <path d="M 412 80 L 424 64 L 548 64 L 560 80" fill="none" stroke="${p.outer}" stroke-width="2" />
          <!-- Grov LMG-låda + perforerad kylmantel -->
          <path d="M 298 80 L 626 80 L 636 88 L 636 116 L 626 124 L 388 124 L 372 172 L 338 172 L 352 124 L 298 124 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="2" stroke-linejoin="round" />
          <rect x="312" y="88" width="306" height="28" rx="2" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <g fill="#0d1118" stroke="${p.outer}" stroke-width="1">
            <circle cx="536" cy="102" r="4.5" /><circle cx="554" cy="102" r="4.5" />
            <circle cx="572" cy="102" r="4.5" /><circle cx="590" cy="102" r="4.5" />
          </g>
          <!-- Stort kulsprute-boxmagasin med patronband-markör -->
          <rect x="438" y="124" width="76" height="52" rx="3" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.9" />
          <polygon points="448,134 504,134 500,141 444,141" fill="${p.accent}" />
          <line x1="452" y1="152" x2="498" y2="152" stroke="${p.teal}" stroke-width="1.2" stroke-dasharray="5 3" />
          <text x="382" y="106" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.8" font-weight="700">KRM-WV // LMG</text>
          <path d="M 382 124 L 432 124 L 424 146 L 374 146" fill="none" stroke="${p.outer}" stroke-width="1.7" />
        </g>`
    },

    // 17. KRIME MINIGUN / RIPPER — 6-pipig roterande gatling med motorsågshandtag & ammotrumma
    {
      key: "krime_minigun",
      name: "Krime Triple-Troll Minigun",
      tag: "KRM-RT // MINIGUN",
      domain: "weapon",
      mfrKey: "krime",
      pattern: /\bkrime\s+(triple[- ]?(troll|ork|dwarf)\s+minigun|ripper)\b/i,
      bounds: { left: 204, right: 778, top: 56, bottom: 184 },
      modAnchors: { barrel: [778, 106], top: [460, 62], under: [560, 146], side: [520, 106], stock: [224, 106], stockMount: [256, 106], stockButt: [204, 106], grip: [330, 148], internal: [414, 106] },
      render: (p) => `
        <g data-swn-hero="krime_minigun">
          <!-- Motorsågshandtag upptill (Chainsaw D-Handle) + bakre grepp -->
          <path d="M 346 84 L 360 58 L 492 58 L 506 84" fill="none" stroke="${p.outer}" stroke-width="2.6" stroke-linejoin="round" />
          <path d="M 218 82 L 266 82 L 266 130 L 218 130 L 206 116 L 206 96 Z" fill="${p.fill2}" stroke="${p.outer}" stroke-width="2" />
          <rect x="212" y="92" width="12" height="28" rx="2" fill="${p.accent}" />
          <!-- Roterande motorhus / drivblock -->
          <polygon points="266,76 496,76 514,90 514,124 496,138 266,138" fill="${p.fill1}" stroke="${p.outer}" stroke-width="2" stroke-linejoin="round" />
          <rect x="284" y="88" width="206" height="38" rx="3" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1.1" />
          <!-- 6-pipigt roterande pipknippe + 3 klämringar -->
          <g stroke="${p.outer}" stroke-width="1.9">
            <line x1="514" y1="88" x2="774" y2="88" />
            <line x1="514" y1="98" x2="774" y2="98" />
            <line x1="514" y1="108" x2="774" y2="108" />
            <line x1="514" y1="118" x2="774" y2="118" />
            <line x1="514" y1="126" x2="774" y2="126" />
          </g>
          <rect x="576" y="83" width="14" height="48" rx="2" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.5" />
          <rect x="668" y="83" width="14" height="48" rx="2" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.5" />
          <rect x="748" y="83" width="18" height="48" rx="2" fill="${p.fill2}" stroke="${p.teal}" stroke-width="1.6" />
          <!-- Undre 100-skotts ammotrumma & matarkanal -->
          <rect x="336" y="138" width="112" height="42" rx="6" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.9" />
          <polygon points="354,148 430,148 424,156 348,156" fill="${p.accent}" />
          <text x="386" y="111" text-anchor="middle" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="7" font-weight="700">KRM-MG // ROTARY</text>
        </g>`
    },

    // 18. KRIME HEATER / STOPPER-II — tegelstenstung bultad trollpistol med överdimensionerad varbygel
    {
      key: "krime_heater",
      name: "Krime Heater",
      tag: "KRM-HP // KRIME HEATER",
      domain: "weapon",
      mfrKey: "krime",
      pattern: /\bkrime\s+(heater|varmint|stopper-ii)\b/i,
      bounds: { left: 326, right: 642, top: 68, bottom: 180 },
      modAnchors: { barrel: [642, 92], top: [478, 72], under: [564, 122], side: [534, 96], stock: [358, 174], stockMount: [358, 174], stockButt: [358, 174], grip: [392, 146], internal: [442, 108] },
      render: (p) => `
        <g data-swn-hero="krime_heater">
          <!-- Överbyggd kantig bultad stålmantel + tung integrerad kompensator -->
          <path d="M 336 72 L 626 72 L 642 82 L 642 110 L 628 118 L 494 118 L 486 110 L 424 110 L 410 178 L 352 178 L 372 114 L 332 108 L 332 82 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="2" stroke-linejoin="round" />
          <rect x="346" y="79" width="276" height="28" rx="2" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1.1" />
          <!-- Nitar + Krime Hazard Stripes -->
          <g fill="${p.accent}">
            <polygon points="564,83 572,83 566,103 558,103" />
            <polygon points="580,83 588,83 582,103 574,103" />
            <polygon points="596,83 604,83 598,103 590,103" />
            <circle cx="356" cy="93" r="2.5" /><circle cx="614" cy="93" r="2.5" />
          </g>
          <!-- Utkastarport & stämpel -->
          <polygon points="434,82 496,82 490,94 428,94" fill="#0d1118" stroke="${p.outer}" stroke-width="1.2" />
          <text x="434" y="103" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.5" font-weight="700">KRM-HT // .50</text>
          <!-- Extra stor fyrkantig troll-varbygel + avtryckare -->
          <path d="M 424 110 L 502 110 L 494 142 L 418 142" fill="none" stroke="${p.outer}" stroke-width="1.8" />
          <path d="M 460 110 L 450 126 L 458 134" fill="none" stroke="${p.accent}" stroke-width="1.5" />
          <!-- Bultad greppanel -->
          <polygon points="376,118 408,118 394,172 362,172" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1.2" />
          <circle cx="390" cy="126" r="2.4" fill="${p.accent}" /><circle cx="378" cy="164" r="2.4" fill="${p.accent}" />
        </g>`
    },

    // 19. KRIME TROLLBOW — massiv stålförstärkt stridsbåge med vassa metallhorn i spetsarna
    {
      key: "krime_trollbow",
      name: "Krime Trollbow",
      tag: "KRM-BW // TROLLBOW",
      domain: "weapon",
      mfrKey: "krime",
      pattern: /\bkrime\s+trollbow\b/i,
      bounds: { left: 320, right: 626, top: 20, bottom: 200 },
      modAnchors: { top: [496, 80], barrel: [614, 108], side: [496, 110], under: [552, 134], stock: [396, 110], grip: [478, 122], internal: [478, 108] },
      render: (p) => `
        <g data-swn-hero="krime_trollbow">
          <!-- Pansrad bultad stålriser -->
          <path d="M 462 52 L 494 50 L 502 84 L 490 108 L 494 136 L 502 158 L 494 170 L 462 168 L 472 134 L 464 110 L 472 86 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="2.1" stroke-linejoin="round" />
          <circle cx="480" cy="64" r="2.5" fill="${p.accent}" /><circle cx="480" cy="156" r="2.5" fill="${p.accent}" />
          <!-- Grova stålförstärkta lemmar + vassa Trollbow-horn i ändarna -->
          <path d="M 476 54 Q 442 38, 396 32" fill="none" stroke="${p.outer}" stroke-width="5.2" stroke-linecap="round" />
          <path d="M 476 166 Q 442 182, 396 188" fill="none" stroke="${p.outer}" stroke-width="5.2" stroke-linecap="round" />
          <!-- Vassa stridshorn (Krime Trollbow Horns) -->
          <polygon points="396,32 426,20 408,42" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.6" />
          <polygon points="396,188 426,200 408,178" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.6" />
          <!-- Hydrauliska spänningskammar -->
          <circle cx="396" cy="34" r="11" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.8" />
          <circle cx="396" cy="186" r="11" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.8" />
          <!-- Stålkabelsträng + överdimensionerad krigspil -->
          <line x1="388" y1="34" x2="388" y2="186" stroke="${p.teal}" stroke-width="2" />
          <line x1="402" y1="42" x2="412" y2="178" stroke="${p.panel}" stroke-width="1.4" stroke-dasharray="5 3" />
          <line x1="384" y1="108" x2="604" y2="108" stroke="${p.accent}" stroke-width="2.8" />
          <polygon points="622,108 594,99 600,108 594,117" fill="${p.accent}" />
          <polygon points="396,108 418,99 426,108" fill="${p.teal}" />
          <polygon points="396,108 418,117 426,108" fill="${p.teal}" />
          <text x="536" y="96" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="7.2" font-weight="700">KRM-TB // HV</text>
        </g>`
    },

    // 20. M1 GARAND — klassisk WWII halvautomat (hel träkolv, internt 8-skotts en-bloc-klipp, underliggande gascylinder, inget utstickande magasin!)
    {
      key: "m1_garand",
      name: "M1 Garand",
      tag: "VNT-RF // M1 GARAND",
      domain: "weapon",
      mfrKey: "classic",
      pattern: /\bm1\s+garand\b/i,
      bounds: { left: 136, right: 794, top: 76, bottom: 148 },
      modAnchors: { barrel: [794, 92], shortBarrel: [676, 92], top: [446, 84], under: [596, 114], side: [564, 98], stock: [188, 116], stockMount: [336, 108], stockButt: [136, 120], grip: [332, 114], internal: [446, 100] },
      render: (p) => `
        <g data-swn-hero="m1_garand">
          <!-- Klassisk hel träkolv + svängd halv-pistolgreppshals + stål-bakkappa (ingen separat pistolkolv!) -->
          <g data-swn-default-stock="true">
            <path d="M 138 104 L 298 98 Q 328 96 346 106 L 346 120 Q 320 116 286 124 L 146 146 L 138 140 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.9" stroke-linejoin="round" />
            <rect x="138" y="105" width="6" height="36" fill="${p.accent}" />
            <circle cx="196" cy="134" r="3.5" fill="none" stroke="${p.panel}" stroke-width="1.2" />
          </g>
          <!-- Hel träframstock + främre handskydd + dubbla pipband -->
          <path d="M 346 92 L 386 86 L 474 86 L 484 90 L 668 90 L 674 96 L 674 108 L 668 112 L 484 114 L 468 118 L 386 118 L 346 120 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <path d="M 488 92 L 664 92 L 664 106 L 488 108 Z" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <!-- Pipband (Lower Band & Front Ferrule) + rembygel -->
          <rect x="572" y="89" width="8" height="24" rx="1" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.2" />
          <rect x="664" y="89" width="10" height="22" rx="1" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.2" />
          <circle cx="670" cy="116" r="4" fill="none" stroke="${p.panel}" stroke-width="1.2" />
          <!-- Öppen övre låda + laddhandtag (Op-Rod) + bakre dioptersikte -->
          <polygon points="396,86 462,86 458,96 392,96" fill="#0d1118" stroke="${p.outer}" stroke-width="1.2" />
          <rect x="374" y="81" width="14" height="6" rx="1" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.2" />
          <rect x="444" y="96" width="38" height="5" rx="1" fill="${p.accent}" />
          <!-- Rundad klassisk varbygel + avtryckare (helt inbäddat 8-skotts magasin, inget boxmag!) -->
          <path d="M 358 118 L 364 134 Q 388 138 410 132 L 416 118" fill="none" stroke="${p.outer}" stroke-width="1.6" />
          <path d="M 386 118 Q 380 126 385 131" fill="none" stroke="${p.accent}" stroke-width="1.4" />
          <!-- Främre pipa + distinkt underliggande M1-gascylinder + bajonettklack + vingskyddat korn -->
          <g data-swn-default-barrel="true">
            <rect x="674" y="90" width="120" height="7" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.7" />
            <rect x="674" y="98" width="102" height="9" rx="2" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.5" />
            <rect x="742" y="107" width="18" height="5" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.1" />
            <polygon points="758,90 764,79 770,90" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.3" />
          </g>
          <text x="530" y="103" text-anchor="middle" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.8" font-weight="700">M1 GARAND // .30-06</text>
        </g>`
    }
  ];

  /**
   * Matchar föremålsnamn mot en av de 12 Hero Classics.
   * @param {string} [itemName]
   * @returns {HeroSpec | null}
   */
  function matchHero(itemName) {
    const nm = String(itemName || "");
    if (!nm) return null;
    for (const h of HEROES) {
      if (h.pattern.test(nm)) return h;
    }
    return null;
  }

  return {
    HEROES,
    matchHero
  };
})();
