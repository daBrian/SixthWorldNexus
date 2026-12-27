/**
 * SIXTH WORLD NEXUS UI - BUILDER TAB 1: HERITAGE, PRIORITIES, METAVARIANTS & LIFE MODULES
 * Registered on window.SR5BuilderTabs.heritage (loaded before ui/omni_builder_view.js).
 */
window.SR5BuilderTabs = window.SR5BuilderTabs || {};

window.SR5BuilderTabs.heritage = function renderHeritageTab(state, sheet) {
  const esc = window.escHtml || (s => String(s ?? ""));
  const escJs = (s) => (window.escJs ? window.escJs(s) : esc(String(s ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'")));
  const p = state.priorities;
  const allMetas = window.SR5Registry.getCollection("metatypes", "metatypes");
  const allTrads = window.SR5Registry.getCollection("traditions", "traditions");
  const fmtXml = window.fmtXmlText || (s => String(s ?? ""));
  const glvl = state.gameplayLevel || "Standard";

  const CORE_METATYPES = ["human", "elf", "dwarf", "ork", "troll"];

  function splitHeritageGrants(letter) {
    const row = window.SR5Registry.getPriorityRow("Heritage", letter, glvl);
    const mList = row && row.metatypes ? window.SR5Registry.ensureArray(row.metatypes.metatype) : [];
    const core = [];
    const extras = [];
    for (const m of mList) {
      const key = String(m.name || "").trim().toLowerCase();
      if (CORE_METATYPES.includes(key)) core.push(m);
      else extras.push(m);
    }
    core.sort((a, b) => CORE_METATYPES.indexOf(String(a.name).toLowerCase()) - CORE_METATYPES.indexOf(String(b.name).toLowerCase()));
    return { core, extras };
  }

  function describePriorityGrant(key, letter) {
    const catMap = { heritage: "Heritage", attributes: "Attributes", talent: "Talent", skills: "Skills", resources: "Resources" };
    const row = window.SR5Registry.getPriorityRow(catMap[key], letter, glvl);
    if (!row) return `Priority ${letter}`;
    if (key === "attributes") return `${row.attributes || 0} Core Attribute Pts`;
    if (key === "skills") return `${row.skills || 0} Skill Pts | ${row.skillgroups || 0} Group Pts`;
    if (key === "resources") return `${Number(row.resources || 0).toLocaleString()} Nuyen`;
    if (key === "talent") {
      const tList = row.talents ? window.SR5Registry.ensureArray(row.talents.talent) : [];
      if (tList.length === 0) return "Mundane (No Magic/Resonance)";
      return tList.map(t => t.name).join(" / ");
    }
    if (key === "heritage") {
      const { core, extras } = splitHeritageGrants(letter);
      const coreText = core.map(m => `${m.name} (${m.value ?? 0})`).join(" \u00B7 ");
      return extras.length > 0 ? `${coreText || "Special"} (+${extras.length} Run Faster)` : (coreText || `Priority ${letter}`);
    }
    return `Priority ${letter}`;
  }

  function renderPriorityGrantBody(key, letter) {
    if (key !== "heritage") {
      return `<div class="md-body-sm mono" style="color: var(--md-primary);">${esc(describePriorityGrant(key, letter))}</div>`;
    }
    const { core, extras } = splitHeritageGrants(letter);
    const selName = String(sheet.baseMetatypeName || state.metatype || "").trim().toLowerCase();
    const selectedExtra = extras.find(m => String(m.name || "").trim().toLowerCase() === selName);
    const coreLine = core.map(m => {
      const isSel = String(m.name || "").trim().toLowerCase() === selName;
      return isSel
        ? `<b style="text-decoration: underline;">${esc(m.name)} (${esc(m.value ?? 0)})</b>`
        : `${esc(m.name)} (${esc(m.value ?? 0)})`;
    }).join(" &middot; ");

    return `
      <div class="md-body-sm mono" style="color: var(--md-primary);">
        ${selectedExtra ? `<span class="font-bold">${esc(selectedExtra.name)} (${esc(selectedExtra.value ?? 0)} Spec)</span> <span class="opacity-50">|</span> ` : ""}
        ${coreLine || "None"}
        ${core.length > 0 ? ' <span class="opacity-65 text-[11px]">Spec Pts</span>' : ""}
      </div>
      ${extras.length > 0 ? `
        <details class="pt-1">
          <summary class="text-[11px] mono opacity-75 cursor-pointer select-none hover:opacity-100">+${extras.length} Run Faster / Sapients &amp; Shapeshifters</summary>
          <div class="mt-1.5 flex flex-wrap gap-1">
            ${extras.map(m => {
              const isSel = String(m.name || "").trim().toLowerCase() === selName;
              return `<span class="${isSel ? "md-badge-primary" : "md-badge-secondary"} px-1.5 py-0.5 mono text-[10px]">${esc(m.name)} (${esc(m.value ?? 0)})</span>`;
            }).join("")}
          </div>
        </details>
      ` : ""}
    `;
  }

  const buildMethod = String(state.buildMethod || "priority").toLowerCase();
  const isPriorityMode = buildMethod === "priority" || buildMethod === "sum10";
  const isLifeModulesMode = buildMethod === "lifemodules";
  const isPointBuyMode = buildMethod === "karma" || buildMethod === "pointbuy";
  const showLifeModules = isLifeModulesMode || (Array.isArray(state.lifeModules) && state.lifeModules.length > 0);
  const karmaRem = Number(sheet.budgets?.karma?.remainingKarma ?? 0);
  const karmaStart = Number(sheet.budgets?.karma?.startingKarma ?? (isLifeModulesMode ? 750 : 800));

  return `
    <div class="space-y-5">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div class="lg:col-span-5 md-card p-5 space-y-4">
          ${isPriorityMode ? `
          <div class="flex items-center justify-between">
            <h3 class="md-title">Priority Matrix</h3>
            <div class="flex items-center gap-1.5">
              ${buildMethod === "sum10" ? `<span class="mono text-xs font-semibold px-2.5 py-1 rounded-full ${sheet.sumToTenTotal === 10 ? 'md-badge-primary' : 'md-badge-error'}">Sum: ${sheet.sumToTenTotal}/10</span>` : ""}
              <button onclick="AppStore.resetSection('priorities', 'Priorities')" class="md-btn-outlined py-0.5 px-2 text-xs">Reset</button>
            </div>
          </div>
          <div class="space-y-2">
            ${[
              { key: "heritage", label: "Metatype / Heritage" },
              { key: "attributes", label: "Attributes" },
              { key: "talent", label: "Magic / Resonance" },
              { key: "skills", label: "Skills" },
              { key: "resources", label: "Resources" }
            ].map(row => `
              <div class="md-card-inner px-3.5 py-2.5 space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-sm font-medium">${row.label}</span>
                  <div class="flex gap-1 mono">
                    ${["A", "B", "C", "D", "E"].map(l => `
                      <button onclick="SR5OmniBuilder.setPriority('${row.key}', '${l}')"
                        title="${esc(describePriorityGrant(row.key, l))}"
                        class="w-8 h-8 rounded-full text-xs font-semibold border-0 cursor-pointer transition"
                        style="${p[row.key] === l ? 'background-color: var(--md-primary); color: var(--md-on-primary);' : 'background-color: var(--md-surface-container-high); color: var(--md-on-surface-variant);'}">${l}</button>
                    `).join("")}
                  </div>
                </div>
                ${renderPriorityGrantBody(row.key, p[row.key])}
              </div>
            `).join("")}
          </div>
          ` : `
          <div class="flex items-center justify-between">
            <div>
              <span class="md-overline block">${isLifeModulesMode ? "Life Modules System" : "Karma Point Buy"}</span>
              <h3 class="md-title">${isLifeModulesMode ? "750 Karma Life Modules" : "800 Karma Point Buy"}</h3>
            </div>
            <span class="mono text-xs font-bold px-2.5 py-1 rounded-full ${karmaRem < 0 ? 'md-badge-error' : 'md-badge-primary'}">${karmaRem} / ${karmaStart}K</span>
          </div>
          <div class="md-card-inner p-3.5 space-y-1.5 text-xs">
            <p class="md-body-sm leading-relaxed">
              ${isLifeModulesMode
                ? "Priority A&ndash;E is disabled in Life Modules mode. Choose your Metatype &amp; Talent on the right, then build your chronological life stages below."
                : "Priority A&ndash;E is disabled in Point Buy mode. Spend your 800 Karma budget directly on Metatype, Attributes, Qualities, Skills, and Nuyen."}
            </p>
          </div>
          `}

          <div class="md-card-inner p-3.5 flex items-center justify-between gap-2">
            <div>
              <div class="text-sm font-medium">Karma to Nuyen</div>
              <div class="md-body-sm mono">+${((state.karmaToNuyen || 0) * 2000).toLocaleString()}&yen; (2,000&yen;/K)</div>
            </div>
            <div class="flex items-center gap-1.5 mono">
              <button onclick="SR5OmniBuilder.modKarmaToNuyen(-5)" class="md-icon-btn text-xs">-5</button>
              <button onclick="SR5OmniBuilder.modKarmaToNuyen(-1)" class="md-icon-btn">-</button>
              <span class="w-8 text-center font-bold" style="color: var(--md-tertiary);">${state.karmaToNuyen || 0}</span>
              <button onclick="SR5OmniBuilder.modKarmaToNuyen(1)" class="md-icon-btn">+</button>
              <button onclick="SR5OmniBuilder.modKarmaToNuyen(5)" class="md-icon-btn text-xs">+5</button>
            </div>
          </div>
        </div>

        <div class="lg:col-span-7 md-card p-5 space-y-4">
          <h3 class="md-title">Metatype, Awakened Talent &amp; Tradition</h3>
          <div class="grid grid-cols-2 sm:grid-cols-3 2xl:grid-cols-4 gap-2 max-h-64 overflow-y-auto pr-1">
            ${[...allMetas].sort((a, b) => {
              const ia = CORE_METATYPES.indexOf(String(a?.name || "").trim().toLowerCase());
              const ib = CORE_METATYPES.indexOf(String(b?.name || "").trim().toLowerCase());
              if (ia !== -1 && ib !== -1) return ia - ib;
              if (ia !== -1) return -1;
              if (ib !== -1) return 1;
              return String(a?.name || "").localeCompare(String(b?.name || ""));
            }).map(m => {
              const active = state.metatype.toLowerCase() === m.name.toLowerCase();
              return `
                <button onclick="SR5OmniBuilder.setMetatype('${escJs(m.name)}')"
                  class="p-3 rounded-xl text-left border-0 cursor-pointer transition"
                  style="${active ? 'background-color: var(--md-primary-container); color: var(--md-on-primary-container);' : 'background-color: var(--md-surface-container); color: var(--md-on-surface);'}">
                  <div class="text-sm font-semibold truncate">${esc(m.name)}</div>
                  <div class="text-xs mono opacity-80">${esc(m.category || "Metahuman")} | ${m.karma || 0}K</div>
                </button>
              `;
            }).join("")}
          </div>

          ${(sheet.metavariantOptions && sheet.metavariantOptions.length > 0) ? `
            <div class="pt-2 border-t md-divider space-y-2">
              <span class="md-overline block">Metavariants of ${esc(sheet.baseMetatypeName)}</span>
              <div class="flex flex-wrap gap-1.5">
                <button onclick="SR5OmniBuilder.setMetatype('${escJs(sheet.baseMetatypeName || 'Human')}')"
                  class="md-chip ${state.metatype.toLowerCase() === String(sheet.baseMetatypeName || '').toLowerCase() ? 'selected' : ''}">
                  Standard ${esc(sheet.baseMetatypeName)}
                </button>
                ${sheet.metavariantOptions.map(mv => {
                  const isShifterParent = /shapeshifter/i.test(sheet.baseMetatypeName || "");
                  const targetKey = isShifterParent ? `${sheet.baseMetatypeName} (${mv.name})` : mv.name;
                  const isSel = state.metatype.toLowerCase() === targetKey.toLowerCase();
                  return `
                    <button onclick="SR5OmniBuilder.setMetatype('${escJs(targetKey)}')"
                      class="md-chip ${isSel ? 'selected' : ''}">
                      ${esc(mv.name)} (${mv.karma || 0}K)
                    </button>
                  `;
                }).join("")}
              </div>
              ${(sheet.racialQualities && sheet.racialQualities.length > 0) ? `<div class="md-body-sm mono">Racial Traits: <b style="color: var(--md-primary);">${esc(sheet.racialQualities.join(", "))}</b></div>` : ''}
            </div>
          ` : ''}

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t md-divider">
            <div>
              <label class="md-overline block mb-1.5">Talent (Priority ${esc(p.talent)})</label>
              <select onchange="SR5OmniBuilder.setTalent(this.value)" class="md-select w-full">
                ${sheet.availTalents.map(t => `<option value="${esc(t.name)}" ${state.selectedTalent === t.name ? 'selected' : ''}>${esc(t.name)} (MAG/RES: ${t.magic || t.resonance || 0})</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="md-overline block mb-1.5">Magical Tradition</label>
              <select onchange="SR5OmniBuilder.setTradition(this.value)" class="md-select w-full">
                ${allTrads.map(tr => `<option value="${esc(tr.name)}" ${state.tradition === tr.name ? 'selected' : ''}>${esc(tr.name)} (Drain: ${esc(fmtXml(tr.drain || 'WIL + LOG'))})</option>`).join("")}
              </select>
            </div>
          </div>
          ${window.SR5AnatomyScanner ? `<div class="pt-3 border-t md-divider">${window.SR5AnatomyScanner.renderSexSelector(state)}</div>` : ""}

          ${(sheet.talentGrants && (sheet.talentGrants.skillQty > 0 || sheet.talentGrants.skillGroupQty > 0)) ? (() => {
            const tg = sheet.talentGrants;
            const allSk = window.SR5Registry.getCollection("skills", "skills");
            const validSk = allSk.filter(s => {
              if (tg.skillType === "magic") return /magical/i.test(s.category || "");
              if (tg.skillType === "resonance") return /resonance/i.test(s.category || "");
              return true;
            });
            return `
              <div class="md-card-inner p-3.5 space-y-2.5">
                <span class="md-overline block" style="color: var(--md-primary);">
                  Free Priority Talent Grants (${tg.skillQty > 0 ? `${tg.skillQty}x ${esc(tg.skillType)} skills @ Rating ${tg.skillVal}` : `${tg.skillGroupQty}x Skill Group @ Rating ${tg.skillGroupVal}`})
                </span>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  ${tg.skillQty > 0 ? Array.from({ length: tg.skillQty }, (_, slotIdx) => {
                    const curVal = state.talentFreeSkills?.[slotIdx] || "";
                    return `
                      <select onchange="SR5OmniBuilder.setTalentFreeSkill(${slotIdx}, this.value)" class="md-select text-xs">
                        <option value="">-- Pick Free Skill #${slotIdx + 1} (R${tg.skillVal}) --</option>
                        ${validSk.filter(s => s.name === curVal || !(state.talentFreeSkills || []).includes(s.name)).map(s => `<option value="${esc(s.name)}" ${curVal === s.name ? 'selected' : ''}>${esc(s.name)}</option>`).join("")}
                      </select>
                    `;
                  }).join("") : ''}
                  ${tg.skillGroupQty > 0 ? `
                    <select onchange="SR5OmniBuilder.setTalentFreeGroup(this.value)" class="md-select text-xs">
                      <option value="">-- Pick Free Group (R${tg.skillGroupVal}) --</option>
                      ${tg.skillGroupChoices.map(g => `<option value="${esc(g)}" ${state.talentFreeSkillGroup === g ? 'selected' : ''}>${esc(g)} (Rating ${tg.skillGroupVal})</option>`).join("")}
                    </select>
                  ` : ''}
                </div>
              </div>
            `;
          })() : ''}
        </div>
      </div>

      <!-- LIFE MODULES PATHWAY (SHOWN ONLY IN LIFE MODULES CREATION SYSTEM) -->
      ${showLifeModules ? (window.SR5LifeModulePathway
        ? window.SR5LifeModulePathway.renderSection(state, sheet)
        : `<div class="md-card p-5 md-body-sm">Life Modules pathway module not loaded.</div>`) : ""}
    </div>
  `;
};
