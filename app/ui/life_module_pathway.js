// @ts-check
/**
 * SIXTH WORLD NEXUS UI - LIFE MODULES PATHWAY (Run Faster pp. 65-84)
 * Guidad 5-stegs livsbana med:
 * 1. Steg-för-steg-väljare i Run Faster-ordning:
 *    Nationality (1) -> Formative Years (1) -> Teen Years (1) -> Further Education (valfri, 0-1) -> Real Life (upprepningsbar).
 *    Varje steg visar endast moduler ur lifemodules.json för det steget + inline variantväljare.
 * 2. Löpande delsummor per steg (attribut, färdigheter, kunskap, kvaliteter, Karma & ackumulerad summa mot 750K).
 * 3. Visuell tidslinje-SVG över livsbanan där varje steg kan klickas för att fokusera/redigera steget.
 * 100% offline (file:///), noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5LifeModulePathway = (function() {
  const STAGES = [
    { id: "Nationality",       short: "Nationality",  age: "BIRTH",  required: true,  repeatable: false, tip: "1 required (typically 15K)" },
    { id: "Formative Years",   short: "Formative",    age: "0–10",   required: true,  repeatable: false, tip: "1 required (typically 40K)" },
    { id: "Teen Years",        short: "Teen Years",   age: "11–17",  required: true,  repeatable: false, tip: "1 required (typically 50K)" },
    { id: "Further Education", short: "Education",    age: "18–22",  required: false, repeatable: false, tip: "Optional (0–1, 55–145K)" },
    { id: "Real Life",         short: "Real Life",    age: "ADULT",  required: false, repeatable: true,  tip: "Repeatable careers (100K ea)" }
  ];

  const STAGE_ORDER = new Map(STAGES.map((s, i) => [s.id, i]));
  let focusedStage = "Nationality";

  /** @param {any} s */
  function esc(s) {
    const fn = /** @type {any} */ (window).escHtml;
    return fn ? fn(s) : String(s ?? "");
  }

  /** @param {any} s */
  function escAttr(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;");
  }

  function getAllDbModules() {
    const reg = /** @type {any} */ (window).SR5Registry;
    const rows = reg?.getCollection?.("lifemodules", "modules") || [];
    return rows.filter((/** @type {any} */ m) => m && m.name);
  }

  /** @param {string} stageId */
  function getModulesForStage(stageId) {
    return getAllDbModules()
      .filter((/** @type {any} */ m) => String(m.stage || "") === stageId)
      .sort((/** @type {any} */ a, /** @type {any} */ b) => String(a.name).localeCompare(String(b.name)));
  }

  /**
   * Sorterar state.lifeModules i officiell Run Faster-ordning (Nationality -> Formative -> Teen -> Education -> Real Life).
   * @param {any[]} list
   */
  function sortModulesByStage(list) {
    const reg = /** @type {any} */ (window).SR5Registry;
    if (!reg) return list;
    return list.slice().sort((a, b) => {
      const idA = typeof a === "object" ? a.id : a;
      const idB = typeof b === "object" ? b.id : b;
      const mA = reg.getById(idA) || reg.getByName("lifemodules", "modules", idA);
      const mB = reg.getById(idB) || reg.getByName("lifemodules", "modules", idB);
      const ordA = STAGE_ORDER.has(mA?.stage) ? Number(STAGE_ORDER.get(mA.stage)) : 99;
      const ordB = STAGE_ORDER.has(mB?.stage) ? Number(STAGE_ORDER.get(mB.stage)) : 99;
      return ordA - ordB;
    });
  }

  /** @param {string} stageId */
  function focusStage(stageId) {
    if (STAGE_ORDER.has(stageId) && focusedStage !== stageId) {
      focusedStage = stageId;
      /** @type {any} */ (window).AppStore?.update(() => {});
    }
  }

  /**
   * Sätter eller rensar modul för ett enkelval-steg (Nationality, Formative Years, Teen Years, Further Education).
   * @param {string} stageId
   * @param {string} modId
   */
  function setStageModule(stageId, modId) {
    const store = /** @type {any} */ (window).AppStore;
    const reg = /** @type {any} */ (window).SR5Registry;
    if (!store || !reg) return;
    focusedStage = stageId;
    store.update((/** @type {any} */ c) => {
      c.buildMethod = "lifemodules";
      const cur = Array.isArray(c.lifeModules) ? c.lifeModules : [];
      // Ta bort befintlig modul för samma enkelval-steg
      const kept = cur.filter((/** @type {any} */ entry) => {
        const eid = typeof entry === "object" ? entry.id : entry;
        const lm = reg.getById(eid) || reg.getByName("lifemodules", "modules", eid);
        return String(lm?.stage || "") !== stageId;
      });
      if (modId) {
        const chosen = reg.getById(modId) || reg.getByName("lifemodules", "modules", modId);
        if (chosen) {
          const versions = chosen.versions?.version ? reg.ensureArray(chosen.versions.version) : [];
          kept.push({
            id: chosen.id,
            name: chosen.name,
            versionName: versions[0]?.name || null
          });
        }
      }
      c.lifeModules = sortModulesByStage(kept);
    });
  }

  /**
   * Lägger till en Real Life-karriärmodul (upprepningsbart steg).
   * @param {string} selectId
   */
  function addRealLifeModule(selectId) {
    const el = /** @type {HTMLSelectElement | null} */ (document.getElementById(selectId));
    const store = /** @type {any} */ (window).AppStore;
    const reg = /** @type {any} */ (window).SR5Registry;
    if (!el || !el.value || !store || !reg) return;
    const chosen = reg.getById(el.value) || reg.getByName("lifemodules", "modules", el.value);
    if (!chosen) return;
    focusedStage = "Real Life";
    store.update((/** @type {any} */ c) => {
      c.buildMethod = "lifemodules";
      const cur = Array.isArray(c.lifeModules) ? c.lifeModules : [];
      const versions = chosen.versions?.version ? reg.ensureArray(chosen.versions.version) : [];
      cur.push({
        id: chosen.id,
        name: chosen.name,
        versionName: versions[0]?.name || null
      });
      c.lifeModules = sortModulesByStage(cur);
    });
  }

  /** @param {number} resolvedIdx @param {string} verName */
  function setVersion(resolvedIdx, verName) {
    const store = /** @type {any} */ (window).AppStore;
    if (!store) return;
    store.update((/** @type {any} */ c) => {
      if (!Array.isArray(c.lifeModules) || !c.lifeModules[resolvedIdx]) return;
      if (typeof c.lifeModules[resolvedIdx] === "string") {
        c.lifeModules[resolvedIdx] = { id: c.lifeModules[resolvedIdx], versionName: verName };
      } else {
        c.lifeModules[resolvedIdx].versionName = verName;
      }
    });
  }

  /** @param {number} resolvedIdx */
  function removeAt(resolvedIdx) {
    const store = /** @type {any} */ (window).AppStore;
    if (!store) return;
    store.update((/** @type {any} */ c) => {
      if (Array.isArray(c.lifeModules) && resolvedIdx >= 0 && resolvedIdx < c.lifeModules.length) {
        c.lifeModules.splice(resolvedIdx, 1);
      }
    });
  }

  /**
   * Kategoriserar en moduls grants för snabb avläsning per steg.
   * @param {string[]} grants
   */
  function splitGrants(grants) {
    /** @type {string[]} */
    const attrs = [];
    /** @type {string[]} */
    const skills = [];
    /** @type {string[]} */
    const knowledge = [];
    /** @type {string[]} */
    const qualities = [];
    const attrSet = new Set(["BOD", "AGI", "REA", "STR", "WIL", "LOG", "INT", "CHA", "EDG"]);
    for (const g of (grants || [])) {
      if (/^Quality:/i.test(g)) {
        qualities.push(g.replace(/^Quality:\s*/i, ""));
      } else if (/\((Academic|Street|Interest|Professional|Language)\)$/i.test(g)) {
        knowledge.push(g);
      } else {
        const m = g.match(/^\+\d+\s+([A-Z]{3})$/);
        if (m && attrSet.has(m[1])) attrs.push(g);
        else skills.push(g);
      }
    }
    return { attrs, skills, knowledge, qualities };
  }

  /**
   * Renderar visuell tidslinje-SVG över livsbanans 5 steg (klickbara noder).
   * @param {Array<{ stage: any, mods: any[], stageKarma: number }>} stageRows
   * @param {number} totalModKarma
   * @param {number} startingKarma
   * @param {number | null} karmaLeft
   */
  function renderTimelineSvg(stageRows, totalModKarma, startingKarma, karmaLeft) {
    const centers = [104, 282, 460, 638, 816];
    const nodesHtml = stageRows.map((row, i) => {
      const cx = centers[i];
      const hasMod = row.mods.length > 0;
      const isFocused = focusedStage === row.stage.id;
      const stroke = isFocused ? "#FF9442" : (hasMod ? "#7ad4e6" : "#4b5563");
      const fill = isFocused ? "rgba(255,148,66,0.14)" : (hasMod ? "rgba(122,212,230,0.09)" : "rgba(24,28,36,0.75)");
      const dash = hasMod || isFocused ? "" : 'stroke-dasharray="5 3"';
      const rawTitle = hasMod
        ? (row.mods.length === 1 ? row.mods[0].name : `${row.mods.length} Careers`)
        : (row.stage.required ? "Required" : "Optional");
      const shortTitle = rawTitle.length > 18 ? `${rawTitle.slice(0, 16)}…` : rawTitle;
      const karmaLbl = hasMod ? `${row.stageKarma}K` : (row.stage.required ? "—" : "0K");

      return `
        <g onclick="SR5LifeModulePathway.focusStage('${escAttr(row.stage.id)}')" style="cursor:pointer;">
          <rect x="${cx - 76}" y="42" width="152" height="74" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${isFocused ? 2.2 : 1.5}" ${dash} />
          <text x="${cx}" y="60" text-anchor="middle" fill="${isFocused ? "#FF9442" : "#7ad4e6"}" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700">${esc(row.stage.age)} // ${esc(row.stage.short.toUpperCase())}</text>
          <text x="${cx}" y="82" text-anchor="middle" fill="${hasMod ? "#e2e8f0" : "#8b95a5"}" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">${esc(shortTitle)}</text>
          <text x="${cx}" y="103" text-anchor="middle" fill="${hasMod ? "#FF9442" : "#656d7a"}" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700">${esc(karmaLbl)}</text>
        </g>
      `;
    }).join("");

    const connectors = [0, 1, 2, 3].map(i => {
      const x1 = centers[i] + 76;
      const x2 = centers[i + 1] - 76;
      const lit = stageRows[i].mods.length > 0 && stageRows[i + 1].mods.length > 0;
      return `<line x1="${x1}" y1="79" x2="${x2}" y2="79" stroke="${lit ? "#7ad4e6" : "#4b5563"}" stroke-width="1.6" ${lit ? "" : 'stroke-dasharray="4 3"'} />`;
    }).join("");

    const footerRight = karmaLeft !== null
      ? `MODULES: ${totalModKarma}K / ${startingKarma}K | RUNNER KARMA LEFT: ${karmaLeft}K`
      : `MODULES: ${totalModKarma}K / ${startingKarma}K`;

    return `
      <div class="w-full rounded overflow-hidden" style="background: radial-gradient(circle at 50% 45%, rgba(28,34,44,0.96), rgba(13,16,23,0.98)); border: 1px solid var(--md-outline-variant);">
        <svg viewBox="0 0 920 152" class="w-full h-auto block select-none" role="img" aria-label="Life Modules Timeline">
          <defs>
            <pattern id="lm-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(122,212,230,0.05)" stroke-width="1" />
            </pattern>
          </defs>
          <rect width="920" height="152" fill="url(#lm-grid)" />
          <path d="M 12 24 L 12 12 L 24 12 M 896 12 L 908 12 L 908 24 M 12 128 L 12 140 L 24 140 M 896 140 L 908 140 L 908 128" fill="none" stroke="#656d7a" stroke-width="1.4" />
          <text x="24" y="27" fill="#7ad4e6" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700">LIFE MODULES TIMELINE // CLICK ANY STAGE TO EDIT</text>
          ${connectors}
          ${nodesHtml}
          <text x="24" y="138" fill="#8b95a5" font-family="JetBrains Mono, monospace" font-size="10">RUN FASTER 750 KARMA PATHWAY</text>
          <text x="896" y="138" text-anchor="end" fill="#FF9442" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700">${esc(footerRight)}</text>
        </svg>
      </div>
    `;
  }

  /**
   * @param {any} state
   * @param {any} sheet
   */
  function renderSection(state, sheet) {
    const st = state || {};
    const sh = sheet || {};
    const resolved = Array.isArray(sh.lifeModulesResolved) ? sh.lifeModulesResolved : [];
    const resolvedWithIdx = resolved.map((/** @type {any} */ lm, /** @type {number} */ idx) => ({ ...lm, _idx: idx }));

    // Gruppéra lösta moduler per steg och räkna löpande delsummor
    let runningKarma = 0;
    const stageRows = STAGES.map(stage => {
      const mods = resolvedWithIdx.filter((/** @type {any} */ lm) => String(lm.stage || "") === stage.id);
      const stageKarma = mods.reduce((/** @type {number} */ s, /** @type {any} */ m) => s + Number(m.karma ?? 0), 0);
      runningKarma += stageKarma;
      return { stage, mods, stageKarma, cumulativeKarma: runningKarma };
    });

    const totalModKarma = runningKarma;
    const startingKarma = Number(st.startingKarma ?? 750);
    const karmaLeft = st.buildMethod === "lifemodules" && sh.budgets?.karmaRemaining !== undefined
      ? Number(sh.budgets.karmaRemaining)
      : Math.max(0, startingKarma - totalModKarma);
    const missingRequired = stageRows.filter(r => r.stage.required && r.mods.length === 0).map(r => r.stage.short);

    // Aggregerad översikt av alla livsmodulbonusar
    const allGrants = resolved.flatMap((/** @type {any} */ m) => Array.isArray(m.grants) ? m.grants : []);
    const agg = splitGrants(allGrants);
    const realLifePool = getModulesForStage("Real Life");

    return `
      <div class="md-card p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span class="md-overline">Life Modules Pathway</span>
            <h3 class="md-title">Life Modules (Nationality &rarr; Formative &rarr; Teen &rarr; Education &rarr; Real Life)</h3>
          </div>
          <div class="flex flex-wrap items-center gap-2 mono text-xs">
            <span class="md-badge-primary px-2.5 py-0.5 font-bold">Modules: ${totalModKarma}K / ${startingKarma}K</span>
            ${missingRequired.length > 0 && resolved.length > 0
              ? `<span class="md-badge-tertiary px-2 py-0.5 font-bold">Missing: ${esc(missingRequired.join(", "))}</span>`
              : (resolved.length > 0 ? `<span class="md-badge-secondary px-2 py-0.5 font-bold">Core Stages Complete</span>` : "")}
            <button type="button" onclick="AppStore.resetSection('lifeModules', 'Life Modules')" class="md-btn-outlined py-1 px-2.5 text-xs">Reset</button>
            <button type="button" onclick="SR5OmniBuilder.openLifeModuleCatalog()" class="md-btn-tonal py-1 px-2.5 text-xs">Browse All 165</button>
          </div>
        </div>

        ${renderTimelineSvg(stageRows, totalModKarma, startingKarma, karmaLeft)}

        ${resolved.length > 0 ? `
          <div class="md-card-inner p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px] mono">
            <div><span class="md-overline block text-[10px]">Total Attributes (${agg.attrs.length})</span><span style="color: var(--md-primary);">${esc(agg.attrs.join(", ") || "—")}</span></div>
            <div><span class="md-overline block text-[10px]">Active Skills (${agg.skills.length})</span><span>${esc(agg.skills.slice(0, 8).join(", ") || "—")}${agg.skills.length > 8 ? ` (+${agg.skills.length - 8})` : ""}</span></div>
            <div><span class="md-overline block text-[10px]">Knowledge / Lang (${agg.knowledge.length})</span><span>${esc(agg.knowledge.slice(0, 5).join(", ") || "—")}${agg.knowledge.length > 5 ? ` (+${agg.knowledge.length - 5})` : ""}</span></div>
            <div><span class="md-overline block text-[10px]">Qualities (${agg.qualities.length})</span><span style="color: var(--md-tertiary);">${esc(agg.qualities.join(", ") || "—")}</span></div>
          </div>
        ` : ""}

        <!-- 5 CHRONOLOGICAL STAGE CARDS -->
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 text-xs mono">
          ${stageRows.map((row, sIdx) => {
            const stg = row.stage;
            const isFocused = focusedStage === stg.id;
            const outline = isFocused ? "outline: 1px solid var(--cp-focus, #FF9442);" : "";
            const stageDbMods = stg.repeatable ? realLifePool : getModulesForStage(stg.id);

            if (!stg.repeatable) {
              const activeMod = row.mods[0] || null;
              const split = activeMod ? splitGrants(activeMod.grants) : null;
              return `
                <div class="md-card-inner p-3.5 space-y-2.5 flex flex-col justify-between" style="${outline}">
                  <div class="space-y-2">
                    <div onclick="SR5LifeModulePathway.focusStage('${escAttr(stg.id)}')" class="flex items-center justify-between gap-2 border-b md-divider pb-1.5 cursor-pointer">
                      <div>
                        <span class="md-overline text-[10px]">Stage ${sIdx + 1} &bull; ${esc(stg.age)}</span>
                        <div class="font-bold text-xs">${esc(stg.id)}</div>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        <span class="${activeMod ? "md-badge-primary" : "md-badge-secondary"} px-1.5 py-0.5 text-[10px] font-bold">${activeMod ? `${row.stageKarma}K` : (stg.required ? "Req" : "Opt")}</span>
                        <span class="md-body-sm text-[10px]">Sum ${row.cumulativeKarma}K</span>
                      </div>
                    </div>

                    <select onclick="event.stopPropagation()" onchange="SR5LifeModulePathway.setStageModule('${escAttr(stg.id)}', this.value)" class="md-select w-full text-xs">
                      <option value="">-- ${stg.required ? `Select ${esc(stg.id)}` : `None (${esc(stg.id)} optional)`} (${stageDbMods.length}) --</option>
                      ${stageDbMods.map((/** @type {any} */ m) => `<option value="${escAttr(m.id)}" ${activeMod?.id === m.id ? "selected" : ""}>${esc(m.name)} (${Number(m.karma ?? 0)}K)</option>`).join("")}
                    </select>

                    ${activeMod && activeMod.versions?.length > 0 ? `
                      <select onclick="event.stopPropagation()" onchange="SR5LifeModulePathway.setVersion(${activeMod._idx}, this.value)" class="md-select w-full text-xs">
                        ${activeMod.versions.map((/** @type {string} */ v) => `<option value="${escAttr(v)}" ${activeMod.versionName === v ? "selected" : ""}>Variant: ${esc(v)}</option>`).join("")}
                      </select>
                    ` : ""}

                    ${activeMod && split ? `
                      <div class="space-y-1 text-[11px] pt-1">
                        ${split.attrs.length ? `<div><b style="color: var(--md-primary);">Attrs:</b> ${esc(split.attrs.join(", "))}</div>` : ""}
                        ${split.skills.length ? `<div><b>Skills:</b> ${esc(split.skills.join(", "))}</div>` : ""}
                        ${split.knowledge.length ? `<div class="md-body-sm"><b>Know:</b> ${esc(split.knowledge.join(", "))}</div>` : ""}
                        ${split.qualities.length ? `<div style="color: var(--md-tertiary);"><b>Qualities:</b> ${esc(split.qualities.join(", "))}</div>` : ""}
                        ${!activeMod.grants?.length ? `<div class="md-body-sm">Story / Background bonuses</div>` : ""}
                      </div>
                    ` : `<div class="md-body-sm text-[11px]">${esc(stg.tip)}</div>`}
                  </div>
                </div>
              `;
            }

            // STAGE 5: REAL LIFE (REPEATABLE CAREERS)
            return `
              <div class="md-card-inner p-3.5 space-y-2.5 md:col-span-2 xl:col-span-2 flex flex-col justify-between" style="${outline}">
                <div class="space-y-2.5">
                  <div onclick="SR5LifeModulePathway.focusStage('Real Life')" class="flex flex-wrap items-center justify-between gap-2 border-b md-divider pb-1.5 cursor-pointer">
                    <div>
                      <span class="md-overline text-[10px]">Stage 5 &bull; ADULT (REPEATABLE)</span>
                      <div class="font-bold text-xs">Real Life Careers (${row.mods.length} Selected)</div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <span class="${row.mods.length ? "md-badge-primary" : "md-badge-secondary"} px-1.5 py-0.5 text-[10px] font-bold">${row.stageKarma}K</span>
                      <span class="md-body-sm text-[10px]">Running Total ${row.cumulativeKarma}K / ${startingKarma}K</span>
                    </div>
                  </div>

                  <div class="flex items-center gap-1.5">
                    <select id="lm-reallife-sel" onclick="event.stopPropagation()" class="md-select flex-1 min-w-0 text-xs">
                      ${stageDbMods.map((/** @type {any} */ m) => `<option value="${escAttr(m.id)}">${esc(m.name)} (${Number(m.karma ?? 0)}K)</option>`).join("")}
                    </select>
                    <button type="button" onclick="event.stopPropagation(); SR5LifeModulePathway.addRealLifeModule('lm-reallife-sel')" class="md-btn-filled py-1.5 px-3 text-xs shrink-0">+ Add Career</button>
                  </div>

                  ${row.mods.length ? `
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      ${row.mods.map((/** @type {any} */ rm) => {
                        const sp = splitGrants(rm.grants);
                        return `
                          <div class="md-card p-2.5 space-y-1.5">
                            <div class="flex items-start justify-between gap-1.5">
                              <div class="min-w-0">
                                <div class="font-bold truncate">${esc(rm.name)}</div>
                                <div class="md-body-sm text-[10px]">${rm.karma} Karma</div>
                              </div>
                              <button type="button" onclick="event.stopPropagation(); SR5LifeModulePathway.removeAt(${rm._idx})" class="md-icon-btn w-5 h-5 text-xs shrink-0" title="Remove career">&times;</button>
                            </div>
                            ${rm.versions?.length > 0 ? `
                              <select onclick="event.stopPropagation()" onchange="SR5LifeModulePathway.setVersion(${rm._idx}, this.value)" class="md-select w-full text-[11px] py-0.5">
                                ${rm.versions.map((/** @type {string} */ v) => `<option value="${escAttr(v)}" ${rm.versionName === v ? "selected" : ""}>${esc(v)}</option>`).join("")}
                              </select>
                            ` : ""}
                            <div class="text-[10px] space-y-0.5">
                              ${sp.attrs.length ? `<div style="color: var(--md-primary);">${esc(sp.attrs.join(", "))}</div>` : ""}
                              ${sp.skills.length ? `<div>${esc(sp.skills.join(", "))}</div>` : ""}
                              ${sp.knowledge.length ? `<div class="md-body-sm">${esc(sp.knowledge.join(", "))}</div>` : ""}
                              ${sp.qualities.length ? `<div style="color: var(--md-tertiary);">${esc(sp.qualities.join(", "))}</div>` : ""}
                            </div>
                          </div>
                        `;
                      }).join("")}
                    </div>
                  ` : `<div class="md-body-sm text-[11px]">No Real Life careers added yet. Select a career above and click <b>+ Add Career</b> (repeatable).</div>`}
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  return {
    focusStage,
    setStageModule,
    addRealLifeModule,
    setVersion,
    removeAt,
    renderSection
  };
})();
