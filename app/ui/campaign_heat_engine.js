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

  /** @type {Record<string, string[]>} */
  const CITY_PRESETS = {
    "Seattle Metroplex": DEFAULT_DISTRICTS,
    "Neo-Tokyo": ["Chiyoda", "Shinjuku", "Shibuya", "Minato", "Ginza", "Shinagawa", "Akihabara", "Chiba", "Yokohama"],
    "Berlin (AGS)": ["Mitte", "Kreuzberg", "Charlottenburg", "Neukölln", "Spandau", "Friedrichshain", "Pankow", "Potsdam"],
    "Hong Kong FEZ": ["Central", "Kowloon", "Walled City", "Mong Kok", "Wan Chai", "Aberdeen", "Lantau", "New Territories"],
    "Denver (FRFZ)": ["UCAS Sector", "CAS Sector", "Aztlan Sector", "Pueblo Sector", "Sioux Sector", "Ute Sector", "Aurora", "Boulder"]
  };

  /**
   * @typedef {{
   *   cityName: string,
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
      cityName: "Seattle Metroplex",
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
          const savedDistricts = parsed.districts && typeof parsed.districts === "object" && Object.keys(parsed.districts).length > 0
            ? { ...parsed.districts }
            : { ...base.districts };
          const dKeys = Object.keys(savedDistricts);
          const activeD = parsed.activeDistrict && savedDistricts[parsed.activeDistrict] !== undefined
            ? String(parsed.activeDistrict)
            : (dKeys[0] || "Downtown");
          state = {
            cityName: String(parsed.cityName || base.cityName).trim() || base.cityName,
            districts: savedDistricts,
            factions: { ...(parsed.factions || {}) },
            activeDistrict: activeD,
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

  function getCityName() {
    return state.cityName || "Seattle Metroplex";
  }

  function setCityName(newName) {
    const clean = String(newName || "").trim().slice(0, 48);
    if (!clean) return false;
    state.cityName = clean;
    rerender();
    return true;
  }

  function setCityPreset(presetName) {
    const list = CITY_PRESETS[presetName];
    if (!Array.isArray(list) || !list.length) return false;
    /** @type {Record<string, number>} */
    const nextDistricts = {};
    for (const d of list) nextDistricts[d] = clampHeat(state.districts[d] || 0);
    state.cityName = presetName;
    state.districts = nextDistricts;
    state.activeDistrict = list[0];
    state.log.unshift({
      id: "heat_" + Date.now().toString(36),
      date: getDateStamp(),
      source: "City Switch",
      delta: 0,
      reason: `Switched Campaign Heat city to ${presetName} (${list.length} districts)`
    });
    state.log = state.log.slice(0, 60);
    rerender();
    return true;
  }

  function addDistrict(name, initialHeat) {
    const clean = String(name || "").trim().slice(0, 36);
    if (!clean) return false;
    if (Object.keys(state.districts).some((k) => k.toLowerCase() === clean.toLowerCase())) return false;
    state.districts[clean] = clampHeat(initialHeat || 0);
    if (!state.activeDistrict) state.activeDistrict = clean;
    rerender();
    return true;
  }

  function renameDistrict(oldName, newName) {
    const oldKey = String(oldName || "").trim();
    const clean = String(newName || "").trim().slice(0, 36);
    if (!oldKey || !clean || state.districts[oldKey] === undefined) return false;
    if (oldKey.toLowerCase() !== clean.toLowerCase() && Object.keys(state.districts).some((k) => k.toLowerCase() === clean.toLowerCase())) {
      return false;
    }
    /** @type {Record<string, number>} */
    const rebuilt = {};
    for (const [k, v] of Object.entries(state.districts)) {
      rebuilt[k === oldKey ? clean : k] = v;
    }
    state.districts = rebuilt;
    if (state.activeDistrict === oldKey) state.activeDistrict = clean;
    rerender();
    return true;
  }

  function removeDistrict(name) {
    const key = String(name || "").trim();
    const keys = Object.keys(state.districts);
    if (!key || state.districts[key] === undefined || keys.length <= 1) return false;
    delete state.districts[key];
    if (state.activeDistrict === key) {
      state.activeDistrict = Object.keys(state.districts)[0] || "";
    }
    rerender();
    return true;
  }

  /**
   * Exporterar / importerar stad + distrikt för samspel med externa atlas- eller kampanjpaket.
   */
  function exportCityConfig() {
    return {
      cityName: getCityName(),
      districts: Object.keys(state.districts).map((name) => ({ name, heat: clampHeat(state.districts[name]) }))
    };
  }

  /** @param {{ cityName?: string, districts?: Array<string | { name?: string, heat?: number }> }} cfg */
  function importCityConfig(cfg) {
    if (!cfg || typeof cfg !== "object") return false;
    const rawList = Array.isArray(cfg.districts) ? cfg.districts : [];
    /** @type {Record<string, number>} */
    const next = {};
    for (const entry of rawList) {
      const nm = typeof entry === "string" ? entry.trim() : String(entry?.name || "").trim();
      if (!nm) continue;
      const h = typeof entry === "object" && entry ? clampHeat(entry.heat || 0) : 0;
      next[nm.slice(0, 36)] = h;
    }
    const keys = Object.keys(next);
    if (keys.length === 0) return false;
    state.cityName = String(cfg.cityName || state.cityName || "Custom Sprawl").trim().slice(0, 48) || "Custom Sprawl";
    state.districts = next;
    state.activeDistrict = keys[0];
    rerender();
    return true;
  }

  function addDistrictFromInput(inputId) {
    if (typeof document === "undefined") return false;
    const el = /** @type {HTMLInputElement | null} */ (document.getElementById(inputId));
    if (!el || !el.value.trim()) return false;
    const ok = addDistrict(el.value.trim());
    if (ok) el.value = "";
    return ok;
  }

  function promptRenameCity() {
    if (typeof prompt !== "function") return false;
    const next = prompt("Rename Campaign City / Sprawl:", getCityName());
    return next ? setCityName(next) : false;
  }

  function promptRenameDistrict(oldName) {
    if (typeof prompt !== "function") return false;
    const next = prompt(`Rename district "${oldName}":`, oldName);
    return next ? renameDistrict(oldName, next) : false;
  }

  function getState() {
    return {
      cityName: getCityName(),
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
   * Renderar kompakt Metroplex District Heat-översikt för Faction Dossiers / GM-vyer
   * med stöd för egna städer, förvalda städer & anpassade distrikt.
   */
  function renderDistrictHeatStrip() {
    const enabled = isConsequenceLoopEnabled();
    const list = getDistricts();
    const city = getCityName();
    const presetNames = Object.keys(CITY_PRESETS);
    return `
      <div class="md-card-inner p-3.5 space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="md-overline">${esc(city)} District Heat (0–10)</span>
            <span class="${enabled ? "md-badge-tertiary" : "md-badge-secondary"} px-2 py-0 text-[10px] mono font-bold">${enabled ? "HEAT LOOP ACTIVE" : "HEAT MODS PAUSED"}</span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <select aria-label="City Preset" onchange="if(this.value) SR5CampaignHeat.setCityPreset(this.value)" class="md-select py-0.5 px-2 text-[11px] mono" style="min-height:26px;">
              <option value="">City Preset…</option>
              ${presetNames.map((pn) => `<option value="${esc(pn)}" ${pn === city ? "selected" : ""}>${esc(pn)}</option>`).join("")}
            </select>
            <button type="button" onclick="SR5CampaignHeat.promptRenameCity()" class="md-btn-outlined py-0.5 px-2 text-[11px] mono" title="Rename active city or sprawl">Rename City</button>
            <button type="button" onclick="SR5CampaignHeat.coolDownAll(1)" class="md-btn-outlined py-0.5 px-2.5 text-[11px] mono" title="Cool all active districts & factions by -1 Heat (Downtime week)">Cool Down All (-1)</button>
          </div>
        </div>
        <div class="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-1.5 text-[11px]">
          ${list.map((d) => {
            const h = getDistrictHeat(d);
            const meta = getTierMeta(h);
            const isSel = state.activeDistrict === d;
            const safeD = esc(d).replace(/'/g, "\\'");
            return `
              <div class="p-2 rounded flex flex-col justify-between gap-1" style="background:var(--md-surface-container-low); ${isSel ? "outline:1px solid var(--md-primary);" : ""}">
                <div class="flex items-center justify-between gap-1 min-w-0">
                  <button type="button" onclick="SR5CampaignHeat.setActiveContext('${safeD}')" ondblclick="SR5CampaignHeat.promptRenameDistrict('${safeD}')" class="text-left font-bold truncate border-0 bg-transparent p-0 cursor-pointer flex-1 min-w-0" style="color:var(--md-on-surface);" title="${esc(d)}: ${esc(meta.label)} (${esc(meta.summary)}) — double-click to rename">${esc(d)}</button>
                  ${list.length > 1 ? `<button type="button" aria-label="Remove ${esc(d)}" onclick="SR5CampaignHeat.removeDistrict('${safeD}')" class="border-0 bg-transparent p-0 text-[10px] opacity-45 hover:opacity-100 cursor-pointer shrink-0" style="color:var(--md-on-surface);" title="Remove district">&times;</button>` : ""}
                </div>
                <div class="flex items-center justify-between gap-1">
                  <span class="${meta.badge} px-1.5 py-0 text-[10px] mono font-bold">${h}</span>
                  <div class="flex items-center gap-0.5">
                    <button type="button" aria-label="Decrease ${esc(d)} heat" onclick="SR5CampaignHeat.adjustDistrictHeat('${safeD}', -1)" class="md-btn-outlined px-1 py-0 text-[10px] mono">-</button>
                    <button type="button" aria-label="Increase ${esc(d)} heat" onclick="SR5CampaignHeat.adjustDistrictHeat('${safeD}', 1)" class="md-btn-outlined px-1 py-0 text-[10px] mono">+</button>
                  </div>
                </div>
              </div>
            `;
          }).join("")}
        </div>
        <div class="flex flex-wrap items-center gap-1.5 pt-1">
          <input id="swn-heat-new-district" type="text" maxlength="36" placeholder="Add custom district (e.g. Shinjuku, Kreuzberg)..." class="md-input py-0.5 px-2 text-[11px] mono flex-1 min-w-[180px]" style="min-height:26px;" onkeydown="if(event.key==='Enter'){event.preventDefault();SR5CampaignHeat.addDistrictFromInput('swn-heat-new-district');}" />
          <button type="button" onclick="SR5CampaignHeat.addDistrictFromInput('swn-heat-new-district')" class="md-btn-tonal py-0.5 px-2.5 text-[11px] mono shrink-0">+ Add District</button>
        </div>
      </div>
    `;
  }

  return {
    DEFAULT_DISTRICTS,
    CITY_PRESETS,
    getState,
    getCityName,
    setCityName,
    setCityPreset,
    getDistricts,
    addDistrict,
    addDistrictFromInput,
    renameDistrict,
    removeDistrict,
    promptRenameCity,
    promptRenameDistrict,
    exportCityConfig,
    importCityConfig,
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
