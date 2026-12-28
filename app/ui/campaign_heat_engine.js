// @ts-check
/**
 * SIXTH WORLD NEXUS UI - v3.0 (3.2): CAMPAIGN HEAT & CONSEQUENCE ENGINE (window.SR5CampaignHeat)
 * Kopplar samman Post-Run Debrief, Faction Dossiers, Fixer Procurement och Security Checkpoints
 * i en deterministisk distrikts- och fraktionsbaserad Heat-loop (0–10).
 * 100 % offline (localStorage/SR5StorageDB), noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5CampaignHeat = (function () {
  const STORAGE_KEY = "swn_campaign_heat_v1";

  const DEFAULT_DISTRICTS = [
    "Downtown",
    "Bellevue",
    "Tacoma",
    "Redmond",
    "Puyallup",
    "Snohomish",
    "Auburn",
    "Everett",
    "Council Island"
  ];

  /**
   * @typedef {{
   *   districts: Record<string, number>,
   *   factions: Record<string, number>,
   *   activeDistrict: string,
   *   activeFactionId: string,
   *   log: Array<{ id: string, date: string, source: string, district?: string, factionId?: string, factionName?: string, delta: number, reason: string }>
   * }} HeatState
   */

  /** @returns {HeatState} */
  function emptyState() {
    /** @type {Record<string, number>} */
    const districts = {};
    for (const d of DEFAULT_DISTRICTS) districts[d] = 0;
    return {
      districts,
      factions: {},
      activeDistrict: "Downtown",
      activeFactionId: "",
      log: []
    };
  }

  /** @type {HeatState} */
  let state = emptyState();

  function clampHeat(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(10, Math.round(n)));
  }

  function load() {
    try {
      const db = (/** @type {any} */ (window)).SR5StorageDB;
      const raw = (db && typeof db.getSync === "function" ? db.getSync(STORAGE_KEY) : null)
        || (typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          const base = emptyState();
          state = {
            districts: { ...base.districts, ...(parsed.districts || {}) },
            factions: { ...(parsed.factions || {}) },
            activeDistrict: String(parsed.activeDistrict || "Downtown"),
            activeFactionId: String(parsed.activeFactionId || ""),
            log: Array.isArray(parsed.log) ? parsed.log.slice(0, 60) : []
          };
        }
      }
    } catch (_) {}
  }

  function save() {
    try {
      const json = JSON.stringify(state);
      const db = (/** @type {any} */ (window)).SR5StorageDB;
      if (db && typeof db.setSync === "function") db.setSync(STORAGE_KEY, json);
      else if (typeof localStorage !== "undefined") localStorage.setItem(STORAGE_KEY, json);
    } catch (_) {}
  }

  load();

  function rerender() {
    save();
    const store = (/** @type {any} */ (window)).AppStore;
    if (store && typeof store.update === "function") store.update(() => {});
  }

  function esc(s) {
    return ((/** @type {any} */ (window)).escHtml || ((v) => String(v ?? "")))(s);
  }

  function getDateStamp() {
    const cal = (/** @type {any} */ (window)).SR5Calendar;
    return cal?.getState?.()?.shortDisplay || new Date().toISOString().slice(0, 10);
  }

  /**
   * Deterministisk översättning från Heat (0–10) till konsekvensnivå och exakta modifierare.
   * @param {number} heatVal
   */
  function getTierMeta(heatVal) {
    const h = clampHeat(heatVal);
    if (h >= 9) {
      return {
        heat: h,
        tier: "BURNED",
        label: "Burned / Lockdown",
        badge: "md-badge-error",
        availMod: 4,
        priceMarkupPct: 50,
        scannerMod: 2,
        guardPoolMod: 4,
        summary: "+4 Avail Opp | +50% Markup | +2 Scanner R | +4d6 Guard"
      };
    }
    if (h >= 6) {
      return {
        heat: h,
        tier: "HOT",
        label: "Hot / Crackdown",
        badge: "md-badge-error",
        availMod: 2,
        priceMarkupPct: 25,
        scannerMod: 1,
        guardPoolMod: 2,
        summary: "+2 Avail Opp | +25% Markup | +1 Scanner R | +2d6 Guard"
      };
    }
    if (h >= 3) {
      return {
        heat: h,
        tier: "WARM",
        label: "Warm / Watchlist",
        badge: "md-badge-tertiary",
        availMod: 1,
        priceMarkupPct: 10,
        scannerMod: 0,
        guardPoolMod: 1,
        summary: "+1 Avail Opp | +10% Markup | +1d6 Guard"
      };
    }
    return {
      heat: h,
      tier: "COLD",
      label: "Cold / Quiet",
      badge: "md-badge-secondary",
      availMod: 0,
      priceMarkupPct: 0,
      scannerMod: 0,
      guardPoolMod: 0,
      summary: "No Heat modifiers"
    };
  }

  /**
   * Kontrollerar om kampanjens Heat-konsekvenser är aktiva (kan slås av i House Rules).
   */
  function isConsequenceLoopEnabled() {
    const cr = (/** @type {any} */ (window)).SR5CampaignRules;
    const hr = cr?.getRules?.()?.houseRules;
    if (hr && typeof hr.disableHeatConsequences === "boolean" && hr.disableHeatConsequences) return false;
    return true;
  }

  function getDistricts() {
    return Object.keys(state.districts);
  }

  function getDistrictHeat(district) {
    const d = String(district || state.activeDistrict || "Downtown");
    return clampHeat(state.districts[d] || 0);
  }

  function getFactionHeat(factionId) {
    const f = String(factionId || "");
    if (!f) return 0;
    return clampHeat(state.factions[f] || 0);
  }

  /**
   * Kombinerar distriktets och vald fraktions Heat (högsta värdet gäller) till aktiva konsekvenser.
   * @param {string} [district]
   * @param {string} [factionId]
   */
  function getEffectiveConsequences(district, factionId) {
    const dName = district !== undefined ? String(district || "") : state.activeDistrict;
    const fId = factionId !== undefined ? String(factionId || "") : state.activeFactionId;
    const dHeat = dName ? getDistrictHeat(dName) : 0;
    const fHeat = fId ? getFactionHeat(fId) : 0;
    const effectiveHeat = Math.max(dHeat, fHeat);
    const enabled = isConsequenceLoopEnabled();
    const meta = enabled ? getTierMeta(effectiveHeat) : getTierMeta(0);
    return {
      ...meta,
      enabled,
      rawHeat: effectiveHeat,
      district: dName,
      districtHeat: dHeat,
      factionId: fId,
      factionHeat: fHeat
    };
  }

  function setActiveContext(district, factionId) {
    if (district !== undefined) state.activeDistrict = String(district || "Downtown");
    if (factionId !== undefined) state.activeFactionId = String(factionId || "");
    rerender();
  }

  function adjustDistrictHeat(district, delta, reason, source) {
    const d = String(district || state.activeDistrict || "Downtown").trim() || "Downtown";
    const cur = clampHeat(state.districts[d] || 0);
    const next = clampHeat(cur + Number(delta || 0));
    state.districts[d] = next;
    if (next !== cur || reason) {
      state.log.unshift({
        id: "heat_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5),
        date: getDateStamp(),
        source: String(source || "GM"),
        district: d,
        delta: next - cur,
        reason: String(reason || (delta > 0 ? "Heat increased" : "Heat cooled"))
      });
      state.log = state.log.slice(0, 60);
    }
    rerender();
    return next;
  }

  function adjustFactionHeat(factionId, delta, reason, source, factionName) {
    const f = String(factionId || "").trim();
    if (!f) return 0;
    const cur = clampHeat(state.factions[f] || 0);
    const next = clampHeat(cur + Number(delta || 0));
    state.factions[f] = next;
    if (next !== cur || reason) {
      state.log.unshift({
        id: "heat_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5),
        date: getDateStamp(),
        source: String(source || "GM"),
        factionId: f,
        factionName: String(factionName || f),
        delta: next - cur,
        reason: String(reason || (delta > 0 ? "Faction heat increased" : "Faction heat cooled"))
      });
      state.log = state.log.slice(0, 60);
    }
    rerender();
    return next;
  }

  /**
   * Räknar ut deterministisk Heat-förändring från Post-Run Debrief-parametrar.
   * @param {{ htrLockdown?: boolean, witnessesLeft?: boolean, civilianCasualties?: boolean, contractBreached?: boolean, cleanRun?: boolean }} d
   */
  function computeDebriefHeatDelta(d) {
    const input = d || {};
    let delta = 0;
    if (input.htrLockdown) delta += 3;
    if (input.witnessesLeft) delta += 2;
    if (input.civilianCasualties) delta += 2;
    if (input.contractBreached) delta += 1;
    if (input.cleanRun && delta === 0) delta = -1;
    return delta;
  }

  /**
   * Applicerar Heat-konsekvenser från en avslutad Post-Run Debrief till distrikt + målfraktion.
   * @param {{ runName?: string, district?: string, factionId?: string, factionName?: string, heatDelta?: number, htrLockdown?: boolean, witnessesLeft?: boolean, civilianCasualties?: boolean, contractBreached?: boolean, cleanRun?: boolean }} debrief
   */
  function applyDebriefOutcome(debrief) {
    const d = debrief || {};
    const delta = typeof d.heatDelta === "number" ? d.heatDelta : computeDebriefHeatDelta(d);
    const district = String(d.district || state.activeDistrict || "Downtown");
    const factionId = String(d.factionId || "");
    const reason = `Debrief: ${d.runName || "Shadowrun"} (${delta >= 0 ? "+" : ""}${delta} Heat)`;

    const districtHeat = adjustDistrictHeat(district, delta, reason, "Post-Run Debrief");
    let factionHeat = 0;
    if (factionId) {
      factionHeat = adjustFactionHeat(factionId, delta, reason, "Post-Run Debrief", d.factionName);
      // Hög Heat (+3 eller mer) från ett högljutt uppdrag sänker automatiskt fraktionens rykte med -1
      const dos = (/** @type {any} */ (window)).SR5GMDossiers;
      const repFn = dos && (typeof dos.modReputation === "function" ? dos.modReputation : (typeof dos.adjustRep === "function" ? dos.adjustRep : null));
      if (delta >= 3 && repFn && typeof dos.getDossiers === "function") {
        const idx = dos.getDossiers().findIndex((x) => x && x.id === factionId);
        if (idx >= 0) repFn(idx, -1);
      }
    }
    return { delta, district, districtHeat, factionId, factionHeat };
  }

  /**
   * Kyler ned alla distrikt och fraktioner med -1 Heat (t.ex. efter en lugn vecka i Downtime).
   */
  function coolDownAll(amount) {
    const step = Math.max(1, Math.abs(Number(amount || 1)));
    let changed = 0;
    for (const k of Object.keys(state.districts)) {
      const cur = clampHeat(state.districts[k]);
      if (cur > 0) {
        state.districts[k] = clampHeat(cur - step);
        changed++;
      }
    }
    for (const k of Object.keys(state.factions)) {
      const cur = clampHeat(state.factions[k]);
      if (cur > 0) {
        state.factions[k] = clampHeat(cur - step);
        changed++;
      }
    }
    state.log.unshift({
      id: "heat_" + Date.now().toString(36),
      date: getDateStamp(),
      source: "Downtime Cooldown",
      delta: -step,
      reason: `Metroplex Heat cooled by -${step} across ${changed} active zone(s)`
    });
    state.log = state.log.slice(0, 60);
    const toast = (/** @type {any} */ (window)).SR5Toast;
    if (toast) toast.info(`Campaign Heat cooled by -${step} across ${changed} active district/faction(s).`);
    rerender();
    return changed;
  }

  function getState() {
    return {
      districts: { ...state.districts },
      factions: { ...state.factions },
      activeDistrict: state.activeDistrict,
      activeFactionId: state.activeFactionId,
      log: state.log.slice()
    };
  }

  function resetAll() {
    state = emptyState();
    rerender();
  }

  /**
   * Renderar kompakt Metroplex District Heat-översikt för Faction Dossiers / GM-vyer.
   */
  function renderDistrictHeatStrip() {
    const enabled = isConsequenceLoopEnabled();
    const list = getDistricts();
    return `
      <div class="md-card-inner p-3.5 space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="md-overline">Metroplex District Heat (0–10)</span>
            <span class="${enabled ? "md-badge-tertiary" : "md-badge-secondary"} px-2 py-0 text-[10px] mono font-bold">${enabled ? "HEAT LOOP ACTIVE" : "HEAT MODS PAUSED"}</span>
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="SR5CampaignHeat.coolDownAll(1)" class="md-btn-outlined py-0.5 px-2.5 text-[11px] mono" title="Cool all active districts & factions by -1 Heat (Downtime week)">Cool Down All (-1)</button>
          </div>
        </div>
        <div class="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-1.5 text-[11px]">
          ${list.map((d) => {
            const h = getDistrictHeat(d);
            const meta = getTierMeta(h);
            const isSel = state.activeDistrict === d;
            return `
              <div class="p-2 rounded flex flex-col justify-between gap-1" style="background:var(--md-surface-container-low); ${isSel ? "outline:1px solid var(--md-primary);" : ""}">
                <button type="button" onclick="SR5CampaignHeat.setActiveContext('${esc(d)}')" class="text-left font-bold truncate border-0 bg-transparent p-0 cursor-pointer" style="color:var(--md-on-surface);" title="${esc(d)}: ${esc(meta.label)} (${esc(meta.summary)})">${esc(d)}</button>
                <div class="flex items-center justify-between gap-1">
                  <span class="${meta.badge} px-1.5 py-0 text-[10px] mono font-bold">${h}</span>
                  <div class="flex items-center gap-0.5">
                    <button type="button" aria-label="Decrease ${esc(d)} heat" onclick="SR5CampaignHeat.adjustDistrictHeat('${esc(d)}', -1)" class="md-btn-outlined px-1 py-0 text-[10px] mono">-</button>
                    <button type="button" aria-label="Increase ${esc(d)} heat" onclick="SR5CampaignHeat.adjustDistrictHeat('${esc(d)}', 1)" class="md-btn-outlined px-1 py-0 text-[10px] mono">+</button>
                  </div>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  return {
    DEFAULT_DISTRICTS,
    getState,
    getDistricts,
    getDistrictHeat,
    getFactionHeat,
    getTierMeta,
    isConsequenceLoopEnabled,
    getEffectiveConsequences,
    setActiveContext,
    adjustDistrictHeat,
    adjustFactionHeat,
    computeDebriefHeatDelta,
    applyDebriefOutcome,
    coolDownAll,
    resetAll,
    renderDistrictHeatStrip
  };
})();
