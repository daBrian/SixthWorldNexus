/**
 * SIXTH WORLD NEXUS UI - BUILDER EXTRA MODALS (Books Filter & Custom Drug Lab)
 * Extracted from ui/omni_builder_view.js for modularity (100% offline).
 */
window.SR5BuilderExtraModals = (function() {
  let bookSearchQuery = "";

  function esc(s) {
    if (typeof window.escJs === "function") return window.escJs(s);
    return String(s ?? "")
      .replace(/\\/g, "\\\\")
      .replace(/'/g, "\\'")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function ensureBooksModalDOM() {
    if (document.getElementById("sr5-books-modal")) return;
    const modal = document.createElement("div");
    modal.id = "sr5-books-modal";
    modal.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-6";
    modal.style.backgroundColor = "rgba(12, 14, 19, 0.82)";
    modal.innerHTML = `
      <div class="md-dialog max-w-5xl w-full max-h-[86vh] flex flex-col">
        <div class="px-6 py-4 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline block">SOURCEBOOK FILTER</span>
            <h3 id="books-modal-title" class="md-headline">Active Sourcebooks</h3>
          </div>
          <button onclick="SR5OmniBuilder.closeBooksModal()" class="md-btn-outlined">Done</button>
        </div>
        <div class="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b md-divider" style="background-color: var(--md-surface-container-low);">
          <div class="flex flex-wrap items-center gap-2">
            <span class="md-overline mr-1">Presets:</span>
            <button onclick="SR5OmniBuilder.setBookPreset('core')" class="md-btn-tonal py-1.5 px-3">Core Only (SR5)</button>
            <button onclick="SR5OmniBuilder.setBookPreset('big6')" class="md-btn-tonal py-1.5 px-3">Core + Big 6 (RF/CF/SG/DT/R5/RG)</button>
            <button onclick="SR5OmniBuilder.setBookPreset('english')" class="md-btn-tonal py-1.5 px-3">All English (No German)</button>
            <button onclick="SR5OmniBuilder.setBookPreset('all')" class="md-btn-filled py-1.5 px-3">All Sourcebooks</button>
          </div>
          <input id="books-search-input" type="text" placeholder="Search book title or code (e.g. CF, SAG)..."
            oninput="SR5OmniBuilder.onBookSearch(this.value)" class="md-search-bar w-64" style="height: 38px;" />
        </div>
        <div id="books-modal-grid" class="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 content-start" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  function openBooksModal() {
    ensureBooksModalDOM();
    bookSearchQuery = "";
    const inp = document.getElementById("books-search-input");
    if (inp) inp.value = "";
    document.getElementById("sr5-books-modal").classList.remove("hidden");
    renderBooksGrid();
  }

  function closeBooksModal() {
    const m = document.getElementById("sr5-books-modal");
    if (m) m.classList.add("hidden");
  }

  function onBookSearch(q) {
    bookSearchQuery = q.trim().toLowerCase();
    renderBooksGrid();
  }

  const UI_BOOK_TO_V2_IDS = {
    SR5: ["sr5_core", "sr5_core_errata_2014_02_09", "sr5_core_errata_official_thread"],
    CF: ["chrome_flesh"],
    RF: ["run_faster"],
    RG: ["run_and_gun", "run_and_gun_errata_2014_09_23"],
    SG: ["street_grimoire", "street_grimoire_errata_2014_09_24"],
    DT: ["data_trails"],
    R5: ["rigger_5_0"],
    HT: ["hard_targets"],
    CA: ["cutting_aces"],
    FA: ["forbidden_arcana"],
    KC: ["kill_code"],
    SL: ["street_lethal"],
    BTB: ["better_than_bad"],
    BB: ["bullets_and_bandages"],
    GH3: ["gun_heaven_3"],
    AP: ["assassins_primer"],
    AE: ["aetherology"],
    CT: ["complete_trog"],
    SS: ["stolen_souls"],
    HS: ["howling_shadows"]
  };

  function syncV2EngineProfile(disabledBooksList) {
    if (!window.SR5Calculator || typeof window.SR5Calculator.rebuildWithProfile !== "function") return;
    const baseProf = typeof window.SR5Calculator.getDefaultProfile === "function"
      ? window.SR5Calculator.getDefaultProfile()
      : {
          schemaVersion: "1.0",
          profileId: "PROF-PILOT-MULTIPLICATIVE",
          mode: "campaign",
          enabledBooks: [{ bookId: "sr5_core", errataLevel: "latest_verified" }],
          missingBookPolicy: "allow_with_warning",
          conflictSelections: {},
          houseRules: []
        };
    const disabledCodes = new Set((disabledBooksList || []).map(x => String(x).toUpperCase()));
    const disabledV2Ids = new Set();
    for (const code of disabledCodes) {
      if (code === "SR5") continue;
      for (const v2Id of (UI_BOOK_TO_V2_IDS[code] || [])) {
        disabledV2Ids.add(v2Id);
      }
    }
    const filteredBooks = (baseProf.enabledBooks || []).filter(entry => {
      const id = typeof entry === "string" ? entry : entry?.bookId;
      return id === "sr5_core" || !disabledV2Ids.has(id);
    });
    const nextProf = {
      ...baseProf,
      enabledBooks: filteredBooks.length > 0 ? filteredBooks : [{ bookId: "sr5_core", errataLevel: "latest_verified" }]
    };
    window.SR5Calculator.rebuildWithProfile(nextProf);
  }

  function setBookPreset(preset) {
    const allBooks = window.SR5Registry.getCollection("books", "books", true);
    const big6 = new Set(["SR5", "RF", "CF", "SG", "DT", "R5", "RG"]);
    // Bevara Shadowrun 2050 som helt separat era-val (aktiveras aldrig automatiskt av vanliga presets)
    const was2050Disabled = new Set((AppStore.state.disabledBooks || []).map(x => String(x).toUpperCase())).has("2050");
    let disabled = [];

    if (preset === "core") {
      disabled = allBooks.map(b => String(b.code).toUpperCase()).filter(c => c !== "SR5");
    } else if (preset === "big6") {
      disabled = allBooks.map(b => String(b.code).toUpperCase()).filter(c => !big6.has(c));
    } else if (preset === "english") {
      disabled = allBooks.filter(b => /german|adl|datapuls|schatten|kreuzfeuer|asphaltkrieger|2050/i.test(b.name || "")).map(b => String(b.code).toUpperCase());
    } else {
      disabled = allBooks.map(b => String(b.code).toUpperCase()).filter(c => c === "2050");
    }

    const disabledSet = new Set(disabled);
    if (was2050Disabled) disabledSet.add("2050");
    else if (preset !== "core" && preset !== "big6") disabledSet.delete("2050");
    disabled = Array.from(disabledSet);

    syncV2EngineProfile(disabled);
    AppStore.update(c => { c.disabledBooks = disabled; });
    renderBooksGrid();
  }

  function toggleBookCode(code) {
    const up = String(code).toUpperCase();
    if (up === "SR5") return;
    let nextDisabled = [];
    AppStore.update(c => {
      const list = new Set(c.disabledBooks || []);
      if (list.has(up)) list.delete(up);
      else list.add(up);
      nextDisabled = Array.from(list);
      c.disabledBooks = nextDisabled;
    });
    syncV2EngineProfile(nextDisabled);
    AppStore.update(() => {});
    renderBooksGrid();
  }

  function renderBooksGrid() {
    const gridEl = document.getElementById("books-modal-grid");
    if (!gridEl) return;
    const allBooks = window.SR5Registry.getCollection("books", "books", true);
    const disabledSet = new Set(AppStore.state.disabledBooks || []);
    const activeCount = allBooks.length - disabledSet.size;
    const titleEl = document.getElementById("books-modal-title");
    if (titleEl) titleEl.textContent = `Active Rulebooks (${activeCount} of ${allBooks.length} Enabled)`;

    const filtered = allBooks.filter(b => {
      if (!bookSearchQuery) return true;
      return `${b.name} ${b.code}`.toLowerCase().includes(bookSearchQuery);
    });
    const book2050 = filtered.find(b => String(b.code || "").toUpperCase() === "2050");
    const regularBooks = filtered.filter(b => String(b.code || "").toUpperCase() !== "2050");

    const eraBanner = book2050 ? (() => {
      const enabled2050 = !disabledSet.has("2050");
      return `
        <div class="col-span-full md-card-inner p-3.5 flex flex-wrap items-center justify-between gap-3 mb-1" style="border-left: 3px solid var(--md-tertiary);">
          <div class="min-w-0">
            <span class="md-overline block" style="color: var(--md-tertiary);">Alternate Era / Separate Campaign Setting</span>
            <div class="text-sm font-semibold">${escHtml(book2050.name)}</div>
            <div class="md-body-sm">Classic 2050s retro gear &amp; rules. Kept separate from standard 2075+ sourcebooks.</div>
          </div>
          <button type="button" onclick="SR5OmniBuilder.toggleBookCode('2050')" class="${enabled2050 ? 'md-btn-filled' : 'md-btn-outlined'} py-1.5 px-3 text-xs mono shrink-0" aria-pressed="${enabled2050 ? 'true' : 'false'}">
            ${enabled2050 ? '&#10003; Shadowrun 2050 ON' : 'Shadowrun 2050 OFF'}
          </button>
        </div>
      `;
    })() : "";

    gridEl.innerHTML = eraBanner + regularBooks.map(b => {
      const code = String(b.code || "").toUpperCase();
      const isCore = code === "SR5";
      const enabled = isCore || !disabledSet.has(code);
      return `
        <button onclick="SR5OmniBuilder.toggleBookCode('${esc(code)}')" ${isCore ? 'disabled' : ''}
          class="${enabled ? 'md-card-high' : 'md-card-inner'} p-3 flex items-center justify-between gap-2 text-left border-0 cursor-pointer transition"
          style="${enabled ? '' : 'opacity: 0.55;'}">
          <div class="min-w-0">
            <div class="text-sm font-semibold truncate">${enabled ? '&#10003; ' : ''}${escHtml(b.name)}</div>
            <div class="md-body-sm mono">${isCore ? 'Core Rulebook (Always On)' : `Code: ${code}`}</div>
          </div>
          <span class="${enabled ? 'md-badge-primary' : 'md-badge-secondary'} px-2 py-0.5 text-xs font-bold mono shrink-0">${code}</span>
        </button>
      `;
    }).join("");
  }

  // Den äldre 22-korts modalen är ersatt av SR5ChemWorkshop under Workshop -> Chem, Drugs & Toxins.
  function openCustomDrugModal() {
    if (window.SR5Calculators && typeof window.SR5Calculators.close === "function") {
      window.SR5Calculators.close();
    }
    if (window.SR5WorkshopView && typeof window.SR5WorkshopView.setTab === "function") {
      window.SR5WorkshopView.setTab("chem");
    }
    if (window.AppStore) {
      if (typeof window.AppStore.navigate === "function") window.AppStore.navigate("workshop");
      else if (typeof window.AppStore.setView === "function") window.AppStore.setView("workshop");
    }
  }

  function closeCustomDrugModal() {}
  function toggleDrugComp() {}
  function toggleDrugCompByIdx() {}
  function setCustomDrugName() {}
  function saveCustomDrug() {}

  return {
    openBooksModal, closeBooksModal, onBookSearch, setBookPreset, toggleBookCode,
    openCustomDrugModal, closeCustomDrugModal, toggleDrugComp, setCustomDrugName,
    saveCustomDrug, toggleDrugCompByIdx
  };
})();
