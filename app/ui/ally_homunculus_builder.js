// @ts-check
/**
 * SIXTH WORLD NEXUS UI - CONSTRUCTS & ALLY SPIRITS WORKBENCH (SR5 Core p. 299-300 & Street Grimoire p. 224-226)
 * Arkansk landskaps-SVG + 3-zons layout (samma princip som Mod Workbench, Chem Lab och Enchanting):
 * - Workshop (renderPanel):
 *   1. Ally Spirit Formula & Binding: Force x 8K, Extra Forms +2K, 5 inbyggda krafter + Force gratis (+5K extra),
 *      4 inbyggda färdigheter (+5K extra, ej Conjuring-gruppen), Kända besvärjelser +3K / Okända +5K,
 *      Edge = Konjuratorns Edge, Lodge >= Force, Formel (Arcana + LOG, Force x 5, 1 Day) & auto-leverans via Downtime.
 *   2. Homunculus Vessel & Ritual: BOD = Materialets Structure, AGI/REA = max(1, F-2), STR = F, Mental = 1,
 *      Init = (F+1)+1d6, Maxvikt = F x 10 kg, Ritual Spellcasting + MAG [F] vs (2F + Object Resistance), F timmar.
 * - Play Mode (renderPlayPanel):
 *   Watchers (snabb F-minuters ritual, WIL/LOG/INT/CHA = max(1, F-2), Astral Init 2F+1d6, timnedräkning)
 *   samt live skade-/Edge-spårning för aktiva Ally Spirits och Homunculi.
 * 100% offline (file:///), noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5AllyHomunculus = (function() {
  let activeTab = "ally"; // ally | homunculus
  let lastActionNotice = "";

  const BUILTIN_ALLY_POWERS = ["Astral Form", "Banishing Resistance", "Realistic Form", "Sapience", "Sense Link"];
  const BUILTIN_ALLY_SKILLS = ["Assensing", "Astral Combat", "Perception", "Unarmed Combat"];
  const FORBIDDEN_ALLY_SKILLS = new Set(["Summoning", "Binding", "Banishing"]);

  let draftAlly = {
    name: "",
    force: 4,
    form: "Materialization",
    extraForms: 0,
    /** @type {string[]} */
    powers: [],
    /** @type {string[]} */
    skills: [],
    /** @type {Array<{ name: string, known: boolean }>} */
    spells: []
  };

  let draftHom = {
    name: "",
    force: 4,
    material: "clay",
    task: ""
  };

  let draftWatch = {
    label: "",
    force: 3,
    hours: 4,
    task: ""
  };

  /** @param {any} s */
  function esc(s) {
    const fn = /** @type {any} */ (window).escHtml;
    return fn ? fn(s) : String(s ?? "");
  }

  /** @param {any} s */
  function escAttr(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;");
  }

  function getAllyForms() {
    const reg = /** @type {any} */ (window).SR5Registry;
    const rows = reg?.getCollection?.("reference_tables", "allySpiritForms", true) || [];
    return rows.map((/** @type {any} */ r) => r.name).filter(Boolean);
  }

  function getVesselMaterials() {
    const reg = /** @type {any} */ (window).SR5Registry;
    const rows = reg?.getCollection?.("reference_tables", "homunculusMaterials", true) || [];
    return rows.map((/** @type {any} */ r) => ({
      code: String(r.code || r.id || "clay"),
      name: String(r.name || "Vessel"),
      structure: Number(r.structure ?? 4),
      armor: Number(r.armor ?? 6),
      objectResistance: Number(r.objectResistance ?? 3)
    }));
  }

  function getDbSpiritPowers() {
    const reg = /** @type {any} */ (window).SR5Registry;
    const rows = reg?.getCollection?.("reference_tables", "spiritOptionalPowers", true) || [];
    const seen = new Set();
    /** @type {string[]} */
    const out = [];
    for (const r of rows) {
      const nm = String(r?.name || "").trim();
      if (nm && !seen.has(nm.toLowerCase())) {
        seen.add(nm.toLowerCase());
        out.push(nm);
      }
    }
    // Komplettera med fullständiga andekrafter ur critterpowers-domänen (SR5 Core / Street Grimoire)
    const cpRows = reg?.getCollection?.("critterpowers", "powers") || [];
    for (const cp of cpRows) {
      const nm = String(cp?.name || "").trim();
      const cat = String(cp?.category || "");
      if (nm && /spirit|mundane|paranormal|emergent/i.test(cat) && !seen.has(nm.toLowerCase())) {
        seen.add(nm.toLowerCase());
        out.push(nm);
      }
    }
    return out;
  }

  function getDbSkills() {
    const reg = /** @type {any} */ (window).SR5Registry;
    const all = reg?.getCollection?.("skills", "skills") || [];
    return all
      .map((/** @type {any} */ s) => String(s?.name || ""))
      .filter((/** @type {string} */ nm) => Boolean(nm) && !BUILTIN_ALLY_SKILLS.includes(nm) && !FORBIDDEN_ALLY_SKILLS.has(nm))
      .sort((/** @type {string} */ a, /** @type {string} */ b) => a.localeCompare(b));
  }

  function getDbSpells() {
    const reg = /** @type {any} */ (window).SR5Registry;
    const all = reg?.getCollection?.("spells", "spells") || [];
    return all
      .map((/** @type {any} */ sp) => String(sp?.name || ""))
      .filter(Boolean)
      .sort((/** @type {string} */ a, /** @type {string} */ b) => a.localeCompare(b));
  }

  /** @param {any} st @param {string} nm */
  function readSkillRating(st, nm) {
    const sk = st?.skills;
    if (Array.isArray(sk)) {
      const hit = sk.find((/** @type {any} */ s) => String(s?.name || "").toLowerCase() === nm.toLowerCase());
      return Number(hit?.rating ?? 0);
    }
    return Number(sk?.[nm] ?? 0);
  }

  /** @param {any} st */
  function getMaxLodgeForce(st) {
    let mx = 0;
    const safehouses = Array.isArray(st?.safehouses) ? st.safehouses : [];
    for (const sh of safehouses) mx = Math.max(mx, Number(sh?.lodgeForce ?? 0));
    const metaMap = st?.safehouseMeta && typeof st.safehouseMeta === "object" ? st.safehouseMeta : {};
    for (const entry of Object.values(metaMap)) {
      if (entry && Array.isArray(entry.addons) && entry.addons.includes("magic_lodge")) {
        mx = Math.max(mx, Number(entry.lodgeForce ?? 6));
      }
    }
    return mx;
  }

  /**
   * Beräknar officiell Street Grimoire p. 225 Karma-kostnad för en Ally Spirit.
   * @param {any} a
   */
  function calcAllyKarma(a) {
    const f = Math.max(1, Number(a?.force ?? 1));
    const extraForms = Math.max(0, Number(a?.extraForms ?? 0));
    const pwrList = Array.isArray(a?.powers) ? a.powers : [];
    const skList = Array.isArray(a?.skills) ? a.skills : [];
    const spList = Array.isArray(a?.spells) ? a.spells : [];
    const extraPowers = Math.max(0, pwrList.length - f);
    let spellKarma = 0;
    for (const sp of spList) {
      if (typeof sp === "object" && sp !== null) {
        spellKarma += sp.known ? 3 : 5;
      } else {
        spellKarma += 3;
      }
    }
    const baseForceKarma = f * 8;
    const formsKarma = extraForms * 2;
    const powersKarma = extraPowers * 5;
    const skillsKarma = skList.length * 5;
    return {
      total: baseForceKarma + formsKarma + powersKarma + skillsKarma + spellKarma,
      baseForceKarma,
      formsKarma,
      powersKarma,
      skillsKarma,
      spellKarma,
      freePowerSlots: f,
      extraPowers
    };
  }

  /** @param {string} t */
  function setTab(t) {
    activeTab = t === "homunculus" ? "homunculus" : "ally";
    lastActionNotice = "";
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /**
   * Uppdaterar textfält utan omrendering vid blur (förhindrar sväljda knappklick).
   * @param {string} group
   * @param {string} field
   * @param {any} val
   */
  function setDraftSilent(group, field, val) {
    if (group === "ally" && field === "name") {
      draftAlly.name = String(val ?? "");
      const el = document.getElementById("construct-ally-svg-title");
      if (el) el.textContent = `${(draftAlly.name || "").trim() || `ALLY SPIRIT FORMULA (FORCE ${draftAlly.force})`} [${draftAlly.form.toUpperCase()}]`;
    } else if (group === "hom") {
      if (field === "name") {
        draftHom.name = String(val ?? "");
        const el = document.getElementById("construct-hom-svg-title");
        if (el) el.textContent = (draftHom.name || "").trim() || `HOMUNCULUS VESSEL (FORCE ${draftHom.force})`;
      } else if (field === "task") {
        draftHom.task = String(val ?? "");
      }
    } else if (group === "watch") {
      if (field === "label") draftWatch.label = String(val ?? "");
      else if (field === "task") draftWatch.task = String(val ?? "");
    }
  }

  /** @param {string} group @param {string} field @param {any} val */
  function setDraft(group, field, val) {
    lastActionNotice = "";
    const parsed = parseInt(String(val), 10);
    if (group === "ally") {
      if (field === "force") draftAlly.force = Math.max(1, Math.min(12, Number.isFinite(parsed) && parsed > 0 ? parsed : 1));
      else if (field === "extraForms") draftAlly.extraForms = Math.max(0, Math.min(6, Number.isFinite(parsed) && parsed >= 0 ? parsed : 0));
      else if (field === "form") draftAlly.form = String(val ?? "Materialization");
      else if (field === "name") draftAlly.name = String(val ?? "");
    } else if (group === "hom") {
      if (field === "force") draftHom.force = Math.max(1, Math.min(12, Number.isFinite(parsed) && parsed > 0 ? parsed : 1));
      else if (field === "material") draftHom.material = String(val ?? "clay");
      else if (field === "name") draftHom.name = String(val ?? "");
      else if (field === "task") draftHom.task = String(val ?? "");
    } else if (group === "watch") {
      if (field === "force") draftWatch.force = Math.max(1, Math.min(12, Number.isFinite(parsed) && parsed > 0 ? parsed : 1));
      else if (field === "hours") draftWatch.hours = Math.max(1, Math.min(24, Number.isFinite(parsed) && parsed > 0 ? parsed : 1));
      else if (field === "label") draftWatch.label = String(val ?? "");
      else if (field === "task") draftWatch.task = String(val ?? "");
    }
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /** @param {string} selectId */
  function addAllyPowerFromSelect(selectId) {
    const el = /** @type {HTMLSelectElement | null} */ (document.getElementById(selectId));
    if (!el || !el.value) return;
    if (!draftAlly.powers.includes(el.value)) draftAlly.powers.push(el.value);
    lastActionNotice = "";
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /** @param {number} idx */
  function removeAllyPower(idx) {
    draftAlly.powers.splice(idx, 1);
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /** @param {string} selectId */
  function addAllySkillFromSelect(selectId) {
    const el = /** @type {HTMLSelectElement | null} */ (document.getElementById(selectId));
    if (!el || !el.value) return;
    if (!draftAlly.skills.includes(el.value) && !FORBIDDEN_ALLY_SKILLS.has(el.value)) draftAlly.skills.push(el.value);
    lastActionNotice = "";
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /** @param {number} idx */
  function removeAllySkill(idx) {
    draftAlly.skills.splice(idx, 1);
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /** @param {string} selectId @param {boolean} isKnown */
  function addAllySpellFromSelect(selectId, isKnown) {
    const el = /** @type {HTMLSelectElement | null} */ (document.getElementById(selectId));
    if (!el || !el.value) return;
    if (!draftAlly.spells.some(s => s.name === el.value)) {
      draftAlly.spells.push({ name: el.value, known: Boolean(isKnown) });
    }
    lastActionNotice = "";
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /** @param {number} idx */
  function removeAllySpell(idx) {
    draftAlly.spells.splice(idx, 1);
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /** @param {any} state @param {any} sheet */
  function buildAllyPayload(state, sheet) {
    const conjurerEdge = Math.max(1, Number(sheet?.attrs?.EDG?.total ?? state?.attributes?.EDG ?? 2));
    const nm = (draftAlly.name || "").trim() || `Ally Spirit (F${draftAlly.force})`;
    return {
      id: `ally_${Date.now()}`,
      name: nm,
      force: draftAlly.force,
      form: draftAlly.form || "Materialization",
      extraForms: draftAlly.extraForms,
      edgeMax: conjurerEdge,
      powers: [...draftAlly.powers],
      skills: [...draftAlly.skills],
      spells: draftAlly.spells.map(s => ({ name: s.name, known: s.known })),
      loyalty: 6,
      damage: 0,
      edgeUsed: 0
    };
  }

  function addAlly() {
    const store = /** @type {any} */ (window).AppStore;
    const calc = /** @type {any} */ (window).SR5Calculator;
    if (!store) return;
    const sh = calc ? calc.compute(store.state) : {};
    const payload = buildAllyPayload(store.state, sh);
    const k = calcAllyKarma(payload);
    lastActionNotice = `Bound "${payload.name}" (Force ${payload.force}, ${k.total} Karma) to Ally Spirits.`;
    draftAlly.name = "";
    store.update((/** @type {any} */ st) => {
      st.allySpirits = Array.isArray(st.allySpirits) ? st.allySpirits : [];
      st.allySpirits.unshift(payload);
    });
  }

  function sendAllyFormulaToDowntime() {
    const store = /** @type {any} */ (window).AppStore;
    const calc = /** @type {any} */ (window).SR5Calculator;
    const dt = /** @type {any} */ (window).SR5CampaignDowntime;
    if (!store || !dt || typeof dt.startBranchTest !== "function") return;
    const sh = calc ? calc.compute(store.state) : {};
    const logVal = Number(sh?.attrs?.LOG?.total ?? 0);
    const arcanaPool = Math.max(1, logVal + readSkillRating(store.state, "Arcana"));
    const thresh = draftAlly.force * 5;
    const nm = (draftAlly.name || "").trim() || `Ally Spirit (F${draftAlly.force})`;
    lastActionNotice = `Sent Formula Research for "${nm}" to Extended Tests above (Arcana + LOG ${arcanaPool}d6, Threshold ${thresh}, 1 Day).`;
    dt.startBranchTest("constructs", `Ally Formula: ${nm} (F${draftAlly.force})`, arcanaPool, thresh, "1 Day", "Arcana + LOG [Mental] (Force x 5, 1 Day)");
  }

  function sendAllyBindingToDowntime() {
    const store = /** @type {any} */ (window).AppStore;
    const calc = /** @type {any} */ (window).SR5Calculator;
    const dt = /** @type {any} */ (window).SR5CampaignDowntime;
    if (!store || !dt || typeof dt.startBranchTest !== "function") return;
    const sh = calc ? calc.compute(store.state) : {};
    const magVal = Number(sh?.attrs?.MAG?.total ?? 0);
    const bindPool = Math.max(1, magVal + readSkillRating(store.state, "Binding"));
    const payload = buildAllyPayload(store.state, sh);
    const k = calcAllyKarma(payload);
    const unit = /inhabitation/i.test(payload.form) ? "1 Day" : "1 Hour";
    lastActionNotice = `Sent Ally Conjuration & Binding for "${payload.name}" (${k.total}K, ${payload.force * 25} drams) to Extended Tests above.`;
    dt.startBranchTest(
      "constructs",
      `Bind Ally: ${payload.name} (F${payload.force})`,
      bindPool,
      payload.force * 2,
      unit,
      `Summoning/Binding + MAG | ${k.total} Karma | ${payload.force * 25} drams reagents`,
      { listKey: "allySpirits", item: payload }
    );
  }

  /** @param {any} state */
  function buildHomunculusPayload(state) {
    const mats = getVesselMaterials();
    const selMat = mats.find((/** @type {any} */ m) => m.code === draftHom.material) || mats[0] || { code: "clay", name: "Clay / Stone", structure: 6, armor: 8, objectResistance: 3 };
    return {
      id: `hom_${Date.now()}`,
      name: (draftHom.name || "").trim() || `Homunculus (F${draftHom.force})`,
      force: draftHom.force,
      material: selMat.code,
      structure: selMat.structure,
      armor: selMat.armor,
      objectResistance: selMat.objectResistance,
      task: (draftHom.task || "").trim() || "Standby",
      damage: 0
    };
  }

  function addHomunculus() {
    const store = /** @type {any} */ (window).AppStore;
    if (!store) return;
    const payload = buildHomunculusPayload(store.state);
    lastActionNotice = `Created "${payload.name}" (Force ${payload.force}, BOD ${payload.structure}, Arm ${payload.armor}).`;
    draftHom.name = "";
    store.update((/** @type {any} */ st) => {
      st.homunculi = Array.isArray(st.homunculi) ? st.homunculi : [];
      st.homunculi.unshift(payload);
    });
  }

  function sendHomunculusToDowntime() {
    const store = /** @type {any} */ (window).AppStore;
    const calc = /** @type {any} */ (window).SR5Calculator;
    const dt = /** @type {any} */ (window).SR5CampaignDowntime;
    if (!store || !dt || typeof dt.startBranchTest !== "function") return;
    const sh = calc ? calc.compute(store.state) : {};
    const magVal = Number(sh?.attrs?.MAG?.total ?? 0);
    const ritualPool = Math.max(1, magVal + readSkillRating(store.state, "Ritual Spellcasting"));
    const payload = buildHomunculusPayload(store.state);
    const opp = payload.force * 2 + payload.objectResistance;
    lastActionNotice = `Sent Homunculus Ritual "${payload.name}" to Extended Tests above (Ritual ${ritualPool}d6 vs ${opp}d6, ${payload.force}h).`;
    dt.startBranchTest(
      "constructs",
      `Homunculus Ritual: ${payload.name} (F${payload.force})`,
      ritualPool,
      opp,
      "1 Hour",
      `Ritual Spellcasting + MAG [F${payload.force}] vs 2F + OR ${payload.objectResistance} | ${payload.force}h ritual`,
      { listKey: "homunculi", item: payload }
    );
  }

  function addWatcher() {
    const store = /** @type {any} */ (window).AppStore;
    if (!store) return;
    const label = (draftWatch.label || "").trim() || `Watcher (F${draftWatch.force})`;
    draftWatch.label = "";
    store.update((/** @type {any} */ st) => {
      st.watchers = Array.isArray(st.watchers) ? st.watchers : [];
      st.watchers.unshift({
        id: `watch_${Date.now()}`,
        label,
        force: draftWatch.force,
        hoursLeft: draftWatch.hours,
        task: (draftWatch.task || "").trim() || "Astral lookout"
      });
    });
  }

  /** @param {string} listKey @param {number} idx @param {string} field @param {number} delta @param {number} minV @param {number} maxV */
  function modCounter(listKey, idx, field, delta, minV, maxV) {
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      const item = st?.[listKey]?.[idx];
      if (!item) return;
      item[field] = Math.max(minV, Math.min(maxV, Number(item[field] ?? 0) + Number(delta ?? 0)));
      if (listKey === "watchers" && field === "hoursLeft" && item.hoursLeft <= 0) {
        st.watchers.splice(idx, 1);
      }
    });
  }

  /** @param {string} listKey @param {number} idx */
  function removeItem(listKey, idx) {
    lastActionNotice = "";
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      if (Array.isArray(st?.[listKey])) st[listKey].splice(idx, 1);
    });
  }

  /**
   * @param {string} title
   * @param {string} centerLines
   * @param {string} footerLeft
   * @param {string} footerRight
   */
  function renderConstructSchematicSvg(title, centerLines, footerLeft, footerRight) {
    return `
      <div class="w-full rounded overflow-hidden" style="background: radial-gradient(circle at 50% 45%, rgba(28,32,44,0.96), rgba(13,15,22,0.98)); border: 1px solid var(--md-outline-variant);">
        <svg viewBox="0 0 920 200" class="w-full h-auto block select-none" role="img" aria-label="${escAttr(title)}">
          <defs>
            <pattern id="construct-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(122,212,230,0.06)" stroke-width="1" />
            </pattern>
          </defs>
          <rect width="920" height="200" fill="url(#construct-grid)" />
          <path d="M 12 28 L 12 12 L 28 12 M 892 12 L 908 12 L 908 28 M 12 172 L 12 188 L 28 188 M 892 188 L 908 188 L 908 172" fill="none" stroke="#656d7a" stroke-width="1.5" />
          <!-- Left: Spirit / Vessel Geometric Sigil -->
          <circle cx="132" cy="96" r="46" fill="rgba(122,212,230,0.06)" stroke="#7ad4e6" stroke-width="1.6" />
          <polygon points="132,54 168,116 96,116" fill="none" stroke="#FF9442" stroke-width="1.4" />
          <polygon points="132,138 168,76 96,76" fill="none" stroke="#7ad4e6" stroke-width="1.1" stroke-dasharray="4 3" />
          <!-- Right: Binding / Vessel Ring -->
          <circle cx="788" cy="96" r="42" fill="rgba(255,148,66,0.06)" stroke="#FF9442" stroke-width="1.6" stroke-dasharray="6 4" />
          <rect x="768" y="76" width="40" height="40" transform="rotate(45 788 96)" fill="none" stroke="#7ad4e6" stroke-width="1.3" />
          <line x1="184" y1="96" x2="236" y2="96" stroke="#656d7a" stroke-width="1.2" stroke-dasharray="4 4" />
          <line x1="684" y1="96" x2="736" y2="96" stroke="#656d7a" stroke-width="1.2" stroke-dasharray="4 4" />
          <text x="460" y="38" text-anchor="middle" fill="#7ad4e6" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700">${esc(title)}</text>
          ${centerLines}
          <text x="24" y="182" fill="#8b95a5" font-family="JetBrains Mono, monospace" font-size="10">${esc(footerLeft)}</text>
          <text x="896" y="182" text-anchor="end" fill="#656d7a" font-family="JetBrains Mono, monospace" font-size="10">${esc(footerRight)}</text>
        </svg>
      </div>
    `;
  }

  /**
   * Workshop-vy: Ally Spirit Formula & Binding + Homunculus Vessel & Ritual.
   * @param {any} state
   * @param {any} sheet
   */
  function renderPanel(state, sheet) {
    const st = state || {};
    const sh = sheet || {};
    const allies = Array.isArray(st.allySpirits) ? st.allySpirits : [];
    const homs = Array.isArray(st.homunculi) ? st.homunculi : [];

    const magVal = Number(sh?.attrs?.MAG?.total ?? st.attributes?.MAG ?? 0);
    const logVal = Number(sh?.attrs?.LOG?.total ?? st.attributes?.LOG ?? 0);
    const conjurerEdge = Math.max(1, Number(sh?.attrs?.EDG?.total ?? st.attributes?.EDG ?? 2));
    const maxLodge = getMaxLodgeForce(st);

    const arcanaPool = logVal + readSkillRating(st, "Arcana");
    const summonPool = magVal + readSkillRating(st, "Summoning");
    const bindPool = magVal + readSkillRating(st, "Binding");
    const ritualPool = magVal + readSkillRating(st, "Ritual Spellcasting");

    const modeTabsHtml = `
      <div class="flex flex-wrap items-center gap-1.5">
        <button type="button" onclick="SR5AllyHomunculus.setTab('ally')" class="md-chip py-1 px-3 text-xs ${activeTab === "ally" ? "selected" : ""}">
          Ally Spirit Formula &amp; Binding (${allies.length})
        </button>
        <button type="button" onclick="SR5AllyHomunculus.setTab('homunculus')" class="md-chip py-1 px-3 text-xs ${activeTab === "homunculus" ? "selected" : ""}">
          Homunculus Vessel &amp; Ritual (${homs.length})
        </button>
      </div>
    `;

    if (activeTab === "homunculus") {
      const mats = getVesselMaterials();
      const selMat = mats.find((/** @type {any} */ m) => m.code === draftHom.material) || mats[0] || { code: "clay", name: "Clay / Stone", structure: 6, armor: 8, objectResistance: 3 };
      const f = draftHom.force;
      const agiRea = Math.max(1, f - 2);
      const skillRating = Math.ceil(f / 2);
      const maxMassKg = f * 10;
      const oppPool = f * 2 + selMat.objectResistance;

      const centerSvg = `
        <text id="construct-hom-svg-title" x="460" y="70" text-anchor="middle" fill="#e2e8f0" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700">${esc((draftHom.name || "").trim() || `HOMUNCULUS VESSEL (FORCE ${f})`)}</text>
        <text x="460" y="96" text-anchor="middle" fill="#7ad4e6" font-family="JetBrains Mono, monospace" font-size="11">BOD ${selMat.structure} (STRUCT) | AGI ${agiRea} | REA ${agiRea} | STR ${f} | WIL/LOG/INT/CHA 1 | ARM ${selMat.armor}</text>
        <text x="460" y="122" text-anchor="middle" fill="#FF9442" font-family="JetBrains Mono, monospace" font-size="11">RITUAL: ${ritualPool}d6 [F${f}] vs ${oppPool}d6 (2F + OR ${selMat.objectResistance}) | INIT ${f + 1}+1d6 | SKILLS R${skillRating}</text>
        <text x="460" y="146" text-anchor="middle" fill="#94a3b8" font-family="JetBrains Mono, monospace" font-size="10">MAX MASS: ${maxMassKg} kg | RITUAL TIME: ${f} HRS | DURATION: ${f} x NET HITS DAYS | MOVE 15/30</text>
      `;

      return `
        <div class="space-y-4 text-xs mono">
          <div class="md-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              ${modeTabsHtml}
              <span class="md-badge-primary px-2.5 py-0.5 font-bold">Ritual Pool: ${ritualPool}d6 vs ${oppPool}d6</span>
            </div>

            ${renderConstructSchematicSvg(
              "HOMUNCULUS // VESSEL & MINION RITUAL",
              centerSvg,
              `VESSEL: ${selMat.name.toUpperCase()} (OR ${selMat.objectResistance})`,
              `CM ${8 + Math.ceil(selMat.structure / 2)} BOXES`
            )}

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <!-- SLOT 1: VESSEL & FORCE -->
              <div class="md-card-inner p-3.5 space-y-2.5">
                <div class="flex items-center justify-between border-b md-divider pb-1.5">
                  <span class="md-overline">1. Vessel &amp; Force</span>
                  <span class="md-badge-secondary px-1.5 py-0.5 text-[10px]">Max ${maxMassKg} kg</span>
                </div>
                <input type="text" value="${esc(draftHom.name)}" oninput="SR5AllyHomunculus.setDraftSilent('hom', 'name', this.value)"
                  placeholder="Homunculus name..." class="md-input w-full py-1 text-xs" />
                <select onchange="SR5AllyHomunculus.setDraft('hom', 'material', this.value)" class="md-select w-full text-xs">
                  ${mats.map((/** @type {any} */ m) => `<option value="${escAttr(m.code)}" ${selMat.code === m.code ? "selected" : ""}>${esc(m.name)} (BOD ${m.structure} | Arm ${m.armor} | OR ${m.objectResistance})</option>`).join("")}
                </select>
                <div class="flex items-center justify-between gap-2 pt-0.5">
                  <span>Ritual Force:</span>
                  <div class="inline-flex items-center gap-1">
                    <button aria-label="Decrease" type="button" ${f <= 1 ? "disabled" : ""} onclick="SR5AllyHomunculus.setDraft('hom', 'force', ${f - 1})" class="md-icon-btn w-6 h-6 text-xs font-bold disabled:opacity-35">-</button>
                    <span class="px-1.5 font-bold text-xs">F${f}</span>
                    <button type="button" ${f >= 12 ? "disabled" : ""} onclick="SR5AllyHomunculus.setDraft('hom', 'force', ${f + 1})" class="md-icon-btn w-6 h-6 text-xs font-bold disabled:opacity-35">+</button>
                  </div>
                </div>
              </div>

              <!-- SLOT 2: RITUAL OPPOSITION & COMMAND -->
              <div class="md-card-inner p-3.5 space-y-2.5">
                <div class="flex items-center justify-between border-b md-divider pb-1.5">
                  <span class="md-overline">2. Ritual &amp; Command</span>
                  <span class="md-badge-tertiary px-1.5 py-0.5 text-[10px]">${f}h Ritual</span>
                </div>
                <div class="md-body-sm text-[11px]">
                  <b>Seal Test:</b> Ritual Spellcasting + MAG (<b>${ritualPool}d6</b>) vs <b>${oppPool}d6</b> (2&times;F${f} + OR ${selMat.objectResistance}).
                </div>
                <input type="text" value="${esc(draftHom.task)}" oninput="SR5AllyHomunculus.setDraftSilent('hom', 'task', this.value)"
                  placeholder="Command / standing task..." class="md-input w-full py-1 text-xs" />
                <div class="md-body-sm text-[10px]">Skills (R${skillRating}): Assensing, Astral Combat, Perception, Unarmed. Power: Sapience.</div>
              </div>

              <!-- SLOT 3: CREATE & DOWNTIME EXPORT -->
              <div class="md-card-inner p-3.5 space-y-2.5 flex flex-col justify-between">
                <div class="space-y-1.5">
                  <div class="flex items-center justify-between border-b md-divider pb-1.5">
                    <span class="md-overline">3. Animate &amp; Export</span>
                    <span class="md-badge-primary px-1.5 py-0.5 text-[10px]">${f}&times;Hits Days</span>
                  </div>
                  <div class="md-body-sm text-[11px]">Live Damage tracking appears automatically in <b>Play Mode &rarr; Magic</b>.</div>
                </div>
                <div class="flex flex-wrap gap-1.5 pt-1">
                  <button type="button" onclick="SR5AllyHomunculus.addHomunculus()" class="md-btn-filled py-1.5 px-2.5 text-xs flex-1">+ Create</button>
                  <button type="button" onclick="SR5AllyHomunculus.sendHomunculusToDowntime()" class="md-btn-tonal py-1.5 px-2.5 text-xs flex-1">+ Send to Downtime</button>
                </div>
              </div>
            </div>

            ${lastActionNotice ? `<div class="md-badge-primary px-3 py-1.5 rounded text-xs font-semibold">${esc(lastActionNotice)}</div>` : ""}

            ${homs.length > 0 ? `
              <div class="pt-2 border-t md-divider space-y-1.5">
                <span class="md-overline block text-[10px]">Constructed Homunculi (${homs.length})</span>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  ${homs.map((/** @type {any} */ hm, /** @type {number} */ idx) => {
                    const matObj = mats.find((/** @type {any} */ m) => m.code === hm.material) || mats[0];
                    const structBod = Number(hm.structure ?? matObj?.structure ?? 4);
                    const armVal = Number(hm.armor ?? matObj?.armor ?? 6);
                    return `
                      <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2">
                        <div class="min-w-0">
                          <div class="font-bold truncate">${esc(hm.name)} <span class="md-badge-secondary px-1.5 py-0.5 text-[10px] ml-1">F${hm.force}</span></div>
                          <div class="md-body-sm text-[10px]">BOD ${structBod} | Arm ${armVal} | ${esc(hm.task || "Standby")}</div>
                        </div>
                        <button type="button" onclick="SR5AllyHomunculus.removeItem('homunculi', ${idx})" class="md-icon-btn w-5 h-5 text-xs shrink-0" title="Remove homunculus">&times;</button>
                      </div>
                    `;
                  }).join("")}
                </div>
              </div>
            ` : ""}
          </div>
        </div>
      `;
    }

    // === ALLY SPIRIT FORMULA & BINDING (DEFAULT) ===
    const f = draftAlly.force;
    const allyForms = getAllyForms();
    const karma = calcAllyKarma(draftAlly);
    const allPowers = getDbSpiritPowers().filter((/** @type {string} */ p) => !draftAlly.powers.includes(p));
    const allSkills = getDbSkills().filter((/** @type {string} */ s) => !draftAlly.skills.includes(s));
    const knownSpells = (Array.isArray(st.spells) ? st.spells : [])
      .map((/** @type {any} */ sp) => (typeof sp === "object" ? String(sp?.name || "") : String(sp || "")))
      .filter((/** @type {string} */ nm) => Boolean(nm) && !draftAlly.spells.some(x => x.name === nm));
    const dbSpells = getDbSpells().filter((/** @type {string} */ nm) => !draftAlly.spells.some(x => x.name === nm));
    const lodgeOk = maxLodge >= f;
    const isInhab = /inhabitation/i.test(draftAlly.form);
    const reagentDrams = f * 25;

    const centerSvg = `
      <text id="construct-ally-svg-title" x="460" y="70" text-anchor="middle" fill="#e2e8f0" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700">${esc((draftAlly.name || "").trim() || `ALLY SPIRIT FORMULA (FORCE ${f})`)} [${esc(draftAlly.form.toUpperCase())}]</text>
      <text x="460" y="96" text-anchor="middle" fill="#7ad4e6" font-family="JetBrains Mono, monospace" font-size="11">ALL ATTRS ${f} | EDGE ${conjurerEdge} (CONJURER) | HARDENED ARMOR ${f * 2} | INIT ${f * 2}+2d6 (AST ${f * 2}+3d6)</text>
      <text x="460" y="122" text-anchor="middle" fill="#FF9442" font-family="JetBrains Mono, monospace" font-size="11">TOTAL KARMA: ${karma.total}K (F&times;8=${karma.baseForceKarma} | FORMS +${karma.formsKarma} | PWRS +${karma.powersKarma} | SKILLS +${karma.skillsKarma} | SPELLS +${karma.spellKarma})</text>
      <text x="460" y="146" text-anchor="middle" fill="#94a3b8" font-family="JetBrains Mono, monospace" font-size="10">FORMULA: ARCANA + LOG ${arcanaPool}d6 (THRESH ${f * 5}, 1 DAY) | SUMMON ${summonPool}d6 / BIND ${bindPool}d6 (${reagentDrams} DRAMS)</text>
    `;

    return `
      <div class="space-y-4 text-xs mono">
        <div class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            ${modeTabsHtml}
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="md-badge-primary px-2.5 py-0.5 font-bold">Total Cost: ${karma.total} Karma</span>
              <span class="${lodgeOk ? "md-badge-secondary" : "md-badge-error"} px-2.5 py-0.5 font-bold">Lodge: F${maxLodge} ${lodgeOk ? "OK" : `< F${f}`}</span>
            </div>
          </div>

          ${renderConstructSchematicSvg(
            "ALLY SPIRIT // FORMULA & CONJURATION RITUAL",
            centerSvg,
            `REAGENTS: ${reagentDrams} DRAMS | LOYALTY 6${isInhab ? ` | INHABITATION: PREPARED VESSEL (${f} DAYS)` : ""}`,
            `RITUAL OF CHANGE: 16K / +1 FORCE`
          )}

          ${!lodgeOk ? `<div class="md-badge-error px-3 py-1.5 rounded text-xs font-bold">Requires a Magical Lodge of Force &ge; ${f} (current Safehouse max Lodge: F${maxLodge}).</div>` : ""}

          <div class="grid grid-cols-1 lg:grid-cols-3 gap-3">
            <!-- SLOT 1: IDENTITY, FORCE & FORMS -->
            <div class="md-card-inner p-3.5 space-y-2.5">
              <div class="flex items-center justify-between border-b md-divider pb-1.5">
                <span class="md-overline">1. Identity, Force &amp; Form</span>
                <span class="md-badge-secondary px-1.5 py-0.5 text-[10px]">${karma.baseForceKarma + karma.formsKarma}K</span>
              </div>
              <input type="text" value="${esc(draftAlly.name)}" oninput="SR5AllyHomunculus.setDraftSilent('ally', 'name', this.value)"
                placeholder="Ally Spirit name (e.g. Aether)..." class="md-input w-full py-1 text-xs" />
              <select onchange="SR5AllyHomunculus.setDraft('ally', 'form', this.value)" class="md-select w-full text-xs">
                ${allyForms.map((/** @type {string} */ fm) => `<option value="${escAttr(fm)}" ${draftAlly.form === fm ? "selected" : ""}>${esc(fm)}</option>`).join("")}
              </select>
              <div class="flex items-center justify-between gap-2">
                <span>Force (8K/pt):</span>
                <div class="inline-flex items-center gap-1">
                  <button aria-label="Decrease" type="button" ${f <= 1 ? "disabled" : ""} onclick="SR5AllyHomunculus.setDraft('ally', 'force', ${f - 1})" class="md-icon-btn w-6 h-6 text-xs font-bold disabled:opacity-35">-</button>
                  <span class="px-1.5 font-bold text-xs">F${f}</span>
                  <button type="button" ${f >= 12 ? "disabled" : ""} onclick="SR5AllyHomunculus.setDraft('ally', 'force', ${f + 1})" class="md-icon-btn w-6 h-6 text-xs font-bold disabled:opacity-35">+</button>
                </div>
              </div>
              <div class="flex items-center justify-between gap-2">
                <span>Extra Forms (+2K):</span>
                <div class="inline-flex items-center gap-1">
                  <button aria-label="Decrease" type="button" ${draftAlly.extraForms <= 0 ? "disabled" : ""} onclick="SR5AllyHomunculus.setDraft('ally', 'extraForms', ${draftAlly.extraForms - 1})" class="md-icon-btn w-6 h-6 text-xs font-bold disabled:opacity-35">-</button>
                  <span class="px-1.5 font-bold text-xs">+${draftAlly.extraForms}</span>
                  <button type="button" ${draftAlly.extraForms >= 6 ? "disabled" : ""} onclick="SR5AllyHomunculus.setDraft('ally', 'extraForms', ${draftAlly.extraForms + 1})" class="md-icon-btn w-6 h-6 text-xs font-bold disabled:opacity-35">+</button>
                </div>
              </div>
            </div>

            <!-- SLOT 2: POWERS & SKILLS -->
            <div class="md-card-inner p-3.5 space-y-2.5">
              <div class="flex items-center justify-between border-b md-divider pb-1.5">
                <span class="md-overline">2. Powers &amp; Skills</span>
                <span class="md-badge-tertiary px-1.5 py-0.5 text-[10px]">${draftAlly.powers.length}/${f} Free Pwr</span>
              </div>
              <div class="md-body-sm text-[10px]"><b>Built-in Powers:</b> ${BUILTIN_ALLY_POWERS.join(", ")}</div>
              <div class="flex items-center gap-1">
                <select id="ally-pwr-sel" class="md-select text-xs flex-1 min-w-0" ${allPowers.length === 0 ? "disabled" : ""}>
                  ${allPowers.length ? allPowers.map((/** @type {string} */ p) => `<option value="${escAttr(p)}">${esc(p)}</option>`).join("") : `<option value="">-- All powers added --</option>`}
                </select>
                <button type="button" onclick="SR5AllyHomunculus.addAllyPowerFromSelect('ally-pwr-sel')" ${allPowers.length === 0 ? "disabled" : ""} class="md-btn-tonal py-1 px-2 text-xs shrink-0 disabled:opacity-35">+ Pwr</button>
              </div>
              ${draftAlly.powers.length ? `
                <div class="flex flex-wrap gap-1">
                  ${draftAlly.powers.map((p, i) => `
                    <span class="md-badge-secondary px-1.5 py-0.5 text-[10px] inline-flex items-center gap-1">
                      ${esc(p)}${i >= f ? " (+5K)" : ""}
                      <button aria-label="Remove" type="button" onclick="SR5AllyHomunculus.removeAllyPower(${i})" class="bg-transparent border-0 text-inherit cursor-pointer p-0 font-bold">&times;</button>
                    </span>
                  `).join("")}
                </div>
              ` : ""}

              <div class="md-body-sm text-[10px] pt-1 border-t md-divider"><b>Built-in Skills (R${f}):</b> ${BUILTIN_ALLY_SKILLS.join(", ")} (No Conjuring)</div>
              <div class="flex items-center gap-1">
                <select id="ally-sk-sel" class="md-select text-xs flex-1 min-w-0" ${allSkills.length === 0 ? "disabled" : ""}>
                  ${allSkills.length ? allSkills.map((/** @type {string} */ s) => `<option value="${escAttr(s)}">${esc(s)} (+5K)</option>`).join("") : `<option value="">-- No skills left --</option>`}
                </select>
                <button type="button" onclick="SR5AllyHomunculus.addAllySkillFromSelect('ally-sk-sel')" ${allSkills.length === 0 ? "disabled" : ""} class="md-btn-tonal py-1 px-2 text-xs shrink-0 disabled:opacity-35">+ Skill</button>
              </div>
              ${draftAlly.skills.length ? `
                <div class="flex flex-wrap gap-1">
                  ${draftAlly.skills.map((s, i) => `
                    <span class="md-badge-secondary px-1.5 py-0.5 text-[10px] inline-flex items-center gap-1">
                      ${esc(s)} (+5K)
                      <button aria-label="Remove" type="button" onclick="SR5AllyHomunculus.removeAllySkill(${i})" class="bg-transparent border-0 text-inherit cursor-pointer p-0 font-bold">&times;</button>
                    </span>
                  `).join("")}
                </div>
              ` : ""}
            </div>

            <!-- SLOT 3: SPELLS & RITUAL ACTIONS -->
            <div class="md-card-inner p-3.5 space-y-2.5 flex flex-col justify-between">
              <div class="space-y-2">
                <div class="flex items-center justify-between border-b md-divider pb-1.5">
                  <span class="md-overline">3. Shared Spells &amp; Actions</span>
                  <span class="md-badge-primary px-1.5 py-0.5 text-[10px]">+${karma.spellKarma}K</span>
                </div>
                ${knownSpells.length > 0 ? `
                  <div class="flex items-center gap-1">
                    <select id="ally-known-sp-sel" class="md-select text-xs flex-1 min-w-0">
                      ${knownSpells.map((/** @type {string} */ sp) => `<option value="${escAttr(sp)}">${esc(sp)} (Known +3K)</option>`).join("")}
                    </select>
                    <button type="button" onclick="SR5AllyHomunculus.addAllySpellFromSelect('ally-known-sp-sel', true)" class="md-btn-tonal py-1 px-2 text-xs shrink-0">+3K</button>
                  </div>
                ` : ""}
                <div class="flex items-center gap-1">
                  <select id="ally-db-sp-sel" class="md-select text-xs flex-1 min-w-0" ${dbSpells.length === 0 ? "disabled" : ""}>
                    ${dbSpells.length ? dbSpells.map((/** @type {string} */ sp) => `<option value="${escAttr(sp)}">${esc(sp)} (Formula +5K)</option>`).join("") : `<option value="">-- No spells in DB --</option>`}
                  </select>
                  <button type="button" onclick="SR5AllyHomunculus.addAllySpellFromSelect('ally-db-sp-sel', false)" ${dbSpells.length === 0 ? "disabled" : ""} class="md-btn-outlined py-1 px-2 text-xs shrink-0 disabled:opacity-35">+5K</button>
                </div>
                ${draftAlly.spells.length ? `
                  <div class="flex flex-wrap gap-1">
                    ${draftAlly.spells.map((sp, i) => `
                      <span class="md-badge-tertiary px-1.5 py-0.5 text-[10px] inline-flex items-center gap-1">
                        ${esc(sp.name)} (${sp.known ? "3K" : "5K"})
                        <button aria-label="Remove" type="button" onclick="SR5AllyHomunculus.removeAllySpell(${i})" class="bg-transparent border-0 text-inherit cursor-pointer p-0 font-bold">&times;</button>
                      </span>
                    `).join("")}
                  </div>
                ` : `<div class="md-body-sm text-[10px]">Optional: Known spells cost 3K; new formula spells cost 5K.</div>`}
              </div>

              <div class="space-y-1.5 pt-1 border-t md-divider">
                <button type="button" onclick="SR5AllyHomunculus.sendAllyFormulaToDowntime()" class="md-btn-outlined py-1 px-2.5 text-xs w-full">
                  + Research Formula (Arcana + LOG, Thresh ${f * 5}, 1 Day)
                </button>
                <div class="flex flex-wrap gap-1.5">
                  <button type="button" onclick="SR5AllyHomunculus.addAlly()" class="md-btn-filled py-1.5 px-2.5 text-xs flex-1">+ Bind Ally</button>
                  <button type="button" onclick="SR5AllyHomunculus.sendAllyBindingToDowntime()" class="md-btn-tonal py-1.5 px-2.5 text-xs flex-1">+ Send to Downtime</button>
                </div>
              </div>
            </div>
          </div>

          ${lastActionNotice ? `<div class="md-badge-primary px-3 py-1.5 rounded text-xs font-semibold">${esc(lastActionNotice)}</div>` : ""}

          ${allies.length > 0 ? `
            <div class="pt-2 border-t md-divider space-y-1.5">
              <span class="md-overline block text-[10px]">Bound Ally Spirits (${allies.length})</span>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                ${allies.map((/** @type {any} */ a, /** @type {number} */ idx) => {
                  const ak = calcAllyKarma(a);
                  return `
                    <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2">
                      <div class="min-w-0">
                        <div class="font-bold truncate">${esc(a.name)} <span class="md-badge-tertiary px-1.5 py-0.5 text-[10px] ml-1">F${a.force} | ${ak.total}K</span></div>
                        <div class="md-body-sm text-[10px]">${esc(a.form)}${Number(a.extraForms ?? 0) > 0 ? ` (+${a.extraForms} forms)` : ""} | Edge ${Number(a.edgeMax ?? conjurerEdge)}</div>
                      </div>
                      <button type="button" onclick="SR5AllyHomunculus.removeItem('allySpirits', ${idx})" class="md-icon-btn w-5 h-5 text-xs shrink-0" title="Remove ally">&times;</button>
                    </div>
                  `;
                }).join("")}
              </div>
            </div>
          ` : ""}
        </div>
      </div>
    `;
  }

  /**
   * Play Mode-vy: Watchers (snabb F-minuters fältritual) + live skade-/Edge-spårning för Ally Spirits & Homunculi.
   * @param {any} state
   * @param {any} sheet
   */
  function renderPlayPanel(state, sheet) {
    const st = state || {};
    const sh = sheet || {};
    const allies = Array.isArray(st.allySpirits) ? st.allySpirits : [];
    const homs = Array.isArray(st.homunculi) ? st.homunculi : [];
    const watchers = Array.isArray(st.watchers) ? st.watchers : [];
    const mats = getVesselMaterials();
    const magVal = Number(sh?.attrs?.MAG?.total ?? st.attributes?.MAG ?? 0);
    const conjurerEdge = Math.max(1, Number(sh?.attrs?.EDG?.total ?? st.attributes?.EDG ?? 2));
    const ritualPool = magVal + readSkillRating(st, "Ritual Spellcasting");

    return `
      <div class="space-y-4 text-xs mono">
        <!-- WATCHERS QUICK FIELD RITUAL (SR5 Core p. 299-300) -->
        <div class="space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="md-overline">Watcher Spirits (${watchers.length}) &mdash; Ritual ${ritualPool}d6 (Force Min)</span>
            <button type="button" onclick="if(window.SR5WorkshopView) SR5WorkshopView.setTab('constructs'); AppStore.setView('workshop');" class="md-btn-outlined py-0.5 px-2 text-[11px]">
              Constructs Workshop &rarr;
            </button>
          </div>
          <div class="md-card-inner p-3 space-y-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <input type="text" value="${esc(draftWatch.label)}" oninput="SR5AllyHomunculus.setDraftSilent('watch', 'label', this.value)"
                placeholder="Watcher label..." class="md-input flex-1 min-w-[120px] py-1 text-xs" />
              <div class="inline-flex items-center gap-1">
                <span>F:</span>
                <button aria-label="Decrease" type="button" ${draftWatch.force <= 1 ? "disabled" : ""} onclick="SR5AllyHomunculus.setDraft('watch', 'force', ${draftWatch.force - 1})" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-35">-</button>
                <span class="px-1 font-bold">${draftWatch.force}</span>
                <button type="button" ${draftWatch.force >= 12 ? "disabled" : ""} onclick="SR5AllyHomunculus.setDraft('watch', 'force', ${draftWatch.force + 1})" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-35">+</button>
              </div>
              <div class="inline-flex items-center gap-1">
                <span>Hrs:</span>
                <button aria-label="Decrease" type="button" ${draftWatch.hours <= 1 ? "disabled" : ""} onclick="SR5AllyHomunculus.setDraft('watch', 'hours', ${draftWatch.hours - 1})" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-35">-</button>
                <span class="px-1 font-bold">${draftWatch.hours}h</span>
                <button type="button" ${draftWatch.hours >= 24 ? "disabled" : ""} onclick="SR5AllyHomunculus.setDraft('watch', 'hours', ${draftWatch.hours + 1})" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-35">+</button>
              </div>
              <input type="text" value="${esc(draftWatch.task)}" oninput="SR5AllyHomunculus.setDraftSilent('watch', 'task', this.value)"
                placeholder="Astral lookout / task..." class="md-input flex-1 min-w-[140px] py-1 text-xs" />
              <button type="button" onclick="SR5AllyHomunculus.addWatcher()" class="md-btn-filled py-1 px-2.5 text-xs">+ Summon Watcher</button>
            </div>
          </div>

          ${watchers.length ? watchers.map((/** @type {any} */ w, /** @type {number} */ idx) => {
            const wf = Math.max(1, Number(w.force ?? 1));
            const mental = Math.max(1, wf - 2);
            const skR = Math.ceil(wf / 2);
            return `
              <div class="md-card-inner p-2.5 rounded-lg flex flex-wrap items-center justify-between gap-2">
                <div class="min-w-0 flex-1">
                  <div class="font-bold" style="color: var(--md-primary);">${esc(w.label)} <span class="md-badge-secondary px-1.5 py-0.5 text-[10px] ml-1">F${wf} | Mental ${mental} | Skills R${skR} | Ast Init ${wf * 2}+1d6</span></div>
                  <div class="md-body-sm">${esc(w.task)}</div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <span class="font-bold" style="color: var(--md-tertiary);">${w.hoursLeft}h</span>
                  <button type="button" onclick="SR5AllyHomunculus.modCounter('watchers', ${idx}, 'hoursLeft', -1, 0, 24)" class="md-btn-outlined py-0 px-2 text-[10px]" style="height:24px;">-1h</button>
                  <button aria-label="Remove" type="button" onclick="SR5AllyHomunculus.removeItem('watchers', ${idx})" class="md-icon-btn w-6 h-6 text-xs">&times;</button>
                </div>
              </div>
            `;
          }).join("") : '<div class="md-body-sm">No active Watchers (lasts Force &times; net hits hours; cannot be banished).</div>'}
        </div>

        <!-- ACTIVE ALLY SPIRITS (LIVE DAMAGE & EDGE) -->
        ${allies.length ? `
          <div class="space-y-2 pt-2 border-t md-divider">
            <span class="md-overline block text-[10px]">Active Ally Spirits (${allies.length})</span>
            ${allies.map((/** @type {any} */ a, /** @type {number} */ idx) => {
              const af = Math.max(1, Number(a.force ?? 1));
              const maxCm = 8 + Math.ceil(af / 2);
              const maxEdge = Math.max(1, Number(a.edgeMax ?? conjurerEdge));
              const edgeLeft = Math.max(0, maxEdge - Number(a.edgeUsed ?? 0));
              return `
                <div class="md-card-inner p-3 rounded-lg space-y-1.5">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <b style="color: var(--md-primary);">${esc(a.name)}</b>
                      <span class="md-badge-tertiary px-1.5 py-0.5 text-[10px] ml-1">F${af} | ${esc(a.form)}</span>
                    </div>
                    <div class="flex items-center gap-2">
                      <span style="color: var(--md-error);">Dmg ${Number(a.damage ?? 0)}/${maxCm}:</span>
                      <button aria-label="Decrease" type="button" onclick="SR5AllyHomunculus.modCounter('allySpirits', ${idx}, 'damage', -1, 0, ${maxCm})" class="md-icon-btn w-5 h-5 text-xs">-</button>
                      <button type="button" onclick="SR5AllyHomunculus.modCounter('allySpirits', ${idx}, 'damage', 1, 0, ${maxCm})" class="md-btn-error py-0 px-1.5 text-[10px]" style="height:22px;">+1</button>
                      <span>Edge ${edgeLeft}/${maxEdge}:</span>
                      <button aria-label="Decrease" type="button" onclick="SR5AllyHomunculus.modCounter('allySpirits', ${idx}, 'edgeUsed', 1, 0, ${maxEdge})" class="md-icon-btn w-5 h-5 text-xs">-</button>
                      <button aria-label="Increase" type="button" onclick="SR5AllyHomunculus.modCounter('allySpirits', ${idx}, 'edgeUsed', -1, 0, ${maxEdge})" class="md-icon-btn w-5 h-5 text-xs">+</button>
                    </div>
                  </div>
                  <div class="md-body-sm text-[10px]">Attrs ${af} | Hardened Arm ${af * 2} | Init ${af * 2}+2d6 (Ast ${af * 2}+3d6)</div>
                </div>
              `;
            }).join("")}
          </div>
        ` : ""}

        <!-- ACTIVE HOMUNCULI (LIVE DAMAGE) -->
        ${homs.length ? `
          <div class="space-y-2 pt-2 border-t md-divider">
            <span class="md-overline block text-[10px]">Active Homunculi (${homs.length})</span>
            ${homs.map((/** @type {any} */ hm, /** @type {number} */ idx) => {
              const hf = Math.max(1, Number(hm.force ?? 1));
              const matObj = mats.find((/** @type {any} */ m) => m.code === hm.material) || mats[0];
              const structBod = Number(hm.structure ?? matObj?.structure ?? 4);
              const armVal = Number(hm.armor ?? matObj?.armor ?? 6);
              const maxCm = 8 + Math.ceil(structBod / 2);
              return `
                <div class="md-card-inner p-3 rounded-lg flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <b style="color: var(--md-tertiary);">${esc(hm.name)}</b>
                    <span class="md-badge-secondary px-1.5 py-0.5 text-[10px] ml-1">F${hf} | BOD ${structBod} | Arm ${armVal}</span>
                    <div class="md-body-sm text-[10px]">Task: ${esc(hm.task || "Standby")}</div>
                  </div>
                  <div class="flex items-center gap-1">
                    <span style="color: var(--md-error);">Dmg ${Number(hm.damage ?? 0)}/${maxCm}:</span>
                    <button aria-label="Decrease" type="button" onclick="SR5AllyHomunculus.modCounter('homunculi', ${idx}, 'damage', -1, 0, ${maxCm})" class="md-icon-btn w-5 h-5 text-xs">-</button>
                    <button type="button" onclick="SR5AllyHomunculus.modCounter('homunculi', ${idx}, 'damage', 1, 0, ${maxCm})" class="md-btn-error py-0 px-1.5 text-[10px]" style="height:22px;">+1</button>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : ""}
      </div>
    `;
  }

  return {
    setTab,
    setDraftSilent,
    setDraft,
    calcAllyKarma,
    addAllyPowerFromSelect,
    removeAllyPower,
    addAllySkillFromSelect,
    removeAllySkill,
    addAllySpellFromSelect,
    removeAllySpell,
    addAlly,
    sendAllyFormulaToDowntime,
    sendAllyBindingToDowntime,
    addHomunculus,
    sendHomunculusToDowntime,
    addWatcher,
    modCounter,
    removeItem,
    renderPanel,
    renderPlayPanel
  };
})();
