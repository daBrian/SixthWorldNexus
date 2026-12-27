// @ts-check
/**
 * SIXTH WORLD NEXUS UI - HOMEBREW STUDIO & CUSTOM ITEM CREATOR (window.SR5CustomItemBuilder)
 * Inline i Workshop -> Homebrew Studio (samt modal via open() för Ctrl+K / Dashboard).
 * Stöder 7 domäner: Weapon, Armor, Gear, Cyber/Bioware, Spell, Adept Power och Quality
 * med direkt SR5Registry-registrering, "+ Give to Runner" och custom_items.json export/import.
 * 100% offline (file:///), noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5CustomItemBuilder = (function() {
  const STORAGE_KEY = "chummernext_custom_items_v1";

  /** @param {any} s */
  function esc(s) {
    const fn = /** @type {any} */ (window).escHtml;
    return fn ? fn(s) : String(s ?? "");
  }

  /** @param {any} s */
  function escJs(s) {
    const fn = /** @type {any} */ (window).escJs;
    return fn ? fn(s) : String(s ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/"/g, "&quot;");
  }

  /** @param {any} s */
  function escAttr(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;");
  }

  /** @param {string} wType */
  function getWeaponCategories(wType) {
    const reg = /** @type {any} */ (window).SR5Registry;
    const rows = reg?.getCollection?.("weapons", "weapons", true) || [];
    const filtered = rows.filter((/** @type {any} */ w) => {
      if (!w || !w.category) return false;
      const isMelee = String(w.type || "").toLowerCase() === "melee";
      return wType === "Melee" ? isMelee : !isMelee;
    });
    const cats = [...new Set(filtered.map((/** @type {any} */ w) => String(w.category)))].sort((a, b) => a.localeCompare(b));
    return cats.length ? cats : (wType === "Melee" ? ["Blades", "Clubs"] : ["Heavy Pistols"]);
  }

  function getGearCategories() {
    const reg = /** @type {any} */ (window).SR5Registry;
    const rows = reg?.getCollection?.("gear", "gears", true) || [];
    const dbCats = [...new Set(rows.map((/** @type {any} */ g) => g?.category).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b)));
    return ["Custom Gear", "Campaign Reward", ...dbCats.filter(c => c !== "Custom Gear" && c !== "Campaign Reward")];
  }

  /** @param {string} wareType */
  function getWareCategories(wareType) {
    const reg = /** @type {any} */ (window).SR5Registry;
    const col = wareType === "bioware" ? "biowares" : "cyberwares";
    const rows = reg?.getCollection?.(wareType, col, true) || [];
    const cats = [...new Set(rows.map((/** @type {any} */ w) => w?.category).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b)));
    return cats.length ? cats : (wareType === "bioware" ? ["Basic"] : ["Bodyware"]);
  }

  function getSpellCategories() {
    const reg = /** @type {any} */ (window).SR5Registry;
    const rows = reg?.getCollection?.("spells", "spells", true) || [];
    const cats = [...new Set(rows.map((/** @type {any} */ sp) => sp?.category).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b)));
    return cats.length ? cats : ["Combat", "Detection", "Health", "Illusion", "Manipulation"];
  }

  /** @type {any[]} */
  let items = [];
  let activeKind = "weapon"; // weapon | armor | gear | ware | spell | power | quality
  let libraryFilter = "all";
  let librarySearch = "";
  /** @type {string | null} */
  let editingId = null;
  let lastNotice = "";
  let lastNoticeIsError = false;

  /** @type {Record<string, string>} */
  let draft = {
    name: "",
    // Weapon
    wType: "Ranged", wCategory: "Heavy Pistols", damage: "8P", ap: "-1", accuracy: "6", mode: "SA", rc: "1", ammo: "15(c)", reach: "0",
    // Armor
    armorVal: "12", capacity: "8",
    // Gear
    gCategory: "Campaign Reward", rating: "1",
    // Cyber/Bioware
    wareType: "cyberware", wareCategory: "Bodyware", ess: "0.2", wareCapacity: "0", wareRating: "1", wareGrade: "Standard",
    // Spell
    sCategory: "Combat", sType: "P", sRange: "LOS", sDuration: "I", sDv: "F-1", sDamage: "Physical",
    // Adept Power
    pPoints: "0.5", pLevels: "yes", pAction: "Free",
    // Quality
    qCategory: "Positive", karma: "5", qBonusType: "none", qBonusVal: "1", qBonusTarget: "",
    // Common
    avail: "8R", cost: "1000", notes: ""
  };

  function load() {
    try {
      const sdb = /** @type {any} */ (window).SR5StorageDB;
      const raw = (sdb && typeof sdb.getSync === "function")
        ? sdb.getSync(STORAGE_KEY)
        : localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) items = parsed;
      }
    } catch (_) {}
  }

  function save() {
    try {
      const sdb = /** @type {any} */ (window).SR5StorageDB;
      const serialized = JSON.stringify(items);
      if (sdb && typeof sdb.setSync === "function") {
        sdb.setSync(STORAGE_KEY, serialized);
      } else {
        localStorage.setItem(STORAGE_KEY, serialized);
      }
    } catch (_) {}
  }

  function getItems() {
    return items.slice();
  }

  /** @param {string} msg @param {boolean} [isErr] */
  function setNotice(msg, isErr) {
    lastNotice = msg;
    lastNoticeIsError = Boolean(isErr);
  }

  function refreshAllViews() {
    const modal = document.getElementById("sr5-homebrew-modal");
    if (modal && !modal.classList.contains("hidden")) {
      renderModalBody();
    }
    const store = /** @type {any} */ (window).AppStore;
    if (store && typeof store.update === "function") {
      store.update(() => {});
    }
  }

  /**
   * Slår ihop en lista av homebrew-föremål (t.ex. från ett Campaign Pack) och registrerar dem i SR5Registry.
   * @param {any[]} list
   */
  function importItemsArray(list) {
    if (!Array.isArray(list) || !list.length) return 0;
    let added = 0;
    list.forEach(entry => {
      if (!entry || !entry.name) return;
      const clean = { ...entry, id: entry.id || (`hb_${Date.now()}_${Math.floor(Math.random() * 10000)}`), kind: entry.kind || "gear" };
      const exIdx = items.findIndex(x => x.id === clean.id);
      if (exIdx >= 0) {
        items[exIdx] = clean;
      } else {
        items.unshift(clean);
        added++;
      }
    });
    save();
    syncAllToRegistry();
    if (/** @type {any} */ (window).SR5QuickRules?.invalidateIndex) /** @type {any} */ (window).SR5QuickRules.invalidateIndex();
    setNotice(`Imported ${list.length} custom item(s) (${added} new).`);
    refreshAllViews();
    return added;
  }

  load();

  /** @param {any} entry */
  function mapEntryToDb(entry) {
    const kind = entry?.kind || "gear";
    if (kind === "weapon")  return { domain: "weapons",   col: "weapons" };
    if (kind === "armor")   return { domain: "armor",     col: "armors" };
    if (kind === "quality") return { domain: "qualities", col: "qualities" };
    if (kind === "spell")   return { domain: "spells",    col: "spells" };
    if (kind === "power")   return { domain: "powers",    col: "powers" };
    if (kind === "ware") {
      const isBio = entry?.wareType === "bioware";
      return { domain: isBio ? "bioware" : "cyberware", col: isBio ? "biowares" : "cyberwares" };
    }
    return { domain: "gear", col: "gears" };
  }

  /** @param {any} entry */
  function toRegistryRecord(entry) {
    const base = {
      id: entry.id,
      name: entry.name,
      source: "HB",
      page: "Custom",
      _homebrew: true,
      notes: entry.notes || ""
    };
    if (entry.kind === "weapon") {
      return {
        ...base,
        type: entry.wType || "Ranged",
        category: entry.wCategory || "Heavy Pistols",
        damage: entry.damage || "8P",
        ap: String(entry.ap ?? "0"),
        accuracy: String(entry.accuracy ?? "5"),
        mode: entry.wType === "Melee" ? "0" : (entry.mode || "SA"),
        rc: String(entry.rc ?? "0"),
        ammo: entry.wType === "Melee" ? "0" : (entry.ammo || "15(c)"),
        reach: Number(entry.reach ?? 0),
        avail: String(entry.avail || "8R"),
        cost: Number(entry.cost ?? 0)
      };
    }
    if (entry.kind === "armor") {
      return {
        ...base,
        category: "Armor",
        armor: String(entry.armorVal || "12"),
        armorcapacity: String(entry.capacity ?? "8"),
        avail: String(entry.avail || "8"),
        cost: Number(entry.cost ?? 0)
      };
    }
    if (entry.kind === "ware") {
      return {
        ...base,
        category: entry.wareCategory || (entry.wareType === "bioware" ? "Basic" : "Bodyware"),
        ess: String(entry.ess ?? "0.2"),
        capacity: String(entry.wareCapacity ?? "0"),
        rating: Number(entry.wareRating ?? 1),
        avail: String(entry.avail || "8R"),
        cost: Number(entry.cost ?? 0)
      };
    }
    if (entry.kind === "spell") {
      return {
        ...base,
        category: entry.sCategory || "Combat",
        type: entry.sType || "P",
        range: entry.sRange || "LOS",
        duration: entry.sDuration || "I",
        dv: entry.sDv || "F-1",
        damage: entry.sDamage || "Physical",
        descriptor: entry.notes || ""
      };
    }
    if (entry.kind === "power") {
      return {
        ...base,
        points: String(entry.pPoints ?? "0.5"),
        levels: entry.pLevels === "yes" ? "yes" : "no",
        action: entry.pAction || "Free"
      };
    }
    if (entry.kind === "quality") {
      const kAbs = Math.abs(Number(entry.karma ?? 5));
      const kVal = entry.qCategory === "Negative" ? -kAbs : kAbs;
      /** @type {Record<string, any>} */
      const bonus = {};
      const bv = Number(entry.qBonusVal ?? 1);
      if (entry.qBonusType === "armor") bonus.armor = bv;
      else if (entry.qBonusType === "init") bonus.initiative = bv;
      else if (entry.qBonusType === "phys_limit") bonus.physicallimit = bv;
      else if (entry.qBonusType === "ment_limit") bonus.mentallimit = bv;
      else if (entry.qBonusType === "soc_limit") bonus.sociallimit = bv;
      else if (entry.qBonusType === "skill" && entry.qBonusTarget) bonus.specificskill = { name: entry.qBonusTarget, bonus: bv };
      return {
        ...base,
        category: entry.qCategory || "Positive",
        karma: kVal,
        limit: 1,
        bonus
      };
    }
    return {
      ...base,
      category: entry.gCategory || "Custom Gear",
      rating: Number(entry.rating ?? 1),
      avail: String(entry.avail || "4"),
      cost: Number(entry.cost ?? 0)
    };
  }

  function syncAllToRegistry() {
    const reg = /** @type {any} */ (window).SR5Registry;
    if (!reg?.registerCustomItem) return;
    for (const entry of items) {
      const m = mapEntryToDb(entry);
      reg.registerCustomItem(m.domain, m.col, toRegistryRecord(entry));
    }
  }

  if (/** @type {any} */ (window).SR5Registry?.isReady) syncAllToRegistry();

  function ensureModalDOM() {
    if (document.getElementById("sr5-homebrew-modal")) return;
    const m = document.createElement("div");
    m.id = "sr5-homebrew-modal";
    m.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-4";
    m.style.backgroundColor = "rgba(12, 14, 19, 0.84)";
    m.innerHTML = `
      <div class="md-dialog max-w-6xl w-full max-h-[88vh] flex flex-col">
        <div class="px-5 py-3.5 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline">Campaign Catalog Extensions</span>
            <h3 class="md-headline">Homebrew Studio</h3>
          </div>
          <button type="button" onclick="SR5CustomItemBuilder.close()" class="md-btn-outlined py-1 px-3">Close</button>
        </div>
        <div id="sr5-homebrew-body" class="p-5 overflow-y-auto" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(m);
  }

  function open() {
    ensureModalDOM();
    syncAllToRegistry();
    document.getElementById("sr5-homebrew-modal")?.classList.remove("hidden");
    renderModalBody();
  }

  function close() {
    const m = document.getElementById("sr5-homebrew-modal");
    if (m) m.classList.add("hidden");
  }

  /** @param {string} k */
  function setKind(k) {
    activeKind = ["weapon", "armor", "gear", "ware", "spell", "power", "quality"].includes(k) ? k : "weapon";
    editingId = null;
    lastNotice = "";
    refreshAllViews();
  }

  /** @param {string} f */
  function setLibraryFilter(f) {
    libraryFilter = String(f || "all");
    refreshAllViews();
  }

  /** @param {string} q */
  function setLibrarySearch(q) {
    librarySearch = String(q ?? "");
    refreshAllViews();
  }

  /** @param {string} field @param {any} val */
  function setDraft(field, val) {
    draft[field] = String(val ?? "");
    if (field === "wType") {
      const cats = getWeaponCategories(draft.wType);
      if (!cats.includes(draft.wCategory)) draft.wCategory = cats[0];
      refreshAllViews();
    } else if (field === "wareType") {
      const cats = getWareCategories(draft.wareType);
      if (!cats.includes(draft.wareCategory)) draft.wareCategory = cats[0];
      refreshAllViews();
    } else if (field === "qBonusType" || field === "qCategory") {
      refreshAllViews();
    }
  }

  function cancelEdit() {
    editingId = null;
    draft.name = "";
    draft.notes = "";
    lastNotice = "";
    refreshAllViews();
  }

  function saveItem() {
    const nm = (draft.name || "").trim();
    if (!nm) {
      setNotice("Enter an Item Name before creating or saving.", true);
      refreshAllViews();
      return;
    }
    const isEditing = Boolean(editingId);
    const entry = {
      ...draft,
      id: editingId || (`hb_${Date.now()}`),
      kind: activeKind,
      name: nm
    };
    const m = mapEntryToDb(entry);
    if (editingId) {
      const idx = items.findIndex(x => x.id === editingId);
      if (idx >= 0) items[idx] = entry;
      else items.unshift(entry);
      editingId = null;
    } else {
      items.unshift(entry);
    }
    const reg = /** @type {any} */ (window).SR5Registry;
    if (reg?.registerCustomItem) {
      reg.registerCustomItem(m.domain, m.col, toRegistryRecord(entry));
    }
    draft.name = "";
    draft.notes = "";
    save();
    if (/** @type {any} */ (window).SR5QuickRules?.invalidateIndex) /** @type {any} */ (window).SR5QuickRules.invalidateIndex();
    setNotice(isEditing ? `Updated "${nm}" and synced to live SR5 catalog.` : `Created "${nm}" and registered in live SR5 catalog.`);
    refreshAllViews();
  }

  /** @param {number} idx */
  function editItem(idx) {
    const it = items[idx];
    if (!it) return;
    activeKind = it.kind || "gear";
    editingId = it.id;
    draft = { ...draft, ...it };
    lastNotice = "";
    refreshAllViews();
  }

  /** @param {number} idx */
  function deleteItem(idx) {
    const it = items[idx];
    if (!it) return;
    const m = mapEntryToDb(it);
    const reg = /** @type {any} */ (window).SR5Registry;
    if (reg?.removeCustomItem) {
      reg.removeCustomItem(m.domain, m.col, it.id);
    }
    items.splice(idx, 1);
    if (editingId === it.id) editingId = null;
    save();
    if (/** @type {any} */ (window).SR5QuickRules?.invalidateIndex) /** @type {any} */ (window).SR5QuickRules.invalidateIndex();
    setNotice(`Deleted "${it.name}" from Homebrew Library.`);
    refreshAllViews();
  }

  /** @param {number} idx */
  function giveToActiveRunner(idx) {
    const it = items[idx];
    const store = /** @type {any} */ (window).AppStore;
    if (!it || !store) return;
    syncAllToRegistry();
    const runnerName = store.state?.name || store.state?.alias || "Active Runner";
    store.update((/** @type {any} */ c) => {
      if (it.kind === "weapon") {
        (c.weapons = c.weapons || []).push({ id: it.id, name: it.name, ammoType: "Regular Ammo", wireless: true, accessories: [] });
      } else if (it.kind === "armor") {
        (c.armors = c.armors || []).push({ id: it.id, name: it.name, rating: 1, equipped: true, mods: [] });
      } else if (it.kind === "ware") {
        (c.augmentations = c.augmentations || []).push({
          id: it.id,
          name: it.name,
          type: it.wareType === "bioware" ? "bioware" : "cyberware",
          rating: Math.max(1, Number(it.wareRating ?? 1)),
          grade: it.wareGrade || "Standard",
          wireless: true,
          children: []
        });
      } else if (it.kind === "spell") {
        (c.spells = c.spells || []).push({ id: it.id, name: it.name, category: it.sCategory || "Combat" });
      } else if (it.kind === "power") {
        (c.powers = c.powers || []).push({ id: it.id, name: it.name, rating: it.pLevels === "yes" ? 1 : 0 });
      } else if (it.kind === "quality") {
        (c.qualities = c.qualities || []).push({ id: it.id, name: it.name, rating: 1 });
      } else {
        (c.gear = c.gear || []).push({ id: it.id, name: it.name, rating: Math.max(1, Number(it.rating ?? 1)), qty: 1, children: [] });
      }
    });
    setNotice(`Added "${it.name}" to ${runnerName}'s inventory.`);
    refreshAllViews();
  }

  function exportJson() {
    const payload = { format: "SixthWorldNexus.CustomItems.v1", exportedAt: new Date().toISOString(), items };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "custom_items.json";
    a.click();
    URL.revokeObjectURL(a.href);
    setNotice(`Exported ${items.length} homebrew item(s) to custom_items.json.`);
    refreshAllViews();
  }

  /** @param {HTMLInputElement} inputEl */
  function importJson(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(String(ev.target?.result || "{}"));
        const list = Array.isArray(data.items) ? data.items : (Array.isArray(data) ? data : []);
        if (!list.length) throw new Error("No items array found.");
        importItemsArray(list);
      } catch (/** @type {any} */ err) {
        setNotice(`Could not import JSON: ${err?.message || "Invalid format"}`, true);
        refreshAllViews();
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  /** @param {any} it */
  function summarizeItem(it) {
    if (it.kind === "weapon") return `${it.wCategory} | DV ${it.damage} | AP ${it.ap} | Acc ${it.accuracy} | Av ${it.avail} | ${Number(it.cost ?? 0).toLocaleString()}¥`;
    if (it.kind === "armor")  return `Armor ${it.armorVal} | Cap ${it.capacity} | Av ${it.avail} | ${Number(it.cost ?? 0).toLocaleString()}¥`;
    if (it.kind === "ware")   return `${it.wareType === "bioware" ? "Bioware" : "Cyberware"} (${it.wareCategory}) | ESS ${it.ess} | R${it.wareRating} | Av ${it.avail} | ${Number(it.cost ?? 0).toLocaleString()}¥`;
    if (it.kind === "spell")  return `${it.sCategory} | Type ${it.sType} | ${it.sRange} | Dur ${it.sDuration} | DV ${it.sDv}`;
    if (it.kind === "power")  return `Adept Power | ${it.pPoints} PP${it.pLevels === "yes" ? "/lvl" : ""} | ${it.pAction}`;
    if (it.kind === "quality") return `${it.qCategory} | ${it.karma}K${it.qBonusType && it.qBonusType !== "none" ? ` | +${it.qBonusVal} ${it.qBonusType}` : ""}`;
    return `${it.gCategory} | R${it.rating} | Av ${it.avail} | ${Number(it.cost ?? 0).toLocaleString()}¥`;
  }

  function renderPanel() {
    const store = /** @type {any} */ (window).AppStore;
    const activeRunnerName = store?.state?.name || store?.state?.alias || "Active Runner";
    const kindTabs = [
      { id: "weapon",  label: "Weapon" },
      { id: "armor",   label: "Armor" },
      { id: "gear",    label: "Gear" },
      { id: "ware",    label: "Cyber / Bioware" },
      { id: "spell",   label: "Spell" },
      { id: "power",   label: "Adept Power" },
      { id: "quality", label: "Quality" }
    ];

    const qLower = librarySearch.trim().toLowerCase();
    const visibleItems = items
      .map((it, idx) => ({ it, idx }))
      .filter(({ it }) => {
        if (libraryFilter !== "all" && it.kind !== libraryFilter) return false;
        if (qLower && !String(it.name || "").toLowerCase().includes(qLower) && !String(it.notes || "").toLowerCase().includes(qLower)) return false;
        return true;
      });

    const needsCostAvail = activeKind === "weapon" || activeKind === "armor" || activeKind === "gear" || activeKind === "ware";

    return `
      <div class="space-y-4 text-xs">
        ${lastNotice ? `<div class="${lastNoticeIsError ? "md-badge-error" : "md-badge-primary"} px-3 py-1.5 rounded text-xs mono font-semibold">${esc(lastNotice)}</div>` : ""}

        <div class="gm-split-main items-start">
          <!-- LEFT: FORM BUILDER -->
          <section class="min-w-0 md-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b md-divider">
              <div>
                <span class="md-overline">Campaign Catalog Extensions</span>
                <h3 class="md-title">${editingId ? "Edit Homebrew Entry" : "Create Homebrew Entry"}</h3>
              </div>
              <span class="md-badge-secondary px-2 py-0.5 mono text-[10px]">Auto-synced to live SR5 Catalog &amp; .swn-pack</span>
            </div>

            <div class="flex flex-wrap gap-1.5">
              ${kindTabs.map(t => `
                <button type="button" onclick="SR5CustomItemBuilder.setKind('${escJs(t.id)}')" class="md-chip py-1 px-2.5 text-xs ${activeKind === t.id ? "selected" : ""}">
                  ${activeKind === t.id ? "&#10003; " : ""}${esc(t.label)}
                </button>
              `).join("")}
            </div>

            <div class="space-y-3">
              <div>
                <label class="md-overline block mb-1">Item Name</label>
                <input type="text" value="${esc(draft.name)}" oninput="SR5CustomItemBuilder.setDraft('name', this.value)"
                  placeholder="e.g. Custom Smart-Katana, Renraku Prototype Jacket, Mana Lance..." class="md-input w-full py-1.5" />
              </div>

              ${activeKind === "weapon" ? `
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div>
                    <label class="md-overline block mb-1">Type</label>
                    <select onchange="SR5CustomItemBuilder.setDraft('wType', this.value)" class="md-select w-full py-1.5 text-xs">
                      <option value="Ranged" ${draft.wType === "Ranged" ? "selected" : ""}>Ranged</option>
                      <option value="Melee" ${draft.wType === "Melee" ? "selected" : ""}>Melee</option>
                    </select>
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Category</label>
                    <select onchange="SR5CustomItemBuilder.setDraft('wCategory', this.value)" class="md-select w-full py-1.5 text-xs">
                      ${getWeaponCategories(draft.wType).map(c => `<option value="${escAttr(c)}" ${draft.wCategory === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
                    </select>
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Damage (e.g. 9P, 8S)</label>
                    <input type="text" value="${esc(draft.damage)}" oninput="SR5CustomItemBuilder.setDraft('damage', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                  </div>
                  <div>
                    <label class="md-overline block mb-1">AP</label>
                    <input type="text" value="${esc(draft.ap)}" oninput="SR5CustomItemBuilder.setDraft('ap', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Accuracy</label>
                    <input type="number" min="1" max="15" value="${esc(draft.accuracy)}" oninput="SR5CustomItemBuilder.setDraft('accuracy', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                  </div>
                  ${draft.wType === "Melee" ? `
                    <div>
                      <label class="md-overline block mb-1">Reach</label>
                      <input type="number" min="0" max="5" value="${esc(draft.reach)}" oninput="SR5CustomItemBuilder.setDraft('reach', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                    </div>
                  ` : `
                    <div>
                      <label class="md-overline block mb-1">Mode (SA/BF/FA)</label>
                      <input type="text" value="${esc(draft.mode)}" oninput="SR5CustomItemBuilder.setDraft('mode', this.value)" class="md-input w-full py-1.5 mono" />
                    </div>
                    <div>
                      <label class="md-overline block mb-1">RC</label>
                      <input type="number" min="0" max="10" value="${esc(draft.rc)}" oninput="SR5CustomItemBuilder.setDraft('rc', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                    </div>
                    <div>
                      <label class="md-overline block mb-1">Ammo (e.g. 30(c))</label>
                      <input type="text" value="${esc(draft.ammo)}" oninput="SR5CustomItemBuilder.setDraft('ammo', this.value)" class="md-input w-full py-1.5 mono" />
                    </div>
                  `}
                </div>
              ` : ""}

              ${activeKind === "armor" ? `
                <div class="grid grid-cols-2 gap-2">
                  <div>
                    <label class="md-overline block mb-1">Armor (e.g. 14 or +2)</label>
                    <input type="text" value="${esc(draft.armorVal)}" oninput="SR5CustomItemBuilder.setDraft('armorVal', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Mod Capacity</label>
                    <input type="number" min="0" max="24" value="${esc(draft.capacity)}" oninput="SR5CustomItemBuilder.setDraft('capacity', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                  </div>
                </div>
              ` : ""}

              ${activeKind === "gear" ? `
                <div class="grid grid-cols-2 gap-2">
                  <div>
                    <label class="md-overline block mb-1">Category</label>
                    <select onchange="SR5CustomItemBuilder.setDraft('gCategory', this.value)" class="md-select w-full py-1.5 text-xs">
                      ${getGearCategories().map(c => `<option value="${escAttr(c)}" ${draft.gCategory === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
                    </select>
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Rating</label>
                    <input type="number" min="1" max="12" value="${esc(draft.rating)}" oninput="SR5CustomItemBuilder.setDraft('rating', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                  </div>
                </div>
              ` : ""}

              ${activeKind === "ware" ? `
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div>
                    <label class="md-overline block mb-1">Ware Type</label>
                    <select onchange="SR5CustomItemBuilder.setDraft('wareType', this.value)" class="md-select w-full py-1.5 text-xs">
                      <option value="cyberware" ${draft.wareType === "cyberware" ? "selected" : ""}>Cyberware</option>
                      <option value="bioware" ${draft.wareType === "bioware" ? "selected" : ""}>Bioware</option>
                    </select>
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Category</label>
                    <select onchange="SR5CustomItemBuilder.setDraft('wareCategory', this.value)" class="md-select w-full py-1.5 text-xs">
                      ${getWareCategories(draft.wareType).map(c => `<option value="${escAttr(c)}" ${draft.wareCategory === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
                    </select>
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Essence Cost</label>
                    <input type="text" value="${esc(draft.ess)}" oninput="SR5CustomItemBuilder.setDraft('ess', this.value)" placeholder="0.2" class="md-input w-full py-1.5 mono font-bold" />
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Rating</label>
                    <input type="number" min="1" max="6" value="${esc(draft.wareRating)}" oninput="SR5CustomItemBuilder.setDraft('wareRating', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Capacity</label>
                    <input type="text" value="${esc(draft.wareCapacity)}" oninput="SR5CustomItemBuilder.setDraft('wareCapacity', this.value)" placeholder="0 or [2]" class="md-input w-full py-1.5 mono" />
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Default Grade</label>
                    <select onchange="SR5CustomItemBuilder.setDraft('wareGrade', this.value)" class="md-select w-full py-1.5 text-xs">
                      ${["Standard", "Used", "Alphaware", "Betaware", "Deltaware"].map(g => `<option value="${g}" ${draft.wareGrade === g ? "selected" : ""}>${g}</option>`).join("")}
                    </select>
                  </div>
                </div>
              ` : ""}

              ${activeKind === "spell" ? `
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div>
                    <label class="md-overline block mb-1">Category</label>
                    <select onchange="SR5CustomItemBuilder.setDraft('sCategory', this.value)" class="md-select w-full py-1.5 text-xs">
                      ${getSpellCategories().map(c => `<option value="${escAttr(c)}" ${draft.sCategory === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
                    </select>
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Type (P / M)</label>
                    <select onchange="SR5CustomItemBuilder.setDraft('sType', this.value)" class="md-select w-full py-1.5 text-xs">
                      <option value="P" ${draft.sType === "P" ? "selected" : ""}>Physical (P)</option>
                      <option value="M" ${draft.sType === "M" ? "selected" : ""}>Mana (M)</option>
                    </select>
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Range</label>
                    <select onchange="SR5CustomItemBuilder.setDraft('sRange', this.value)" class="md-select w-full py-1.5 text-xs">
                      ${["LOS", "LOS (A)", "T", "Self"].map(r => `<option value="${r}" ${draft.sRange === r ? "selected" : ""}>${r}</option>`).join("")}
                    </select>
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Duration</label>
                    <select onchange="SR5CustomItemBuilder.setDraft('sDuration', this.value)" class="md-select w-full py-1.5 text-xs">
                      ${["I", "S", "P"].map(d => `<option value="${d}" ${draft.sDuration === d ? "selected" : ""}>${d === "I" ? "Instant (I)" : (d === "S" ? "Sustained (S)" : "Permanent (P)")}</option>`).join("")}
                    </select>
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Drain (e.g. F-2, F+1)</label>
                    <input type="text" value="${esc(draft.sDv)}" oninput="SR5CustomItemBuilder.setDraft('sDv', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Damage (optional)</label>
                    <select onchange="SR5CustomItemBuilder.setDraft('sDamage', this.value)" class="md-select w-full py-1.5 text-xs">
                      ${["None", "Physical", "Stun"].map(dm => `<option value="${dm}" ${draft.sDamage === dm ? "selected" : ""}>${dm}</option>`).join("")}
                    </select>
                  </div>
                </div>
              ` : ""}

              ${activeKind === "power" ? `
                <div class="grid grid-cols-3 gap-2">
                  <div>
                    <label class="md-overline block mb-1">PP Cost</label>
                    <input type="text" value="${esc(draft.pPoints)}" oninput="SR5CustomItemBuilder.setDraft('pPoints', this.value)" placeholder="0.5" class="md-input w-full py-1.5 mono font-bold" />
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Has Levels?</label>
                    <select onchange="SR5CustomItemBuilder.setDraft('pLevels', this.value)" class="md-select w-full py-1.5 text-xs">
                      <option value="yes" ${draft.pLevels === "yes" ? "selected" : ""}>Yes (Per Level)</option>
                      <option value="no" ${draft.pLevels === "no" ? "selected" : ""}>No (Flat)</option>
                    </select>
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Action</label>
                    <select onchange="SR5CustomItemBuilder.setDraft('pAction', this.value)" class="md-select w-full py-1.5 text-xs">
                      ${["Auto", "Free", "Simple", "Complex", "Interrupt"].map(a => `<option value="${a}" ${draft.pAction === a ? "selected" : ""}>${a}</option>`).join("")}
                    </select>
                  </div>
                </div>
              ` : ""}

              ${activeKind === "quality" ? `
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div>
                    <label class="md-overline block mb-1">Quality Type</label>
                    <select onchange="SR5CustomItemBuilder.setDraft('qCategory', this.value)" class="md-select w-full py-1.5 text-xs">
                      <option value="Positive" ${draft.qCategory === "Positive" ? "selected" : ""}>Positive</option>
                      <option value="Negative" ${draft.qCategory === "Negative" ? "selected" : ""}>Negative</option>
                    </select>
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Karma Value</label>
                    <input type="number" min="1" max="35" value="${esc(draft.karma)}" oninput="SR5CustomItemBuilder.setDraft('karma', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Mechanical Bonus</label>
                    <select onchange="SR5CustomItemBuilder.setDraft('qBonusType', this.value)" class="md-select w-full py-1.5 text-xs">
                      <option value="none" ${draft.qBonusType === "none" ? "selected" : ""}>Narrative / Custom</option>
                      <option value="armor" ${draft.qBonusType === "armor" ? "selected" : ""}>+ Armor</option>
                      <option value="init" ${draft.qBonusType === "init" ? "selected" : ""}>+ Initiative</option>
                      <option value="phys_limit" ${draft.qBonusType === "phys_limit" ? "selected" : ""}>+ Physical Limit</option>
                      <option value="ment_limit" ${draft.qBonusType === "ment_limit" ? "selected" : ""}>+ Mental Limit</option>
                      <option value="soc_limit" ${draft.qBonusType === "soc_limit" ? "selected" : ""}>+ Social Limit</option>
                      <option value="skill" ${draft.qBonusType === "skill" ? "selected" : ""}>+ Dice to Specific Skill</option>
                    </select>
                  </div>
                </div>
                ${draft.qBonusType !== "none" ? `
                  <div class="grid grid-cols-2 gap-2">
                    <div>
                      <label class="md-overline block mb-1">Bonus Amount</label>
                      <input type="number" min="-4" max="6" value="${esc(draft.qBonusVal)}" oninput="SR5CustomItemBuilder.setDraft('qBonusVal', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                    </div>
                    ${draft.qBonusType === "skill" ? `
                      <div>
                        <label class="md-overline block mb-1">Target Skill Name</label>
                        <input type="text" value="${esc(draft.qBonusTarget)}" oninput="SR5CustomItemBuilder.setDraft('qBonusTarget', this.value)" placeholder="e.g. Pistols, Hacking, Con..." class="md-input w-full py-1.5" />
                      </div>
                    ` : ""}
                  </div>
                ` : ""}
              ` : ""}

              ${needsCostAvail ? `
                <div class="grid grid-cols-2 gap-2">
                  <div>
                    <label class="md-overline block mb-1">Availability (e.g. 8R, 12F)</label>
                    <input type="text" value="${esc(draft.avail)}" oninput="SR5CustomItemBuilder.setDraft('avail', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Cost (&yen;)</label>
                    <input type="number" min="0" step="50" value="${esc(draft.cost)}" oninput="SR5CustomItemBuilder.setDraft('cost', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                  </div>
                </div>
              ` : ""}

              <div>
                <label class="md-overline block mb-1">Description / Special Rules</label>
                <textarea rows="2" oninput="SR5CustomItemBuilder.setDraft('notes', this.value)" placeholder="Lore, campaign origin, or special tabletop rules..." class="md-input w-full text-xs">${esc(draft.notes)}</textarea>
              </div>

              <div class="flex flex-wrap gap-2">
                <button type="button" onclick="SR5CustomItemBuilder.saveItem()" class="md-btn-filled flex-1 py-2">
                  ${editingId ? "Save Changes to Custom Item" : "+ Create &amp; Register Custom Item"}
                </button>
                ${editingId ? `<button type="button" onclick="SR5CustomItemBuilder.cancelEdit()" class="md-btn-outlined py-2 px-3">Cancel</button>` : ""}
              </div>
            </div>
          </section>

          <!-- RIGHT: SAVED CUSTOM ITEMS LIBRARY -->
          <aside class="min-w-0 md-card p-5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b md-divider">
              <div>
                <span class="md-overline">Local Homebrew Library</span>
                <h3 class="md-title">Custom Items (${items.length})</h3>
              </div>
              <div class="flex items-center gap-1.5">
                <button type="button" onclick="SR5CustomItemBuilder.exportJson()" class="md-btn-outlined py-1 px-2 text-xs">Export .json</button>
                <label class="md-btn-tonal py-1 px-2 text-xs cursor-pointer">
                  <span>Import</span>
                  <input type="file" accept=".json" onchange="SR5CustomItemBuilder.importJson(this)" class="hidden" />
                </label>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-1.5">
              <input type="text" value="${esc(librarySearch)}" oninput="SR5CustomItemBuilder.setLibrarySearch(this.value)"
                placeholder="Filter library..." class="md-input flex-1 min-w-[120px] py-1 text-xs" />
              <select onchange="SR5CustomItemBuilder.setLibraryFilter(this.value)" class="md-select py-1 text-xs">
                <option value="all" ${libraryFilter === "all" ? "selected" : ""}>All Types (${items.length})</option>
                ${kindTabs.map(t => `<option value="${t.id}" ${libraryFilter === t.id ? "selected" : ""}>${esc(t.label)}</option>`).join("")}
              </select>
            </div>

            <div class="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              ${visibleItems.map(({ it, idx }) => `
                <div class="md-card-inner p-3 space-y-2">
                  <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                      <span class="md-badge-secondary px-1.5 py-0.5 mono text-[10px] font-bold uppercase mr-1">${esc(it.kind)}</span>
                      <b class="text-sm">${esc(it.name)}</b>
                      <div class="md-body-sm mono mt-0.5">${esc(summarizeItem(it))}</div>
                      ${it.notes ? `<div class="md-body-sm mt-0.5">${esc(it.notes)}</div>` : ""}
                    </div>
                    <button type="button" onclick="SR5CustomItemBuilder.deleteItem(${idx})" class="md-icon-btn w-6 h-6 text-xs shrink-0" title="Delete item">&times;</button>
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t md-divider">
                    <button type="button" onclick="SR5CustomItemBuilder.editItem(${idx})" class="md-btn-outlined py-0.5 px-2.5 text-[11px]">Edit</button>
                    <button type="button" onclick="SR5CustomItemBuilder.giveToActiveRunner(${idx})" class="md-btn-filled py-0.5 px-2.5 text-[11px]">+ Give to ${esc(activeRunnerName.slice(0, 14))}</button>
                  </div>
                </div>
              `).join("") || `<div class="md-body-sm">${items.length ? "No items match the current filter." : "No custom items created yet. Build a homebrew weapon, armor, ware, spell, adept power, gear, or quality on the left!"}</div>`}
            </div>
          </aside>
        </div>
      </div>
    `;
  }

  function renderModalBody() {
    const body = document.getElementById("sr5-homebrew-body");
    if (!body) return;
    body.innerHTML = renderPanel();
  }

  return {
    open,
    close,
    getItems,
    getAll: getItems,
    importItemsArray,
    setKind,
    setLibraryFilter,
    setLibrarySearch,
    setDraft,
    cancelEdit,
    saveItem,
    editItem,
    deleteItem,
    giveToActiveRunner,
    exportJson,
    importJson,
    syncAllToRegistry,
    renderPanel
  };
})();
