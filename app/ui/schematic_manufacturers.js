// @ts-check
/**
 * SIXTH WORLD NEXUS UI - v3.0 (3.1): TILLVERKAR-DESIGNSPRÅK (8 PARAMETRISKA CAD-SKINS)
 * Auto-detekterar tillverkare från föremålsnamn och lägger på parametriska panellinjer,
 * kylslitsar, faser, cyberpunk-estetiktagg och klickbar CAD-hörnstämpel mot Faction Dossiers.
 * 100 % originell procedurgenererad vektorgeometri, 100 % offline, noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5SchematicManufacturers = (function () {
  /**
   * @typedef {{
   *   key: string,
   *   name: string,
   *   code: string,
   *   aesthetic: string,
   *   dossierQuery: string,
   *   glyph: string,
   *   patterns: RegExp[]
   * }} ManufacturerProfile
   */

  /** @type {Record<string, ManufacturerProfile>} */
  const MANUFACTURERS = {
    ares: {
      key: "ares",
      name: "Ares Macrotechnology",
      code: "ARES",
      aesthetic: "NEO-MIL",
      dossierQuery: "Ares",
      glyph: `<polygon points="0,12 6,0 12,12 9,12 6,5 3,12" fill="currentColor"/>`,
      patterns: [/\bares\b/i, /\bpredator\b/i, /\balpha\b/i, /\broadmaster\b/i, /\bcrusader\b/i, /\bviper\b/i, /\bhvar\b/i, /\bdesert strike\b/i, /\blight fire\b/i, /\bduelist\b/i]
    },
    hk_sk: {
      key: "hk_sk",
      name: "HK / Saeder-Krupp",
      code: "SK-HK",
      aesthetic: "CLINICAL",
      dossierQuery: "Saeder-Krupp",
      glyph: `<polygon points="0,3 3,0 12,0 12,9 9,12 0,12" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="3" y1="6" x2="9" y2="6" stroke="currentColor" stroke-width="1.4"/>`,
      patterns: [/\bhk[-\s]?\d/i, /\bheckler/i, /\bsaeder/i, /\bkrupp\b/i, /\bonotari\b/i, /\bwalther\b/i, /\bruhr/i, /\brheinmetall\b/i, /\bmesser/i, /\bg12a\b/i]
    },
    classic: {
      key: "classic",
      name: "Colt / Remington / Ruger / Ford",
      code: "CLSC",
      aesthetic: "INDUSTRIAL",
      dossierQuery: "Colt",
      glyph: `<rect x="1" y="2" width="10" height="8" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="6" cy="6" r="2" fill="currentColor"/>`,
      patterns: [/\bcolt\b/i, /\bremington\b/i, /\bruger\b/i, /\bford\b/i, /\bgmc\b/i, /\bdodge\b/i, /\bcessna\b/i, /\bak-?9[78]\b/i, /\bbrowning\b/i, /\bmossberg\b/i, /\bwinchester\b/i, /\bharley\b/i, /\bdefiance\b/i]
    },
    monoblock: {
      key: "monoblock",
      name: "Yamaha / Shiawase / Mitsuhama",
      code: "MBLK",
      aesthetic: "MONOBLOCK",
      dossierQuery: "Shiawase",
      glyph: `<polygon points="2,0 10,0 12,6 10,12 2,12 0,6" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="4" y="4" width="4" height="4" fill="currentColor"/>`,
      patterns: [/\byamaha\b/i, /\bshiawase\b/i, /\bmitsuhama\b/i, /\bmct\b/i, /\bsuzuki\b/i, /\bnissan\b/i, /\bkawasaki\b/i, /\bhonda\b/i, /\btoyota\b/i, /\bkanmushi\b/i, /\broto-?drone\b/i, /\bsteyr\b/i, /\bfn\s+har\b/i, /\bingram\b/i]
    },
    krime: {
      key: "krime",
      name: "Krime",
      code: "KRIME",
      aesthetic: "BRUTALIST",
      dossierQuery: "Krime",
      glyph: `<polygon points="0,0 12,0 10,6 12,12 0,12 2,6" fill="none" stroke="currentColor" stroke-width="1.8"/><line x1="2" y1="2" x2="10" y2="10" stroke="currentColor" stroke-width="1.4"/>`,
      patterns: [/\bkrime\b/i, /\bbarrens\b/i, /\bscrap\b/i, /\bork\b/i, /\btroll\b/i]
    },
    sleek: {
      key: "sleek",
      name: "Fichetti / Cavalier / Beretta",
      code: "SLEEK",
      aesthetic: "TACTICAL",
      dossierQuery: "Fichetti",
      glyph: `<polygon points="0,10 6,1 12,10" fill="none" stroke="currentColor" stroke-width="1.5"/><line x1="3" y1="8" x2="9" y2="8" stroke="currentColor" stroke-width="1.4"/>`,
      patterns: [/\bfichetti\b/i, /\bcavalier\b/i, /\bberetta\b/i, /\bstreetline\b/i, /\btiffani\b/i, /\bsavlette\b/i, /\bactioneer\b/i, /\bberwick\b/i, /\bmortimer\b/i, /\barmant[eé]\b/i, /\beurocar\b/i]
    },
    cyber_tech: {
      key: "cyber_tech",
      name: "Renraku / NeoNET / Sony",
      code: "CYB-T",
      aesthetic: "CYBER-TECH",
      dossierQuery: "Renraku",
      glyph: `<rect x="1" y="1" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.4"/><line x1="1" y1="6" x2="11" y2="6" stroke="currentColor" stroke-width="1.2"/><line x1="6" y1="1" x2="6" y2="11" stroke="currentColor" stroke-width="1.2"/>`,
      patterns: [/\brenraku\b/i, /\bneonet\b/i, /\bsony\b/i, /\berika\b/i, /\bfairlight\b/i, /\btransys\b/i, /\bhermes\b/i, /\bnovatech\b/i, /\bmicrodeck\b/i, /\bvulcan\b/i, /\bsteel lynx\b/i, /\bdoberman\b/i, /\bfly-?spy\b/i]
    },
    organic_tech: {
      key: "organic_tech",
      name: "Aztechnology / Evo / Horizon",
      code: "BIO-T",
      aesthetic: "BIO-TECH",
      dossierQuery: "Evo",
      glyph: `<circle cx="6" cy="6" r="5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M 3 6 Q 6 2 9 6 Q 6 10 3 6 Z" fill="currentColor"/>`,
      patterns: [/\baztech/i, /\bevo\b/i, /\bhorizon\b/i, /\bcrashcart\b/i, /\bchameleon\b/i, /\bzo[eé]\b/i, /\bmaersk\b/i, /\bwuxing\b/i, /\bspinrad\b/i, /\bnoizquito\b/i]
    }
  };

  /** @type {ManufacturerProfile} */
  const GENERIC_PROFILE = {
    key: "generic",
    name: "Sixth World Standard",
    code: "SWN",
    aesthetic: "SPEC-CAD",
    dossierQuery: "",
    glyph: `<polygon points="6,0 12,6 6,12 0,6" fill="none" stroke="currentColor" stroke-width="1.5"/>`,
    patterns: []
  };

  /**
   * Extraherar rent varumärkesnamn för badge & dossier-knapp (utan redundant "CLSC // AR-97 // ...").
   * @param {string} itemName
   * @param {ManufacturerProfile} base
   */
  function resolveBrandDisplay(itemName, base) {
    const nm = String(itemName || "");
    const brandMap = [
      [/\bares\b|\bpredator\b|\balpha\b|\broadmaster\b|\bcrusader\b/i, "Ares", "Ares"],
      [/\bsaeder\b|\bkrupp\b/i, "Saeder-Krupp", "Saeder-Krupp"],
      [/\bonotari\b/i, "Onotari Arms (S-K)", "Saeder-Krupp"],
      [/\bhk[-\s]?\d|\bheckler/i, "Heckler & Koch", "Saeder-Krupp"],
      [/\bwalther\b/i, "Walther", ""],
      [/\bcolt\b/i, "Colt", ""],
      [/\bremington\b/i, "Remington", ""],
      [/\bruger\b/i, "Ruger", ""],
      [/\bford\b/i, "Ford", ""],
      [/\bgmc\b|\bbulldog\b/i, "GMC", ""],
      [/\bak-?9[78]\b/i, "Kalashnikov", ""],
      [/\byamaha\b/i, "Yamaha", ""],
      [/\bshiawase\b/i, "Shiawase", "Shiawase"],
      [/\bmitsuhama\b|\bmct\b/i, "Mitsuhama", "Mitsuhama"],
      [/\bingram\b/i, "Ingram", ""],
      [/\bkrime\b/i, "Krime", ""],
      [/\bfichetti\b/i, "Fichetti", ""],
      [/\bcavalier\b/i, "Cavalier", ""],
      [/\bberetta\b/i, "Beretta", ""],
      [/\brenraku\b/i, "Renraku", "Renraku"],
      [/\bneonet\b/i, "NeoNET", "NeoNET"],
      [/\bsony\b/i, "Sony", ""],
      [/\baztech/i, "Aztechnology", "Aztechnology"],
      [/\bevo\b/i, "Evo", "Evo"],
      [/\bhorizon\b/i, "Horizon", "Horizon"]
    ];
    for (const [rx, label, dq] of brandMap) {
      if (rx.test(nm)) return { displayBrand: label, dossierQuery: dq };
    }
    return { displayBrand: base.key === "generic" ? "Standard CAD" : base.name.split("/")[0].trim(), dossierQuery: base.dossierQuery };
  }

  /**
   * Auto-detekterar tillverkare utifrån föremålsnamn (eller valfri explicit override).
   * @param {string} [itemName]
   * @param {string} [overrideKey]
   * @returns {ManufacturerProfile & { displayBrand: string }}
   */
  function detectManufacturer(itemName, overrideKey) {
    let base = GENERIC_PROFILE;
    if (overrideKey && MANUFACTURERS[overrideKey]) {
      base = MANUFACTURERS[overrideKey];
    } else {
      const name = String(itemName || "");
      if (name) {
        for (const mfr of Object.values(MANUFACTURERS)) {
          if (mfr.patterns.some((rx) => rx.test(name))) {
            base = mfr;
            break;
          }
        }
      }
    }
    const brand = resolveBrandDisplay(itemName || "", base);
    return { ...base, displayBrand: brand.displayBrand, dossierQuery: brand.dossierQuery };
  }

  /**
   * Genererar tydlig tillverkargeometri (mantel-/pip-/front-shroud, kylslitsar, faser & skenor)
   * så samma baschassi får distinkt visuellt uttryck per tillverkare.
   * @param {string} mfrKey
   * @param {string} domain
   * @param {{ panelStroke?: string, accentStroke?: string, outerStroke?: string, fill2?: string, tealStroke?: string, chassisKey?: string }} [palette]
   */
  function renderManufacturerOverlay(mfrKey, domain, _palette) {
    // Tillverkaridentitet visas rent via CAD-hörnstämpeln + Faction Dossier utan att stämpla kolliderande lådor över siluetter
    return `<g data-swn-mfr-overlay="${mfrKey || "generic"}" data-swn-mfr-domain="${domain || "weapon"}"></g>`;
  }

  /**
   * Renderar ren, minimalistisk CAD-hörnstämpel med tillverkarsymbol & märkesnamn (ingen redundant datatext).
   * @param {ManufacturerProfile & { displayBrand?: string }} mfr
   * @param {string} _modelTag
   * @param {{ printMode?: boolean }} [opts]
   */
  function renderCornerBadge(mfr, _modelTag, opts) {
    const isPrint = Boolean(opts?.printMode);
    const stroke = isPrint ? "#0f172a" : "#7ad4e6";
    const fill = isPrint ? "#f1f5f9" : "rgba(11,92,110,0.22)";
    const textCol = isPrint ? "#0f172a" : "#e2e2e9";
    const brandText = String(mfr.displayBrand || mfr.name || "Standard CAD").toUpperCase().slice(0, 22);
    const width = Math.max(118, Math.min(220, 38 + brandText.length * 6.8));
    return `
      <g data-swn-mfr-badge="${mfr.key}" transform="translate(14, 10)">
        <rect x="0" y="0" width="${Math.round(width)}" height="24" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="1" />
        <g transform="translate(7, 6)" style="color: ${stroke};">${mfr.glyph}</g>
        <text x="26" y="15.5" fill="${textCol}" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700">${brandText}</text>
      </g>`;
  }

  /**
   * Öppnar World Overview -> Faction & NPC Dossiers och filtrerar på tillverkaren.
   * @param {string} mfrKey
   */
  function openManufacturerDossier(mfrKey) {
    const mfr = MANUFACTURERS[mfrKey];
    if (!mfr || !mfr.dossierQuery) return false;
    const w = /** @type {any} */ (window);
    if (w.SR5Workbench?.close) {
      try { w.SR5Workbench.close(); } catch (_) {}
    }
    if (w.SR5GMOverwatch?.setViewTab) {
      w.SR5GMOverwatch.setViewTab("world_overview", "dossiers");
    }
    if (w.SR5GMDossiers?.setSearch) {
      w.SR5GMDossiers.setSearch(mfr.dossierQuery);
    }
    return true;
  }

  return {
    MANUFACTURERS,
    GENERIC_PROFILE,
    detectManufacturer,
    renderManufacturerOverlay,
    renderCornerBadge,
    openManufacturerDossier
  };
})();
