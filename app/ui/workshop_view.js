/**
 * SIXTH WORLD NEXUS UI - WORKSHOP (CRAFTING, MODDING, CONSTRUCTS, SAFEHOUSES & HOMEBREW)
 * Samlar alla bygg-, modd- och konstruktionsverktyg på en dedikerad vy (motsvarande GM:s Run Planner).
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5WorkshopView = (function() {
  let activeTab = "crafting"; // crafting | mods | demolitions | chem | alchemy | constructs | safehouses | homebrew

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function setTab(tab) {
    activeTab = ["crafting", "mods", "demolitions", "chem", "alchemy", "constructs", "safehouses", "homebrew"].includes(tab) ? tab : "crafting";
    window.AppStore?.update(() => {});
  }

  function getBuildRepairBonus(sheet) {
    if (window.SR5GeneralCrafting && typeof window.SR5GeneralCrafting.getBuildRepairMod === "function") {
      return Number(window.SR5GeneralCrafting.getBuildRepairMod(sheet)?.total ?? 0);
    }
    return 0;
  }

  function renderBuildRepairStrip(sheet) {
    if (window.SR5GeneralCrafting && typeof window.SR5GeneralCrafting.renderBuildRepairModStrip === "function") {
      return window.SR5GeneralCrafting.renderBuildRepairModStrip(sheet);
    }
    return "";
  }

  function getRunnerPool(state, sheet, skillName, attrKey, applyBrMod) {
    const attrVal = Number(sheet?.attrs?.[attrKey]?.total ?? 0);
    const sk = state?.skills;
    let skVal = 0;
    if (Array.isArray(sk)) {
      const hit = sk.find(s => String(s?.name || "").toLowerCase() === String(skillName).toLowerCase());
      skVal = Number(hit?.rating ?? 0);
    } else if (sk && typeof sk === "object") {
      skVal = Number(sk[skillName] ?? 0);
    }
    const br = applyBrMod ? getBuildRepairBonus(sheet) : 0;
    return Math.max(0, attrVal + skVal + br);
  }

  function renderBranchExtended(branch, opts) {
    if (!window.SR5CampaignDowntime || typeof window.SR5CampaignDowntime.renderBranchExtendedPanel !== "function") return "";
    return window.SR5CampaignDowntime.renderBranchExtendedPanel(branch, opts);
  }

  function openBuilderArea(builderTab) {
    if (!window.AppStore) return;
    if (typeof window.AppStore.navigate === "function") {
      window.AppStore.navigate("builder", builderTab);
      return;
    }
    if (typeof window.AppStore.setBuilderTab === "function") {
      window.AppStore.setBuilderTab(builderTab);
    }
    if (typeof window.AppStore.setView === "function") {
      window.AppStore.setView("builder");
    }
  }

  function countInstalledMods(item) {
    if (!item || typeof item !== "object") return 0;
    const acc = Array.isArray(item.accessories) ? item.accessories.length : 0;
    const mods = Array.isArray(item.mods) ? item.mods.length : 0;
    const children = Array.isArray(item.children) ? item.children.length : 0;
    return acc + mods + children;
  }

  function renderWorkshopThumb(type, item, idx) {
    if (type === "aug" && window.SR5CharacterRigOverview && typeof window.SR5CharacterRigOverview.renderCyberIcon === "function") {
      return `<span class="flex items-center justify-center" style="color:#9ce6f5;">${window.SR5CharacterRigOverview.renderCyberIcon(item, 30)}</span>`;
    }
    if (window.SR5HudTileKit && typeof window.SR5HudTileKit.renderCadThumb === "function") {
      return window.SR5HudTileKit.renderCadThumb(type, item, `ws_${type}_${idx}`, item?.accessories || item?.mods || []);
    }
    if (!window.SR5Schematics || typeof window.SR5Schematics.renderCompositeSvg !== "function") return "";
    try {
      const res = window.SR5Schematics.renderCompositeSvg(type, item || {}, {
        compact: true,
        showGrid: false,
        schematicStyle: item?.schematicStyle || {},
        uid: `ws_${type}_${idx}`
      });
      if (!res?.svg) return "";
      return `<span class="swn-hud-cad-thumb" aria-hidden="true">${res.svg}</span>`;
    } catch (_) {
      return "";
    }
  }

  function renderModWorkbenchTab(state, sheet) {
    const groups = [
      {
        type: "weapon",
        foldId: "ws-mod-weapons",
        label: "Weapons",
        poolLabel: `Armorer ${getRunnerPool(state, sheet, "Armorer", "LOG", true)}d6`,
        builderTab: "gear",
        areaLabel: "Builder: Weapons",
        items: Array.isArray(state?.weapons) ? state.weapons : []
      },
      {
        type: "armor",
        foldId: "ws-mod-armor",
        label: "Armor",
        poolLabel: `Armorer ${getRunnerPool(state, sheet, "Armorer", "LOG", true)}d6`,
        builderTab: "gear",
        areaLabel: "Builder: Armor",
        items: Array.isArray(state?.armors) ? state.armors : []
      },
      {
        type: "vehicle",
        foldId: "ws-mod-vehicles",
        label: "Vehicles & Drones",
        poolLabel: `Mechanic ${Math.max(getRunnerPool(state, sheet, "Automotive Mechanic", "LOG", true), getRunnerPool(state, sheet, "Aeronautics Mechanic", "LOG", true))}d6`,
        builderTab: "magic_vehicles",
        areaLabel: "Builder: Vehicles",
        items: Array.isArray(state?.vehicles) ? state.vehicles : []
      },
      {
        type: "gear",
        foldId: "ws-mod-gear",
        label: "Electronics & Gear",
        poolLabel: `Hardware ${getRunnerPool(state, sheet, "Hardware", "LOG", true)}d6`,
        builderTab: "gear",
        areaLabel: "Builder: Gear",
        items: Array.isArray(state?.gear) ? state.gear : []
      },
      {
        type: "aug",
        foldId: "ws-mod-aug",
        label: "Augmentations & Cyberlimbs",
        poolLabel: `Cybertech ${getRunnerPool(state, sheet, "Cybertechnology", "LOG", true)}d6`,
        builderTab: "aug",
        areaLabel: "Builder: Augmentations",
        items: Array.isArray(state?.augmentations) ? state.augmentations : []
      }
    ];
    const totalModdable = groups.reduce((s, g) => s + g.items.length, 0);

    return `
      <div class="space-y-4">
        <div class="md-card p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="md-overline">Hardware &amp; Equipment Customization</span>
              <h3 class="md-title">Mod Workbench</h3>
            </div>
            <span class="md-badge-primary px-2.5 py-0.5 text-xs mono font-bold">${totalModdable} Owned ${totalModdable === 1 ? "Item" : "Items"}</span>
          </div>
          <p class="md-body-sm">Select any owned weapon, armor piece, vehicle/drone, or gear item below to open its Mod overlay with schematic slots and dropdowns.</p>
        </div>

        ${renderBranchExtended("mods", {
          title: "Mod Installation & Hardware",
          defaultName: "Install Hardware Mod",
          defaultPool: Math.max(1, getRunnerPool(state, sheet, "Armorer", "LOG", true)),
          defaultThreshold: 8,
          defaultUnit: "1 Hour",
          defaultNotes: "Armorer / Mechanic / Hardware + LOG",
          placeholder: "e.g. Install Smartgun, Tune Drone Chassis..."
        })}
        ${renderBuildRepairStrip(sheet)}

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          ${groups.map(g => `
            <details class="swn-hud-fold" open data-fold-id="${g.foldId}">
              <summary class="swn-hud-fold-sum">
                <span class="swn-fold-left">
                  <span class="swn-fold-chevron">&gt;</span>
                  <span>${esc(g.label)}</span>
                  <span class="md-badge-secondary px-2 py-0.5 text-[11px] mono">${g.items.length}</span>
                  <span class="md-badge-primary px-2 py-0.5 text-[10px] mono font-bold">${esc(g.poolLabel)}</span>
                </span>
                <button type="button"
                  onclick="event.preventDefault(); event.stopPropagation(); SR5WorkshopView.openBuilderArea('${g.builderTab}')"
                  class="md-btn-outlined py-0.5 px-2.5 text-[11px] mono shrink-0">
                  ${esc(g.areaLabel)} &rarr;
                </button>
              </summary>
              <div class="swn-fold-body space-y-2">
                ${g.items.length > 0 ? `
                  <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    ${g.items.map((item, idx) => {
                      const modCount = countInstalledMods(item);
                      const thumbHtml = renderWorkshopThumb(g.type, item, idx);
                      const code = window.SR5HudTileKit ? window.SR5HudTileKit.getShortCode(item.name || item.id) : "";
                      const finish = item?.schematicStyle?.finish && item.schematicStyle.finish !== "default" ? item.schematicStyle.finish : "";
                      return `
                        <button type="button"
                                onclick="if(window.SR5Workbench) SR5Workbench.open('${g.type}', ${idx})"
                                title="Open Mod Workbench for ${esc(item.name || item.id || "Unnamed Item")}"
                                class="swn-hud-tile p-2 flex flex-col justify-between gap-1.5 text-left ${modCount > 0 ? "is-active" : ""}"
                                style="min-height: 92px;">
                          <div class="flex items-center justify-between gap-1 w-full">
                            <span class="swn-hud-tile-code">${esc(code || g.type.slice(0, 3).toUpperCase())}</span>
                            <span class="${modCount > 0 ? "swn-hud-tile-tag" : "swn-hud-tile-code"}" style="${modCount > 0 ? "" : "opacity:0.75;"}">${modCount > 0 ? `${modCount} MOD${modCount === 1 ? "" : "S"}` : "STOCK"}</span>
                          </div>
                          <div class="w-full overflow-hidden flex items-center justify-center" style="height: 38px;">
                            ${thumbHtml || `<span class="text-[10px] mono opacity-60">CAD</span>`}
                          </div>
                          <div class="w-full flex items-center justify-between gap-1 pt-1 border-t border-white/10">
                            <span class="text-[11px] mono font-bold truncate" style="color: #e6f6fb;">${esc(item.name || item.id || "Unnamed Item")}</span>
                            ${finish ? `<span class="swn-hud-tile-code shrink-0" style="opacity:0.8;">${esc(finish.slice(0, 4).toUpperCase())}</span>` : `<span class="text-[10px] mono shrink-0" style="color: var(--md-primary);">Mod &rarr;</span>`}
                          </div>
                        </button>
                      `;
                    }).join("")}
                  </div>
                ` : `<div class="md-body-sm">No ${esc(g.label.toLowerCase())} owned yet.</div>`}
              </div>
            </details>
          `).join("")}
        </div>
      </div>
    `;
  }

  function renderCraftingTab(state, sheet) {
    return `
      <div class="space-y-4">
        ${window.SR5GeneralCrafting ? window.SR5GeneralCrafting.renderPanel(state, sheet) : `<div class="md-card p-5 md-body-sm">General crafting module not loaded.</div>`}
      </div>
    `;
  }

  function renderChemTab(state, sheet) {
    return `
      <div class="space-y-4">
        ${renderBranchExtended("chem", {
          title: "Chemistry, Drugs & Toxins",
          defaultName: "Synthesize Custom Compound",
          defaultPool: Math.max(1, getRunnerPool(state, sheet, "Chemistry", "LOG", true)),
          defaultThreshold: 12,
          defaultUnit: "8 Hours",
          defaultNotes: "Chemistry + LOG [Mental]",
          placeholder: "e.g. Synthesize Custom Drug, Prepare Toxin..."
        })}
        ${renderBuildRepairStrip(sheet)}
        ${window.SR5ChemWorkshop ? window.SR5ChemWorkshop.renderPanel(state, sheet) : `<div class="md-card p-5 md-body-sm">Chem &amp; Drug Lab module not loaded.</div>`}
      </div>
    `;
  }

  function renderDemolitionsTab(state, sheet) {
    return `
      <div class="space-y-4">
        ${renderBranchExtended("demolitions", {
          title: "Demolitions Rigging & Disarm",
          defaultName: "Rig Breaching Charge",
          defaultPool: Math.max(1, getRunnerPool(state, sheet, "Demolitions", "LOG", true)),
          defaultThreshold: 6,
          defaultUnit: "10 Minutes",
          defaultNotes: "Demolitions + LOG [Mental]",
          placeholder: "e.g. Rig Shaped Charge, Disarm Bomb..."
        })}
        ${renderBuildRepairStrip(sheet)}
        ${window.SR5DemolitionsWorkshop ? window.SR5DemolitionsWorkshop.renderPanel(state, sheet) : `<div class="md-card p-5 md-body-sm">Demolitions workshop module not loaded.</div>`}
      </div>
    `;
  }

  function renderAlchemyTab(state, sheet) {
    return `
      <div class="space-y-4">
        ${renderBranchExtended("alchemy", {
          title: "Enchanting & Focus Crafting",
          defaultName: "Craft Focus / Alchemical Batch",
          defaultPool: getRunnerPool(state, sheet, "Artificing", "MAG"),
          defaultThreshold: 12,
          defaultUnit: "1 Hour",
          defaultNotes: "Artificing / Alchemy + MAG",
          placeholder: "e.g. Craft Force 4 Power Focus, Prepare Reagents..."
        })}
        ${window.SR5MagicWorkshop ? window.SR5MagicWorkshop.renderPanel(state, sheet) : `<div class="md-card p-5 md-body-sm">Enchanting &amp; Alchemy workshop module not loaded.</div>`}
      </div>
    `;
  }

  function renderConstructsTab(state, sheet) {
    return `
      <div class="space-y-4">
        ${renderBranchExtended("constructs", {
          title: "Construct & Ally Spirit Ritual",
          defaultName: "Draft Ally Spirit Formula",
          defaultPool: Math.max(1, getRunnerPool(state, sheet, "Arcana", "LOG")),
          defaultThreshold: 20,
          defaultUnit: "1 Day",
          defaultNotes: "Arcana + LOG [Mental] (Force x 5, 1 Day) | Homunculus: Ritual Spellcasting + MAG",
          placeholder: "e.g. Ally Spirit Formula (F4), Homunculus Ritual..."
        })}
        ${window.SR5AllyHomunculus ? window.SR5AllyHomunculus.renderPanel(state, sheet) : `<div class="md-card p-5 md-body-sm">Construct builder module not loaded.</div>`}
      </div>
    `;
  }

  function renderSafehousesTab(state, sheet) {
    return `
      <div class="space-y-4">
        ${window.SR5LifestyleSafehouse ? window.SR5LifestyleSafehouse.renderPanel(state, sheet) : `<div class="md-card p-5 md-body-sm">Safehouse builder module not loaded.</div>`}
      </div>
    `;
  }

  function renderHomebrewTab() {
    if (window.SR5CustomItemBuilder && typeof window.SR5CustomItemBuilder.renderPanel === "function") {
      return window.SR5CustomItemBuilder.renderPanel();
    }
    return `<div class="md-card p-5 md-body-sm">Homebrew Studio module not loaded.</div>`;
  }

  function render(state, sheet) {
    const tabs = [
      { id: "crafting",    label: "General Crafting",          tip: "Build/Repair, Artisan, Forgery, and Software fabrication projects." },
      { id: "mods",        label: "Mod Workbench",             tip: "Modify owned weapons, armor, vehicles, drones, gear, and cyberlimbs." },
      { id: "demolitions", label: "Demolitions",               tip: "Rig explosive charges with DB compounds, detonators, tamping, and blast math." },
      { id: "chem",        label: "Chem, Drugs & Toxins",      tip: "Synthesize custom Chrome Flesh drugs and prepare toxins/DMSO loads." },
      { id: "alchemy",     label: "Enchanting & Alchemy",      tip: "Alchemical Preparations, Artificing (Focus crafting), Disenchanting, and Reagent Refining." },
      { id: "constructs",  label: "Constructs & Ally Spirits", tip: "Design Ally Spirit formulas & binding rituals and construct Homunculus vessels." },
      { id: "safehouses",  label: "Safehouses & Facilities",   tip: "Configure safehouses, workshops, lodges, and monthly upkeep." },
      { id: "homebrew",    label: "Homebrew Studio",           tip: "Create custom weapons, gear, spells, ware, and qualities." }
    ];

    let body = "";
    if (activeTab === "mods") body = renderModWorkbenchTab(state, sheet);
    else if (activeTab === "crafting") body = renderCraftingTab(state, sheet);
    else if (activeTab === "demolitions") body = renderDemolitionsTab(state, sheet);
    else if (activeTab === "chem") body = renderChemTab(state, sheet);
    else if (activeTab === "alchemy") body = renderAlchemyTab(state, sheet);
    else if (activeTab === "constructs") body = renderConstructsTab(state, sheet);
    else if (activeTab === "safehouses") body = renderSafehousesTab(state, sheet);
    else if (activeTab === "homebrew") body = renderHomebrewTab();

    if (window.SR5HudTileKit && typeof window.SR5HudTileKit.ensureStyles === "function") {
      window.SR5HudTileKit.ensureStyles();
    }

    return `
      <div class="space-y-4">
        <div class="md-card p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="md-overline">Construction, Modding &amp; Synthesis</span>
              <h2 class="md-headline">Runner Workshop</h2>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 text-xs mono">
              <button type="button" onclick="if(window.SR5CampaignDowntime) SR5CampaignDowntime.openModal()" class="md-btn-outlined py-1 px-2.5 text-xs">Downtime &amp; Extended Tests</button>
              <button type="button" onclick="AppStore.setView('builder')" class="md-btn-tonal py-1 px-2.5 text-xs">Character Builder &rarr;</button>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t md-divider">
            ${tabs.map(t => `
              <button type="button" onclick="SR5WorkshopView.setTab('${t.id}')" data-tip="${t.tip}"
                class="md-chip ${activeTab === t.id ? "selected" : ""}">
                <span>${t.label}</span>
              </button>
            `).join("")}
          </div>
        </div>

        ${body}
      </div>
    `;
  }

  function openSafehouse(lifestyleIdx) {
    if (window.SR5LifestyleSafehouse && typeof window.SR5LifestyleSafehouse.selectSafehouse === "function" && lifestyleIdx !== undefined) {
      window.SR5LifestyleSafehouse.selectSafehouse(Number(lifestyleIdx));
    }
    activeTab = "safehouses";
    if (window.AppStore && typeof window.AppStore.setView === "function") {
      window.AppStore.setView("workshop");
    }
  }

  return { setTab, getTab: () => activeTab, openBuilderArea, openSafehouse, render };
})();
