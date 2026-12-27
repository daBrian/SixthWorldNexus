// @ts-check
/**
 * SIXTH WORLD NEXUS UI - UNIFIED SAFEHOUSES, LIFESTYLE & FACILITIES WORKBENCH (SR5 Core & Run Faster pp. 216-226)
 * Taktisk planritnings-SVG + guidad 3-stegs layout (fokus på överblick och användarvänlighet):
 * - Topp: Snabbbyte mellan safehouses via flikar + nyckeltal (Hyra, LP, Zon, Säkerhet, Delad hyra).
 * - Steg 1: Plats, Lifestyle-nivå, Comforts/Neighborhood/Security-reglage & Party Split.
 * - Steg 2: Verkstäder, Magical Lodge (synkad med Enchanting & Ally Binding) och Faciliteter.
 * - Steg 3: Officiella Run Faster Lifestyle Options (101 poster ur lifestyles.json) med kategorifilter.
 * - Botten: Tydlig kostnadsuppdelning, aktiva verkstadsbonusar och "Pay 1 Month".
 * 100% offline (file:///), noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5LifestyleSafehouse = (function() {
  let selectedIdx = 0;
  let optionCategory = "All";
  let lastActionNotice = "";

  /** @param {any} s */
  function esc(s) {
    const fn = /** @type {any} */ (window).escHtml;
    return fn ? fn(s) : String(s ?? "");
  }

  /** @param {any} s */
  function escAttr(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;");
  }

  function getFacilityAddons() {
    const reg = /** @type {any} */ (window).SR5Registry;
    const rows = reg?.getCollection?.("reference_tables", "safehouseFacilities", true) || [];
    return rows.map((/** @type {any} */ r) => ({
      id: String(r.code || r.id || ""),
      label: String(r.label || r.name || ""),
      cost: Number(r.cost ?? 0),
      bonus: String(r.bonus || "")
    })).filter((/** @type {any} */ r) => Boolean(r.id));
  }

  function getZoneByNeigh() {
    const reg = /** @type {any} */ (window).SR5Registry;
    const rows = reg?.getCollection?.("reference_tables", "safehouseZones", true) || [];
    return rows.map((/** @type {any} */ r) => String(r.name || ""));
  }

  function getDbLifestyleQualities() {
    const reg = /** @type {any} */ (window).SR5Registry;
    const all = reg?.getCollection?.("lifestyles", "qualities") || [];
    return all
      .filter((/** @type {any} */ q) => q && q.name)
      .sort((/** @type {any} */ a, /** @type {any} */ b) => String(a.name).localeCompare(String(b.name)));
  }

  /** @param {any} st @param {number} lIdx */
  function ensureSafehouseMeta(st, lIdx) {
    st.safehouseMeta = st.safehouseMeta || {};
    if (!st.safehouseMeta[lIdx]) {
      st.safehouseMeta[lIdx] = { alias: "", district: "Seattle Sprawl", addons: [], lodgeForce: 6, partySplit: 1 };
    }
    if (!Array.isArray(st.safehouseMeta[lIdx].addons)) st.safehouseMeta[lIdx].addons = [];
    if (!Number.isFinite(Number(st.safehouseMeta[lIdx].partySplit)) || Number(st.safehouseMeta[lIdx].partySplit) < 1) {
      st.safehouseMeta[lIdx].partySplit = 1;
    }
    return st.safehouseMeta[lIdx];
  }

  /** @param {any} idx */
  function selectLifestyle(idx) {
    const parsed = parseInt(String(idx), 10);
    selectedIdx = Math.max(0, Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
    lastActionNotice = "";
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /** @param {string} cat */
  function setOptionCategory(cat) {
    optionCategory = String(cat || "All");
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /** @param {string} lfName */
  function addSafehouse(lfName) {
    const chosen = (typeof lfName === "string" && lfName.trim()) ? lfName.trim() : "Low";
    lastActionNotice = `Added new ${chosen} safehouse.`;
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      if (!Array.isArray(st.lifestyles) || st.lifestyles.length === 0) {
        st.lifestyles = st.lifestyle ? [{ ...st.lifestyle }] : [{ name: "Low", months: 1, qualities: [] }];
      }
      st.lifestyles.push({ name: chosen, months: 1, qualities: [] });
      selectedIdx = st.lifestyles.length - 1;
    });
  }

  /**
   * Uppdaterar alias utan full DOM-omrendering vid blur (förhindrar sväljda knappklick).
   * @param {number} lIdx
   * @param {string} val
   */
  function setAliasSilent(lIdx, val) {
    const store = /** @type {any} */ (window).AppStore;
    if (!store || !store.state) return;
    const m = ensureSafehouseMeta(store.state, lIdx);
    m.alias = String(val ?? "");
    const titleEl = document.getElementById("safehouse-svg-title");
    if (titleEl) {
      const lfName = store.state.lifestyles?.[lIdx]?.name || store.state.lifestyle?.name || "Safehouse";
      titleEl.textContent = (m.alias.trim() || `${lfName} Safehouse`).toUpperCase();
    }
  }

  /** @param {number} lIdx @param {string} field @param {any} val */
  function setMetaField(lIdx, field, val) {
    lastActionNotice = "";
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      const m = ensureSafehouseMeta(st, lIdx);
      const parsed = parseInt(String(val), 10);
      if (field === "lodgeForce") m.lodgeForce = Math.max(1, Math.min(12, Number.isFinite(parsed) && parsed > 0 ? parsed : 6));
      else if (field === "partySplit") m.partySplit = Math.max(1, Math.min(8, Number.isFinite(parsed) && parsed > 0 ? parsed : 1));
      else m[field] = String(val ?? "");
    });
  }

  /** @param {number} lIdx @param {string} addonId */
  function toggleAddon(lIdx, addonId) {
    lastActionNotice = "";
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      const m = ensureSafehouseMeta(st, lIdx);
      const pos = m.addons.indexOf(addonId);
      if (pos >= 0) m.addons.splice(pos, 1);
      else m.addons.push(addonId);
    });
  }

  /** @param {number} lIdx @param {string} selectId */
  function addLifestyleOptionFromSelect(lIdx, selectId) {
    const el = /** @type {HTMLSelectElement | null} */ (document.getElementById(selectId));
    if (!el || !el.value) return;
    const allQ = getDbLifestyleQualities();
    const hit = allQ.find((/** @type {any} */ q) => q.id === el.value || q.name === el.value);
    if (!hit) return;
    lastActionNotice = `Added lifestyle option "${hit.name}".`;
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      if (!Array.isArray(st.lifestyles) || st.lifestyles.length === 0) {
        st.lifestyles = st.lifestyle ? [{ ...st.lifestyle }] : [{ name: "Low", months: 1, qualities: [] }];
      }
      const lf = st.lifestyles[lIdx];
      if (!lf) return;
      lf.qualities = Array.isArray(lf.qualities) ? lf.qualities : [];
      if (!lf.qualities.some((/** @type {any} */ q) => (q?.id || q?.name) === (hit.id || hit.name))) {
        lf.qualities.push({ id: hit.id, name: hit.name });
      }
      if (lIdx === 0) st.lifestyle = lf;
    });
  }

  /** @param {number} lIdx @param {number} qIdx */
  function removeLifestyleOption(lIdx, qIdx) {
    lastActionNotice = "";
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      const lf = st.lifestyles?.[lIdx];
      if (lf && Array.isArray(lf.qualities) && qIdx >= 0 && qIdx < lf.qualities.length) {
        lf.qualities.splice(qIdx, 1);
        if (lIdx === 0) st.lifestyle = lf;
      }
    });
  }

  /** @param {number} lIdx */
  function resetSafehouse(lIdx) {
    lastActionNotice = "Safehouse reset to tier defaults.";
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      if (Array.isArray(st.lifestyles) && st.lifestyles[lIdx]) {
        const lf = st.lifestyles[lIdx];
        delete lf.comforts;
        delete lf.neighborhood;
        delete lf.security;
        lf.months = 1;
        lf.qualities = [];
        if (lIdx === 0) st.lifestyle = lf;
      }
      st.safehouseMeta = st.safehouseMeta || {};
      st.safehouseMeta[lIdx] = { alias: "", district: "Seattle Sprawl", addons: [], lodgeForce: 6, partySplit: 1 };
    });
  }

  /** @param {number} lIdx */
  function removeSafehouse(lIdx) {
    lastActionNotice = "";
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      if (!Array.isArray(st.lifestyles) || st.lifestyles.length <= 1) return;
      st.lifestyles.splice(lIdx, 1);
      const oldMeta = st.safehouseMeta || {};
      /** @type {Record<number, any>} */
      const nextMeta = {};
      let nIdx = 0;
      for (let i = 0; i <= st.lifestyles.length; i++) {
        if (i === lIdx) continue;
        if (oldMeta[i]) nextMeta[nIdx] = oldMeta[i];
        nIdx++;
      }
      st.safehouseMeta = nextMeta;
      st.lifestyle = st.lifestyles[0];
      selectedIdx = Math.max(0, Math.min(selectedIdx, st.lifestyles.length - 1));
    });
  }

  /** @param {number} lIdx @param {number} totalCost @param {string} label */
  function payMonthlyUpkeep(lIdx, totalCost, label) {
    const store = /** @type {any} */ (window).AppStore;
    if (!store || totalCost <= 0) return;
    lastActionNotice = `Logged -${Number(totalCost).toLocaleString()}¥ monthly upkeep for "${label}" in Career Ledger.`;
    store.update((/** @type {any} */ c) => {
      c.careerLedger = Array.isArray(c.careerLedger) ? c.careerLedger : [];
      c.careerLedger.unshift({
        date: new Date().toISOString().slice(0, 10),
        note: `Monthly Lifestyle & Safehouse Upkeep (${label})`,
        karma: 0,
        nuyen: -Math.abs(Number(totalCost ?? 0))
      });
    });
  }

  /**
   * @param {string} title
   * @param {string} line1
   * @param {string} line2
   * @param {string} line3
   * @param {string} footerLeft
   * @param {string} footerRight
   */
  function renderSafehouseSchematicSvg(title, line1, line2, line3, footerLeft, footerRight) {
    return `
      <div class="w-full rounded overflow-hidden" style="background: radial-gradient(circle at 50% 45%, rgba(28,34,44,0.96), rgba(13,16,23,0.98)); border: 1px solid var(--md-outline-variant);">
        <svg viewBox="0 0 920 190" class="w-full h-auto block select-none" role="img" aria-label="${escAttr(title)}">
          <defs>
            <pattern id="safe-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(122,212,230,0.06)" stroke-width="1" />
            </pattern>
          </defs>
          <rect width="920" height="190" fill="url(#safe-grid)" />
          <path d="M 12 28 L 12 12 L 28 12 M 892 12 L 908 12 L 908 28 M 12 162 L 12 178 L 28 178 M 892 178 L 908 178 L 908 162" fill="none" stroke="#656d7a" stroke-width="1.5" />
          <!-- Left: Tactical Floorplan Blueprint -->
          <rect x="64" y="48" width="132" height="92" fill="rgba(122,212,230,0.06)" stroke="#7ad4e6" stroke-width="1.6" />
          <line x1="120" y1="48" x2="120" y2="112" stroke="#7ad4e6" stroke-width="1.2" />
          <line x1="64" y1="96" x2="108" y2="96" stroke="#FF9442" stroke-width="1.2" stroke-dasharray="4 3" />
          <rect x="148" y="88" width="38" height="42" fill="rgba(255,148,66,0.12)" stroke="#FF9442" stroke-width="1.3" />
          <!-- Right: Security & Perimeter Shield -->
          <polygon points="790,48 836,68 828,122 790,142 752,122 744,68" fill="rgba(255,148,66,0.07)" stroke="#FF9442" stroke-width="1.6" />
          <circle cx="790" cy="94" r="18" fill="none" stroke="#7ad4e6" stroke-width="1.3" stroke-dasharray="4 3" />
          <line x1="204" y1="94" x2="248" y2="94" stroke="#656d7a" stroke-width="1.2" stroke-dasharray="4 4" />
          <line x1="672" y1="94" x2="736" y2="94" stroke="#656d7a" stroke-width="1.2" stroke-dasharray="4 4" />
          <text x="460" y="38" text-anchor="middle" fill="#7ad4e6" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">SAFEHOUSE // FLOORPLAN &amp; UPKEEP OVERVIEW</text>
          <text id="safehouse-svg-title" x="460" y="68" text-anchor="middle" fill="#e2e8f0" font-family="JetBrains Mono, monospace" font-size="14" font-weight="700">${esc(title)}</text>
          <text x="460" y="96" text-anchor="middle" fill="#7ad4e6" font-family="JetBrains Mono, monospace" font-size="11">${esc(line1)}</text>
          <text x="460" y="120" text-anchor="middle" fill="#FF9442" font-family="JetBrains Mono, monospace" font-size="11">${esc(line2)}</text>
          <text x="460" y="144" text-anchor="middle" fill="#94a3b8" font-family="JetBrains Mono, monospace" font-size="10">${esc(line3)}</text>
          <text x="24" y="172" fill="#8b95a5" font-family="JetBrains Mono, monospace" font-size="10">${esc(footerLeft)}</text>
          <text x="896" y="172" text-anchor="end" fill="#656d7a" font-family="JetBrains Mono, monospace" font-size="10">${esc(footerRight)}</text>
        </svg>
      </div>
    `;
  }

  /**
   * @param {any} state
   * @param {any} sheet
   */
  function renderPanel(state, sheet) {
    const st = state || {};
    const sh = sheet || {};
    const list = (Array.isArray(sh.lifestylesDetails) && sh.lifestylesDetails.length > 0)
      ? sh.lifestylesDetails
      : (sh.lifestyleDetails ? [sh.lifestyleDetails] : []);
    if (!list.length) return `<div class="md-card p-5 md-body-sm">No lifestyle configured on runner yet.</div>`;

    const safeIdx = Math.min(selectedIdx, list.length - 1);
    const lf = list[safeIdx];
    const rawLf = (Array.isArray(st.lifestyles) && st.lifestyles[safeIdx]) ? st.lifestyles[safeIdx] : (st.lifestyle || {});
    const meta = ensureSafehouseMeta(st, safeIdx);
    const facilityAddons = getFacilityAddons();
    const zoneByNeigh = getZoneByNeigh();
    const activeAddons = facilityAddons.filter((/** @type {any} */ a) => meta.addons.includes(a.id));
    const addonMonthly = activeAddons.reduce((/** @type {number} */ s, /** @type {any} */ a) => s + a.cost, 0);
    const baseAndOptsMonthly = Number(lf.monthlyCost ?? 0);
    const totalMonthly = baseAndOptsMonthly + addonMonthly;
    const splitCount = Math.max(1, Number(meta.partySplit ?? 1));
    const perRunner = Math.ceil(totalMonthly / splitCount);

    const comfVal = Number(lf.tiers?.comforts?.val ?? 1);
    const neighVal = Number(lf.tiers?.neighborhood?.val ?? 1);
    const secVal = Number(lf.tiers?.security?.val ?? 1);
    const estZone = zoneByNeigh[Math.max(0, Math.min(zoneByNeigh.length - 1, neighVal))] || "Unknown";

    const reg = /** @type {any} */ (window).SR5Registry;
    const allLifestyles = reg ? reg.getCollection("lifestyles", "lifestyles") : [];
    const allDbQuals = getDbLifestyleQualities();
    const installedQuals = Array.isArray(rawLf.qualities) ? rawLf.qualities : [];
    const installedIds = new Set(installedQuals.map((/** @type {any} */ q) => q?.id || q?.name));
    const filteredQuals = allDbQuals.filter((/** @type {any} */ q) => {
      if (installedIds.has(q.id) || installedIds.has(q.name)) return false;
      if (optionCategory === "All") return true;
      return String(q.category || "") === optionCategory;
    });

    const safeTitle = (meta.alias || "").trim() || `${lf.name} Safehouse`;
    const hasLodge = meta.addons.includes("magic_lodge");
    const lodgeForce = Number(meta.lodgeForce ?? 6);
    const facNames = activeAddons.map((/** @type {any} */ a) => a.id === "magic_lodge" ? `Lodge F${lodgeForce}` : a.label.replace(/\s*\(.*?\)/g, ""));

    const svgLine1 = `TIER: ${String(lf.name || "Low").toUpperCase()} | ZONE: ${estZone.toUpperCase()} | COMF ${comfVal} / NEIGH ${neighVal} / SEC ${secVal} (MAGLOCK R${Math.max(1, secVal)})`;
    const svgLine2 = `UPKEEP: ${totalMonthly.toLocaleString()}¥/MO${splitCount > 1 ? ` (SPLIT ${splitCount}: ${perRunner.toLocaleString()}¥/RUNNER)` : ""} | LP: ${lf.lpRemaining}/${lf.lpAvailable} REMAINING`;
    const svgLine3 = facNames.length ? `FACILITIES: ${facNames.slice(0, 4).join(" | ")}${facNames.length > 4 ? ` (+${facNames.length - 4})` : ""}` : "NO WORKSHOPS OR SPECIAL FACILITIES INSTALLED YET";

    const catButtons = [
      { id: "All", label: "All" },
      { id: "Positive", label: "Positive" },
      { id: "Negative", label: "Negative" },
      { id: "Entertainment - Asset", label: "Assets" },
      { id: "Entertainment - Service", label: "Services" },
      { id: "Contracts", label: "Contracts" }
    ];

    return `
      <div class="space-y-4 text-xs mono">
        <div class="md-card p-5 space-y-4">
          <!-- TOP SAFEHOUSE SWITCHER & QUICK ACTIONS -->
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5">
              ${list.map((/** @type {any} */ item, /** @type {number} */ i) => {
                const alias = (st.safehouseMeta?.[i]?.alias || "").trim();
                const chipLabel = alias ? `#${i + 1} ${alias}` : `#${i + 1} ${item.name}`;
                return `
                  <button type="button" onclick="SR5LifestyleSafehouse.selectLifestyle(${i})" class="md-chip py-1 px-3 text-xs ${i === safeIdx ? "selected" : ""}">
                    ${esc(chipLabel)}
                  </button>
                `;
              }).join("")}
              <button type="button" onclick="SR5LifestyleSafehouse.addSafehouse('${escAttr(lf.name)}')" class="md-btn-tonal py-1 px-2.5 text-xs">+ New Safehouse</button>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="${lf.lpRemaining < 0 ? "md-badge-error" : "md-badge-primary"} px-2.5 py-0.5 font-bold">${lf.lpRemaining}/${lf.lpAvailable} LP</span>
              <span class="md-badge-tertiary px-2.5 py-0.5 font-bold">${totalMonthly.toLocaleString()}&yen;/mo</span>
              ${splitCount > 1 ? `<span class="md-badge-secondary px-2 py-0.5 font-bold">${perRunner.toLocaleString()}&yen;/ea</span>` : ""}
            </div>
          </div>

          ${renderSafehouseSchematicSvg(
            safeTitle.toUpperCase(),
            svgLine1,
            svgLine2,
            svgLine3,
            `MONTHS PAID: ${lf.months} | OPTIONS: ${installedQuals.length}`,
            `FACILITIES: ${activeAddons.length}`
          )}

          <!-- GUIDED 3-STEP CONFIGURATION GRID -->
          <div class="grid grid-cols-1 lg:grid-cols-3 gap-3">
            <!-- STEP 1: LOCATION, TIER & PILLARS -->
            <div class="md-card-inner p-3.5 space-y-2.5">
              <div class="flex items-center justify-between border-b md-divider pb-1.5">
                <span class="md-overline">1. Location, Tier &amp; Pillars</span>
                <span class="md-badge-secondary px-1.5 py-0.5 text-[10px]">${esc(estZone)}</span>
              </div>
              <input type="text" value="${esc(meta.alias || "")}" oninput="SR5LifestyleSafehouse.setAliasSilent(${safeIdx}, this.value)"
                placeholder="Safehouse alias (e.g. Tacoma Loft)..." class="md-input w-full py-1 text-xs" />
              <select onchange="SR5OmniBuilder.setLifestyleAt(${safeIdx}, this.value)" class="md-select w-full text-xs">
                ${allLifestyles.map((/** @type {any} */ al) => `<option value="${escAttr(al.name)}" ${lf.name === al.name ? "selected" : ""}>${esc(al.name)} (${Number(al.cost ?? 0).toLocaleString()}&yen; | ${al.lp} LP)</option>`).join("")}
              </select>
              ${lf.tiers ? `
                <div class="space-y-1.5 pt-1">
                  ${[
                    { k: "comforts",     lbl: "Comforts" },
                    { k: "neighborhood", lbl: "Neighborhood" },
                    { k: "security",     lbl: "Security" }
                  ].map(row => {
                    const t = lf.tiers[row.k];
                    return `
                      <div class="flex items-center justify-between gap-2 px-2 py-1 rounded" style="background: var(--md-surface-container-low);">
                        <span>${row.lbl}</span>
                        <div class="inline-flex items-center gap-1">
                          <button aria-label="Decrease" type="button" onclick="SR5OmniBuilder.modLifestyleTier(${safeIdx}, '${row.k}', -1)" ${t.val <= t.min ? "disabled" : ""} class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-30">-</button>
                          <span class="w-9 text-center font-bold">${t.val}/${t.max}</span>
                          <button type="button" onclick="SR5OmniBuilder.modLifestyleTier(${safeIdx}, '${row.k}', 1)" ${t.val >= t.max ? "disabled" : ""} class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-30">+</button>
                        </div>
                      </div>
                    `;
                  }).join("")}
                </div>
              ` : ""}
              <div class="flex items-center justify-between gap-2 pt-1 border-t md-divider">
                <span>Party Rent Split:</span>
                <div class="inline-flex items-center gap-1">
                  <button aria-label="Decrease" type="button" ${splitCount <= 1 ? "disabled" : ""} onclick="SR5LifestyleSafehouse.setMetaField(${safeIdx}, 'partySplit', ${splitCount - 1})" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-30">-</button>
                  <span class="px-1.5 font-bold">${splitCount === 1 ? "Solo" : `${splitCount} runners`}</span>
                  <button type="button" ${splitCount >= 8 ? "disabled" : ""} onclick="SR5LifestyleSafehouse.setMetaField(${safeIdx}, 'partySplit', ${splitCount + 1})" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-30">+</button>
                </div>
              </div>
            </div>

            <!-- STEP 2: WORKSHOPS, LODGE & FACILITIES -->
            <div class="md-card-inner p-3.5 space-y-2.5">
              <div class="flex items-center justify-between border-b md-divider pb-1.5">
                <span class="md-overline">2. Workshops &amp; Facilities</span>
                <span class="md-badge-tertiary px-1.5 py-0.5 text-[10px]">+${addonMonthly.toLocaleString()}&yen;/mo</span>
              </div>
              <div class="flex flex-wrap gap-1.5">
                ${facilityAddons.map((/** @type {any} */ ad) => {
                  const on = meta.addons.includes(ad.id);
                  return `
                    <button type="button" onclick="SR5LifestyleSafehouse.toggleAddon(${safeIdx}, '${escAttr(ad.id)}')" title="${escAttr(ad.bonus)}"
                      class="md-chip py-1 px-2 text-[11px] ${on ? "selected" : ""}">
                      ${on ? "&#10003; " : ""}${esc(ad.label.replace(/\s*\(.*?\)/g, ""))} (+${ad.cost}&yen;)
                    </button>
                  `;
                }).join("")}
              </div>
              ${hasLodge ? `
                <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded" style="background: rgba(122,212,230,0.1); border-left: 2px solid var(--md-primary);">
                  <span class="font-semibold">Magical Lodge Force:</span>
                  <div class="inline-flex items-center gap-1">
                    <button aria-label="Decrease" type="button" ${lodgeForce <= 1 ? "disabled" : ""} onclick="SR5LifestyleSafehouse.setMetaField(${safeIdx}, 'lodgeForce', ${lodgeForce - 1})" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-30">-</button>
                    <span class="px-1.5 font-bold">F${lodgeForce}</span>
                    <button type="button" ${lodgeForce >= 12 ? "disabled" : ""} onclick="SR5LifestyleSafehouse.setMetaField(${safeIdx}, 'lodgeForce', ${lodgeForce + 1})" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-30">+</button>
                  </div>
                </div>
              ` : ""}
              ${activeAddons.length ? `
                <div class="space-y-1 pt-1 border-t md-divider">
                  ${activeAddons.map((/** @type {any} */ a) => `<div class="md-body-sm text-[10px]">&bull; <b>${esc(a.label)}${a.id === "magic_lodge" ? ` (F${lodgeForce})` : ""}:</b> ${esc(a.bonus)}</div>`).join("")}
                </div>
              ` : `<div class="md-body-sm text-[11px]">Click any facility chip above to install workshops, a Magical Lodge, or grid access.</div>`}
            </div>

            <!-- STEP 3: RUN FASTER LIFESTYLE OPTIONS (101 DB) -->
            <div class="md-card-inner p-3.5 space-y-2.5 flex flex-col justify-between">
              <div class="space-y-2">
                <div class="flex items-center justify-between border-b md-divider pb-1.5">
                  <span class="md-overline">3. Lifestyle Options</span>
                  <span class="md-badge-primary px-1.5 py-0.5 text-[10px]">${installedQuals.length} Active</span>
                </div>
                <div class="flex flex-wrap gap-1">
                  ${catButtons.map(c => `
                    <button type="button" onclick="SR5LifestyleSafehouse.setOptionCategory('${escAttr(c.id)}')" class="md-chip py-0.5 px-2 text-[10px] ${optionCategory === c.id ? "selected" : ""}">
                      ${esc(c.label)}
                    </button>
                  `).join("")}
                </div>
                <div class="flex items-center gap-1.5">
                  <select id="safehouse-opt-sel" class="md-select text-xs flex-1 min-w-0" ${filteredQuals.length === 0 ? "disabled" : ""}>
                    ${filteredQuals.length ? filteredQuals.map((/** @type {any} */ q) => {
                      const lp = Number(q.lp ?? 0);
                      const cost = Number(q.cost ?? 0);
                      const tag = [lp !== 0 ? `${lp > 0 ? `+${lp}` : lp} LP` : "", cost !== 0 ? `${cost > 0 ? `+${cost}` : cost}¥` : ""].filter(Boolean).join(" | ");
                      return `<option value="${escAttr(q.id || q.name)}">${esc(q.name)}${tag ? ` (${tag})` : ""}</option>`;
                    }).join("") : `<option value="">-- No options in category --</option>`}
                  </select>
                  <button type="button" onclick="SR5LifestyleSafehouse.addLifestyleOptionFromSelect(${safeIdx}, 'safehouse-opt-sel')" ${filteredQuals.length === 0 ? "disabled" : ""} class="md-btn-tonal py-1 px-2.5 text-xs shrink-0 disabled:opacity-35">+ Add</button>
                </div>
                ${installedQuals.length ? `
                  <div class="flex flex-wrap gap-1">
                    ${installedQuals.map((/** @type {any} */ iq, /** @type {number} */ qIdx) => {
                      const qDef = allDbQuals.find((/** @type {any} */ d) => d.id === iq.id || d.name === iq.name);
                      const lp = Number(qDef?.lp ?? 0);
                      const cost = Number(qDef?.cost ?? 0);
                      const badgeCls = lp < 0 ? "md-badge-error" : "md-badge-secondary";
                      const metaTxt = [lp !== 0 ? `${lp > 0 ? `+${lp}` : lp}LP` : "", cost !== 0 ? `${cost}¥` : ""].filter(Boolean).join(" ");
                      return `
                        <span class="${badgeCls} px-1.5 py-0.5 text-[10px] inline-flex items-center gap-1">
                          ${esc(iq.name || qDef?.name || "Option")}${metaTxt ? ` (${metaTxt})` : ""}
                          <button aria-label="Remove" type="button" onclick="SR5LifestyleSafehouse.removeLifestyleOption(${safeIdx}, ${qIdx})" class="bg-transparent border-0 text-inherit cursor-pointer p-0 font-bold">&times;</button>
                        </span>
                      `;
                    }).join("")}
                  </div>
                ` : `<div class="md-body-sm text-[10px]">Optional: add Positive/Negative options, Assets, Services, or Contracts.</div>`}
              </div>

              <div class="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t md-divider">
                <button type="button" onclick="SR5LifestyleSafehouse.resetSafehouse(${safeIdx})" class="md-btn-outlined py-1 px-2 text-xs">Reset</button>
                ${list.length > 1 ? `<button type="button" onclick="SR5LifestyleSafehouse.removeSafehouse(${safeIdx})" class="md-btn-error py-1 px-2 text-xs">Delete</button>` : ""}
                <button type="button" onclick="SR5LifestyleSafehouse.payMonthlyUpkeep(${safeIdx}, ${totalMonthly}, '${escAttr(safeTitle)}')" class="md-btn-filled py-1 px-3 text-xs flex-1">
                  Pay 1 Month (-${totalMonthly.toLocaleString()}&yen;)
                </button>
              </div>
            </div>
          </div>

          ${lastActionNotice ? `<div class="md-badge-primary px-3 py-1.5 rounded text-xs font-semibold">${esc(lastActionNotice)}</div>` : ""}
        </div>
      </div>
    `;
  }

  return {
    selectLifestyle,
    setOptionCategory,
    addSafehouse,
    setAliasSilent,
    setMetaField,
    toggleAddon,
    addLifestyleOptionFromSelect,
    removeLifestyleOption,
    resetSafehouse,
    removeSafehouse,
    payMonthlyUpkeep,
    renderPanel
  };
})();
