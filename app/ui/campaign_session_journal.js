// @ts-check
/**
 * SIXTH WORLD NEXUS UI - SESSION JOURNAL / RUN LOG (window.SR5CampaignJournal)
 * Kronologisk sessionslogg med:
 * - "Session" som generell anteckningstyp + alla förvalda typer (Run Log, Scene, Combat, Legwork / Paydata, Downtime, GM Note)
 * - Infogbara inline-taggar (#Tag) direkt i dokumentet + egna anpassade taggar
 * - Taggfilter både över hela dokumentbiblioteket OCH inne i det öppna dokumentet (rad-/styckefilter)
 * - Ingen GM-Only-låsning i gränssnittet (exportPlayerSafeHtml filtrerar fortsatt gmOnly-flaggade poster bakåtkompatibelt).
 * 100% offline (file:///), noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5CampaignJournal = (function() {
  const STORAGE_KEY = "chummernext_campaign_journal_v1";

  const ENTRY_TYPES = ["Session", "Run Log", "Scene", "Combat", "Legwork / Paydata", "Downtime", "GM Note"];
  const DEFAULT_TAGS = ["NPC", "Clue", "Location", "Loot", "Combat", "Faction", "Plot", "FollowUp"];

  /** @type {{ sessionNum: number, customTags: string[], entries: any[] }} */
  let journalState = {
    sessionNum: 1,
    customTags: [],
    entries: [
      {
        id: "jrn_1",
        session: 1,
        type: "Session",
        title: "Meet at Club Penumbra - Mr. Takahashi",
        clockLabel: "Mon 2075-03-10 08:00",
        realDate: new Date().toISOString().slice(0, 10),
        summary: "#NPC Mr. Takahashi offered Operation: Glass Pagoda (12,000¥ base, 25% upfront).\n#Location Club Penumbra & Renraku annex rooftop.\n#Clue Shift change window at 02:00.",
        tags: ["NPC", "Location", "Clue"],
        gmOnly: false
      }
    ]
  };

  let sessionFilter = "ALL";
  let typeFilter = "ALL";
  let tagFilter = "ALL";
  let searchQuery = "";
  let newTagInput = "";
  /** @type {string | null} */
  let editingId = null;
  let modalDocTagFilter = "ALL";

  let draft = {
    type: "Session",
    title: "",
    summary: "",
    useClock: true
  };

  /** @param {any} raw */
  function normalizeTag(raw) {
    return String(raw ?? "")
      .trim()
      .replace(/^#+/, "")
      .replace(/\s+/g, "-")
      .replace(/[^\p{L}\p{N}_-]/gu, "");
  }

  /**
   * Extraherar alla unika #Tag-markörer ur en text (stöder Unicode som åäö).
   * @param {string} text
   * @returns {string[]}
   */
  function extractInlineTags(text) {
    const out = [];
    const seen = new Set();
    const re = /(?:^|[\s([{"'])#([\p{L}\p{N}_-]{1,32})/gu;
    let m;
    while ((m = re.exec(String(text || ""))) !== null) {
      const t = m[1];
      const low = t.toLowerCase();
      if (!seen.has(low)) {
        seen.add(low);
        out.push(t);
      }
    }
    return out;
  }

  /**
   * Returnerar alla taggar för en journalpost (inline #Tag + sparade e.tags).
   * @param {any} entry
   * @returns {string[]}
   */
  function getEntryTags(entry) {
    const out = [];
    const seen = new Set();
    const push = (/** @type {string} */ t) => {
      const norm = normalizeTag(t);
      if (!norm) return;
      const low = norm.toLowerCase();
      if (!seen.has(low)) {
        seen.add(low);
        out.push(norm);
      }
    };
    if (Array.isArray(entry?.tags)) entry.tags.forEach(push);
    extractInlineTags(entry?.summary || "").forEach(push);
    extractInlineTags(entry?.title || "").forEach(push);
    return out;
  }

  function getPaletteTags() {
    const out = [];
    const seen = new Set();
    const push = (/** @type {string} */ t) => {
      const norm = normalizeTag(t);
      if (!norm) return;
      const low = norm.toLowerCase();
      if (!seen.has(low)) {
        seen.add(low);
        out.push(norm);
      }
    };
    DEFAULT_TAGS.forEach(push);
    (journalState.customTags || []).forEach(push);
    return out;
  }

  function getLibraryTagsWithCounts() {
    /** @type {Map<string, { label: string, count: number }>} */
    const map = new Map();
    for (const e of (journalState.entries || [])) {
      for (const t of getEntryTags(e)) {
        const low = t.toLowerCase();
        const prev = map.get(low);
        if (prev) prev.count++;
        else map.set(low, { label: t, count: 1 });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object" && Array.isArray(p.entries)) {
          journalState = {
            sessionNum: Math.max(1, Number(p.sessionNum ?? 1)),
            customTags: Array.isArray(p.customTags) ? p.customTags.map(normalizeTag).filter(Boolean) : [],
            entries: p.entries
          };
        }
      }
    } catch (_) {}
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(journalState));
      return true;
    } catch (_) {
      const toast = /** @type {any} */ (window).SR5Toast;
      if (toast) toast.error("Could not save Session Journal (storage limit).");
      return false;
    }
  }

  load();

  /** @param {any} s */
  function esc(s) {
    const fn = /** @type {any} */ (window).escHtml;
    return fn ? fn(s) : String(s ?? "");
  }

  /** @param {any} s */
  function escAttr(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;");
  }

  function rerender() {
    save();
    const store = /** @type {any} */ (window).AppStore;
    if (store && typeof store.update === "function") {
      store.update(() => {});
    }
  }

  function currentClockLabel() {
    const cal = /** @type {any} */ (window).SR5Calendar;
    return cal ? cal.getState().shortDisplay : "Mon 2075-03-10 08:00";
  }

  /** @param {any} v */
  function setSessionNum(v) {
    const parsed = parseInt(String(v), 10);
    journalState.sessionNum = Math.max(1, Math.min(999, Number.isFinite(parsed) && parsed > 0 ? parsed : 1));
    rerender();
  }

  /** @param {string} field @param {any} val */
  function setDraft(field, val) {
    if (field === "useClock") {
      draft.useClock = !draft.useClock;
      rerender();
    } else if (field === "type") {
      draft.type = String(val ?? "Session");
    } else if (field === "title" || field === "summary") {
      draft[field] = String(val ?? "");
    }
  }

  /** @param {string} val */
  function setNewTagInput(val) {
    newTagInput = String(val ?? "");
  }

  function addCustomTag() {
    const clean = normalizeTag(newTagInput);
    if (!clean) return;
    const all = getPaletteTags();
    if (!all.some(t => t.toLowerCase() === clean.toLowerCase())) {
      journalState.customTags = Array.isArray(journalState.customTags) ? journalState.customTags : [];
      journalState.customTags.push(clean);
    }
    newTagInput = "";
    rerender();
  }

  /** @param {string} tagName */
  function removeCustomTag(tagName) {
    const low = String(tagName || "").toLowerCase();
    journalState.customTags = (journalState.customTags || []).filter(t => t.toLowerCase() !== low);
    rerender();
  }

  /**
   * Infogar #Tag direkt vid markörens position i anteckningstexten.
   * @param {string} tagName
   */
  function insertTagIntoDoc(tagName) {
    const clean = normalizeTag(tagName);
    if (!clean) return;
    const token = `#${clean} `;
    const ta = /** @type {HTMLTextAreaElement | null} */ (document.getElementById("swn-journal-summary"));
    if (ta) {
      const start = ta.selectionStart ?? ta.value.length;
      const end = ta.selectionEnd ?? start;
      const before = ta.value.slice(0, start);
      const after = ta.value.slice(end);
      const pad = before.length > 0 && !/\s$/.test(before) ? " " : "";
      const nextVal = `${before}${pad}${token}${after}`;
      ta.value = nextVal;
      draft.summary = nextVal;
      const caret = before.length + pad.length + token.length;
      ta.focus();
      try { ta.setSelectionRange(caret, caret); } catch (_) {}
    } else {
      const pad = draft.summary.length > 0 && !/\s$/.test(draft.summary) ? " " : "";
      draft.summary = `${draft.summary}${pad}${token}`;
      rerender();
    }
  }

  function addEntry() {
    const title = (draft.title || "").trim();
    const summary = (draft.summary || "").trim();
    if (!title && !summary) return;
    const inlineTags = extractInlineTags(`${title}\n${summary}`);
    if (editingId) {
      const existing = journalState.entries.find(e => e.id === editingId);
      if (existing) {
        existing.session = journalState.sessionNum;
        existing.type = draft.type || "Session";
        existing.title = title || `${draft.type || "Session"} - Session #${journalState.sessionNum}`;
        existing.summary = summary;
        existing.tags = inlineTags;
        existing.gmOnly = false;
      }
      editingId = null;
    } else {
      journalState.entries.unshift({
        id: `jrn_${Date.now()}`,
        session: journalState.sessionNum,
        type: draft.type || "Session",
        title: title || `${draft.type || "Session"} - Session #${journalState.sessionNum}`,
        clockLabel: draft.useClock ? currentClockLabel() : "Off-Clock",
        realDate: new Date().toISOString().slice(0, 10),
        summary,
        tags: inlineTags,
        gmOnly: false
      });
    }
    draft.title = "";
    draft.summary = "";
    rerender();
  }

  /** @param {number} idx */
  function editEntry(idx) {
    const e = journalState.entries?.[idx];
    if (!e) return;
    editingId = e.id;
    journalState.sessionNum = Math.max(1, Number(e.session ?? 1));
    draft.type = ENTRY_TYPES.includes(e.type) ? e.type : "Session";
    draft.title = String(e.title || "");
    draft.summary = String(e.summary || "");
    closeNoteModal();
    rerender();
  }

  function cancelEdit() {
    editingId = null;
    draft.title = "";
    draft.summary = "";
    rerender();
  }

  /** @param {number} idx */
  function removeEntry(idx) {
    if (idx >= 0 && idx < journalState.entries.length) {
      if (editingId && journalState.entries[idx]?.id === editingId) editingId = null;
      journalState.entries.splice(idx, 1);
      rerender();
    }
  }

  /** @param {any} v */
  function setSessionFilter(v) { sessionFilter = String(v); rerender(); }
  /** @param {string} v */
  function setTypeFilter(v) { typeFilter = String(v || "ALL"); rerender(); }
  /** @param {string} v */
  function setTagFilter(v) { tagFilter = String(v || "ALL"); rerender(); }
  /** @param {string} v */
  function setSearch(v) { searchQuery = String(v || ""); rerender(); }

  /** @param {number} idx @param {string} tag */
  function setModalDocTagFilter(idx, tag) {
    modalDocTagFilter = modalDocTagFilter.toLowerCase() === String(tag || "").toLowerCase() ? "ALL" : String(tag || "ALL");
    openNoteModal(idx, true);
  }

  function exportPlayerSafeHtml() {
    const publicEntries = (journalState.entries || []).filter(e => !e.gmOnly);
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sixth World Nexus // Session Journal</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;background:#111318;color:#E2E2E9;max-width:820px;margin:20px auto;padding:16px;line-height:1.55}
  .card{background:#191C22;border:1px solid #444750;border-radius:14px;padding:16px;margin-bottom:12px}
  .meta{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-family:monospace;font-size:12px;color:#7AD4E6;margin-bottom:6px}
  .tag{background:#0B5C6E;color:#E6FAFF;border-radius:6px;padding:2px 8px;font-weight:700}
  h1{margin:0 0 14px 0;font-size:22px} h2{margin:0 0 6px 0;font-size:16px}
  @media print{body{background:#fff;color:#111}.card{background:#fff;border:1px solid #ccc}.tag{background:#eee;color:#111;border:1px solid #999}}
</style></head><body>
  <h1>Session Journal &amp; Run Log</h1>
  ${publicEntries.length ? publicEntries.map(e => {
    const tags = getEntryTags(e);
    return `
    <div class="card">
      <div class="meta"><span class="tag">SESSION #${esc(e.session)}</span><span class="tag">${esc(e.type)}</span>${tags.map(t => `<span class="tag">#${esc(t)}</span>`).join("")}<span>${esc(e.clockLabel || "")}</span><span>${esc(e.realDate || "")}</span></div>
      <h2>${esc(e.title)}</h2>
      <div style="white-space:pre-wrap">${esc(e.summary)}</div>
    </div>
  `;
  }).join("") : '<div class="card">No journal entries available yet.</div>'}
</body></html>`;

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_session_journal_player_safe.html";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function exportJson(playerSafeOnly = false) {
    const outEntries = playerSafeOnly
      ? (journalState.entries || []).filter(e => !e.gmOnly)
      : (journalState.entries || []);
    const payload = {
      format: playerSafeOnly ? "SixthWorldNexus.Journal.PlayerSafe.v1" : "SixthWorldNexus.Journal.v1",
      exportedAt: new Date().toISOString(),
      sessionNum: journalState.sessionNum,
      customTags: journalState.customTags || [],
      entries: outEntries
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = playerSafeOnly ? "sixthworldnexus_journal_player_safe.json" : "sixthworldnexus_journal.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  /** @param {HTMLInputElement} inputEl */
  function importJson(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(String(ev.target?.result || "{}"));
        const list = Array.isArray(data.entries) ? data.entries : (Array.isArray(data) ? data : []);
        if (!list.length) throw new Error("No entries array found.");
        list.forEach((/** @type {any} */ item) => {
          if (item && (item.title || item.summary)) {
            journalState.entries.unshift({
              ...item,
              id: `jrn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              tags: getEntryTags(item)
            });
          }
        });
        if (Array.isArray(data.customTags)) {
          for (const ct of data.customTags) {
            const norm = normalizeTag(ct);
            if (norm && !journalState.customTags.some(x => x.toLowerCase() === norm.toLowerCase())) {
              journalState.customTags.push(norm);
            }
          }
        }
        if (data.sessionNum) journalState.sessionNum = Math.max(journalState.sessionNum, Number(data.sessionNum ?? 1));
        const toast = /** @type {any} */ (window).SR5Toast;
        if (toast) toast.success(`Imported ${list.length} journal entry(ies).`);
        rerender();
      } catch (/** @type {any} */ err) {
        const toast = /** @type {any} */ (window).SR5Toast;
        if (toast) toast.error(`Could not import journal JSON: ${err?.message || "Invalid file"}`);
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  /**
   * Formaterar en dokumentrad med klickbara #Tag-markörer för in-dokument-filtrering.
   * @param {string} line
   * @param {number} entryIdx
   */
  function renderTaggedLineHtml(line, entryIdx) {
    const escaped = esc(line);
    return escaped.replace(/(^|[\s([{"'])#([\p{L}\p{N}_-]{1,32})/gu, (full, lead, tag) => {
      const isSel = modalDocTagFilter !== "ALL" && modalDocTagFilter.toLowerCase() === tag.toLowerCase();
      return `${lead}<button type="button" onclick="SR5CampaignJournal.setModalDocTagFilter(${entryIdx}, '${escAttr(tag)}')" class="${isSel ? "md-badge-tertiary" : "md-badge-primary"} px-1.5 py-0 text-[11px] mono font-bold border-0 cursor-pointer rounded">#${tag}</button>`;
    });
  }

  function renderPanel() {
    const clkNow = currentClockLabel();
    const sessions = Array.from(new Set((journalState.entries || []).map(e => Number(e.session ?? 1)))).sort((a, b) => b - a);
    const paletteTags = getPaletteTags();
    const libraryTags = getLibraryTagsWithCounts();
    const q = searchQuery.trim().toLowerCase();
    const activeTagLow = tagFilter === "ALL" ? "" : tagFilter.toLowerCase();

    const filtered = (journalState.entries || [])
      .map((e, idx) => ({ e, idx, tags: getEntryTags(e) }))
      .filter(({ e, tags }) => {
        if (sessionFilter !== "ALL" && Number(e.session ?? 1) !== Number(sessionFilter)) return false;
        if (typeFilter !== "ALL" && e.type !== typeFilter) return false;
        if (activeTagLow && !tags.some(t => t.toLowerCase() === activeTagLow)) return false;
        if (!q) return true;
        return `${e.title} ${e.summary} ${e.type} ${e.clockLabel} ${tags.join(" ")}`.toLowerCase().includes(q);
      });

    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start text-xs">
        <!-- LEFT (MAIN WIDER AREA): SESSION NOTE EDITOR -->
        <section class="lg:col-span-7 xl:col-span-8 min-w-0 md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
            <div>
              <span class="md-overline">Campaign Log &amp; Notes</span>
              <h2 class="md-headline">${editingId ? "Edit Session Note" : "Session Journal"}</h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="SR5CampaignJournal.exportPlayerSafeHtml()" class="md-btn-filled py-1.5 px-3">Export Handout (.html)</button>
              <button type="button" onclick="SR5CampaignJournal.exportJson(false)" class="md-btn-outlined py-1.5 px-3">Export (.json)</button>
              <label class="md-btn-tonal py-1.5 px-3 cursor-pointer">
                <span>Import (.json)</span>
                <input type="file" accept=".json" onchange="SR5CampaignJournal.importJson(this)" class="hidden" />
              </label>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div class="sm:col-span-2 mono">
              <label class="md-overline block text-[10px] mb-1">Session #</label>
              <input type="number" min="1" max="999" value="${journalState.sessionNum}" onchange="SR5CampaignJournal.setSessionNum(this.value)" class="md-input w-full py-1.5 text-center font-bold" />
            </div>
            <div class="sm:col-span-3">
              <label class="md-overline block text-[10px] mb-1">Entry Type</label>
              <select onchange="SR5CampaignJournal.setDraft('type', this.value)" class="md-select w-full py-1.5 text-xs">
                ${ENTRY_TYPES.map(t => `<option value="${escAttr(t)}" ${draft.type === t ? "selected" : ""}>${esc(t)}</option>`).join("")}
              </select>
            </div>
            <div class="sm:col-span-7">
              <label class="md-overline block text-[10px] mb-1">Headline / Run Milestone</label>
              <input type="text" value="${esc(draft.title)}" oninput="SR5CampaignJournal.setDraft('title', this.value)" placeholder="e.g. Session 4 — Breach into Sub-Level 2..." class="md-input w-full py-1.5" />
            </div>
          </div>

          <!-- INLINE TAG PALETTE & CUSTOM TAG CREATOR -->
          <div class="md-card-inner p-3 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="md-overline text-[10px]">Insert Inline Tag into Document (click to insert #Tag at cursor)</span>
              <div class="flex items-center gap-1">
                <input type="text" value="${esc(newTagInput)}" oninput="SR5CampaignJournal.setNewTagInput(this.value)"
                  onkeydown="if(event.key==='Enter'){event.preventDefault();SR5CampaignJournal.addCustomTag();}"
                  placeholder="New tag..." class="md-input py-0.5 px-2 text-xs w-28" />
                <button type="button" onclick="SR5CampaignJournal.addCustomTag()" class="md-btn-tonal py-0.5 px-2 text-[11px]">+ Add Tag</button>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 mono">
              ${paletteTags.map(t => {
                const isCustom = !DEFAULT_TAGS.some(d => d.toLowerCase() === t.toLowerCase());
                return `
                  <span class="inline-flex items-center gap-0.5">
                    <button type="button" onclick="SR5CampaignJournal.insertTagIntoDoc('${escAttr(t)}')" class="md-chip py-0.5 px-2 text-[11px]" style="height:24px;" title="Insert #${escAttr(t)} into notes">
                      #${esc(t)}
                    </button>
                    ${isCustom ? `<button type="button" onclick="SR5CampaignJournal.removeCustomTag('${escAttr(t)}')" class="md-icon-btn w-4 h-4 text-[10px]" title="Remove custom tag">&times;</button>` : ""}
                  </span>
                `;
              }).join("")}
            </div>
          </div>

          <div>
            <label class="md-overline block mb-1">Session Notes &amp; Outcomes</label>
            <textarea id="swn-journal-summary" rows="10" oninput="SR5CampaignJournal.setDraft('summary', this.value)" placeholder="Write session notes, NPCs met, paydata, clues, and consequences... Use #Tag chips above or type #CustomTag anywhere." class="md-input w-full text-xs leading-relaxed">${esc(draft.summary)}</textarea>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="SR5CampaignJournal.setDraft('useClock')" class="md-chip ${draft.useClock ? "selected" : ""}" style="height:28px;">
                ${draft.useClock ? "&#10003; " : ""}Clock: ${esc(clkNow)}
              </button>
            </div>
            <div class="flex items-center gap-2">
              ${editingId ? `<button type="button" onclick="SR5CampaignJournal.cancelEdit()" class="md-btn-outlined py-1.5 px-3">Cancel Edit</button>` : ""}
              <button type="button" onclick="SR5CampaignJournal.addEntry()" class="md-btn-filled py-1.5 px-5">${editingId ? "Save Changes" : "+ Save Entry"}</button>
            </div>
          </div>
        </section>

        <!-- RIGHT (COMPACT SIDEBAR): PAST NOTES LIBRARY & TAG FILTER -->
        <aside class="lg:col-span-5 xl:col-span-4 min-w-0 md-card p-4 space-y-3">
          <div class="flex items-center justify-between gap-2 pb-2 border-b md-divider">
            <h3 class="md-title">Past Notes (${filtered.length})</h3>
            ${tagFilter !== "ALL" ? `<button type="button" onclick="SR5CampaignJournal.setTagFilter('ALL')" class="md-btn-outlined py-0.5 px-2 text-[10px]">Clear #${esc(tagFilter)}</button>` : ""}
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" onclick="SR5CampaignJournal.setSessionFilter('ALL')" class="md-chip py-0 px-2 text-[11px] ${sessionFilter === "ALL" ? "selected" : ""}" style="height:24px;">All</button>
            ${sessions.map(s => `
              <button type="button" onclick="SR5CampaignJournal.setSessionFilter(${s})" class="md-chip py-0 px-2 text-[11px] ${Number(sessionFilter) === s ? "selected" : ""}" style="height:24px;">S#${s}</button>
            `).join("")}
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <select onchange="SR5CampaignJournal.setTypeFilter(this.value)" class="md-select py-1 text-xs">
              <option value="ALL" ${typeFilter === "ALL" ? "selected" : ""}>All Types</option>
              ${ENTRY_TYPES.map(t => `<option value="${escAttr(t)}" ${typeFilter === t ? "selected" : ""}>${esc(t)}</option>`).join("")}
            </select>
            <input type="text" value="${esc(searchQuery)}" oninput="SR5CampaignJournal.setSearch(this.value)" placeholder="Filter notes..." class="md-input py-1 text-xs" />
          </div>

          <!-- LIBRARY TAG FILTER BAR -->
          ${libraryTags.length ? `
            <div class="space-y-1 pt-1 border-t md-divider">
              <span class="md-overline block text-[10px]">Filter Library by Tag</span>
              <div class="flex flex-wrap items-center gap-1 mono">
                <button type="button" onclick="SR5CampaignJournal.setTagFilter('ALL')" class="md-chip py-0 px-2 text-[10px] ${tagFilter === "ALL" ? "selected" : ""}" style="height:22px;">All Tags</button>
                ${libraryTags.map(lt => {
                  const sel = tagFilter !== "ALL" && tagFilter.toLowerCase() === lt.label.toLowerCase();
                  return `
                    <button type="button" onclick="SR5CampaignJournal.setTagFilter('${escAttr(lt.label)}')" class="md-chip py-0 px-2 text-[10px] ${sel ? "selected" : ""}" style="height:22px;">
                      #${esc(lt.label)} (${lt.count})
                    </button>
                  `;
                }).join("")}
              </div>
            </div>
          ` : ""}

          <div class="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            ${filtered.map(({ e, idx, tags }) => `
              <article onclick="SR5CampaignJournal.openNoteModal(${idx})" class="md-card-inner p-3 space-y-1.5 cursor-pointer hover:brightness-110" style="border-left: 3px solid var(--md-primary);">
                <div class="flex items-center justify-between gap-1.5 mono text-[10px]">
                  <div class="flex flex-wrap items-center gap-1">
                    <span class="md-badge-primary px-1.5 py-0.5 font-bold">S#${esc(e.session)}</span>
                    <span class="md-badge-secondary px-1.5 py-0.5 font-bold">${esc(e.type)}</span>
                  </div>
                  <span class="md-body-sm">${esc(e.realDate || "")}</span>
                </div>
                <div class="text-sm font-bold truncate">${esc(e.title)}</div>
                ${e.summary ? `<div class="md-body-sm truncate">${esc(e.summary)}</div>` : ""}
                ${tags.length ? `
                  <div class="flex flex-wrap gap-1 pt-0.5 mono">
                    ${tags.map(t => `<span class="md-badge-tertiary px-1.5 py-0 text-[10px]">#${esc(t)}</span>`).join("")}
                  </div>
                ` : ""}
                <div class="pt-1 flex justify-end">
                  <button type="button" onclick="event.stopPropagation(); SR5CampaignJournal.pushEntryToEvidenceBoard(${idx})" class="md-btn-outlined py-0.5 px-2 text-[10px] mono" title="Push player-safe card to Team Evidence Board">+ Evidence Board</button>
                </div>
              </article>
            `).join("") || '<div class="md-body-sm p-2">No journal entries match the current filter.</div>'}
          </div>
        </aside>
      </div>
    `;
  }

  /**
   * Öppnar en anteckning i modal med in-dokument taggfilter (filtrera rader/stycken efter #Tag).
   * @param {number} idx
   * @param {boolean} [keepFilter]
   */
  /**
   * Skickar en spelarsäker journalpost direkt som kort till Visual Evidence Board.
   * @param {number} idx
   */
  function pushEntryToEvidenceBoard(idx) {
    const e = journalState.entries?.[idx];
    if (!e) return;
    const w = /** @type {any} */ (window);
    if (w.SR5EvidenceBoard && typeof w.SR5EvidenceBoard.importFromJournalEntry === "function") {
      w.SR5EvidenceBoard.importFromJournalEntry(e);
      if (w.SR5Toast) w.SR5Toast.success(`Sent "${e.title}" to Team Evidence Board.`);
    }
  }

  function openNoteModal(idx, keepFilter) {
    const e = journalState.entries?.[idx];
    if (!e) return;
    if (!keepFilter) modalDocTagFilter = "ALL";
    let m = document.getElementById("swn-journal-note-modal");
    if (!m) {
      m = document.createElement("div");
      m.id = "swn-journal-note-modal";
      m.className = "fixed inset-0 z-50 flex items-center justify-center p-4";
      m.style.backgroundColor = "rgba(8, 10, 15, 0.84)";
      m.addEventListener("click", (ev) => { if (ev.target === m) closeNoteModal(); });
      document.body.appendChild(m);
    }

    const docTags = getEntryTags(e);
    const rawLines = String(e.summary || "").split(/\r?\n/);
    const filterLow = modalDocTagFilter === "ALL" ? "" : modalDocTagFilter.toLowerCase();
    const visibleLines = filterLow
      ? rawLines.filter(ln => extractInlineTags(ln).some(t => t.toLowerCase() === filterLow))
      : rawLines;

    m.classList.remove("hidden");
    m.innerHTML = `
      <div class="md-dialog max-w-2xl w-full max-h-[85vh] flex flex-col" role="dialog" aria-modal="true" aria-label="Journal Note">
        <div class="px-5 py-3.5 flex items-center justify-between gap-2 border-b md-divider" style="background-color: var(--md-surface-container);">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1.5 mono text-[10px] mb-1">
              <span class="md-badge-primary px-2 py-0.5 font-bold">SESSION #${esc(e.session)}</span>
              <span class="md-badge-secondary px-2 py-0.5 font-bold">${esc(e.type)}</span>
              <span class="md-body-sm">${esc(e.clockLabel || "")} &bull; ${esc(e.realDate || "")}</span>
            </div>
            <h3 class="md-title truncate">${esc(e.title)}</h3>
          </div>
          <button type="button" onclick="SR5CampaignJournal.closeNoteModal()" class="md-btn-outlined py-1 px-3 text-xs shrink-0">Close</button>
        </div>
        <div class="p-5 overflow-y-auto space-y-4 text-sm" style="background-color: var(--md-surface);">
          ${docTags.length ? `
            <div class="md-card-inner p-2.5 space-y-1.5 text-xs mono">
              <div class="flex items-center justify-between gap-2">
                <span class="md-overline text-[10px]">Filter Inside Document by Tag</span>
                ${filterLow ? `<span class="md-badge-tertiary px-1.5 py-0.5 text-[10px]">Showing ${visibleLines.length}/${rawLines.length} lines</span>` : ""}
              </div>
              <div class="flex flex-wrap items-center gap-1">
                <button type="button" onclick="SR5CampaignJournal.setModalDocTagFilter(${idx}, 'ALL')" class="md-chip py-0 px-2 text-[11px] ${modalDocTagFilter === "ALL" ? "selected" : ""}" style="height:24px;">All Lines</button>
                ${docTags.map(t => {
                  const sel = filterLow === t.toLowerCase();
                  return `
                    <button type="button" onclick="SR5CampaignJournal.setModalDocTagFilter(${idx}, '${escAttr(t)}')" class="md-chip py-0 px-2 text-[11px] ${sel ? "selected" : ""}" style="height:24px;">
                      #${esc(t)}
                    </button>
                  `;
                }).join("")}
              </div>
            </div>
          ` : ""}

          <div class="space-y-1.5 leading-relaxed" style="color: var(--md-on-surface);">
            ${visibleLines.length
              ? visibleLines.map(ln => ln.trim() === "" ? `<div class="h-2"></div>` : `<div class="whitespace-pre-wrap">${renderTaggedLineHtml(ln, idx)}</div>`).join("")
              : `<div class="md-body-sm text-xs">No lines in this document contain #${esc(modalDocTagFilter)}.</div>`}
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t md-divider text-xs">
            <button type="button" onclick="SR5CampaignJournal.editEntry(${idx})" class="md-btn-tonal py-1 px-3 text-xs">Edit Entry</button>
            <button type="button" onclick="SR5CampaignJournal.removeEntry(${idx}); SR5CampaignJournal.closeNoteModal();" class="md-btn-error py-1 px-3 text-xs">Delete Entry</button>
          </div>
        </div>
      </div>
    `;
  }

  function closeNoteModal() {
    const m = document.getElementById("swn-journal-note-modal");
    if (m) m.classList.add("hidden");
  }

  function getState() {
    return journalState;
  }

  /** @param {any} entry */
  function appendDebriefEntry(entry) {
    const e = entry || {};
    const summary = String(e.summary || "");
    journalState.entries.unshift({
      id: `jrn_${Date.now().toString(36)}`,
      session: journalState.sessionNum || 1,
      type: e.type || "Run Log",
      title: String(e.title || "Post-Run Debrief"),
      clockLabel: currentClockLabel(),
      realDate: new Date().toISOString().slice(0, 10),
      summary,
      tags: getEntryTags({ title: e.title, summary, tags: e.tags }),
      gmOnly: Boolean(e.gmOnly)
    });
    rerender();
  }

  return {
    getState,
    appendDebriefEntry,
    setSessionNum,
    setDraft,
    setNewTagInput,
    addCustomTag,
    removeCustomTag,
    insertTagIntoDoc,
    addEntry,
    editEntry,
    cancelEdit,
    removeEntry,
    setSessionFilter,
    setTypeFilter,
    setTagFilter,
    setSearch,
    setModalDocTagFilter,
    openNoteModal,
    closeNoteModal,
    exportPlayerSafeHtml,
    exportJson,
    pushEntryToEvidenceBoard,
    importJson,
    renderPanel
  };
})();
