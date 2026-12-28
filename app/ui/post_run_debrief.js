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
    bonusNuyen: 0,
    district: "Downtown",
    factionId: ""
  };

  let rewardDraft = {
    baseFeePerRunner: 3000,
    negotiationNetHits: 0,
    highestOppositionPool: 12,
    outnumbered: false,
    outnumbered3to1: false,
    crittersOrSpirits: false,
    highRiskEnv: false,
    speedStealthBonus: false,
    wetworkOrCorpTarget: false
  };

  /**
   * Clean-room Run Reward Calculator (v2.3, SR5 p. 375–376):
   * Base Cash = 3,000 + (100 * Negotiation Net Hits)
   * Total Multiplier = floor(Highest Opp Pool / 4) + ALL additive situational bonuses.
   */
  function calculateRunRewardEstimate(input) {
    const r = { ...rewardDraft, ...(input || {}) };
    const negHits = Math.max(0, Number(r.negotiationNetHits || 0));
    const baseFee = Math.max(500, Number(r.baseFeePerRunner || 3000)) + negHits * 100;
    const oppPool = Math.max(0, Number(r.highestOppositionPool || 0));
    const oppMult = Math.max(1, Math.floor(oppPool / 4));
    let bonusMult = 0;
    if (r.outnumbered3to1) bonusMult += 2;
    else if (r.outnumbered) bonusMult += 1;
    if (r.crittersOrSpirits) bonusMult += 1;
    if (r.highRiskEnv) bonusMult += 1;
    if (r.speedStealthBonus) bonusMult += 1;
    if (r.wetworkOrCorpTarget) bonusMult += 1;
    const totalMultiplier = oppMult + bonusMult;
    const recommendedNuyen = baseFee * totalMultiplier;
    const recommendedKarma = 2 + 1 + Math.floor(oppPool / 6) + (r.highRiskEnv ? 1 : 0);
    return {
      baseFee,
      negHits,
      oppPool,
      oppMult,
      bonusMult,
      totalMultiplier,
      recommendedNuyen,
      recommendedKarma
    };
  }

  function setRewardDraft(k, v) {
    if (typeof rewardDraft[k] === "boolean") rewardDraft[k] = Boolean(v);
    else rewardDraft[k] = Number(v || 0);
    rerender();
  }

  function applyRewardEstimate() {
    const est = calculateRunRewardEstimate(rewardDraft);
    draft.baseNuyen = est.recommendedNuyen;
    draft.highestOppositionPool = est.oppPool;
    if (window.SR5Toast) window.SR5Toast.success(`Applied Run Reward estimate (${est.recommendedNuyen.toLocaleString()}¥, Opp ${est.oppPool}d6).`);
    rerender();
    return est;
  }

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

    const heatDelta = window.SR5CampaignHeat?.computeDebriefHeatDelta
      ? window.SR5CampaignHeat.computeDebriefHeatDelta(d)
      : ((d.htrLockdown ? 3 : 0) + (d.witnessesLeft ? 2 : 0) + (d.civilianCasualties ? 2 : 0) + (d.contractBreached ? 1 : 0));

    return {
      id: "deb_" + Date.now().toString(36),
      date: window.SR5Calendar ? window.SR5Calendar.getState().shortDisplay : new Date().toISOString().slice(0, 10),
      runName: String(d.runName || "Shadowrun"),
      district: String(d.district || "Downtown"),
      factionId: String(d.factionId || ""),
      karmaAward,
      totalNuyen,
      streetCredDelta,
      notorietyDelta,
      publicAwarenessDelta,
      heatDelta,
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

    let heatOutcome = null;
    if (window.SR5CampaignHeat && typeof window.SR5CampaignHeat.applyDebriefOutcome === "function") {
      const dosList = window.SR5GMDossiers?.getDossiers?.() || [];
      const targetF = dosList.find((x) => x.id === s.factionId);
      heatOutcome = window.SR5CampaignHeat.applyDebriefOutcome({
        runName: s.runName,
        district: s.district,
        factionId: s.factionId,
        factionName: targetF?.name || "",
        heatDelta: s.heatDelta
      });
    }

    if (window.SR5CampaignJournal && typeof window.SR5CampaignJournal.appendDebriefEntry === "function") {
      window.SR5CampaignJournal.appendDebriefEntry({
        title: `Post-Run Debrief: ${s.runName}`,
        summary: `Karma +${s.karmaAward}, Payout ${s.totalNuyen.toLocaleString()}¥, Cred +${s.streetCredDelta}, Notoriety +${s.notorietyDelta}, PA +${s.publicAwarenessDelta}, Heat ${s.heatDelta >= 0 ? "+" : ""}${s.heatDelta} (${s.district}).`,
        type: "Run Log",
        gmOnly: false
      });
    }

    if (window.SR5Toast) window.SR5Toast.success(`Debrief posted: +${s.karmaAward} Karma, ${s.totalNuyen.toLocaleString()}¥, Heat ${s.heatDelta >= 0 ? "+" : ""}${s.heatDelta} (${s.district}).`);
    rerender();
    return { ok: true, summary: s, heatOutcome };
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
              <div class="flex justify-between pt-1.5 border-t md-divider"><span>Campaign Heat (${esc(s.district)})</span><strong class="mono" style="color:${s.heatDelta > 0 ? 'var(--md-error)' : 'var(--md-tertiary)'};">${s.heatDelta >= 0 ? '+' : ''}${s.heatDelta}</strong></div>
              ${(() => {
                const districts = window.SR5CampaignHeat?.getDistricts?.() || ["Downtown", "Bellevue", "Tacoma", "Redmond", "Puyallup"];
                const dossiers = window.SR5GMDossiers?.getDossiers?.() || [];
                return `
                  <div class="pt-1.5 space-y-1.5">
                    <div>
                      <label class="text-[10px] opacity-75 block uppercase">Run District (Heat Loop)</label>
                      <select onchange="SR5PostRunDebrief.setDraft('district', this.value)" class="md-select w-full py-1 text-xs">
                        ${districts.map((dist) => `<option value="${esc(dist)}" ${draft.district === dist ? "selected" : ""}>${esc(dist)}</option>`).join("")}
                      </select>
                    </div>
                    <div>
                      <label class="text-[10px] opacity-75 block uppercase">Target Faction (Dossier)</label>
                      <select onchange="SR5PostRunDebrief.setDraft('factionId', this.value)" class="md-select w-full py-1 text-xs">
                        <option value="">None (District Only)</option>
                        ${dossiers.map((f) => `<option value="${esc(f.id)}" ${draft.factionId === f.id ? "selected" : ""}>${esc(f.name)}</option>`).join("")}
                      </select>
                    </div>
                  </div>
                `;
              })()}
            </div>
          </div>

          <div class="pt-3 border-t md-divider space-y-2.5 text-xs" data-swn-reward-calc="true">
            ${(() => {
              const est = calculateRunRewardEstimate(rewardDraft);
              return `
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span class="md-overline">Run Reward Calculator (SR5 p. 375 — Multipliers Stack Additively)</span>
                    <div class="font-bold">Recommended Payout: <span class="mono" style="color:var(--md-tertiary);">${est.recommendedNuyen.toLocaleString()}&yen;/runner</span> &middot; Est. Karma: <span class="mono">+${est.recommendedKarma} K</span> <span class="mono opacity-80">(Base ${est.baseFee.toLocaleString()}&yen; &times; [Opp ${est.oppMult} + Sit +${est.bonusMult} = x${est.totalMultiplier}])</span></div>
                  </div>
                  <button type="button" onclick="SR5PostRunDebrief.applyRewardEstimate()" class="md-btn-tonal py-1 px-2.5 text-xs">Apply to Debrief &uarr;</button>
                </div>
                <div class="grid grid-cols-2 md:grid-cols-3 gap-2 items-end">
                  <div>
                    <label class="text-[11px] opacity-75 block">Base Fee (&yen;)</label>
                    <input type="number" min="500" step="500" value="${rewardDraft.baseFeePerRunner}" onchange="SR5PostRunDebrief.setRewardDraft('baseFeePerRunner', this.value)" class="md-input w-full mono text-xs" />
                  </div>
                  <div>
                    <label class="text-[11px] opacity-75 block">Neg. Net Hits (+100&yen;/hit)</label>
                    <input type="number" min="0" max="20" value="${rewardDraft.negotiationNetHits}" onchange="SR5PostRunDebrief.setRewardDraft('negotiationNetHits', this.value)" class="md-input w-full mono text-xs" />
                  </div>
                  <div>
                    <label class="text-[11px] opacity-75 block">Top Opp Pool (/4 = x${est.oppMult})</label>
                    <input type="number" min="0" max="40" value="${rewardDraft.highestOppositionPool}" onchange="SR5PostRunDebrief.setRewardDraft('highestOppositionPool', this.value)" class="md-input w-full mono text-xs" />
                  </div>
                </div>
                <div class="grid grid-cols-2 md:grid-cols-3 gap-2 pt-1">
                  <label class="flex items-center gap-1.5"><input type="checkbox" ${rewardDraft.outnumbered ? "checked" : ""} onchange="SR5PostRunDebrief.setRewardDraft('outnumbered', this.checked)" /> Outnumbered 2:1 (+1x)</label>
                  <label class="flex items-center gap-1.5"><input type="checkbox" ${rewardDraft.outnumbered3to1 ? "checked" : ""} onchange="SR5PostRunDebrief.setRewardDraft('outnumbered3to1', this.checked)" /> Outnumbered 3:1 (+2x)</label>
                  <label class="flex items-center gap-1.5"><input type="checkbox" ${rewardDraft.crittersOrSpirits ? "checked" : ""} onchange="SR5PostRunDebrief.setRewardDraft('crittersOrSpirits', this.checked)" /> Critters / Spirits (+1x)</label>
                  <label class="flex items-center gap-1.5"><input type="checkbox" ${rewardDraft.highRiskEnv ? "checked" : ""} onchange="SR5PostRunDebrief.setRewardDraft('highRiskEnv', this.checked)" /> High-Risk / Exposure (+1x)</label>
                  <label class="flex items-center gap-1.5"><input type="checkbox" ${rewardDraft.speedStealthBonus ? "checked" : ""} onchange="SR5PostRunDebrief.setRewardDraft('speedStealthBonus', this.checked)" /> Tight Deadline / Speed (+1x)</label>
                  <label class="flex items-center gap-1.5"><input type="checkbox" ${rewardDraft.wetworkOrCorpTarget ? "checked" : ""} onchange="SR5PostRunDebrief.setRewardDraft('wetworkOrCorpTarget', this.checked)" /> Cold-Hearted / High Heat (+1x)</label>
                </div>
              `;
            })()}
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

  return { calculateDebrief, calculateRunRewardEstimate, setRewardDraft, applyRewardEstimate, postDebriefToCampaign, getHistory, setDraft, renderPanel };
})();
