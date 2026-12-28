/**
 * SIXTH WORLD NEXUS UI - SKIVA 4.11: ADVANCED LIFESTYLE & SAFEHOUSE MANAGEMENT (Run Faster pp. 216-224)
 * Hanterar Run Faster-poängköp (Comforts, Security, Neighborhood), Special Work Areas,
 * Garage, Grid Subscription, Magical Lodge, delad laghyra i Group Ledger och Heat-risk.
 */
window.SR5LifestyleAdvanced = (function() {
  const STORAGE_KEY = "swn_advanced_safehouses_v1";

  function getTierBaseMap() {
    const rows = window.SR5Registry?.getCollection?.("lifestyles", "lifestyles", true) || [];
    const map = {};
    for (const r of rows) {
      if (!r || !r.name) continue;
      const baseCost = Number(r._cost?.value ?? r.cost ?? 0);
      const secBase = Math.max(1, Number(r.dice ?? 1));
      map[r.name] = { baseCost, secBase };
    }
    return map;
  }

  function getWorkAreaCostsMap() {
    const rows = window.SR5Registry?.getCollection?.("reference_tables", "safehouseWorkAreas", true) || [];
    const map = {};
    for (const r of rows) {
      if (r && r.name) map[r.name] = Number(r.cost ?? 0);
    }
    return map;
  }

  function getGridCostsMap() {
    const rows = window.SR5Registry?.getCollection?.("reference_tables", "gridSubscriptions", true) || [];
    const map = {};
    for (const r of rows) {
      if (r && r.name) map[r.name] = Number(r.cost ?? 0);
    }
    return map;
  }

  let safehouses = [];
  let draft = {
    name: "",
    tier: "Middle",
    comfortsBonus: 0,
    securityRating: 3,
    neighborhoodBonus: 0,
    workAreas: [],
    gridSubscription: "Local",
    lodgeForce: 0,
    partySplitCount: 4,
    partyPublicAwareness: 0
  };

  function load() {
    try {
      const raw = (window.SR5StorageDB && window.SR5StorageDB.getItem(STORAGE_KEY))
        || (typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) safehouses = parsed;
      }
    } catch (_) {}
  }

  function save() {
    try {
      const json = JSON.stringify(safehouses);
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

  function evaluateSafehouse(input) {
    const cfg = { ...draft, ...(input || {}) };
    const tierMap = getTierBaseMap();
    const workAreaMap = getWorkAreaCostsMap();
    const gridMap = getGridCostsMap();
    const tierInfo = tierMap[cfg.tier] || tierMap.Middle || Object.values(tierMap)[0] || { baseCost: 0, secBase: 1 };
    const baseCost = tierInfo.baseCost;
    const extraPts = Math.max(0, Number(cfg.comfortsBonus || 0))
      + Math.max(0, Number(cfg.neighborhoodBonus || 0))
      + Math.max(0, Number(cfg.securityRating || tierInfo.secBase) - tierInfo.secBase);
    const pointSurcharge = Math.round(baseCost * 0.1 * extraPts);
    const workAreaTotal = (Array.isArray(cfg.workAreas) ? cfg.workAreas : [])
      .reduce((acc, w) => acc + Number(workAreaMap[w] ?? 0), 0);
    const gridCost = Number(gridMap[cfg.gridSubscription] ?? 0);
    const lodgeCost = Math.max(0, Number(cfg.lodgeForce || 0)) * 500;

    const monthlyTotal = baseCost + pointSurcharge + workAreaTotal + gridCost + lodgeCost;
    const split = Math.max(1, Number(cfg.partySplitCount || 1));
    const perRunnerShare = Math.ceil(monthlyTotal / split);

    const pa = Math.max(0, Number(cfg.partyPublicAwareness || 0));
    const sec = Math.max(1, Number(cfg.securityRating || tierInfo.secBase));
    const heatDelta = pa - sec;
    let heatLevel = "LOW";
    if (heatDelta >= 4) heatLevel = "CRITICAL";
    else if (heatDelta >= 1) heatLevel = "ELEVATED";

    return {
      name: String(cfg.name || "Safehouse"),
      tier: cfg.tier,
      monthlyTotal,
      perRunnerShare,
      partySplitCount: split,
      heatRisk: { level: heatLevel, delta: heatDelta, pa, securityRating: sec }
    };
  }

  function saveSafehouse(input) {
    const evalRes = evaluateSafehouse(input);
    const entry = {
      id: "sh_" + Date.now().toString(36),
      ...draft,
      ...(input || {}),
      ...evalRes
    };
    safehouses.push(entry);
    rerender();
    return entry;
  }

  function getRosterSafehouses() {
    const out = [];
    const rosterObj = window.AppStore?.roster;
    const runners = rosterObj && typeof rosterObj === "object"
      ? Object.values(rosterObj)
      : (window.AppStore?.state ? [window.AppStore.state] : []);
    for (const r of runners) {
      if (!r || typeof r !== "object") continue;
      const list = Array.isArray(r.lifestyles) ? r.lifestyles : [];
      const metaMap = r.safehouseMeta && typeof r.safehouseMeta === "object" ? r.safehouseMeta : {};
      list.forEach((lf, idx) => {
        if (!lf) return;
        const meta = metaMap[idx] || {};
        const tier = String(lf.name || "Low");
        const alias = String(meta.alias || "").trim();
        const calc = evaluateSafehouse({
          name: alias || `${r.name || "Runner"}'s ${tier} Safehouse`,
          tier,
          securityRating: Number(lf.tiers?.security || 2),
          partySplitCount: Math.max(1, Number(meta.splitCount || 1))
        });
        out.push({
          id: `runner_${r.uid || "active"}_${idx}`,
          source: "runner",
          runnerUid: r.uid || "",
          runnerName: r.name || "Unnamed Runner",
          lifestyleIdx: idx,
          name: alias || `${tier} Safehouse`,
          tier,
          lodgeForce: Number(meta.lodgeForce || 0),
          ...calc
        });
      });
    }
    return out;
  }

  function getSafehouses() {
    return [...safehouses.slice(), ...getRosterSafehouses()];
  }

  function openRunnerSafehouse(runnerUid, lifestyleIdx) {
    if (runnerUid && window.AppStore?.loadFromRoster && window.AppStore?.state?.uid !== runnerUid) {
      window.AppStore.loadFromRoster(runnerUid);
    }
    window.SR5WorkshopView?.openSafehouse?.(lifestyleIdx);
  }

  function removeSafehouse(idx) {
    if (idx >= 0 && idx < safehouses.length) {
      safehouses.splice(idx, 1);
      rerender();
    }
  }

  function setDraft(k, v) {
    if (k === "name" || k === "tier" || k === "gridSubscription") draft[k] = String(v || "");
    else draft[k] = Number(v || 0);
    rerender();
  }

  function toggleWorkArea(area) {
    const set = new Set(draft.workAreas || []);
    if (set.has(area)) set.delete(area);
    else set.add(area);
    draft.workAreas = Array.from(set);
    rerender();
  }

  function renderPanel() {
    const tierMap = getTierBaseMap();
    const workAreaMap = getWorkAreaCostsMap();
    const calc = evaluateSafehouse(draft);
    return `
      <div class="md-card p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="md-overline">Safehouse &amp; Lifestyle Options</span>
            <h3 class="text-sm font-bold">Advanced Lifestyle, Safehouse &amp; Heat Manager</h3>
          </div>
          <div class="flex items-center gap-2 text-xs mono">
            <span>Total: <strong>${calc.monthlyTotal.toLocaleString()}&yen;/mo</strong></span>
            <span>Split (${calc.partySplitCount}): <strong>${calc.perRunnerShare.toLocaleString()}&yen;</strong></span>
            <span class="${calc.heatRisk.level === "LOW" ? "md-badge-secondary" : "md-badge-error"} px-2 py-0.5">HEAT: ${calc.heatRisk.level}</span>
          </div>
        </div>

        <div class="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">
          <div class="col-span-2">
            <label class="text-[11px] opacity-75 block mb-0.5">Safehouse Name</label>
            <input type="text" value="${esc(draft.name)}" onchange="SR5LifestyleAdvanced.setDraft('name', this.value)" placeholder="Safehouse Name" class="md-input w-full text-xs" />
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-0.5">Lifestyle Tier</label>
            <select onchange="SR5LifestyleAdvanced.setDraft('tier', this.value)" class="md-input w-full text-xs">
              ${Object.keys(tierMap).map((t) => `<option value="${esc(t)}" ${draft.tier === t ? "selected" : ""}>${esc(t)} (${tierMap[t].baseCost.toLocaleString()}¥)</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-0.5">Security Rating (1-8)</label>
            <input type="number" min="1" max="8" value="${draft.securityRating}" onchange="SR5LifestyleAdvanced.setDraft('securityRating', this.value)" class="md-input w-full mono text-xs" />
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-0.5">Party Split</label>
            <input type="number" min="1" max="10" value="${draft.partySplitCount}" onchange="SR5LifestyleAdvanced.setDraft('partySplitCount', this.value)" class="md-input w-full mono text-xs" />
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 text-xs">
          ${Object.keys(workAreaMap).map((a) => `
            <button type="button" onclick="SR5LifestyleAdvanced.toggleWorkArea('${esc(a)}')" class="md-chip py-0 px-2 text-[11px] ${(draft.workAreas || []).includes(a) ? "selected" : ""}">
              ${esc(a)} (+${workAreaMap[a]}&yen;)
            </button>
          `).join("")}
          <button type="button" onclick="SR5LifestyleAdvanced.saveSafehouse()" class="md-btn-tonal text-xs ml-auto">+ Save Safehouse</button>
        </div>

        ${safehouses.length ? `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t md-divider">
            ${safehouses.map((s, idx) => `
              <div class="p-2.5 rounded text-xs flex items-start justify-between gap-2" style="background:var(--md-surface-container-low);">
                <div class="min-w-0">
                  <div class="font-bold truncate">${esc(s.name)} <span class="mono opacity-75">(${esc(s.tier)})</span></div>
                  <div class="mono text-[11px] opacity-80">${Number(s.monthlyTotal).toLocaleString()}&yen;/mo | ${Number(s.perRunnerShare).toLocaleString()}&yen;/runner | Heat: ${esc(s.heatRisk?.level || "LOW")}</div>
                </div>
                <button type="button" onclick="SR5LifestyleAdvanced.removeSafehouse(${idx})" class="md-icon-btn w-5 h-5 text-xs shrink-0" title="Remove safehouse">&times;</button>
              </div>
            `).join("")}
          </div>
        ` : ""}
        ${(() => {
          const synced = getRosterSafehouses();
          if (!synced.length) return "";
          return `
            <div class="pt-2 border-t md-divider space-y-2">
              <div class="md-overline text-[10px]">Synced Runner Safehouses (Builder &amp; Workshop &middot; ${synced.length})</div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                ${synced.map((rs) => `
                  <div class="p-2.5 rounded text-xs flex items-start justify-between gap-2" style="background:var(--md-surface-container-low);">
                    <div class="min-w-0">
                      <div class="font-bold truncate">${esc(rs.name)} <span class="mono opacity-75">(${esc(rs.tier)})</span></div>
                      <div class="mono text-[11px] opacity-80">Owner: ${esc(rs.runnerName)} | ${Number(rs.monthlyTotal).toLocaleString()}&yen;/mo${rs.lodgeForce > 0 ? ` | Lodge F${rs.lodgeForce}` : ""}</div>
                    </div>
                    <button type="button" onclick="SR5LifestyleAdvanced.openRunnerSafehouse('${esc(rs.runnerUid)}', ${rs.lifestyleIdx})" class="md-btn-outlined py-0.5 px-2 text-[10px] shrink-0">Workshop &rarr;</button>
                  </div>
                `).join("")}
              </div>
            </div>
          `;
        })()}
      </div>
    `;
  }

  return {
    get TIER_BASE() { return getTierBaseMap(); },
    get WORK_AREA_COSTS() { return getWorkAreaCostsMap(); },
    evaluateSafehouse,
    saveSafehouse,
    removeSafehouse,
    getRosterSafehouses,
    openRunnerSafehouse,
    getSafehouses,
    setDraft,
    toggleWorkArea,
    renderPanel
  };
})();
