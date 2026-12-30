/**
 * SIXTH WORLD NEXUS UI - FAS 2B (2.5): TOXIN, DRUG & ADDICTION LIFECYCLE ENGINE (SR5 p. 414)
 * - 3-stegs drogmaskin: INACTIVE -> ACTIVE -> CRASHING med effekter & kraschskada
 * - Toxin Speed-nedräkning per stridsrunda (tickas av GM Next Turn)
 * - Kalenderkopplad beroendespårning mot SR5Calendar med (11 - Addiction Rating) rena veckor
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5ChemTracker = (function() {
  let isExpanded = true;
  const DAY_MS = 86400000;
  const WEEK_MS = 7 * DAY_MS;

  function getDrugProfilesMap() {
    const rows = window.SR5Registry?.getCollection?.("reference_tables", "drugProfiles", true) || [];
    const map = {};
    for (const r of rows) {
      map[r.key || String(r.name || "").toLowerCase()] = r;
    }
    return map;
  }

  function getToxinPresets() {
    return window.SR5Registry?.getCollection?.("reference_tables", "toxinPresets", true) || [];
  }

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function getNowMs() {
    if (window.SR5Calendar && typeof window.SR5Calendar.getState === "function") {
      const st = window.SR5Calendar.getState();
      if (st && Number.isFinite(st.ms)) return st.ms;
    }
    return Date.now();
  }

  function getDrugProfile(drug) {
    const nm = String(drug?.name || "").toLowerCase();
    for (const [k, prof] of Object.entries(getDrugProfilesMap())) {
      if (nm.includes(k)) {
        return {
          ...prof,
          addictionRating: Number(drug?.addictionRating ?? prof.addictionRating),
          addictionType: drug?.addictionType || prof.addictionType
        };
      }
    }
    return {
      activeBuff: "Active chemical effect",
      crashNote: "Post-dose crash (4S Stun)",
      crashStun: 4,
      crashPhys: 0,
      addictionRating: Number(drug?.addictionRating ?? 4),
      addictionType: drug?.addictionType || "Both"
    };
  }

  function getDrugPhase(drug) {
    if (!drug) return "INACTIVE";
    if (drug.phase === "ACTIVE" || drug.phase === "CRASHING" || drug.phase === "INACTIVE") return drug.phase;
    return drug.active ? "ACTIVE" : "INACTIVE";
  }

  function togglePanel() {
    isExpanded = !isExpanded;
    window.AppStore?.update(() => {});
  }

  function msToIsoDate(ms) {
    try {
      return new Date(ms).toISOString().slice(0, 10);
    } catch (_) {
      return "";
    }
  }

  function markCalendarEvent(isoDate, title) {
    if (!isoDate || !title || !window.SR5Calendar || typeof window.SR5Calendar.addCustomEvent !== "function") return;
    try {
      const existing = typeof window.SR5Calendar.getCustomEvents === "function"
        ? (window.SR5Calendar.getCustomEvents(isoDate) || [])
        : [];
      if (existing.some(ev => String(ev?.title || "") === title)) return;
      window.SR5Calendar.addCustomEvent(isoDate, title);
    } catch (_) {}
  }

  /**
   * Steg 1 -> 2: Aktiverar dos (INACTIVE -> ACTIVE) och loggar datum + renperiod mot SR5Calendar.
   */
  function activateDose(origIdx) {
    const nowMs = getNowMs();
    let calInfo = null;
    window.AppStore?.update(c => {
      if (!Array.isArray(c.drugs) || !c.drugs[origIdx]) return;
      const d = c.drugs[origIdx];
      d.phase = "ACTIVE";
      d.active = true;
      d.doseDates = Array.isArray(d.doseDates) ? d.doseDates : [];
      d.doseDates.push(nowMs);
      d.lastDoseMs = nowMs;
      const prof = getDrugProfile(d);
      const rating = Math.max(1, Math.min(10, Number(prof.addictionRating || 4)));
      const cleanWeeks = Math.max(1, 11 - rating);
      calInfo = {
        runner: String(c.name || "Runner").trim(),
        drugName: String(d.name || "Chem").trim(),
        cleanWeeks,
        cleanEndIso: msToIsoDate(nowMs + cleanWeeks * WEEK_MS)
      };
    });
    if (calInfo && calInfo.cleanEndIso) {
      markCalendarEvent(calInfo.cleanEndIso, `${calInfo.runner}: ${calInfo.drugName} Clean Window (${calInfo.cleanWeeks}w)`);
    }
  }

  /**
   * Markerar att spelaren rullat sitt Addiction Test för senaste dosen och loggar på SR5Calendar.
   */
  function resolveAddictionTest(origIdx) {
    const nowMs = getNowMs();
    let calInfo = null;
    window.AppStore?.update(c => {
      if (!Array.isArray(c.drugs) || !c.drugs[origIdx]) return;
      const d = c.drugs[origIdx];
      d.lastAddictionTestMs = nowMs;
      calInfo = {
        runner: String(c.name || "Runner").trim(),
        drugName: String(d.name || "Chem").trim(),
        isoDate: msToIsoDate(nowMs)
      };
    });
    if (calInfo && calInfo.isoDate) {
      markCalendarEvent(calInfo.isoDate, `${calInfo.runner}: ${calInfo.drugName} Addiction Test resolved`);
    }
  }

  /**
   * Steg 2 -> 3: Utlöser krasch (ACTIVE -> CRASHING) och applicerar kraschskada på Condition Monitor.
   */
  function triggerCrash(origIdx) {
    window.AppStore?.update(c => {
      if (!Array.isArray(c.drugs) || !c.drugs[origIdx]) return;
      const d = c.drugs[origIdx];
      const prof = getDrugProfile(d);
      d.phase = "CRASHING";
      d.active = false;
      d.addictionLog = (Number(d.addictionLog) || 0) + 1;
      c.damage = c.damage || { physical: 0, stun: 0 };
      if (prof.crashStun > 0) c.damage.stun = Number(c.damage.stun || 0) + prof.crashStun;
      if (prof.crashPhys > 0) c.damage.physical = Number(c.damage.physical || 0) + prof.crashPhys;
    });
  }

  /**
   * Steg 3 -> 1: Rensar kraschstatus efter återhämtning (CRASHING -> INACTIVE).
   */
  function clearCrash(origIdx) {
    window.AppStore?.update(c => {
      if (!Array.isArray(c.drugs) || !c.drugs[origIdx]) return;
      const d = c.drugs[origIdx];
      d.phase = "INACTIVE";
      d.active = false;
    });
  }

  /** Bakåtkompatibel alias för triggerCrash. */
  function logAddiction(origIdx) {
    triggerCrash(origIdx);
  }

  /**
   * Sammanställer aktiva och kraschande droger för live-visning.
   */
  function getActiveDrugModifiers(state) {
    const drugs = Array.isArray(state?.drugs) ? state.drugs : [];
    let activeCount = 0;
    let crashingCount = 0;
    const notes = [];
    drugs.forEach(d => {
      const ph = getDrugPhase(d);
      const prof = getDrugProfile(d);
      if (ph === "ACTIVE") {
        activeCount++;
        notes.push(`${d.name}: ${prof.activeBuff}`);
      } else if (ph === "CRASHING") {
        crashingCount++;
        notes.push(`${d.name} CRASH: ${prof.crashNote}`);
      }
    });
    return { activeCount, crashingCount, notes };
  }

  /**
   * Lägger till en fördröjd toxinexponering med stridsrundenedräkning.
   */
  function addToxinExposure(name, speedTurns, note) {
    const speed = Math.max(1, Math.min(20, parseInt(String(speedTurns || 1), 10) || 1));
    window.AppStore?.update(c => {
      c.activeToxins = Array.isArray(c.activeToxins) ? c.activeToxins : [];
      c.activeToxins.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: String(name || "Unknown Toxin"),
        speedTurns: speed,
        turnsRemaining: speed,
        triggered: false,
        note: String(note || "Roll BOD + WIL vs Toxin Power")
      });
    });
  }

  function removeToxinExposure(idx) {
    window.AppStore?.update(c => {
      if (!Array.isArray(c.activeToxins)) return;
      c.activeToxins.splice(idx, 1);
    });
  }

  /**
   * Tickar ned alla aktiva toxiner på GM Next Turn och returnerar nyligen utlösta toxiner.
   */
  function onCombatTurnAdvance() {
    const newlyTriggered = [];
    window.AppStore?.update(c => {
      if (!Array.isArray(c.activeToxins)) return;
      c.activeToxins.forEach(t => {
        if (t.triggered) return;
        t.turnsRemaining = Math.max(0, Number(t.turnsRemaining || 0) - 1);
        if (t.turnsRemaining === 0) {
          t.triggered = true;
          newlyTriggered.push({ ...t });
        }
      });
    });
    return newlyTriggered;
  }

  /**
   * Beräknar beroendestatus enligt SR5 p. 414: (11 - Addiction Rating) rena veckor.
   */
  function evaluateAddictionStatus(drug, currentMs) {
    const prof = getDrugProfile(drug);
    const rating = Math.max(1, Math.min(10, Number(prof.addictionRating || 4)));
    const cleanWeeksRequired = Math.max(1, 11 - rating);
    const now = Number.isFinite(currentMs) ? currentMs : getNowMs();
    const dates = Array.isArray(drug?.doseDates) ? drug.doseDates : (Number.isFinite(drug?.lastDoseMs) ? [drug.lastDoseMs] : []);
    const lastMs = dates.length ? Math.max(...dates) : null;
    const cleanWeeksElapsed = lastMs === null ? cleanWeeksRequired : Math.max(0, Math.floor((now - lastMs) / WEEK_MS));
    const testedLatest = Number.isFinite(drug?.lastAddictionTestMs) && lastMs !== null && drug.lastAddictionTestMs >= lastMs;
    const testDue = lastMs !== null && cleanWeeksElapsed < cleanWeeksRequired && !testedLatest;

    const aType = String(prof.addictionType || "Both").toLowerCase();
    let testPrompt = "Physical (BOD+WIL) & Psychological (LOG+WIL)";
    if (aType.includes("phys") && !aType.includes("psych") && !aType.includes("both")) {
      testPrompt = "Physical Addiction Test (BOD+WIL)";
    } else if (aType.includes("psych") && !aType.includes("phys") && !aType.includes("both")) {
      testPrompt = "Psychological Addiction Test (LOG+WIL)";
    }

    return {
      addictionRating: rating,
      addictionType: prof.addictionType,
      cleanWeeksRequired,
      cleanWeeksElapsed,
      dosesLogged: dates.length,
      testDue,
      testPrompt
    };
  }

  function renderPanel(state, opts) {
    const o = opts || {};
    const drugs = (state?.drugs || []).map((d, idx) => ({ d, idx })).filter(({ d }) => Boolean(d));
    const toxins = Array.isArray(state?.activeToxins) ? state.activeToxins : [];
    if (!o.alwaysShow && !drugs.length && !toxins.length) return "";
    const nowMs = getNowMs();
    const wrapCls = o.embedded ? "md-card-inner p-3.5 space-y-2.5" : "md-card p-4 space-y-2.5";

    return `
      <section class="${wrapCls}">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onclick="SR5ChemTracker.togglePanel()" class="flex items-center gap-2.5 text-left bg-transparent border-0 cursor-pointer py-0.5 px-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Chem, Toxin &amp; Addiction Lifecycle</span>
              <div class="text-sm font-bold leading-snug">3-State Drugs, Toxin Onset &amp; Calendar Addiction</div>
            </div>
          </button>
          ${toxins.some(t => t.triggered) ? '<span class="md-badge-error px-2 py-0.5 mono text-xs font-bold">TOXIN TRIGGERED</span>' : ""}
        </div>

        ${isExpanded ? `
          <div class="${o.embedded ? 'space-y-2.5 text-xs mono' : 'md-card-inner p-3 space-y-2.5 text-xs mono'}">
            ${drugs.length ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-2">${drugs.map(({ d, idx }) => {
              const phase = getDrugPhase(d);
              const prof = getDrugProfile(d);
              const add = evaluateAddictionStatus(d, nowMs);
              const badgeCls = phase === "ACTIVE" ? "md-badge-primary" : (phase === "CRASHING" ? "md-badge-error" : "md-badge-secondary");
              return `
                <div class="md-card-high p-2.5 rounded-xl space-y-1.5 flex flex-col justify-between">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="font-bold text-sm" style="color: var(--md-primary);">${esc(d.name)}</span>
                      <span class="${badgeCls} px-2 py-0.5 text-[10px] font-bold">${phase}</span>
                      ${add.testDue ? `<span class="md-badge-error px-1.5 py-0.5 text-[10px] font-bold">ADDICTION TEST DUE</span>` : ""}
                    </div>
                    <div class="flex items-center gap-1.5">
                      ${add.testDue ? `<button type="button" onclick="SR5ChemTracker.resolveAddictionTest(${idx})" class="md-btn-outlined py-1 px-2 text-[11px]" title="Mark Addiction Test as rolled for this dose &amp; log on Campaign Calendar">Test Done</button>` : ""}
                      ${phase === "INACTIVE" ? `<button type="button" onclick="SR5ChemTracker.activateDose(${idx})" class="md-btn-tonal py-1 px-2.5 text-xs">Take Dose</button>` : ""}
                      ${phase === "ACTIVE" ? `<button type="button" onclick="SR5ChemTracker.triggerCrash(${idx})" class="md-btn-error py-1 px-2.5 text-xs">Trigger Crash</button>` : ""}
                      ${phase === "CRASHING" ? `<button type="button" onclick="SR5ChemTracker.clearCrash(${idx})" class="md-btn-outlined py-1 px-2.5 text-xs">Clear Crash</button>` : ""}
                    </div>
                  </div>
                  <div class="md-body-sm">${phase === "CRASHING" ? esc(prof.crashNote) : esc(prof.activeBuff)}</div>
                  <div class="md-body-sm">
                    Clean Interval: <b>${add.cleanWeeksElapsed}/${add.cleanWeeksRequired} wks</b> (AR ${add.addictionRating}) | ${esc(add.testPrompt)}
                  </div>
                </div>
              `;
            }).join("")}</div>` : `<div class="md-body-sm">No combat drugs in inventory. Add drugs in Builder &rarr; Gear or synthesize custom compounds in Workshop &rarr; Chem.</div>`}

            <div class="pt-2 border-t md-divider space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="md-overline">Toxin Speed Onset Countdown</span>
                <div class="flex flex-wrap gap-1">
                  ${getToxinPresets().slice(0, 3).map(tp => `
                    <button type="button" onclick="SR5ChemTracker.addToxinExposure('${esc(tp.name)}', ${tp.speedTurns}, '${esc(tp.note)}')" class="md-btn-outlined py-0.5 px-2 text-[11px]">+${esc(tp.name)}</button>
                  `).join("")}
                </div>
              </div>
              ${toxins.length ? toxins.map((t, tIdx) => `
                <div class="md-card-high p-2 rounded-lg flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <b>${esc(t.name)}</b>
                    <span class="${t.triggered ? "md-badge-error" : "md-badge-tertiary"} px-1.5 py-0.5 ml-1.5 text-[10px] font-bold">
                      ${t.triggered ? "ONSET TRIGGERED" : `Onset in ${t.turnsRemaining} Turn(s)`}
                    </span>
                    <div class="md-body-sm mt-0.5">${esc(t.note)}</div>
                  </div>
                  <button aria-label="Remove" type="button" onclick="SR5ChemTracker.removeToxinExposure(${tIdx})" class="md-icon-btn w-6 h-6 text-[11px]">X</button>
                </div>
              `).join("") : '<div class="md-body-sm">No active toxin countdowns.</div>'}
            </div>
          </div>
        ` : ""}
      </section>
    `;
  }

  // Prenumerera på SR5Calendar så aktiva droger automatiskt går från ACTIVE -> CRASHING efter duration
  if (window.SR5Calendar && typeof window.SR5Calendar.subscribe === "function") {
    window.SR5Calendar.subscribe((calState) => {
      const nowMs = calState && Number.isFinite(calState.ms) ? calState.ms : getNowMs();
      const st = window.AppStore?.getState?.() || window.AppStore?.state;
      if (!st || !Array.isArray(st.drugs)) return;
      st.drugs.forEach((d, idx) => {
        if (getDrugPhase(d) !== "ACTIVE") return;
        const prof = getDrugProfile(d);
        const durHours = Number(d.durationHours ?? prof.durationHours ?? 2);
        const startMs = Number(d.lastDoseMs ?? nowMs);
        if ((nowMs - startMs) >= durHours * 3600000) {
          triggerCrash(idx);
        }
      });
    });
  }

  return {
    get DRUG_PROFILES() { return getDrugProfilesMap(); },
    get TOXIN_PRESETS() { return getToxinPresets(); },
    renderPanel,
    togglePanel,
    activateDose,
    takeDose: activateDose,
    triggerCrash,
    clearCrash,
    resolveAddictionTest,
    logAddiction,
    getActiveDrugModifiers,
    addToxinExposure,
    removeToxinExposure,
    onCombatTurnAdvance,
    evaluateAddictionStatus
  };
})();
