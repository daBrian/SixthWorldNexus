/**
 * SIXTH WORLD NEXUS UI - SKIVA 1.5: SESSION ZERO / CAMPAIGN SETUP WIZARD
 * Exponeras på window.SR5SessionZeroWizard. 100 % offline (file:///), noll externa beroenden.
 * 4-stegs guidad kampanjuppsättning som synkar SR5CampaignRules, V2-regelmotorn,
 * SR5Calendar (2075-2080), aktiv runner och erbjuder direkt export av .swn-pack.json.
 */
window.SR5SessionZeroWizard = (function() {
  const MODAL_ID = "sr5-session-zero-wizard-modal";
  const MIN_YEAR = 2075;
  const MAX_YEAR = 2080;

  const BOOK_PRESETS = [
    { id: "core", label: "Core Only (SR5)", desc: "Shadowrun 5th Edition Core Rulebook only. Ideal for new groups." },
    { id: "big6", label: "Core + Big 6", desc: "Core + Run & Gun, Street Grimoire, Chrome Flesh, Data Trails, Rigger 5.0, Run Faster." },
    { id: "english", label: "All English", desc: "All English SR5 sourcebooks, supplements, and official errata." },
    { id: "all", label: "All Sourcebooks", desc: "Full catalog including all English and regional sourcebooks." }
  ];

  const PLAY_LEVELS = [
    { id: "Street Level", label: "Street Level", budget: "75k\u00A5 | Avail 10", desc: "Gritty gutter-punk runners with tight resources and lower gear caps." },
    { id: "Standard", label: "Standard Runner", budget: "450k\u00A5 | Avail 12", desc: "Default Shadowrun 5E priority creation for established shadowrunners." },
    { id: "Prime Runner", label: "Prime Runner", budget: "500k\u00A5 | Avail 15", desc: "High-powered veterans with expanded Nuyen, Karma, and Availability caps." }
  ];

  const DATE_QUICK_PICKS = [
    { date: "2075-03-10", label: "2075-03-10 (SR5 Default)" },
    { date: "2076-01-01", label: "2076-01-01 (Lockdown Era)" },
    { date: "2078-06-01", label: "2078-06-01 (Mid-5E)" },
    { date: "2080-01-01", label: "2080-01-01 (Late-5E)" }
  ];

  const HOUSE_RULE_TOGGLES = [
    { id: "allowBetaChargen", label: "Allow Betaware at Chargen", desc: "Lifts the Prime Runner / Career lock on Betaware during Character Creation." },
    { id: "allowGroupBreakChargen", label: "Allow Breaking Skill Groups in Chargen", desc: "Allows adding individual ranks or specializations to grouped skills during Chargen." },
    { id: "ignoreGridPenalties", label: "Ignore Matrix Cross-Grid (-2) [Kill Code]", desc: "Removes Cross-Grid (-2) penalty while keeping Public Grid (-2)." },
    { id: "extraKnowledgeMult", label: "Expanded Knowledge Pool ((INT+LOG) x 3)", desc: "Grants (INT+LOG) x 3 free Knowledge points instead of x 2." }
  ];

  // Fallback-lista om SR5Calculator-katalogen inte är laddad ännu vid RAW Audit-preset
  const KNOWN_CONFLICT_IDS = [
    "CFL-ESS-USED-BIOCOMP-ADAPSIN",
    "CFL-AUG-INIT-STACKING-CAP",
    "CFL-COM-MULTI-ATTACK-DEFENSE",
    "CFL-COM-CHUNKY-SALSA",
    "CFL-CYB-LIMB-ATTRIBUTES",
    "CFL-ARM-CUSTOM-FIT-STACK",
    "CFL-MAG-FORCE1-REAGENTS-SUSTAIN",
    "CFL-RIG-GUNNERY-ATTRIBUTE",
    "CFL-MTX-PAN-DIRECT-NOISE",
    "CFL-RIG-HOTSIM-BONUS",
    "CFL-MTX-SUBMERSION-KARMA-COST",
    "CFL-COM-BOW-DAMAGE-RATING",
    "CFL-SOC-TROLL-LIFESTYLE-COST",
    "CFL-ESS-HOLE-UPGRADE",
    "CFL-SKL-SKILL-GROUP-TRAINING-TIME",
    "CFL-COM-BLIND-FIRE-CONCEALED-DEFENSE",
    "CFL-ERR-SPRITE-MAX-REGISTERED",
    "CFL-ERR-PERISCOPE-CORNER-PENALTY",
    "CFL-ERR-RG-REPAIR-MATERIALS-PCT",
    "CFL-ERR-SG-ENDOWMENT-MAX-TARGETS",
    "CFL-ERR-SG-AMBIDEXTERITY-DURATION",
    "CFL-CROSS-FIRST-AID-BOXES-CORE-VS-BB",
    "CFL-CROSS-DRONE-CM-CORE-VS-R5",
    "CFL-CROSS-SMALL-THROWN-READY-CORE-VS-HT",
    "CFL-CROSS-REPAIR-PARTS-COST-RG-VS-R5",
    "CFL-CROSS-CALLED-SHOT-RG-VS-SL",
    "CFL-ERR-SG-DIGITAL-CELERITY-PERC",
    "CFL-ERR-SG-AUTHORITATIVE-TONE-VS-COMMANDING-VOICE"
  ];

  const RULE_PRESETS = [
    {
      id: "community_standard",
      label: "Community Standard (SR5 + Official Errata)",
      badge: "RECOMMENDED",
      desc: "Uses verified official errata, standard Essence Holes, 4-limb cyberlimb averaging, and strict core house rules (all OFF).",
      defaultHouseRules: {
        allowBetaChargen: false,
        allowGroupBreakChargen: false,
        ignoreGridPenalties: false,
        extraKnowledgeMult: false
      },
      buildConflicts: () => ({})
    },
    {
      id: "kill_code_table",
      label: "Modern Table (Kill Code Matrix + Expanded Knowledge)",
      badge: "POPULAR",
      desc: "Community Standard rulings plus Kill Code no Cross-Grid (-2) penalty and (INT+LOG) x 3 Knowledge points.",
      defaultHouseRules: {
        allowBetaChargen: false,
        allowGroupBreakChargen: false,
        ignoreGridPenalties: true,
        extraKnowledgeMult: true
      },
      buildConflicts: () => ({})
    },
    {
      id: "strict_core_raw",
      label: "Strict Printed Core (Minimal Supplements)",
      badge: "CORE RAW",
      desc: "Favors SR5 Core printed caps on First Aid, drone Condition Monitors, thrown weapons, armor STR cap, and no wireless init stacking.",
      defaultHouseRules: {
        allowBetaChargen: false,
        allowGroupBreakChargen: false,
        ignoreGridPenalties: false,
        extraKnowledgeMult: false
      },
      buildConflicts: () => ({
        "CFL-CROSS-FIRST-AID-BOXES-CORE-VS-BB": "opt_core_first_aid_cap",
        "CFL-CROSS-DRONE-CM-CORE-VS-R5": "opt_core_drone_cm",
        "CFL-CROSS-SMALL-THROWN-READY-CORE-VS-HT": "opt_core_thrown_ceil",
        "CFL-AUG-INIT-STACKING-CAP": "opt_strict_no_stack_highest_only",
        "CFL-MAG-FORCE1-REAGENTS-SUSTAIN": "opt_force_only_raw",
        "CFL-ARM-CUSTOM-FIT-STACK": "opt_cap_armor_at_str_raw"
      })
    },
    {
      id: "unresolved_audit",
      label: "Fail-Closed RAW Audit (Show All Conflicts)",
      badge: "AUDIT",
      desc: "Marks all 28 sourcebook contradictions as unresolved so the engine displays provisional value ranges whenever books disagree.",
      defaultHouseRules: {
        allowBetaChargen: false,
        allowGroupBreakChargen: false,
        ignoreGridPenalties: false,
        extraKnowledgeMult: false
      },
      buildConflicts: () => {
        const cats = window.SR5Calculator?.getCatalogs ? window.SR5Calculator.getCatalogs() : null;
        const ids = Array.isArray(cats?.conflicts) && cats.conflicts.length > 0
          ? cats.conflicts.map(c => String(c.conflictId || "")).filter(Boolean)
          : KNOWN_CONFLICT_IDS;
        const out = {};
        for (const id of ids) out[id] = "__unresolved__";
        return out;
      }
    }
  ];

  const VALID_BOOK_IDS = new Set(BOOK_PRESETS.map(b => b.id));
  const VALID_LEVELS = new Set(PLAY_LEVELS.map(l => l.id));
  const VALID_PRESET_IDS = new Set(RULE_PRESETS.map(p => p.id));

  let state = {
    step: 1,
    applied: false,
    lastAppliedAt: "",
    lastExportFilename: "",
    errorMessage: "",
    draft: buildInitialDraft()
  };

  function esc(v) {
    if (typeof window.escHtml === "function") return window.escHtml(v);
    return String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function buildInitialDraft() {
    const cur = window.SR5CampaignRules && typeof window.SR5CampaignRules.getRules === "function"
      ? window.SR5CampaignRules.getRules()
      : null;
    const cal = window.SR5Calendar && typeof window.SR5Calendar.getState === "function"
      ? window.SR5Calendar.getState()
      : null;

    const hr = cur?.houseRules || {};
    let detectedPreset = "community_standard";
    const selVals = Object.values(cur?.conflictSelections || {});
    if (selVals.length > 0 && selVals.every(v => v === "__unresolved__")) {
      detectedPreset = "unresolved_audit";
    } else if (hr.ignoreGridPenalties && hr.extraKnowledgeMult) {
      detectedPreset = "kill_code_table";
    }

    return {
      campaignName: cur?.campaignName || "Seattle 2075 // Standard SR5",
      notes: cur?.notes || "",
      startDate: cal?.isoDate || "2075-03-10",
      bookPreset: VALID_BOOK_IDS.has(cur?.bookPreset) ? cur.bookPreset : "all",
      defaultPlayLevel: VALID_LEVELS.has(cur?.defaultPlayLevel) ? cur.defaultPlayLevel : "Standard",
      availCapOverride: cur?.availCapOverride ?? "auto",
      k2nCapOverride: Number(cur?.k2nCapOverride || 0),
      rulePreset: detectedPreset,
      houseRules: {
        allowBetaChargen: Boolean(hr.allowBetaChargen),
        allowGroupBreakChargen: Boolean(hr.allowGroupBreakChargen),
        ignoreGridPenalties: Boolean(hr.ignoreGridPenalties),
        extraKnowledgeMult: Boolean(hr.extraKnowledgeMult)
      }
    };
  }

  function getPresets() {
    return RULE_PRESETS.map(p => ({
      id: p.id,
      label: p.label,
      badge: p.badge,
      desc: p.desc,
      defaultHouseRules: { ...p.defaultHouseRules }
    }));
  }

  function getState() {
    return {
      step: state.step,
      applied: state.applied,
      lastAppliedAt: state.lastAppliedAt,
      lastExportFilename: state.lastExportFilename,
      errorMessage: state.errorMessage,
      draft: JSON.parse(JSON.stringify(state.draft))
    };
  }

  /**
   * Fail-closed datumvalidering inom SR5-tidslinjen (2075-01-01 till 2080-12-31).
   * Kontrollerar även äkta gregorianska kalenderdatum (t.ex. avvisar 2075-02-29 men godkänner 2076-02-29).
   */
  function isValidSixthWorldDate(isoDate) {
    const s = String(isoDate || "").trim();
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return false;
    const year = parseInt(m[1], 10);
    const month = parseInt(m[2], 10);
    const day = parseInt(m[3], 10);
    if (year < MIN_YEAR || year > MAX_YEAR) return false;
    if (month < 1 || month > 12 || day < 1 || day > 31) return false;
    const d = new Date(Date.UTC(year, month - 1, day));
    return d.getUTCFullYear() === year && (d.getUTCMonth() + 1) === month && d.getUTCDate() === day;
  }

  function validateConfig(cfg) {
    const errors = [];
    if (!cfg || typeof cfg !== "object") {
      return { ok: false, errors: ["Configuration object is required."] };
    }

    const name = String(cfg.campaignName || "").trim();
    if (!name) errors.push("Campaign name is required.");
    else if (name.length > 80) errors.push("Campaign name must be 80 characters or fewer.");

    if (!isValidSixthWorldDate(cfg.startDate)) {
      errors.push(`Starting date must be a valid calendar date between ${MIN_YEAR}-01-01 and ${MAX_YEAR}-12-31.`);
    }

    if (!VALID_BOOK_IDS.has(String(cfg.bookPreset || ""))) {
      errors.push("Allowed sourcebooks preset is invalid.");
    }

    if (!VALID_LEVELS.has(String(cfg.defaultPlayLevel || ""))) {
      errors.push("Gameplay level must be Street Level, Standard, or Prime Runner.");
    }

    const av = cfg.availCapOverride;
    if (av !== "auto" && av !== "unlimited") {
      const n = Number(av);
      if (!Number.isInteger(n) || n < 1 || n > 30) {
        errors.push("Availability cap override must be auto, unlimited, or an integer between 1 and 30.");
      }
    }

    const k2n = Number(cfg.k2nCapOverride ?? 0);
    if (!Number.isInteger(k2n) || k2n < 0 || k2n > 200) {
      errors.push("Karma-to-Nuyen cap override must be an integer between 0 and 200.");
    }

    if (!VALID_PRESET_IDS.has(String(cfg.rulePreset || ""))) {
      errors.push("Table rule preset is invalid.");
    }

    return { ok: errors.length === 0, errors };
  }

  function buildRulesPayload(cfg) {
    const preset = RULE_PRESETS.find(p => p.id === cfg.rulePreset) || RULE_PRESETS[0];
    const mergedHouseRules = {
      allowBetaChargen: false,
      allowGroupBreakChargen: false,
      ignoreGridPenalties: false,
      extraKnowledgeMult: false,
      ...(preset.defaultHouseRules || {}),
      ...(cfg.houseRules || {})
    };
    const avRaw = cfg.availCapOverride;
    const availCapOverride = (avRaw === "auto" || avRaw === "unlimited")
      ? avRaw
      : Math.max(1, Math.min(30, parseInt(String(avRaw), 10) || 12));

    return {
      schemaVersion: 1,
      campaignName: String(cfg.campaignName || "").trim(),
      defaultPlayLevel: String(cfg.defaultPlayLevel || "Standard"),
      bookPreset: String(cfg.bookPreset || "all"),
      availCapOverride,
      k2nCapOverride: Math.max(0, Math.min(200, parseInt(String(cfg.k2nCapOverride ?? 0), 10) || 0)),
      houseRules: {
        allowBetaChargen: Boolean(mergedHouseRules.allowBetaChargen),
        allowGroupBreakChargen: Boolean(mergedHouseRules.allowGroupBreakChargen),
        ignoreGridPenalties: Boolean(mergedHouseRules.ignoreGridPenalties),
        extraKnowledgeMult: Boolean(mergedHouseRules.extraKnowledgeMult)
      },
      conflictSelections: preset.buildConflicts(),
      notes: String(cfg.notes || "")
    };
  }

  function applyWizardConfig(cfgOverride) {
    const cfg = cfgOverride ? { ...state.draft, ...cfgOverride } : state.draft;
    const check = validateConfig(cfg);
    if (!check.ok) {
      state.errorMessage = check.errors.join(" ");
      renderModalBody();
      return { ok: false, errors: check.errors };
    }

    const payload = buildRulesPayload(cfg);

    if (window.SR5CampaignRules && typeof window.SR5CampaignRules.applyRulesData === "function") {
      window.SR5CampaignRules.applyRulesData(payload);
    }
    if (window.SR5CampaignRules && typeof window.SR5CampaignRules.applyToActiveRunner === "function") {
      window.SR5CampaignRules.applyToActiveRunner();
    }
    if (window.SR5Calendar && typeof window.SR5Calendar.setDate === "function") {
      window.SR5Calendar.setDate(String(cfg.startDate).trim());
    }

    state.draft = {
      ...cfg,
      campaignName: payload.campaignName,
      availCapOverride: payload.availCapOverride,
      k2nCapOverride: payload.k2nCapOverride,
      houseRules: { ...payload.houseRules }
    };
    state.applied = true;
    state.lastAppliedAt = new Date().toISOString();
    state.errorMessage = "";
    renderModalBody();

    return {
      ok: true,
      appliedRules: payload,
      startDate: String(cfg.startDate).trim()
    };
  }

  function exportAppliedPack() {
    if (!window.SR5SharePacks || typeof window.SR5SharePacks.exportCampaignPack !== "function") {
      state.errorMessage = "Campaign pack exporter (SR5SharePacks) is unavailable.";
      renderModalBody();
      return { ok: false, error: state.errorMessage };
    }
    const res = window.SR5SharePacks.exportCampaignPack({
      packName: state.draft.campaignName || "Sixth World Campaign"
    });
    if (res && res.ok) {
      state.lastExportFilename = res.filename || "campaign.swn-pack.json";
      state.errorMessage = "";
      renderModalBody();
    }
    return res;
  }

  function setStep(stepNum) {
    const n = Math.max(1, Math.min(4, parseInt(String(stepNum), 10) || 1));
    state.step = n;
    state.errorMessage = "";
    renderModalBody();
  }

  function nextStep() {
    setStep(state.step + 1);
  }

  function prevStep() {
    setStep(state.step - 1);
  }

  function updateDraft(field, value) {
    if (field === "availCapOverride") {
      state.draft.availCapOverride = (value === "auto" || value === "unlimited")
        ? value
        : (parseInt(String(value), 10) || 12);
    } else if (field === "k2nCapOverride") {
      state.draft.k2nCapOverride = parseInt(String(value), 10) || 0;
    } else {
      state.draft[field] = String(value ?? "");
    }
    state.applied = false;
    state.errorMessage = "";
    renderModalBody();
  }

  function selectPreset(presetId) {
    const preset = RULE_PRESETS.find(p => p.id === presetId);
    if (!preset) return;
    state.draft.rulePreset = preset.id;
    state.draft.houseRules = { ...preset.defaultHouseRules };
    state.applied = false;
    state.errorMessage = "";
    renderModalBody();
  }

  function toggleHouseRule(flag) {
    if (!state.draft.houseRules) state.draft.houseRules = {};
    state.draft.houseRules[flag] = !state.draft.houseRules[flag];
    state.applied = false;
    state.errorMessage = "";
    renderModalBody();
  }

  function renderStepIndicator() {
    const labels = [
      { n: 1, title: "Identity & Date" },
      { n: 2, title: "Sourcebooks" },
      { n: 3, title: "Play Level & Caps" },
      { n: 4, title: "Rule Preset & Apply" }
    ];
    return `
      <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
        ${labels.map(st => {
          const active = state.step === st.n;
          const done = state.step > st.n || state.applied;
          return `
            <button type="button" onclick="SR5SessionZeroWizard.setStep(${st.n})"
              class="${active ? 'md-card-high' : 'md-card-inner'} px-3 py-2 text-left border-0 cursor-pointer flex items-center gap-2"
              style="${active ? 'outline: 1px solid var(--md-primary);' : ''}">
              <span class="${active ? 'md-badge-primary' : (done ? 'md-badge-tertiary' : 'md-badge-secondary')} px-1.5 py-0.5 mono text-[11px] font-bold">${st.n}</span>
              <span class="text-xs font-semibold truncate">${esc(st.title)}</span>
            </button>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderStepHtml() {
    const d = state.draft;

    if (state.step === 1) {
      return `
        <div class="space-y-4">
          <div class="md-card-inner p-4 space-y-3">
            <div>
              <label class="md-overline block mb-1">Campaign Name</label>
              <input type="text" maxlength="80" value="${esc(d.campaignName)}"
                onchange="SR5SessionZeroWizard.updateDraft('campaignName', this.value)"
                placeholder="e.g. Seattle 2075 // Emerald Shadows"
                class="md-input w-full py-2 text-sm" />
            </div>
            <div>
              <label class="md-overline block mb-1">Campaign Premise &amp; Session Zero Notes</label>
              <textarea rows="3" onchange="SR5SessionZeroWizard.updateDraft('notes', this.value)"
                placeholder="e.g. Street-level Redmond campaign; Edge refreshes per session; no AI or Pixies without GM approval."
                class="md-input w-full text-xs">${esc(d.notes)}</textarea>
            </div>
          </div>

          <div class="md-card-inner p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="md-overline block">Campaign Starting Date (2075-2080)</span>
                <div class="md-body-sm">Syncs directly with the Downtime &amp; Campaign Calendar.</div>
              </div>
              <input type="date" min="2075-01-01" max="2080-12-31" value="${esc(d.startDate)}"
                onchange="SR5SessionZeroWizard.updateDraft('startDate', this.value)"
                class="md-input py-1.5 px-3 mono text-xs" />
            </div>
            <div class="flex flex-wrap gap-1.5">
              ${DATE_QUICK_PICKS.map(qp => `
                <button type="button" onclick="SR5SessionZeroWizard.updateDraft('startDate', '${qp.date}')"
                  class="md-chip py-0.5 px-2.5 text-xs mono ${d.startDate === qp.date ? 'selected' : ''}">
                  ${esc(qp.label)}
                </button>
              `).join("")}
            </div>
          </div>
        </div>
      `;
    }

    if (state.step === 2) {
      return `
        <div class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${BOOK_PRESETS.map(bp => {
              const sel = d.bookPreset === bp.id;
              return `
                <button type="button" onclick="SR5SessionZeroWizard.updateDraft('bookPreset', '${bp.id}')"
                  class="${sel ? 'md-card-high' : 'md-card-inner'} p-4 text-left border-0 cursor-pointer space-y-1.5"
                  style="${sel ? 'outline: 1px solid var(--md-primary);' : ''}">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm font-bold">${esc(bp.label)}</span>
                    <span class="${sel ? 'md-badge-primary' : 'md-badge-secondary'} px-2 py-0.5 mono text-[10px] font-bold">${sel ? 'SELECTED' : 'PRESET'}</span>
                  </div>
                  <div class="md-body-sm">${esc(bp.desc)}</div>
                </button>
              `;
            }).join("")}
          </div>

          <div class="md-card-inner p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="md-body-sm">Need book-by-book granularity? You can fine-tune individual sourcebooks anytime.</div>
            <button type="button" onclick="SR5OmniBuilder.openBooksModal()" class="md-btn-outlined py-1 px-3 text-xs">Open Custom Book Picker...</button>
          </div>
        </div>
      `;
    }

    if (state.step === 3) {
      return `
        <div class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            ${PLAY_LEVELS.map(pl => {
              const sel = d.defaultPlayLevel === pl.id;
              return `
                <button type="button" onclick="SR5SessionZeroWizard.updateDraft('defaultPlayLevel', '${pl.id}')"
                  class="${sel ? 'md-card-high' : 'md-card-inner'} p-4 text-left border-0 cursor-pointer space-y-1.5"
                  style="${sel ? 'outline: 1px solid var(--md-primary);' : ''}">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm font-bold">${esc(pl.label)}</span>
                    ${sel ? '<span class="md-badge-primary px-1.5 py-0.5 mono text-[10px] font-bold">ACTIVE</span>' : ''}
                  </div>
                  <div class="mono text-xs font-semibold" style="color: var(--md-primary);">${esc(pl.budget)}</div>
                  <div class="md-body-sm">${esc(pl.desc)}</div>
                </button>
              `;
            }).join("")}
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div class="md-card-inner p-3.5 space-y-1.5">
              <label class="md-overline block">Chargen Availability Cap</label>
              <select onchange="SR5SessionZeroWizard.updateDraft('availCapOverride', this.value)" class="md-select w-full py-1.5 text-xs mono">
                <option value="auto" ${d.availCapOverride === 'auto' ? 'selected' : ''}>SR5 Auto (10 / 12 / 15)</option>
                <option value="10" ${Number(d.availCapOverride) === 10 ? 'selected' : ''}>Max Avail 10</option>
                <option value="12" ${Number(d.availCapOverride) === 12 ? 'selected' : ''}>Max Avail 12</option>
                <option value="14" ${Number(d.availCapOverride) === 14 ? 'selected' : ''}>Max Avail 14</option>
                <option value="16" ${Number(d.availCapOverride) === 16 ? 'selected' : ''}>Max Avail 16</option>
                <option value="18" ${Number(d.availCapOverride) === 18 ? 'selected' : ''}>Max Avail 18</option>
                <option value="unlimited" ${d.availCapOverride === 'unlimited' ? 'selected' : ''}>Unlimited (No Cap)</option>
              </select>
            </div>

            <div class="md-card-inner p-3.5 space-y-1.5">
              <label class="md-overline block">Karma-to-Nuyen Cap</label>
              <select onchange="SR5SessionZeroWizard.updateDraft('k2nCapOverride', this.value)" class="md-select w-full py-1.5 text-xs mono">
                <option value="0" ${Number(d.k2nCapOverride) === 0 ? 'selected' : ''}>SR5 Standard (10K / 40K Born Rich)</option>
                <option value="20" ${Number(d.k2nCapOverride) === 20 ? 'selected' : ''}>Up to 20 Karma (40,000\u00A5)</option>
                <option value="25" ${Number(d.k2nCapOverride) === 25 ? 'selected' : ''}>Up to 25 Karma (50,000\u00A5)</option>
                <option value="50" ${Number(d.k2nCapOverride) === 50 ? 'selected' : ''}>Up to 50 Karma (100,000\u00A5)</option>
              </select>
            </div>
          </div>
        </div>
      `;
    }

    // Step 4: Table Rule Preset, Optional House Rules & Apply / Export
    const bookLabel = BOOK_PRESETS.find(b => b.id === d.bookPreset)?.label || d.bookPreset;
    const hr = d.houseRules || {};
    return `
      <div class="space-y-4">
        <div class="space-y-2">
          <span class="md-overline block">Table Rule &amp; Conflict Preset</span>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            ${RULE_PRESETS.map(p => {
              const sel = d.rulePreset === p.id;
              return `
                <button type="button" onclick="SR5SessionZeroWizard.selectPreset('${p.id}')"
                  class="${sel ? 'md-card-high' : 'md-card-inner'} p-3.5 text-left border-0 cursor-pointer space-y-1"
                  style="${sel ? 'outline: 1px solid var(--md-primary);' : ''}">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-bold">${esc(p.label)}</span>
                    <span class="${sel ? 'md-badge-primary' : 'md-badge-secondary'} px-1.5 py-0.5 mono text-[10px] font-bold shrink-0">${esc(p.badge)}</span>
                  </div>
                  <div class="md-body-sm">${esc(p.desc)}</div>
                </button>
              `;
            }).join("")}
          </div>
        </div>

        <div class="space-y-2">
          <span class="md-overline block">Optional House Rule Overrides</span>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
            ${HOUSE_RULE_TOGGLES.map(t => {
              const on = Boolean(hr[t.id]);
              return `
                <button type="button" onclick="SR5SessionZeroWizard.toggleHouseRule('${t.id}')"
                  class="${on ? 'md-card-high' : 'md-card-inner'} p-3 text-left border-0 cursor-pointer flex items-start justify-between gap-2"
                  style="${on ? 'outline: 1px solid var(--md-tertiary);' : ''}">
                  <div class="min-w-0">
                    <div class="text-xs font-semibold">${esc(t.label)}</div>
                    <div class="md-body-sm mt-0.5">${esc(t.desc)}</div>
                  </div>
                  <span class="${on ? 'md-badge-tertiary' : 'md-badge-secondary'} px-1.5 py-0.5 mono text-[10px] font-bold shrink-0">${on ? 'ON' : 'OFF'}</span>
                </button>
              `;
            }).join("")}
          </div>
        </div>

        <div class="md-card-inner p-3.5 text-xs space-y-1.5">
          <span class="md-overline block">Session Zero Summary</span>
          <div class="grid grid-cols-2 md:grid-cols-4 gap-2 mono">
            <div><span class="opacity-70 block text-[10px]">CAMPAIGN</span><span class="font-bold">${esc(d.campaignName)}</span></div>
            <div><span class="opacity-70 block text-[10px]">START DATE</span><span class="font-bold">${esc(d.startDate)}</span></div>
            <div><span class="opacity-70 block text-[10px]">BOOKS</span><span class="font-bold">${esc(bookLabel)}</span></div>
            <div><span class="opacity-70 block text-[10px]">LEVEL</span><span class="font-bold">${esc(d.defaultPlayLevel)}</span></div>
          </div>
        </div>

        ${state.applied ? `
          <div class="md-card-high p-4 flex flex-wrap items-center justify-between gap-3" style="outline: 1px solid var(--md-primary);">
            <div class="space-y-0.5">
              <div class="text-sm font-bold" style="color: var(--md-primary);">Campaign Setup Applied</div>
              <div class="md-body-sm">Rules engine rebuilt, calendar set to <span class="mono">${esc(d.startDate)}</span>, and active runner synced.${state.lastExportFilename ? ` Exported <span class="mono">${esc(state.lastExportFilename)}</span>.` : ""}</div>
            </div>
            <button type="button" onclick="SR5SessionZeroWizard.exportAppliedPack()" class="md-btn-filled py-2 px-4 text-xs font-bold">
              Download Campaign Pack (.swn-pack.json)
            </button>
          </div>
        ` : ""}
      </div>
    `;
  }

  function ensureModalDOM() {
    if (typeof document === "undefined" || !document.getElementById) return null;
    let m = document.getElementById(MODAL_ID);
    if (m) return m;
    m = document.createElement("div");
    m.id = MODAL_ID;
    m.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-4";
    m.style.backgroundColor = "rgba(12, 14, 19, 0.86)";
    m.innerHTML = `
      <div class="md-dialog max-w-4xl w-full max-h-[90vh] flex flex-col">
        <div class="px-5 py-3.5 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline block">SIXTH WORLD NEXUS // SESSION ZERO</span>
            <h3 class="md-title">Campaign Setup Wizard</h3>
          </div>
          <button type="button" onclick="SR5SessionZeroWizard.close()" class="md-btn-outlined py-1 px-3 text-xs">Close</button>
        </div>
        <div id="${MODAL_ID}-body" class="p-5 overflow-y-auto space-y-4" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    if (document.body) document.body.appendChild(m);
    return m;
  }

  function renderModalBody() {
    if (typeof document === "undefined" || !document.getElementById) return;
    const body = document.getElementById(`${MODAL_ID}-body`);
    if (!body) return;

    const errBanner = state.errorMessage
      ? `<div class="p-3 text-xs font-semibold" style="background: rgba(255, 84, 73, 0.14); border: 1px solid var(--md-error); color: var(--md-error);">${esc(state.errorMessage)}</div>`
      : "";

    body.innerHTML = `
      ${renderStepIndicator()}
      ${errBanner}
      <div>${renderStepHtml()}</div>
      <div class="pt-3 border-t md-divider flex flex-wrap items-center justify-between gap-2">
        <button type="button" onclick="SR5SessionZeroWizard.prevStep()" class="md-btn-outlined py-1.5 px-4 text-xs" ${state.step <= 1 ? 'disabled style="opacity:0.45;"' : ''}>Back</button>
        <div class="flex flex-wrap items-center gap-2">
          ${state.step < 4
            ? `<button type="button" onclick="SR5SessionZeroWizard.nextStep()" class="md-btn-filled py-1.5 px-5 text-xs font-bold">Next Step</button>`
            : `
              <button type="button" onclick="SR5SessionZeroWizard.applyWizardConfig()" class="md-btn-filled py-1.5 px-5 text-xs font-bold">Apply Campaign Setup</button>
              ${state.applied ? `<button type="button" onclick="SR5SessionZeroWizard.exportAppliedPack()" class="md-btn-tonal py-1.5 px-4 text-xs font-bold">Download Pack (.swn-pack.json)</button>` : ""}
            `}
        </div>
      </div>
    `;
  }

  function open() {
    state = {
      step: 1,
      applied: false,
      lastAppliedAt: "",
      lastExportFilename: "",
      errorMessage: "",
      draft: buildInitialDraft()
    };
    const m = ensureModalDOM();
    if (m) m.classList.remove("hidden");
    renderModalBody();
  }

  function close() {
    if (typeof document === "undefined" || !document.getElementById) return;
    const m = document.getElementById(MODAL_ID);
    if (m) m.classList.add("hidden");
  }

  return {
    open,
    close,
    getState,
    getPresets,
    validateConfig,
    buildRulesPayload,
    applyWizardConfig,
    exportAppliedPack,
    setStep,
    nextStep,
    prevStep,
    updateDraft,
    selectPreset,
    toggleHouseRule,
    renderStepHtml
  };
})();
