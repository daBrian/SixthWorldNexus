/**
 * SIXTH WORLD NEXUS — SKIVA 1.3: INDEXEDDB OFFLINE STORAGE & BACKUP VAULT GUARD
 * Noll externa beroenden, 100 % offline (file:/// och https://).
 * Speglar en snabb synkron minnescache mot webbläsarens IndexedDB (hundratals MB)
 * med automatisk migrering från localStorage och säker fallback om IndexedDB saknas.
 */
window.SR5StorageDB = (function() {
  const DB_NAME = "SWN_OfflineVault";
  const DB_VERSION = 1;
  const STORE_NAME = "kv";
  const MIGRATION_KEY = "swn_idb_migrated_v1";
  const VAULT_GUARD_KEY = "swn_vault_guard_v1";
  const AUTO_BACKUP_KEY = "chummernext_autobackup_v1";
  const PRE_UPGRADE_BACKUP_KEY = "swn_pre_upgrade_backup_v1";
  const DATA_VERSION_KEY = "swn_data_version_v1";
  const CURRENT_DATA_VERSION = "2.1.0";
  const DAY_MS = 24 * 60 * 60 * 1000;
  const OVERDUE_DAYS = 7;
  const OVERDUE_MS = OVERDUE_DAYS * DAY_MS;

  /** @type {Map<string, string>} */
  const cache = new Map();
  /** @type {IDBDatabase | null} */
  let db = null;
  let mode = "initializing"; // "initializing" | "indexeddb" | "localstorage_fallback"
  let ready = false;
  let migrated = false;
  /** @type {Promise<any> | null} */
  let initPromise = null;
  /** @type {Set<Promise<any>>} */
  const pendingWrites = new Set();
  /** @type {Array<(status: any) => void>} */
  const readyListeners = [];
  let mountedBannerEl = null;

  function isManagedKey(k) {
    return typeof k === "string" && (k.startsWith("swn_") || k.startsWith("chummernext_")) && k !== AUTO_BACKUP_KEY;
  }

  function safeLocalGet(key) {
    try {
      return typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;
    } catch (_) {
      return null;
    }
  }

  function safeLocalSet(key, value) {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(key, value);
        return true;
      }
    } catch (_) {
      // localStorage 5 MB-gräns nådd; IndexedDB tar över utan avbrott
    }
    return false;
  }

  function safeLocalRemove(key) {
    try {
      if (typeof localStorage !== "undefined") localStorage.removeItem(key);
    } catch (_) {}
  }

  function safeLocalKeys() {
    const out = [];
    try {
      if (typeof localStorage === "undefined") return out;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k) out.push(k);
      }
    } catch (_) {}
    return out;
  }

  function trackWrite(promise) {
    pendingWrites.add(promise);
    const cleanup = () => pendingWrites.delete(promise);
    promise.then(cleanup, cleanup);
    return promise;
  }

  function openDatabase() {
    return new Promise((resolve, reject) => {
      const idbFactory = (typeof indexedDB !== "undefined" && indexedDB) || (typeof window !== "undefined" && window.indexedDB);
      if (!idbFactory || typeof idbFactory.open !== "function") {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      let req;
      try {
        req = idbFactory.open(DB_NAME, DB_VERSION);
      } catch (err) {
        reject(err);
        return;
      }
      req.onupgradeneeded = (ev) => {
        const database = ev.target.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME, { keyPath: "key" });
        }
      };
      req.onsuccess = (ev) => resolve(ev.target.result);
      req.onerror = (ev) => reject(ev.target?.error || new Error("IndexedDB open failed"));
    });
  }

  function idbGetRecord(key) {
    if (!db) return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  function idbGetAllRecords() {
    if (!db) return Promise.resolve([]);
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([]);
      } catch (_) {
        resolve([]);
      }
    });
  }

  function idbPutRecord(key, value) {
    if (!db) return Promise.resolve(false);
    return trackWrite(new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const req = tx.objectStore(STORE_NAME).put({
          key,
          value,
          updatedAt: Date.now()
        });
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    }));
  }

  function idbDeleteRecord(key) {
    if (!db) return Promise.resolve(false);
    return trackWrite(new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const req = tx.objectStore(STORE_NAME).delete(key);
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    }));
  }

  function idbClearAll() {
    if (!db) return Promise.resolve(false);
    return trackWrite(new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const req = tx.objectStore(STORE_NAME).clear();
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    }));
  }

  /**
   * Migrerar befintliga swn_* och chummernext_* nycklar från localStorage till IndexedDB en gång.
   */
  function capturePreUpgradeSnapshot(reason, fromVersion, toVersion) {
    const data = {};
    let keyCount = 0;
    const seen = new Set();
    for (const [k, v] of cache.entries()) {
      if (k === PRE_UPGRADE_BACKUP_KEY || !isManagedKey(k) || typeof v !== "string") continue;
      data[k] = v;
      seen.add(k);
      keyCount++;
    }
    try {
      for (const k of safeLocalKeys()) {
        if (!k || k === PRE_UPGRADE_BACKUP_KEY || seen.has(k) || !isManagedKey(k)) continue;
        const v = safeLocalGet(k);
        if (typeof v === "string") {
          data[k] = v;
          seen.add(k);
          keyCount++;
        }
      }
    } catch (_) {}
    if (keyCount === 0) return null;
    const snap = {
      format: "SixthWorldNexus.PreUpgradeSnapshot.v1",
      capturedAt: new Date().toISOString(),
      reason: String(reason || "schema_upgrade"),
      fromVersion: String(fromVersion || "unknown"),
      toVersion: String(toVersion || CURRENT_DATA_VERSION),
      keyCount,
      data
    };
    setSync(PRE_UPGRADE_BACKUP_KEY, JSON.stringify(snap));
    return snap;
  }

  function getPreUpgradeSnapshotInfo() {
    const raw = getSync(PRE_UPGRADE_BACKUP_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || !parsed.data || typeof parsed.data !== "object") return null;
      return {
        available: true,
        capturedAt: parsed.capturedAt || "",
        reason: parsed.reason || "schema_upgrade",
        fromVersion: parsed.fromVersion || "unknown",
        toVersion: parsed.toVersion || CURRENT_DATA_VERSION,
        keyCount: Number(parsed.keyCount || Object.keys(parsed.data).length)
      };
    } catch (_) {
      return null;
    }
  }

  function restorePreUpgradeSnapshot() {
    const raw = getSync(PRE_UPGRADE_BACKUP_KEY);
    if (!raw) return { ok: false, error: "No pre-upgrade safety snapshot found." };
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || !parsed.data || typeof parsed.data !== "object") {
        return { ok: false, error: "Pre-upgrade snapshot is malformed." };
      }
      let restoredCount = 0;
      for (const [k, v] of Object.entries(parsed.data)) {
        if (k === PRE_UPGRADE_BACKUP_KEY || !isManagedKey(k) || typeof v !== "string") continue;
        setSync(k, v);
        restoredCount++;
      }
      return {
        ok: true,
        restoredCount,
        capturedAt: parsed.capturedAt || "",
        reason: parsed.reason || "schema_upgrade",
        fromVersion: parsed.fromVersion || "unknown"
      };
    } catch (e) {
      return { ok: false, error: e?.message || "Failed to parse pre-upgrade snapshot." };
    }
  }

  function ensureUpgradeSafetySnapshot(targetVersion) {
    const target = String(targetVersion || CURRENT_DATA_VERSION);
    const prev = getSync(DATA_VERSION_KEY);
    if (prev === target) return null;
    const hasExisting = keysSync().some((k) => k !== DATA_VERSION_KEY && k !== PRE_UPGRADE_BACKUP_KEY && k !== MIGRATION_KEY);
    let snap = null;
    if (hasExisting) {
      snap = capturePreUpgradeSnapshot("auto_pre_upgrade", prev || "pre-2.1", target);
    }
    setSync(DATA_VERSION_KEY, target);
    return snap;
  }

  async function migrateFromLocalStorage() {
    if (!db) return 0;
    const already = cache.has(MIGRATION_KEY) || Boolean(await idbGetRecord(MIGRATION_KEY));
    if (already) {
      migrated = true;
      return 0;
    }

    const lsKeys = safeLocalKeys().filter(isManagedKey);
    let copied = 0;
    for (const k of lsKeys) {
      if (cache.has(k)) continue;
      const val = safeLocalGet(k);
      if (val !== null && val !== undefined) {
        cache.set(k, val);
        await idbPutRecord(k, val);
        copied += 1;
      }
    }

    const marker = JSON.stringify({ migratedAt: new Date().toISOString(), count: copied, version: 1 });
    cache.set(MIGRATION_KEY, marker);
    await idbPutRecord(MIGRATION_KEY, marker);
    migrated = true;
    return copied;
  }

  /**
   * Initierar IndexedDB, laddar lagrade poster till minnescachen och migrerar localStorage.
   */
  function init() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      try {
        db = await openDatabase();
        mode = "indexeddb";
        const records = await idbGetAllRecords();
        for (const rec of records) {
          if (rec && typeof rec.key === "string" && rec.value !== undefined) {
            cache.set(rec.key, String(rec.value));
          }
        }
        await migrateFromLocalStorage();
      } catch (_) {
        db = null;
        mode = "localstorage_fallback";
        // Populera cachen från localStorage i fallback-läge
        for (const k of safeLocalKeys()) {
          if (isManagedKey(k) && !cache.has(k)) {
            const v = safeLocalGet(k);
            if (v !== null) cache.set(k, v);
          }
        }
      }
      ready = true;
      try { ensureUpgradeSafetySnapshot(CURRENT_DATA_VERSION); } catch (_) {}
      const status = getStatus();
      readyListeners.forEach((fn) => {
        try { fn(status); } catch (_) {}
      });
      refreshBanner();
      return status;
    })();
    return initPromise;
  }

  function onReady(fn) {
    if (typeof fn !== "function") return;
    if (ready) {
      try { fn(getStatus()); } catch (_) {}
    } else {
      readyListeners.push(fn);
    }
  }

  function getSync(key) {
    if (cache.has(key)) return cache.get(key);
    const val = safeLocalGet(key);
    if (val !== null) cache.set(key, val);
    return val;
  }

  /**
   * Skriver synkront till minnescache + localStorage (best-effort) och köar asynkron IndexedDB-skrivning.
   * Returnerar true om datan lagrades i antingen IndexedDB eller localStorage.
   */
  function setSync(key, value) {
    const strVal = typeof value === "string" ? value : JSON.stringify(value);
    cache.set(key, strVal);
    const lsOk = safeLocalSet(key, strVal);
    if (db) {
      idbPutRecord(key, strVal);
      return true;
    }
    return lsOk || mode === "indexeddb";
  }

  function removeSync(key) {
    cache.delete(key);
    safeLocalRemove(key);
    if (db) idbDeleteRecord(key);
  }

  function keysSync() {
    const out = new Set();
    for (const k of cache.keys()) {
      if (isManagedKey(k)) out.add(k);
    }
    for (const k of safeLocalKeys()) {
      if (isManagedKey(k)) out.add(k);
    }
    return Array.from(out);
  }

  async function get(key) {
    if (!ready && initPromise) await initPromise;
    if (db) {
      const rec = await idbGetRecord(key);
      if (rec && rec.value !== undefined) {
        const val = String(rec.value);
        cache.set(key, val);
        return val;
      }
      return null;
    }
    return getSync(key);
  }

  async function set(key, value) {
    if (!ready && initPromise) await initPromise;
    const strVal = typeof value === "string" ? value : JSON.stringify(value);
    cache.set(key, strVal);
    safeLocalSet(key, strVal);
    if (db) {
      await idbPutRecord(key, strVal);
    }
    return true;
  }

  async function remove(key) {
    if (!ready && initPromise) await initPromise;
    cache.delete(key);
    safeLocalRemove(key);
    if (db) {
      await idbDeleteRecord(key);
    }
    return true;
  }

  async function keys() {
    if (!ready && initPromise) await initPromise;
    if (db) {
      const records = await idbGetAllRecords();
      return records.map((r) => r.key).filter(isManagedKey);
    }
    return keysSync();
  }

  async function getAll() {
    if (!ready && initPromise) await initPromise;
    /** @type {Record<string, string>} */
    const out = {};
    for (const k of keysSync()) {
      const v = getSync(k);
      if (v !== null && v !== undefined) out[k] = v;
    }
    return out;
  }

  async function clear() {
    if (!ready && initPromise) await initPromise;
    for (const k of keysSync()) {
      safeLocalRemove(k);
    }
    cache.clear();
    if (db) await idbClearAll();
  }

  async function flush() {
    if (pendingWrites.size === 0) return;
    await Promise.allSettled(Array.from(pendingWrites));
  }

  function estimateBytes() {
    let total = 0;
    for (const [k, v] of cache.entries()) {
      total += (k.length + String(v || "").length) * 2;
    }
    return total;
  }

  function getStatus() {
    return {
      mode,
      ready,
      migrated,
      keyCount: keysSync().length,
      estimatedBytes: estimateBytes()
    };
  }

  async function exportVault() {
    const entries = await getAll();
    return {
      format: "SixthWorldNexus.StorageVault.v1",
      exportedAt: new Date().toISOString(),
      mode,
      entries
    };
  }

  async function importVault(entries) {
    if (!entries || typeof entries !== "object") return 0;
    let count = 0;
    for (const [k, v] of Object.entries(entries)) {
      if (isManagedKey(k) && v !== null && v !== undefined) {
        await set(k, typeof v === "string" ? v : JSON.stringify(v));
        count += 1;
      }
    }
    return count;
  }

  // =========================================================================
  // BACKUP VAULT GUARD (>7 DAGAR UTAN .JSON-EXPORT)
  // =========================================================================
  function readVaultGuardMeta(nowMs) {
    const now = typeof nowMs === "number" ? nowMs : Date.now();
    const raw = getSync(VAULT_GUARD_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return {
            lastExportTimestamp: typeof parsed.lastExportTimestamp === "number" ? parsed.lastExportTimestamp : null,
            firstSeenTimestamp: typeof parsed.firstSeenTimestamp === "number" ? parsed.firstSeenTimestamp : now,
            snoozedUntil: typeof parsed.snoozedUntil === "number" ? parsed.snoozedUntil : null
          };
        }
      } catch (_) {}
    }
    const fresh = {
      lastExportTimestamp: null,
      firstSeenTimestamp: now,
      snoozedUntil: null
    };
    setSync(VAULT_GUARD_KEY, JSON.stringify(fresh));
    return fresh;
  }

  function writeVaultGuardMeta(meta) {
    setSync(VAULT_GUARD_KEY, JSON.stringify(meta));
  }

  function recordBackupExport(nowMs) {
    const now = typeof nowMs === "number" ? nowMs : Date.now();
    const meta = readVaultGuardMeta(now);
    meta.lastExportTimestamp = now;
    meta.snoozedUntil = null;
    writeVaultGuardMeta(meta);
    refreshBanner(now);
    return meta;
  }

  function snoozeBackupReminder(days, nowMs) {
    const now = typeof nowMs === "number" ? nowMs : Date.now();
    const snoozeDays = Math.max(1, Number(days || 3));
    const meta = readVaultGuardMeta(now);
    meta.snoozedUntil = now + snoozeDays * DAY_MS;
    writeVaultGuardMeta(meta);
    refreshBanner(now);
    return meta;
  }

  function getBackupStatus(nowMs) {
    const now = typeof nowMs === "number" ? nowMs : Date.now();
    const meta = readVaultGuardMeta(now);
    const baseline = meta.lastExportTimestamp !== null ? meta.lastExportTimestamp : meta.firstSeenTimestamp;
    const elapsedMs = Math.max(0, now - baseline);
    const daysSinceBackup = Math.floor(elapsedMs / DAY_MS);
    const overdue = elapsedMs >= OVERDUE_MS;
    const snoozed = Boolean(meta.snoozedUntil !== null && now < meta.snoozedUntil);
    return {
      overdue,
      snoozed,
      shouldShowBanner: overdue && !snoozed,
      daysSinceBackup,
      lastExportTimestamp: meta.lastExportTimestamp,
      neverExported: meta.lastExportTimestamp === null
    };
  }

  function renderBannerHtml(nowMs) {
    const st = getBackupStatus(nowMs);
    if (!st.shouldShowBanner) return "";
    const msg = st.neverExported
      ? `Offline Backup Reminder: ${st.daysSinceBackup} days since first save with no .json vault backup exported.`
      : `Offline Backup Reminder: ${st.daysSinceBackup} days since your last .json campaign vault export.`;
    return `
      <div id="swn-vault-guard-banner" role="status" class="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b md-divider text-xs"
           style="background-color: var(--md-surface-container-high); border-left: 3px solid var(--md-tertiary);">
        <div class="flex items-center gap-2 min-w-0">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" class="shrink-0" style="color: var(--md-tertiary);" aria-hidden="true">
            <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z"/>
          </svg>
          <span class="truncate">${msg}</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="window.SR5SyncBackup && SR5SyncBackup.exportFullCampaignBackup()" class="md-btn-tonal py-1 px-2.5 text-xs">Export Backup (.json)</button>
          <button type="button" onclick="window.SR5StorageDB && SR5StorageDB.snoozeBackupReminder(3)" class="md-btn-text py-1 px-2 text-xs">Remind in 3d</button>
        </div>
      </div>
    `;
  }

  function mountBanner(containerEl, nowMs) {
    const target = containerEl || (typeof document !== "undefined" ? document.getElementById("swn-vault-guard-slot") : null);
    if (!target) return false;
    mountedBannerEl = target;
    target.innerHTML = renderBannerHtml(nowMs);
    return true;
  }

  function refreshBanner(nowMs) {
    if (mountedBannerEl) {
      mountedBannerEl.innerHTML = renderBannerHtml(nowMs);
    } else if (typeof document !== "undefined") {
      const slot = document.getElementById("swn-vault-guard-slot");
      if (slot) {
        mountedBannerEl = slot;
        slot.innerHTML = renderBannerHtml(nowMs);
      }
    }
  }

  return {
    DB_NAME,
    OVERDUE_DAYS,
    isManagedKey,
    init,
    onReady,
    get,
    set,
    remove,
    keys,
    getAll,
    clear,
    flush,
    getSync,
    setSync,
    removeSync,
    getItem: getSync,
    setItem: setSync,
    removeItem: removeSync,
    keysSync,
    getStatus,
    exportVault,
    importVault,
    capturePreUpgradeSnapshot,
    getPreUpgradeSnapshotInfo,
    restorePreUpgradeSnapshot,
    ensureUpgradeSafetySnapshot,
    recordBackupExport,
    snoozeBackupReminder,
    getBackupStatus,
    renderBannerHtml,
    mountBanner,
    refreshBanner
  };
})();
