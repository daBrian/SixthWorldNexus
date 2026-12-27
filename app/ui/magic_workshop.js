/**
 * SIXTH WORLD NEXUS UI - ENCHANTING & ALCHEMY WORKBENCH (SR5 Core, Street Grimoire & Forbidden Arcana)
 * 4-läges taktisk SVG-arbetsbänk:
 * 1. Alchemy & Vault: Preparationer, Lynchpin-triggers (+1/+2 Drain), Vault of Ages (pausar decay) & live decay mot SR5Calendar
 * 2. Artificing (Foci): 116 DB-foci, Formula Research (Arcana F^2), Object Resistance (3/6/9/15), Lodge-kontroll, Drain & auto-leverans
 * 3. Disenchanting & Refining: Deactivate / Break Down / Disjoin (<= 2xMAG) samt Reagent Refining (Raw -> Refined -> Radical)
 * 4. Spirit Summoning: Traditionsandar, Force-skalade attribut, Optional Powers & Summon/Bind/Drain
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5MagicWorkshop = (function() {
  const HOUR_MS = 3600000;
  let subMode = "alchemy"; // alchemy | artificing | disenchanting | summoning

  function getTraditionSpiritsMap() {
    const rows = window.SR5Registry?.getCollection?.("reference_tables", "traditionSpirits", true) || [];
    const map = {};
    for (const r of rows) map[r.key || String(r.name || "").toLowerCase()] = Array.isArray(r.spirits) ? r.spirits : [];
    return map;
  }

  function getSpiritTemplatesMap() {
    const rows = window.SR5Registry?.getCollection?.("reference_tables", "spiritTemplates", true) || [];
    const map = {};
    for (const r of rows) map[r.name] = r;
    return map;
  }

  function getOptionalPowers() {
    const rows = window.SR5Registry?.getCollection?.("reference_tables", "spiritOptionalPowers", true) || [];
    return rows.map(r => r.name);
  }

  function getReagentGrades() {
    return window.SR5Registry?.getCollection?.("reference_tables", "reagentGrades", true) || [];
  }

  function getObjectResistanceTiers() {
    return window.SR5Registry?.getCollection?.("reference_tables", "objectResistanceTiers", true) || [];
  }

  function getReagentQualities() {
    return window.SR5Registry?.getCollection?.("reference_tables", "reagentQualities", true) || [];
  }

  function getDbFoci() {
    const all = window.SR5Registry?.getCollection?.("gear", "gears") || [];
    return all.filter(g => g && g.category === "Foci" && !Object.prototype.hasOwnProperty.call(g, "hide"));
  }

  function getDbAlchCompounds() {
    const all = window.SR5Registry?.getCollection?.("gear", "gears") || [];
    return all.filter(g => g && (g.category === "Alchemical Preperations" || g.category === "Magical Compounds") && !Object.prototype.hasOwnProperty.call(g, "hide"));
  }

  let summonUi = { spiritType: "Fire", force: 6, selectedPowers: [] };
  let prepDraft = { name: "", force: 4, potency: 3, trigger: "Contact", inVault: false };
  let artificeDraft = { focusName: "", force: 2, orTier: "natural" };
  let disenchantDraft = { mode: "deactivate", force: 4, ownerMag: 4 };
  let refineDraft = { target: "refined", quality: "baseline", batches: 1 };
  let enchantMods = { bgc: 0, bgcAspected: false, reagents: 0, reagentGrade: "raw", exoticTelesma: 0, extraMod: 0 };

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function escAttr(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;");
  }

  function getNowMs() {
    if (window.SR5Calendar && typeof window.SR5Calendar.getState === "function") {
      const st = window.SR5Calendar.getState();
      if (st && Number.isFinite(st.ms)) return st.ms;
    }
    return Date.now();
  }

  function getSkillRating(state, skillName) {
    const sk = state?.skills;
    if (!sk) return 0;
    if (Array.isArray(sk)) {
      const hit = sk.find(s => String(s?.name || "").toLowerCase() === String(skillName).toLowerCase());
      return Number(hit?.rating ?? 0);
    }
    return Number(sk[skillName] ?? 0);
  }

  function setSubMode(m) {
    subMode = ["alchemy", "artificing", "disenchanting"].includes(m) ? m : "alchemy";
    window.AppStore?.update(() => {});
  }

  function setEnchantMod(key, val) {
    if (key === "bgcAspected") enchantMods.bgcAspected = Boolean(val);
    else if (key === "reagentGrade") enchantMods.reagentGrade = String(val || "raw");
    else if (key === "bgc") enchantMods.bgc = Math.max(0, Math.min(20, parseInt(String(val), 10) || 0));
    else if (key === "reagents") enchantMods.reagents = Math.max(0, Math.min(50, parseInt(String(val), 10) || 0));
    else if (key === "exoticTelesma") enchantMods.exoticTelesma = Math.max(0, Math.min(4, parseInt(String(val), 10) || 0));
    else if (key === "extraMod") enchantMods.extraMod = Math.max(-12, Math.min(12, parseInt(String(val), 10) || 0));
    window.AppStore?.update(() => {});
  }

  function readEnchantContext(state) {
    const foci = Array.isArray(state?.foci) ? state.foci : [];
    let powerFocus = 0, alchFocus = 0, artFocus = 0, disFocus = 0;
    for (const f of foci) {
      if (!f || f.bonded === false) continue;
      const nm = String(f.name || "").toLowerCase();
      const r = Math.max(0, Number(f.force ?? f.rating ?? 0));
      if (nm.includes("power focus")) powerFocus = Math.max(powerFocus, r);
      else if (nm.includes("alchemical focus")) alchFocus = Math.max(alchFocus, r);
      else if (nm.includes("artificing focus")) artFocus = Math.max(artFocus, r);
      else if (nm.includes("disenchanting focus")) disFocus = Math.max(disFocus, r);
    }
    let lodgeForce = 0;
    const shMeta = state?.safehouseMeta || {};
    for (const entry of Object.values(shMeta)) {
      if (entry && Array.isArray(entry.addons) && entry.addons.includes("magic_lodge")) {
        lodgeForce = Math.max(lodgeForce, Number(entry.lodgeForce ?? 6));
      }
    }
    const bgcVal = Math.max(0, Number(enchantMods.bgc ?? 0));
    const bgcSigned = enchantMods.bgcAspected ? bgcVal : -bgcVal;
    const extraMod = Number(enchantMods.extraMod ?? 0);
    const reagents = Math.max(0, Number(enchantMods.reagents ?? 0));
    const exoticTelesma = Math.max(0, Number(enchantMods.exoticTelesma ?? 0));
    return { powerFocus, alchFocus, artFocus, disFocus, lodgeForce, bgcVal, bgcSigned, extraMod, reagents, exoticTelesma };
  }

  function getTraditionSpirits(tradition) {
    const key = String(tradition || "hermetic").toLowerCase().replace(/[^a-z]/g, "");
    const tradMap = getTraditionSpiritsMap();
    for (const [k, list] of Object.entries(tradMap)) {
      if (key.includes(k)) return list.slice();
    }
    return (tradMap.hermetic || []).slice();
  }

  function addPreparation(opts) {
    const o = opts || {};
    const nowMs = Number.isFinite(o.createdMs) ? o.createdMs : getNowMs();
    const prep = {
      id: `prep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: String(o.name || "Alchemical Preparation"),
      force: Math.max(1, parseInt(String(o.force ?? 4), 10) || 4),
      potency: Math.max(1, parseInt(String(o.potency ?? 3), 10) || 3),
      trigger: String(o.trigger || "Contact"),
      inVault: Boolean(o.inVault),
      createdMs: nowMs
    };
    window.AppStore?.update(st => {
      st.alchemicalPreps = Array.isArray(st.alchemicalPreps) ? st.alchemicalPreps : [];
      st.alchemicalPreps.push(prep);
    });
    return prep;
  }

  function togglePrepVault(idx) {
    window.AppStore?.update(st => {
      const p = st?.alchemicalPreps?.[idx];
      if (!p) return;
      p.inVault = !p.inVault;
      if (!p.inVault) p.createdMs = getNowMs();
    });
  }

  function removePreparation(idx) {
    window.AppStore?.update(st => {
      if (Array.isArray(st.alchemicalPreps)) st.alchemicalPreps.splice(idx, 1);
    });
  }

  /**
   * SR5 p. 305: Full Potency i (Potency x 2) timmar, därefter -1 Potency per timme.
   * Vault of Ages (Forbidden Arcana) pausar förfallet medan preparationen ligger i valvet.
   */
  function evaluatePreparation(prep, currentMs) {
    const now = Number.isFinite(currentMs) ? currentMs : getNowMs();
    const basePot = Math.max(1, Number(prep?.potency ?? 1));
    const fullHours = basePot * 2;
    if (prep?.inVault) {
      return { elapsedHours: 0, fullHours, currentPotency: basePot, expired: false, inVault: true };
    }
    const createdMs = prep?.createdMs !== undefined && prep?.createdMs !== null ? Number(prep.createdMs) : now;
    const elapsedHours = Math.max(0, Math.floor((now - createdMs) / HOUR_MS));
    const decay = Math.max(0, elapsedHours - fullHours);
    const currentPotency = Math.max(0, basePot - decay);
    return {
      elapsedHours,
      fullHours,
      currentPotency,
      expired: currentPotency <= 0,
      inVault: false
    };
  }

  function setPrepField(key, val) {
    if (key === "inVault") prepDraft.inVault = Boolean(val);
    else if (key === "name" || key === "trigger") prepDraft[key] = String(val ?? "");
    else if (key === "force") prepDraft.force = Math.max(1, Math.min(24, parseInt(String(val), 10) || 1));
    else if (key === "potency") prepDraft.potency = Math.max(1, Math.min(18, parseInt(String(val), 10) || 1));
    window.AppStore?.update(() => {});
  }

  function addDraftPreparation() {
    const nm = (prepDraft.name || "").trim() || `Alchemical Prep (F${prepDraft.force})`;
    addPreparation({ name: nm, force: prepDraft.force, potency: prepDraft.potency, trigger: prepDraft.trigger, inVault: prepDraft.inVault });
    prepDraft.name = "";
  }

  function sendPrepToDowntime() {
    if (!window.SR5CampaignDowntime || typeof window.SR5CampaignDowntime.startBranchTest !== "function") return;
    const st = window.AppStore?.state || {};
    const sh = window.SR5Calculator ? window.SR5Calculator.compute(st) : {};
    const mag = Number(sh?.attrs?.MAG?.total ?? 0);
    const alchSkill = getSkillRating(st, "Alchemy");
    const eCtx = readEnchantContext(st);
    const pool = Math.max(1, mag + alchSkill + eCtx.powerFocus + eCtx.alchFocus + eCtx.bgcSigned + eCtx.extraMod);
    const nm = (prepDraft.name || "").trim() || `Alchemical Prep (F${prepDraft.force})`;
    const reward = {
      listKey: "alchemicalPreps",
      item: {
        name: nm,
        force: prepDraft.force,
        potency: prepDraft.potency,
        trigger: prepDraft.trigger,
        inVault: prepDraft.inVault,
        createdMs: getNowMs()
      }
    };
    window.SR5CampaignDowntime.startBranchTest("alchemy", `Craft Prep: ${nm}`, pool, prepDraft.force, "10 Minutes", `Alchemy + MAG | ${prepDraft.trigger}`, reward);
  }

  function setArtificeField(key, val) {
    if (key === "focusName" || key === "orTier") artificeDraft[key] = String(val ?? "");
    else if (key === "force") artificeDraft.force = Math.max(1, Math.min(12, parseInt(String(val), 10) || 1));
    window.AppStore?.update(() => {});
  }

  function craftFocus() {
    const fociList = getDbFoci();
    const fDef = fociList.find(f => f.name === artificeDraft.focusName) || fociList[0];
    if (!fDef || !window.AppStore) return;
    const force = Math.max(1, Math.min(12, Number(artificeDraft.force ?? 1)));
    const cost = window.SR5Formula ? window.SR5Formula.evalCost(fDef, { rating: force }) : 0;
    window.AppStore.update(st => {
      st.foci = Array.isArray(st.foci) ? st.foci : [];
      st.foci.push({
        id: fDef.id || `focus_${Date.now()}`,
        name: fDef.name,
        rating: force,
        force,
        bonded: false,
        crafted: true,
        cost
      });
    });
  }

  function sendFocusToDowntime() {
    const fociList = getDbFoci();
    const fDef = fociList.find(f => f.name === artificeDraft.focusName) || fociList[0];
    if (!fDef || !window.SR5CampaignDowntime || typeof window.SR5CampaignDowntime.startBranchTest !== "function") return;
    const st = window.AppStore?.state || {};
    const sh = window.SR5Calculator ? window.SR5Calculator.compute(st) : {};
    const mag = Number(sh?.attrs?.MAG?.total ?? 0);
    const artSkill = getSkillRating(st, "Artificing");
    const eCtx = readEnchantContext(st);
    const artPool = Math.max(1, mag + artSkill + eCtx.powerFocus + eCtx.artFocus + eCtx.bgcSigned + eCtx.extraMod);
    const force = Math.max(1, Math.min(12, Number(artificeDraft.force ?? 1)));
    const cost = window.SR5Formula ? window.SR5Formula.evalCost(fDef, { rating: force }) : 0;
    const reward = {
      listKey: "foci",
      item: {
        id: fDef.id || `focus_${Date.now()}`,
        name: fDef.name,
        rating: force,
        force,
        bonded: false,
        crafted: true,
        cost
      }
    };
    window.SR5CampaignDowntime.startBranchTest("alchemy", `Artifice ${fDef.name} (F${force})`, artPool, force * 2, "1 Day", `Artificing + MAG | ${force} Days in Lodge`, reward);
  }

  function sendFormulaResearchToDowntime() {
    const fociList = getDbFoci();
    const fDef = fociList.find(f => f.name === artificeDraft.focusName) || fociList[0];
    if (!fDef || !window.SR5CampaignDowntime || typeof window.SR5CampaignDowntime.startBranchTest !== "function") return;
    const st = window.AppStore?.state || {};
    const sh = window.SR5Calculator ? window.SR5Calculator.compute(st) : {};
    const mag = Number(sh?.attrs?.MAG?.total ?? 0);
    const arcSkill = getSkillRating(st, "Arcana");
    const force = Math.max(1, Math.min(12, Number(artificeDraft.force ?? 1)));
    window.SR5CampaignDowntime.startBranchTest("alchemy", `Research Formula: ${fDef.name} (F${force})`, Math.max(1, mag + arcSkill), force * force, "1 Day", `Arcana + MAG [Astral] (Force x Force)`);
  }

  function removeFocus(idx) {
    window.AppStore?.update(st => {
      if (Array.isArray(st.foci) && idx >= 0 && idx < st.foci.length) st.foci.splice(idx, 1);
    });
  }

  function setDisenchantField(key, val) {
    if (key === "mode") disenchantDraft.mode = String(val || "deactivate");
    else if (key === "force") disenchantDraft.force = Math.max(1, Math.min(24, parseInt(String(val), 10) || 1));
    else if (key === "ownerMag") disenchantDraft.ownerMag = Math.max(0, Math.min(18, parseInt(String(val), 10) || 0));
    window.AppStore?.update(() => {});
  }

  function setRefineField(key, val) {
    if (key === "target" || key === "quality") refineDraft[key] = String(val ?? "");
    else if (key === "batches") refineDraft.batches = Math.max(1, Math.min(20, parseInt(String(val), 10) || 1));
    window.AppStore?.update(() => {});
  }

  function sendRefiningToDowntime() {
    if (!window.SR5CampaignDowntime || typeof window.SR5CampaignDowntime.startBranchTest !== "function") return;
    const st = window.AppStore?.state || {};
    const sh = window.SR5Calculator ? window.SR5Calculator.compute(st) : {};
    const mag = Number(sh?.attrs?.MAG?.total ?? 0);
    const alchSkill = getSkillRating(st, "Alchemy");
    const eCtx = readEnchantContext(st);
    const pool = Math.max(1, mag + alchSkill + eCtx.powerFocus + eCtx.alchFocus + eCtx.bgcSigned + eCtx.extraMod);
    const isRad = refineDraft.target === "radical";
    const thresh = isRad ? 16 : 8;
    const label = `Refine ${refineDraft.batches}x ${isRad ? "Radical" : "Refined"} Reagent`;
    window.SR5CampaignDowntime.startBranchTest("alchemy", label, pool, thresh, "1 Day", `Alchemy + MAG | ${refineDraft.batches * 10} input drams`);
  }

  function computeSpiritStats(opts) {
    const o = opts || {};
    const f = Math.max(1, Math.min(18, parseInt(String(o.force ?? 6), 10) || 6));
    const tplMap = getSpiritTemplatesMap();
    const tpl = tplMap[o.spiritType] || tplMap.Fire || { BOD: 0, AGI: 0, REA: 0, STR: 0, WIL: 0, LOG: 0, INT: 0, CHA: 0 };
    const attributes = {};
    for (const [k, delta] of Object.entries(tpl)) {
      attributes[k] = Math.max(1, f + delta);
    }
    const mag = Math.max(0, Number(o.mag ?? 0));
    const summoningPool = mag + Number(o.summoningSkill ?? 0);
    const bindingPool = mag + Number(o.bindingSkill ?? 0);
    return {
      spiritType: o.spiritType || "Fire",
      force: f,
      attributes,
      optionalPowerSlots: Math.floor(f / 3),
      summoningPool,
      bindingPool,
      drainType: f > mag ? "P" : "S",
      drainFormula: `2 x Spirit Hits (min 2)${f > mag ? "P" : "S"}`
    };
  }

  function setSummonField(key, val) {
    if (key === "force") summonUi.force = Math.max(1, Math.min(18, parseInt(String(val), 10) || 1));
    else if (key === "spiritType") summonUi.spiritType = String(val || "Fire");
    window.AppStore?.update(() => {});
  }

  function renderArcaneSchematicSvg(title, centerLines, footerLeft, footerRight) {
    return `
      <div class="w-full rounded overflow-hidden" style="background: radial-gradient(circle at 50% 45%, rgba(30,36,46,0.95), rgba(14,17,23,0.98)); border: 1px solid var(--md-outline-variant);">
        <svg viewBox="0 0 920 200" class="w-full h-auto block select-none" role="img" aria-label="${escAttr(title)}">
          <defs>
            <pattern id="arcane-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(122,212,230,0.06)" stroke-width="1" />
            </pattern>
          </defs>
          <rect width="920" height="200" fill="url(#arcane-grid)" />
          <path d="M 12 28 L 12 12 L 28 12 M 892 12 L 908 12 L 908 28 M 12 172 L 12 188 L 28 188 M 892 188 L 908 188 L 908 172" fill="none" stroke="#656d7a" stroke-width="1.5" />
          <!-- Left Arcane Sigil Circle -->
          <circle cx="135" cy="98" r="50" fill="rgba(122,212,230,0.06)" stroke="#7ad4e6" stroke-width="1.8" />
          <polygon points="135,54 173,120 97,120" fill="none" stroke="#FF9442" stroke-width="1.5" />
          <polygon points="135,142 173,76 97,76" fill="none" stroke="#7ad4e6" stroke-width="1.2" stroke-dasharray="5 3" />
          <!-- Right Telesma / Crystal -->
          <polygon points="785,48 820,98 785,148 750,98" fill="rgba(255,148,66,0.08)" stroke="#FF9442" stroke-width="1.8" />
          <circle cx="785" cy="98" r="14" fill="none" stroke="#7ad4e6" stroke-width="1.3" />
          <line x1="195" y1="98" x2="255" y2="98" stroke="#656d7a" stroke-width="1.2" stroke-dasharray="4 4" />
          <line x1="665" y1="98" x2="735" y2="98" stroke="#656d7a" stroke-width="1.2" stroke-dasharray="4 4" />
          <text x="460" y="40" text-anchor="middle" fill="#7ad4e6" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700">${esc(title)}</text>
          ${centerLines}
          <text x="24" y="182" fill="#8b95a5" font-family="JetBrains Mono, monospace" font-size="10">${esc(footerLeft)}</text>
          <text x="896" y="182" text-anchor="end" fill="#656d7a" font-family="JetBrains Mono, monospace" font-size="10">${esc(footerRight)}</text>
        </svg>
      </div>
    `;
  }

  function renderPanel(state, sheet) {
    const st = state || {};
    const trad = st.tradition || sheet?.magic?.tradition || "Hermetic";
    const spirits = getTraditionSpirits(trad);
    if (!spirits.includes(summonUi.spiritType)) summonUi.spiritType = spirits[0];
    const mag = Number(sheet?.attrs?.MAG?.total ?? 0);
    const eCtx = readEnchantContext(st);
    const alchemySkill = getSkillRating(st, "Alchemy");
    const artificingSkill = getSkillRating(st, "Artificing");
    const disenchantingSkill = getSkillRating(st, "Disenchanting");
    const arcanaSkill = getSkillRating(st, "Arcana");

    const alchPool = Math.max(0, mag + alchemySkill + eCtx.powerFocus + eCtx.alchFocus + eCtx.bgcSigned + eCtx.extraMod);
    const artPool = Math.max(0, mag + artificingSkill + eCtx.powerFocus + eCtx.artFocus + eCtx.bgcSigned + eCtx.extraMod);
    const disPool = Math.max(0, mag + disenchantingSkill + eCtx.powerFocus + eCtx.disFocus + eCtx.bgcSigned + eCtx.extraMod);
    const arcanaPool = Math.max(0, mag + arcanaSkill);

    const reagentGrades = getReagentGrades();
    const selReagGrade = reagentGrades.find(g => g.code === enchantMods.reagentGrade) || reagentGrades[0] || { code: "raw", name: "Raw Reagents", limitBonus: 1, orPerDram: 0, drainNote: "" };
    const radOrReduction = eCtx.reagents > 0 ? (eCtx.reagents * Number(selReagGrade.orPerDram ?? 0)) : 0;
    const totalOrReduction = eCtx.exoticTelesma + radOrReduction;
    const formatLimit = (baseForce) => {
      if (eCtx.reagents <= 0) return `${baseForce} (Force)`;
      if (selReagGrade.code === "radical") return "Unlimited (Radical)";
      if (selReagGrade.code === "refined") return `${eCtx.reagents + 5} (Refined)`;
      return `${eCtx.reagents} (Reagents)`;
    };

    const modStripHtml = `
      <details class="swn-hud-fold" data-fold-id="ws-enchant-mods">
        <summary class="swn-hud-fold-sum">
          <span class="swn-fold-left">
            <span class="swn-fold-chevron">&gt;</span>
            <span>Enchanting Modifiers (Foci, BGC, Lodge &amp; Reagents)</span>
            ${eCtx.powerFocus > 0 ? `<span class="md-badge-primary px-2 py-0.5 text-[10px] mono font-bold">Power +${eCtx.powerFocus}</span>` : ""}
            <span class="${eCtx.lodgeForce > 0 ? "md-badge-primary" : "md-badge-secondary"} px-2 py-0.5 text-[10px] mono">Lodge: ${eCtx.lodgeForce > 0 ? `F${eCtx.lodgeForce}` : "None"}</span>
          </span>
          <span class="md-body-sm mono text-[11px]">BGC ${eCtx.bgcSigned} | ${esc(selReagGrade.name)}</span>
        </summary>
        <div class="swn-fold-body space-y-2 text-xs mono">
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 items-end">
            <label class="space-y-1">
              <span class="md-overline block text-[10px]">Background Count</span>
              <input type="number" min="0" max="20" value="${eCtx.bgcVal}" onchange="SR5MagicWorkshop.setEnchantMod('bgc', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" />
            </label>
            <label class="flex items-center gap-1.5 pb-1.5 cursor-pointer">
              <input type="checkbox" ${enchantMods.bgcAspected ? "checked" : ""} onchange="SR5MagicWorkshop.setEnchantMod('bgcAspected', this.checked)" />
              <span>Aspected (+BGC)</span>
            </label>
            <label class="space-y-1">
              <span class="md-overline block text-[10px]">Reagents (Drams)</span>
              <input type="number" min="0" max="50" value="${eCtx.reagents}" onchange="SR5MagicWorkshop.setEnchantMod('reagents', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" />
            </label>
            <label class="space-y-1">
              <span class="md-overline block text-[10px]">Reagent Grade</span>
              <select onchange="SR5MagicWorkshop.setEnchantMod('reagentGrade', this.value)" class="md-select w-full py-1 text-xs">
                ${reagentGrades.map(g => `<option value="${esc(g.code)}" ${selReagGrade.code === g.code ? "selected" : ""}>${esc(g.name)}</option>`).join("")}
              </select>
            </label>
            <label class="space-y-1">
              <span class="md-overline block text-[10px]">Exotic Telesma (-OR)</span>
              <input type="number" min="0" max="4" value="${eCtx.exoticTelesma}" onchange="SR5MagicWorkshop.setEnchantMod('exoticTelesma', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" />
            </label>
            <label class="space-y-1">
              <span class="md-overline block text-[10px]">Mentor / Misc Mod</span>
              <input type="number" min="-12" max="12" value="${eCtx.extraMod}" onchange="SR5MagicWorkshop.setEnchantMod('extraMod', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" />
            </label>
          </div>
          ${selReagGrade.drainNote ? `<div class="md-body-sm text-[11px]"><b>${esc(selReagGrade.name)}:</b> ${esc(selReagGrade.drainNote)}</div>` : ""}
        </div>
      </details>
    `;

    const modeTabsHtml = `
      <div class="flex flex-wrap items-center gap-1.5">
        ${[
          { id: "alchemy",       label: "Alchemy & Vault" },
          { id: "artificing",    label: "Artificing (Foci)" },
          { id: "disenchanting", label: "Disenchanting & Refining" }
        ].map(t => `
          <button type="button" onclick="SR5MagicWorkshop.setSubMode('${t.id}')" class="md-chip py-1 px-3 text-xs ${subMode === t.id ? "selected" : ""}">
            ${esc(t.label)}
          </button>
        `).join("")}
      </div>
    `;

    let bodyHtml = "";

    if (subMode === "artificing") {
      const dbFoci = getDbFoci();
      if (!artificeDraft.focusName && dbFoci.length > 0) artificeDraft.focusName = dbFoci[0].name;
      const selFocus = dbFoci.find(f => f.name === artificeDraft.focusName) || dbFoci[0] || null;
      const maxFocusForce = mag > 0 ? mag : 12;
      const artForce = Math.max(1, Math.min(12, Number(artificeDraft.force ?? 1)));
      const overMagWarn = mag > 0 && artForce > mag;
      const focusRetail = (selFocus && window.SR5Formula) ? window.SR5Formula.evalCost(selFocus, { rating: artForce }) : 0;
      const formulaCost = Math.round(focusRetail * 0.25);
      const orTiers = getObjectResistanceTiers();
      const selOr = orTiers.find(o => o.code === artificeDraft.orTier) || orTiers[0] || { code: "natural", name: "Natural Objects", dice: 3 };
      const effOr = Math.max(0, Number(selOr.dice ?? 3) - totalOrReduction);
      const oppPool = artForce + effOr;
      const artLimit = formatLimit(artForce);
      const artDrainType = artForce > mag ? "P" : "S";
      const lodgeOk = eCtx.lodgeForce >= artForce;

      const centerSvg = `
        <text x="460" y="72" text-anchor="middle" fill="#e2e8f0" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700">${esc(selFocus?.name || "Select Focus Formula")} (FORCE ${artForce})</text>
        <text x="460" y="98" text-anchor="middle" fill="#7ad4e6" font-family="JetBrains Mono, monospace" font-size="11">INVOKE: ${artPool}d6 [LIMIT ${esc(artLimit)}] vs ${oppPool}d6 (F${artForce} + OR ${effOr})</text>
        <text x="460" y="124" text-anchor="middle" fill="#FF9442" font-family="JetBrains Mono, monospace" font-size="11">LODGE: ${artForce} DAYS | DRAIN: ${artForce} + 2/OPP HIT (${artDrainType}) | SEAL: ACTUAL FORCE KARMA</text>
        <text x="460" y="148" text-anchor="middle" fill="#94a3b8" font-family="JetBrains Mono, monospace" font-size="10">NO EDGE ON INVOKE | CRIT GLITCH: -1 ESSENCE | FORMULA RESEARCH: ${arcanaPool}d6 (THRESH ${artForce * artForce})</text>
      `;

      bodyHtml = `
        <div class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            ${modeTabsHtml}
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="md-badge-primary px-2.5 py-0.5 font-bold">Artificing Pool: ${artPool}d6</span>
              <span class="${lodgeOk ? "md-badge-primary" : "md-badge-error"} px-2 py-0.5 font-bold">${lodgeOk ? `Lodge F${eCtx.lodgeForce} OK` : `Needs Lodge F${artForce}+`}</span>
            </div>
          </div>

          ${renderArcaneSchematicSvg("ARTIFICING // FOCUS CRAFTING SCHEMATIC", centerSvg, `FORMULA ~${formulaCost.toLocaleString()}¥ | RETAIL ${focusRetail.toLocaleString()}¥`, `MIN ${artForce} DRAMS REAGENTS`)}

          ${overMagWarn ? `<div class="md-badge-error px-3 py-1.5 rounded text-xs font-bold">Focus Formula Force (F${artForce}) cannot exceed your Magic Rating (MAG ${mag}).</div>` : ""}

          <div class="grid grid-cols-1 lg:grid-cols-3 gap-3">
            <div class="md-card-inner p-3.5 space-y-2.5">
              <div class="flex items-center justify-between border-b md-divider pb-1.5">
                <span class="md-overline">1. Focus Formula (${dbFoci.length} DB)</span>
                <span class="md-badge-secondary px-1.5 py-0.5 text-[10px]">Max F${maxFocusForce}</span>
              </div>
              <select onchange="SR5MagicWorkshop.setArtificeField('focusName', this.value)" class="md-select w-full text-xs">
                ${dbFoci.map(f => `<option value="${escAttr(f.name)}" ${selFocus?.name === f.name ? "selected" : ""}>${esc(f.name)}</option>`).join("")}
              </select>
              <div class="flex items-center justify-between gap-2">
                <span>Formula Force:</span>
                <input type="number" min="1" max="12" value="${artForce}" onchange="SR5MagicWorkshop.setArtificeField('force', this.value)" class="md-input w-16 py-0.5 text-center font-bold text-xs" />
              </div>
              <button type="button" onclick="SR5MagicWorkshop.sendFormulaResearchToDowntime()" class="md-btn-outlined py-1 px-2.5 text-xs w-full">
                + Research Formula (Arcana ${arcanaPool}d6, T:${artForce * artForce})
              </button>
            </div>

            <div class="md-card-inner p-3.5 space-y-2.5">
              <div class="flex items-center justify-between border-b md-divider pb-1.5">
                <span class="md-overline">2. Telesma &amp; Object Resistance</span>
                <span class="md-badge-tertiary px-1.5 py-0.5 text-[10px]">OR ${effOr}d6</span>
              </div>
              <select onchange="SR5MagicWorkshop.setArtificeField('orTier', this.value)" class="md-select w-full text-xs">
                ${orTiers.map(o => `<option value="${escAttr(o.code)}" ${selOr.code === o.code ? "selected" : ""}>${esc(o.name)} (${o.dice}d6)</option>`).join("")}
              </select>
              <div class="md-body-sm text-[11px]">
                Base OR: <b>${selOr.dice}d6</b>${totalOrReduction > 0 ? ` &minus; <b>${totalOrReduction}</b> (Telesma/Radical)` : ""} = <b>${effOr}d6</b>
              </div>
            </div>

            <div class="md-card-inner p-3.5 space-y-2.5 flex flex-col justify-between">
              <div class="space-y-1">
                <div class="flex items-center justify-between border-b md-divider pb-1.5">
                  <span class="md-overline">3. Invoke &amp; Seal</span>
                  <span class="md-badge-primary px-1.5 py-0.5 text-[10px]">${artForce} Days</span>
                </div>
                <div class="md-body-sm text-[11px]">Retail: <b>${focusRetail.toLocaleString()}&yen;</b> | Formula: ~<b>${formulaCost.toLocaleString()}&yen;</b></div>
              </div>
              <div class="flex flex-wrap gap-1.5 pt-1">
                <button type="button" onclick="SR5MagicWorkshop.craftFocus()" class="md-btn-filled py-1.5 px-2.5 text-xs flex-1">+ Craft Focus</button>
                <button type="button" onclick="SR5MagicWorkshop.sendFocusToDowntime()" class="md-btn-tonal py-1.5 px-2.5 text-xs flex-1">+ Send to Downtime</button>
              </div>
            </div>
          </div>

          ${Array.isArray(st.foci) && st.foci.length ? `
            <div class="space-y-1.5 pt-2 border-t md-divider">
              <span class="md-overline block text-[10px]">Owned &amp; Crafted Foci (${st.foci.length})</span>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                ${st.foci.map((f, fIdx) => `
                  <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2">
                    <span class="truncate"><b>${esc(f.name || "Focus")}</b> (F${Number(f.force ?? f.rating ?? 1)})${f.bonded === false ? " &bull; Unbonded" : ""}</span>
                    <button type="button" onclick="SR5MagicWorkshop.removeFocus(${fIdx})" class="md-icon-btn w-5 h-5 text-xs shrink-0" title="Remove focus">&times;</button>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}
        </div>
      `;
    } else if (subMode === "disenchanting") {
      const disForce = Math.max(1, Math.min(24, Number(disenchantDraft.force ?? 4)));
      const ownerMag = Math.max(0, Math.min(18, Number(disenchantDraft.ownerMag ?? 4)));
      const maxDisForce = mag > 0 ? mag * 2 : 24;
      const impossible = mag > 0 && disForce > maxDisForce;
      const disDrainType = disForce > mag ? "P" : "S";
      const oppDice = disenchantDraft.mode === "breakdown" ? (disForce + ownerMag) : (disForce + ownerMag);
      const modeDesc = disenchantDraft.mode === "deactivate"
        ? "Line of Sight: Opposed test deactivates Focus if you score net hits."
        : (disenchantDraft.mode === "breakdown"
          ? `Touch (${disForce}h): Destroys Focus; roll Alchemy + MAG (${alchPool}d6) to harvest up to 1/3 creation reagents.`
          : "Touch (Complex Action): Reduces Preparation Potency by net hits.");

      const reqQuals = getReagentQualities();
      const selQual = reqQuals.find(q => q.code === refineDraft.quality) || reqQuals[3] || { code: "baseline", name: "Baseline", cost: 50, timeMult: 1.0 };
      const isRad = refineDraft.target === "radical";
      const inDrams = Number(refineDraft.batches ?? 1) * 10;
      const rawRefCost = Math.round(inDrams * Number(selQual.cost ?? 50) * (isRad ? 5 : 1));
      const baseDays = isRad ? 4 : 1;
      const effDays = Math.max(0.5, Number((baseDays * Number(selQual.timeMult ?? 1)).toFixed(2)));

      const centerSvg = `
        <text x="460" y="72" text-anchor="middle" fill="#e2e8f0" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700">DISENCHANTING (${disPool}d6) &amp; REAGENT REFINING (${alchPool}d6)</text>
        <text x="460" y="98" text-anchor="middle" fill="#7ad4e6" font-family="JetBrains Mono, monospace" font-size="11">TARGET F${disForce} | OPPOSED: ${oppDice}d6 | DRAIN: 1${disDrainType}/OPP HIT</text>
        <text x="460" y="124" text-anchor="middle" fill="#FF9442" font-family="JetBrains Mono, monospace" font-size="11">REFINING: ${inDrams} ${isRad ? "REFINED" : "RAW"} &rarr; ${refineDraft.batches} ${isRad ? "RADICAL" : "REFINED"} (${effDays}d | ~${rawRefCost.toLocaleString()}¥)</text>
      `;

      bodyHtml = `
        <div class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            ${modeTabsHtml}
            <span class="md-badge-primary px-2.5 py-0.5 font-bold">Disenchant ${disPool}d6 | Refine ${alchPool}d6</span>
          </div>

          ${renderArcaneSchematicSvg("DISENCHANTING & REAGENT REFINING HUD", centerSvg, `MAX DISENCHANT TARGET: F${maxDisForce} (2x MAG)`, `QUALITY: ${selQual.code.toUpperCase()}`)}

          ${impossible ? `<div class="md-badge-error px-3 py-1.5 rounded text-xs font-bold">Target Force (F${disForce}) exceeds 2x Magic (${maxDisForce}) — cannot attempt disenchantment.</div>` : ""}

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div class="md-card-inner p-3.5 space-y-2.5">
              <div class="flex items-center justify-between border-b md-divider pb-1.5">
                <span class="md-overline">1. Disenchanting &amp; Disjoining</span>
                <span class="md-badge-primary px-1.5 py-0.5 text-[10px]">${disPool}d6 [Astral]</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <label class="space-y-1">
                  <span class="md-overline block text-[10px]">Action</span>
                  <select onchange="SR5MagicWorkshop.setDisenchantField('mode', this.value)" class="md-select w-full py-1 text-xs">
                    <option value="deactivate" ${disenchantDraft.mode === "deactivate" ? "selected" : ""}>Deactivate Focus</option>
                    <option value="breakdown" ${disenchantDraft.mode === "breakdown" ? "selected" : ""}>Break Down Focus</option>
                    <option value="disjoin" ${disenchantDraft.mode === "disjoin" ? "selected" : ""}>Disjoin Prep</option>
                  </select>
                </label>
                <label class="space-y-1">
                  <span class="md-overline block text-[10px]">Target Force</span>
                  <input type="number" min="1" max="24" value="${disForce}" onchange="SR5MagicWorkshop.setDisenchantField('force', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" />
                </label>
                <label class="space-y-1">
                  <span class="md-overline block text-[10px]">Owner / Creator MAG</span>
                  <input type="number" min="0" max="18" value="${ownerMag}" onchange="SR5MagicWorkshop.setDisenchantField('ownerMag', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" />
                </label>
              </div>
              <div class="md-body-sm text-[11px]">${esc(modeDesc)}</div>
            </div>

            <div class="md-card-inner p-3.5 space-y-2.5 flex flex-col justify-between">
              <div class="space-y-2">
                <div class="flex items-center justify-between border-b md-divider pb-1.5">
                  <span class="md-overline">2. Reagent Refining (10:1)</span>
                  <span class="md-badge-tertiary px-1.5 py-0.5 text-[10px]">${effDays}d / batch</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label class="space-y-1">
                    <span class="md-overline block text-[10px]">Target Grade</span>
                    <select onchange="SR5MagicWorkshop.setRefineField('target', this.value)" class="md-select w-full py-1 text-xs">
                      <option value="refined" ${refineDraft.target === "refined" ? "selected" : ""}>Refined (10 Raw)</option>
                      <option value="radical" ${refineDraft.target === "radical" ? "selected" : ""}>Radical (10 Ref)</option>
                    </select>
                  </label>
                  <label class="space-y-1">
                    <span class="md-overline block text-[10px]">Reagent Quality</span>
                    <select onchange="SR5MagicWorkshop.setRefineField('quality', this.value)" class="md-select w-full py-1 text-xs">
                      ${reqQuals.map(q => `<option value="${escAttr(q.code)}" ${selQual.code === q.code ? "selected" : ""}>${esc(q.name)}</option>`).join("")}
                    </select>
                  </label>
                  <label class="space-y-1">
                    <span class="md-overline block text-[10px]">Batches</span>
                    <input type="number" min="1" max="20" value="${refineDraft.batches}" onchange="SR5MagicWorkshop.setRefineField('batches', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" />
                  </label>
                </div>
              </div>
              <button type="button" onclick="SR5MagicWorkshop.sendRefiningToDowntime()" class="md-btn-tonal py-1.5 px-3 text-xs w-full">
                + Send Refining to Downtime (${inDrams} &rarr; ${refineDraft.batches})
              </button>
            </div>
          </div>
        </div>
      `;
    } else {
      // === ALCHEMY & VAULT (DEFAULT) ===
      const preps = Array.isArray(st.alchemicalPreps) ? st.alchemicalPreps : [];
      const nowMs = getNowMs();
      const knownSpells = Array.isArray(st.spells) ? st.spells : [];
      const dbCompounds = getDbAlchCompounds();
      const triggerDrainMod = prepDraft.trigger === "Contact" ? 1 : 2;
      const alchLimit = formatLimit(prepDraft.force);
      const maxPrepForce = mag > 0 ? mag * 2 : 24;
      const overMaxPrep = mag > 0 && prepDraft.force > maxPrepForce;
      const vaultCount = preps.filter(p => p && p.inVault).length;
      const vaultCap = Math.max(2, mag * 2);

      const centerSvg = `
        <text x="460" y="72" text-anchor="middle" fill="#e2e8f0" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700">${esc((prepDraft.name || "").trim() || `ALCHEMICAL PREPARATION (FORCE ${prepDraft.force})`)}</text>
        <text x="460" y="98" text-anchor="middle" fill="#7ad4e6" font-family="JetBrains Mono, monospace" font-size="11">TEST: ${alchPool}d6 [LIMIT ${esc(alchLimit)}] vs ${prepDraft.force}d6 | TIME: ${prepDraft.force} MIN</text>
        <text x="460" y="124" text-anchor="middle" fill="#FF9442" font-family="JetBrains Mono, monospace" font-size="11">TRIGGER: ${esc(prepDraft.trigger.toUpperCase())} (+${triggerDrainMod} DRAIN) | FULL POTENCY: ${prepDraft.potency * 2}H (${prepDraft.inVault ? "VAULT PAUSED" : "DECAYING"})</text>
      `;

      bodyHtml = `
        <div class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            ${modeTabsHtml}
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="md-badge-primary px-2.5 py-0.5 font-bold">Alchemy Pool: ${alchPool}d6 [Limit ${alchLimit}]</span>
              <span class="md-badge-secondary px-2 py-0.5">Vault: ${vaultCount}/${vaultCap}</span>
            </div>
          </div>

          ${renderArcaneSchematicSvg("ALCHEMY // PREPARATION & VAULT SCHEMATIC", centerSvg, `MAX FORCE: F${maxPrepForce} (2x MAG)`, `PHYSICAL DRAIN IF HITS > MAG ${mag}`)}

          ${overMaxPrep ? `<div class="md-badge-error px-3 py-1.5 rounded text-xs font-bold">Preparation Force (F${prepDraft.force}) exceeds 2x Magic (${maxPrepForce}).</div>` : ""}

          <div class="grid grid-cols-1 lg:grid-cols-3 gap-3">
            <div class="md-card-inner p-3.5 space-y-2.5">
              <div class="flex items-center justify-between border-b md-divider pb-1.5">
                <span class="md-overline">1. Spell / Compound &amp; Force</span>
                <span class="md-badge-secondary px-1.5 py-0.5 text-[10px]">${prepDraft.force} min</span>
              </div>
              <input type="text" list="swn-alch-spells" value="${esc(prepDraft.name)}" onchange="SR5MagicWorkshop.setPrepField('name', this.value)"
                placeholder="Spell or DB compound..." class="md-input w-full py-1 text-xs" />
              <datalist id="swn-alch-spells">
                ${knownSpells.map(sp => `<option value="${esc(typeof sp === "object" ? sp.name : sp)}"></option>`).join("")}
                ${dbCompounds.map(c => `<option value="${esc(c.name)}"></option>`).join("")}
              </datalist>
              <div class="grid grid-cols-2 gap-2">
                <label class="space-y-1">
                  <span class="md-overline block text-[10px]">Force (1-${maxPrepForce})</span>
                  <input type="number" min="1" max="24" value="${prepDraft.force}" onchange="SR5MagicWorkshop.setPrepField('force', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" />
                </label>
                <label class="space-y-1">
                  <span class="md-overline block text-[10px]">Net Hits (Potency)</span>
                  <input type="number" min="1" max="18" value="${prepDraft.potency}" onchange="SR5MagicWorkshop.setPrepField('potency', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" />
                </label>
              </div>
            </div>

            <div class="md-card-inner p-3.5 space-y-2.5">
              <div class="flex items-center justify-between border-b md-divider pb-1.5">
                <span class="md-overline">2. Lynchpin Trigger &amp; Vault</span>
                <span class="md-badge-tertiary px-1.5 py-0.5 text-[10px]">+${triggerDrainMod} Drain</span>
              </div>
              <select onchange="SR5MagicWorkshop.setPrepField('trigger', this.value)" class="md-select w-full text-xs">
                ${["Contact", "Command", "Time"].map(tr => `<option value="${tr}" ${prepDraft.trigger === tr ? "selected" : ""}>${tr} Trigger (+${tr === "Contact" ? 1 : 2} Drain)</option>`).join("")}
              </select>
              <label class="flex items-center gap-2 pt-1 cursor-pointer">
                <input type="checkbox" ${prepDraft.inVault ? "checked" : ""} onchange="SR5MagicWorkshop.setPrepField('inVault', this.checked)" />
                <span>Store in Vault of Ages (pauses decay)</span>
              </label>
            </div>

            <div class="md-card-inner p-3.5 space-y-2.5 flex flex-col justify-between">
              <div class="space-y-1">
                <div class="flex items-center justify-between border-b md-divider pb-1.5">
                  <span class="md-overline">3. Craft &amp; Export</span>
                  <span class="md-badge-primary px-1.5 py-0.5 text-[10px]">${prepDraft.potency * 2}h Full</span>
                </div>
                <div class="md-body-sm text-[11px]">Full potency for <b>${prepDraft.potency * 2}h</b>, then &minus;1/hr unless stored in Vault of Ages.</div>
              </div>
              <div class="flex flex-wrap gap-1.5 pt-1">
                <button type="button" onclick="SR5MagicWorkshop.addDraftPreparation()" class="md-btn-filled py-1.5 px-2.5 text-xs flex-1">+ Craft Prep</button>
                <button type="button" onclick="SR5MagicWorkshop.sendPrepToDowntime()" class="md-btn-tonal py-1.5 px-2.5 text-xs flex-1">+ Send to Downtime</button>
              </div>
            </div>
          </div>

          <div class="space-y-2 pt-2 border-t md-divider">
            <span class="md-overline block text-[10px]">Active Preparations &amp; Vault (${preps.length})</span>
            ${preps.length ? preps.map((p, idx) => {
              const ev = evaluatePreparation(p, nowMs);
              return `
                <div class="md-card-inner p-2.5 rounded-lg flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <b>${esc(p.name)}</b> (F${p.force}, ${esc(p.trigger)})
                    <span class="${ev.expired ? "md-badge-error" : (ev.inVault ? "md-badge-tertiary" : "md-badge-primary")} px-1.5 py-0.5 ml-1 text-[10px] font-bold">
                      ${ev.expired ? "EXPIRED" : (ev.inVault ? `VAULT PAUSED (Pot ${ev.currentPotency})` : `Potency ${ev.currentPotency}/${p.potency}`)}
                    </span>
                    ${!ev.inVault ? `<span class="md-body-sm ml-1">(${ev.elapsedHours}h elapsed / ${ev.fullHours}h full)</span>` : ""}
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    <button type="button" onclick="SR5MagicWorkshop.togglePrepVault(${idx})" class="md-btn-outlined py-0.5 px-2 text-[10px]">${p.inVault ? "Take Out" : "Put in Vault"}</button>
                    <button aria-label="Remove" type="button" onclick="SR5MagicWorkshop.removePreparation(${idx})" class="md-icon-btn w-5 h-5 text-xs">&times;</button>
                  </div>
                </div>
              `;
            }).join("") : '<div class="md-body-sm">No active alchemical preparations logged against the campaign clock.</div>'}
          </div>
        </div>
      `;
    }

    return `
      <div class="space-y-4 text-xs mono">
        ${modStripHtml}
        ${bodyHtml}
      </div>
    `;
  }

  /**
   * Play Mode-vy: endast Spirit Summoning + aktiva Alchemical Preparations (potensavklingning & Vault).
   * Crafting/Artificing/Disenchanting hör hemma i Workshop -> Enchanting & Alchemy.
   */
  function renderPlayPanel(state, sheet) {
    const st = state || {};
    const mag = Number(sheet?.attrs?.MAG?.total ?? st.attributes?.MAG ?? 0);
    const trad = st.tradition || st.magicTradition || "Hermetic";
    const spirits = getTraditionSpirits(trad);
    if (!spirits.includes(summonUi.spiritType)) summonUi.spiritType = spirits[0] || "Fire";

    const stat = computeSpiritStats({
      tradition: trad,
      spiritType: summonUi.spiritType,
      force: summonUi.force,
      mag,
      summoningSkill: getSkillRating(st, "Summoning"),
      bindingSkill: getSkillRating(st, "Binding")
    });

    const preps = Array.isArray(st.alchemicalPreps) ? st.alchemicalPreps : [];
    const nowMs = getNowMs();

    const centerSvg = `
      <text x="460" y="72" text-anchor="middle" fill="#e2e8f0" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700">SPIRIT OF ${esc(stat.spiritType.toUpperCase())} (FORCE ${stat.force} | ${esc(trad.toUpperCase())})</text>
      <text x="460" y="98" text-anchor="middle" fill="#7ad4e6" font-family="JetBrains Mono, monospace" font-size="11">BOD ${stat.attributes.BOD} | AGI ${stat.attributes.AGI} | REA ${stat.attributes.REA} | STR ${stat.attributes.STR} | WIL ${stat.attributes.WIL} | LOG ${stat.attributes.LOG} | INT ${stat.attributes.INT} | CHA ${stat.attributes.CHA}</text>
      <text x="460" y="124" text-anchor="middle" fill="#FF9442" font-family="JetBrains Mono, monospace" font-size="11">SUMMON ${stat.summoningPool}d6 | BIND ${stat.bindingPool}d6 | OPTIONAL POWERS: ${stat.optionalPowerSlots} | DRAIN ${esc(stat.drainFormula)}</text>
    `;

    return `
      <div class="space-y-4 text-xs mono">
        <div class="space-y-3">
          ${renderArcaneSchematicSvg("TRADITION SPIRIT SUMMONING HUD", centerSvg, `TRADITION: ${trad.toUpperCase()}`, `DRAIN ${stat.drainFormula}`)}
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              <select onchange="SR5MagicWorkshop.setSummonField('spiritType', this.value)" class="md-select py-1 text-xs">
                ${spirits.map(sp => `<option value="${esc(sp)}" ${summonUi.spiritType === sp ? "selected" : ""}>Spirit of ${esc(sp)}</option>`).join("")}
              </select>
              <label class="flex items-center gap-1">
                <span>Force:</span>
                <input type="number" min="1" max="18" value="${stat.force}" onchange="SR5MagicWorkshop.setSummonField('force', this.value)" class="md-input w-14 py-1 text-center font-bold" />
              </label>
              <span class="md-badge-primary px-2 py-1">Summon ${stat.summoningPool}d6</span>
              <span class="md-badge-secondary px-2 py-1">Bind ${stat.bindingPool}d6</span>
              <span class="md-badge-error px-2 py-1">Drain ${stat.drainFormula}</span>
            </div>
            <button type="button" onclick="if(window.SR5WorkshopView) SR5WorkshopView.setTab('alchemy'); AppStore.setView('workshop');" class="md-btn-outlined py-1 px-2.5 text-[11px]">
              Enchanting Workshop &rarr;
            </button>
          </div>
        </div>

        <div class="space-y-2 pt-2 border-t md-divider">
          <span class="md-overline block text-[10px]">Active Alchemical Preparations (${preps.length})</span>
          ${preps.length ? preps.map((p, idx) => {
            const ev = evaluatePreparation(p, nowMs);
            return `
              <div class="md-card-inner p-2.5 rounded-lg flex flex-wrap items-center justify-between gap-2">
                <div>
                  <b>${esc(p.name)}</b> (F${p.force}, ${esc(p.trigger)})
                  <span class="${ev.expired ? "md-badge-error" : (ev.inVault ? "md-badge-tertiary" : "md-badge-primary")} px-1.5 py-0.5 ml-1 text-[10px] font-bold">
                    ${ev.expired ? "EXPIRED" : (ev.inVault ? `VAULT PAUSED (Pot ${ev.currentPotency})` : `Potency ${ev.currentPotency}/${p.potency}`)}
                  </span>
                  ${!ev.inVault ? `<span class="md-body-sm ml-1">(${ev.elapsedHours}h elapsed / ${ev.fullHours}h full)</span>` : ""}
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" onclick="SR5MagicWorkshop.togglePrepVault(${idx})" class="md-btn-outlined py-0.5 px-2 text-[10px]">${p.inVault ? "Take Out" : "Put in Vault"}</button>
                  <button aria-label="Remove" type="button" onclick="SR5MagicWorkshop.removePreparation(${idx})" class="md-icon-btn w-5 h-5 text-xs">&times;</button>
                </div>
              </div>
            `;
          }).join("") : '<div class="md-body-sm">No active preparations. Craft preparations in Workshop &rarr; Enchanting &amp; Alchemy.</div>'}
        </div>
      </div>
    `;
  }

  return {
    get TRADITION_SPIRITS() { return getTraditionSpiritsMap(); },
    get OPTIONAL_POWERS() { return getOptionalPowers(); },
    getTraditionSpirits,
    setSubMode,
    addPreparation,
    togglePrepVault,
    removePreparation,
    evaluatePreparation,
    computeSpiritStats,
    setSummonField,
    setEnchantMod,
    setPrepField,
    addDraftPreparation,
    sendPrepToDowntime,
    setArtificeField,
    craftFocus,
    sendFocusToDowntime,
    sendFormulaResearchToDowntime,
    removeFocus,
    setDisenchantField,
    setRefineField,
    sendRefiningToDowntime,
    renderPanel,
    renderPlayPanel
  };
})();
