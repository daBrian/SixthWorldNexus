/**
 * SIXTH WORLD NEXUS UI - SKIVA 4.6: DETERMINISTIC POST-RUN DEBRIEF ENGINE (SR5 Core p. 372)
 * Räknar ut Karma, Nuyen, Street Cred, Notoriety och Public Awareness deterministiskt från
 * SR5-checklista och postar direkt till Group Fund & Ledger samt Session Journal.
 */
window.SR5PostRunDebrief = (function() {
  const STORAGE_KEY = "swn_debrief_history_v1";

  let history = [];
  let draft = {
    runName: "Operation: Glass Pagoda",
    survived: true,
    objectivesCompleted: true,
    allObjectivesCompleted: false,
    highestOppositionPool: 12,
    cleanRun: true,
    witnessesLeft: false,
    htrLockdown: false,
    contractBreached: false,
    civilianCasualties: false,
    heroicsBonus: 0,
    baseNuyen: 12000,
    bonusNuyen: 0
  };

  function load() {
    try {
      const raw = (window.SR5StorageDB && window.SR5StorageDB.getItem(STORAGE_KEY))
        || (typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) history = parsed;
      }
    } catch (_) {}
  }

  function save() {
    try {
      const json = JSON.stringify(history);
      if (window.SR5StorageDB && typeof window.SR5StorageDB.setItem === "function") {
        window.SR5StorageDB.setItem(STORAGE_KEY, json);
      } else if (typeof localStorage !== "undefined") {
        localStorage.setItem(STORAGE_KEY, json);
      }
    } catch (_) {}
  }

  load();

  function esc(s) {
    return (window.escHtml || ((v) => String(v ?? "")))(s);
  }

  function rerender() {
    save();
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function calculateDebrief(input) {
    const d = { ...draft, ...(input || {}) };
    const survivedKarma = d.survived ? 2 : 0;
    const objKarma = d.allObjectivesCompleted ? 2 : (d.objectivesCompleted ? 1 : 0);
    const oppPool = Math.max(0, Number(d.highestOppositionPool || 0));
    const oppKarma = Math.floor(oppPool / 6);
    const heroics = Math.max(0, Math.min(4, Number(d.heroicsBonus || 0)));
    const karmaAward = survivedKarma + objKarma + oppKarma + heroics;

    const totalNuyen = Math.max(0, Number(d.baseNuyen || 0)) + Math.max(0, Number(d.bonusNuyen || 0));

    let streetCredDelta = 0;
    if (d.allObjectivesCompleted && d.cleanRun) streetCredDelta += 1;
    let notorietyDelta = 0;
    if (d.contractBreached) notorietyDelta += 2;
    if (d.civilianCasualties) notorietyDelta += 1;
    let publicAwarenessDelta = 0;
    if (d.htrLockdown) publicAwarenessDelta += 2;
    if (d.witnessesLeft) publicAwarenessDelta += 1;

    return {
      id: "deb_" + Date.now().toString(36),
      date: window.SR5Calendar ? window.SR5Calendar.getState().shortDisplay : new Date().toISOString().slice(0, 10),
      runName: String(d.runName || "Shadowrun"),
      karmaAward,
      totalNuyen,
      streetCredDelta,
      notorietyDelta,
      publicAwarenessDelta,
      breakdown: { survivedKarma, objKarma, oppKarma, heroics }
    };
  }

  function postDebriefToCampaign(summary) {
    const s = summary || calculateDebrief(draft);
    history.unshift(s);
    save();

    if (window.SR5CampaignLedger) {
      if (typeof window.SR5CampaignLedger.recordDebriefPayout === "function") {
        window.SR5CampaignLedger.recordDebriefPayout(s);
      }
      if (typeof window.SR5CampaignLedger.adjustGroupRep === "function") {
        if (s.streetCredDelta) window.SR5CampaignLedger.adjustGroupRep("streetCred", s.streetCredDelta);
        if (s.notorietyDelta) window.SR5CampaignLedger.adjustGroupRep("notoriety", s.notorietyDelta);
        if (s.publicAwarenessDelta) window.SR5CampaignLedger.adjustGroupRep("publicAwareness", s.publicAwarenessDelta);
      }
    }

    if (window.SR5CampaignJournal && typeof window.SR5CampaignJournal.appendDebriefEntry === "function") {
      window.SR5CampaignJournal.appendDebriefEntry({
        title: `Post-Run Debrief: ${s.runName}`,
        summary: `Karma +${s.karmaAward}, Payout ${s.totalNuyen.toLocaleString()}¥, Cred +${s.streetCredDelta}, Notoriety +${s.notorietyDelta}, PA +${s.publicAwarenessDelta}.`,
        type: "Run Log",
        gmOnly: false
      });
    }

    if (window.SR5Toast) window.SR5Toast.success(`Debrief posted: +${s.karmaAward} Karma, ${s.totalNuyen.toLocaleString()}¥.`);
    rerender();
    return { ok: true, summary: s };
  }

  function getHistory() { return history.slice(); }
  function setDraft(k, v) {
    if (typeof draft[k] === "boolean") draft[k] = Boolean(v);
    else if (typeof draft[k] === "number") draft[k] = Number(v || 0);
    else draft[k] = String(v || "");
    rerender();
  }

  function renderPanel() {
    const s = calculateDebrief(draft);
    return `
      <div class="space-y-4">
        <div class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="md-overline">Post-Run Debrief</span>
              <h2 class="md-headline">Deterministic Post-Run Debrief Engine</h2>
            </div>
            <button type="button" onclick="SR5PostRunDebrief.postDebriefToCampaign()" class="md-btn-filled text-xs">Post to Ledger &amp; Journal</button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div class="md:col-span-2 space-y-2">
              <input type="text" value="${esc(draft.runName)}" onchange="SR5PostRunDebrief.setDraft('runName', this.value)" placeholder="Run Title" class="md-input w-full text-sm font-bold" />
              <div class="grid grid-cols-2 gap-2">
                <label class="flex items-center gap-2"><input type="checkbox" ${draft.survived ? "checked" : ""} onchange="SR5PostRunDebrief.setDraft('survived', this.checked)" /> Survived Run (+2 Karma)</label>
                <label class="flex items-center gap-2"><input type="checkbox" ${draft.objectivesCompleted ? "checked" : ""} onchange="SR5PostRunDebrief.setDraft('objectivesCompleted', this.checked)" /> Primary Objective (+1 K)</label>
                <label class="flex items-center gap-2"><input type="checkbox" ${draft.allObjectivesCompleted ? "checked" : ""} onchange="SR5PostRunDebrief.setDraft('allObjectivesCompleted', this.checked)" /> All Objectives (+2 K)</label>
                <label class="flex items-center gap-2"><input type="checkbox" ${draft.cleanRun ? "checked" : ""} onchange="SR5PostRunDebrief.setDraft('cleanRun', this.checked)" /> Clean Run (+1 Cred w/ All Obj)</label>
                <label class="flex items-center gap-2"><input type="checkbox" ${draft.witnessesLeft ? "checked" : ""} onchange="SR5PostRunDebrief.setDraft('witnessesLeft', this.checked)" /> Witnesses Left (+1 PA)</label>
                <label class="flex items-center gap-2"><input type="checkbox" ${draft.htrLockdown ? "checked" : ""} onchange="SR5PostRunDebrief.setDraft('htrLockdown', this.checked)" /> HTR Lockdown (+2 PA)</label>
                <label class="flex items-center gap-2"><input type="checkbox" ${draft.contractBreached ? "checked" : ""} onchange="SR5PostRunDebrief.setDraft('contractBreached', this.checked)" /> Contract Breached (+2 Not)</label>
                <label class="flex items-center gap-2"><input type="checkbox" ${draft.civilianCasualties ? "checked" : ""} onchange="SR5PostRunDebrief.setDraft('civilianCasualties', this.checked)" /> Civilian Casualties (+1 Not)</label>
              </div>
              <div class="grid grid-cols-2 md:grid-cols-4 gap-2 pt-2">
                <div>
                  <label class="text-[11px] opacity-75 block">Highest Opp Pool</label>
                  <input type="number" min="0" max="40" value="${draft.highestOppositionPool}" onchange="SR5PostRunDebrief.setDraft('highestOppositionPool', this.value)" class="md-input w-full mono text-xs" />
                </div>
                <div>
                  <label class="text-[11px] opacity-75 block">Heroics Bonus K</label>
                  <input type="number" min="0" max="4" value="${draft.heroicsBonus}" onchange="SR5PostRunDebrief.setDraft('heroicsBonus', this.value)" class="md-input w-full mono text-xs" />
                </div>
                <div>
                  <label class="text-[11px] opacity-75 block">Base Payout (&yen;)</label>
                  <input type="number" min="0" step="500" value="${draft.baseNuyen}" onchange="SR5PostRunDebrief.setDraft('baseNuyen', this.value)" class="md-input w-full mono text-xs" />
                </div>
                <div>
                  <label class="text-[11px] opacity-75 block">Bonus (&yen;)</label>
                  <input type="number" min="0" step="500" value="${draft.bonusNuyen}" onchange="SR5PostRunDebrief.setDraft('bonusNuyen', this.value)" class="md-input w-full mono text-xs" />
                </div>
              </div>
            </div>

            <div class="p-3.5 rounded space-y-2" style="background:var(--md-surface-container-low);">
              <div class="text-[11px] font-bold uppercase tracking-wider opacity-75">Computed Awards</div>
              <div class="flex justify-between"><span>Karma / Runner</span><strong class="mono">+${s.karmaAward} K</strong></div>
              <div class="flex justify-between"><span>Total Payout</span><strong class="mono">${s.totalNuyen.toLocaleString()}&yen;</strong></div>
              <div class="flex justify-between"><span>Street Cred</span><strong class="mono">+${s.streetCredDelta}</strong></div>
              <div class="flex justify-between"><span>Notoriety</span><strong class="mono">+${s.notorietyDelta}</strong></div>
              <div class="flex justify-between"><span>Public Awareness</span><strong class="mono">+${s.publicAwarenessDelta}</strong></div>
            </div>
          </div>

          ${history.length ? `
            <div class="pt-3 border-t md-divider space-y-1.5">
              <div class="text-xs font-bold uppercase tracking-wider opacity-75">Logged Debriefs (${history.length})</div>
              ${history.slice(0, 6).map((h) => `
                <div class="text-xs flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded" style="background:var(--md-surface-container-low);">
                  <span><strong>${esc(h.runName)}</strong> <span class="opacity-70 mono">(${esc(h.date)})</span></span>
                  <span class="mono">+${h.karmaAward} K | ${Number(h.totalNuyen || 0).toLocaleString()}&yen; | SC+${h.streetCredDelta} N+${h.notorietyDelta} PA+${h.publicAwarenessDelta}</span>
                </div>
              `).join("")}
            </div>
          ` : ""}
        </div>
      </div>
    `;
  }

  return { calculateDebrief, postDebriefToCampaign, getHistory, setDraft, renderPanel };
})();
