/**
 * SIXTH WORLD NEXUS UI - PHASE 3: LOCATION BUILDER (window.SR5GMLocationBuilder)
 * Create, save, export/import reusable SR5 locations with pre-configured
 * environmental & security parameters that load straight into GM Overwatch & Security Engine.
 */
window.SR5GMLocationBuilder = (function() {
  const STORAGE_KEY = "chummernext_gm_locations_v1";
  const PREFS_KEY = "swn_gm_locations_prefs_v1";

  const LIGHT_OPTS = ["Full Light", "Partial Light", "Dim Light", "Total Darkness"];
  const VIS_OPTS = ["Clear", "Light Rain / Fog / Smoke", "Mod Rain / Fog / Smoke", "Heavy Rain / Fog / Smoke"];
  const ZONE_CODES = ["AAA", "AA", "A", "B", "C", "D", "E", "Z"];
  const BGC_ASPECTS = ["Unaspected", "Hermetic", "Shamanic", "Blood", "Toxic", "Tradition-Specific"];
  const EXFIL_TERRAINS = [
    { id: "highway", label: "Open Highway / Clear (Thresh 1 | Hnd 0)" },
    { id: "urban",   label: "Urban Traffic / City Streets (Thresh 2 | Hnd -1)" },
    { id: "barrens", label: "Rain-Slick / Barrens Off-Road (Thresh 3 | Hnd -2)" },
    { id: "alleys",  label: "Tight Alleys / High-Speed (Thresh 4 | Hnd -3)" }
  ];
  const CHASE_HAZARD_PRESETS = [
    { id: "hz_roadblock", label: "KE Roadblock / Spike Strips", detail: "Police barricade with deployable tire spikes (Ram or Stunt to bypass).", plane: "physical", thresholdMod: 2, hndMod: -1 },
    { id: "hz_gridguide", label: "GridGuide Speed Limiter",     detail: "Host/GridGuide locks traffic signals & throttles autopilot vehicles (Matrix hack -> G.O.D. OS).", plane: "matrix", thresholdMod: 1, hndMod: -2 },
    { id: "hz_tunnel",    label: "Smuggler Tunnel Shortcut",    detail: "Tight underground service tunnel; breaks LOS from aerial drones if Stunt succeeds.", plane: "physical", thresholdMod: 1, hndMod: -1 },
    { id: "hz_bridge",    label: "Drawbridge / Toll Gate",      detail: "Closing security barrier / toll checkpoint across escape artery.", plane: "physical", thresholdMod: 2, hndMod: 0 },
    { id: "hz_drones",    label: "Pursuit Drone Ambush",        detail: "2x Roto-Drones / Fly-Spies dropping in from rooftop relay.", plane: "physical", thresholdMod: 1, hndMod: -1 },
    { id: "hz_astral",    label: "Astral Spirit Tail",          detail: "Bound Security Spirit tracking vehicle aura across Astral plane.", plane: "astral", thresholdMod: 0, hndMod: 0 }
  ];
  const MAP_DEFENSE_PIN_TYPES = new Set(["camera", "turret", "maglock", "sensor", "alarm", "ward", "bgc", "lodge", "spirit", "fab", "jammer", "server", "guard"]);
  const BORDER_COLOR_SWATCHES = [
    { value: "", label: "None" },
    { value: "#7AD4E6", label: "Cyan" },
    { value: "#F0C06E", label: "Gold" },
    { value: "#F87171", label: "Crimson" },
    { value: "#C5B3FF", label: "Violet" },
    { value: "#5EEAD4", label: "Emerald" },
    { value: "#F59E0B", label: "Amber" },
    { value: "#9EA7B3", label: "Slate" }
  ];
  const ZONE_BORDER_COLORS = {
    AAA: "#F87171",
    AA: "#F87171",
    A: "#F0C06E",
    B: "#F0C06E",
    C: "#7AD4E6",
    D: "#7AD4E6",
    E: "#C5B3FF",
    Z: "#F59E0B"
  };
  const DEFAULT_GROUP_SUGGESTIONS = ["Corporate", "Downtown", "Barrens", "Safehouses", "Meet Spots", "Smuggling", "Black Sites"];

  const DEFAULT_LOCATIONS = [
    {
      id: "loc_renraku_rd",
      name: "Renraku Regional R&D Annex",
      district: "Bellevue // Corporate Lab",
      zone: "AA", hostRating: 6, noise: 2, bgCount: 0, wardForce: 5,
      light: "Full Light", visibility: "Clear",
      rooms: [
        { id: "rm_1", name: "Loading Bay", security: "2x Patrol Drones, Maglock R4", matrixHost: "Host R6 (SLAVE)", magicWard: "None" },
        { id: "rm_2", name: "Server Vault", security: "Biometric + Pressure Plate", matrixHost: "Air-Gapped R6 Node", magicWard: "Force 5 Astral Ward" }
      ],
      notes: "Biometric elevators, Spider on VR patrol, 2x Patrol Drones in loading bay, Astral Ward around Server Vault."
    },
    {
      id: "loc_barrens_wh",
      name: "Redmond Barrens Abandoned Warehouse",
      district: "Redmond // Zone Z Turf",
      zone: "Z", hostRating: 1, noise: 4, bgCount: 2, wardForce: 0,
      light: "Dim Light", visibility: "Light Rain / Fog / Smoke",
      notes: "Static Zone (Noise 4), violent history (BG Count 2), zero HTR response, local Go-Gang lookout on roof."
    },
    {
      id: "loc_ares_penthouse",
      name: "Ares Executive Penthouse",
      district: "Downtown Seattle // Zero-Zone",
      zone: "AAA", hostRating: 8, noise: 3, bgCount: 0, wardForce: 6,
      light: "Partial Light", visibility: "Clear",
      notes: "Spam Zone (Noise 3), 3-min HTR VTOL response, pressure-plate balconies, Spirit of Air (F6) guarding skylight."
    },
    {
      id: "loc_tacoma_docks",
      name: "Tacoma Container Docks (Midnight)",
      district: "Tacoma // Smuggling Pier 14",
      zone: "C", hostRating: 3, noise: 1, bgCount: 0, wardForce: 2,
      light: "Dim Light", visibility: "Mod Rain / Fog / Smoke",
      notes: "Heavy rain (-3 vis), crane catwalks (+2 high ground), Roto-Drone sweep every 10 minutes, escape boat moored south."
    },
    {
      id: "loc_aztech_site",
      name: "Aztechnology Sub-Level Black Site",
      district: "Puyallup // Underground Bunker",
      zone: "AA", hostRating: 7, noise: 4, bgCount: 4, wardForce: 7,
      light: "Partial Light", visibility: "Clear",
      notes: "Faraday concrete walls (Noise 4), heavy dark magic BG Count 4, Force 7 Mana Barrier, neuro-stun vents in airlock."
    }
  ];

  let locations = JSON.parse(JSON.stringify(DEFAULT_LOCATIONS));
  let activeLoadedId = null;
  let editingId = null;
  let filterQuery = "";
  let playerSafeLocations = false;
  let groupBy = "none"; // "none" | "group" | "zone" | "district"
  let borderColorMode = "custom"; // "off" | "custom" | "zone"
  let collapsedGroups = {};

  function emptyDraft() {
    return {
      name: "", district: "Seattle // Corporate", group: "", borderColor: "", zone: "A",
      hostRating: 5, noise: 1, bgCount: 0, bgcAspect: "Unaspected", bgcCustomTradition: "", wardForce: 4,
      linkedHostId: "",
      linkedMissionId: "",
      astralMage: { name: "On-Call Security Mage", tradition: "Hermetic", rating: 4, etaTurns: 2 },
      countermeasures: [],
      rooms: [],
      exfilTerrain: "urban",
      chaseHazards: [],
      light: "Partial Light", visibility: "Clear", notes: "", secrets: ""
    };
  }

  let draft = emptyDraft();
  let modalFolds = { astralMage: false, countermeasures: false, rooms: false, chase: false };

  function setModalFold(key, isOpen) {
    if (key in modalFolds) modalFolds[key] = Boolean(isOpen);
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) locations = parsed;
      }
    } catch (_) {}
    try {
      const rawPrefs = localStorage.getItem(PREFS_KEY);
      if (rawPrefs) {
        const prefs = JSON.parse(rawPrefs);
        if (["none", "group", "zone", "district"].includes(prefs?.groupBy)) groupBy = prefs.groupBy;
        if (["off", "custom", "zone"].includes(prefs?.borderColorMode)) borderColorMode = prefs.borderColorMode;
        if (prefs?.collapsedGroups && typeof prefs.collapsedGroups === "object") collapsedGroups = prefs.collapsedGroups;
      }
    } catch (_) {}
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(locations)); } catch (_) {}
    try { localStorage.setItem(PREFS_KEY, JSON.stringify({ groupBy, borderColorMode, collapsedGroups })); } catch (_) {}
  }

  load();

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function rerender() {
    save();
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function setDraft(field, val) {
    if (["hostRating", "noise", "bgCount", "wardForce"].includes(field)) {
      draft[field] = Math.max(0, Math.min(12, parseInt(val, 10) || 0));
    } else if (field.startsWith("astralMage.")) {
      const sub = field.slice("astralMage.".length);
      draft.astralMage = { name: "On-Call Security Mage", tradition: "Hermetic", rating: 4, etaTurns: 2, ...(draft.astralMage || {}) };
      if (sub === "rating" || sub === "etaTurns") {
        draft.astralMage[sub] = Math.max(0, Math.min(12, parseInt(val, 10) || 0));
      } else {
        draft.astralMage[sub] = String(val ?? "");
      }
    } else {
      draft[field] = String(val ?? "");
    }
    if (field === "borderColor" || field === "bgcAspect") {
      renderCreateModal();
    }
  }

  function getPresetCountermeasures() {
    return window.SR5GMSecurityEngine?.getPresets?.() || [
      { id: "maglocks", label: "Maglock & Blast Door Lockdown", detail: "Seals exits; Maglock bypass or Barrier breach.", plane: "physical", triggerStage: 3, noiseMod: 0, bgcMod: 0, defaultOn: false },
      { id: "turrets", label: "Automated Turrets / Drones", detail: "Ceiling turrets & drones armed.", plane: "physical", triggerStage: 3, noiseMod: 0, bgcMod: 0, defaultOn: false, spawnKind: "drones" },
      { id: "hostIC", label: "Host Combat IC Active", detail: "Killer / Tar Baby / Black IC queued.", plane: "matrix", triggerStage: 2, noiseMod: 0, bgcMod: 0, defaultOn: false, spawnKind: "matrix" },
      { id: "astralWard", label: "Astral Ward & Spirit Patrol", detail: "Mana Barrier active; creator alerted on breach.", plane: "astral", triggerStage: 0, noiseMod: 0, bgcMod: 0, defaultOn: true, spawnKind: "astral" },
      { id: "gasVents", label: "Neuro-Stun / Tear Gas Vents", detail: "Neuro-Stun VIII (10S, Speed 1 Turn).", plane: "physical", triggerStage: 0, noiseMod: 0, bgcMod: 0, defaultOn: false },
      { id: "jammer", label: "Area Signal Jammer (+4 Noise)", detail: "+4 Matrix Noise to Scene Modifiers.", plane: "matrix", triggerStage: 0, noiseMod: 4, bgcMod: 0, defaultOn: false }
    ];
  }

  function addDraftCountermeasurePreset(presetId) {
    const p = getPresetCountermeasures().find((x) => x.id === presetId);
    if (!p) return;
    draft.countermeasures = Array.isArray(draft.countermeasures) ? draft.countermeasures : [];
    const uid = draft.countermeasures.some((c) => c.id === p.id)
      ? `${p.id}_${Date.now().toString(36).slice(-4)}`
      : p.id;
    draft.countermeasures.push({ ...p, id: uid, linkedRoomId: "", linkedMapRef: "", linkedHostId: draft.linkedHostId || "", linkedSubId: "" });
    modalFolds.countermeasures = true;
    renderCreateModal();
  }

  function addDraftCustomCountermeasureFromInputs() {
    if (typeof document === "undefined") return;
    const label = String(document.getElementById("swn-loc-cm-label")?.value || "").trim();
    if (!label) return;
    const detail = String(document.getElementById("swn-loc-cm-detail")?.value || "").trim();
    const plane = String(document.getElementById("swn-loc-cm-plane")?.value || "physical");
    const triggerStage = parseInt(document.getElementById("swn-loc-cm-stage")?.value, 10) || 0;
    const noiseMod = parseInt(document.getElementById("swn-loc-cm-noise")?.value, 10) || 0;
    const bgcMod = parseInt(document.getElementById("swn-loc-cm-bgc")?.value, 10) || 0;
    const defaultOn = Boolean(document.getElementById("swn-loc-cm-on")?.checked);
    draft.countermeasures = Array.isArray(draft.countermeasures) ? draft.countermeasures : [];
    draft.countermeasures.push({
      id: "cm_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 999),
      label, detail, plane, triggerStage, noiseMod, bgcMod, defaultOn,
      linkedRoomId: "", linkedMapRef: "", linkedHostId: draft.linkedHostId || "", linkedSubId: "", spawnKind: ""
    });
    modalFolds.countermeasures = true;
    renderCreateModal();
  }

  function removeDraftCountermeasure(cmId) {
    draft.countermeasures = (Array.isArray(draft.countermeasures) ? draft.countermeasures : []).filter((c) => c.id !== cmId);
    modalFolds.countermeasures = true;
    renderCreateModal();
  }

  function addDraftRoomFromInputs() {
    if (typeof document === "undefined") return;
    const nm = String(document.getElementById("swn-loc-draft-room-name")?.value || "").trim();
    if (!nm) return;
    const sec = String(document.getElementById("swn-loc-draft-room-sec")?.value || "").trim() || "Maglock R3";
    const mtx = String(document.getElementById("swn-loc-draft-room-mtx")?.value || "").trim() || (draft.hostRating ? `Host R${draft.hostRating}` : "None");
    const mag = String(document.getElementById("swn-loc-draft-room-mag")?.value || "").trim() || (draft.wardForce ? `Ward F${draft.wardForce}` : "None");
    draft.rooms = Array.isArray(draft.rooms) ? draft.rooms : [];
    draft.rooms.push({
      id: "rm_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 999),
      name: nm,
      security: sec,
      matrixHost: mtx,
      magicWard: mag
    });
    modalFolds.rooms = true;
    renderCreateModal();
  }

  function removeDraftRoom(roomId) {
    draft.rooms = (Array.isArray(draft.rooms) ? draft.rooms : []).filter((r) => r.id !== roomId);
    modalFolds.rooms = true;
    renderCreateModal();
  }

  function addDraftChaseHazardPreset(presetId) {
    const p = CHASE_HAZARD_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    draft.chaseHazards = Array.isArray(draft.chaseHazards) ? draft.chaseHazards : [];
    const uid = draft.chaseHazards.some((h) => h.id === p.id)
      ? `${p.id}_${Date.now().toString(36).slice(-4)}`
      : p.id;
    draft.chaseHazards.push({ ...p, id: uid, active: false });
    modalFolds.chase = true;
    renderCreateModal();
  }

  function addDraftCustomChaseHazardFromInputs() {
    if (typeof document === "undefined") return;
    const label = String(document.getElementById("swn-loc-hz-label")?.value || "").trim();
    if (!label) return;
    const plane = String(document.getElementById("swn-loc-hz-plane")?.value || "physical");
    const thresholdMod = Math.max(0, Math.min(6, parseInt(document.getElementById("swn-loc-hz-thresh")?.value, 10) || 0));
    const hndMod = Math.max(-6, Math.min(0, parseInt(document.getElementById("swn-loc-hz-hnd")?.value, 10) || 0));
    const detail = String(document.getElementById("swn-loc-hz-detail")?.value || "").trim();
    draft.chaseHazards = Array.isArray(draft.chaseHazards) ? draft.chaseHazards : [];
    draft.chaseHazards.push({
      id: "hz_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 999),
      label, detail, plane, thresholdMod, hndMod, active: false
    });
    modalFolds.chase = true;
    renderCreateModal();
  }

  function removeDraftChaseHazard(hzId) {
    draft.chaseHazards = (Array.isArray(draft.chaseHazards) ? draft.chaseHazards : []).filter((h) => h.id !== hzId);
    modalFolds.chase = true;
    renderCreateModal();
  }

  function saveChaseHazardsFromTracker(locId, payload) {
    const loc = locations.find((l) => l.id === locId);
    if (!loc || !payload) return false;
    if (payload.exfilTerrain) loc.exfilTerrain = String(payload.exfilTerrain);
    if (Array.isArray(payload.chaseHazards)) {
      loc.chaseHazards = payload.chaseHazards.map((h) => ({ ...h }));
    }
    rerender();
    return true;
  }

  function launchExfilChase(idx) {
    const loc = locations[idx];
    if (!loc || !window.SR5GMChaseTracker?.launchFromLocation) return false;
    window.SR5GMChaseTracker.launchFromLocation(loc);
    if (window.SR5GMOverwatch?.setGmSubTab) window.SR5GMOverwatch.setGmSubTab("chase");
    return true;
  }

  function setFilter(q) {
    filterQuery = String(q || "");
    rerender();
  }
  function setGroupBy(mode) {
    if (["none", "group", "zone", "district"].includes(mode)) {
      groupBy = mode;
      rerender();
    }
  }
  function setBorderColorMode(mode) {
    if (["off", "custom", "zone"].includes(mode)) {
      borderColorMode = mode;
      rerender();
    }
  }
  function toggleGroupCollapse(groupKey) {
    const k = String(groupKey || "");
    collapsedGroups[k] = !collapsedGroups[k];
    rerender();
  }
  function togglePlayerSafe() {
    playerSafeLocations = !playerSafeLocations;
    rerender();
  }

  function saveDraftLocation() {
    const nm = (draft.name || "").trim() || `Location #${locations.length + 1}`;
    const existing = editingId ? locations.find(x => x.id === editingId) : null;
    const entry = {
      id: editingId || ("loc_" + Date.now()),
      name: nm,
      district: (draft.district || "").trim() || "Seattle Sprawl",
      group: (draft.group || "").trim(),
      borderColor: (draft.borderColor || "").trim(),
      zone: ZONE_CODES.includes(draft.zone) ? draft.zone : "B",
      hostRating: Math.max(0, Math.min(12, Number(draft.hostRating || 0))),
      noise: Math.max(0, Math.min(12, Number(draft.noise || 0))),
      bgCount: Math.max(0, Math.min(12, Number(draft.bgCount || 0))),
      bgcAspect: BGC_ASPECTS.includes(draft.bgcAspect) ? draft.bgcAspect : "Unaspected",
      bgcCustomTradition: String(draft.bgcCustomTradition || "").trim(),
      wardForce: Math.max(0, Math.min(12, Number(draft.wardForce || 0))),
      linkedHostId: String(draft.linkedHostId || "").trim(),
      linkedMissionId: String(draft.linkedMissionId || "").trim(),
      astralMage: draft.astralMage && typeof draft.astralMage === "object"
        ? {
            name: String(draft.astralMage.name || "On-Call Security Mage").trim() || "On-Call Security Mage",
            tradition: String(draft.astralMage.tradition || "Hermetic").trim() || "Hermetic",
            rating: Math.max(0, Math.min(12, Number(draft.astralMage.rating || 4))),
            etaTurns: Math.max(0, Math.min(20, Number(draft.astralMage.etaTurns || 2)))
          }
        : { name: "On-Call Security Mage", tradition: "Hermetic", rating: 4, etaTurns: 2 },
      countermeasures: Array.isArray(draft.countermeasures)
        ? draft.countermeasures.map((c) => ({ ...c }))
        : (Array.isArray(existing?.countermeasures) ? existing.countermeasures : []),
      dismissedMapRefs: Array.isArray(existing?.dismissedMapRefs) ? existing.dismissedMapRefs : [],
      light: draft.light || "Partial Light",
      visibility: draft.visibility || "Clear",
      notes: (draft.notes || "").trim(),
      secrets: (draft.secrets || "").trim(),
      rooms: Array.isArray(draft.rooms)
        ? draft.rooms.map((r) => ({ ...r }))
        : (Array.isArray(existing?.rooms) ? existing.rooms : []),
      exfilTerrain: EXFIL_TERRAINS.some((t) => t.id === draft.exfilTerrain) ? draft.exfilTerrain : (existing?.exfilTerrain || "urban"),
      chaseHazards: Array.isArray(draft.chaseHazards)
        ? draft.chaseHazards.map((h) => ({ ...h }))
        : (Array.isArray(existing?.chaseHazards) ? existing.chaseHazards : [])
    };

    if (editingId) {
      const idx = locations.findIndex(x => x.id === editingId);
      if (idx >= 0) locations[idx] = entry;
      else locations.unshift(entry);
      editingId = null;
    } else {
      locations.unshift(entry);
    }

    draft = emptyDraft();
    closeCreateModal();
    rerender();
  }

  function editLocation(idxOrId) {
    const loc = typeof idxOrId === "number"
      ? locations[idxOrId]
      : (locations.find(l => l.id === idxOrId) || locations[Number(idxOrId)]);
    if (!loc) return;
    editingId = loc.id;
    draft = {
      ...emptyDraft(),
      ...loc,
      countermeasures: Array.isArray(loc.countermeasures) ? loc.countermeasures.map((c) => ({ ...c })) : [],
      rooms: Array.isArray(loc.rooms) ? loc.rooms.map((r) => ({ ...r })) : [],
      exfilTerrain: loc.exfilTerrain || (["Z", "D", "E"].includes(loc.zone) ? "barrens" : "urban"),
      chaseHazards: Array.isArray(loc.chaseHazards) ? loc.chaseHazards.map((h) => ({ ...h })) : []
    };
    modalFolds = {
      astralMage: false,
      countermeasures: draft.countermeasures.length > 0,
      rooms: draft.rooms.length > 0,
      chase: draft.chaseHazards.length > 0
    };
    renderCreateModal();
    rerender();
  }

  function openCreateModal() {
    editingId = null;
    draft = emptyDraft();
    modalFolds = { astralMage: false, countermeasures: false, rooms: false, chase: false };
    renderCreateModal();
  }

  function closeCreateModal() {
    if (typeof document === "undefined") return;
    const m = document.getElementById("swn-location-editor-modal");
    if (m) m.classList.add("hidden");
  }

  function cancelEdit() {
    editingId = null;
    draft = emptyDraft();
    closeCreateModal();
    rerender();
  }

  function cloneLocation(idx) {
    const src = locations[idx];
    if (!src) return;
    const copy = { ...JSON.parse(JSON.stringify(src)), id: "loc_" + Date.now(), name: `${src.name} (Copy)` };
    locations.splice(idx + 1, 0, copy);
    if (window.SR5Toast) window.SR5Toast.success(`Cloned location '${src.name}'.`);
    rerender();
  }

  function deleteLocation(idx) {
    if (idx >= 0 && idx < locations.length) {
      const removed = locations.splice(idx, 1)[0];
      if (removed && removed.id === editingId) editingId = null;
      if (removed && removed.id === activeLoadedId) activeLoadedId = null;
      rerender();
    }
  }

  function getLocations() {
    return locations.slice();
  }

  function addRoom(locId, room) {
    const loc = locations.find(l => l.id === locId);
    if (!loc) return null;
    loc.rooms = Array.isArray(loc.rooms) ? loc.rooms : [];
    const rm = {
      id: "rm_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 999),
      name: String(room?.name || "").trim() || `Room ${loc.rooms.length + 1}`,
      security: String(room?.security || "Maglock R3").trim(),
      matrixHost: String(room?.matrixHost || (loc.hostRating ? `Host R${loc.hostRating}` : "None")).trim(),
      magicWard: String(room?.magicWard || (loc.wardForce ? `Ward F${loc.wardForce}` : "None")).trim()
    };
    loc.rooms.push(rm);
    rerender();
    return rm;
  }

  function removeRoom(locId, roomId) {
    const loc = locations.find(l => l.id === locId);
    if (!loc || !Array.isArray(loc.rooms)) return;
    loc.rooms = loc.rooms.filter(r => r.id !== roomId);
    rerender();
  }

  function addRoomFromPrompt(locId) {
    const inp = document.getElementById(`swn-loc-room-inp-${locId}`);
    const nm = String(inp?.value || "").trim();
    if (!nm) return;
    addRoom(locId, { name: nm });
  }

  // Tvåvägssynk: Location rooms[] <-> Aktiv Site Map (ritade room-shapes + pins med linkRef)
  function syncRoomsToSiteMap(locId) {
    const loc = locations.find(l => l.id === locId);
    if (!loc) return 0;
    const rooms = Array.isArray(loc.rooms) ? loc.rooms : [];
    const active = resolveTargetMissionForLocation(loc);
    if (!active) {
      if (window.SR5Toast) window.SR5Toast.info("Open Run Planner to initialize a Site Map first.");
      return 0;
    }
    active.mapPins = Array.isArray(active.mapPins) ? active.mapPins : [];
    active.drawShapes = Array.isArray(active.drawShapes) ? active.drawShapes : [];
    let added = 0;
    rooms.forEach((rm, i) => {
      const hasWard = /ward|astral|magic|lodge/i.test(rm.magicWard) && rm.magicWard !== "None";
      const hasMatrix = /host|node|server|matrix|jammer/i.test(rm.matrixHost) && rm.matrixHost !== "None";
      const pinType = hasWard ? "ward" : (hasMatrix ? "server" : "guard");
      const layer = hasWard ? "astral" : (hasMatrix ? "matrix" : "physical");
      const col = hasWard ? "#C5B3FF" : (hasMatrix ? "#7AD4E6" : "#9EA7B3");
      const summary = `Sec: ${rm.security} | Matrix: ${rm.matrixHost} | Magic: ${rm.magicWard}`;
      const linkRef = `locroom:${loc.id}:${rm.id}`;
      const cx = 160 + (i * 140) % 520;
      const cy = 120 + Math.floor(i / 4) * 90;

      // 1. Synka ritad room-shape (om inte redan finns)
      const roomShapeExists = active.drawShapes.some(s =>
        (s.t === "room" || s.t === "zone") &&
        (s.roomId === rm.id || s.linkRef === linkRef || String(s.name || "").toLowerCase() === rm.name.toLowerCase())
      );
      if (!roomShapeExists) {
        active.drawShapes.push({
          t: "room",
          roomId: rm.id,
          locationId: loc.id,
          linkRef,
          layer,
          c: col,
          name: rm.name,
          details: summary,
          x1: cx - 55,
          y1: cy - 35,
          x2: cx + 55,
          y2: cy + 35
        });
      }

      // 2. Synka taktisk pin (idempotent)
      const pinExists = active.mapPins.some(p => p.roomId === rm.id || String(p.label || "").toLowerCase() === rm.name.toLowerCase());
      if (!pinExists) {
        active.mapPins.push({
          id: "pin_rm_" + rm.id,
          roomId: rm.id,
          locationId: loc.id,
          linkRef,
          type: pinType,
          layer,
          label: rm.name,
          details: summary,
          note: summary,
          x: cx,
          y: cy
        });
        added += 1;
      } else if (!roomShapeExists) {
        added += 1;
      }
    });
    // Stämpla idempotenta plats-overlays för Matrix (Host/Noise) och Astral (Ward/BGC)
    if ((Number(loc.hostRating || 0) > 0 || Number(loc.noise || 0) > 0) &&
        !active.drawShapes.some(s => s.locationOverlayId === `${loc.id}:matrix`)) {
      active.drawShapes.push({
        t: "zone",
        x1: 55, y1: 42, x2: 625, y2: 238,
        c: "#7AD4E6",
        layer: "matrix",
        locationOverlayId: `${loc.id}:matrix`,
        linkRef: `loc:${loc.id}`,
        name: `${loc.name} Matrix Grid (Host R${loc.hostRating || 0})`,
        details: `Host Rating ${loc.hostRating || 0} | Noise -${loc.noise || 0} | Zone ${loc.zone}`
      });
    }
    if ((Number(loc.wardForce || 0) > 0 || Number(loc.bgCount || 0) > 0) &&
        !active.drawShapes.some(s => s.locationOverlayId === `${loc.id}:astral`)) {
      active.drawShapes.push({
        t: "zone",
        x1: 75, y1: 56, x2: 605, y2: 224,
        c: "#C5B3FF",
        layer: "astral",
        locationOverlayId: `${loc.id}:astral`,
        linkRef: `loc:${loc.id}`,
        name: `${loc.name} Astral Perimeter (Ward F${loc.wardForce || 0})`,
        details: `Astral Ward F${loc.wardForce || 0} | Background Count -${loc.bgCount || 0}`
      });
    }
    if (typeof window.SR5GMMissionBriefing?.save === "function") {
      window.SR5GMMissionBriefing.save();
    }
    if (window.SR5Toast) window.SR5Toast.success(`Synced ${added} room(s) from "${loc.name}" to Run Planner Site Map (Rooms, Security/Matrix/Magic).`);
    rerender();
    return added;
  }

  function importRoomsFromSiteMap(locId) {
    const loc = locations.find(l => l.id === locId);
    if (!loc) return 0;
    const active = resolveTargetMissionForLocation(loc);
    const shapes = Array.isArray(active?.drawShapes) ? active.drawShapes : [];
    const pins = Array.isArray(active?.mapPins) ? active.mapPins : [];
    loc.rooms = Array.isArray(loc.rooms) ? loc.rooms : [];
    let imported = 0;

    // 1. Importera ritade room- och zone-shapes från Site Map och länka dem tillbaka
    for (const sh of shapes) {
      if (!sh || (sh.t !== "room" && sh.t !== "zone")) continue;
      if (sh.locationOverlayId) continue;
      const nm = String(sh.name || sh.txt || "").trim();
      if (!nm) continue;
      const existing = loc.rooms.find(r => r.id === sh.roomId || r.name.toLowerCase() === nm.toLowerCase());
      if (existing) {
        if (!sh.linkRef) sh.linkRef = `locroom:${loc.id}:${existing.id}`;
        sh.roomId = existing.id;
        sh.locationId = loc.id;
        continue;
      }
      const sp = sh.spec || {};
      const secBits = [];
      if (sp.barrier) secBits.push(`Barrier: ${sp.barrier}`);
      if (sp.wifiPaint) secBits.push("Wi-Fi Paint");
      if (sp.ballistic) secBits.push("Ballistic");
      if (sh.details) secBits.push(sh.details);
      const rmId = "rm_map_" + Date.now().toString(36) + "_" + imported;
      loc.rooms.push({
        id: rmId,
        name: nm,
        security: secBits.join(" · ") || "Standard",
        matrixHost: (sh.layer === "matrix" || sp.wifiPaint) ? (sh.details || `Host R${loc.hostRating || 4}`) : "Linked",
        magicWard: (sh.layer === "astral" || sp.astralBarrier) ? (sh.details || `Ward F${loc.wardForce || 4}`) : "None"
      });
      sh.roomId = rmId;
      sh.locationId = loc.id;
      sh.linkRef = `locroom:${loc.id}:${rmId}`;
      imported += 1;
    }

    // 2. Importera även namngivna pins som inte redan finns som rum
    for (const p of pins) {
      const nm = String(p?.label || "").trim();
      if (!nm) continue;
      if (loc.rooms.some(r => r.name.toLowerCase() === nm.toLowerCase())) continue;
      const pinInfo = p.details || p.note || "";
      const rmId = "rm_map_" + Date.now().toString(36) + "_" + imported;
      loc.rooms.push({
        id: rmId,
        name: nm,
        security: p.type === "guard" || p.type === "camera" ? `${p.type.toUpperCase()} (${pinInfo || "Active"})` : "Standard",
        matrixHost: (p.type === "server" || p.type === "host" || p.type === "jammer" || p.type === "datatap" || p.layer === "matrix") ? (pinInfo || `Host R${loc.hostRating || 4}`) : "Linked",
        magicWard: (p.type === "ward" || p.type === "bgc" || p.type === "lodge" || p.layer === "astral") ? (pinInfo || `Ward F${loc.wardForce || 4}`) : "None"
      });
      p.roomId = rmId;
      p.locationId = loc.id;
      p.linkRef = `locroom:${loc.id}:${rmId}`;
      imported += 1;
    }
    if (typeof window.SR5GMMissionBriefing?.save === "function") {
      window.SR5GMMissionBriefing.save();
    }
    if (window.SR5Toast) window.SR5Toast.success(`Imported ${imported} room(s) from Site Map into "${loc.name}".`);
    rerender();
    return imported;
  }

  function openPopout() {
    if (typeof document === "undefined") return;
    let m = document.getElementById("swn-location-popout-modal");
    if (!m) {
      m = document.createElement("div");
      m.id = "swn-location-popout-modal";
      m.className = "fixed inset-0 z-50 flex items-center justify-center p-4";
      m.style.backgroundColor = "rgba(8, 10, 15, 0.84)";
      m.addEventListener("click", (ev) => { if (ev.target === m) closePopout(); });
      document.body.appendChild(m);
    }
    m.innerHTML = `
      <div class="md-dialog max-w-6xl w-full max-h-[90vh] flex flex-col overflow-hidden" role="dialog" aria-modal="true" aria-label="Location Builder Popout">
        <div class="flex items-center justify-between gap-2 px-5 py-3 border-b md-divider">
          <span class="md-headline text-base">Location Builder &amp; Shared Room Registry</span>
          <button type="button" onclick="SR5GMLocationBuilder.closePopout()" class="md-btn-outlined py-1 px-3 text-xs">Close</button>
        </div>
        <div class="p-4 overflow-y-auto flex-1">${renderPanel()}</div>
      </div>
    `;
    m.classList.remove("hidden");
  }

  function closePopout() {
    const m = document.getElementById("swn-location-popout-modal");
    if (m) m.classList.add("hidden");
  }

  function loadIntoEncounter(idx) {
    const loc = locations[idx];
    if (!loc) return;
    activeLoadedId = loc.id;

    // 1. Sync Matrix Noise, Background Count & Host Rating into GM Overwatch
    if (window.SR5GMOverwatch?.applyLocationEnv) {
      window.SR5GMOverwatch.applyLocationEnv(loc.noise, loc.bgCount, Math.max(1, loc.hostRating || 1));
    }
    // 2. Sync Facility Profile + Countermeasures + Astral Magic into Security & Alert Escalation Engine
    const effectiveBgcAspect = (loc.bgcAspect === "Tradition-Specific" && loc.bgcCustomTradition)
      ? `Tradition: ${loc.bgcCustomTradition}`
      : (loc.bgcAspect || "Unaspected");
    if (window.SR5GMSecurityEngine?.loadFacilityProfile) {
      window.SR5GMSecurityEngine.loadFacilityProfile({
        id: loc.id,
        name: loc.name,
        zone: loc.zone,
        hostRating: loc.hostRating,
        wardForce: loc.wardForce,
        bgcAspect: effectiveBgcAspect,
        linkedHostId: loc.linkedHostId || "",
        astralMage: loc.astralMage || null,
        countermeasures: Array.isArray(loc.countermeasures) ? loc.countermeasures : []
      });
    }
    // 3. Om Location har länkad Matrix Host eller Site Map/Mission, aktivera dem
    if (loc.linkedHostId && window.SR5GMHostBuilder?.selectHost) {
      try { window.SR5GMHostBuilder.selectHost(loc.linkedHostId); } catch (_) {}
    }
    if (loc.linkedMissionId && window.SR5GMMissionBriefing?.selectMission) {
      try { window.SR5GMMissionBriefing.selectMission(loc.linkedMissionId); } catch (_) {}
    }
    rerender();
  }

  function saveSecurityStateFromEngine(locId, payload) {
    const loc = locations.find((l) => l.id === locId);
    if (!loc || !payload) return false;
    if (Array.isArray(payload.countermeasures)) {
      loc.countermeasures = payload.countermeasures.map((c) => ({ ...c }));
    }
    if (payload.bgcAspect !== undefined) loc.bgcAspect = String(payload.bgcAspect || "Unaspected");
    if (payload.linkedHostId !== undefined) loc.linkedHostId = String(payload.linkedHostId || "");
    if (payload.astralMage && typeof payload.astralMage === "object") {
      loc.astralMage = { ...payload.astralMage };
    }
    rerender();
    return true;
  }

  // === v2.5: SITE MAP REVERSE SYNC INBOX (Unlinked Map Defenses) ===
  function inferPlaneFromMapItem(typeOrLayer) {
    const s = String(typeOrLayer || "").toLowerCase();
    if (/ward|bgc|lodge|spirit|fab|astral|magic/.test(s)) return "astral";
    if (/host|server|jammer|matrix|node|alarm/.test(s)) return "matrix";
    return "physical";
  }

  function resolveTargetMissionForLocation(loc) {
    const missions = window.SR5GMMissionBriefing?.getMissions?.() || [];
    if (loc?.linkedMissionId) {
      const exact = missions.find((m) => m && m.id === loc.linkedMissionId);
      if (exact) return exact;
    }
    return window.SR5GMMissionBriefing?.getActiveMission?.() || missions[0] || null;
  }

  function buildSpecDetailSummary(item) {
    const sp = (item && typeof item.spec === "object" && item.spec) ? item.spec : ((item && typeof item.secProps === "object" && item.secProps) ? item.secProps : {});
    const parts = [];
    if (sp.barrier) parts.push(`Barrier: ${sp.barrier}`);
    if (sp.cover) parts.push(`Cover: ${sp.cover}`);
    if (sp.lockType || sp.lockRating) {
      const lr = sp.lockRating ? ` R${sp.lockRating}` : "";
      const at = sp.antiTamper ? ` (Anti-Tamper R${sp.antiTamper})` : "";
      parts.push(`Lock: ${sp.lockType || "Maglock"}${lr}${at}`);
    }
    if (sp.sensorType || sp.deviceRating) {
      const dr = sp.deviceRating ? ` R${sp.deviceRating}` : "";
      parts.push(`Sensor/Device: ${sp.sensorType || "Rated"}${dr}`);
    }
    if (sp.wifiPaint) parts.push("Wi-Fi Inhibiting Paint (+4 Noise)");
    if (sp.astralBarrier) parts.push("Astral Mana Barrier / Ward");
    if (sp.slaved) parts.push("Slaved to Host (WAN)");
    if (item?.details) parts.push(String(item.details).trim());
    else if (item?.notes) parts.push(String(item.notes).trim());
    return { sp, summary: parts.filter(Boolean).join(" | ") };
  }

  function getUnlinkedMapDevices(locId) {
    const loc = locations.find((l) => l.id === locId);
    if (!loc) return [];
    const active = resolveTargetMissionForLocation(loc);
    if (!active) return [];
    const linkedRefs = new Set((Array.isArray(loc.countermeasures) ? loc.countermeasures : [])
      .map((c) => String(c.linkedMapRef || "")).filter(Boolean));
    const dismissed = new Set(Array.isArray(loc.dismissedMapRefs) ? loc.dismissedMapRefs : []);
    const out = [];

    const pins = Array.isArray(active.mapPins) ? active.mapPins : [];
    pins.forEach((p, idx) => {
      if (!p) return;
      const pType = String(p.type || "").toLowerCase();
      const { sp, summary } = buildSpecDetailSummary(p);
      const hasSpecObstacle = Boolean(sp.barrier || sp.lockType || sp.lockRating || sp.sensorType || sp.wifiPaint || sp.astralBarrier || sp.cover);
      if (!MAP_DEFENSE_PIN_TYPES.has(pType) && !p.isSecurityDevice && !hasSpecObstacle) return;
      const ref = String(p.id || `pin:${pType}:${p.label || idx}`);
      if (linkedRefs.has(ref) || dismissed.has(ref)) return;
      out.push({
        mapRef: ref,
        kind: "pin",
        type: pType || "device",
        label: String(p.label || p.name || pType || "Map Device").trim(),
        detail: summary || `Site Map ${pType} device`,
        plane: inferPlaneFromMapItem(sp.astralBarrier ? "astral" : (sp.wifiPaint ? "matrix" : (p.layer || pType))),
        noiseMod: (sp.wifiPaint || /jammer/i.test(`${pType} ${p.label || ""}`)) ? 4 : 0,
        bgcMod: /bgc|fab/i.test(`${pType} ${p.label || ""}`) ? 2 : 0
      });
    });

    const shapes = Array.isArray(active.drawShapes) ? active.drawShapes : [];
    shapes.forEach((sh, idx) => {
      if (!sh) return;
      const { sp, summary } = buildSpecDetailSummary(sh);
      const isSecDoor = sh.t === "door" && (sh.doorStyle === "maglock" || sh.doorStyle === "vault" || sh.doorStyle === "window_armored");
      const isSecShape = Boolean(
        sp.astralBarrier || sp.barrier || sp.cover || sp.lockType || sp.lockRating || sp.sensorType || sp.wifiPaint || sp.maglock || sp.alarm ||
        isSecDoor || sh.t === "camera" || sh.t === "turret" || sh.t === "ward" || sh.t === "alarm_wire"
      );
      if (!isSecShape) return;
      const ref = String(sh.id || `shape:${sh.t || "sec"}:${sh.name || idx}`);
      if (linkedRefs.has(ref) || dismissed.has(ref)) return;
      const fallbackName = isSecDoor ? `${sh.doorStyle} door` : (sp.barrier ? `Barrier (${sp.barrier})` : (sh.t || "Map Obstacle"));
      out.push({
        mapRef: ref,
        kind: "shape",
        type: String(sh.t || "security"),
        label: String(sh.name || fallbackName).trim(),
        detail: summary || `Site Map ${sh.t || "security"} obstacle`,
        plane: inferPlaneFromMapItem(sp.astralBarrier ? "astral" : (sp.wifiPaint ? "matrix" : (sh.layer || sh.t))),
        noiseMod: (sp.wifiPaint || /jammer/i.test(`${sh.t || ""} ${sh.name || ""}`)) ? 4 : 0,
        bgcMod: /bgc|fab/i.test(`${sh.t || ""} ${sh.name || ""}`) ? 2 : 0
      });
    });

    return out;
  }

  function createCountermeasureFromMapDevice(locId, mapRef) {
    const loc = locations.find((l) => l.id === locId);
    if (!loc) return null;
    const dev = getUnlinkedMapDevices(locId).find((d) => d.mapRef === mapRef);
    if (!dev) return null;
    loc.countermeasures = Array.isArray(loc.countermeasures) ? loc.countermeasures : [];
    const cm = {
      id: "cm_map_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 999),
      label: dev.label,
      detail: dev.detail,
      plane: dev.plane,
      triggerStage: dev.plane === "physical" ? 2 : 0,
      noiseMod: Number(dev.noiseMod || 0),
      bgcMod: Number(dev.bgcMod || 0),
      defaultOn: dev.plane === "astral" || Number(dev.noiseMod || 0) > 0,
      linkedRoomId: "",
      linkedMapRef: dev.mapRef,
      linkedHostId: loc.linkedHostId || "",
      linkedSubId: "",
      spawnKind: /turret|drone/i.test(dev.type) ? "drones" : (/spirit|ward/i.test(dev.type) ? "astral" : "")
    };
    loc.countermeasures.push(cm);
    // Om den här platsen är aktiv i Security Engine, lägg till direkt där också
    if (window.SR5GMSecurityEngine?.getState?.()?.locationId === loc.id) {
      window.SR5GMSecurityEngine.addCountermeasure(cm);
    }
    if (window.SR5Toast) window.SR5Toast.success(`Created countermeasure "${cm.label}" from Site Map.`);
    rerender();
    return cm;
  }

  function linkMapDeviceToCountermeasure(locId, mapRef, cmId) {
    const loc = locations.find((l) => l.id === locId);
    if (!loc || !Array.isArray(loc.countermeasures)) return false;
    const cm = loc.countermeasures.find((c) => c.id === cmId);
    if (!cm) return false;
    cm.linkedMapRef = String(mapRef || "");
    if (window.SR5GMSecurityEngine?.getState?.()?.locationId === loc.id) {
      window.SR5GMSecurityEngine.updateCountermeasure(cm.id, { linkedMapRef: cm.linkedMapRef });
    }
    if (window.SR5Toast) window.SR5Toast.success(`Linked Site Map device to "${cm.label}".`);
    rerender();
    return true;
  }

  function dismissMapDevice(locId, mapRef) {
    const loc = locations.find((l) => l.id === locId);
    if (!loc) return false;
    loc.dismissedMapRefs = Array.isArray(loc.dismissedMapRefs) ? loc.dismissedMapRefs : [];
    if (!loc.dismissedMapRefs.includes(mapRef)) loc.dismissedMapRefs.push(mapRef);
    rerender();
    return true;
  }


  function exportPlayerSafeHtml() {
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sixth World Nexus // Player-Safe Locations Briefing</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;background:#111318;color:#E2E2E9;max-width:860px;margin:20px auto;padding:16px;line-height:1.5}
  .card{background:#191C22;border:1px solid #444750;border-radius:14px;padding:16px;margin-bottom:12px}
  .tag{display:inline-block;background:#0B5C6E;color:#E6FAFF;border-radius:6px;padding:2px 8px;font-size:11px;font-family:monospace;font-weight:700;margin-right:6px}
  .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;font-family:monospace;font-size:12px;margin:10px 0}
  .box{background:#1F2229;border-radius:8px;padding:8px;text-align:center}
  @media print{body{background:#fff;color:#111}.card,.box{background:#fff;border:1px solid #ccc}.tag{background:#eee;color:#111;border:1px solid #999}}
</style></head><body>
  <h1>Site &amp; Environment Briefing (Player-Safe Export)</h1>
  ${locations.map(l => `
    <div class="card">
      <span class="tag">ZONE ${esc(l.zone)}</span><span class="tag">${esc(l.district)}</span>
      <h2 style="margin:6px 0 4px 0;">${esc(l.name)}</h2>
      <div class="grid">
        <div class="box">Host: <b>R${esc(l.hostRating)}</b></div>
        <div class="box">Noise: <b>-${esc(l.noise)}</b></div>
        <div class="box">BG Count: <b>-${esc(l.bgCount)}</b></div>
        <div class="box">Ward: <b>F${esc(l.wardForce)}</b></div>
      </div>
      <div style="font-family:monospace;font-size:12px;color:#B4CBD6;">Light: ${esc(l.light)} &bull; Visibility: ${esc(l.visibility)}</div>
    </div>
  `).join("")}
</body></html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_locations_player_safe.html";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function exportJson() {
    const payload = { format: "SixthWorldNexus.Locations.v1", exportedAt: new Date().toISOString(), locations };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_locations.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importJson(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(String(ev.target.result || "{}"));
        const list = Array.isArray(data.locations) ? data.locations : (Array.isArray(data) ? data : []);
        if (!list.length) throw new Error("No locations array found.");
        list.forEach(item => {
          if (item && item.name) {
            locations.unshift({ ...item, id: "loc_" + Date.now() + Math.random() });
          }
        });
        rerender();
      } catch (err) {
        alert("Could not import locations JSON: " + err.message);
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  function getCardBorderColor(loc) {
    if (borderColorMode === "off") return "";
    if (borderColorMode === "zone") return ZONE_BORDER_COLORS[loc.zone] || "";
    return String(loc.borderColor || "").trim();
  }

  function getGroupSuggestions() {
    const set = new Set(DEFAULT_GROUP_SUGGESTIONS);
    for (const loc of locations) {
      const g = String(loc?.group || "").trim();
      if (g) set.add(g);
    }
    return Array.from(set);
  }

  function renderLocationFormHtml() {
    const groupOpts = getGroupSuggestions();
    const curColor = String(draft.borderColor || "").trim();
    return `
      <div class="space-y-3 text-xs">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label class="md-overline block mb-1">Location Name</label>
            <input type="text" value="${esc(draft.name)}" oninput="SR5GMLocationBuilder.setDraft('name', this.value)" placeholder="e.g. Shiawase Bioresearch Vault" class="md-input w-full py-1.5" />
          </div>
          <div>
            <label class="md-overline block mb-1">District / Category</label>
            <input type="text" value="${esc(draft.district)}" oninput="SR5GMLocationBuilder.setDraft('district', this.value)" placeholder="e.g. Downtown // Corporate" class="md-input w-full py-1.5" />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label class="md-overline block mb-1">Group (Optional)</label>
            <input type="text" list="swn-loc-group-suggestions" value="${esc(draft.group || '')}" oninput="SR5GMLocationBuilder.setDraft('group', this.value)" placeholder="e.g. Meet Spots, Corporate, Safehouses" class="md-input w-full py-1.5" />
            <datalist id="swn-loc-group-suggestions">
              ${groupOpts.map(g => `<option value="${esc(g)}"></option>`).join("")}
            </datalist>
          </div>
          <div>
            <label class="md-overline block mb-1">Border Color (Optional)</label>
            <div class="flex flex-wrap items-center gap-1.5 pt-1">
              ${BORDER_COLOR_SWATCHES.map(sw => {
                const active = curColor.toLowerCase() === sw.value.toLowerCase();
                if (!sw.value) {
                  return `<button type="button" onclick="SR5GMLocationBuilder.setDraft('borderColor', '')" title="No border color" class="${active ? 'swn-chip-tonal is-active' : 'swn-chip-tonal'} px-2 text-[10px]" style="height:24px;">None</button>`;
                }
                return `<button type="button" onclick="SR5GMLocationBuilder.setDraft('borderColor', '${sw.value}')" title="${esc(sw.label)}" aria-label="${esc(sw.label)}" style="width:22px;height:22px;border-radius:9999px;background:${sw.value};border:2px solid ${active ? 'var(--md-on-surface)' : 'transparent'};box-shadow:${active ? '0 0 0 2px var(--md-primary)' : 'none'};cursor:pointer;"></button>`;
              }).join("")}
            </div>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1.35fr repeat(4, minmax(0, 1fr)); gap: 8px;">
          <div class="min-w-0">
            <label class="md-overline block mb-1">Security Zone</label>
            <select onchange="SR5GMLocationBuilder.setDraft('zone', this.value)" class="md-select w-full py-1.5 text-xs mono">
              ${ZONE_CODES.map(z => `<option value="${z}" ${draft.zone === z ? 'selected' : ''}>Zone ${z}</option>`).join("")}
            </select>
          </div>
          <div class="min-w-0">
            <label class="md-overline block mb-1">Host (0-12)</label>
            <input type="number" min="0" max="12" value="${draft.hostRating}" oninput="SR5GMLocationBuilder.setDraft('hostRating', this.value)" class="md-input w-full py-1.5 px-2 mono font-bold" />
          </div>
          <div class="min-w-0">
            <label class="md-overline block mb-1">Noise</label>
            <input type="number" min="0" max="12" value="${draft.noise}" oninput="SR5GMLocationBuilder.setDraft('noise', this.value)" class="md-input w-full py-1.5 px-2 mono font-bold" />
          </div>
          <div class="min-w-0">
            <label class="md-overline block mb-1">BG Count</label>
            <input type="number" min="0" max="12" value="${draft.bgCount}" oninput="SR5GMLocationBuilder.setDraft('bgCount', this.value)" class="md-input w-full py-1.5 px-2 mono font-bold" />
          </div>
          <div class="min-w-0">
            <label class="md-overline block mb-1">Ward Force</label>
            <input type="number" min="0" max="12" value="${draft.wardForce}" oninput="SR5GMLocationBuilder.setDraft('wardForce', this.value)" class="md-input w-full py-1.5 px-2 mono font-bold" />
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px;">
          <div class="min-w-0 space-y-1.5">
            <div>
              <label class="md-overline block mb-1">Background Count Aspect (SG p. 30)</label>
              <select onchange="SR5GMLocationBuilder.setDraft('bgcAspect', this.value)" class="md-select w-full py-1.5 text-xs">
                ${BGC_ASPECTS.map(a => `<option value="${esc(a)}" ${(draft.bgcAspect || 'Unaspected') === a ? 'selected' : ''}>${esc(a)}</option>`).join("")}
              </select>
            </div>
            ${(draft.bgcAspect === 'Tradition-Specific') ? `
              <div>
                <label class="md-overline block mb-1 text-[10px]">Specify Tradition</label>
                <input type="text" value="${esc(draft.bgcCustomTradition || '')}" oninput="SR5GMLocationBuilder.setDraft('bgcCustomTradition', this.value)" placeholder="e.g. Aztec, Norse, Chaos Magic, Wicca..." class="md-input w-full py-1.5 px-2 text-xs" />
              </div>
            ` : ''}
          </div>
          <div class="min-w-0">
            <label class="md-overline block mb-1">Linked Matrix Host (SR5 p. 233 WAN)</label>
            <select onchange="SR5GMLocationBuilder.setDraft('linkedHostId', this.value)" class="md-select w-full py-1.5 text-xs">
              <option value="">None (Standalone)</option>
              ${(window.SR5GMHostBuilder?.getHosts?.() || []).map(h => `<option value="${esc(h.id)}" ${draft.linkedHostId === h.id ? 'selected' : ''}>${esc(h.name)} (R${h.rating})</option>`).join("")}
            </select>
          </div>
          <div class="min-w-0">
            <label class="md-overline block mb-1">Linked Site Map / Mission</label>
            <select onchange="SR5GMLocationBuilder.setDraft('linkedMissionId', this.value)" class="md-select w-full py-1.5 text-xs">
              <option value="">Auto (Active Mission Site Map)</option>
              ${(window.SR5GMMissionBriefing?.getMissions?.() || []).map(m => `<option value="${esc(m.id)}" ${draft.linkedMissionId === m.id ? 'selected' : ''}>${esc(m.title || m.name || m.id)} (${(m.mapPins || []).length} pins)</option>`).join("")}
            </select>
          </div>
        </div>

        <details class="swn-hud-fold" ${modalFolds.astralMage ? 'open' : ''} ontoggle="SR5GMLocationBuilder.setModalFold('astralMage', this.open)">
          <summary class="swn-hud-fold-sum">
            <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>On-Call Astral Security Mage (&ldquo;Astral Spider&rdquo;)</span></span>
            <span class="swn-fold-meta mono">${esc(draft.astralMage?.tradition || 'Hermetic')} &bull; M${draft.astralMage?.rating ?? 4} &bull; ${draft.astralMage?.etaTurns ?? 2}T</span>
          </summary>
          <div class="swn-hud-fold-body space-y-2 text-xs">
            <div style="display: grid; grid-template-columns: 1.6fr 1.1fr 0.65fr 0.65fr; gap: 8px; align-items: end;">
              <div class="min-w-0">
                <label class="md-overline block mb-1 text-[10px]">Mage Name</label>
                <input type="text" value="${esc(draft.astralMage?.name || 'On-Call Security Mage')}" oninput="SR5GMLocationBuilder.setDraft('astralMage.name', this.value)" placeholder="Mage Name" class="md-input w-full py-1 px-2 text-xs" />
              </div>
              <div class="min-w-0">
                <label class="md-overline block mb-1 text-[10px]">Tradition</label>
                <input type="text" value="${esc(draft.astralMage?.tradition || 'Hermetic')}" oninput="SR5GMLocationBuilder.setDraft('astralMage.tradition', this.value)" placeholder="Tradition" class="md-input w-full py-1 px-2 text-xs" />
              </div>
              <div class="min-w-0">
                <label class="md-overline block mb-1 text-[10px]">Magic</label>
                <input type="number" min="0" max="12" value="${draft.astralMage?.rating ?? 4}" oninput="SR5GMLocationBuilder.setDraft('astralMage.rating', this.value)" title="Magic Rating" class="md-input w-full py-1 px-2 text-xs mono" />
              </div>
              <div class="min-w-0">
                <label class="md-overline block mb-1 text-[10px]">ETA (T)</label>
                <input type="number" min="0" max="20" value="${draft.astralMage?.etaTurns ?? 2}" oninput="SR5GMLocationBuilder.setDraft('astralMage.etaTurns', this.value)" title="Astral Travel ETA (Turns)" class="md-input w-full py-1 px-2 text-xs mono" />
              </div>
            </div>
          </div>
        </details>

        <details class="swn-hud-fold" ${modalFolds.countermeasures ? 'open' : ''} ontoggle="SR5GMLocationBuilder.setModalFold('countermeasures', this.open)">
          <summary class="swn-hud-fold-sum">
            <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Tri-Plane Facility Countermeasures</span></span>
            <span class="swn-fold-meta mono">${(draft.countermeasures || []).length} configured</span>
          </summary>
          <div class="swn-hud-fold-body space-y-2.5 text-xs">
            <div class="flex flex-wrap gap-1">
              ${getPresetCountermeasures().map(p => `
                <button type="button" onclick="SR5GMLocationBuilder.addDraftCountermeasurePreset('${esc(p.id)}')" class="md-chip text-[10px] py-0.5 px-2">+ ${esc(p.label)}</button>
              `).join("")}
            </div>
            ${(draft.countermeasures || []).length ? `
              <div class="space-y-1 max-h-36 overflow-y-auto pr-1">
                ${(draft.countermeasures || []).map(cm => `
                  <div class="md-card px-2 py-1 flex items-center justify-between gap-2 mono text-[10px]">
                    <span class="truncate"><b>[${esc((cm.plane || 'physical').toUpperCase())}]</b> ${esc(cm.label)} ${cm.triggerStage > 0 ? `(S${cm.triggerStage}+)` : ''} ${cm.noiseMod > 0 ? `(+${cm.noiseMod}N)` : ''} ${cm.bgcMod > 0 ? `(+${cm.bgcMod}BGC)` : ''}</span>
                    <button type="button" aria-label="Remove countermeasure" onclick="SR5GMLocationBuilder.removeDraftCountermeasure('${esc(cm.id)}')" class="md-icon-btn w-5 h-5 text-[10px] shrink-0">X</button>
                  </div>
                `).join("")}
              </div>
            ` : `<div class="md-body-sm text-[11px]">No custom countermeasures yet (defaults to the 6 standard SR5 defenses on load).</div>`}
            <div class="pt-2 border-t md-divider space-y-2">
              <div style="display: grid; grid-template-columns: 1.7fr 1fr 1fr; gap: 8px; align-items: end;">
                <div class="min-w-0">
                  <label class="md-overline block mb-1 text-[10px]">Custom Defense Name</label>
                  <input id="swn-loc-cm-label" type="text" placeholder="e.g. Halon Gas Vents" class="md-input w-full py-1 px-2 text-xs" />
                </div>
                <div class="min-w-0">
                  <label class="md-overline block mb-1 text-[10px]">Plane</label>
                  <select id="swn-loc-cm-plane" class="md-select w-full py-1 px-2 text-xs">
                    <option value="physical">Physical</option>
                    <option value="matrix">Matrix</option>
                    <option value="astral">Astral / Magic</option>
                  </select>
                </div>
                <div class="min-w-0">
                  <label class="md-overline block mb-1 text-[10px]">Auto-Trigger</label>
                  <select id="swn-loc-cm-stage" class="md-select w-full py-1 px-2 text-xs">
                    <option value="0">Manual Only</option>
                    <option value="1">Stage 1: Passive</option>
                    <option value="2">Stage 2: Active</option>
                    <option value="3">Stage 3: Lockdown</option>
                  </select>
                </div>
              </div>
              <div style="display: grid; grid-template-columns: 2fr 0.6fr 0.6fr auto auto; gap: 8px; align-items: end;">
                <div class="min-w-0">
                  <label class="md-overline block mb-1 text-[10px]">Rule Effect / Notes</label>
                  <input id="swn-loc-cm-detail" type="text" placeholder="Force, Rating, DV, trigger condition..." class="md-input w-full py-1 px-2 text-xs" />
                </div>
                <div class="min-w-0">
                  <label class="md-overline block mb-1 text-[10px]">+Noise</label>
                  <input id="swn-loc-cm-noise" type="number" min="0" max="12" value="0" class="md-input w-full py-1 px-2 text-xs mono" />
                </div>
                <div class="min-w-0">
                  <label class="md-overline block mb-1 text-[10px]">+BGC</label>
                  <input id="swn-loc-cm-bgc" type="number" min="0" max="12" value="0" class="md-input w-full py-1 px-2 text-xs mono" />
                </div>
                <label class="flex items-center gap-1 text-[11px] pb-1.5 cursor-pointer whitespace-nowrap"><input id="swn-loc-cm-on" type="checkbox" /><span>Default ON</span></label>
                <button type="button" onclick="SR5GMLocationBuilder.addDraftCustomCountermeasureFromInputs()" class="md-btn-tonal py-1.5 px-3 text-xs whitespace-nowrap">+ Add</button>
              </div>
            </div>
          </div>
        </details>

        <details class="swn-hud-fold" ${modalFolds.rooms ? 'open' : ''} ontoggle="SR5GMLocationBuilder.setModalFold('rooms', this.open)">
          <summary class="swn-hud-fold-sum">
            <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Rooms &amp; Zones</span></span>
            <span class="swn-fold-meta mono">${(draft.rooms || []).length} rooms</span>
          </summary>
          <div class="swn-hud-fold-body space-y-2 text-xs">
            ${(draft.rooms || []).length ? `
              <div class="space-y-1 max-h-32 overflow-y-auto pr-1 mono text-[10px]">
                ${(draft.rooms || []).map(rm => `
                  <div class="md-card px-2 py-1 flex items-center justify-between gap-2">
                    <span class="truncate"><b>${esc(rm.name)}</b> &bull; Sec: ${esc(rm.security)} &bull; Mtx: ${esc(rm.matrixHost)} &bull; Mag: ${esc(rm.magicWard)}</span>
                    <button type="button" aria-label="Remove room" onclick="SR5GMLocationBuilder.removeDraftRoom('${esc(rm.id)}')" class="md-icon-btn w-5 h-5 text-[10px] shrink-0">X</button>
                  </div>
                `).join("")}
              </div>
            ` : `<div class="md-body-sm text-[11px]">No rooms defined yet. Add rooms here or import them from the Site Map.</div>`}
            <div style="display: grid; grid-template-columns: 1.3fr 1fr 1fr 1fr auto; gap: 6px; align-items: end;">
              <div class="min-w-0">
                <label class="md-overline block mb-1 text-[10px]">Room Name</label>
                <input id="swn-loc-draft-room-name" type="text" placeholder="e.g. Security Hub" class="md-input w-full py-1 px-2 text-xs" />
              </div>
              <div class="min-w-0">
                <label class="md-overline block mb-1 text-[10px]">Physical Sec</label>
                <input id="swn-loc-draft-room-sec" type="text" placeholder="Maglock R4" class="md-input w-full py-1 px-2 text-xs" />
              </div>
              <div class="min-w-0">
                <label class="md-overline block mb-1 text-[10px]">Matrix</label>
                <input id="swn-loc-draft-room-mtx" type="text" placeholder="Host R${draft.hostRating || 5}" class="md-input w-full py-1 px-2 text-xs" />
              </div>
              <div class="min-w-0">
                <label class="md-overline block mb-1 text-[10px]">Magic / Ward</label>
                <input id="swn-loc-draft-room-mag" type="text" placeholder="Ward F${draft.wardForce || 4}" class="md-input w-full py-1 px-2 text-xs" />
              </div>
              <button type="button" onclick="SR5GMLocationBuilder.addDraftRoomFromInputs()" class="md-btn-tonal py-1.5 px-2.5 text-xs whitespace-nowrap">+ Room</button>
            </div>
          </div>
        </details>

        <details class="swn-hud-fold" ${modalFolds.chase ? 'open' : ''} ontoggle="SR5GMLocationBuilder.setModalFold('chase', this.open)">
          <summary class="swn-hud-fold-sum">
            <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Exfil Route &amp; Chase Hazards</span></span>
            <span class="swn-fold-meta mono">${esc(draft.exfilTerrain || 'urban')} &bull; ${(draft.chaseHazards || []).length} hazards</span>
          </summary>
          <div class="swn-hud-fold-body space-y-2 text-xs">
            <div>
              <label class="md-overline block mb-1 text-[10px]">Default Exfil Terrain</label>
              <select onchange="SR5GMLocationBuilder.setDraft('exfilTerrain', this.value)" class="md-select w-full py-1 px-2 text-xs">
                ${EXFIL_TERRAINS.map(t => `<option value="${t.id}" ${(draft.exfilTerrain || 'urban') === t.id ? 'selected' : ''}>${esc(t.label)}</option>`).join("")}
              </select>
            </div>
            <div class="flex flex-wrap gap-1">
              ${CHASE_HAZARD_PRESETS.map(p => `
                <button type="button" onclick="SR5GMLocationBuilder.addDraftChaseHazardPreset('${esc(p.id)}')" class="md-chip text-[10px] py-0.5 px-2">+ ${esc(p.label)}</button>
              `).join("")}
            </div>
            ${(draft.chaseHazards || []).length ? `
              <div class="space-y-1 max-h-28 overflow-y-auto pr-1 mono text-[10px]">
                ${(draft.chaseHazards || []).map(hz => `
                  <div class="md-card px-2 py-1 flex items-center justify-between gap-2">
                    <span class="truncate"><b>[${esc((hz.plane || 'physical').toUpperCase())}]</b> ${esc(hz.label)} ${hz.thresholdMod ? `(+${hz.thresholdMod} Thresh)` : ''} ${hz.hndMod ? `(${hz.hndMod} Hnd)` : ''}</span>
                    <button type="button" aria-label="Remove chase hazard" onclick="SR5GMLocationBuilder.removeDraftChaseHazard('${esc(hz.id)}')" class="md-icon-btn w-5 h-5 text-[10px] shrink-0">X</button>
                  </div>
                `).join("")}
              </div>
            ` : `<div class="md-body-sm text-[11px]">No chase hazards yet — add roadblocks, GridGuide traps, shortcuts, or astral tails above.</div>`}
            <div style="display: grid; grid-template-columns: 1.5fr 0.9fr 0.6fr 0.6fr auto; gap: 6px; align-items: end;">
              <div class="min-w-0">
                <label class="md-overline block mb-1 text-[10px]">Custom Hazard</label>
                <input id="swn-loc-hz-label" type="text" placeholder="e.g. Flooding Underpass" class="md-input w-full py-1 px-2 text-xs" />
              </div>
              <div class="min-w-0">
                <label class="md-overline block mb-1 text-[10px]">Plane</label>
                <select id="swn-loc-hz-plane" class="md-select w-full py-1 px-1.5 text-xs">
                  <option value="physical">Physical</option>
                  <option value="matrix">Matrix</option>
                  <option value="astral">Astral</option>
                </select>
              </div>
              <div class="min-w-0">
                <label class="md-overline block mb-1 text-[10px]">+Thresh</label>
                <input id="swn-loc-hz-thresh" type="number" min="0" max="6" value="1" class="md-input w-full py-1 px-1.5 text-xs mono" />
              </div>
              <div class="min-w-0">
                <label class="md-overline block mb-1 text-[10px]">Hnd</label>
                <input id="swn-loc-hz-hnd" type="number" min="-6" max="0" value="-1" class="md-input w-full py-1 px-1.5 text-xs mono" />
              </div>
              <button type="button" onclick="SR5GMLocationBuilder.addDraftCustomChaseHazardFromInputs()" class="md-btn-tonal py-1.5 px-2.5 text-xs whitespace-nowrap">+ Add</button>
            </div>
            <input id="swn-loc-hz-detail" type="text" placeholder="Hazard notes / stunt effect / escape condition..." class="md-input w-full py-1 px-2 text-xs" />
          </div>
        </details>

        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="md-overline block mb-1">Lighting</label>
            <select onchange="SR5GMLocationBuilder.setDraft('light', this.value)" class="md-select w-full py-1.5 text-xs">
              ${LIGHT_OPTS.map(o => `<option value="${esc(o)}" ${draft.light === o ? 'selected' : ''}>${esc(o)}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="md-overline block mb-1">Visibility</label>
            <select onchange="SR5GMLocationBuilder.setDraft('visibility', this.value)" class="md-select w-full py-1.5 text-xs">
              ${VIS_OPTS.map(o => `<option value="${esc(o)}" ${draft.visibility === o ? 'selected' : ''}>${esc(o)}</option>`).join("")}
            </select>
          </div>
        </div>

        <div>
          <label class="md-overline block mb-1">GM Security &amp; Notes</label>
          <textarea rows="3" oninput="SR5GMLocationBuilder.setDraft('notes', this.value)" placeholder="Exits, patrol routes, maglocks, cameras, astral defenses..." class="md-input w-full text-xs">${esc(draft.notes)}</textarea>
        </div>
        <div>
          <label class="md-overline block mb-1" style="color: var(--md-error);">GM-Only Secrets / Twists (Hidden in Player-Safe)</label>
          <textarea rows="2" oninput="SR5GMLocationBuilder.setDraft('secrets', this.value)" placeholder="Hidden traps, double-crosses, secret wards..." class="md-input w-full text-xs">${esc(draft.secrets)}</textarea>
        </div>

        <div class="flex items-center justify-end gap-2 pt-2 border-t md-divider">
          <button type="button" onclick="SR5GMLocationBuilder.cancelEdit()" class="md-btn-outlined py-1.5 px-3 text-xs">Cancel</button>
          <button type="button" onclick="SR5GMLocationBuilder.saveDraftLocation()" class="md-btn-filled py-1.5 px-4 text-xs">
            ${editingId ? 'Save Changes' : '+ Save Location to Library'}
          </button>
        </div>
      </div>
    `;
  }

  function renderCreateModal() {
    if (typeof document === "undefined" || !document.body) return;
    let m = document.getElementById("swn-location-editor-modal");
    if (!m) {
      m = document.createElement("div");
      m.id = "swn-location-editor-modal";
      m.className = "fixed inset-0 z-50 flex items-center justify-center p-4";
      m.style.zIndex = "70";
      m.style.backgroundColor = "rgba(8, 10, 15, 0.84)";
      m.addEventListener?.("click", (ev) => { if (ev.target === m) closeCreateModal(); });
      document.body.appendChild?.(m);
    }
    m.innerHTML = `
      <div class="md-dialog max-w-2xl w-full flex flex-col overflow-hidden" style="max-height: calc(100vh - 150px); margin-bottom: 56px;" role="dialog" aria-modal="true" aria-label="${editingId ? 'Update Location' : 'Create Location'}">
        <div class="flex items-center justify-between gap-2 px-5 py-3 border-b md-divider">
          <div>
            <span class="md-overline text-[10px] block">${editingId ? 'Editing Saved Site' : 'New Reusable Site'}</span>
            <span class="md-headline text-base">${editingId ? 'Update Location' : 'Create Location'}</span>
          </div>
          <button type="button" onclick="SR5GMLocationBuilder.closeCreateModal()" class="md-icon-btn w-7 h-7 text-xs" aria-label="Close">X</button>
        </div>
        <div class="p-5 overflow-y-auto flex-1">${renderLocationFormHtml()}</div>
      </div>
    `;
    m.classList?.remove?.("hidden");
  }

  function renderLocationCard({ loc, idx }) {
    const isLoaded = loc.id === activeLoadedId;
    const zoneBadge = ["AAA", "AA"].includes(loc.zone) ? "md-badge-error" : (loc.zone === "Z" ? "md-badge-tertiary" : "md-badge-primary");
    const cardBorder = getCardBorderColor(loc);
    const cardStyle = [
      "min-width: 0; max-width: 100%; overflow: hidden;",
      isLoaded ? "outline: 1px solid var(--md-primary);" : "",
      cardBorder ? `border-left: 3px solid ${cardBorder};` : ""
    ].filter(Boolean).join(" ");
    const groupTag = String(loc.group || "").trim();

    return `
      <div class="${isLoaded ? 'md-card-high' : 'md-card-inner'} p-4 flex flex-col justify-between gap-3 text-xs min-w-0 overflow-hidden" style="${cardStyle}">
        <div class="space-y-2 min-w-0" style="min-width: 0; max-width: 100%;">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="text-sm font-bold truncate">${esc(loc.name)}</div>
              <div class="md-body-sm truncate">${esc(loc.district)}</div>
              ${groupTag ? `<span class="md-badge-secondary px-1.5 py-0.5 mono text-[10px] inline-block mt-1">${esc(groupTag)}</span>` : ""}
            </div>
            ${window.SR5Appearance?.renderZoneBadge ? window.SR5Appearance.renderZoneBadge(loc.zone) : `<span class="${zoneBadge} px-2.5 py-0.5 mono font-bold shrink-0">Zone ${esc(loc.zone)}</span>`}
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center mono">
            <div class="md-card p-1.5"><div class="md-overline text-[10px]">Host</div><b style="color: var(--md-primary);">R${loc.hostRating}</b></div>
            <div class="md-card p-1.5"><div class="md-overline text-[10px]">Noise</div><b>${Number(loc.noise || 0) > 0 ? "-" + loc.noise : "0"}</b></div>
            <div class="md-card p-1.5"><div class="md-overline text-[10px]">BG Cnt</div><b style="color: var(--md-tertiary);">${Number(loc.bgCount || 0) > 0 ? "-" + loc.bgCount : "0"}</b></div>
            <div class="md-card p-1.5"><div class="md-overline text-[10px]">Ward</div><b>F${loc.wardForce}</b></div>
          </div>

          <div class="flex flex-wrap gap-1.5 mono text-[11px]">
            <span class="md-badge-secondary px-2 py-0.5">Light: ${esc(loc.light)}</span>
            <span class="md-badge-secondary px-2 py-0.5">Vis: ${esc(loc.visibility)}</span>
            ${loc.bgcAspect && loc.bgcAspect !== 'Unaspected' ? `<span class="md-badge-tertiary px-2 py-0.5">BGC: ${esc(loc.bgcAspect === 'Tradition-Specific' && loc.bgcCustomTradition ? loc.bgcCustomTradition : loc.bgcAspect)}</span>` : ''}
            ${loc.linkedHostId ? `<span class="md-badge-primary px-2 py-0.5">Host Linked</span>` : ''}
            ${loc.linkedMissionId ? `<span class="md-badge-secondary px-2 py-0.5">Map Linked</span>` : ''}
            ${(loc.countermeasures || []).length ? `<span class="md-badge-secondary px-2 py-0.5">${loc.countermeasures.length} Defenses</span>` : ''}
            ${(loc.chaseHazards || []).length ? `<span class="md-badge-secondary px-2 py-0.5">${loc.chaseHazards.length} Chase Hazards</span>` : ''}
          </div>

          ${(() => {
            const unlinked = !playerSafeLocations ? getUnlinkedMapDevices(loc.id) : [];
            if (!unlinked.length) return "";
            const cms = Array.isArray(loc.countermeasures) ? loc.countermeasures : [];
            return `
              <div class="md-card p-2.5 space-y-1.5" data-swn-unlinked-map-inbox="${esc(loc.id)}" style="border-left: 3px solid var(--md-primary);">
                <div class="flex items-center justify-between gap-2">
                  <span class="md-overline text-[10px]" style="color: var(--md-primary);">Unlinked Site Map Defenses (${unlinked.length})</span>
                  <span class="md-body-sm text-[10px]">Needs connection</span>
                </div>
                <div class="space-y-1">
                  ${unlinked.slice(0, 4).map(dev => `
                    <div class="flex flex-wrap items-center justify-between gap-1 text-[10px] mono">
                      <span class="truncate"><b>[${esc(dev.plane.toUpperCase())}]</b> ${esc(dev.label)}</span>
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="SR5GMLocationBuilder.createCountermeasureFromMapDevice('${esc(loc.id)}','${esc(dev.mapRef)}')" class="md-btn-tonal py-0 px-1.5 text-[10px]">+ Create</button>
                        ${cms.length ? `<select onchange="if(this.value) SR5GMLocationBuilder.linkMapDeviceToCountermeasure('${esc(loc.id)}','${esc(dev.mapRef)}',this.value)" class="md-select py-0 px-1 text-[10px]"><option value="">Link...</option>${cms.map(c => `<option value="${esc(c.id)}">${esc(c.label)}</option>`).join("")}</select>` : ''}
                        <button type="button" onclick="SR5GMLocationBuilder.dismissMapDevice('${esc(loc.id)}','${esc(dev.mapRef)}')" class="md-icon-btn w-4 h-4 text-[9px]" title="Dismiss">X</button>
                      </div>
                    </div>
                  `).join("")}
                </div>
              </div>
            `;
          })()}

          ${!playerSafeLocations && loc.notes ? `<div class="md-body-sm leading-relaxed">${esc(loc.notes)}</div>` : ''}
          ${!playerSafeLocations && loc.secrets ? `<div class="md-card p-2 rounded-lg" style="border-left: 3px solid var(--md-error);"><span class="md-overline block text-[10px]" style="color: var(--md-error);">GM Secrets / Twist</span><div class="mt-0.5">${esc(loc.secrets)}</div></div>` : ''}

          <!-- SHARED ROOMS REGISTRY (TWO-WAY SYNC TO SITE MAP, SECURITY, MATRIX & MAGIC) -->
          <div class="pt-2 border-t md-divider space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <span class="md-overline text-[10px]">Rooms &amp; Zones (${(loc.rooms || []).length})</span>
              <div class="flex gap-1">
                <button type="button" onclick="SR5GMLocationBuilder.syncRoomsToSiteMap('${esc(loc.id)}')" class="md-btn-outlined py-0 px-1.5 text-[10px]" title="Push rooms to Run Planner Site Map (Security/Matrix/Magic)">&rarr; Site Map</button>
                <button type="button" onclick="SR5GMLocationBuilder.importRoomsFromSiteMap('${esc(loc.id)}')" class="md-btn-outlined py-0 px-1.5 text-[10px]" title="Pull rooms &amp; pins from Run Planner Site Map">&larr; Site Map</button>
              </div>
            </div>
            ${(loc.rooms || []).length ? `
              <div class="space-y-1 mono text-[10px] min-w-0" style="min-width: 0; max-width: 100%;">
                ${loc.rooms.map(rm => `
                  <div class="md-card px-2 py-1 flex items-center justify-between gap-1 min-w-0" style="min-width: 0; max-width: 100%;">
                    <span class="truncate min-w-0 flex-1" style="min-width: 0; flex: 1 1 0%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;"><b>${esc(rm.name)}</b> &bull; Sec: ${esc(rm.security)} &bull; Mtx: ${esc(rm.matrixHost)} &bull; Mag: ${esc(rm.magicWard)}</span>
                  </div>
                `).join("")}
              </div>
            ` : `<div class="md-body-sm text-[10px]">No rooms yet — use <b>Edit</b> or <b>&larr; Site Map</b>.</div>`}
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t md-divider">
          <div class="flex gap-1.5">
            <button type="button" onclick="SR5GMLocationBuilder.editLocation(${idx})" class="md-btn-outlined py-1 px-2.5 text-xs">Edit</button>
            <button type="button" onclick="SR5GMLocationBuilder.cloneLocation(${idx})" class="md-btn-outlined py-1 px-2 text-xs">Clone</button>
            <button aria-label="Remove" type="button" onclick="SR5GMLocationBuilder.deleteLocation(${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" onclick="SR5GMLocationBuilder.launchExfilChase(${idx})" class="md-btn-tonal py-1.5 px-2.5 text-xs" title="Launch Exfil Chase pre-loaded with this Location's terrain, zone pursuers &amp; hazards">Exfil Chase &rarr;</button>
            <button type="button" onclick="SR5GMLocationBuilder.loadIntoEncounter(${idx})" class="${isLoaded ? 'md-btn-tonal' : 'md-btn-filled'} py-1.5 px-3 text-xs">
              ${isLoaded ? '&#10003; Loaded in Encounter' : 'Load into Encounter &rarr;'}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function buildGroupedBuckets(visible) {
    const map = new Map();
    for (const item of visible) {
      let key = "Ungrouped";
      if (groupBy === "group") {
        key = String(item.loc.group || "").trim() || "Ungrouped";
      } else if (groupBy === "zone") {
        key = `Zone ${item.loc.zone || "B"}`;
      } else if (groupBy === "district") {
        const raw = String(item.loc.district || "").trim();
        key = (raw.split("//")[0] || raw || "Uncategorized").trim();
      }
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    }
    const entries = Array.from(map.entries());
    if (groupBy === "zone") {
      entries.sort((a, b) => {
        const za = ZONE_CODES.indexOf(a[0].replace(/^Zone\s+/, ""));
        const zb = ZONE_CODES.indexOf(b[0].replace(/^Zone\s+/, ""));
        return (za < 0 ? 99 : za) - (zb < 0 ? 99 : zb);
      });
    } else {
      entries.sort((a, b) => {
        if (a[0] === "Ungrouped") return 1;
        if (b[0] === "Ungrouped") return -1;
        return a[0].localeCompare(b[0]);
      });
    }
    return entries;
  }

  function renderPanel(gmState) {
    const q = filterQuery.trim().toLowerCase();
    const visible = locations
      .map((loc, idx) => ({ loc, idx }))
      .filter(({ loc }) => !q || `${loc.name} ${loc.district} ${loc.group || ""} ${loc.zone} ${loc.notes}`.toLowerCase().includes(q));
    const activeLoc = locations.find(l => l.id === activeLoadedId) || null;

    const listBodyHtml = !visible.length
      ? '<div class="md-body-sm p-2">No locations match filter. Click + New Location above to create one!</div>'
      : (groupBy === "none"
        ? `<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">${visible.map(renderLocationCard).join("")}</div>`
        : `<div class="space-y-4">
            ${buildGroupedBuckets(visible).map(([groupKey, items]) => {
              const collapsed = !!collapsedGroups[groupKey];
              const safeKeyAttr = esc(groupKey).replace(/'/g, "\\'");
              return `
                <div class="space-y-2.5">
                  <button type="button" onclick="SR5GMLocationBuilder.toggleGroupCollapse('${safeKeyAttr}')" class="swn-loc-group-header w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-left" style="background: var(--md-surface-container-high); border: 1px solid var(--md-outline-variant);">
                    <span class="flex items-center gap-2 mono text-xs font-bold">
                      <span>${collapsed ? "&#9656;" : "&#9662;"}</span>
                      <span>${esc(groupKey)}</span>
                    </span>
                    <span class="md-badge-secondary px-2 py-0.5 mono text-[10px]">${items.length}</span>
                  </button>
                  ${collapsed ? "" : `<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">${items.map(renderLocationCard).join("")}</div>`}
                </div>
              `;
            }).join("")}
          </div>`);

    return `
      <div class="space-y-5">
        ${activeLoc ? `
          <div class="md-card p-4 flex flex-wrap items-center justify-between gap-3" style="outline: 1px solid var(--md-primary);">
            <div class="text-xs mono">
              <span class="md-badge-primary px-2 py-0.5 font-bold mr-2">ACTIVE ENCOUNTER SITE</span>
              <b class="text-sm">${esc(activeLoc.name)}</b> (Zone ${esc(activeLoc.zone)} | Host R${activeLoc.hostRating} | Noise -${activeLoc.noise} | BG -${activeLoc.bgCount} | Ward F${activeLoc.wardForce})
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button type="button" onclick="SR5GMOverwatch.setGmSubTab('tracker')" class="md-btn-tonal py-1 px-3 text-xs">Open Combat Tracker</button>
              <button type="button" onclick="SR5GMOverwatch.setGmSubTab('security')" class="md-btn-filled py-1 px-3 text-xs">Open Security &amp; HTR</button>
            </div>
          </div>
        ` : ''}

        <!-- FULL-WIDTH SAVED LOCATIONS LIBRARY (CREATE/EDIT IN MODAL POPOUT) -->
        <section class="min-w-0 md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
            <div>
              <span class="md-overline">Worldbuilding &amp; Scene Presets</span>
              <h2 class="md-headline">Location Builder (${locations.length} Saved Sites)</h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="SR5GMLocationBuilder.togglePlayerSafe()" class="${playerSafeLocations ? 'md-chip selected' : 'swn-chip-tonal'}" style="height:30px;">${playerSafeLocations ? '&#10003; Player-Safe ON' : 'Preview Player-Safe'}</button>
              <button type="button" onclick="SR5GMLocationBuilder.exportPlayerSafeHtml()" class="md-btn-outlined py-1.5 px-3 text-xs">Player-Safe (.html)</button>
              <button type="button" onclick="SR5GMLocationBuilder.exportJson()" class="md-btn-outlined py-1.5 px-3 text-xs">Export</button>
              <label class="md-btn-tonal py-1.5 px-3 text-xs cursor-pointer">
                <span>Import</span>
                <input type="file" accept=".json" onchange="SR5GMLocationBuilder.importJson(this)" class="hidden" />
              </label>
              <button type="button" onclick="SR5GMLocationBuilder.openCreateModal()" class="md-btn-filled py-1.5 px-3.5 text-xs">+ New Location</button>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <input type="text" value="${esc(filterQuery)}" placeholder="Filter locations by name, district, group, zone (AAA, Z) or notes..."
              oninput="SR5GMLocationBuilder.setFilter(this.value)" class="md-search-bar flex-1 min-w-[220px]" style="height:38px;" />
            <div class="flex items-center gap-1.5">
              <label class="md-overline text-[10px]">Group:</label>
              <select aria-label="Group locations by" onchange="SR5GMLocationBuilder.setGroupBy(this.value)" class="md-select py-1.5 px-2.5 text-xs mono" style="height:38px;">
                <option value="none" ${groupBy === "none" ? "selected" : ""}>None (Flat)</option>
                <option value="group" ${groupBy === "group" ? "selected" : ""}>Custom Group</option>
                <option value="zone" ${groupBy === "zone" ? "selected" : ""}>Security Zone</option>
                <option value="district" ${groupBy === "district" ? "selected" : ""}>District</option>
              </select>
            </div>
            <div class="flex items-center gap-1.5">
              <label class="md-overline text-[10px]">Borders:</label>
              <select aria-label="Border color coding" onchange="SR5GMLocationBuilder.setBorderColorMode(this.value)" class="md-select py-1.5 px-2.5 text-xs mono" style="height:38px;">
                <option value="custom" ${borderColorMode === "custom" ? "selected" : ""}>Custom Color</option>
                <option value="zone" ${borderColorMode === "zone" ? "selected" : ""}>By Zone</option>
                <option value="off" ${borderColorMode === "off" ? "selected" : ""}>Off</option>
              </select>
            </div>
          </div>

          ${listBodyHtml}
        </section>
      </div>
    `;
  }

  function openLocationEditById(locId) {
    if (!locId) return false;
    const idx = locations.findIndex(l => l && l.id === locId);
    if (idx < 0) return false;
    if (window.SR5GMOverwatch?.setViewTab) {
      window.SR5GMOverwatch.setViewTab("run_planner", "locations");
    }
    editLocation(idx);
    return true;
  }

  return {
    getLocations,
    openLocationEditById,
    addRoom,
    removeRoom,
    addRoomFromPrompt,
    syncRoomsToSiteMap,
    importRoomsFromSiteMap,
    openPopout,
    closePopout,
    openCreateModal,
    closeCreateModal,
    setModalFold,
    setDraft,
    setFilter,
    setGroupBy,
    setBorderColorMode,
    toggleGroupCollapse,
    saveDraftLocation,
    addDraftCountermeasurePreset,
    addDraftCustomCountermeasureFromInputs,
    removeDraftCountermeasure,
    addDraftRoomFromInputs,
    removeDraftRoom,
    addDraftChaseHazardPreset,
    addDraftCustomChaseHazardFromInputs,
    removeDraftChaseHazard,
    saveChaseHazardsFromTracker,
    launchExfilChase,
    saveSecurityStateFromEngine,
    getUnlinkedMapDevices,
    createCountermeasureFromMapDevice,
    linkMapDeviceToCountermeasure,
    dismissMapDevice,
    editLocation,
    cancelEdit,
    cloneLocation,
    deleteLocation,
    loadIntoEncounter,
    togglePlayerSafe,
    exportPlayerSafeHtml,
    exportJson,
    importJson,
    renderPanel
  };
})();
