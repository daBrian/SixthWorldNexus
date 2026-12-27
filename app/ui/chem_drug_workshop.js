// @ts-check
/**
 * SIXTH WORLD NEXUS UI - CHEM, DRUGS & TOXINS WORKBENCH (Chrome Flesh & SR5 Core)
 * Landskaps-SVG + 3-zons dropdown-layout (samma princip som Mod Workbench):
 * - Custom Drug Synthesis: 1 Foundation, kompatibla Building Blocks med - L# + reglage,
 *   Enhancers med - x# + reglage, Pharmaceutical/Designer Grade, kompatibilitetskontroll,
 *   live Cost/Avail/Addiction/Crash samt direkt export till Downtime Extended Tests.
 * - Toxins & Delivery Prep: 40 DB-toxiner & 6 kemikalier, DMSO Contact Carrier,
 *   Concentration (+1 Power/dos), Delivery Form samt direkt export till Downtime.
 * 100% offline (file:///), noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5ChemWorkshop = (function() {
  let subMode = "drugs"; // drugs | toxins
  let lastActionNotice = "";

  let drugDraft = {
    name: "",
    foundation: "",
    /** @type {Array<{ name: string, level: number }>} */
    blocks: [],
    /** @type {Record<string, number>} */
    enhancers: {},
    grade: "Pharmaceutical", // Pharmaceutical | Designer
    doses: 3
  };

  let toxinDraft = {
    label: "",
    toxinName: "",
    dmso: false,
    concentration: 1,
    delivery: "Capsule Rounds",
    doses: 2
  };

  const DELIVERY_METHODS = [
    "Capsule Rounds",
    "Injection Dart",
    "Gas Grenade / Aerosol",
    "Slap Patch",
    "Blade / Contact Coating",
    "Ingested / Spiked"
  ];

  /** @param {any} s */
  function esc(s) {
    const fn = /** @type {any} */ (window).escHtml;
    return fn ? fn(s) : String(s ?? "");
  }

  /** @param {any} s */
  function escAttr(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;");
  }

  function getComponents() {
    const reg = /** @type {any} */ (window).SR5Registry;
    const all = reg?.getCollection?.("drugcomponents", "drugcomponents") || [];
    return {
      foundations: all.filter((/** @type {any} */ c) => c && c.category === "Foundation"),
      blocks: all.filter((/** @type {any} */ c) => c && c.category === "Block"),
      enhancers: all.filter((/** @type {any} */ c) => c && c.category === "Enhancer")
    };
  }

  function getDbToxins() {
    const reg = /** @type {any} */ (window).SR5Registry;
    const all = reg?.getCollection?.("gear", "gears") || [];
    return all.filter((/** @type {any} */ g) =>
      g && (g.category === "Toxins" || g.category === "Chemicals") && !Object.prototype.hasOwnProperty.call(g, "hide")
    );
  }

  /**
   * Extraherar effekter för en komponent vid given nivå (0-baserad index i DB).
   * @param {any} comp
   * @param {number} level1Based
   */
  function getEffectForLevel(comp, level1Based) {
    const reg = /** @type {any} */ (window).SR5Registry;
    const ensure = reg?.ensureArray || ((/** @type {any} */ x) => (Array.isArray(x) ? x : (x ? [x] : [])));
    const list = ensure(comp?.effects?.effect || comp?.effects);
    if (!list.length) return { attrs: {}, initDice: 0, crashStun: 0, limits: {}, qualities: [], maxLevel: 1 };
    const idx = Math.max(0, Math.min(list.length - 1, Number(level1Based ?? 1) - 1));
    const e = list[idx] || {};
    /** @type {Record<string, number>} */
    const attrs = {};
    for (const a of ensure(e.attribute)) {
      if (a && a.name) attrs[String(a.name).toUpperCase()] = (attrs[String(a.name).toUpperCase()] ?? 0) + Number(a.value ?? 0);
    }
    /** @type {Record<string, number>} */
    const limits = {};
    for (const lim of ensure(e.limit)) {
      if (lim && lim.name) limits[String(lim.name)] = (limits[String(lim.name)] ?? 0) + Number(lim.value ?? 0);
    }
    const qualities = ensure(e.quality).map((/** @type {any} */ q) => (typeof q === "string" ? q : (q?._val || q?.name || ""))).filter(Boolean);
    return {
      attrs,
      initDice: Number(e.initiativedice ?? 0),
      crashStun: Number(e.crashdamage ?? 0),
      limits,
      qualities,
      maxLevel: list.length
    };
  }

  /**
   * Beräknar max tillåten nivå för en Block givet aktiv Foundation (Chrome Flesh p. 191).
   * @param {any} foundationDef
   * @param {any} blockDef
   */
  function getMaxBlockLevel(foundationDef, blockDef) {
    const eff1 = getEffectForLevel(blockDef, 1);
    const baseMax = eff1.maxLevel;
    if (!foundationDef) return baseMax;
    const fEff = getEffectForLevel(foundationDef, 1);
    for (const [attr, val] of Object.entries(eff1.attrs)) {
      if (val > 0 && Number(fEff.attrs[attr] ?? 0) < 0) {
        return Math.min(baseMax, 2);
      }
    }
    return baseMax;
  }

  /**
   * Kontrollerar om en kandidat-Block krockar med redan installerade Blocks (Chrome Flesh p. 191).
   * @param {any} candDef
   * @param {Array<{ name: string, level: number }>} installedBlocks
   * @param {any[]} allBlocks
   */
  function isBlockCompatible(candDef, installedBlocks, allBlocks) {
    if (!candDef) return false;
    if (installedBlocks.some(b => b.name === candDef.name)) return false;
    const cEff = getEffectForLevel(candDef, 1);
    for (const inst of installedBlocks) {
      const iDef = allBlocks.find(x => x.name === inst.name);
      if (!iDef) continue;
      const iEff = getEffectForLevel(iDef, inst.level);
      for (const [attr, cVal] of Object.entries(cEff.attrs)) {
        const iVal = Number(iEff.attrs[attr] ?? 0);
        if ((cVal > 0 && iVal < 0) || (cVal < 0 && iVal > 0)) return false;
      }
    }
    return true;
  }

  /**
   * @param {any} state
   * @param {any} sheet
   */
  function evaluateCustomDrug(state, sheet) {
    const { foundations, blocks, enhancers } = getComponents();
    const fDef = foundations.find((/** @type {any} */ f) => f.name === drugDraft.foundation) || foundations[0] || null;
    /** @type {Record<string, number>} */
    const netAttrs = {};
    let netInit = 0;
    let crashStun = 0;
    /** @type {string[]} */
    const qualities = [];

    let baseCost = 0;
    let avail = 4;
    let addRating = 6;
    let addThresh = 2;

    if (fDef) {
      const fe = getEffectForLevel(fDef, 1);
      for (const [k, v] of Object.entries(fe.attrs)) netAttrs[k] = (netAttrs[k] ?? 0) + v;
      netInit += fe.initDice;
      crashStun += fe.crashStun;
      qualities.push(...fe.qualities);
      baseCost += Number(fDef.cost ?? 75);
    }

    for (const b of drugDraft.blocks) {
      const bDef = blocks.find((/** @type {any} */ x) => x.name === b.name);
      if (!bDef) continue;
      const maxL = getMaxBlockLevel(fDef, bDef);
      const lv = Math.max(1, Math.min(maxL, Number(b.level ?? 1)));
      const be = getEffectForLevel(bDef, lv);
      for (const [k, v] of Object.entries(be.attrs)) netAttrs[k] = (netAttrs[k] ?? 0) + v;
      netInit += be.initDice;
      crashStun += be.crashStun;
      qualities.push(...be.qualities);
      const perLvCost = Number(bDef.cost ?? 20);
      baseCost += perLvCost * lv;
      const isAdv = perLvCost >= 30;
      avail += (isAdv ? 2 : 1) * lv;
      addRating += lv;
      addThresh += Math.ceil(lv / 2);
    }

    let speedCt = 3;
    let durationDice = 1;
    const vectors = ["Injection"];
    for (const [eName, cntRaw] of Object.entries(drugDraft.enhancers)) {
      const cnt = Math.max(0, Number(cntRaw ?? 0));
      if (cnt <= 0) continue;
      const eDef = enhancers.find((/** @type {any} */ x) => x.name === eName);
      if (!eDef) continue;
      baseCost += Number(eDef.cost ?? 50) * cnt;
      avail += cnt;
      addRating += cnt;
      addThresh += cnt;
      if (/ingestion/i.test(eName)) vectors.push("Ingestion");
      else if (/inhalation/i.test(eName)) vectors.push("Inhalation");
      else if (/speed/i.test(eName)) speedCt = Math.max(0, speedCt - cnt);
      else if (/duration/i.test(eName)) durationDice = Math.min(4, durationDice + cnt);
    }

    // Grade (Chrome Flesh p. 190: Pharmaceutical = min for custom drugs, x2 cost, -1 Addiction Threshold; Designer = x6 cost)
    const isDesigner = drugDraft.grade === "Designer";
    const gradeMult = isDesigner ? 6 : 2;
    const costPerDose = Math.round(baseCost * gradeMult);
    const rawIngredientsPerDose = Math.round(costPerDose * 0.5);
    addThresh = Math.max(1, addThresh - 1);

    const warnings = [];
    for (const [k, v] of Object.entries(netAttrs)) {
      if (v > 4) warnings.push(`${k} +${v} exceeds SR5 +4 cap`);
    }
    if (netInit > 4) warnings.push(`Init +${netInit}d6 exceeds +4d6 cap`);

    const chemPool = getChemPool(state, sheet);

    return {
      fDef,
      netAttrs,
      netInit,
      crashStun,
      qualities,
      vectors: [...new Set(vectors)],
      speedDisplay: speedCt <= 0 ? "Immediate" : `${speedCt} CT`,
      durationDisplay: `10 x ${durationDice}d6 min`,
      costPerDose,
      rawIngredientsPerDose,
      avail,
      addRating,
      addThresh,
      synthThreshold: avail * 2,
      warnings,
      chemPool
    };
  }

  /**
   * @param {any} state
   * @param {any} sheet
   */
  function getChemPool(state, sheet) {
    const logVal = Number(sheet?.attrs?.LOG?.total ?? 0);
    const sk = state?.skills;
    const chemSkill = Array.isArray(sk)
      ? Number(sk.find((/** @type {any} */ s) => String(s?.name || "").toLowerCase() === "chemistry")?.rating ?? 0)
      : Number(sk?.Chemistry ?? 0);
    const br = (/** @type {any} */ (window).SR5GeneralCrafting && typeof (/** @type {any} */ (window).SR5GeneralCrafting).getBuildRepairMod === "function")
      ? Number((/** @type {any} */ (window).SR5GeneralCrafting).getBuildRepairMod(sheet)?.total ?? 0)
      : 0;
    return Math.max(0, logVal + chemSkill + br);
  }

  /**
   * @param {any} state
   * @param {any} sheet
   */
  function evaluateToxinPrep(state, sheet) {
    const list = getDbToxins();
    const tDef = list.find((/** @type {any} */ t) => t.name === toxinDraft.toxinName) || list[0] || null;
    const formula = /** @type {any} */ (window).SR5Formula;
    const unitCost = (tDef && formula) ? formula.evalCost(tDef, { rating: 1 }) : 0;
    const conc = Math.max(1, Math.min(5, Number(toxinDraft.concentration ?? 1)));
    const dmsoCost = toxinDraft.dmso ? 100 : 0;
    const costPerLoad = Math.round(unitCost * conc + dmsoCost);
    const precursorCost = Math.round(costPerLoad * 0.5);
    const availNum = parseInt(String(tDef?.avail ?? "8"), 10) || 8;
    const chemPool = getChemPool(state, sheet);

    return {
      tDef,
      unitCost,
      conc,
      powerBonus: conc - 1,
      dmso: Boolean(toxinDraft.dmso),
      vectorDisplay: toxinDraft.dmso ? "Contact (DMSO Carrier)" : "Standard Vector",
      costPerLoad,
      precursorCost,
      availDisplay: String(tDef?.avail ?? "0"),
      synthThreshold: Math.max(4, availNum * 2),
      chemPool
    };
  }

  /** @param {string} m */
  function setMode(m) {
    subMode = m === "toxins" ? "toxins" : "drugs";
    lastActionNotice = "";
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /**
   * Uppdaterar text-/antal-fält utan att riva DOM vid blur (förhindrar att efterföljande knappklick sväljs).
   * @param {string} k
   * @param {any} v
   */
  function setDrugDraftSilent(k, v) {
    if (k === "name") {
      drugDraft.name = String(v ?? "");
      const titleEl = document.getElementById("chem-drug-svg-title");
      if (titleEl) {
        const { foundations } = getComponents();
        const fDef = foundations.find((/** @type {any} */ f) => f.name === drugDraft.foundation) || foundations[0];
        titleEl.textContent = drugDraft.name.trim() || `${fDef?.name || "Custom"} Compound [${drugDraft.grade}]`;
      }
    } else if (k === "doses") {
      const parsed = parseInt(String(v), 10);
      drugDraft.doses = Math.max(1, Math.min(50, Number.isFinite(parsed) && parsed > 0 ? parsed : 1));
    }
  }

  /** @param {string} k @param {any} v */
  function setDrugField(k, v) {
    lastActionNotice = "";
    if (k === "name" || k === "foundation" || k === "grade") {
      /** @type {any} */ (drugDraft)[k] = String(v ?? "");
      if (k === "foundation") {
        // Justera nivåer för installerade block om ny Foundation kapar maxnivån till 2
        const { foundations, blocks } = getComponents();
        const fDef = foundations.find((/** @type {any} */ f) => f.name === drugDraft.foundation);
        drugDraft.blocks = drugDraft.blocks.map(b => {
          const bDef = blocks.find((/** @type {any} */ x) => x.name === b.name);
          const maxL = getMaxBlockLevel(fDef, bDef);
          return { name: b.name, level: Math.min(b.level, maxL) };
        });
      }
    } else if (k === "doses") {
      const parsed = parseInt(String(v), 10);
      drugDraft.doses = Math.max(1, Math.min(50, Number.isFinite(parsed) && parsed > 0 ? parsed : 1));
    }
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /** @param {string} selectId */
  function addBlockFromSelect(selectId) {
    const el = /** @type {HTMLSelectElement | null} */ (document.getElementById(selectId));
    if (!el || !el.value) return;
    const nm = el.value;
    if (!drugDraft.blocks.some(b => b.name === nm)) {
      drugDraft.blocks.push({ name: nm, level: 1 });
    }
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /** @param {number} idx @param {number} newLevel */
  function setBlockLevel(idx, newLevel) {
    const b = drugDraft.blocks[idx];
    if (!b) return;
    const { foundations, blocks } = getComponents();
    const fDef = foundations.find((/** @type {any} */ f) => f.name === drugDraft.foundation) || foundations[0];
    const bDef = blocks.find((/** @type {any} */ x) => x.name === b.name);
    const maxL = getMaxBlockLevel(fDef, bDef);
    b.level = Math.max(1, Math.min(maxL, Number(newLevel ?? 1)));
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /** @param {number} idx */
  function removeBlock(idx) {
    drugDraft.blocks.splice(idx, 1);
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /** @param {string} selectId */
  function addEnhancerFromSelect(selectId) {
    const el = /** @type {HTMLSelectElement | null} */ (document.getElementById(selectId));
    if (!el || !el.value) return;
    const nm = el.value;
    const { enhancers } = getComponents();
    const eDef = enhancers.find((/** @type {any} */ x) => x.name === nm);
    const maxCnt = Math.max(1, Number(eDef?.limit ?? 1));
    drugDraft.enhancers[nm] = Math.min(maxCnt, Number(drugDraft.enhancers[nm] ?? 0) + 1);
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /** @param {string} name @param {number} delta */
  function modEnhancer(name, delta) {
    const { enhancers } = getComponents();
    const eDef = enhancers.find((/** @type {any} */ x) => x.name === name);
    const maxCnt = Math.max(1, Number(eDef?.limit ?? 1));
    const next = Number(drugDraft.enhancers[name] ?? 0) + Number(delta ?? 0);
    if (next <= 0) delete drugDraft.enhancers[name];
    else drugDraft.enhancers[name] = Math.min(maxCnt, next);
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /** @param {string} name */
  function removeEnhancer(name) {
    delete drugDraft.enhancers[name];
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  function saveCustomDrug() {
    const store = /** @type {any} */ (window).AppStore;
    const calc = /** @type {any} */ (window).SR5Calculator;
    if (!store) return;
    const sh = calc ? calc.compute(store.state) : {};
    const ev = evaluateCustomDrug(store.state, sh);
    if (!ev.fDef) return;
    const nm = (drugDraft.name || "").trim() || `Custom ${ev.fDef.name} Mix`;
    const comps = [
      ev.fDef.name,
      ...drugDraft.blocks.map(b => `${b.name} L${b.level}`),
      ...Object.entries(drugDraft.enhancers).map(([k, v]) => (v > 1 ? `${k} x${v}` : k))
    ];
    lastActionNotice = `Saved "${nm} [${drugDraft.grade}]" (x${Math.max(1, Number(drugDraft.doses ?? 1))}) to Owned Drugs.`;
    drugDraft.name = "";
    store.update((/** @type {any} */ c) => {
      c.drugs = Array.isArray(c.drugs) ? c.drugs : [];
      c.drugs.push({
        id: `cdrug_${Date.now()}`,
        name: `${nm} [${drugDraft.grade}]`,
        isCustom: true,
        grade: drugDraft.grade,
        components: comps,
        customCost: ev.costPerDose,
        addictionRating: ev.addRating,
        addictionThreshold: ev.addThresh,
        qty: Math.max(1, Number(drugDraft.doses ?? 1)),
        active: false
      });
    });
  }

  /** @param {number} idx */
  function removeDrug(idx) {
    lastActionNotice = "";
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ c) => {
      if (Array.isArray(c.drugs) && idx >= 0 && idx < c.drugs.length) c.drugs.splice(idx, 1);
    });
  }

  function sendDrugToDowntime() {
    const store = /** @type {any} */ (window).AppStore;
    const calc = /** @type {any} */ (window).SR5Calculator;
    const dt = /** @type {any} */ (window).SR5CampaignDowntime;
    if (!store || !dt || typeof dt.startBranchTest !== "function") return;
    const sh = calc ? calc.compute(store.state) : {};
    const ev = evaluateCustomDrug(store.state, sh);
    const baseNm = (drugDraft.name || "").trim() || `Custom ${ev.fDef?.name || "Drug"} Mix`;
    const comps = [
      ev.fDef?.name || "Foundation",
      ...drugDraft.blocks.map(b => `${b.name} L${b.level}`),
      ...Object.entries(drugDraft.enhancers).map(([k, v]) => (v > 1 ? `${k} x${v}` : k))
    ];
    const reward = {
      listKey: "drugs",
      item: {
        name: `${baseNm} [${drugDraft.grade}]`,
        isCustom: true,
        grade: drugDraft.grade,
        components: comps,
        customCost: ev.costPerDose,
        addictionRating: ev.addRating,
        addictionThreshold: ev.addThresh,
        qty: Math.max(1, Number(drugDraft.doses ?? 1)),
        active: false
      }
    };
    lastActionNotice = `Sent "Synthesize ${baseNm} (${drugDraft.grade})" to Extended Tests above (Pool ${Math.max(1, ev.chemPool)}d6, Threshold ${ev.synthThreshold}, 8 Hours).`;
    dt.startBranchTest("chem", `Synthesize ${baseNm} (${drugDraft.grade})`, Math.max(1, ev.chemPool), ev.synthThreshold, "8 Hours", `Chemistry + LOG | Raw ${ev.rawIngredientsPerDose}¥/dose`, reward);
  }

  /**
   * Uppdaterar toxinets etikett/antal utan full omrendering vid blur.
   * @param {string} k
   * @param {any} v
   */
  function setToxinDraftSilent(k, v) {
    if (k === "label") {
      toxinDraft.label = String(v ?? "");
    } else if (k === "doses") {
      const parsed = parseInt(String(v), 10);
      toxinDraft.doses = Math.max(1, Math.min(50, Number.isFinite(parsed) && parsed > 0 ? parsed : 1));
    }
  }

  /** @param {string} k @param {any} v */
  function setToxinField(k, v) {
    lastActionNotice = "";
    if (k === "dmso") toxinDraft.dmso = Boolean(v);
    else if (k === "concentration") {
      const parsed = parseInt(String(v), 10);
      toxinDraft.concentration = Math.max(1, Math.min(5, Number.isFinite(parsed) && parsed > 0 ? parsed : 1));
    } else if (k === "doses") {
      const parsed = parseInt(String(v), 10);
      toxinDraft.doses = Math.max(1, Math.min(50, Number.isFinite(parsed) && parsed > 0 ? parsed : 1));
    } else {
      /** @type {any} */ (toxinDraft)[k] = String(v ?? "");
    }
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  function savePreparedToxin() {
    const store = /** @type {any} */ (window).AppStore;
    const calc = /** @type {any} */ (window).SR5Calculator;
    if (!store) return;
    const sh = calc ? calc.compute(store.state) : {};
    const ev = evaluateToxinPrep(store.state, sh);
    if (!ev.tDef) return;
    const nm = (toxinDraft.label || "").trim() || `${ev.tDef.name}${ev.dmso ? " + DMSO" : ""}${ev.powerBonus > 0 ? ` (+${ev.powerBonus} Pwr)` : ""}`;
    lastActionNotice = `Saved "${nm}" (x${Math.max(1, Number(toxinDraft.doses ?? 1))}) to Prepared Toxins.`;
    toxinDraft.label = "";
    store.update((/** @type {any} */ c) => {
      c.preparedToxins = Array.isArray(c.preparedToxins) ? c.preparedToxins : [];
      c.preparedToxins.unshift({
        id: `tox_${Date.now().toString(36)}`,
        name: nm,
        baseToxin: ev.tDef.name,
        dmso: ev.dmso,
        concentration: ev.conc,
        delivery: toxinDraft.delivery,
        doses: Math.max(1, Number(toxinDraft.doses ?? 1)),
        cost: ev.costPerLoad
      });
    });
  }

  /** @param {number} idx */
  function removePreparedToxin(idx) {
    lastActionNotice = "";
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ c) => {
      if (Array.isArray(c.preparedToxins)) c.preparedToxins.splice(idx, 1);
    });
  }

  function sendToxinToDowntime() {
    const store = /** @type {any} */ (window).AppStore;
    const calc = /** @type {any} */ (window).SR5Calculator;
    const dt = /** @type {any} */ (window).SR5CampaignDowntime;
    if (!store || !dt || typeof dt.startBranchTest !== "function") return;
    const sh = calc ? calc.compute(store.state) : {};
    const ev = evaluateToxinPrep(store.state, sh);
    const baseNm = (toxinDraft.label || "").trim() || `${ev.tDef?.name || "Toxin"}${ev.dmso ? " + DMSO" : ""}${ev.powerBonus > 0 ? ` (+${ev.powerBonus} Pwr)` : ""}`;
    const reward = {
      listKey: "preparedToxins",
      item: {
        name: baseNm,
        baseToxin: ev.tDef?.name || "Toxin",
        dmso: ev.dmso,
        concentration: ev.conc,
        delivery: toxinDraft.delivery,
        doses: Math.max(1, Number(toxinDraft.doses ?? 1)),
        cost: ev.costPerLoad
      }
    };
    lastActionNotice = `Sent "Synthesize ${baseNm}" to Extended Tests above (Pool ${Math.max(1, ev.chemPool)}d6, Threshold ${ev.synthThreshold}, 8 Hours).`;
    dt.startBranchTest("chem", `Synthesize ${baseNm}`, Math.max(1, ev.chemPool), ev.synthThreshold, "8 Hours", `Chemistry + LOG | Precursors ${ev.precursorCost}¥`, reward);
  }

  /**
   * @param {string} title
   * @param {string} centerLines
   * @param {string} footerLeft
   * @param {string} footerRight
   */
  function renderChemSchematicSvg(title, centerLines, footerLeft, footerRight) {
    return `
      <div class="w-full rounded overflow-hidden" style="background: radial-gradient(circle at 50% 45%, rgba(30,36,46,0.95), rgba(14,17,23,0.98)); border: 1px solid var(--md-outline-variant);">
        <svg viewBox="0 0 920 200" class="w-full h-auto block select-none" role="img" aria-label="${escAttr(title)}">
          <defs>
            <pattern id="chem-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(122,212,230,0.06)" stroke-width="1" />
            </pattern>
          </defs>
          <rect width="920" height="200" fill="url(#chem-grid)" />
          <path d="M 12 28 L 12 12 L 28 12 M 892 12 L 908 12 L 908 28 M 12 172 L 12 188 L 28 188 M 892 188 L 908 188 L 908 172" fill="none" stroke="#656d7a" stroke-width="1.5" />
          <!-- Molecular / Synthesis Flask Wireframe -->
          <polygon points="120,44 162,44 162,72 198,144 84,144 120,72" fill="rgba(122,212,230,0.08)" stroke="#7ad4e6" stroke-width="2" />
          <line x1="98" y1="118" x2="184" y2="118" stroke="#FF9442" stroke-width="1.6" stroke-dasharray="6 3" />
          <circle cx="141" cy="130" r="5" fill="#FF9442" opacity="0.8" />
          <!-- Molecular Ring (Right) -->
          <polygon points="755,62 795,62 815,96 795,130 755,130 735,96" fill="rgba(255,148,66,0.08)" stroke="#FF9442" stroke-width="1.8" />
          <circle cx="775" cy="96" r="14" fill="none" stroke="#7ad4e6" stroke-width="1.3" stroke-dasharray="4 3" />
          <line x1="210" y1="96" x2="260" y2="96" stroke="#656d7a" stroke-width="1.2" stroke-dasharray="4 4" />
          <line x1="660" y1="96" x2="725" y2="96" stroke="#656d7a" stroke-width="1.2" stroke-dasharray="4 4" />
          <text x="460" y="42" text-anchor="middle" fill="#7ad4e6" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700">${esc(title)}</text>
          ${centerLines}
          <text x="24" y="182" fill="#8b95a5" font-family="JetBrains Mono, monospace" font-size="10">${esc(footerLeft)}</text>
          <text x="896" y="182" text-anchor="end" fill="#656d7a" font-family="JetBrains Mono, monospace" font-size="10">${esc(footerRight)}</text>
        </svg>
      </div>
    `;
  }

  /**
   * @param {any} state
   * @param {any} sheet
   */
  function renderPanel(state, sheet) {
    const st = state || {};
    const { foundations, blocks, enhancers } = getComponents();
    if (!drugDraft.foundation && foundations.length > 0) drugDraft.foundation = foundations[0].name;

    const drugs = Array.isArray(st.drugs) ? st.drugs : [];
    const prepToxins = Array.isArray(st.preparedToxins) ? st.preparedToxins : [];

    if (subMode === "toxins") {
      const toxinsList = getDbToxins();
      if (!toxinDraft.toxinName && toxinsList.length > 0) toxinDraft.toxinName = toxinsList[0].name;
      const tv = evaluateToxinPrep(st, sheet);
      const centerSvg = `
        <text x="460" y="76" text-anchor="middle" fill="#e2e8f0" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700">${esc(tv.tDef?.name || "Select Toxin")}</text>
        <text x="460" y="102" text-anchor="middle" fill="#FF9442" font-family="JetBrains Mono, monospace" font-size="11">VECTOR: ${esc(tv.vectorDisplay)} | DELIVERY: ${esc(toxinDraft.delivery)}</text>
        <text x="460" y="128" text-anchor="middle" fill="#94a3b8" font-family="JetBrains Mono, monospace" font-size="11">CONCENTRATION: x${tv.conc} (${tv.powerBonus > 0 ? `+${tv.powerBonus} Power` : "Base Power"}) | COST: ${tv.costPerLoad.toLocaleString()}¥/load</text>
      `;

      return `
        <div class="space-y-4 text-xs mono">
          <div class="md-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" onclick="SR5ChemWorkshop.setMode('drugs')" class="md-chip py-1 px-3 text-xs">Custom Drug Synthesis</button>
                <button type="button" onclick="SR5ChemWorkshop.setMode('toxins')" class="md-chip selected py-1 px-3 text-xs">Toxins &amp; Delivery Prep</button>
              </div>
              <span class="md-badge-primary px-2.5 py-0.5 font-bold">Chemistry Pool: ${tv.chemPool}d6</span>
            </div>

            ${renderChemSchematicSvg(
              "TOXIN & CHEMICAL DELIVERY SCHEMATIC",
              centerSvg,
              `AVAIL ${tv.availDisplay} | SYNTH THRESHOLD ${tv.synthThreshold} (8h)`,
              `PRECURSORS ${tv.precursorCost.toLocaleString()}¥`
            )}

            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
              <!-- SLOT 1: BASE TOXIN / CHEMICAL -->
              <div class="md-card-inner p-3.5 space-y-2.5">
                <div class="flex items-center justify-between border-b md-divider pb-1.5">
                  <span class="md-overline">1. Base Toxin / Chemical</span>
                  <span class="md-badge-secondary px-1.5 py-0.5 text-[10px]">${toxinsList.length} DB</span>
                </div>
                <select onchange="SR5ChemWorkshop.setToxinField('toxinName', this.value)" class="md-select w-full text-xs">
                  ${toxinsList.map((/** @type {any} */ t) => `<option value="${escAttr(t.name)}" ${tv.tDef?.name === t.name ? "selected" : ""}>${esc(t.name)} (${t.cost}¥ | Av ${t.avail || 0})</option>`).join("")}
                </select>
                <input type="text" value="${esc(toxinDraft.label)}" oninput="SR5ChemWorkshop.setToxinDraftSilent('label', this.value)"
                  placeholder="Custom batch label..." class="md-input w-full py-1 text-xs" />
              </div>

              <!-- SLOT 2: CARRIER & CONCENTRATION -->
              <div class="md-card-inner p-3.5 space-y-2.5">
                <div class="flex items-center justify-between border-b md-divider pb-1.5">
                  <span class="md-overline">2. Carrier &amp; Delivery</span>
                  <span class="md-badge-tertiary px-1.5 py-0.5 text-[10px]">${tv.powerBonus > 0 ? `+${tv.powerBonus} Pwr` : "Std"}</span>
                </div>
                <select onchange="SR5ChemWorkshop.setToxinField('delivery', this.value)" class="md-select w-full text-xs">
                  ${DELIVERY_METHODS.map(dm => `<option value="${escAttr(dm)}" ${toxinDraft.delivery === dm ? "selected" : ""}>${esc(dm)}</option>`).join("")}
                </select>
                <div class="flex items-center justify-between gap-2">
                  <label class="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" ${toxinDraft.dmso ? "checked" : ""} onchange="SR5ChemWorkshop.setToxinField('dmso', this.checked)" />
                    <span>DMSO Contact (+100&yen;)</span>
                  </label>
                  <div class="inline-flex items-center gap-1">
                    <span>Conc:</span>
                    <button aria-label="Decrease" type="button" ${tv.conc <= 1 ? "disabled" : ""} onclick="SR5ChemWorkshop.setToxinField('concentration', ${tv.conc - 1})" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-35">-</button>
                    <span class="px-1 font-bold text-xs">x${tv.conc}</span>
                    <button type="button" ${tv.conc >= 5 ? "disabled" : ""} onclick="SR5ChemWorkshop.setToxinField('concentration', ${tv.conc + 1})" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-35">+</button>
                  </div>
                </div>
              </div>

              <!-- SLOT 3: BATCH & DOWNTIME EXPORT -->
              <div class="md-card-inner p-3.5 space-y-2.5 flex flex-col justify-between">
                <div class="space-y-1.5">
                  <div class="flex items-center justify-between border-b md-divider pb-1.5">
                    <span class="md-overline">3. Prep &amp; Synthesis</span>
                    <span class="md-badge-primary px-1.5 py-0.5 text-[10px]">${tv.costPerLoad.toLocaleString()}&yen;/load</span>
                  </div>
                  <div class="flex items-center justify-between gap-2">
                    <span>Loads / Doses:</span>
                    <input type="number" min="1" max="50" value="${toxinDraft.doses}" oninput="SR5ChemWorkshop.setToxinDraftSilent('doses', this.value)" class="md-input w-14 py-0.5 text-center font-bold text-xs" />
                  </div>
                </div>
                <div class="flex flex-wrap gap-1.5 pt-1">
                  <button type="button" onclick="SR5ChemWorkshop.savePreparedToxin()" class="md-btn-filled py-1 px-2.5 text-xs flex-1">+ Save Toxin</button>
                  <button type="button" onclick="SR5ChemWorkshop.sendToxinToDowntime()" class="md-btn-tonal py-1 px-2.5 text-xs flex-1">+ Send to Downtime</button>
                </div>
              </div>
            </div>

            ${lastActionNotice ? `<div class="md-badge-primary px-3 py-1.5 rounded text-xs font-semibold">${esc(lastActionNotice)}</div>` : ""}

            ${prepToxins.length > 0 ? `
              <div class="pt-2 border-t md-divider space-y-1.5">
                <span class="md-overline block text-[10px]">Prepared Toxins &amp; Loads (${prepToxins.length})</span>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  ${prepToxins.map((/** @type {any} */ pt, /** @type {number} */ idx) => `
                    <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2">
                      <div class="min-w-0">
                        <div class="font-bold truncate">${esc(pt.name)}</div>
                        <div class="md-body-sm text-[10px]">${esc(pt.delivery)} | x${pt.doses} (${Number(pt.cost ?? 0).toLocaleString()}&yen;)</div>
                      </div>
                      <button aria-label="Remove" type="button" onclick="SR5ChemWorkshop.removePreparedToxin(${idx})" class="md-icon-btn w-5 h-5 text-xs shrink-0">&times;</button>
                    </div>
                  `).join("")}
                </div>
              </div>
            ` : ""}
          </div>
        </div>
      `;
    }

    // === CUSTOM DRUG SYNTHESIS (DEFAULT) ===
    const dv = evaluateCustomDrug(st, sheet);
    const legalBlocks = blocks.filter((/** @type {any} */ b) => isBlockCompatible(b, drugDraft.blocks, blocks));
    const availableEnhancers = enhancers.filter((/** @type {any} */ e) => Number(drugDraft.enhancers[e.name] ?? 0) < Math.max(1, Number(e.limit ?? 1)));
    const attrSummary = Object.entries(dv.netAttrs)
      .filter(([, v]) => v !== 0)
      .map(([k, v]) => `${k} ${v > 0 ? `+${v}` : v}`)
      .join(" | ") || "Select Foundation & Blocks";
    const extraLine = [
      dv.netInit > 0 ? `Init +${dv.netInit}d6` : "",
      dv.crashStun > 0 ? `Crash ${dv.crashStun}S` : "No Crash Dmg",
      `Speed ${dv.speedDisplay}`,
      `Dur ${dv.durationDisplay}`
    ].filter(Boolean).join(" | ");

    const centerSvg = `
      <text id="chem-drug-svg-title" x="460" y="72" text-anchor="middle" fill="#e2e8f0" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700">${esc((drugDraft.name || "").trim() || `${dv.fDef?.name || "Custom"} Compound [${drugDraft.grade}]`)}</text>
      <text x="460" y="98" text-anchor="middle" fill="#7ad4e6" font-family="JetBrains Mono, monospace" font-size="11">${esc(attrSummary)}</text>
      <text x="460" y="122" text-anchor="middle" fill="#FF9442" font-family="JetBrains Mono, monospace" font-size="11">${esc(extraLine)}</text>
      <text x="460" y="146" text-anchor="middle" fill="#94a3b8" font-family="JetBrains Mono, monospace" font-size="10">VECTORS: ${esc(dv.vectors.join(", "))} | ADDICTION ${dv.addRating} / THRESH ${dv.addThresh}</text>
    `;

    return `
      <div class="space-y-4 text-xs mono">
        <div class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <button type="button" onclick="SR5ChemWorkshop.setMode('drugs')" class="md-chip selected py-1 px-3 text-xs">Custom Drug Synthesis</button>
              <button type="button" onclick="SR5ChemWorkshop.setMode('toxins')" class="md-chip py-1 px-3 text-xs">Toxins &amp; Delivery Prep</button>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="md-badge-primary px-2.5 py-0.5 font-bold">Synthesis Pool: ${dv.chemPool}d6</span>
              <span class="md-badge-tertiary px-2.5 py-0.5 font-bold">${dv.costPerDose.toLocaleString()}&yen;/dose (Av ${dv.avail}R)</span>
            </div>
          </div>

          ${renderChemSchematicSvg(
            "CUSTOM DRUG SYNTHESIS SCHEMATIC",
            centerSvg,
            `SYNTHESIS: CHEMISTRY + LOG | THRESHOLD ${dv.synthThreshold} (8h) | RAW ${dv.rawIngredientsPerDose.toLocaleString()}¥/dose`,
            `GRADE: ${drugDraft.grade.toUpperCase()}`
          )}

          ${dv.warnings.length ? `
            <div class="md-badge-error px-3 py-1.5 rounded text-xs font-bold">${dv.warnings.map(esc).join(" | ")}</div>
          ` : ""}

          <div class="grid grid-cols-1 lg:grid-cols-3 gap-3">
            <!-- SLOT 1: FOUNDATION & NAME -->
            <div class="md-card-inner p-3.5 space-y-2.5">
              <div class="flex items-center justify-between border-b md-divider pb-1.5">
                <span class="md-overline">1. Foundation</span>
                <span class="md-badge-secondary px-1.5 py-0.5 text-[10px]">${foundations.length} DB</span>
              </div>
              <select onchange="SR5ChemWorkshop.setDrugField('foundation', this.value)" class="md-select w-full text-xs">
                ${foundations.map((/** @type {any} */ f) => {
                  const fe = getEffectForLevel(f, 1);
                  const statTxt = Object.entries(fe.attrs).map(([k, v]) => `${k}${v > 0 ? `+${v}` : v}`).join(" ");
                  return `<option value="${escAttr(f.name)}" ${dv.fDef?.name === f.name ? "selected" : ""}>${esc(f.name)} (${statTxt})</option>`;
                }).join("")}
              </select>
              <input type="text" value="${esc(drugDraft.name)}" oninput="SR5ChemWorkshop.setDrugDraftSilent('name', this.value)"
                placeholder="Custom compound name..." class="md-input w-full py-1 text-xs" />
              <div class="grid grid-cols-2 gap-2">
                <select onchange="SR5ChemWorkshop.setDrugField('grade', this.value)" class="md-select text-xs">
                  <option value="Pharmaceutical" ${drugDraft.grade === "Pharmaceutical" ? "selected" : ""}>Pharmaceutical (x2)</option>
                  <option value="Designer" ${drugDraft.grade === "Designer" ? "selected" : ""}>Designer (x6, DNA)</option>
                </select>
                <label class="flex items-center justify-between gap-1 px-2 md-card rounded">
                  <span>Doses:</span>
                  <input type="number" min="1" max="50" value="${drugDraft.doses}" oninput="SR5ChemWorkshop.setDrugDraftSilent('doses', this.value)" class="md-input w-12 py-0.5 text-center font-bold text-xs" />
                </label>
              </div>
            </div>

            <!-- SLOT 2: BUILDING BLOCKS (COMPATIBLE ONLY + - L# + STEPPERS) -->
            <div class="md-card-inner p-3.5 space-y-2.5 flex flex-col justify-between">
              <div class="space-y-2">
                <div class="flex items-center justify-between border-b md-divider pb-1.5">
                  <span class="md-overline">2. Building Blocks</span>
                  <span class="md-badge-primary px-1.5 py-0.5 text-[10px]">${drugDraft.blocks.length} Added</span>
                </div>
                ${drugDraft.blocks.length ? `
                  <div class="space-y-1">
                    ${drugDraft.blocks.map((b, idx) => {
                      const bDef = blocks.find((/** @type {any} */ x) => x.name === b.name);
                      const maxL = getMaxBlockLevel(dv.fDef, bDef);
                      return `
                        <div class="flex items-center justify-between gap-1.5 px-2 py-1 rounded" style="background: rgba(255,148,66,0.12); border-left: 2px solid var(--cp-focus, #FF9442);">
                          <span class="truncate font-semibold">${esc(b.name)}</span>
                          <div class="inline-flex items-center gap-0.5 shrink-0">
                            <button aria-label="Decrease" type="button" ${b.level <= 1 ? "disabled" : ""} onclick="SR5ChemWorkshop.setBlockLevel(${idx}, ${b.level - 1})" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-35">-</button>
                            <span class="px-1 text-[11px] font-bold">L${b.level}</span>
                            <button type="button" ${b.level >= maxL ? "disabled" : ""} onclick="SR5ChemWorkshop.setBlockLevel(${idx}, ${b.level + 1})" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-35">+</button>
                            <button aria-label="Remove" type="button" onclick="SR5ChemWorkshop.removeBlock(${idx})" class="md-icon-btn w-5 h-5 text-xs ml-0.5">&times;</button>
                          </div>
                        </div>
                      `;
                    }).join("")}
                  </div>
                ` : `<div class="md-body-sm text-[11px]">No building blocks added yet.</div>`}
              </div>
              <div class="flex items-center gap-1.5 pt-1">
                <select id="chem-block-sel" class="md-select text-xs flex-1 min-w-0" ${legalBlocks.length === 0 ? "disabled" : ""}>
                  ${legalBlocks.length ? legalBlocks.map((/** @type {any} */ b) => {
                      const maxL = getMaxBlockLevel(dv.fDef, b);
                      const be = getEffectForLevel(b, 1);
                      const stTxt = Object.entries(be.attrs).map(([k, v]) => `${k}${v > 0 ? `+${v}` : v}`).join(" ") || (be.initDice ? `+${be.initDice}d6 Init` : "");
                      return `<option value="${escAttr(b.name)}">${esc(b.name)} (L1-${maxL} | ${stTxt})</option>`;
                    }).join("") : `<option value="">-- No compatible blocks left --</option>`}
                </select>
                <button type="button" onclick="SR5ChemWorkshop.addBlockFromSelect('chem-block-sel')" ${legalBlocks.length === 0 ? "disabled" : ""} class="md-btn-filled py-1.5 px-2.5 text-xs shrink-0 disabled:opacity-35">+ Add</button>
              </div>
            </div>

            <!-- SLOT 3: ENHANCERS & EXPORT -->
            <div class="md-card-inner p-3.5 space-y-2.5 flex flex-col justify-between">
              <div class="space-y-2">
                <div class="flex items-center justify-between border-b md-divider pb-1.5">
                  <span class="md-overline">3. Enhancers &amp; Actions</span>
                  <span class="md-badge-secondary px-1.5 py-0.5 text-[10px]">${Object.values(drugDraft.enhancers).reduce((s, n) => s + Number(n ?? 0), 0)} Active</span>
                </div>
                ${Object.keys(drugDraft.enhancers).length ? `
                  <div class="space-y-1">
                    ${Object.entries(drugDraft.enhancers).map(([eName, cnt]) => {
                      const eDef = enhancers.find((/** @type {any} */ x) => x.name === eName);
                      const maxC = Math.max(1, Number(eDef?.limit ?? 1));
                      return `
                        <div class="flex items-center justify-between gap-1.5 px-2 py-1 rounded" style="background: rgba(122,212,230,0.1); border-left: 2px solid var(--md-primary);">
                          <span class="truncate font-semibold">${esc(eName)}</span>
                          <div class="inline-flex items-center gap-0.5 shrink-0">
                            <button aria-label="Decrease" type="button" onclick="SR5ChemWorkshop.modEnhancer('${escAttr(eName)}', -1)" class="md-icon-btn w-5 h-5 text-[11px] font-bold">-</button>
                            <span class="px-1 text-[11px] font-bold">x${cnt}</span>
                            <button type="button" ${cnt >= maxC ? "disabled" : ""} onclick="SR5ChemWorkshop.modEnhancer('${escAttr(eName)}', 1)" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-35">+</button>
                            <button type="button" onclick="SR5ChemWorkshop.removeEnhancer('${escAttr(eName)}')" class="md-icon-btn w-5 h-5 text-xs ml-0.5" title="Remove enhancer">&times;</button>
                          </div>
                        </div>
                      `;
                    }).join("")}
                  </div>
                ` : `<div class="md-body-sm text-[11px]">Optional: add Vector, Speed, or Duration enhancers.</div>`}
                <div class="flex items-center gap-1.5">
                  <select id="chem-enh-sel" class="md-select text-xs flex-1 min-w-0" ${availableEnhancers.length === 0 ? "disabled" : ""}>
                    ${availableEnhancers.length ? availableEnhancers.map((/** @type {any} */ e) => `<option value="${escAttr(e.name)}">${esc(e.name)} (+${e.cost}¥ | max x${Number(e.limit ?? 1)})</option>`).join("") : `<option value="">-- All enhancers at max --</option>`}
                  </select>
                  <button type="button" onclick="SR5ChemWorkshop.addEnhancerFromSelect('chem-enh-sel')" ${availableEnhancers.length === 0 ? "disabled" : ""} class="md-btn-tonal py-1.5 px-2.5 text-xs shrink-0 disabled:opacity-35">+ Add</button>
                </div>
              </div>
              <div class="flex flex-wrap gap-1.5 pt-1 border-t md-divider">
                <button type="button" onclick="SR5ChemWorkshop.saveCustomDrug()" class="md-btn-filled py-1.5 px-2.5 text-xs flex-1">+ Save Drug</button>
                <button type="button" onclick="SR5ChemWorkshop.sendDrugToDowntime()" class="md-btn-tonal py-1.5 px-2.5 text-xs flex-1">+ Send to Downtime</button>
              </div>
            </div>
          </div>

          ${lastActionNotice ? `<div class="md-badge-primary px-3 py-1.5 rounded text-xs font-semibold">${esc(lastActionNotice)}</div>` : ""}

          ${drugs.length > 0 ? `
            <div class="pt-2 border-t md-divider space-y-1.5">
              <span class="md-overline block text-[10px]">Owned Drugs &amp; Compounds (${drugs.length})</span>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                ${drugs.map((/** @type {any} */ d, /** @type {number} */ idx) => `
                  <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2 text-xs mono">
                    <span class="font-bold truncate">${esc(d.name || "Compound")}</span>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <span class="md-badge-secondary px-2 py-0.5">x${Number(d.qty ?? 1)}</span>
                      <button type="button" onclick="SR5ChemWorkshop.removeDrug(${idx})" class="md-icon-btn w-5 h-5 text-xs" title="Remove drug">&times;</button>
                    </div>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}
        </div>
      </div>
    `;
  }

  return {
    setMode,
    setDrugDraftSilent,
    setDrugField,
    addBlockFromSelect,
    setBlockLevel,
    removeBlock,
    addEnhancerFromSelect,
    modEnhancer,
    removeEnhancer,
    saveCustomDrug,
    removeDrug,
    sendDrugToDowntime,
    setToxinDraftSilent,
    setToxinField,
    savePreparedToxin,
    removePreparedToxin,
    sendToxinToDowntime,
    evaluateCustomDrug,
    evaluateToxinPrep,
    renderPanel
  };
})();
