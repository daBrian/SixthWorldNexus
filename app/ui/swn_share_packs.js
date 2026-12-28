/**
 * SIXTH WORLD NEXUS UI - SKIVA 1.4: SINGLE-RUNNER (.swn.json) & CAMPAIGN PACK (.swn-pack.json)
 * Versionerade (schemaVersion: 2) och fail-closed delningskuvert med kanoniska SWN-ID:n.
 * - Single Runner (.swn.json): exporterar och slår ihop en enskild rollperson i rostern utan att skriva över andra.
 * - Campaign Pack (.swn-pack.json): paketerar husregler, konfliktval, homebrew-föremål och anpassade fraktioner,
 *   och tillämpar dem i ett klick med direkt ombyggnad av V2-regelmotorn.
 * 100% offline (file:/// + GitHub Pages), noll externa beroenden.
 */
window.SR5SharePacks = (function() {
  const SCHEMA_VERSION = 2;
  const APP_VERSION = "2.7.0";
  const ID_SYSTEM = "swn-canonical";
  const RUNNER_FORMAT = "SixthWorldNexus.Runner.v2";
  const CAMPAIGN_PACK_FORMAT = "SixthWorldNexus.CampaignPack.v2";

  const RULES_STORAGE_KEY = "chummernext_campaign_rules_v1";
  const CUSTOM_ITEMS_STORAGE_KEY = "chummernext_custom_items_v1";
  const CUSTOM_FACTIONS_STORAGE_KEY = "swn_custom_factions_v1";
  const CONTACTS_STORAGE_KEY = "chummernext_campaign_contacts_v1";

  let importSeq = 0;
  let lastImportReport = null;

  function storageGet(key) {
    try {
      if (window.SR5StorageDB && typeof window.SR5StorageDB.getSync === "function") {
        return window.SR5StorageDB.getSync(key);
      }
      return localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      if (window.SR5StorageDB && typeof window.SR5StorageDB.setSync === "function") {
        window.SR5StorageDB.setSync(key, value);
        return;
      }
      localStorage.setItem(key, value);
    } catch (_) {}
  }

  function safeJsonParse(rawText) {
    if (typeof rawText === "string") {
      try {
        return JSON.parse(rawText);
      } catch (err) {
        throw new Error("Invalid JSON file: " + (err?.message || "parse error"));
      }
    }
    if (rawText && typeof rawText === "object") {
      return JSON.parse(JSON.stringify(rawText));
    }
    throw new Error("Invalid JSON payload: expected JSON string or object.");
  }

  function slugify(name, fallback) {
    const clean = String(name || fallback || "export")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
    return clean || String(fallback || "export");
  }

  function triggerJsonDownload(payloadObj, filename) {
    if (typeof document === "undefined" || typeof Blob === "undefined" || typeof URL === "undefined") return;
    const blob = new Blob([JSON.stringify(payloadObj, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function showNotice(message, isError) {
    if (typeof document === "undefined" || !document.body) return;
    let el = document.getElementById("swn-share-pack-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "swn-share-pack-toast";
      el.className = "fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 text-xs font-medium shadow-lg";
      el.style.borderRadius = "8px";
      document.body.appendChild(el);
    }
    el.style.backgroundColor = isError ? "var(--md-error-container, #4b1d1d)" : "var(--md-surface-container-high, #222631)";
    el.style.color = isError ? "var(--md-on-error-container, #ffb4ab)" : "var(--md-on-surface, #e2e4ea)";
    el.style.border = isError ? "1px solid var(--md-error, #ffb4ab)" : "1px solid var(--md-primary, #7ad4e6)";
    el.textContent = String(message || "");
    el.style.display = "block";
    clearTimeout(el._hideTimer);
    el._hideTimer = setTimeout(() => {
      if (el) el.style.display = "none";
    }, 5200);
  }

  /**
   * Bygger ett strikt schemaVersion: 2 kuvert för en enskild rollperson (.swn.json).
   */
  function buildRunnerEnvelope(charObj) {
    if (!charObj || typeof charObj !== "object" || Array.isArray(charObj)) {
      throw new Error("Cannot export runner: invalid character object.");
    }
    const migrated = window.SR5Schema?.migrateCharacterState
      ? window.SR5Schema.migrateCharacterState(JSON.parse(JSON.stringify(charObj)))
      : JSON.parse(JSON.stringify(charObj));

    if (!migrated.metatype || typeof migrated.metatype !== "string") {
      throw new Error("Cannot export runner: character is missing a valid metatype.");
    }
    if (!migrated.uid) {
      migrated.uid = "runner_" + Date.now() + "_" + (++importSeq);
    }

    return {
      format: RUNNER_FORMAT,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      appVersion: APP_VERSION,
      idSystem: ID_SYSTEM,
      summary: {
        uid: migrated.uid,
        name: migrated.name || "Unnamed Runner",
        metatype: migrated.metatype,
        talent: migrated.selectedTalent || "Mundane",
        careerMode: Boolean(migrated.careerMode)
      },
      character: migrated
    };
  }

  /**
   * Validerar och parsar en .swn.json-fil (eller bakåtkompatibel .json) med fail-closed-semantik.
   */
  function parseRunnerEnvelope(rawJsonOrObj) {
    const parsed = safeJsonParse(rawJsonOrObj);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid runner file: root must be a JSON object.");
    }

    // Fail-closed: avvisa Campaign Pack som råkat laddas i runner-importen
    if (parsed.format === CAMPAIGN_PACK_FORMAT || parsed.format === "SixthWorldNexus.CampaignRules.v1") {
      throw new Error("This file is a Campaign Pack (.swn-pack.json), not a single runner (.swn.json). Import it under World Overview -> House Rules.");
    }

    let charObj = null;
    let legacy = false;
    let schemaVersion = SCHEMA_VERSION;
    let format = RUNNER_FORMAT;

    if (parsed.format === RUNNER_FORMAT) {
      const ver = Number(parsed.schemaVersion);
      if (!Number.isInteger(ver) || ver < 1 || ver > SCHEMA_VERSION) {
        throw new Error(`Unsupported runner schemaVersion: ${parsed.schemaVersion} (max supported: ${SCHEMA_VERSION}).`);
      }
      if (!parsed.character || typeof parsed.character !== "object" || Array.isArray(parsed.character)) {
        throw new Error("Invalid runner envelope: missing 'character' object.");
      }
      charObj = parsed.character;
      schemaVersion = ver;
      legacy = false;
    } else if (parsed.character && typeof parsed.character === "object" && !Array.isArray(parsed.character)) {
      // Bakåtkompatibel SixthWorldNexus.v4 eller tidigare export
      charObj = parsed.character;
      format = String(parsed.format || "legacy");
      schemaVersion = Number(parsed.schemaVersion || 1);
      legacy = true;
    } else if (typeof parsed.metatype === "string" && parsed.metatype.trim()) {
      // Rått karaktärsobjekt utan kuvert
      charObj = parsed;
      format = "raw";
      schemaVersion = Number(parsed.schemaVersion || 1);
      legacy = true;
    } else {
      throw new Error("Invalid runner file: missing character metatype.");
    }

    if (!charObj.metatype || typeof charObj.metatype !== "string" || !charObj.metatype.trim()) {
      throw new Error("Invalid runner file: character is missing a valid metatype.");
    }

    const migrated = window.SR5Schema?.migrateCharacterState
      ? window.SR5Schema.migrateCharacterState(JSON.parse(JSON.stringify(charObj)))
      : JSON.parse(JSON.stringify(charObj));

    if (!migrated.uid) {
      migrated.uid = "import_" + Date.now() + "_" + (++importSeq);
    }

    return {
      ok: true,
      format,
      schemaVersion,
      legacy,
      character: migrated
    };
  }

  /**
   * Slår ihop en enskild rollperson i AppStore.roster utan att skriva över övriga karaktärer.
   */
  function importRunnerIntoRoster(rawJsonOrObj, opts) {
    const options = opts || {};
    const parsed = parseRunnerEnvelope(rawJsonOrObj);
    const charObj = parsed.character;
    const overwrite = options.conflictPolicy === "overwrite";
    const activate = options.activate !== false;

    if (!window.AppStore || typeof window.AppStore.mergeRunnerIntoRoster !== "function") {
      throw new Error("AppStore.mergeRunnerIntoRoster is not available.");
    }

    const merged = window.AppStore.mergeRunnerIntoRoster(charObj, { overwrite, activate });
    return {
      ok: true,
      legacy: parsed.legacy,
      uid: merged.uid,
      name: merged.name,
      renamed: Boolean(merged.renamed),
      replaced: Boolean(merged.replaced),
      rosterCount: Number(merged.rosterCount || 0)
    };
  }

  /**
   * Läser anpassade fraktioner ur lagring (stöder objekt-karta eller lista).
   */
  function getCustomFactions() {
    const raw = storageGet(CUSTOM_FACTIONS_STORAGE_KEY);
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === "object" && !Array.isArray(parsed)) ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  /**
   * Bygger ett strikt schemaVersion: 2 Campaign Pack-kuvert (.swn-pack.json).
   */
  function buildCampaignPackEnvelope(opts) {
    const options = opts || {};

    let campaignRules = options.campaignRules;
    if (!campaignRules) {
      if (window.SR5CampaignRules && typeof window.SR5CampaignRules.getRules === "function") {
        campaignRules = JSON.parse(JSON.stringify(window.SR5CampaignRules.getRules()));
      } else {
        const rawRules = storageGet(RULES_STORAGE_KEY);
        campaignRules = rawRules ? JSON.parse(rawRules) : {};
      }
    } else {
      campaignRules = JSON.parse(JSON.stringify(campaignRules));
    }

    let customItems = options.customItems;
    if (!Array.isArray(customItems)) {
      if (window.SR5CustomItemBuilder && typeof window.SR5CustomItemBuilder.getItems === "function") {
        customItems = JSON.parse(JSON.stringify(window.SR5CustomItemBuilder.getItems()));
      } else {
        const rawItems = storageGet(CUSTOM_ITEMS_STORAGE_KEY);
        const parsedItems = rawItems ? JSON.parse(rawItems) : [];
        customItems = Array.isArray(parsedItems) ? parsedItems : [];
      }
    } else {
      customItems = JSON.parse(JSON.stringify(customItems));
    }

    let customFactions = options.customFactions;
    if (!customFactions || typeof customFactions !== "object" || Array.isArray(customFactions)) {
      customFactions = getCustomFactions();
    } else {
      customFactions = JSON.parse(JSON.stringify(customFactions));
    }

    let sharedContacts = options.sharedContacts;
    if (!Array.isArray(sharedContacts)) {
      const rawContacts = storageGet(CONTACTS_STORAGE_KEY);
      try {
        const parsedContacts = rawContacts ? JSON.parse(rawContacts) : null;
        sharedContacts = Array.isArray(parsedContacts?.sharedContacts) ? parsedContacts.sharedContacts : [];
      } catch (_) {
        sharedContacts = [];
      }
    } else {
      sharedContacts = JSON.parse(JSON.stringify(sharedContacts));
    }

    const packName = String(options.packName || campaignRules?.campaignName || "Sixth World Nexus Campaign Pack").trim();
    const description = String(options.description ?? campaignRules?.notes ?? "").trim();

    return {
      format: CAMPAIGN_PACK_FORMAT,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      appVersion: APP_VERSION,
      idSystem: ID_SYSTEM,
      packName,
      description,
      payload: {
        campaignRules: campaignRules || {},
        customItems,
        customFactions,
        sharedContacts
      }
    };
  }

  /**
   * Validerar och parsar ett Campaign Pack (.swn-pack.json) eller legacy campaign_rules.json.
   */
  function parseCampaignPackEnvelope(rawJsonOrObj) {
    const parsed = safeJsonParse(rawJsonOrObj);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid Campaign Pack: root must be a JSON object.");
    }

    // Fail-closed: avvisa runner-fil som råkat laddas i Campaign Pack-importen
    if (parsed.format === RUNNER_FORMAT || parsed.format === "SixthWorldNexus.v4" || (parsed.character && !parsed.payload)) {
      throw new Error("This file is a Runner file (.swn.json), not a Campaign Pack (.swn-pack.json). Import it from Dashboard -> Roster.");
    }

    if (parsed.format === CAMPAIGN_PACK_FORMAT) {
      const ver = Number(parsed.schemaVersion);
      if (!Number.isInteger(ver) || ver < 1 || ver > SCHEMA_VERSION) {
        throw new Error(`Unsupported Campaign Pack schemaVersion: ${parsed.schemaVersion} (max supported: ${SCHEMA_VERSION}).`);
      }
      if (!parsed.payload || typeof parsed.payload !== "object" || Array.isArray(parsed.payload)) {
        throw new Error("Invalid Campaign Pack: missing 'payload' object.");
      }
      const pl = parsed.payload;
      if (pl.campaignRules != null && (typeof pl.campaignRules !== "object" || Array.isArray(pl.campaignRules))) {
        throw new Error("Invalid Campaign Pack: 'payload.campaignRules' must be an object.");
      }
      if (pl.customItems != null && !Array.isArray(pl.customItems)) {
        throw new Error("Invalid Campaign Pack: 'payload.customItems' must be an array.");
      }
      if (pl.customFactions != null && (typeof pl.customFactions !== "object" || Array.isArray(pl.customFactions))) {
        throw new Error("Invalid Campaign Pack: 'payload.customFactions' must be an object map.");
      }
      if (pl.sharedContacts != null && !Array.isArray(pl.sharedContacts)) {
        throw new Error("Invalid Campaign Pack: 'payload.sharedContacts' must be an array.");
      }

      return {
        ok: true,
        format: CAMPAIGN_PACK_FORMAT,
        schemaVersion: ver,
        legacy: false,
        packName: String(parsed.packName || pl.campaignRules?.campaignName || "Imported Campaign Pack"),
        description: String(parsed.description || ""),
        payload: {
          campaignRules: pl.campaignRules || null,
          customItems: Array.isArray(pl.customItems) ? pl.customItems : [],
          customFactions: (pl.customFactions && typeof pl.customFactions === "object") ? pl.customFactions : {},
          sharedContacts: Array.isArray(pl.sharedContacts) ? pl.sharedContacts : []
        }
      };
    }

    // Bakåtkompatibel legacy campaign_rules.json (SixthWorldNexus.CampaignRules.v1)
    if (parsed.format === "SixthWorldNexus.CampaignRules.v1" || parsed.houseRules || parsed.conflictSelections) {
      return {
        ok: true,
        format: String(parsed.format || "SixthWorldNexus.CampaignRules.v1"),
        schemaVersion: Number(parsed.schemaVersion || 1),
        legacy: true,
        packName: String(parsed.campaignName || "Imported Campaign Rules"),
        description: String(parsed.notes || ""),
        payload: {
          campaignRules: parsed,
          customItems: [],
          customFactions: {},
          sharedContacts: []
        }
      };
    }

    throw new Error("Unrecognized Campaign Pack format. Expected SixthWorldNexus.CampaignPack.v2 (.swn-pack.json).");
  }

  /**
   * Tillämpar ett Campaign Pack i ett klick: regler, konfliktval, homebrew, fraktioner och V2-motorns profil.
   */
  function applyCampaignPack(rawJsonOrObj) {
    const parsed = parseCampaignPackEnvelope(rawJsonOrObj);
    const pl = parsed.payload;

    const report = {
      packName: parsed.packName,
      format: parsed.format,
      schemaVersion: parsed.schemaVersion,
      legacy: parsed.legacy,
      applied: [],
      remapped: [],
      missing: [],
      ignored: []
    };

    if (parsed.legacy) {
      report.remapped.push(`Legacy ${parsed.format} envelope remapped to CampaignPack v${SCHEMA_VERSION}.`);
    }

    // Rapportera okända toppnivånycklar i payloaden som ignoreras (fail-transparent)
    const rawObj = typeof rawJsonOrObj === "string" ? (() => { try { return JSON.parse(rawJsonOrObj); } catch (_) { return null; } })() : rawJsonOrObj;
    const rawPl = (rawObj && typeof rawObj === "object" && rawObj.payload && typeof rawObj.payload === "object") ? rawObj.payload : null;
    if (rawPl) {
      const knownPayloadKeys = new Set(["campaignRules", "customItems", "customFactions", "sharedContacts"]);
      for (const k of Object.keys(rawPl)) {
        if (!knownPayloadKeys.has(k)) {
          report.ignored.push(`Unknown payload section "${k}" ignored.`);
        }
      }
    }

    let rulesApplied = false;
    let engineRebuilt = false;

    if (pl.campaignRules && typeof pl.campaignRules === "object") {
      // Kontrollera om konfliktval refererar okända conflict-id:n mot nuvarande regelgraf
      const baseProf = window.SR5Calculator?.getDefaultProfile?.() || null;
      const knownConflicts = baseProf?.conflictSelections ? new Set(Object.keys(baseProf.conflictSelections)) : null;
      if (knownConflicts && pl.campaignRules.conflictSelections && typeof pl.campaignRules.conflictSelections === "object") {
        for (const cKey of Object.keys(pl.campaignRules.conflictSelections)) {
          if (!knownConflicts.has(cKey)) {
            report.missing.push(`Conflict policy "${cKey}" is not present in this engine's conflict registry.`);
          }
        }
      }

      if (window.SR5CampaignRules && typeof window.SR5CampaignRules.applyRulesData === "function") {
        window.SR5CampaignRules.applyRulesData(pl.campaignRules);
        rulesApplied = true;
        engineRebuilt = Boolean(window.SR5Calculator && typeof window.SR5Calculator.rebuildWithProfile === "function");
      } else {
        storageSet(RULES_STORAGE_KEY, JSON.stringify(pl.campaignRules));
        rulesApplied = true;
        if (window.SR5Calculator && typeof window.SR5Calculator.rebuildWithProfile === "function") {
          const fallbackProf = baseProf || {};
          window.SR5Calculator.rebuildWithProfile({
            ...fallbackProf,
            campaignName: pl.campaignRules.campaignName,
            conflictSelections: { ...(fallbackProf.conflictSelections || {}), ...(pl.campaignRules.conflictSelections || {}) }
          });
          engineRebuilt = true;
        }
      }
      report.applied.push(`Campaign rules applied${engineRebuilt ? " (engine rebuilt)" : ""}.`);
    } else {
      report.missing.push("No campaignRules block included in pack.");
    }

    let customItemsAdded = 0;
    let customItemsUpdated = 0;
    if (Array.isArray(pl.customItems) && pl.customItems.length > 0) {
      const validItems = [];
      for (const entry of pl.customItems) {
        if (!entry || typeof entry !== "object" || !String(entry.name || "").trim()) {
          report.ignored.push("Malformed custom item without a valid name was ignored.");
        } else {
          validItems.push(entry);
        }
      }
      if (validItems.length > 0) {
        if (window.SR5CustomItemBuilder && typeof window.SR5CustomItemBuilder.importItemsArray === "function") {
          customItemsAdded = Number(window.SR5CustomItemBuilder.importItemsArray(validItems) || 0);
        } else {
          let existing = [];
          try {
            const raw = storageGet(CUSTOM_ITEMS_STORAGE_KEY);
            existing = raw ? JSON.parse(raw) : [];
            if (!Array.isArray(existing)) existing = [];
          } catch (_) {
            existing = [];
          }
          for (const entry of validItems) {
            const idx = existing.findIndex(x => x.id === entry.id);
            if (idx >= 0) {
              existing[idx] = entry;
              customItemsUpdated++;
              report.remapped.push(`Custom item "${entry.name}" updated existing ID "${entry.id}".`);
            } else {
              existing.unshift(entry);
              customItemsAdded++;
            }
          }
          storageSet(CUSTOM_ITEMS_STORAGE_KEY, JSON.stringify(existing));
        }
        if (customItemsAdded > 0) report.applied.push(`${customItemsAdded} custom homebrew item(s) added.`);
      }
    }

    let customFactionsCount = 0;
    const factionEntries = Object.entries(pl.customFactions || {});
    if (factionEntries.length > 0) {
      const prevFactions = getCustomFactions();
      for (const [fKey] of factionEntries) {
        if (Object.prototype.hasOwnProperty.call(prevFactions, fKey)) {
          report.remapped.push(`Faction "${fKey}" overwrote existing custom faction entry.`);
        }
      }
      const mergedFactions = { ...prevFactions, ...pl.customFactions };
      storageSet(CUSTOM_FACTIONS_STORAGE_KEY, JSON.stringify(mergedFactions));
      customFactionsCount = factionEntries.length;
      report.applied.push(`${customFactionsCount} custom faction(s) merged.`);
    }

    let sharedContactsAdded = 0;
    if (Array.isArray(pl.sharedContacts) && pl.sharedContacts.length > 0) {
      let contactStore = { metaStore: {}, sharedContacts: [] };
      try {
        const rawC = storageGet(CONTACTS_STORAGE_KEY);
        const pC = rawC ? JSON.parse(rawC) : null;
        if (pC && typeof pC === "object") {
          contactStore = {
            metaStore: pC.metaStore || {},
            sharedContacts: Array.isArray(pC.sharedContacts) ? pC.sharedContacts : []
          };
        }
      } catch (_) {}

      const existingNames = new Set(contactStore.sharedContacts.map(c => String(c?.name || "").toLowerCase()));
      for (const c of pl.sharedContacts) {
        if (!c || !String(c.name || "").trim()) {
          report.ignored.push("Malformed shared contact without name was ignored.");
          continue;
        }
        const key = String(c.name).toLowerCase();
        if (!existingNames.has(key)) {
          contactStore.sharedContacts.push(c);
          existingNames.add(key);
          sharedContactsAdded++;
        } else {
          report.ignored.push(`Duplicate shared contact "${c.name}" skipped.`);
        }
      }
      storageSet(CONTACTS_STORAGE_KEY, JSON.stringify(contactStore));
      if (sharedContactsAdded > 0) report.applied.push(`${sharedContactsAdded} shared contact(s) added.`);
    }

    lastImportReport = report;

    return {
      ok: true,
      legacy: parsed.legacy,
      packName: parsed.packName,
      rulesApplied,
      customItemsAdded,
      customItemsUpdated,
      customFactionsCount,
      sharedContactsAdded,
      engineRebuilt,
      report
    };
  }

  function getLastImportReport() {
    return lastImportReport ? JSON.parse(JSON.stringify(lastImportReport)) : null;
  }

  /**
   * Exporterar en enskild rollperson som <namn>.swn.json.
   */
  function exportRunner(uid) {
    const src = (uid && window.AppStore?.roster?.[uid])
      ? window.AppStore.roster[uid]
      : window.AppStore?.getState?.();
    if (!src) {
      showNotice("No runner selected to export.", true);
      return null;
    }
    const envelope = buildRunnerEnvelope(src);
    const filename = `${slugify(src.name, "runner")}.swn.json`;
    triggerJsonDownload(envelope, filename);
    if (window.SR5StorageDB && typeof window.SR5StorageDB.recordBackupExport === "function") {
      window.SR5StorageDB.recordBackupExport();
    }
    showNotice(`Exported runner: ${filename}`, false);
    return envelope;
  }

  /**
   * Läser en fil från <input type="file"> (.swn.json, .json, .chum5, .xml) och slår ihop i rostern.
   */
  function importRunnerFile(fileInput, opts) {
    const file = fileInput?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const rawText = String(ev.target?.result || "").trim();
        let result;
        if (file.name.toLowerCase().endsWith(".chum5") || file.name.toLowerCase().endsWith(".xml") || rawText.startsWith("<")) {
          if (!window.SR5Chum5Importer || typeof window.SR5Chum5Importer.parseXml !== "function") {
            throw new Error("Legacy .chum5 XML importer is not available.");
          }
          const parsedChar = window.SR5Chum5Importer.parseXml(rawText);
          result = importRunnerIntoRoster(parsedChar, opts);
        } else {
          result = importRunnerIntoRoster(rawText, opts);
        }
        const suffix = result.renamed ? " (kept existing runner with same ID)" : "";
        showNotice(`Imported runner "${result.name}" into roster (${result.rosterCount} total)${suffix}.`, false);
      } catch (err) {
        showNotice("Could not import runner: " + (err?.message || "unknown error"), true);
      }
      fileInput.value = "";
    };
    reader.readAsText(file);
  }

  /**
   * Exporterar aktiv kampanjkonfiguration, homebrew och fraktioner som <kampanj>.swn-pack.json.
   */
  function exportCampaignPack(opts) {
    const pack = buildCampaignPackEnvelope(opts);
    const filename = `${slugify(pack.packName, "campaign_pack")}.swn-pack.json`;
    triggerJsonDownload(pack, filename);
    if (window.SR5StorageDB && typeof window.SR5StorageDB.recordBackupExport === "function") {
      window.SR5StorageDB.recordBackupExport();
    }
    showNotice(`Exported Campaign Pack: ${filename}`, false);
    return pack;
  }

  /**
   * Läser en .swn-pack.json (eller legacy campaign_rules.json) och tillämpar i ett klick.
   */
  function importCampaignPackFile(fileInput) {
    const file = fileInput?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const rawText = String(ev.target?.result || "").trim();
        const res = applyCampaignPack(rawText);
        const parts = [`Applied "${res.packName}"`];
        if (res.customItemsAdded > 0) parts.push(`${res.customItemsAdded} custom item(s)`);
        if (res.customFactionsCount > 0) parts.push(`${res.customFactionsCount} custom faction(s)`);
        if (res.engineRebuilt) parts.push("rules engine rebuilt");
        showNotice(parts.join(" · ") + ".", false);
      } catch (err) {
        showNotice("Could not import Campaign Pack: " + (err?.message || "unknown error"), true);
      }
      fileInput.value = "";
    };
    reader.readAsText(file);
  }

  return {
    SCHEMA_VERSION,
    RUNNER_FORMAT,
    CAMPAIGN_PACK_FORMAT,
    buildRunnerEnvelope,
    parseRunnerEnvelope,
    importRunnerIntoRoster,
    buildCampaignPackEnvelope,
    parseCampaignPackEnvelope,
    applyCampaignPack,
    getLastImportReport,
    getCustomFactions,
    exportRunner,
    importRunnerFile,
    exportCampaignPack,
    importCampaignPackFile
  };
})();
