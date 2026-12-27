/**
 * SIXTH WORLD NEXUS UI - SKIVA 1.7: LOKAL PDF-DJUPLÄNKNING (FILE SYSTEM ACCESS API)
 * Exponeras på window.SR5PdfDeepLink. 100 % offline, noll externa beroenden.
 * Använder File System Access API (showDirectoryPicker) + IndexedDB-lagrat
 * FileSystemDirectoryHandle och öppnar användarens egna lokala PDF-filer via
 * Blob-URL (`URL.createObjectURL(file) + "#page=" + targetPage`) utan råa file:///-länkar.
 * Inkluderar standard <input type="file">-fallback för webbläsare utan katalogväljare (Firefox/Safari).
 */
window.SR5PdfDeepLink = (function() {
  const MAPPINGS_STORAGE_KEY = "swn_pdf_mappings_v1";
  const IDB_NAME = "swn_pdf_handles_v1";
  const IDB_VERSION = 1;
  const IDB_STORE = "handles";
  const IDB_DIR_KEY = "pdf_dir_handle";
  const MODAL_ID = "sr5-pdf-deeplink-modal";

  // Kanonisk bokkatalog som matchar rule_graph/source_registry.json och databasens källförkortningar
  const KNOWN_BOOKS = [
    { bookId: "sr5_core", code: "SR5", name: "Shadowrun 5th Edition Core Rulebook", aliases: ["SR5", "SR5E", "CORE", "SR5_CORE", "CRB"], keywords: ["core", "rulebook", "sr5_core", "sr5core"] },
    { bookId: "run_and_gun", code: "RG", name: "Run & Gun", aliases: ["RG", "R&G", "RUN_AND_GUN", "RUN&GUN"], keywords: ["run and gun", "run_and_gun", "run & gun", "run&gun"] },
    { bookId: "chrome_flesh", code: "CF", name: "Chrome Flesh", aliases: ["CF", "CHROME_FLESH"], keywords: ["chrome flesh", "chrome_flesh", "chromeflesh"] },
    { bookId: "run_faster", code: "RF", name: "Run Faster", aliases: ["RF", "RUN_FASTER"], keywords: ["run faster", "run_faster", "runfaster"] },
    { bookId: "street_grimoire", code: "SG", name: "Street Grimoire", aliases: ["SG", "STREET_GRIMOIRE"], keywords: ["street grimoire", "street_grimoire", "grimoire"] },
    { bookId: "data_trails", code: "DT", name: "Data Trails", aliases: ["DT", "DATA_TRAILS"], keywords: ["data trails", "data_trails", "datatrails"] },
    { bookId: "rigger_5_0", code: "R5", name: "Rigger 5.0", aliases: ["R5", "R50", "R5.0", "RIGGER_5_0", "RIGGER5"], keywords: ["rigger 5", "rigger_5", "rigger5"] },
    { bookId: "hard_targets", code: "HT", name: "Hard Targets", aliases: ["HT", "HARD_TARGETS"], keywords: ["hard targets", "hard_targets", "hardtargets"] },
    { bookId: "cutting_aces", code: "CA", name: "Cutting Aces", aliases: ["CA", "CUTTING_ACES"], keywords: ["cutting aces", "cutting_aces", "cuttingaces"] },
    { bookId: "forbidden_arcana", code: "FA", name: "Forbidden Arcana", aliases: ["FA", "FORBIDDEN_ARCANA"], keywords: ["forbidden arcana", "forbidden_arcana"] },
    { bookId: "kill_code", code: "KC", name: "Kill Code", aliases: ["KC", "KILL_CODE"], keywords: ["kill code", "kill_code", "killcode"] },
    { bookId: "street_lethal", code: "SL", name: "Street Lethal", aliases: ["SL", "STREET_LETHAL"], keywords: ["street lethal", "street_lethal"] },
    { bookId: "better_than_bad", code: "BTB", name: "Better Than Bad", aliases: ["BTB", "BETTER_THAN_BAD"], keywords: ["better than bad", "better_than_bad"] },
    { bookId: "bullets_and_bandages", code: "BB", name: "Bullets & Bandages", aliases: ["BB", "B&B", "BULLETS_AND_BANDAGES"], keywords: ["bullets", "bandages"] },
    { bookId: "gun_heaven_3", code: "GH3", name: "Gun H(e)aven 3", aliases: ["GH3", "GUN_HEAVEN_3"], keywords: ["gun heaven", "gun h(e)aven", "gun_heaven", "gh3"] },
    { bookId: "assassins_primer", code: "AP", name: "The Assassin's Primer", aliases: ["AP", "SASS", "ASSASSINS_PRIMER"], keywords: ["assassin", "primer"] },
    { bookId: "aetherology", code: "AE", name: "Aetherology", aliases: ["AE", "AETHEROLOGY"], keywords: ["aetherology"] },
    { bookId: "complete_trog", code: "CT", name: "The Complete Trog", aliases: ["CT", "COMPLETE_TROG"], keywords: ["complete trog", "complete_trog"] },
    { bookId: "stolen_souls", code: "SS", name: "Stolen Souls", aliases: ["SS", "STOLEN_SOULS"], keywords: ["stolen souls", "stolen_souls"] },
    { bookId: "howling_shadows", code: "HS", name: "Howling Shadows", aliases: ["HS", "HOWLING_SHADOWS"], keywords: ["howling shadows", "howling_shadows"] }
  ];

  // Snabb uppslagstabell från normaliserad nyckel -> kanoniskt bookId
  const ALIAS_TO_BOOK_ID = Object.create(null);
  const BOOK_BY_ID = Object.create(null);
  for (const book of KNOWN_BOOKS) {
    BOOK_BY_ID[book.bookId] = book;
    ALIAS_TO_BOOK_ID[book.bookId.toUpperCase()] = book.bookId;
    ALIAS_TO_BOOK_ID[book.code.toUpperCase()] = book.bookId;
    for (const al of book.aliases) {
      ALIAS_TO_BOOK_ID[String(al).toUpperCase()] = book.bookId;
    }
  }

  let cachedDirHandle = null;
  let discoveredFiles = [];
  const fallbackFileMap = new Map(); // filnamn -> File (för Firefox/Safari fallback)
  const activeBlobUrls = new Map();  // bookId -> senaste blob-URL (för att frigöra minne)

  let state = {
    schemaVersion: 1,
    folderName: "",
    mappings: {} // { [bookId]: { fileName: string, pageOffset: number } }
  };

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")))(s);
  }

  function toast(msg, kind) {
    if (window.SR5Toast && typeof window.SR5Toast.show === "function") {
      window.SR5Toast.show(msg, kind || "info");
    }
  }

  function loadMappings() {
    try {
      const raw = (window.SR5StorageDB && typeof window.SR5StorageDB.getSync === "function")
        ? window.SR5StorageDB.getSync(MAPPINGS_STORAGE_KEY)
        : (typeof localStorage !== "undefined" ? localStorage.getItem(MAPPINGS_STORAGE_KEY) : null);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          state = {
            schemaVersion: 1,
            folderName: typeof parsed.folderName === "string" ? parsed.folderName : "",
            mappings: (parsed.mappings && typeof parsed.mappings === "object") ? { ...parsed.mappings } : {}
          };
        }
      }
    } catch (_) {
      // Fail-closed: behåll tomt standardläge vid korrupt JSON
    }
  }

  function saveMappings() {
    try {
      const serialized = JSON.stringify(state);
      if (window.SR5StorageDB && typeof window.SR5StorageDB.setSync === "function") {
        window.SR5StorageDB.setSync(MAPPINGS_STORAGE_KEY, serialized);
      } else if (typeof localStorage !== "undefined") {
        localStorage.setItem(MAPPINGS_STORAGE_KEY, serialized);
      }
    } catch (_) {}
  }

  loadMappings();

  // --- IndexedDB-lagring för FileSystemDirectoryHandle (structured clone, ej JSON) ---
  function openHandleDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined" || !indexedDB || typeof indexedDB.open !== "function") {
        resolve(null);
        return;
      }
      try {
        const req = indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = (ev) => {
          const db = ev?.target?.result || req.result;
          if (db && db.objectStoreNames && !db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = (ev) => resolve(ev?.target?.result || req.result || null);
        req.onerror = () => reject(req.error || new Error("IndexedDB open failed"));
      } catch (err) {
        reject(err);
      }
    });
  }

  async function saveDirectoryHandle(handle) {
    cachedDirHandle = handle || null;
    try {
      const db = await openHandleDb();
      if (!db) return false;
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        const store = tx.objectStore(IDB_STORE);
        const req = handle ? store.put(handle, IDB_DIR_KEY) : store.delete(IDB_DIR_KEY);
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error || new Error("IndexedDB write failed"));
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  async function loadDirectoryHandle() {
    if (cachedDirHandle) return cachedDirHandle;
    try {
      const db = await openHandleDb();
      if (!db) return null;
      const handle = await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(IDB_DIR_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error || new Error("IndexedDB read failed"));
      });
      if (handle) cachedDirHandle = handle;
      return handle;
    } catch (_) {
      return null;
    }
  }

  // --- Bokuppslag & automatisk filnamnsmatchning ---
  function resolveBookId(bookKey) {
    if (bookKey == null) return null;
    const raw = String(bookKey).trim().toUpperCase();
    if (!raw) return null;
    if (ALIAS_TO_BOOK_ID[raw]) return ALIAS_TO_BOOK_ID[raw];
    // Hantera ev. mellanslag eller bindestreck
    const compact = raw.replace(/[\s-]+/g, "_");
    if (ALIAS_TO_BOOK_ID[compact]) return ALIAS_TO_BOOK_ID[compact];
    return null;
  }

  function normalizeForMatch(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/\.pdf$/i, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function autoMatchFiles(fileNames) {
    const matched = {};
    const unmatched = [];
    const list = Array.isArray(fileNames) ? fileNames : [];

    for (const rawName of list) {
      const fileName = String(rawName || "").trim();
      if (!fileName || !/\.pdf$/i.test(fileName)) continue;
      const norm = normalizeForMatch(fileName);
      const compact = norm.replace(/\s+/g, "");

      let bestBookId = null;
      for (const book of KNOWN_BOOKS) {
        if (matched[book.bookId]) continue;
        // Matcha på nyckelord först (t.ex. "run and gun", "chrome flesh", "core rulebook")
        const hitKeyword = book.keywords.some(kw => {
          const kwNorm = normalizeForMatch(kw);
          return norm.includes(kwNorm) || compact.includes(kwNorm.replace(/\s+/g, ""));
        });
        if (hitKeyword) {
          bestBookId = book.bookId;
          break;
        }
        // Matcha exakt på kortkod som egen token (t.ex. "SR5.pdf", "RG.pdf", "CF.pdf")
        const tokens = norm.split(/\s+/);
        if (tokens.includes(book.code.toLowerCase()) && tokens.length <= 2) {
          bestBookId = book.bookId;
          break;
        }
      }

      if (bestBookId) {
        matched[bestBookId] = fileName;
      } else {
        unmatched.push(fileName);
      }
    }

    return { matched, unmatched };
  }

  function supportsDirectoryPicker() {
    return typeof window !== "undefined" && typeof window.showDirectoryPicker === "function";
  }

  function setBookMapping(bookKey, fileName, pageOffset) {
    const bookId = resolveBookId(bookKey);
    if (!bookId) return false;
    const cleanFile = String(fileName || "").trim();
    const offset = Number.isFinite(Number(pageOffset)) ? Math.trunc(Number(pageOffset)) : 0;
    if (!cleanFile) {
      delete state.mappings[bookId];
    } else {
      state.mappings[bookId] = { fileName: cleanFile, pageOffset: offset };
    }
    saveMappings();
    return true;
  }

  function getStatus() {
    const mappedCount = Object.keys(state.mappings).filter(id => state.mappings[id] && state.mappings[id].fileName).length;
    return {
      supportsDirectoryPicker: supportsDirectoryPicker(),
      folderName: state.folderName || "",
      hasHandle: Boolean(cachedDirHandle),
      fallbackFileCount: fallbackFileMap.size,
      discoveredFiles: discoveredFiles.slice(),
      mappedCount,
      totalBooks: KNOWN_BOOKS.length,
      mappings: JSON.parse(JSON.stringify(state.mappings))
    };
  }

  async function pickDirectory() {
    if (!supportsDirectoryPicker()) {
      return { ok: false, reason: "DIRECTORY_PICKER_UNSUPPORTED" };
    }
    try {
      const handle = await window.showDirectoryPicker({ mode: "read" });
      if (!handle) return { ok: false, reason: "USER_CANCELLED" };

      await saveDirectoryHandle(handle);
      const pdfNames = [];
      if (typeof handle.values === "function") {
        for await (const entry of handle.values()) {
          if (entry && entry.kind === "file" && /\.pdf$/i.test(entry.name)) {
            pdfNames.push(entry.name);
          }
        }
      }
      pdfNames.sort((a, b) => a.localeCompare(b));
      discoveredFiles = pdfNames;
      state.folderName = String(handle.name || "Selected PDF Folder");

      const { matched, unmatched } = autoMatchFiles(pdfNames);
      let matchedCount = 0;
      for (const [bookId, fileName] of Object.entries(matched)) {
        const existingOffset = state.mappings[bookId]?.pageOffset || 0;
        state.mappings[bookId] = { fileName, pageOffset: existingOffset };
        matchedCount += 1;
      }
      saveMappings();

      return {
        ok: true,
        folderName: state.folderName,
        fileCount: pdfNames.length,
        matchedCount,
        files: pdfNames,
        unmatched
      };
    } catch (err) {
      if (err && err.name === "AbortError") {
        return { ok: false, reason: "USER_CANCELLED" };
      }
      return { ok: false, reason: "PICKER_ERROR", message: String(err?.message || err) };
    }
  }

  function registerFallbackFiles(fileList) {
    const items = fileList ? Array.from(fileList) : [];
    const pdfNames = [];
    for (const f of items) {
      if (!f || !f.name || !/\.pdf$/i.test(f.name)) continue;
      fallbackFileMap.set(f.name, f);
      pdfNames.push(f.name);
    }
    pdfNames.sort((a, b) => a.localeCompare(b));
    const uniqueFiles = Array.from(new Set([...discoveredFiles, ...pdfNames])).sort((a, b) => a.localeCompare(b));
    discoveredFiles = uniqueFiles;
    if (!state.folderName && pdfNames.length > 0) {
      state.folderName = "Session File Picker (" + fallbackFileMap.size + " PDFs)";
    }

    const { matched, unmatched } = autoMatchFiles(pdfNames);
    let matchedCount = 0;
    for (const [bookId, fileName] of Object.entries(matched)) {
      const existingOffset = state.mappings[bookId]?.pageOffset || 0;
      state.mappings[bookId] = { fileName, pageOffset: existingOffset };
      matchedCount += 1;
    }
    saveMappings();

    return {
      ok: true,
      fileCount: pdfNames.length,
      matchedCount,
      files: pdfNames,
      unmatched
    };
  }

  async function clearAll() {
    fallbackFileMap.clear();
    discoveredFiles = [];
    for (const url of activeBlobUrls.values()) {
      try { URL.revokeObjectURL(url); } catch (_) {}
    }
    activeBlobUrls.clear();
    state = { schemaVersion: 1, folderName: "", mappings: {} };
    saveMappings();
    await saveDirectoryHandle(null);
    return { ok: true };
  }

  async function resolveLocalFile(fileName, bookId) {
    // 1. Kontrollera fallback-filer (<input type="file">) först
    if (fallbackFileMap.has(fileName)) {
      return { ok: true, file: fallbackFileMap.get(fileName) };
    }

    // 2. Hämta sparad FileSystemDirectoryHandle från minne eller IndexedDB
    const handle = await loadDirectoryHandle();
    if (!handle) {
      return { ok: false, reason: "NO_FOLDER_SELECTED", bookId };
    }

    // 3. Begär läsbehörighet endast när webbläsaren kräver det
    if (typeof handle.queryPermission === "function") {
      let perm = await handle.queryPermission({ mode: "read" });
      if (perm !== "granted" && typeof handle.requestPermission === "function") {
        perm = await handle.requestPermission({ mode: "read" });
      }
      if (perm !== "granted") {
        return { ok: false, reason: "PERMISSION_DENIED", bookId };
      }
    }

    // 4. Läs ut filen ur mappen (fail-closed om filen saknas)
    try {
      const fileHandle = await handle.getFileHandle(fileName);
      const file = await fileHandle.getFile();
      return { ok: true, file };
    } catch (err) {
      if (err && err.name === "NotFoundError") {
        return { ok: false, reason: "FILE_NOT_FOUND", bookId, fileName };
      }
      return { ok: false, reason: "FILE_READ_ERROR", bookId, fileName, message: String(err?.message || err) };
    }
  }

  async function openBookPage(bookKey, pageNumber) {
    const bookId = resolveBookId(bookKey);
    if (!bookId) {
      return { ok: false, reason: "UNKNOWN_BOOK", bookKey: String(bookKey || "") };
    }

    const parsedPage = parseInt(String(pageNumber ?? "").trim(), 10);
    if (!Number.isFinite(parsedPage) || parsedPage <= 0) {
      return { ok: false, reason: "INVALID_PAGE", pageNumber };
    }

    const mapping = state.mappings[bookId];
    if (!mapping || !mapping.fileName) {
      return { ok: false, reason: "BOOK_NOT_MAPPED", bookId };
    }

    const offset = Number.isFinite(Number(mapping.pageOffset)) ? Math.trunc(Number(mapping.pageOffset)) : 0;
    const targetPage = Math.max(1, parsedPage + offset);

    const fileRes = await resolveLocalFile(mapping.fileName, bookId);
    if (!fileRes.ok) {
      return fileRes;
    }

    // Frigör eventuell tidigare Blob-URL för samma bok innan ny skapas
    const prevUrl = activeBlobUrls.get(bookId);
    if (prevUrl) {
      try { URL.revokeObjectURL(prevUrl); } catch (_) {}
      activeBlobUrls.delete(bookId);
    }

    const blobUrl = URL.createObjectURL(fileRes.file);
    activeBlobUrls.set(bookId, blobUrl);
    const targetUrl = `${blobUrl}#page=${targetPage}`;

    if (typeof window !== "undefined" && typeof window.open === "function") {
      window.open(targetUrl, "_blank", "noopener");
    }

    return {
      ok: true,
      bookId,
      fileName: mapping.fileName,
      page: parsedPage,
      targetPage,
      url: targetUrl
    };
  }

  async function openFromCitation(bookKey, pageNumber) {
    const res = await openBookPage(bookKey, pageNumber);
    if (res.ok) return res;

    if (res.reason === "NO_FOLDER_SELECTED" || res.reason === "BOOK_NOT_MAPPED") {
      toast("Link your local PDF folder to open rulebook pages directly.", "info");
      openConfigModal(res.bookId || resolveBookId(bookKey) || "");
    } else if (res.reason === "PERMISSION_DENIED") {
      toast("Read permission to your local PDF folder was denied.", "error");
    } else if (res.reason === "FILE_NOT_FOUND") {
      toast(`PDF file "${res.fileName}" was not found in the linked folder.`, "error");
      openConfigModal(res.bookId || "");
    } else if (res.reason === "INVALID_PAGE") {
      toast("This entry does not have a valid page number.", "info");
    } else if (res.reason === "UNKNOWN_BOOK") {
      toast(`Unrecognized sourcebook code: ${res.bookKey}`, "info");
    }
    return res;
  }

  /**
   * Renderar en säker, klickbar sidhänvisning (t.ex. "SR5 p.178") som öppnar lokal PDF.
   * Faller tillbaka till en vanlig <span> om sidnumret saknas eller är "?".
   */
  function renderCitation(bookKey, pageNumber, options) {
    const opts = options || {};
    const badgeClass = opts.badgeClass || "md-badge-primary px-2 py-0.5 text-[11px] font-bold mono shrink-0";
    const safeBook = String(bookKey || "SR5").trim() || "SR5";
    const parsedPage = parseInt(String(pageNumber ?? "").trim(), 10);
    const displayLabel = opts.label || `${safeBook} p.${Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : (pageNumber || "?")}`;
    const bookId = resolveBookId(safeBook);

    if (!bookId || !Number.isFinite(parsedPage) || parsedPage <= 0) {
      return `<span class="${esc(badgeClass)}">${esc(displayLabel)}</span>`;
    }

    const jsBook = safeBook.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    const isMapped = Boolean(state.mappings[bookId] && state.mappings[bookId].fileName);
    const title = isMapped
      ? `Open ${BOOK_BY_ID[bookId].name} page ${parsedPage} in local PDF`
      : `Click to link local PDF for ${BOOK_BY_ID[bookId].name} (p.${parsedPage})`;

    return `<button type="button" onclick="SR5PdfDeepLink.openFromCitation('${jsBook}', ${parsedPage})" class="${esc(badgeClass)} cursor-pointer border-0 hover:underline" title="${esc(title)}">${esc(displayLabel)}</button>`;
  }

  // --- Konfigurationsmodal (Material 3, noll emojis, monokroma SVG:er) ---
  let modalFocusBookId = "";

  function closeConfigModal() {
    const el = document.getElementById(MODAL_ID);
    if (el) el.remove();
  }

  function handleModalPickFolder() {
    pickDirectory().then(res => {
      if (res.ok) {
        toast(`Linked folder "${res.folderName}" (${res.matchedCount}/${res.fileCount} PDFs auto-matched).`, "success");
      } else if (res.reason === "DIRECTORY_PICKER_UNSUPPORTED") {
        toast("Your browser does not support folder picking. Use Select Local PDFs instead.", "info");
      } else if (res.reason !== "USER_CANCELLED") {
        toast(`Could not open PDF folder: ${res.message || res.reason}`, "error");
      }
      renderConfigModal();
    });
  }

  function handleFallbackFileInput(inputEl) {
    if (!inputEl || !inputEl.files || inputEl.files.length === 0) return;
    const res = registerFallbackFiles(inputEl.files);
    toast(`Loaded ${res.fileCount} local PDF(s) (${res.matchedCount} auto-matched for this session).`, "success");
    inputEl.value = "";
    renderConfigModal();
  }

  function handleMappingChange(bookId, fileName, offsetVal) {
    setBookMapping(bookId, fileName, offsetVal);
    renderConfigModal();
  }

  function handleClearAll() {
    clearAll().then(() => {
      toast("Cleared local PDF folder handle and mappings.", "info");
      renderConfigModal();
    });
  }

  function openConfigModal(focusBookId) {
    modalFocusBookId = focusBookId || "";
    renderConfigModal();
  }

  function renderConfigModal() {
    if (typeof document === "undefined" || !document.body) return;
    let overlay = document.getElementById(MODAL_ID);
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = MODAL_ID;
      overlay.className = "fixed inset-0 z-50 flex items-center justify-center p-4";
      overlay.style.backgroundColor = "rgba(12, 14, 19, 0.78)";
      overlay.onclick = (e) => { if (e.target === overlay) closeConfigModal(); };
      document.body.appendChild(overlay);
    }

    const st = getStatus();
    const apiBadge = st.supportsDirectoryPicker
      ? '<span class="swn-status-tag swn-status-ok mono">FILE SYSTEM ACCESS API</span>'
      : '<span class="swn-status-tag swn-status-warn mono">FILE PICKER FALLBACK</span>';

    const fileOptionsHtml = (currentFile) => {
      const names = new Set(st.discoveredFiles);
      if (currentFile) names.add(currentFile);
      const sorted = Array.from(names).sort((a, b) => a.localeCompare(b));
      if (sorted.length === 0) return "";
      return sorted.map(n => `<option value="${esc(n)}" ${n === currentFile ? "selected" : ""}>${esc(n)}</option>`).join("");
    };

    overlay.innerHTML = `
      <div class="md-card w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden" style="background-color: var(--md-surface);">
        <div class="px-5 py-3.5 flex items-center justify-between gap-2 border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline block">LOCAL RULEBOOK LINKS // ZERO UPLOAD</span>
            <h3 class="md-title">Local PDF Rulebook Deep-Linking</h3>
          </div>
          <button type="button" onclick="SR5PdfDeepLink.closeConfigModal()" class="md-btn-outlined py-1 px-3 text-xs">Close (Esc)</button>
        </div>

        <div class="px-5 py-3 space-y-3 border-b md-divider" style="background-color: var(--md-surface-container-low);">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap items-center gap-2">
              ${apiBadge}
              <span class="md-badge-secondary px-2 py-0.5 mono font-bold">${st.mappedCount} / ${st.totalBooks} Mapped</span>
              ${st.folderName ? `<span class="mono opacity-80">Folder: <b>${esc(st.folderName)}</b></span>` : '<span class="mono opacity-70">No folder linked yet</span>'}
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              ${st.supportsDirectoryPicker ? `
                <button type="button" onclick="SR5PdfDeepLink.handleModalPickFolder()" class="md-btn-filled py-1.5 px-3 text-xs">Select Local PDF Folder</button>
              ` : ""}
              <label class="md-btn-tonal py-1.5 px-3 text-xs cursor-pointer">
                <span>${st.supportsDirectoryPicker ? "Pick Individual PDFs" : "Select Local PDFs"}</span>
                <input type="file" accept=".pdf,application/pdf" multiple onchange="SR5PdfDeepLink.handleFallbackFileInput(this)" class="hidden" />
              </label>
              <button type="button" onclick="SR5PdfDeepLink.handleClearAll()" class="md-btn-text py-1 px-2 text-xs">Reset</button>
            </div>
          </div>
          <div class="md-body-sm text-[11px] leading-relaxed">
            Your PDFs stay 100% on your device. Clicking any rule citation (e.g. <code>SR5 p.178</code>) opens your local PDF in a new tab via a temporary Blob URL (<code>#page=N</code>), bypassing browser <code>file:///</code> blocks. Set a <b>Page Offset</b> (e.g. <code>+2</code>) if your PDF includes unnumbered cover or TOC pages.
          </div>
        </div>

        <div class="flex-1 overflow-y-auto p-4 space-y-1.5">
          ${KNOWN_BOOKS.map(book => {
            const m = st.mappings[book.bookId] || { fileName: "", pageOffset: 0 };
            const isFocus = modalFocusBookId === book.bookId;
            const hasDiscovered = st.discoveredFiles.length > 0;
            const safeId = esc(book.bookId);
            return `
              <div class="md-card-inner px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs" style="${isFocus ? "outline: 1px solid var(--md-primary);" : ""}">
                <div class="min-w-0 sm:w-56 shrink-0 flex items-center gap-2">
                  <span class="md-badge-primary px-1.5 py-0.5 mono text-[10px] font-bold w-10 text-center shrink-0">${esc(book.code)}</span>
                  <span class="font-medium truncate" title="${esc(book.name)}">${esc(book.name)}</span>
                </div>
                <div class="flex-1 flex flex-wrap items-center gap-1.5">
                  ${hasDiscovered ? `
                    <select onchange="SR5PdfDeepLink.handleMappingChange('${safeId}', this.value, document.getElementById('pdf-off-${safeId}').value)" class="md-input flex-1 min-w-[160px] py-1 px-2 text-xs mono">
                      <option value="">-- Not mapped --</option>
                      ${fileOptionsHtml(m.fileName)}
                    </select>
                  ` : `
                    <input type="text" value="${esc(m.fileName)}" placeholder="${esc(book.code)}_Rulebook.pdf"
                      onchange="SR5PdfDeepLink.handleMappingChange('${safeId}', this.value, document.getElementById('pdf-off-${safeId}').value)"
                      class="md-input flex-1 min-w-[160px] py-1 px-2 text-xs mono" />
                  `}
                  <label class="flex items-center gap-1 mono text-[11px] shrink-0" title="PDF page offset (PDF page = printed page + offset)">
                    <span class="opacity-70">Offset</span>
                    <input id="pdf-off-${safeId}" type="number" value="${Number(m.pageOffset || 0)}" min="-50" max="50"
                      onchange="SR5PdfDeepLink.handleMappingChange('${safeId}', '${esc(m.fileName).replace(/'/g, "\\'")}', this.value)"
                      class="md-input w-14 py-1 px-1.5 text-xs mono text-center" />
                  </label>
                  <button type="button" ${m.fileName ? "" : "disabled"} onclick="SR5PdfDeepLink.openFromCitation('${esc(book.code)}', 1)" class="md-btn-outlined py-1 px-2 text-[11px] shrink-0" title="Test opening page 1">Test</button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeConfigModal();
    });
  }

  return {
    KNOWN_BOOKS,
    resolveBookId,
    autoMatchFiles,
    supportsDirectoryPicker,
    pickDirectory,
    registerFallbackFiles,
    setBookMapping,
    getStatus,
    clearAll,
    openBookPage,
    openFromCitation,
    renderCitation,
    openConfigModal,
    closeConfigModal,
    handleModalPickFolder,
    handleFallbackFileInput,
    handleMappingChange,
    handleClearAll
  };
})();
