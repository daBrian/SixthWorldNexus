/**
 * SIXTH WORLD NEXUS UI - SKIVA 4.10: FIXER PROCUREMENT & BLACK MARKET LOGISTICS (SR5 p. 418)
 * Kopplar utrustningsinköp i Career Mode till Fixer-kontakter, Negotiation-pöl,
 * Availability-motstånd, leveranstider och automatiska Downtime Calendar-poster.
 */
window.SR5FixerProcurement = (function() {
  const STORAGE_KEY = "swn_fixer_orders_v1";

  let orders = {}; // uid -> Array<Order>
  let draft = {
    itemName: "",
    cost: 2500,
    availability: "10R",
    fixerName: "Fixer",
    fixerConnection: 4,
    fixerLoyalty: 3,
    negotiationPool: 10,
    netHits: 1,
    district: "",
    factionId: "",
    applyHeat: true
  };

  function load() {
    try {
      const raw = (window.SR5StorageDB && window.SR5StorageDB.getItem(STORAGE_KEY))
        || (typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object") orders = p;
      }
    } catch (_) {}
  }

  function save() {
    try {
      const json = JSON.stringify(orders);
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

  function baseDeliveryHours(cost) {
    const c = Math.max(0, Number(cost || 0));
    if (c <= 100) return 6;
    if (c <= 1000) return 24;
    if (c <= 10000) return 48;
    if (c <= 100000) return 168;
    return 720;
  }

  function parseAvailability(avail) {
    const m = String(avail || "0").match(/\d+/);
    return m ? Math.max(0, parseInt(m[0], 10)) : 0;
  }

  function estimateOrder(input) {
    const d = { ...draft, ...(input || {}) };
    const baseCost = Math.max(0, Number(d.cost || 0));
    const baseOpp = parseAvailability(d.availability);
    const heatCtx = (d.applyHeat !== false && window.SR5CampaignHeat?.getEffectiveConsequences)
      ? window.SR5CampaignHeat.getEffectiveConsequences(d.district || undefined, d.factionId || undefined)
      : { heat: 0, tier: "COLD", availMod: 0, priceMarkupPct: 0, district: "", summary: "" };
    const cost = Math.round(baseCost * (1 + (heatCtx.priceMarkupPct || 0) / 100));
    const opp = baseOpp + (heatCtx.availMod || 0);
    const baseHours = baseDeliveryHours(cost);
    const hits = Math.max(1, Number(d.netHits || 1));
    const finalHours = Math.max(1, Math.ceil(baseHours / hits));
    const fixerPool = Math.max(Number(d.negotiationPool || 0), Number(d.fixerConnection || 1) * 2 + Number(d.fixerLoyalty || 1));
    return {
      itemName: String(d.itemName || "Black Market Item").trim() || "Black Market Item",
      baseCost,
      cost,
      availability: String(d.availability || "0"),
      baseOppositionPool: baseOpp,
      oppositionPool: opp,
      heatMod: heatCtx,
      fixerName: String(d.fixerName || "Fixer"),
      fixerPool,
      netHits: hits,
      baseHours,
      finalHours
    };
  }

  function placeOrder(uid, estimate) {
    const k = String(uid || window.AppStore?.state?.uid || "default");
    if (!Array.isArray(orders[k])) orders[k] = [];
    const est = estimate || estimateOrder(draft);
    const entry = {
      id: "ord_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5),
      ...est,
      status: "In Transit",
      placedDate: window.SR5Calendar ? window.SR5Calendar.getState().shortDisplay : new Date().toISOString().slice(0, 10)
    };
    orders[k].unshift(entry);
    save();

    if (window.SR5CampaignDowntime && typeof window.SR5CampaignDowntime.addExternalTask === "function") {
      window.SR5CampaignDowntime.addExternalTask({
        type: "avail_wait",
        name: `Fixer Delivery: ${entry.itemName} (via ${entry.fixerName})`,
        totalHours: entry.finalHours,
        notes: `Avail ${entry.availability}, Cost ${entry.cost.toLocaleString()}¥, ${entry.netHits} net hit(s)`
      });
    }
    return entry;
  }

  function markDelivered(uid, id) {
    const k = String(uid || window.AppStore?.state?.uid || "default");
    const hit = (orders[k] || []).find((o) => o.id === id);
    if (hit) hit.status = "Delivered";
    rerender();
  }

  function getOrders(uid) {
    const k = String(uid || window.AppStore?.state?.uid || "default");
    return Array.isArray(orders[k]) ? orders[k].slice() : [];
  }

  function setDraft(k, v) {
    if (k === "itemName" || k === "availability" || k === "fixerName" || k === "district" || k === "factionId") draft[k] = String(v || "");
    else if (k === "applyHeat") draft[k] = Boolean(v);
    else draft[k] = Number(v || 0);
  }

  function submitDraft(uid) {
    if (!String(draft.itemName || "").trim()) return;
    const est = estimateOrder(draft);
    placeOrder(uid, est);
    if (window.SR5Toast) window.SR5Toast.success(`Ordered ${est.itemName} (${est.finalHours}h delivery via ${est.fixerName}).`);
    draft.itemName = "";
    rerender();
  }

  function renderPanel(state) {
    const st = state || window.AppStore?.state || {};
    const uid = st.uid || "default";
    const list = getOrders(uid);
    const est = estimateOrder(draft);

    return `
      <div class="md-card p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="md-overline">Black Market Procurement</span>
            <h3 class="text-sm font-bold">Fixer Procurement &amp; Delivery Queue</h3>
          </div>
          <div class="flex flex-wrap items-center gap-2 mono text-xs">
            ${est.heatMod && (est.heatMod.availMod > 0 || est.heatMod.priceMarkupPct > 0)
              ? `<span class="md-badge-error px-2 py-0.5 text-[10px] font-bold">HEAT ${est.heatMod.heat}/10 (${esc(est.heatMod.district || "Active")}): +${est.heatMod.availMod} Avail | +${est.heatMod.priceMarkupPct}% Price</span>`
              : `<span class="md-badge-secondary px-2 py-0.5 text-[10px]">Heat: Cold (0 Mod)</span>`}
            <span class="opacity-80">Opp: ${est.oppositionPool}d6 | Cost: ${est.cost.toLocaleString()}&yen; | ETA: ${est.finalHours}h</span>
          </div>
        </div>

        <div class="grid grid-cols-2 md:grid-cols-6 gap-2 text-xs items-end">
          <div class="md:col-span-2">
            <label class="text-[11px] opacity-75 block mb-0.5">Item Name</label>
            <input type="text" value="${esc(draft.itemName)}" oninput="SR5FixerProcurement.setDraft('itemName', this.value)" placeholder="Ares Alpha" class="md-input w-full text-xs" />
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-0.5">Cost (&yen;)</label>
            <input type="number" min="0" step="100" value="${draft.cost}" oninput="SR5FixerProcurement.setDraft('cost', this.value)" class="md-input w-full mono text-xs" />
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-0.5">Availability</label>
            <input type="text" value="${esc(draft.availability)}" oninput="SR5FixerProcurement.setDraft('availability', this.value)" class="md-input w-full mono text-xs" />
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-0.5">Net Hits</label>
            <input type="number" min="1" max="10" value="${draft.netHits}" oninput="SR5FixerProcurement.setDraft('netHits', this.value)" class="md-input w-full mono text-xs" />
          </div>
          <button type="button" onclick="SR5FixerProcurement.submitDraft('${esc(uid)}')" class="md-btn-filled text-xs">Procure via Fixer</button>
        </div>

        <div class="space-y-1.5">
          ${list.length ? list.slice(0, 6).map((o) => `
            <div class="p-2.5 rounded flex flex-wrap items-center justify-between gap-2 text-xs" style="background:var(--md-surface-container-low);">
              <div>
                <strong>${esc(o.itemName)}</strong> <span class="mono opacity-75">(${esc(o.availability)} &bull; ${Number(o.cost).toLocaleString()}&yen;)</span>
                <div class="text-[11px] opacity-75">Fixer: ${esc(o.fixerName)} | Delivery: ${o.finalHours}h | ${esc(o.status)}</div>
              </div>
              ${o.status !== "Delivered" ? `<button type="button" onclick="SR5FixerProcurement.markDelivered('${esc(uid)}','${esc(o.id)}')" class="md-btn-tonal py-0.5 px-2 text-[11px]">Mark Delivered</button>` : `<span class="md-badge-secondary px-2 py-0.5 text-[10px]">DELIVERED</span>`}
            </div>
          `).join("") : `<div class="text-xs opacity-70">No active Fixer procurement orders.</div>`}
        </div>
      </div>
    `;
  }

  return {
    baseDeliveryHours,
    estimateOrder,
    placeOrder,
    markDelivered,
    getOrders,
    setDraft,
    submitDraft,
    renderPanel
  };
})();
