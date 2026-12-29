// @ts-check
/**
 * SIXTH WORLD NEXUS UI — v3.1.3 WAVE 5: MODULÄR PARAMETRISK 2D CAD FÖR ELEKTRONIK, MATRIX & GEAR
 * Genererar distinkta, deterministiska taktiska CAD-ritningar (920×220) för samtliga ~250+
 * elektronik-, Matrix-, optik-, audio-, sensor- och säkerhetsprylar i SR5-katalogen.
 * 100 % offline, noll externa beroenden, fullt printMode-kompatibel.
 */
(/** @type {any} */ (window)).SR5SchematicModularElectronics = (function () {
  /**
   * Deterministisk hash för subtila chassivariationer per produktnamn.
   * @param {string} str
   */
  function hashName(str) {
    let h = 2166136261;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /**
   * Klassificerar en SR5 gear/electronics-post till rätt CAD-formfaktor.
   * @param {string} name
   * @param {string} category
   * @param {string} fallbackKey
   */
  function resolveElectronicsClass(name, category, fallbackKey) {
    const nm = String(name || "").toLowerCase();
    const cat = String(category || "").toLowerCase();
    const fb = String(fallbackKey || "").toLowerCase();

    // Cyberdecks
    if (cat.includes("cyberdeck") || fb === "cyberdeck" || /cyberdeck|tsurugi|excalibur|fairlight|chariot|microdeck|hermes\s+chariot|sony\s+ciy|novatech\s+navigator|shiawase\s+cyber|erika\s+mcd|little\s+hornet/i.test(nm)) {
      if (/wrist|micro|mini|bracelet|gauntlet|little\s+hornet/i.test(nm)) return "cyberdeck_wrist";
      if (/excalibur|fairlight|renraku\s+tsurugi|shiawase|mil|tactical|fortress/i.test(nm)) return "cyberdeck_milspec";
      return "cyberdeck_slab";
    }

    // Rigger Command Consoles
    if (cat.includes("rigger") || fb === "rcc" || /\brcc\b|liegelord|proteus\s+poseidon|maersk\s+spider|essy\s+motors|scratch[- ]?built\s+junk|vulcan|mct\s+drone\s+web/i.test(nm)) {
      return "rcc_console";
    }

    // Commlinks
    if (cat.includes("commlink") || fb === "commlink" || /commlink|transys\s+avalon|meta\s+link|sony\s+emperor|renraku\s+sensei|erika\s+elite|hermes\s+ikon|fairlight\s+caliban|nixdorf/i.test(nm)) {
      if (/wrist|watch|band|bracelet/i.test(nm)) return "commlink_wrist";
      if (/caliban|mil|rugged|battle|tactical|sensei/i.test(nm)) return "commlink_rugged";
      return "commlink_slim";
    }

    // Vision Devices (små vs stora formfaktorer)
    if (cat.includes("vision") || cat.includes("optic") || fb === "vision" || /contact|goggle|glasses|monocle|binocular|periscope|endoscope|camera|mage\s+sight|micro[- ]?camera/i.test(nm)) {
      if (/contact/i.test(nm)) return "vision_contacts";
      if (/monocle|eyepiece/i.test(nm)) return "vision_monocle";
      if (/binocular|rangefinder|telescope|macro/i.test(nm)) return "vision_binoculars";
      if (/camera|endoscope|fiberscope|mage\s+sight/i.test(nm)) return "vision_camera";
      if (/glasses|shades|sunglass|visor/i.test(nm)) return "vision_glasses";
      return "vision_goggles";
    }

    // Audio Devices
    if (cat.includes("audio") || fb === "audio" || /earbud|headphone|headset|microphone|earpiece|subvocal|white\s+noise|laser\s+mic/i.test(nm)) {
      if (/earbud|earpiece|subvocal|micro/i.test(nm)) return "audio_earbuds";
      if (/mic|laser\s+mic|directional|shotgun\s+mic|parabolic/i.test(nm)) return "audio_mic";
      return "audio_headphones";
    }

    // Medical / Biotech
    if (cat.includes("biotech") || cat.includes("medical") || /medkit|valkyrie|autodoc|biomonitor|trauma|stim|antidote|patch|slap\s+patch/i.test(nm)) {
      return "biotech_medkit";
    }

    // Security / Breaking & Entering
    if (cat.includes("security") || cat.includes("breaking") || /maglock|passkey|sequencer|autopicker|keycard|lockpick|cellular\s+glove|chisel|crowbar|monofilament\s+chainsaw/i.test(nm)) {
      return "security_maglock";
    }

    // Jammers / RFID / Countermeasures / Sensors
    if (cat.includes("sensor") || cat.includes("surveillance") || cat.includes("rfid") || cat.includes("communication") || fb === "sensor" || /jammer|bug\s+scanner|tag\s+eraser|rfid|sensor|radar|ultrasound|motion|mad\s+scanner|cyberware\s+scanner|chemsnif|omni|data\s+tap|trode/i.test(nm)) {
      if (/jammer|eraser|scanner|bug|data\s+tap|rfid|tag/i.test(nm)) return "rfid_jammer";
      return "sensor_array";
    }

    // Survival / Packs / Tools
    if (cat.includes("survival") || cat.includes("tool") || cat.includes("grapple") || /pack|kit|shop|facility|rope|grapple|climbing|respirator|gas\s+mask|flashlight|glowstick|flare/i.test(nm)) {
      return "tactical_pack";
    }

    return "gear_module";
  }

  /**
   * Renderar modulär 2D CAD-ritning för elektronik, Matrix & taktisk utrustning.
   * @param {string} name
   * @param {string} fallbackKey
   * @param {string} mfrKey
   * @param {{ fill1: string, fill2: string, outer: string, panel: string, accent: string, teal: string }} pal
   * @param {{ category?: string, rating?: number | string }} [meta]
   */
  function renderModularElectronics(name, fallbackKey, mfrKey, pal, meta) {
    const cls = resolveElectronicsClass(name, meta?.category || "", fallbackKey);
    const seed = hashName(name || cls);
    const v = seed % 3;
    const f1 = pal.fill1, f2 = pal.fill2, out = pal.outer, pnl = pal.panel, acc = pal.accent, tl = pal.teal;

    let svg = "";
    let label = "TACTICAL ELECTRONICS";
    let bounds = { left: 300, right: 620, top: 48, bottom: 174 };
    /** @type {Record<string, [number, number]>} */
    let modAnchors = {
      sensor: [460, 110],
      lens: [460, 110],
      audio: [460, 110],
      internal: [460, 110]
    };

    if (cls === "cyberdeck_slab" || cls === "cyberdeck_milspec") {
      const isMil = cls === "cyberdeck_milspec";
      const w = isMil ? 360 : 320;
      const xL = 460 - w / 2;
      const xR = 460 + w / 2;
      label = isMil ? "MIL-SPEC CYBERDECK" : "CYBERDECK";
      bounds = { left: xL - 18, right: xR + 18, top: 54, bottom: 168 };
      modAnchors = {
        sensor: [xR - 54, 94],
        lens: [xL + 84, 94],
        audio: [xL + 26, 132],
        internal: [460, 112]
      };
      const keyCols = isMil ? 12 : 10;
      let keysSvg = "";
      const kx0 = xL + 26;
      const kw = (w - 52) / keyCols;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < keyCols; c++) {
          const kx = Math.round(kx0 + c * kw);
          const ky = 122 + r * 14;
          keysSvg += `<rect x="${kx}" y="${ky}" width="${Math.max(8, Math.round(kw - 5))}" height="9" rx="1.5" fill="${f2}" stroke="${pnl}" stroke-width="0.9" />`;
        }
      }
      // ASDF-staplar i displayen
      const bars = [22 + (seed % 14), 16 + ((seed >> 3) % 18), 20 + ((seed >> 6) % 16), 14 + ((seed >> 9) % 18)];
      const asdfSvg = bars.map((bh, i) =>
        `<rect x="${xR - 118 + i * 22}" y="${108 - bh}" width="14" height="${bh}" rx="1" fill="${i % 2 === 0 ? tl : acc}" opacity="0.72" />`
      ).join("");

      svg = `
        <!-- Cyberdeck chassi -->
        <polygon points="${xL + 14},60 ${xR - 14},60 ${xR + 14},158 ${xL - 14},158" fill="${f1}" stroke="${out}" stroke-width="1.9" stroke-linejoin="round" />
        ${isMil ? `
          <!-- Förstärkta mil-spec hörnbumpers + kylflänsar -->
          <polygon points="${xL + 4},56 ${xL + 30},56 ${xL + 20},72 ${xL},72" fill="${f2}" stroke="${acc}" stroke-width="1.3" />
          <polygon points="${xR - 30},56 ${xR - 4},56 ${xR},72 ${xR - 20},72" fill="${f2}" stroke="${acc}" stroke-width="1.3" />
          <line x1="${xL + 48}" y1="60" x2="${xR - 48}" y2="60" stroke="${acc}" stroke-width="2.4" stroke-dasharray="10 6" />
        ` : ""}
        <!-- Primär AR/Matrix-display -->
        <rect x="${xL + 24}" y="72" width="${Math.round(w * 0.52)}" height="40" rx="3" fill="${f2}" stroke="${tl}" stroke-width="1.3" />
        <line x1="${xL + 34}" y1="84" x2="${xL + 34 + Math.round(w * 0.36)}" y2="84" stroke="${tl}" stroke-width="1.1" opacity="0.7" />
        <line x1="${xL + 34}" y1="94" x2="${xL + 34 + Math.round(w * 0.28)}" y2="94" stroke="${pnl}" stroke-width="1" />
        <line x1="${xL + 34}" y1="104" x2="${xL + 34 + Math.round(w * 0.42)}" y2="104" stroke="${acc}" stroke-width="1" stroke-dasharray="6 3" />
        <!-- ASDF Matrix-staplar -->
        <rect x="${xR - 126}" y="72" width="102" height="40" rx="3" fill="${f2}" stroke="${acc}" stroke-width="1.2" />
        ${asdfSvg}
        <!-- Taktiskt tangentbord -->
        ${keysSvg}
        <!-- Datajack & DNI-port på sidan -->
        <circle cx="${xL - 4}" cy="112" r="5" fill="${f2}" stroke="${tl}" stroke-width="1.4" />
        <path d="M ${xL - 9} 112 C ${xL - 32} 112 ${xL - 36} 138 ${xL - 54} 142" fill="none" stroke="${tl}" stroke-width="1.3" stroke-dasharray="5 3" />
        <rect x="${xR - 6}" y="102" width="14" height="20" rx="2" fill="${f2}" stroke="${acc}" stroke-width="1.2" />
      `;
    } else if (cls === "cyberdeck_wrist") {
      label = "WRIST / MICRO CYBERDECK";
      bounds = { left: 320, right: 600, top: 62, bottom: 162 };
      modAnchors = { sensor: [460, 110], lens: [420, 108], audio: [508, 108], internal: [460, 110] };
      svg = `
        <!-- Handledsremmar -->
        <polygon points="326,88 378,78 378,144 326,134" fill="${f2}" stroke="${pnl}" stroke-width="1.4" />
        <polygon points="542,78 594,88 594,134 542,144" fill="${f2}" stroke="${pnl}" stroke-width="1.4" />
        <line x1="346" y1="84" x2="346" y2="138" stroke="${pnl}" stroke-width="1" />
        <line x1="574" y1="84" x2="574" y2="138" stroke="${pnl}" stroke-width="1" />
        <!-- Kompakt handleds-deck -->
        <polygon points="378,66 542,66 556,82 556,140 542,156 378,156 364,140 364,82" fill="${f1}" stroke="${out}" stroke-width="1.9" stroke-linejoin="round" />
        <rect x="384" y="78" width="102" height="44" rx="3" fill="${f2}" stroke="${tl}" stroke-width="1.3" />
        <polyline points="392,108 408,92 424,104 442,86 462,98 478,88" fill="none" stroke="${tl}" stroke-width="1.3" />
        <rect x="496" y="78" width="44" height="44" rx="3" fill="${f2}" stroke="${acc}" stroke-width="1.2" />
        <circle cx="518" cy="100" r="12" fill="${f1}" stroke="${acc}" stroke-width="1.3" />
        <rect x="386" y="130" width="152" height="16" rx="2" fill="${f2}" stroke="${pnl}" stroke-width="1" stroke-dasharray="8 4" />
      `;
    } else if (cls === "rcc_console") {
      label = "RIGGER COMMAND CONSOLE";
      bounds = { left: 288, right: 632, top: 32, bottom: 174 };
      modAnchors = { sensor: [344, 52], lens: [414, 114], audio: [548, 114], internal: [460, 114] };
      svg = `
        <!-- Dubbla MIMO-antenner -->
        <line x1="336" y1="68" x2="328" y2="34" stroke="${tl}" stroke-width="2" />
        <circle cx="328" cy="34" r="3.5" fill="${tl}" />
        <line x1="584" y1="68" x2="592" y2="34" stroke="${tl}" stroke-width="2" />
        <circle cx="592" cy="34" r="3.5" fill="${tl}" />
        <path d="M 314 42 Q 328 28 342 42 M 578 42 Q 592 28 606 42" fill="none" stroke="${tl}" stroke-width="1" opacity="0.65" />
        <!-- Konsolchassi med bärhandtag -->
        <polygon points="304,68 616,68 628,82 628,154 616,168 304,168 292,154 292,82" fill="${f1}" stroke="${out}" stroke-width="1.9" stroke-linejoin="round" />
        <path d="M 292 92 L 278 96 L 278 140 L 292 144 M 628 92 L 642 96 L 642 140 L 628 144" fill="none" stroke="${acc}" stroke-width="1.6" />
        <!-- Drönarsvärm-skärm (vänster) -->
        <rect x="314" y="82" width="174" height="72" rx="3" fill="${f2}" stroke="${tl}" stroke-width="1.3" />
        <circle cx="364" cy="118" r="24" fill="none" stroke="${tl}" stroke-width="1.1" stroke-dasharray="4 3" />
        <circle cx="364" cy="118" r="10" fill="none" stroke="${pnl}" stroke-width="1" />
        <line x1="364" y1="118" x2="380" y2="102" stroke="${acc}" stroke-width="1.4" />
        <circle cx="354" cy="108" r="2.5" fill="${acc}" />
        <circle cx="376" cy="126" r="2.5" fill="${tl}" />
        <!-- Statusrader för slaved drones -->
        <rect x="400" y="92" width="76" height="10" rx="1.5" fill="${f1}" stroke="${pnl}" stroke-width="0.9" />
        <rect x="400" y="108" width="64" height="10" rx="1.5" fill="${f1}" stroke="${tl}" stroke-width="0.9" />
        <rect x="400" y="124" width="70" height="10" rx="1.5" fill="${f1}" stroke="${acc}" stroke-width="0.9" />
        <!-- Fysisk gimbal / kontrollhjul (höger) -->
        <circle cx="556" cy="114" r="28" fill="${f2}" stroke="${acc}" stroke-width="1.6" />
        <circle cx="556" cy="114" r="11" fill="${f1}" stroke="${tl}" stroke-width="1.3" />
        <line x1="556" y1="86" x2="556" y2="103" stroke="${acc}" stroke-width="1.4" />
        <line x1="556" y1="125" x2="556" y2="142" stroke="${acc}" stroke-width="1.4" />
        <line x1="528" y1="114" x2="545" y2="114" stroke="${acc}" stroke-width="1.4" />
        <line x1="567" y1="114" x2="584" y2="114" stroke="${acc}" stroke-width="1.4" />
        <rect x="500" y="84" width="16" height="60" rx="2" fill="${f2}" stroke="${pnl}" stroke-width="1" />
        <rect x="502" y="102" width="12" height="14" rx="1" fill="${acc}" opacity="0.8" />
      `;
    } else if (cls === "commlink_slim" || cls === "commlink_rugged" || cls === "commlink_wrist") {
      const isRugged = cls === "commlink_rugged";
      const isWrist = cls === "commlink_wrist";
      label = isWrist ? "WRIST COMMLINK" : (isRugged ? "RUGGED COMMLINK" : "COMMLINK");
      bounds = isWrist ? { left: 328, right: 592, top: 68, bottom: 156 } : { left: 360, right: 560, top: 44, bottom: 178 };
      modAnchors = { sensor: [460, 110], lens: [460, 96], audio: [528, 110], internal: [460, 112] };
      if (isWrist) {
        svg = `
          <polygon points="332,92 386,82 386,140 332,130" fill="${f2}" stroke="${pnl}" stroke-width="1.4" />
          <polygon points="534,82 588,92 588,130 534,140" fill="${f2}" stroke="${pnl}" stroke-width="1.4" />
          <rect x="386" y="72" width="148" height="78" rx="12" fill="${f1}" stroke="${out}" stroke-width="1.9" />
          <rect x="398" y="82" width="102" height="58" rx="5" fill="${f2}" stroke="${tl}" stroke-width="1.3" />
          <circle cx="518" cy="111" r="9" fill="${f2}" stroke="${acc}" stroke-width="1.4" />
          <line x1="410" y1="98" x2="486" y2="98" stroke="${tl}" stroke-width="1.1" />
          <line x1="410" y1="112" x2="472" y2="112" stroke="${pnl}" stroke-width="1" />
          <line x1="410" y1="126" x2="458" y2="126" stroke="${acc}" stroke-width="1" />
        `;
      } else {
        svg = `
          <!-- Commlink chassi (horisontell dataplate / smartphone-CAD) -->
          <polygon points="378,48 542,48 554,60 554,162 542,174 378,174 366,162 366,60" fill="${f1}" stroke="${out}" stroke-width="${isRugged ? 2.2 : 1.8}" stroke-linejoin="round" />
          ${isRugged ? `
            <polygon points="366,60 388,48 388,68 366,80" fill="${f2}" stroke="${acc}" stroke-width="1.2" />
            <polygon points="554,60 532,48 532,68 554,80" fill="${f2}" stroke="${acc}" stroke-width="1.2" />
            <line x1="518" y1="48" x2="518" y2="30" stroke="${tl}" stroke-width="1.8" />
          ` : ""}
          <!-- Holo-display -->
          <rect x="382" y="64" width="128" height="94" rx="4" fill="${f2}" stroke="${tl}" stroke-width="1.3" />
          <!-- Signal- och krypteringsindikator -->
          <rect x="394" y="76" width="6" height="10" fill="${tl}" />
          <rect x="404" y="72" width="6" height="14" fill="${tl}" />
          <rect x="414" y="68" width="6" height="18" fill="${acc}" />
          <line x1="394" y1="100" x2="494" y2="100" stroke="${pnl}" stroke-width="1" />
          <line x1="394" y1="116" x2="478" y2="116" stroke="${pnl}" stroke-width="1" />
          <line x1="394" y1="132" x2="460" y2="132" stroke="${tl}" stroke-width="1" stroke-dasharray="6 3" />
          <!-- Biometrisk tumplatta & AR-lins -->
          <circle cx="530" cy="111" r="10" fill="${f2}" stroke="${acc}" stroke-width="1.4" />
          <circle cx="530" cy="111" r="4" fill="none" stroke="${tl}" stroke-width="1.1" />
          <circle cx="530" cy="76" r="4.5" fill="${f2}" stroke="${tl}" stroke-width="1.2" />
        `;
      }
    } else if (cls === "vision_contacts") {
      label = "MICRO CONTACTS";
      bounds = { left: 374, right: 546, top: 68, bottom: 152 };
      modAnchors = { lens: [460, 110], sensor: [460, 110], audio: [460, 110], internal: [460, 110] };
      svg = `
        <!-- Dubbla kontaktlinser med mikrokrets-ring (tydligt små/tunna) -->
        <circle cx="416" cy="110" r="34" fill="${f1}" stroke="${out}" stroke-width="1.6" />
        <circle cx="416" cy="110" r="24" fill="${f2}" stroke="${tl}" stroke-width="1.2" stroke-dasharray="5 3" />
        <circle cx="416" cy="110" r="10" fill="${f1}" stroke="${acc}" stroke-width="1.2" />
        <circle cx="504" cy="110" r="34" fill="${f1}" stroke="${out}" stroke-width="1.6" />
        <circle cx="504" cy="110" r="24" fill="${f2}" stroke="${tl}" stroke-width="1.2" stroke-dasharray="5 3" />
        <circle cx="504" cy="110" r="10" fill="${f1}" stroke="${acc}" stroke-width="1.2" />
        <!-- Mikrolink mellan linser -->
        <line x1="450" y1="110" x2="470" y2="110" stroke="${tl}" stroke-width="1" stroke-dasharray="3 2" />
      `;
    } else if (cls === "vision_glasses") {
      label = "AR GLASSES / SHADES";
      bounds = { left: 318, right: 602, top: 76, bottom: 146 };
      modAnchors = { lens: [392, 112], sensor: [528, 112], audio: [324, 96], internal: [460, 102] };
      svg = `
        <!-- Tunna skalmar -->
        <line x1="322" y1="92" x2="344" y2="92" stroke="${out}" stroke-width="2" />
        <line x1="576" y1="92" x2="598" y2="92" stroke="${out}" stroke-width="2" />
        <!-- Vänster & höger slimmad AR-lins -->
        <polygon points="344,86 438,86 444,104 426,136 354,136 340,112" fill="${f1}" stroke="${out}" stroke-width="1.8" stroke-linejoin="round" />
        <polygon points="482,86 576,86 580,112 566,136 494,136 476,104" fill="${f1}" stroke="${out}" stroke-width="1.8" stroke-linejoin="round" />
        <!-- Näsbrygga -->
        <path d="M 438 96 Q 460 88 482 96" fill="none" stroke="${acc}" stroke-width="1.8" />
        <!-- HUD-projektion på linserna -->
        <polyline points="358,108 380,108 388,100 416,100" fill="none" stroke="${tl}" stroke-width="1.2" />
        <polyline points="504,100 532,100 540,108 562,108" fill="none" stroke="${tl}" stroke-width="1.2" />
        <circle cx="424" cy="96" r="3" fill="${acc}" />
      `;
    } else if (cls === "vision_monocle") {
      label = "TACTICAL MONOCLE";
      bounds = { left: 386, right: 534, top: 60, bottom: 162 };
      modAnchors = { lens: [460, 110], sensor: [512, 92], audio: [406, 110], internal: [460, 110] };
      svg = `
        <path d="M 412 110 L 388 106 L 388 118 L 412 116" fill="${f2}" stroke="${acc}" stroke-width="1.4" />
        <circle cx="460" cy="110" r="46" fill="${f1}" stroke="${out}" stroke-width="1.9" />
        <circle cx="460" cy="110" r="32" fill="${f2}" stroke="${tl}" stroke-width="1.4" />
        <circle cx="460" cy="110" r="14" fill="${f1}" stroke="${acc}" stroke-width="1.4" />
        <line x1="428" y1="110" x2="492" y2="110" stroke="${pnl}" stroke-width="1" />
        <line x1="460" y1="78" x2="460" y2="142" stroke="${pnl}" stroke-width="1" />
        <rect x="502" y="84" width="22" height="16" rx="2" fill="${f2}" stroke="${acc}" stroke-width="1.3" />
      `;
    } else if (cls === "vision_binoculars") {
      label = "OPTICAL BINOCULARS";
      bounds = { left: 314, right: 606, top: 58, bottom: 164 };
      modAnchors = { lens: [460, 110], sensor: [460, 74], audio: [350, 110], internal: [460, 110] };
      svg = `
        <!-- Dubbla tunga kikartuber -->
        <polygon points="324,78 436,64 436,156 324,142" fill="${f1}" stroke="${out}" stroke-width="1.9" stroke-linejoin="round" />
        <polygon points="596,78 484,64 484,156 596,142" fill="${f1}" stroke="${out}" stroke-width="1.9" stroke-linejoin="round" />
        <!-- Central fokusbrygga + laseravståndsmätare -->
        <rect x="436" y="84" width="48" height="52" rx="3" fill="${f2}" stroke="${acc}" stroke-width="1.5" />
        <circle cx="460" cy="110" r="12" fill="${f1}" stroke="${tl}" stroke-width="1.4" />
        <!-- Frontlinser -->
        <ellipse cx="324" cy="110" rx="10" ry="30" fill="${f2}" stroke="${tl}" stroke-width="1.5" />
        <ellipse cx="596" cy="110" rx="10" ry="30" fill="${f2}" stroke="${tl}" stroke-width="1.5" />
        <line x1="364" y1="74" x2="364" y2="146" stroke="${pnl}" stroke-width="1.1" />
        <line x1="556" y1="74" x2="556" y2="146" stroke="${pnl}" stroke-width="1.1" />
      `;
    } else if (cls === "vision_camera") {
      label = "MICRO / SURVEILLANCE CAMERA";
      bounds = { left: 344, right: 576, top: 68, bottom: 156 };
      modAnchors = { lens: [540, 112], sensor: [446, 80], audio: [380, 112], internal: [446, 112] };
      svg = `
        <rect x="352" y="76" width="144" height="72" rx="6" fill="${f1}" stroke="${out}" stroke-width="1.9" />
        <polygon points="496,86 558,76 558,148 496,138" fill="${f2}" stroke="${out}" stroke-width="1.8" stroke-linejoin="round" />
        <ellipse cx="558" cy="112" rx="8" ry="34" fill="${f1}" stroke="${tl}" stroke-width="1.5" />
        <circle cx="424" cy="112" r="22" fill="${f2}" stroke="${acc}" stroke-width="1.4" />
        <circle cx="424" cy="112" r="8" fill="${f1}" stroke="${tl}" stroke-width="1.2" />
        <rect x="380" y="64" width="44" height="12" rx="2" fill="${f2}" stroke="${acc}" stroke-width="1.2" />
      `;
    } else if (cls === "vision_goggles") {
      label = "TACTICAL GOGGLES";
      bounds = { left: 308, right: 612, top: 68, bottom: 154 };
      modAnchors = { lens: [386, 112], sensor: [534, 112], audio: [460, 82], internal: [460, 112] };
      svg = `
        <!-- Ballistisk goggle-ram -->
        <polygon points="312,86 338,70 436,70 454,90 466,90 484,70 582,70 608,86 602,142 576,152 486,152 468,128 452,128 434,152 344,152 318,142" fill="${f1}" stroke="${out}" stroke-width="1.9" stroke-linejoin="round" />
        <!-- Dubbla skyddslinser + sensorhölje -->
        <circle cx="386" cy="112" r="25" fill="${f2}" stroke="${tl}" stroke-width="1.5" />
        <circle cx="534" cy="112" r="25" fill="${f2}" stroke="${tl}" stroke-width="1.5" />
        <circle cx="386" cy="112" r="10" fill="none" stroke="${acc}" stroke-width="1.3" />
        <circle cx="534" cy="112" r="10" fill="none" stroke="${acc}" stroke-width="1.3" />
        <rect x="444" y="68" width="32" height="14" rx="2" fill="${f2}" stroke="${acc}" stroke-width="1.2" />
      `;
    } else if (cls === "audio_earbuds") {
      label = "MICRO EARBUDS";
      bounds = { left: 374, right: 546, top: 76, bottom: 148 };
      modAnchors = { audio: [460, 110], sensor: [460, 110], lens: [460, 110], internal: [460, 110] };
      svg = `
        <!-- Två kompakta in-ear-proppar -->
        <circle cx="412" cy="106" r="22" fill="${f1}" stroke="${out}" stroke-width="1.8" />
        <polygon points="426,118 444,132 434,144 416,128" fill="${f2}" stroke="${acc}" stroke-width="1.4" />
        <circle cx="412" cy="106" r="8" fill="${f2}" stroke="${tl}" stroke-width="1.3" />
        <circle cx="508" cy="106" r="22" fill="${f1}" stroke="${out}" stroke-width="1.8" />
        <polygon points="494,118 476,132 486,144 504,128" fill="${f2}" stroke="${acc}" stroke-width="1.4" />
        <circle cx="508" cy="106" r="8" fill="${f2}" stroke="${tl}" stroke-width="1.3" />
        <path d="M 380 96 Q 372 106 380 116 M 540 96 Q 548 106 540 116" fill="none" stroke="${tl}" stroke-width="1.2" />
      `;
    } else if (cls === "audio_mic") {
      label = "DIRECTIONAL / LASER MIC";
      bounds = { left: 318, right: 602, top: 72, bottom: 152 };
      modAnchors = { audio: [524, 110], sensor: [430, 110], lens: [576, 110], internal: [440, 110] };
      svg = `
        <rect x="336" y="96" width="168" height="28" rx="4" fill="${f1}" stroke="${out}" stroke-width="1.8" />
        <polygon points="504,92 586,80 586,140 504,128" fill="${f2}" stroke="${tl}" stroke-width="1.6" stroke-linejoin="round" />
        <line x1="364" y1="96" x2="364" y2="124" stroke="${pnl}" stroke-width="1" />
        <line x1="392" y1="96" x2="392" y2="124" stroke="${pnl}" stroke-width="1" />
        <line x1="420" y1="96" x2="420" y2="124" stroke="${pnl}" stroke-width="1" />
        <line x1="448" y1="96" x2="448" y2="124" stroke="${pnl}" stroke-width="1" />
        <path d="M 594 94 Q 608 110 594 126" fill="none" stroke="${acc}" stroke-width="1.5" />
      `;
    } else if (cls === "audio_headphones") {
      label = "TACTICAL HEADSET";
      bounds = { left: 332, right: 588, top: 46, bottom: 174 };
      modAnchors = { audio: [358, 128], sensor: [562, 128], lens: [460, 62], internal: [460, 110] };
      svg = `
        <path d="M 358 116 C 358 46 562 46 562 116" fill="none" stroke="${out}" stroke-width="3" />
        <path d="M 374 106 C 374 62 546 62 546 106" fill="none" stroke="${pnl}" stroke-width="1.3" />
        <polygon points="334,100 374,94 380,154 340,160" fill="${f1}" stroke="${out}" stroke-width="1.9" stroke-linejoin="round" />
        <polygon points="546,94 586,100 580,160 540,154" fill="${f1}" stroke="${out}" stroke-width="1.9" stroke-linejoin="round" />
        <rect x="344" y="108" width="22" height="38" rx="3" fill="${f2}" stroke="${tl}" stroke-width="1.2" />
        <rect x="554" y="108" width="22" height="38" rx="3" fill="${f2}" stroke="${tl}" stroke-width="1.2" />
        <!-- Boom-mikrofon -->
        <polyline points="376,144 434,166 478,166" fill="none" stroke="${acc}" stroke-width="1.7" />
        <circle cx="482" cy="166" r="5.5" fill="${f2}" stroke="${tl}" stroke-width="1.3" />
      `;
    } else if (cls === "biotech_medkit") {
      label = "BIOTECH / MEDKIT";
      bounds = { left: 322, right: 598, top: 52, bottom: 168 };
      modAnchors = { sensor: [460, 112], lens: [390, 112], audio: [530, 112], internal: [460, 112] };
      svg = `
        <!-- Bärhandtag -->
        <path d="M 418 64 L 418 52 L 502 52 L 502 64" fill="none" stroke="${acc}" stroke-width="2" />
        <!-- Medicinväska -->
        <rect x="330" y="64" width="260" height="100" rx="8" fill="${f1}" stroke="${out}" stroke-width="1.9" />
        <!-- Medicinskt kors -->
        <polygon points="392,88 412,88 412,104 428,104 428,124 412,124 412,140 392,140 392,124 376,124 376,104 392,104" fill="${f2}" stroke="${acc}" stroke-width="1.5" />
        <!-- EKG-display -->
        <rect x="454" y="84" width="116" height="60" rx="3" fill="${f2}" stroke="${tl}" stroke-width="1.3" />
        <polyline points="464,116 484,116 494,96 506,134 516,108 526,116 560,116" fill="none" stroke="${tl}" stroke-width="1.6" />
      `;
    } else if (cls === "security_maglock") {
      label = "SECURITY / B&E KIT";
      bounds = { left: 334, right: 586, top: 56, bottom: 168 };
      modAnchors = { sensor: [460, 110], lens: [516, 110], audio: [404, 110], internal: [460, 110] };
      svg = `
        <polygon points="354,62 566,62 580,78 580,148 566,162 354,162 340,148 340,78" fill="${f1}" stroke="${out}" stroke-width="1.9" stroke-linejoin="round" />
        <!-- Kryptoknappsats -->
        <rect x="362" y="80" width="96" height="64" rx="3" fill="${f2}" stroke="${tl}" stroke-width="1.3" />
        <line x1="394" y1="80" x2="394" y2="144" stroke="${pnl}" stroke-width="0.9" />
        <line x1="426" y1="80" x2="426" y2="144" stroke="${pnl}" stroke-width="0.9" />
        <line x1="362" y1="101" x2="458" y2="101" stroke="${pnl}" stroke-width="0.9" />
        <line x1="362" y1="122" x2="458" y2="122" stroke="${pnl}" stroke-width="0.9" />
        <!-- Dekrypteringsprob + bypass-port -->
        <rect x="478" y="80" width="80" height="32" rx="2" fill="${f2}" stroke="${acc}" stroke-width="1.3" />
        <line x1="488" y1="96" x2="548" y2="96" stroke="${acc}" stroke-width="1.4" stroke-dasharray="8 4" />
        <circle cx="518" cy="134" r="12" fill="${f2}" stroke="${tl}" stroke-width="1.4" />
        <circle cx="518" cy="134" r="4" fill="${acc}" />
      `;
    } else if (cls === "rfid_jammer") {
      label = "EW / JAMMER / SCANNER";
      bounds = { left: 328, right: 592, top: 44, bottom: 170 };
      modAnchors = { sensor: [460, 110], lens: [460, 62], audio: [544, 110], internal: [460, 110] };
      svg = `
        <!-- Tre sändarantenner + vågor -->
        <line x1="416" y1="74" x2="416" y2="46" stroke="${acc}" stroke-width="1.8" />
        <line x1="460" y1="74" x2="460" y2="38" stroke="${tl}" stroke-width="2" />
        <line x1="504" y1="74" x2="504" y2="46" stroke="${acc}" stroke-width="1.8" />
        <path d="M 432 48 Q 460 32 488 48" fill="none" stroke="${tl}" stroke-width="1.2" stroke-dasharray="4 3" />
        <!-- Sändarhölje -->
        <polygon points="348,74 572,74 586,90 586,150 572,164 348,164 334,150 334,90" fill="${f1}" stroke="${out}" stroke-width="1.9" stroke-linejoin="round" />
        <!-- Spektrumanalysator -->
        <rect x="356" y="88" width="144" height="60" rx="3" fill="${f2}" stroke="${tl}" stroke-width="1.3" />
        <polyline points="366,134 384,104 400,128 418,96 436,124 454,102 472,130 490,112" fill="none" stroke="${acc}" stroke-width="1.5" />
        <circle cx="542" cy="118" r="22" fill="${f2}" stroke="${acc}" stroke-width="1.5" />
        <circle cx="542" cy="118" r="8" fill="${f1}" stroke="${tl}" stroke-width="1.3" />
      `;
    } else if (cls === "sensor_array") {
      label = "SENSOR ARRAY";
      bounds = { left: 326, right: 594, top: 64, bottom: 160 };
      modAnchors = { sensor: [460, 112], lens: [460, 112], audio: [380, 112], internal: [460, 112] };
      svg = `
        <polygon points="358,68 562,68 594,112 562,156 358,156 326,112" fill="${f1}" stroke="${out}" stroke-width="1.9" stroke-linejoin="round" />
        <circle cx="460" cy="112" r="32" fill="${f2}" stroke="${tl}" stroke-width="1.5" />
        <circle cx="460" cy="112" r="18" fill="none" stroke="${pnl}" stroke-width="1" stroke-dasharray="4 3" />
        <circle cx="460" cy="112" r="9" fill="${f1}" stroke="${acc}" stroke-width="1.5" />
        <line x1="416" y1="112" x2="504" y2="112" stroke="${pnl}" stroke-width="1" />
        <line x1="460" y1="74" x2="460" y2="150" stroke="${pnl}" stroke-width="1" />
        <rect x="358" y="96" width="28" height="32" rx="2" fill="${f2}" stroke="${acc}" stroke-width="1.2" />
        <rect x="534" y="96" width="28" height="32" rx="2" fill="${f2}" stroke="${acc}" stroke-width="1.2" />
      `;
    } else if (cls === "tactical_pack") {
      label = "TACTICAL KIT / PACK";
      bounds = { left: 332, right: 588, top: 54, bottom: 170 };
      modAnchors = { sensor: [460, 112], lens: [400, 112], audio: [520, 112], internal: [460, 112] };
      svg = `
        <polygon points="356,62 564,62 582,82 582,154 564,166 356,166 338,154 338,82" fill="${f1}" stroke="${out}" stroke-width="1.9" stroke-linejoin="round" />
        <line x1="338" y1="92" x2="582" y2="92" stroke="${acc}" stroke-width="1.5" />
        <!-- MOLLE-remmar och sidofickor -->
        <rect x="364" y="104" width="54" height="46" rx="3" fill="${f2}" stroke="${tl}" stroke-width="1.3" />
        <rect x="433" y="104" width="54" height="46" rx="3" fill="${f2}" stroke="${acc}" stroke-width="1.3" />
        <rect x="502" y="104" width="54" height="46" rx="3" fill="${f2}" stroke="${tl}" stroke-width="1.3" />
        <line x1="372" y1="76" x2="548" y2="76" stroke="${pnl}" stroke-width="1.2" stroke-dasharray="14 6" />
      `;
    } else {
      label = "TACTICAL GEAR MODULE";
      bounds = { left: 318, right: 602, top: 60, bottom: 164 };
      modAnchors = { sensor: [460, 112], lens: [536, 112], audio: [404, 112], internal: [460, 112] };
      svg = `
        <polygon points="336,64 584,64 602,82 602,142 584,160 336,160 318,142 318,82" fill="${f1}" stroke="${out}" stroke-width="1.9" stroke-linejoin="round" />
        <rect x="344" y="78" width="142" height="68" rx="3" fill="${f2}" stroke="${tl}" stroke-width="1.3" />
        <circle cx="538" cy="112" r="24" fill="${f2}" stroke="${acc}" stroke-width="1.5" />
        <circle cx="538" cy="112" r="9" fill="${f1}" stroke="${tl}" stroke-width="1.3" />
        <line x1="358" y1="98" x2="472" y2="98" stroke="${pnl}" stroke-width="1.1" />
        <line x1="358" y1="114" x2="452" y2="114" stroke="${pnl}" stroke-width="1.1" />
        <line x1="358" y1="130" x2="432" y2="130" stroke="${acc}" stroke-width="1.1" stroke-dasharray="${v === 0 ? "8 4" : "5 3"}" />
      `;
    }

    return { svg, bounds, modAnchors, label };
  }

  return {
    resolveElectronicsClass,
    renderModularElectronics
  };
})();
