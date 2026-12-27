// @ts-check
/**
 * SIXTH WORLD NEXUS UI - GENERAL CRAFTING, BUILD/REPAIR & FABRICATION WORKSHOP
 * Täcker SR5 Build/Repair (Armorer, Mechanic, Hardware, Cybertechnology) samt
 * Artisan, Forgery och Software-projekt, med automatisk Safehouse-verkstadsbonus
 * och direktloggning till SR5CampaignDowntime Extended Tests.
 * 100% offline (file:///), noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5GeneralCrafting = (function() {
  const REPAIR_SKILLS = [
    "Armorer",
    "Automotive Mechanic",
    "Aeronautics Mechanic",
    "Nautical Mechanic",
    "Industrial Mechanic",
    "Hardware",
    "Cybertechnology"
  ];

  const FABRICATION_DISCIPLINES = [
    { id: "artisan",  skill: "Artisan",  attr: "INT", unit: "1 Day",  label: "Artisan / Custom Craft" },
    { id: "forgery",  skill: "Forgery",  attr: "LOG", unit: "1 Hour", label: "Forgery / Fake Docs & Passes" },
    { id: "software", skill: "Software", attr: "LOG", unit: "1 Day",  label: "Software / Agent / Program Coding" },
    { id: "armorer",  skill: "Armorer",  attr: "LOG", unit: "1 Hour", label: "Ammo Reloading / Mundane Fabrication" },
    { id: "hardware", skill: "Hardware", attr: "LOG", unit: "1 Hour", label: "Electronics / DIY Hardware Build" }
  ];

  let repairDraft = {
    mode: "repair", // repair | mod
    itemName: "",
    ownedRef: "",   // e.g. "weapon:0"
    skill: "Armorer",
    damageBoxes: 4,
    modThreshold: 8,
    modUnit: "1 Hour",
    itemCost: 2000
  };

  let fabDraft = {
    discipline: "artisan",
    projectName: "",
    threshold: 12,
    unit: "1 Day"
  };

  let brMods = {
    condition: "standard",
    tools: "adequate",
    plans: "available"
  };

  function getRefTable(col) {
    const reg = /** @type {any} */ (window).SR5Registry;
    return reg?.getCollection?.("reference_tables", col, true) || [];
  }

  /**
   * @param {string} key
   * @param {any} val
   */
  function setBuildRepairMod(key, val) {
    if (key === "condition" || key === "tools" || key === "plans") {
      /** @type {any} */ (brMods)[key] = String(val || "");
      /** @type {any} */ (window).AppStore?.update(() => {});
    }
  }

  /**
   * Beräknar SR5 Core Build/Repair-modifikation (Working Conditions + Tools + Plans/AR/Memory).
   * @param {any} sheet
   */
  function getBuildRepairMod(sheet) {
    const conds = getRefTable("buildRepairConditions");
    const tools = getRefTable("buildRepairTools");
    const plans = getRefTable("buildRepairPlans");
    const cObj = conds.find((/** @type {any} */ x) => x.code === brMods.condition) || { mod: 0, name: "Standard (0)" };
    const tObj = tools.find((/** @type {any} */ x) => x.code === brMods.tools) || { mod: 0, name: "Adequate (0)" };
    const pObj = plans.find((/** @type {any} */ x) => x.code === brMods.plans) || { mod: 0, name: "Available Plans (+1)" };
    const logVal = Number(sheet?.attrs?.LOG?.total ?? 5);
    const planMod = pObj.memoryPenalty ? (logVal >= 5 ? 0 : -(5 - logVal)) : Number(pObj.mod ?? 0);
    const total = Number(cObj.mod ?? 0) + Number(tObj.mod ?? 0) + planMod;
    return { total, condMod: Number(cObj.mod ?? 0), toolMod: Number(tObj.mod ?? 0), planMod, cObj, tObj, pObj };
  }

  /**
   * Delad, hopfällbar Build/Repair-modifierarlist för alla tekniska arbetsbänkar.
   * @param {any} sheet
   */
  function renderBuildRepairModStrip(sheet) {
    const conds = getRefTable("buildRepairConditions");
    const tools = getRefTable("buildRepairTools");
    const plans = getRefTable("buildRepairPlans");
    const m = getBuildRepairMod(sheet);
    const sign = m.total > 0 ? `+${m.total}` : String(m.total);
    const badgeCls = m.total > 0 ? "md-badge-primary" : (m.total < 0 ? "md-badge-error" : "md-badge-secondary");

    return `
      <details class="swn-hud-fold" data-fold-id="ws-br-mods">
        <summary class="swn-hud-fold-sum">
          <span class="swn-fold-left">
            <span class="swn-fold-chevron">&gt;</span>
            <span>Build / Repair Modifiers (Conditions, Tools &amp; Plans)</span>
            <span class="${badgeCls} px-2 py-0.5 text-[10px] mono font-bold">${sign}d6</span>
          </span>
          <span class="md-body-sm mono text-[11px]">${esc(m.cObj.name)} | ${esc(m.tObj.name)} | ${esc(m.pObj.name)}</span>
        </summary>
        <div class="swn-fold-body grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs mono">
          <label class="space-y-1">
            <span class="md-overline block text-[10px]">Working Conditions</span>
            <select onchange="SR5GeneralCrafting.setBuildRepairMod('condition', this.value)" class="md-select w-full py-1 text-xs">
              ${conds.map((/** @type {any} */ c) => `<option value="${esc(c.code)}" ${brMods.condition === c.code ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
            </select>
          </label>
          <label class="space-y-1">
            <span class="md-overline block text-[10px]">Tools &amp; Parts</span>
            <select onchange="SR5GeneralCrafting.setBuildRepairMod('tools', this.value)" class="md-select w-full py-1 text-xs">
              ${tools.map((/** @type {any} */ t) => `<option value="${esc(t.code)}" ${brMods.tools === t.code ? "selected" : ""}>${esc(t.name)}</option>`).join("")}
            </select>
          </label>
          <label class="space-y-1">
            <span class="md-overline block text-[10px]">Plans / Reference</span>
            <select onchange="SR5GeneralCrafting.setBuildRepairMod('plans', this.value)" class="md-select w-full py-1 text-xs">
              ${plans.map((/** @type {any} */ p) => `<option value="${esc(p.code)}" ${brMods.plans === p.code ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
            </select>
          </label>
        </div>
      </details>
    `;
  }

  /** @param {any} s */
  function esc(s) {
    const fn = /** @type {any} */ (window).escHtml;
    return fn ? fn(s) : String(s ?? "");
  }

  /**
   * @param {any} state
   * @param {string} skillName
   */
  function getSkillRating(state, skillName) {
    const sk = state?.skills;
    if (!sk) return 0;
    if (Array.isArray(sk)) {
      const hit = sk.find((/** @type {any} */ s) => String(s?.name || "").toLowerCase() === String(skillName).toLowerCase());
      return Number(hit?.rating ?? 0);
    }
    return Number(sk[skillName] ?? 0);
  }

  /**
   * Kontrollerar om rollpersonen har relevant Safehouse-verkstad (+2 tärningar).
   * @param {any} state
   * @param {string} skillName
   */
  function getFacilityBonus(state, skillName) {
    const meta = state?.safehouseMeta || {};
    const allAddons = new Set();
    for (const entry of Object.values(meta)) {
      if (entry && Array.isArray(entry.addons)) {
        for (const a of entry.addons) allAddons.add(a);
      }
    }
    if (skillName === "Armorer" && allAddons.has("armorer_shop")) return { bonus: 2, source: "Hidden Armorer's Workshop" };
    if (/Mechanic/i.test(skillName) && allAddons.has("garage_bay")) return { bonus: 2, source: "Vehicle & Drone Repair Bay" };
    return { bonus: 0, source: "" };
  }

  /**
   * @param {any} state
   */
  function getOwnedHardwareList(state) {
    const st = state || {};
    /** @type {Array<{ ref: string, type: string, idx: number, label: string, group: string }>} */
    const out = [];
    const groups = [
      { type: "weapon",  group: "Weapon",  arr: st.weapons },
      { type: "armor",   group: "Armor",   arr: st.armors },
      { type: "vehicle", group: "Vehicle", arr: st.vehicles },
      { type: "gear",    group: "Gear",    arr: st.gear },
      { type: "aug",     group: "Aug",     arr: st.augmentations }
    ];
    for (const g of groups) {
      if (!Array.isArray(g.arr)) continue;
      g.arr.forEach((it, idx) => {
        if (it) out.push({ ref: `${g.type}:${idx}`, type: g.type, idx, label: String(it.name || it.id || "Item"), group: g.group });
      });
    }
    return out;
  }

  function openSelectedModOverlay() {
    const ref = String(repairDraft.ownedRef || "");
    const parts = ref.split(":");
    if (parts.length !== 2) return;
    const type = parts[0];
    const idx = parseInt(parts[1], 10);
    const wb = /** @type {any} */ (window).SR5Workbench;
    if (wb && typeof wb.open === "function" && !isNaN(idx)) {
      wb.open(type, idx);
    }
  }

  /**
   * @param {string} group
   * @param {string} key
   * @param {any} val
   */
  function setField(group, key, val) {
    if (group === "repair") {
      if (key === "mode" || key === "itemName" || key === "skill" || key === "ownedRef" || key === "modUnit") {
        /** @type {any} */ (repairDraft)[key] = String(val ?? "");
      } else if (key === "damageBoxes") {
        repairDraft.damageBoxes = Math.max(1, Math.min(30, parseInt(String(val), 10) || 1));
      } else if (key === "modThreshold") {
        repairDraft.modThreshold = Math.max(1, Math.min(100, parseInt(String(val), 10) || 1));
      } else if (key === "itemCost") {
        repairDraft.itemCost = Math.max(0, parseInt(String(val), 10) || 0);
      }
    } else if (group === "fab") {
      if (key === "discipline") {
        fabDraft.discipline = String(val || "artisan");
        const disc = FABRICATION_DISCIPLINES.find(d => d.id === fabDraft.discipline);
        if (disc) fabDraft.unit = disc.unit;
      } else if (key === "projectName" || key === "unit") {
        /** @type {any} */ (fabDraft)[key] = String(val ?? "");
      } else if (key === "threshold") {
        fabDraft.threshold = Math.max(1, Math.min(100, parseInt(String(val), 10) || 1));
      }
    }
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /**
   * @param {string} name
   * @param {number} pool
   * @param {number} threshold
   * @param {string} unit
   * @param {string} notes
   * @param {boolean} [deliverToGear]
   */
  function startCraftingTest(name, pool, threshold, unit, notes, deliverToGear) {
    const dt = /** @type {any} */ (window).SR5CampaignDowntime;
    if (!dt || typeof dt.startBranchTest !== "function") return;
    const reward = deliverToGear
      ? { listKey: "gear", item: { name, rating: 1, qty: 1, crafted: true, children: [] } }
      : null;
    dt.startBranchTest("crafting", name, pool, threshold, unit, notes, reward);
  }

  /**
   * @param {any} state
   * @param {any} sheet
   */
  function renderPanel(state, sheet) {
    const st = state || {};
    const sh = sheet || {};
    const logAttr = Number(sh?.attrs?.LOG?.total ?? 0);
    const intAttr = Number(sh?.attrs?.INT?.total ?? 0);

    // 1. Build, Repair & Modifications beräkning
    const brInfo = getBuildRepairMod(sh);
    const isModMode = repairDraft.mode === "mod";
    const ownedHw = getOwnedHardwareList(st);
    if (!repairDraft.ownedRef && ownedHw.length > 0) repairDraft.ownedRef = ownedHw[0].ref;
    const selHw = ownedHw.find(h => h.ref === repairDraft.ownedRef) || null;
    const repSkill = getSkillRating(st, repairDraft.skill);
    const fac = getFacilityBonus(st, repairDraft.skill);
    const repPool = Math.max(0, logAttr + repSkill + fac.bonus + brInfo.total);
    const boxes = Math.max(1, Number(repairDraft.damageBoxes ?? 4));
    const repThreshold = isModMode ? Math.max(1, Number(repairDraft.modThreshold ?? 8)) : boxes;
    const repUnit = isModMode ? (repairDraft.modUnit || "1 Hour") : (boxes >= 7 ? "1 Day" : "1 Hour");
    const partsPct = boxes >= 10 ? 0.5 : (boxes >= 7 ? 0.25 : (boxes >= 4 ? 0.15 : 0.1));
    const partsCost = isModMode
      ? Math.max(0, Number(repairDraft.itemCost ?? 0))
      : Math.round(Math.max(0, Number(repairDraft.itemCost ?? 0)) * partsPct);
    const repName = (repairDraft.itemName || "").trim()
      || (isModMode
        ? `Modify ${selHw ? selHw.label : "Hardware"} (${repairDraft.skill})`
        : `Repair (${repairDraft.skill}, ${boxes} boxes)`);

    // 2. Fabrication / Artisan / Forgery / Software
    const disc = FABRICATION_DISCIPLINES.find(d => d.id === fabDraft.discipline) || FABRICATION_DISCIPLINES[0];
    const fabSkill = getSkillRating(st, disc.skill);
    const fabAttrVal = disc.attr === "INT" ? intAttr : logAttr;
    const fabPool = Math.max(0, fabAttrVal + fabSkill + brInfo.total);
    const fabName = (fabDraft.projectName || "").trim() || `${disc.label}`;

    const dt = /** @type {any} */ (window).SR5CampaignDowntime;
    const branchExtHtml = dt && typeof dt.renderBranchExtendedPanel === "function"
      ? dt.renderBranchExtendedPanel("crafting", {
          title: "General Crafting & Repair",
          defaultName: fabName,
          defaultPool: Math.max(1, repPool),
          defaultThreshold: Math.max(1, fabDraft.threshold),
          defaultUnit: fabDraft.unit,
          defaultNotes: `${disc.skill} + ${disc.attr}`,
          placeholder: "Custom repair, artisan, forgery, or software project...",
          hint: "Start a Build/Repair or Fabrication test above, or log any custom Extended Test directly here."
        })
      : "";

    return `
      <div class="space-y-4 text-xs mono">
        ${branchExtHtml}
        ${renderBuildRepairModStrip(sh)}

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <!-- BUILD, REPAIR & MODIFICATIONS BENCH -->
          <div class="md-card p-5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="md-overline">Maintenance, Repair &amp; Modifications</span>
                <h3 class="md-title">Build, Repair &amp; Mod Bench</h3>
              </div>
              <div class="flex items-center gap-1.5">
                <button type="button" onclick="SR5GeneralCrafting.setField('repair', 'mode', 'repair')"
                  class="md-chip py-0.5 px-2 text-[11px] ${!isModMode ? "selected" : ""}">Repair</button>
                <button type="button" onclick="SR5GeneralCrafting.setField('repair', 'mode', 'mod')"
                  class="md-chip py-0.5 px-2 text-[11px] ${isModMode ? "selected" : ""}">Modification</button>
                <span class="md-badge-primary px-2 py-0.5 font-bold">${repPool}d6${fac.bonus ? ` (+${fac.bonus})` : ""}</span>
              </div>
            </div>

            ${isModMode ? `
              <div class="flex flex-wrap items-end gap-2">
                <label class="flex-1 min-w-[180px] space-y-1">
                  <span class="md-overline block text-[10px]">Owned Item to Modify (${ownedHw.length})</span>
                  <select onchange="SR5GeneralCrafting.setField('repair', 'ownedRef', this.value)" class="md-select w-full py-1 text-xs" ${ownedHw.length === 0 ? "disabled" : ""}>
                    ${ownedHw.length ? ownedHw.map(h => `<option value="${esc(h.ref)}" ${repairDraft.ownedRef === h.ref ? "selected" : ""}>[${esc(h.group)}] ${esc(h.label)}</option>`).join("") : `<option value="">-- No owned hardware yet --</option>`}
                  </select>
                </label>
                <button type="button" onclick="SR5GeneralCrafting.openSelectedModOverlay()" ${ownedHw.length === 0 ? "disabled" : ""}
                  class="md-btn-tonal py-1 px-2.5 text-xs shrink-0 disabled:opacity-35">
                  Mod Overlay &rarr;
                </button>
              </div>
            ` : ""}

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label class="space-y-1">
                <span class="md-overline block text-[10px]">${isModMode ? "Modification Task / Note" : "Damaged Item / Chassis"}</span>
                <input type="text" value="${esc(repairDraft.itemName)}" onchange="SR5GeneralCrafting.setField('repair', 'itemName', this.value)"
                  placeholder="${isModMode ? "e.g. Install Smartgun, Chameleon Coating..." : "e.g. Ares Alpha, Roto-Drone..."}" class="md-input w-full py-1 text-xs" />
              </label>
              <label class="space-y-1">
                <span class="md-overline block text-[10px]">${isModMode ? "Modification Skill" : "Repair Skill"}</span>
                <select onchange="SR5GeneralCrafting.setField('repair', 'skill', this.value)" class="md-select w-full py-1 text-xs">
                  ${REPAIR_SKILLS.map(sk => `<option value="${esc(sk)}" ${repairDraft.skill === sk ? "selected" : ""}>${esc(sk)} (R${getSkillRating(st, sk)})</option>`).join("")}
                </select>
              </label>
              ${isModMode ? `
                <label class="space-y-1">
                  <span class="md-overline block text-[10px]">Mod Threshold</span>
                  <input type="number" min="1" max="100" value="${repThreshold}" onchange="SR5GeneralCrafting.setField('repair', 'modThreshold', this.value)"
                    class="md-input w-full py-1 text-center font-bold text-xs" />
                </label>
                <label class="space-y-1">
                  <span class="md-overline block text-[10px]">Interval</span>
                  <select onchange="SR5GeneralCrafting.setField('repair', 'modUnit', this.value)" class="md-select w-full py-1 text-xs">
                    ${["10 Minutes", "1 Hour", "1 Day", "1 Week"].map(u => `<option value="${u}" ${repUnit === u ? "selected" : ""}>${u}</option>`).join("")}
                  </select>
                </label>
              ` : `
                <label class="space-y-1">
                  <span class="md-overline block text-[10px]">Damage Boxes to Repair</span>
                  <input type="number" min="1" max="30" value="${boxes}" onchange="SR5GeneralCrafting.setField('repair', 'damageBoxes', this.value)"
                    class="md-input w-full py-1 text-center font-bold text-xs" />
                </label>
                <label class="space-y-1">
                  <span class="md-overline block text-[10px]">Item Base Cost (&yen;)</span>
                  <input type="number" min="0" step="100" value="${repairDraft.itemCost}" onchange="SR5GeneralCrafting.setField('repair', 'itemCost', this.value)"
                    class="md-input w-full py-1 text-center font-bold text-xs" />
                </label>
              `}
            </div>

            <div class="md-card-inner p-3 space-y-1">
              <div>Extended Test: <b>${esc(repairDraft.skill)} (${repSkill}) + LOG (${logAttr})${fac.bonus ? ` + ${fac.bonus} (${esc(fac.source)})` : ""}</b></div>
              <div>Threshold: <b>${repThreshold}</b> | Interval: <b>${repUnit}</b>${isModMode ? "" : ` | Est. Parts: <b>${partsCost.toLocaleString()}&yen;</b> (${Math.round(partsPct * 100)}%)`}</div>
            </div>

            <div class="flex justify-end">
              <button type="button"
                onclick="SR5GeneralCrafting.startCraftingTest('${esc(repName).replace(/'/g, "\\'")}', ${Math.max(1, repPool)}, ${repThreshold}, '${repUnit}', '${esc(repairDraft.skill)} + LOG${isModMode ? " (Modification)" : ` (Parts ${partsCost}¥)`}')"
                class="md-btn-filled py-1 px-3 text-xs">
                ${isModMode ? "+ Start Modification Test" : "+ Start Repair Extended Test"}
              </button>
            </div>
          </div>

          <!-- ARTISAN, FORGERY & FABRICATION -->
          <div class="md-card p-5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="md-overline">Artisan, Forgery &amp; Coding</span>
                <h3 class="md-title">General Fabrication</h3>
              </div>
              <span class="md-badge-primary px-2.5 py-0.5 font-bold">Pool: ${fabPool}d6 (${disc.skill} ${fabSkill} + ${disc.attr} ${fabAttrVal})</span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label class="space-y-1">
                <span class="md-overline block text-[10px]">Craft Discipline</span>
                <select onchange="SR5GeneralCrafting.setField('fab', 'discipline', this.value)" class="md-select w-full py-1 text-xs">
                  ${FABRICATION_DISCIPLINES.map(d => `<option value="${d.id}" ${fabDraft.discipline === d.id ? "selected" : ""}>${esc(d.label)}</option>`).join("")}
                </select>
              </label>
              <label class="space-y-1">
                <span class="md-overline block text-[10px]">Project Name</span>
                <input type="text" value="${esc(fabDraft.projectName)}" onchange="SR5GeneralCrafting.setField('fab', 'projectName', this.value)"
                  placeholder="e.g. Forged Corp Keycard, Custom Jacket..." class="md-input w-full py-1 text-xs" />
              </label>
              <label class="space-y-1">
                <span class="md-overline block text-[10px]">Threshold</span>
                <input type="number" min="1" max="100" value="${fabDraft.threshold}" onchange="SR5GeneralCrafting.setField('fab', 'threshold', this.value)"
                  class="md-input w-full py-1 text-center font-bold text-xs" />
              </label>
              <label class="space-y-1">
                <span class="md-overline block text-[10px]">Interval</span>
                <select onchange="SR5GeneralCrafting.setField('fab', 'unit', this.value)" class="md-select w-full py-1 text-xs">
                  ${["10 Minutes", "1 Hour", "1 Day", "1 Week"].map(u => `<option value="${u}" ${fabDraft.unit === u ? "selected" : ""}>${u}</option>`).join("")}
                </select>
              </label>
            </div>

            <div class="md-card-inner p-3 space-y-1">
              <div>Test: <b>${esc(disc.skill)} (${fabSkill}) + ${disc.attr} (${fabAttrVal})</b> | Threshold <b>${fabDraft.threshold}</b> (${esc(fabDraft.unit)})</div>
              <div class="md-body-sm">Logs directly into the master Downtime &amp; Extended Tests tracker.</div>
            </div>

            <div class="flex justify-end">
              <button type="button"
                onclick="SR5GeneralCrafting.startCraftingTest('${esc(fabName).replace(/'/g, "\\'")}', ${Math.max(1, fabPool)}, ${fabDraft.threshold}, '${esc(fabDraft.unit)}', '${esc(disc.skill)} + ${disc.attr}', true)"
                class="md-btn-tonal py-1 px-3 text-xs">
                + Start Fabrication Test
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  return {
    setField,
    setBuildRepairMod,
    getBuildRepairMod,
    renderBuildRepairModStrip,
    openSelectedModOverlay,
    startCraftingTest,
    renderPanel
  };
})();
