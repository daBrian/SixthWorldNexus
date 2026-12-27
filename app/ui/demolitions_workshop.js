// @ts-check
/**
 * SIXTH WORLD NEXUS UI - DEMOLITIONS & EXPLOSIVES WORKSHOP
 * Databasdriven laddningsbyggare (SR5): väljer sprängämne & detonator från SR5Registry,
 * beräknar effektiv Rating, DV (Rating x sqrt(kg)), tamping/shaped charge, blast falloff
 * och låter spelaren spara färdigriggade laddningar på rollpersonen.
 * 100% offline (file:///), noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5DemolitionsWorkshop = (function() {
  let draft = {
    label: "",
    compoundName: "",
    rating: 6,
    kg: 1,
    detonatorName: "",
    placement: "open", // open | tamped | shaped_180 | shaped_90
    netHits: 0
  };

  /** @param {any} s */
  function esc(s) {
    const fn = /** @type {any} */ (window).escHtml;
    return fn ? fn(s) : String(s ?? "");
  }

  function getDbExplosives() {
    const reg = /** @type {any} */ (window).SR5Registry;
    const all = reg?.getCollection?.("gear", "gears") || [];
    const list = all.filter((/** @type {any} */ g) => g && g.category === "Explosives" && !Object.prototype.hasOwnProperty.call(g, "hide"));
    const detonators = [];
    const compounds = [];
    for (const item of list) {
      const nm = String(item.name || "");
      const isDet = /\bdetonator\b|\bblasting cap\b|\btimer\b|\btrigger\b|\bradio\b/i.test(nm) && !/cord/i.test(nm);
      if (isDet) detonators.push(item);
      else compounds.push(item);
    }
    return { compounds, detonators };
  }

  function getRefExplosives() {
    const reg = /** @type {any} */ (window).SR5Registry;
    return reg?.getCollection?.("reference_tables", "explosives", true) || [];
  }

  /**
   * @param {any} comp
   * @param {number} chosenRating
   */
  function resolveCompoundMeta(comp, chosenRating) {
    const name = String(comp?.name || "");
    const rawRating = Number(comp?.rating ?? 0);
    const costRaw = String(comp?._cost?.raw ?? comp?.cost ?? "0");
    const isVariableRating = /\bRating\b/i.test(costRaw) && rawRating > 1;
    const maxRating = isVariableRating ? Math.min(25, rawRating) : Math.max(1, rawRating || 6);
    const effectiveBaseRating = isVariableRating
      ? Math.max(1, Math.min(maxRating, Number(chosenRating || 6)))
      : (rawRating > 0 && rawRating <= 30 ? rawRating : 6);

    const refList = getRefExplosives();
    const refMatch = refList.find((/** @type {any} */ r) =>
      name.toLowerCase().includes(String(r.name || "").toLowerCase().split(" ")[0])
    );
    const falloff = Number(refMatch?.falloff ?? (effectiveBaseRating >= 6 ? 2 : 1));
    return { isVariableRating, maxRating, effectiveBaseRating, falloff };
  }

  /**
   * @param {any} state
   * @param {any} sheet
   */
  function evaluateCharge(state, sheet) {
    const { compounds, detonators } = getDbExplosives();
    const comp = compounds.find((/** @type {any} */ c) => c.name === draft.compoundName) || compounds[0] || null;
    const det = detonators.find((/** @type {any} */ d) => d.name === draft.detonatorName) || null;
    const meta = resolveCompoundMeta(comp, draft.rating);

    const kg = Math.max(0.1, Math.min(500, Number(draft.kg) || 1));
    const netHits = Math.max(0, Math.min(15, parseInt(String(draft.netHits || 0), 10) || 0));
    const effRating = meta.effectiveBaseRating + netHits;
    const rawDv = effRating * Math.sqrt(kg);

    let dvMult = 1;
    let placementLabel = "Open / Untamped";
    let blastNote = "Spherical blast";
    if (draft.placement === "tamped") {
      dvMult = 1.5;
      placementLabel = "Tamped / Confined (+50% DV)";
      blastNote = "Confined blast against barrier";
    } else if (draft.placement === "shaped_180") {
      dvMult = 1.25;
      placementLabel = "Shaped Charge (180° Cone)";
      blastNote = "Directional hemisphere";
    } else if (draft.placement === "shaped_90") {
      dvMult = 1.5;
      placementLabel = "Shaped Charge (90° Tight)";
      blastNote = "Focused breaching jet";
    }

    const finalDv = Math.max(1, Math.floor(rawDv * dvMult));
    const falloff = meta.falloff;
    const blastRadius = Math.max(1, Math.ceil(finalDv / falloff));

    const formula = /** @type {any} */ (window).SR5Formula;
    const unitCost = (comp && formula) ? formula.evalCost(comp, { rating: meta.effectiveBaseRating }) : 0;
    const detCost = (det && formula) ? formula.evalCost(det, { rating: 1 }) : 0;
    const totalCost = Math.round(unitCost * kg + detCost);

    const logAttr = Number(sheet?.attrs?.LOG?.total ?? 0);
    const skills = state?.skills || {};
    const demoSkill = Number(
      Array.isArray(skills)
        ? (skills.find((/** @type {any} */ s) => String(s?.name || "").toLowerCase() === "demolitions")?.rating ?? 0)
        : (skills.Demolitions ?? 0)
    );
    const brMod = (/** @type {any} */ (window).SR5GeneralCrafting && typeof (/** @type {any} */ (window).SR5GeneralCrafting).getBuildRepairMod === "function")
      ? Number((/** @type {any} */ (window).SR5GeneralCrafting).getBuildRepairMod(sheet)?.total ?? 0)
      : 0;
    const demoPool = Math.max(0, logAttr + demoSkill + brMod);

    return {
      comp,
      det,
      meta,
      kg,
      netHits,
      effRating,
      finalDv,
      falloff,
      blastRadius,
      placementLabel,
      blastNote,
      totalCost,
      demoPool,
      demoSkill,
      logAttr
    };
  }

  /**
   * @param {string} key
   * @param {any} val
   */
  function setField(key, val) {
    if (key === "label" || key === "compoundName" || key === "detonatorName" || key === "placement") {
      /** @type {any} */ (draft)[key] = String(val ?? "");
    } else if (key === "kg") {
      draft.kg = Math.max(0.1, Math.min(500, parseFloat(String(val)) || 0.5));
    } else if (key === "rating") {
      draft.rating = Math.max(1, Math.min(25, parseInt(String(val), 10) || 1));
    } else if (key === "netHits") {
      draft.netHits = Math.max(0, Math.min(15, parseInt(String(val), 10) || 0));
    }
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  function saveCharge() {
    const store = /** @type {any} */ (window).AppStore;
    const calc = /** @type {any} */ (window).SR5Calculator;
    if (!store) return;
    const state = store.state;
    const sheet = calc ? calc.compute(state) : {};
    const ev = evaluateCharge(state, sheet);
    if (!ev.comp) return;

    const label = (draft.label || "").trim() || `${ev.comp.name} (${ev.kg} kg)`;
    store.update((/** @type {any} */ st) => {
      st.riggedCharges = Array.isArray(st.riggedCharges) ? st.riggedCharges : [];
      st.riggedCharges.unshift({
        id: `chg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label,
        compound: ev.comp.name,
        rating: ev.meta.effectiveBaseRating,
        kg: ev.kg,
        detonator: ev.det ? ev.det.name : "None",
        placement: ev.placementLabel,
        dv: `${ev.finalDv}P`,
        falloff: `-${ev.falloff}/m`,
        radiusM: ev.blastRadius,
        cost: ev.totalCost
      });
    });
    draft.label = "";
  }

  function sendChargeToDowntime() {
    const store = /** @type {any} */ (window).AppStore;
    const calc = /** @type {any} */ (window).SR5Calculator;
    const dt = /** @type {any} */ (window).SR5CampaignDowntime;
    if (!store || !dt || typeof dt.startBranchTest !== "function") return;
    const sh = calc ? calc.compute(store.state) : {};
    const ev = evaluateCharge(store.state, sh);
    const label = (draft.label || "").trim() || `${ev.comp?.name || "Charge"} (${ev.kg} kg)`;
    const reward = {
      listKey: "riggedCharges",
      item: {
        label,
        compound: ev.comp?.name || "Explosive",
        rating: ev.meta.effectiveBaseRating,
        kg: ev.kg,
        detonator: ev.det ? ev.det.name : "None",
        placement: ev.placementLabel,
        dv: `${ev.finalDv}P`,
        falloff: `-${ev.falloff}/m`,
        radiusM: ev.blastRadius,
        cost: ev.totalCost
      }
    };
    dt.startBranchTest("demolitions", `Rig ${label}`, Math.max(1, ev.demoPool), Math.max(4, ev.meta.effectiveBaseRating), "10 Minutes", `Demolitions + LOG | DV ${ev.finalDv}P`, reward);
  }

  /** @param {number} idx */
  function removeCharge(idx) {
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      if (Array.isArray(st.riggedCharges) && idx >= 0 && idx < st.riggedCharges.length) st.riggedCharges.splice(idx, 1);
    });
  }

  /** @param {number} gearIdx */
  function removeOwnedExplosive(gearIdx) {
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      if (Array.isArray(st.gear) && gearIdx >= 0 && gearIdx < st.gear.length) st.gear.splice(gearIdx, 1);
    });
  }

  /**
   * @param {any} state
   * @param {any} sheet
   */
  function renderPanel(state, sheet) {
    const st = state || {};
    const { compounds, detonators } = getDbExplosives();
    if (!draft.compoundName && compounds.length > 0) draft.compoundName = compounds[0].name;
    const ev = evaluateCharge(st, sheet);
    const charges = Array.isArray(st.riggedCharges) ? st.riggedCharges : [];
    const ownedExplosives = (Array.isArray(st.gear) ? st.gear : [])
      .map((/** @type {any} */ g, /** @type {number} */ gearIdx) => ({ g, gearIdx }))
      .filter(({ g }) => {
        const def = /** @type {any} */ (window).SR5Registry?.getByName?.("gear", "gears", g?.name || g?.id);
        return def?.category === "Explosives";
      });

    return `
      <div class="space-y-4 text-xs mono">
        <div class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="md-overline">Explosives &amp; Breaching</span>
              <h3 class="md-title">Demolitions Bench</h3>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="md-badge-primary px-2.5 py-0.5 font-bold">Pool: ${ev.demoPool}d6 (Demo ${ev.demoSkill} + LOG ${ev.logAttr})</span>
              <span class="md-badge-tertiary px-2.5 py-0.5 font-bold">DV ${ev.finalDv}P | -${ev.falloff}/m | ${ev.blastRadius}m</span>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <label class="space-y-1">
              <span class="md-overline block text-[10px]">Charge Label</span>
              <input type="text" value="${esc(draft.label)}" onchange="SR5DemolitionsWorkshop.setField('label', this.value)"
                placeholder="e.g. Vault Door Breacher..." class="md-input w-full py-1 text-xs" />
            </label>
            <label class="space-y-1">
              <span class="md-overline block text-[10px]">Explosive Compound (${compounds.length})</span>
              <select onchange="SR5DemolitionsWorkshop.setField('compoundName', this.value)" class="md-select w-full py-1 text-xs">
                ${compounds.map((/** @type {any} */ c) => `<option value="${esc(c.name)}" ${ev.comp?.name === c.name ? "selected" : ""}>${esc(c.name)} (R${c.rating || "?"})</option>`).join("")}
              </select>
            </label>
            <label class="space-y-1">
              <span class="md-overline block text-[10px]">Detonator (${detonators.length})</span>
              <select onchange="SR5DemolitionsWorkshop.setField('detonatorName', this.value)" class="md-select w-full py-1 text-xs">
                <option value="">-- No Detonator --</option>
                ${detonators.map((/** @type {any} */ d) => `<option value="${esc(d.name)}" ${draft.detonatorName === d.name ? "selected" : ""}>${esc(d.name)}</option>`).join("")}
              </select>
            </label>
            <label class="space-y-1">
              <span class="md-overline block text-[10px]">Placement / Shaping</span>
              <select onchange="SR5DemolitionsWorkshop.setField('placement', this.value)" class="md-select w-full py-1 text-xs">
                <option value="open" ${draft.placement === "open" ? "selected" : ""}>Open / Untamped (1.0x)</option>
                <option value="tamped" ${draft.placement === "tamped" ? "selected" : ""}>Tamped / Confined (1.5x DV)</option>
                <option value="shaped_180" ${draft.placement === "shaped_180" ? "selected" : ""}>Shaped Charge 180° (1.25x)</option>
                <option value="shaped_90" ${draft.placement === "shaped_90" ? "selected" : ""}>Shaped Charge 90° (1.5x)</option>
              </select>
            </label>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
            ${ev.meta.isVariableRating ? `
              <label class="space-y-1">
                <span class="md-overline block text-[10px]">Compound Rating (1-${ev.meta.maxRating})</span>
                <input type="number" min="1" max="${ev.meta.maxRating}" value="${ev.meta.effectiveBaseRating}"
                  onchange="SR5DemolitionsWorkshop.setField('rating', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" />
              </label>
            ` : `
              <div class="md-card-inner px-3 py-1.5">
                <span class="md-overline block text-[10px]">Base Rating</span>
                <div class="font-bold">R${ev.meta.effectiveBaseRating}</div>
              </div>
            `}
            <label class="space-y-1">
              <span class="md-overline block text-[10px]">Mass (kg)</span>
              <input type="number" min="0.1" max="500" step="0.25" value="${ev.kg}"
                onchange="SR5DemolitionsWorkshop.setField('kg', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" />
            </label>
            <label class="space-y-1">
              <span class="md-overline block text-[10px]">Demolitions Net Hits</span>
              <input type="number" min="0" max="15" value="${ev.netHits}"
                onchange="SR5DemolitionsWorkshop.setField('netHits', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" />
            </label>
            <div class="flex flex-wrap gap-1.5">
              <button type="button" onclick="SR5DemolitionsWorkshop.saveCharge()" class="md-btn-filled py-1.5 px-3 text-xs flex-1">
                + Rig Charge (${ev.totalCost.toLocaleString()}&yen;)
              </button>
              <button type="button" onclick="SR5DemolitionsWorkshop.sendChargeToDowntime()" class="md-btn-tonal py-1.5 px-2.5 text-xs shrink-0" title="Export Extended Test to GM Downtime Overview">
                + Downtime
              </button>
            </div>
          </div>

          <div class="md-card-inner p-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <b>${esc(ev.comp?.name || "Select Explosive")}</b> &bull; Eff. Rating <b>${ev.effRating}</b> &bull; ${esc(ev.blastNote)}
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="md-badge-error px-2 py-0.5 font-bold">DV ${ev.finalDv}P</span>
              <span class="md-badge-secondary px-2 py-0.5">Falloff -${ev.falloff}/m</span>
              <span class="md-badge-secondary px-2 py-0.5">Radius ${ev.blastRadius}m</span>
              <span class="md-badge-tertiary px-2 py-0.5">${ev.totalCost.toLocaleString()}&yen;</span>
            </div>
          </div>

          ${ownedExplosives.length > 0 ? `
            <div class="pt-2 border-t md-divider space-y-1.5">
              <span class="md-overline block text-[10px]">Owned Explosives &amp; Detonators in Inventory (${ownedExplosives.length})</span>
              <div class="flex flex-wrap gap-1.5">
                ${ownedExplosives.map(({ g, gearIdx }) => `
                  <span class="md-badge-secondary px-2 py-0.5 text-[11px] inline-flex items-center gap-1.5">
                    <span>${esc(g.name)} ${g.rating ? `(R${g.rating})` : ""} x${Number(g.qty ?? 1)}</span>
                    <button type="button" onclick="SR5DemolitionsWorkshop.removeOwnedExplosive(${gearIdx})" class="md-icon-btn w-4 h-4 text-[10px]" title="Remove from inventory">&times;</button>
                  </span>
                `).join("")}
              </div>
            </div>
          ` : ""}
        </div>

        <div class="md-card p-5 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <span class="md-overline">Rigged Charges (${charges.length})</span>
            <button type="button" onclick="if(window.SR5WorkshopView) SR5WorkshopView.openBuilderArea('gear')" class="md-btn-outlined py-0.5 px-2.5 text-[11px]">
              Builder: Buy Explosives &rarr;
            </button>
          </div>
          ${charges.length > 0 ? `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
              ${charges.map((/** @type {any} */ ch, /** @type {number} */ idx) => `
                <div class="md-card-inner p-3 flex items-start justify-between gap-2">
                  <div class="min-w-0 space-y-0.5">
                    <div class="font-bold truncate">${esc(ch.label)}</div>
                    <div class="md-body-sm text-[11px]">${esc(ch.compound)} (R${ch.rating}, ${ch.kg} kg) &bull; Det: ${esc(ch.detonator)}</div>
                    <div class="flex flex-wrap gap-1 pt-1">
                      <span class="md-badge-error px-1.5 py-0.5 text-[10px] font-bold">${esc(ch.dv)}</span>
                      <span class="md-badge-secondary px-1.5 py-0.5 text-[10px]">${esc(ch.falloff)} (${ch.radiusM}m)</span>
                      <span class="md-badge-tertiary px-1.5 py-0.5 text-[10px]">${Number(ch.cost || 0).toLocaleString()}&yen;</span>
                    </div>
                  </div>
                  <button aria-label="Remove" type="button" onclick="SR5DemolitionsWorkshop.removeCharge(${idx})" class="md-icon-btn w-6 h-6 text-xs shrink-0">&times;</button>
                </div>
              `).join("")}
            </div>
          ` : `<div class="md-body-sm">No rigged charges prepared yet. Configure compound, mass, and detonator above to rig a charge.</div>`}
        </div>
      </div>
    `;
  }

  return {
    evaluateCharge,
    setField,
    saveCharge,
    sendChargeToDowntime,
    removeCharge,
    removeOwnedExplosive,
    renderPanel
  };
})();
