/**
 * SIXTH WORLD NEXUS UI - PHASE 3: CHASE & VEHICLE COMBAT TRACKER (window.SR5GMChaseTracker)
 * Tracks SR5 Range Categories (Close -> Extreme), Speed, Handling, Body/Armor,
 * Sensor Locks, Ramming DV reference, and Passenger Cover/Positions (no dice rollers).
 */
window.SR5GMChaseTracker = (function() {
  const STORAGE_KEY = "chummernext_gm_chase_v1";

  function escJs(s) {
    return window.escJs ? window.escJs(s) : String(s ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/"/g, "&quot;");
  }

  const RANGE_BANDS = [
    { id: 0, label: "Close / Boarding", dist: "0–5m",     rangedNote: "Melee / Ram / Boarding" },
    { id: 1, label: "Short",            dist: "6–50m",    rangedNote: "Close Pursuit (Short)" },
    { id: 2, label: "Medium",           dist: "51–250m",  rangedNote: "Highway Range (Med -1)" },
    { id: 3, label: "Long",             dist: "251–500m", rangedNote: "Rifle / Sniper (Long -3)" },
    { id: 4, label: "Extreme / Escape", dist: "500m+",    rangedNote: "Edge of Sight (Ext -6 / Escaping)" }
  ];

  const SYMMETRIC_BANDS = [
    { pos: -4, shortLabel: "Ext. Behind",  dist: "500m+",    mod: "-6" },
    { pos: -3, shortLabel: "Long Behind",  dist: "251–500m", mod: "-3" },
    { pos: -2, shortLabel: "Med Behind",   dist: "51–250m",  mod: "-1" },
    { pos: -1, shortLabel: "Short Behind", dist: "6–50m",    mod: "0" },
    { pos:  0, shortLabel: "CLOSE / PLAYER",dist: "0–5m",    mod: "Ram/Board" },
    { pos:  1, shortLabel: "Short Ahead",  dist: "6–50m",    mod: "0" },
    { pos:  2, shortLabel: "Med Ahead",    dist: "51–250m",  mod: "-1" },
    { pos:  3, shortLabel: "Long Ahead",   dist: "251–500m", mod: "-3" },
    { pos:  4, shortLabel: "Ext. Ahead",   dist: "500m+",    mod: "-6" }
  ];

  function getSymmetricBandInfo(pos) {
    const p = Math.max(-4, Math.min(4, Number(pos || 0)));
    return SYMMETRIC_BANDS.find((b) => b.pos === p) || SYMMETRIC_BANDS[4];
  }

  const TERRAINS = [
    { id: "highway", label: "Open Highway / Clear",        threshold: 1, hndMod: 0,  note: "High speed allowed; minimal obstacles." },
    { id: "urban",   label: "Urban Traffic / City Streets",threshold: 2, hndMod: -1, note: "Crosswalks, traffic lights & civilian cars." },
    { id: "barrens", label: "Rain-Slick / Barrens Off-Road",threshold: 3, hndMod: -2, note: "Potholes, debris, poor traction & dim light." },
    { id: "alleys",  label: "Tight Alleys / High-Speed",   threshold: 4, hndMod: -3, note: "Hairpin turns, narrow clearance, high crash risk." }
  ];

  const COVER_OPTS = [
    { id: "inside",  label: "Inside (+4 Good Cover)" },
    { id: "leaning", label: "Leaning Out (+2 Partial)" },
    { id: "exposed", label: "Exposed / Bike (0 Cover)" }
  ];

  const HAZARD_PRESETS = [
    { id: "hz_roadblock", label: "KE Roadblock / Spike Strips", detail: "Police barricade with deployable tire spikes (Ram or Stunt to bypass).", plane: "physical", thresholdMod: 2, hndMod: -1 },
    { id: "hz_gridguide", label: "GridGuide Speed Limiter",     detail: "Host/GridGuide locks traffic signals & throttles autopilot vehicles (Matrix hack -> G.O.D. OS).", plane: "matrix", thresholdMod: 1, hndMod: -2 },
    { id: "hz_tunnel",    label: "Smuggler Tunnel Shortcut",    detail: "Tight underground service tunnel; breaks LOS from aerial drones if Stunt succeeds.", plane: "physical", thresholdMod: 1, hndMod: -1 },
    { id: "hz_bridge",    label: "Drawbridge / Toll Gate",      detail: "Closing security barrier / toll checkpoint across escape artery.", plane: "physical", thresholdMod: 2, hndMod: 0 },
    { id: "hz_drones",    label: "Pursuit Drone Ambush",        detail: "2x Roto-Drones / Fly-Spies dropping in from rooftop relay.", plane: "physical", thresholdMod: 1, hndMod: -1 },
    { id: "hz_astral",    label: "Astral Spirit Tail",          detail: "Bound Security Spirit tracking vehicle aura across Astral plane.", plane: "astral", thresholdMod: 0, hndMod: 0 }
  ];

  const ZONE_PURSUER_SPECS = {
    AAA: [
      { name: "HTR Armored Roadmaster", handling: "3/3", speed: 4, accel: 1, body: 18, armor: 18, pilot: 3, sensor: 4, pilotPool: 14, isDrone: false },
      { name: "KE Pursuit Interceptor", handling: "5/4", speed: 6, accel: 3, body: 11, armor: 10, pilot: 3, sensor: 3, pilotPool: 13, isDrone: false },
      { name: "MCT-Nissan Roto-Drone",  handling: "4/4", speed: 4, accel: 2, body: 4,  armor: 4,  pilot: 3, sensor: 3, pilotPool: 8,  isDrone: true }
    ],
    AA: [
      { name: "HTR Armored Van",        handling: "3/3", speed: 4, accel: 1, body: 16, armor: 16, pilot: 2, sensor: 3, pilotPool: 13, isDrone: false },
      { name: "KE Pursuit Cruiser",     handling: "4/3", speed: 5, accel: 2, body: 11, armor: 10, pilot: 2, sensor: 3, pilotPool: 12, isDrone: false }
    ],
    A: [
      { name: "KE Patrol Cruiser",      handling: "4/3", speed: 5, accel: 2, body: 11, armor: 8,  pilot: 2, sensor: 3, pilotPool: 11, isDrone: false },
      { name: "Security Pursuit Bike",  handling: "5/4", speed: 5, accel: 3, body: 8,  armor: 6,  pilot: 2, sensor: 2, pilotPool: 11, isDrone: false }
    ],
    B: [
      { name: "KE Patrol Cruiser",      handling: "4/3", speed: 4, accel: 2, body: 11, armor: 8,  pilot: 2, sensor: 2, pilotPool: 10, isDrone: false }
    ],
    C: [
      { name: "Local Patrol Sedan",     handling: "4/3", speed: 4, accel: 2, body: 10, armor: 6,  pilot: 1, sensor: 2, pilotPool: 9,  isDrone: false },
      { name: "Security Street Bike",   handling: "5/3", speed: 5, accel: 2, body: 7,  armor: 4,  pilot: 1, sensor: 2, pilotPool: 9,  isDrone: false }
    ],
    D: [
      { name: "Neighborhood Watch Technical", handling: "3/4", speed: 3, accel: 1, body: 12, armor: 6, pilot: 1, sensor: 2, pilotPool: 8, isDrone: false }
    ],
    E: [
      { name: "Go-Gang Chopper #1",     handling: "4/4", speed: 5, accel: 2, body: 8,  armor: 6,  pilot: 1, sensor: 1, pilotPool: 9,  isDrone: false }
    ],
    Z: [
      { name: "Go-Gang Armored Technical", handling: "3/4", speed: 4, accel: 1, body: 14, armor: 8, pilot: 1, sensor: 1, pilotPool: 9, isDrone: false },
      { name: "Go-Gang Outrider Bike",  handling: "4/4", speed: 5, accel: 3, body: 8,  armor: 6,  pilot: 1, sensor: 1, pilotPool: 9,  isDrone: false }
    ]
  };

  const QUICK_STORAGE_KEY = "swn_chase_quick_pursuers_v1";

  let quickConfig = (() => {
    try {
      const raw = localStorage.getItem(QUICK_STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          custom: Array.isArray(p.custom) ? p.custom : [],
          hiddenDefaultIds: Array.isArray(p.hiddenDefaultIds) ? p.hiddenDefaultIds : []
        };
      }
    } catch (_) {}
    return { custom: [], hiddenDefaultIds: [] };
  })();

  function saveQuickConfig() {
    try { localStorage.setItem(QUICK_STORAGE_KEY, JSON.stringify(quickConfig)); } catch (_) {}
  }

  function getQuickPursuers() {
    const defaults = (window.SR5Registry?.getCollection?.("reference_tables", "chasePursuers", true) || [])
      .map((d, i) => ({ ...d, _qId: String(d.id || ("def_" + i)), _isCustom: false }))
      .filter(d => !quickConfig.hiddenDefaultIds.includes(d._qId));
    const customs = (quickConfig.custom || []).map(c => ({ ...c, _qId: String(c.id), _isCustom: true }));
    return [...defaults, ...customs];
  }

  function pinDbVehicleToQuick(vName) {
    if (!vName || !window.SR5Registry?.getByName) return false;
    const vDef = window.SR5Registry.getByName("vehicles", "vehicles", vName);
    if (!vDef) return false;
    const isDrone = /drone/i.test(vDef.category || "");
    const body = Number(vDef.body || 8);
    quickConfig.custom.push({
      id: "qp_db_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
      name: vDef.name,
      side: "NPC",
      rangeBand: 2,
      handling: String(vDef.handling || "3"),
      speed: Number(vDef.speed || 3),
      accel: Number(vDef.accel || 1),
      body,
      armor: Number(Array.isArray(vDef.armor) ? vDef.armor[0] : (vDef.armor ?? 6)),
      pilot: Number(vDef.pilot || 2),
      sensor: Number(vDef.sensor || 2),
      pilotPool: isDrone ? (Number(vDef.pilot || 2) * 2) : 11,
      isDrone,
      passengers: isDrone ? [] : [{ name: "NPC Driver", role: "Driver", cover: "inside" }]
    });
    saveQuickConfig();
    if (window.SR5Toast) window.SR5Toast.success(`Pinned "${vDef.name}" to Quick Spawner.`);
    rerender();
    return true;
  }

  function addCustomQuickPursuerFromInputs() {
    const nm = String(document.getElementById("swn-qp-name")?.value || "").trim();
    if (!nm) return false;
    const hnd = String(document.getElementById("swn-qp-hnd")?.value || "3/3").trim();
    const spd = Math.max(1, parseInt(document.getElementById("swn-qp-spd")?.value, 10) || 3);
    const bod = Math.max(1, parseInt(document.getElementById("swn-qp-bod")?.value, 10) || 10);
    const arm = Math.max(0, parseInt(document.getElementById("swn-qp-arm")?.value, 10) || 8);
    quickConfig.custom.push({
      id: "qp_cust_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
      name: nm,
      side: "NPC",
      rangeBand: 2,
      handling: hnd,
      speed: spd,
      accel: 2,
      body: bod,
      armor: arm,
      pilot: 2,
      sensor: 2,
      pilotPool: 11,
      isDrone: false,
      passengers: [{ name: "NPC Driver", role: "Driver", cover: "inside" }]
    });
    saveQuickConfig();
    rerender();
    return true;
  }

  function removeQuickPursuer(qId, isCustom) {
    const sid = String(qId || "");
    if (isCustom) {
      quickConfig.custom = quickConfig.custom.filter(c => String(c.id) !== sid);
    } else if (sid && !quickConfig.hiddenDefaultIds.includes(sid)) {
      quickConfig.hiddenDefaultIds.push(sid);
    }
    saveQuickConfig();
    rerender();
  }

  function resetQuickPursuers() {
    quickConfig.hiddenDefaultIds = [];
    saveQuickConfig();
    rerender();
  }

  let chaseState = {
    locationId: null,
    zone: "",
    sceneName: "",
    terrain: "urban",
    chaseTurn: 1,
    dbFilter: "",
    focusVehicleId: null,
    env: { light: "", visibility: "", noise: 0, bgCount: 0, bgcAspect: "Unaspected" },
    hazards: [],
    vehicles: []
  };

  let showAddHazardForm = false;

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && Array.isArray(p.vehicles)) {
          chaseState = {
            ...chaseState,
            ...p,
            env: { ...chaseState.env, ...(p.env || {}) },
            hazards: Array.isArray(p.hazards) ? p.hazards : []
          };
        }
      }
    } catch (_) {}
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(chaseState)); } catch (_) {}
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

  function calcMaxCM(body, isDrone) {
    return (isDrone ? 6 : 8) + Math.ceil(Math.max(1, Number(body || 4)) / 2);
  }

  function setSceneField(k, v) {
    chaseState[k] = v;
    if (k === "dbFilter") rerender();
    else save();
  }

  function setTerrain(t) {
    chaseState.terrain = TERRAINS.some(x => x.id === t) ? t : "urban";
    rerender();
  }

  function modTurn(d) {
    chaseState.chaseTurn = Math.max(1, Number(chaseState.chaseTurn || 1) + Number(d || 0));
    rerender();
  }

  function findVeh(vId) {
    return chaseState.vehicles.find(x => String(x.id) === String(vId));
  }

  function getFocusVehicle() {
    if (!chaseState.vehicles.length) return null;
    const exact = chaseState.focusVehicleId ? findVeh(chaseState.focusVehicleId) : null;
    if (exact) return exact;
    return chaseState.vehicles.find((v) => v && v.side === "PC") || chaseState.vehicles[0];
  }

  function setFocusVehicle(vId) {
    chaseState.focusVehicleId = vId ? String(vId) : null;
    rerender();
  }

  function getRelativeRange(fromId, toId) {
    const a = findVeh(fromId);
    const b = findVeh(toId);
    if (!a || !b) return null;
    const diff = Number(b.rangeBand || 0) - Number(a.rangeBand || 0);
    const band = Math.min(4, Math.abs(diff));
    const rb = RANGE_BANDS[band] || RANGE_BANDS[0];
    const dir = diff === 0 ? "Alongside" : (diff > 0 ? "Ahead" : "Behind");
    return { band, diff, dir, label: rb.label, dist: rb.dist, rangedNote: rb.rangedNote };
  }

  function loadLocationById(locId) {
    if (!locId || !window.SR5GMLocationBuilder?.getLocations) return false;
    const loc = window.SR5GMLocationBuilder.getLocations().find((l) => l && l.id === locId);
    if (!loc) return false;
    return launchFromLocation(loc);
  }

  function getOrigoVehicle() {
    return chaseState.vehicles.find((v) => v && v.side === "PC") || null;
  }

  function isOrigoVehicle(v) {
    const origo = getOrigoVehicle();
    return Boolean(origo && v && String(v.id) === String(origo.id));
  }

  let draggingVehId = null;

  function moveRange(vId, delta) {
    const v = findVeh(vId);
    if (!v || isOrigoVehicle(v)) return;
    v.rangeBand = Math.max(-4, Math.min(4, Number(v.rangeBand || 0) + Number(delta || 0)));
    rerender();
  }

  function setVehicleRange(vId, targetBand) {
    const v = findVeh(vId);
    if (!v || isOrigoVehicle(v)) return false;
    const clamped = Math.max(-4, Math.min(4, parseInt(targetBand, 10) || 0));
    v.rangeBand = clamped;
    rerender();
    return true;
  }

  function onDragStart(ev, vId) {
    draggingVehId = String(vId || "");
    if (ev?.dataTransfer) {
      try {
        ev.dataTransfer.effectAllowed = "move";
        ev.dataTransfer.setData("text/plain", draggingVehId);
      } catch (_) {}
    }
  }

  function onDragEnd() {
    draggingVehId = null;
  }

  function onDragOverBand(ev) {
    if (ev?.preventDefault) ev.preventDefault();
    if (ev?.dataTransfer) ev.dataTransfer.dropEffect = "move";
    const el = ev?.currentTarget;
    if (el && el.style) el.style.boxShadow = "inset 0 0 0 2px var(--md-primary)";
  }

  function onDragLeaveBand(ev) {
    const el = ev?.currentTarget;
    if (el && el.style) el.style.boxShadow = "";
  }

  function onDropBand(ev, targetBand) {
    if (ev?.preventDefault) ev.preventDefault();
    const el = ev?.currentTarget;
    if (el && el.style) el.style.boxShadow = "";
    const fromTransfer = ev?.dataTransfer?.getData ? ev.dataTransfer.getData("text/plain") : "";
    const vId = fromTransfer || draggingVehId;
    draggingVehId = null;
    if (!vId) return false;
    return setVehicleRange(vId, targetBand);
  }

  function modDamage(vId, delta) {
    const v = findVeh(vId);
    if (!v) return;
    v.damage = Math.max(0, Number(v.damage || 0) + Number(delta || 0));
    // Synka fordonsskada till Combat Tracker om fordonet är synkat dit
    if (v.combatSynced && window.SR5GMOverwatch?.getState) {
      const st = window.SR5GMOverwatch.getState();
      const target = (st?.combatants || []).find((c) => c && (c.chaseVehId === String(v.id) || c.name === v.name));
      if (target) {
        target.physDmg = v.damage;
        if (window.SR5GMOverwatch?.save) window.SR5GMOverwatch.save();
      }
    }
    rerender();
  }

  // === v2.6: CONNECTED CHASE & EXFILTRATION ENGINE ===
  function getEffectiveMods() {
    const ter = TERRAINS.find(t => t.id === chaseState.terrain) || TERRAINS[1];
    const activeHz = (chaseState.hazards || []).filter((h) => h && h.active);
    const threshExtra = activeHz.reduce((s, h) => s + (Number(h.thresholdMod) || 0), 0);
    const hndExtra = activeHz.reduce((s, h) => s + (Number(h.hndMod) || 0), 0);
    return {
      baseThreshold: ter.threshold,
      baseHndMod: ter.hndMod,
      threshold: ter.threshold + threshExtra,
      hndMod: ter.hndMod + hndExtra,
      activeHazardsCount: activeHz.length
    };
  }

  function spawnZonePursuers(zoneCode) {
    const z = ZONE_PURSUER_SPECS[zoneCode] ? zoneCode : "B";
    const specs = ZONE_PURSUER_SPECS[z] || [];
    specs.forEach((sp, i) => {
      chaseState.vehicles.push({
        id: `veh_z_${Date.now()}_${i}_${Math.floor(Math.random() * 999)}`,
        name: sp.name,
        side: "NPC",
        plane: "physical",
        rangeBand: -2,
        handling: sp.handling,
        speed: sp.speed,
        accel: sp.accel,
        body: sp.body,
        armor: sp.armor,
        pilot: sp.pilot,
        sensor: sp.sensor,
        damage: 0,
        maxCM: calcMaxCM(sp.body, sp.isDrone),
        pilotPool: sp.pilotPool,
        sensorLocked: false,
        isDrone: sp.isDrone,
        passengers: sp.isDrone ? [] : [{ name: `Zone ${z} Driver`, role: "Driver", cover: "inside" }]
      });
    });
    return specs.length;
  }

  function launchFromLocation(loc) {
    if (!loc || typeof loc !== "object") return false;
    const z = String(loc.zone || "B");
    const defaultTer = loc.exfilTerrain && TERRAINS.some((t) => t.id === loc.exfilTerrain)
      ? loc.exfilTerrain
      : (["Z", "D", "E"].includes(z) ? "barrens" : "urban");
    chaseState.locationId = loc.id || null;
    chaseState.zone = z;
    chaseState.sceneName = `Exfil: ${loc.name || "Target Facility"}`;
    chaseState.terrain = defaultTer;
    chaseState.chaseTurn = 1;
    chaseState.env = {
      light: loc.light || "Partial Light",
      visibility: loc.visibility || "Clear",
      noise: Number(loc.noise || 0),
      bgCount: Number(loc.bgCount || 0),
      bgcAspect: (loc.bgcAspect === "Tradition-Specific" && loc.bgcCustomTradition)
        ? `Tradition: ${loc.bgcCustomTradition}`
        : (loc.bgcAspect || "Unaspected")
    };
    chaseState.hazards = Array.isArray(loc.chaseHazards)
      ? loc.chaseHazards.map((h) => ({ ...h, active: Boolean(h.active) }))
      : [];
    // Behåll befintliga PC-fordon, ersätt gamla NPC-förföljare med zonens nya
    chaseState.vehicles = (chaseState.vehicles || []).filter((v) => v && v.side === "PC");
    if (!chaseState.vehicles.some((v) => v.side === "PC") && window.AppStore?.state && window.SR5Calculator?.compute) {
      try { syncPcVehicles(); } catch (_) {}
    }
    spawnZonePursuers(z);
    if (window.SR5Toast) window.SR5Toast.success(`Launched Exfil Chase from "${loc.name}" (Zone ${z}).`);
    rerender();
    return true;
  }

  function launchFromSecurity(secState) {
    if (!secState || typeof secState !== "object") return false;
    if (secState.locationId && window.SR5GMLocationBuilder?.getLocations) {
      const match = window.SR5GMLocationBuilder.getLocations().find((l) => l.id === secState.locationId);
      if (match) return launchFromLocation(match);
    }
    return launchFromLocation({
      id: secState.locationId || null,
      name: secState.facilityName || "Security Facility",
      zone: secState.zone || "AA",
      noise: window.SR5GMOverwatch?.getState?.()?.env?.noise || 0,
      bgCount: window.SR5GMOverwatch?.getState?.()?.env?.bgCount || 0,
      bgcAspect: secState.bgcAspect || "Unaspected",
      wardForce: secState.wardForce || 4,
      light: "Partial Light",
      visibility: "Clear",
      chaseHazards: []
    });
  }

  function toggleHazard(hzId) {
    const hz = (chaseState.hazards || []).find((h) => h && h.id === hzId);
    if (!hz) return;
    hz.active = !hz.active;
    rerender();
  }

  function addHazardPreset(presetId) {
    const p = HAZARD_PRESETS.find((x) => x.id === presetId);
    if (!p) return null;
    chaseState.hazards = Array.isArray(chaseState.hazards) ? chaseState.hazards : [];
    const uid = chaseState.hazards.some((h) => h.id === p.id)
      ? `${p.id}_${Date.now().toString(36).slice(-4)}`
      : p.id;
    const item = { ...p, id: uid, active: true };
    chaseState.hazards.push(item);
    showAddHazardForm = false;
    rerender();
    return item;
  }

  function addCustomHazardFromInputs() {
    if (typeof document === "undefined") return null;
    const label = String(document.getElementById("swn-ch-hz-label")?.value || "").trim();
    if (!label) return null;
    const plane = String(document.getElementById("swn-ch-hz-plane")?.value || "physical");
    const thresholdMod = Math.max(0, Math.min(6, parseInt(document.getElementById("swn-ch-hz-thresh")?.value, 10) || 0));
    const hndMod = Math.max(-6, Math.min(0, parseInt(document.getElementById("swn-ch-hz-hnd")?.value, 10) || 0));
    const detail = String(document.getElementById("swn-ch-hz-detail")?.value || "").trim();
    chaseState.hazards = Array.isArray(chaseState.hazards) ? chaseState.hazards : [];
    const item = {
      id: "hz_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 999),
      label, detail, plane, thresholdMod, hndMod, active: true
    };
    chaseState.hazards.push(item);
    showAddHazardForm = false;
    rerender();
    return item;
  }

  function removeHazard(hzId) {
    chaseState.hazards = (chaseState.hazards || []).filter((h) => h && h.id !== hzId);
    rerender();
  }

  function toggleAddHazardForm(open) {
    showAddHazardForm = open === undefined ? !showAddHazardForm : Boolean(open);
    rerender();
  }

  function saveHazardsToLocation() {
    if (!chaseState.locationId || !window.SR5GMLocationBuilder?.saveChaseHazardsFromTracker) return false;
    const ok = window.SR5GMLocationBuilder.saveChaseHazardsFromTracker(chaseState.locationId, {
      exfilTerrain: chaseState.terrain,
      chaseHazards: (chaseState.hazards || []).map((h) => ({ ...h }))
    });
    if (ok && window.SR5Toast) window.SR5Toast.success("Saved chase hazards & terrain back to Location.");
    return ok;
  }

  function syncVehicleToCombat(vId) {
    const v = findVeh(vId);
    if (!v || !window.SR5GMOverwatch?.spawnNpcEntry) return false;
    const isAstral = v.plane === "astral";
    window.SR5GMOverwatch.spawnNpcEntry({
      chaseVehId: String(v.id),
      name: v.name,
      plane: isAstral ? "astral" : "meatspace",
      initScore: isAstral ? (Number(v.speed || 4) * 2 + 7) : (Number(v.pilot || 2) * 2 + 10),
      baseInit: isAstral ? `${Number(v.speed || 4) * 2}+2d6` : `${Number(v.pilot || 2) * 2}+3d6`,
      pool: Number(v.pilotPool || 10),
      armor: Number(v.armor || 6),
      maxPhys: Number(v.maxCM || 10),
      maxStun: isAstral ? Number(v.maxCM || 10) : 0,
      physDmg: Number(v.damage || 0),
      isGrunt: v.side !== "PC",
      notes: `Chase Sync (${RANGE_BANDS[v.rangeBand]?.label || "Short"}) | Spd ${v.speed} | Bod ${v.body}`
    });
    v.combatSynced = true;
    if (window.SR5Toast) window.SR5Toast.success(`Synced "${v.name}" to Combat Tracker.`);
    rerender();
    return true;
  }

  function logChaseMatrixHack(vId, osDelta, customLabel) {
    if (!window.SR5GMSecurityEngine?.modGodOs) return { ok: false };
    const sec = window.SR5GMSecurityEngine;
    let trackers = sec.getState?.()?.godTrackers || [];
    if (!trackers.length && sec.syncGodFromRoster) {
      trackers = sec.syncGodFromRoster() || [];
    }
    if (!trackers.length && sec.addGodDecker) {
      const added = sec.addGodDecker("Active Decker", 40);
      if (added) trackers = [added];
    }
    const target = trackers[0];
    if (!target) return { ok: false };
    const v = vId ? findVeh(vId) : null;
    const delta = Math.max(1, parseInt(osDelta, 10) || 2);
    const reason = customLabel || `Chase Matrix/GridGuide Hack${v ? ` (${v.name})` : ""}`;
    const res = sec.modGodOs(target.id, delta, reason);
    if (window.SR5Toast) window.SR5Toast.info(`G.O.D. +${delta} hidden OS logged for ${target.name} (${reason}).`);
    rerender();
    return { ok: true, entry: res };
  }

  function spawnAstralPursuer(force) {
    const f = Math.max(1, Math.min(12, parseInt(force, 10) || Number(window.SR5GMSecurityEngine?.getState?.()?.wardForce || 4)));
    const spirit = {
      id: `veh_ast_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      name: `Pursuit Spirit (F${f}, Astral Tail)`,
      side: "NPC",
      plane: "astral",
      rangeBand: -1,
      handling: "Astral",
      speed: f * 2,
      accel: f,
      body: f,
      armor: f * 2,
      pilot: f,
      sensor: f,
      damage: 0,
      maxCM: 8 + Math.ceil(f / 2),
      pilotPool: f * 2,
      sensorLocked: false,
      isDrone: true,
      combatSynced: false,
      passengers: []
    };
    chaseState.vehicles.push(spirit);
    if (window.SR5GMOverwatch?.spawnNpcEntry) {
      syncVehicleToCombat(spirit.id);
    } else {
      rerender();
    }
    return spirit;
  }

  function toggleSensorLock(vId) {
    const v = findVeh(vId);
    if (!v) return;
    v.sensorLocked = !v.sensorLocked;
    rerender();
  }

  function setVehicleField(vId, field, val) {
    const v = findVeh(vId);
    if (!v) return;
    if (["speed", "pilotPool", "body", "armor", "sensor"].includes(field)) {
      v[field] = Math.max(0, parseInt(val, 10) || 0);
      if (field === "body") v.maxCM = calcMaxCM(v.body, v.isDrone);
    } else {
      v[field] = String(val ?? "");
    }
    rerender();
  }

  function removeVehicle(vId) {
    chaseState.vehicles = chaseState.vehicles.filter(x => String(x.id) !== String(vId));
    rerender();
  }

  function addPassenger(vId) {
    const v = findVeh(vId);
    if (!v) return;
    v.passengers = v.passengers || [];
    v.passengers.push({ name: `Passenger #${v.passengers.length + 1}`, role: "Passenger", cover: "inside" });
    rerender();
  }

  function setPassengerField(vId, pIdx, field, val) {
    const v = findVeh(vId);
    if (!v || !v.passengers?.[pIdx]) return;
    v.passengers[pIdx][field] = String(val ?? "");
    rerender();
  }

  function removePassenger(vId, pIdx) {
    const v = findVeh(vId);
    if (!v || !v.passengers) return;
    v.passengers.splice(pIdx, 1);
    rerender();
  }

  function spawnQuickPursuer(idx) {
    const tpl = getQuickPursuers()[idx];
    if (!tpl) return;
    const cloned = JSON.parse(JSON.stringify(tpl));
    chaseState.vehicles.push({
      ...cloned,
      id: "veh_" + Date.now() + "_" + Math.floor(Math.random() * 100000),
      damage: 0,
      maxCM: calcMaxCM(tpl.body, tpl.isDrone),
      sensorLocked: false
    });
    rerender();
  }

  function syncPcVehicles() {
    const st = window.AppStore?.state;
    if (!st) return;
    const sh = window.SR5Calculator.compute(st);
    const list = sh.computedVehicles || [];
    let added = 0;
    for (const cv of list) {
      if (chaseState.vehicles.some(x => x.name === cv.name && x.side === "PC")) continue;
      chaseState.vehicles.push({
        id: Date.now() + Math.random(),
        name: `${cv.name} (${st.name || 'PC'})`,
        side: "PC",
        rangeBand: 0,
        handling: String(cv.stats.handling || "3"),
        speed: Number(cv.stats.speed || 3),
        accel: Number(cv.stats.accel || 1),
        body: Number(cv.stats.body || 6),
        armor: Number(cv.stats.armor ?? 6),
        pilot: Number(cv.stats.pilot || 1),
        sensor: Number(cv.stats.sensor || 2),
        damage: Number(cv.monitors?.physicalCurrent || 0),
        maxCM: Number(cv.monitors?.physicalMax || calcMaxCM(cv.stats.body, cv.isDrone)),
        pilotPool: Number(cv.activePools?.pilotPool || 10),
        sensorLocked: false,
        isDrone: Boolean(cv.isDrone),
        passengers: cv.isDrone ? [] : [{ name: st.name || "PC Driver", role: "Driver", cover: "inside" }]
      });
      added++;
    }
    if (added === 0 && list.length === 0) {
      chaseState.vehicles.push({
        id: Date.now() + Math.random(),
        name: `${st.name || 'Runner'}'s Ride`,
        side: "PC", rangeBand: 0, handling: "4/3", speed: 4, accel: 2, body: 10, armor: 8,
        pilot: 1, sensor: 2, damage: 0, maxCM: 13, pilotPool: 10, sensorLocked: false, isDrone: false,
        passengers: [{ name: st.name || "Driver", role: "Driver", cover: "inside" }]
      });
    }
    rerender();
  }

  function spawnFromDb(vName, side) {
    if (!vName) return;
    const vDef = window.SR5Registry.getByName("vehicles", "vehicles", vName);
    if (!vDef) return;
    const body = Number(vDef.body || 8);
    const isDrone = /drone/i.test(vDef.category || "");
    chaseState.vehicles.push({
      id: Date.now() + Math.random(),
      name: vDef.name,
      side: side === "PC" ? "PC" : "NPC",
      rangeBand: side === "PC" ? 0 : -2,
      handling: String(vDef.handling || "3"),
      speed: Number(vDef.speed || 3),
      accel: Number(vDef.accel || 1),
      body,
      armor: Number(Array.isArray(vDef.armor) ? vDef.armor[0] : (vDef.armor ?? 6)),
      pilot: Number(vDef.pilot || 2),
      sensor: Number(vDef.sensor || 2),
      damage: 0,
      maxCM: calcMaxCM(body, isDrone),
      pilotPool: isDrone ? (Number(vDef.pilot || 2) * 2) : 11,
      sensorLocked: false,
      isDrone,
      passengers: isDrone ? [] : [{ name: side === "PC" ? "PC Driver" : "NPC Driver", role: "Driver", cover: "inside" }]
    });
    rerender();
  }

  function clearNpcs() {
    chaseState.vehicles = chaseState.vehicles.filter(v => v.side === "PC");
    rerender();
  }

  function renderPanel(gmState) {
    const ter = TERRAINS.find(t => t.id === chaseState.terrain) || TERRAINS[1];
    const effMods = getEffectiveMods();
    const focusVeh = getFocusVehicle();
    const savedLocs = window.SR5GMLocationBuilder?.getLocations?.() || [];
    const godAlerts = window.SR5GMSecurityEngine?.getGodAlerts?.() || { converged: [], ticksDue: [] };
    const allDbVeh = window.SR5Registry ? window.SR5Registry.getCollection("vehicles", "vehicles") : [];
    const q = String(chaseState.dbFilter || "").toLowerCase();
    const filteredDb = allDbVeh.filter(v => !q || `${v.name} ${v.category || ""}`.toLowerCase().includes(q)).slice(0, 60);

    return `
      <div class="space-y-5">
        <!-- HEADER, TERRAIN & VISUAL 5-BAND RANGE TRACK -->
        <section class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
            <div class="flex flex-wrap items-center gap-3">
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="md-overline">Vehicle Chase${chaseState.zone ? ` // Zone ${esc(chaseState.zone)}` : ''}</span>
                  ${chaseState.locationId ? (() => {
                    const loadedLoc = savedLocs.find(l => l && l.id === chaseState.locationId);
                    const locLabel = loadedLoc ? loadedLoc.name : (chaseState.sceneName || "Loaded Site");
                    return `
                      <button type="button" data-swn-loaded-site-breadcrumb="true" onclick="SR5GMLocationBuilder.openLocationEditById('${esc(chaseState.locationId)}')" class="md-badge-primary px-2 py-0.5 mono text-[10px] font-bold border-0 cursor-pointer" title="Jump to Run Planner Locations and edit this site">
                        Loaded Site: ${esc(locLabel)} (Edit &rarr;)
                      </button>
                    `;
                  })() : ''}
                </div>
                <h2 class="md-headline">Turn ${chaseState.chaseTurn} // ${esc(chaseState.sceneName || "Active Pursuit")}</h2>
              </div>
              ${(godAlerts.converged.length > 0 || godAlerts.ticksDue.length > 0) ? `
                <button type="button" onclick="SR5GMOverwatch.setGmSubTab('security')" class="${godAlerts.converged.length > 0 ? 'md-badge-error' : 'md-badge-tertiary'} px-2.5 py-1 mono text-[10px] font-bold border-0 cursor-pointer">
                  G.O.D.: ${godAlerts.converged.length > 0 ? `${godAlerts.converged.length} CONVERGED` : `${godAlerts.ticksDue.length} 15m Tick Due`}
                </button>
              ` : ''}
            </div>
            <div class="flex flex-wrap items-center gap-2">
              ${savedLocs.length ? `
                <select onchange="if(this.value) SR5GMChaseTracker.loadLocationById(this.value)" aria-label="Load Location Exfil" class="md-select py-1.5 px-2 text-xs">
                  <option value="">Load Location Exfil...</option>
                  ${savedLocs.map(l => `<option value="${esc(l.id)}" ${chaseState.locationId === l.id ? 'selected' : ''}>${esc(l.name)} (Zone ${esc(l.zone)})</option>`).join("")}
                </select>
              ` : ''}
              <button type="button" onclick="SR5GMChaseTracker.syncPcVehicles()" class="md-btn-filled py-1.5 px-3">+ Sync PC Vehicles</button>
              <button type="button" onclick="SR5GMChaseTracker.spawnAstralPursuer()" class="md-btn-outlined py-1.5 px-3 text-xs">+ Astral Spirit Tail</button>
              <button type="button" onclick="SR5GMChaseTracker.modTurn(1)" class="md-btn-tonal py-1.5 px-3">Next Chase Turn &rarr;</button>
              <button type="button" onclick="SR5GMChaseTracker.clearNpcs()" class="md-btn-error py-1.5 px-3">Clear NPCs</button>
            </div>
          </div>

          ${(chaseState.env?.light || chaseState.env?.visibility || Number(chaseState.env?.noise || 0) > 0 || Number(chaseState.env?.bgCount || 0) > 0) ? `
            <div class="flex flex-wrap items-center gap-1.5 mono text-[11px]">
              <span class="md-overline text-[10px] mr-1">Inherited Location Env:</span>
              ${chaseState.env.light ? `<span class="md-badge-secondary px-2 py-0.5">Light: ${esc(chaseState.env.light)}</span>` : ''}
              ${chaseState.env.visibility ? `<span class="md-badge-secondary px-2 py-0.5">Vis: ${esc(chaseState.env.visibility)}</span>` : ''}
              ${Number(chaseState.env.noise || 0) > 0 ? `<span class="md-badge-primary px-2 py-0.5">Noise -${chaseState.env.noise}</span>` : ''}
              ${Number(chaseState.env.bgCount || 0) > 0 ? `<span class="md-badge-tertiary px-2 py-0.5">BGC -${chaseState.env.bgCount}${chaseState.env.bgcAspect && chaseState.env.bgcAspect !== 'Unaspected' ? ` (${esc(chaseState.env.bgcAspect)})` : ''}</span>` : ''}
            </div>
          ` : ''}

          <div class="gm-config-3 text-xs">
            <div class="min-w-0">
              <label class="md-overline block mb-1">Pursuit Scene Name</label>
              <input type="text" value="${esc(chaseState.sceneName)}" onchange="SR5GMChaseTracker.setSceneField('sceneName', this.value)" class="md-input w-full py-1.5" />
            </div>
            <div class="min-w-0">
              <label class="md-overline block mb-1">Terrain &amp; Traffic</label>
              <select onchange="SR5GMChaseTracker.setTerrain(this.value)" class="md-select w-full py-1.5 text-xs">
                ${TERRAINS.map(t => `<option value="${t.id}" ${chaseState.terrain === t.id ? 'selected' : ''}>${esc(t.label)} (Thresh ${t.threshold} | Hnd ${t.hndMod})</option>`).join("")}
              </select>
            </div>
            <div class="md-card-inner p-2.5 grid grid-cols-2 gap-4 text-center mono">
              <div><div class="md-overline text-[10px]">Eff. Thresh</div><b class="text-sm" style="color: var(--md-primary);">${effMods.threshold}</b></div>
              <div><div class="md-overline text-[10px]">Eff. Hnd Mod</div><b class="text-sm" style="color: var(--md-tertiary);">${effMods.hndMod}</b></div>
            </div>
          </div>

          <!-- ACTIVE CHASE HAZARDS & CHECKPOINTS (v2.6) -->
          <div class="md-card-inner p-3.5 space-y-2.5 text-xs" data-swn-chase-hazards="true">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="md-overline text-[10px]">Route Hazards &amp; Checkpoints (${effMods.activeHazardsCount}/${(chaseState.hazards || []).length} Active)</span>
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                ${chaseState.locationId ? `<button type="button" onclick="SR5GMChaseTracker.saveHazardsToLocation()" class="md-btn-outlined py-0.5 px-2 text-[11px]">Save &rarr; Location</button>` : ''}
                <button type="button" onclick="SR5GMChaseTracker.toggleAddHazardForm()" class="md-btn-tonal py-0.5 px-2.5 text-[11px]">${showAddHazardForm ? 'Close' : '+ Add Hazard'}</button>
              </div>
            </div>

            ${showAddHazardForm ? `
              <div class="md-card p-3 space-y-2">
                <div class="flex flex-wrap gap-1">
                  ${HAZARD_PRESETS.map(p => `
                    <button type="button" onclick="SR5GMChaseTracker.addHazardPreset('${esc(p.id)}')" class="md-chip text-[10px] py-0.5 px-2">+ ${esc(p.label)}</button>
                  `).join("")}
                </div>
                <div style="display: grid; grid-template-columns: 1.6fr 0.9fr 0.6fr 0.6fr auto; gap: 6px; align-items: end;">
                  <div class="min-w-0">
                    <label class="md-overline block mb-1 text-[10px]">Custom Hazard</label>
                    <input id="swn-ch-hz-label" type="text" placeholder="e.g. Collapsed Overpass" class="md-input w-full py-1 px-2 text-xs" />
                  </div>
                  <div class="min-w-0">
                    <label class="md-overline block mb-1 text-[10px]">Plane</label>
                    <select id="swn-ch-hz-plane" class="md-select w-full py-1 px-1.5 text-xs">
                      <option value="physical">Physical</option>
                      <option value="matrix">Matrix</option>
                      <option value="astral">Astral</option>
                    </select>
                  </div>
                  <div class="min-w-0">
                    <label class="md-overline block mb-1 text-[10px]">+Thresh</label>
                    <input id="swn-ch-hz-thresh" type="number" min="0" max="6" value="1" class="md-input w-full py-1 px-1.5 text-xs mono" />
                  </div>
                  <div class="min-w-0">
                    <label class="md-overline block mb-1 text-[10px]">Hnd</label>
                    <input id="swn-ch-hz-hnd" type="number" min="-6" max="0" value="-1" class="md-input w-full py-1 px-1.5 text-xs mono" />
                  </div>
                  <button type="button" onclick="SR5GMChaseTracker.addCustomHazardFromInputs()" class="md-btn-primary py-1.5 px-2.5 text-xs whitespace-nowrap">+ Add</button>
                </div>
                <input id="swn-ch-hz-detail" type="text" placeholder="Rule effect / bypass test / GridGuide notes..." class="md-input w-full py-1 px-2 text-xs" />
              </div>
            ` : ''}

            ${(chaseState.hazards || []).length ? `
              <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px;">
                ${(chaseState.hazards || []).map(hz => `
                  <div class="${hz.active ? 'md-card-high' : 'md-card'} p-2.5 flex items-start justify-between gap-2" style="${hz.active ? 'outline: 1px solid var(--md-error);' : ''}">
                    <button type="button" onclick="SR5GMChaseTracker.toggleHazard('${esc(hz.id)}')" class="text-left bg-transparent border-0 p-0 cursor-pointer flex-1 min-w-0" style="color: inherit;">
                      <div class="font-semibold text-xs">${hz.active ? '&#10003; ' : ''}${esc(hz.label)}</div>
                      <div class="md-body-sm text-[11px] mt-0.5">${esc(hz.detail || '')}</div>
                      <div class="flex flex-wrap gap-1 mt-1 mono text-[10px]">
                        <span class="${hz.plane === 'astral' ? 'md-badge-tertiary' : (hz.plane === 'matrix' ? 'md-badge-primary' : 'md-badge-secondary')} px-1.5 py-0.5">${esc((hz.plane || 'physical').toUpperCase())}</span>
                        ${hz.thresholdMod ? `<span class="md-badge-secondary px-1.5 py-0.5">+${hz.thresholdMod} Thresh</span>` : ''}
                        ${hz.hndMod ? `<span class="md-badge-secondary px-1.5 py-0.5">${hz.hndMod} Hnd</span>` : ''}
                      </div>
                    </button>
                    <div class="flex flex-col items-end gap-1 shrink-0">
                      <span class="${hz.active ? 'md-badge-error' : 'md-badge-secondary'} px-1.5 py-0.5 mono text-[9px] font-bold">${hz.active ? 'ACTIVE' : 'OFF'}</span>
                      ${hz.plane === 'matrix' ? `<button type="button" onclick="SR5GMChaseTracker.logChaseMatrixHack('', 2, 'GridGuide Hack: ${escJs(hz.label)}')" class="md-btn-tonal py-0 px-1.5 text-[9px] mono" title="Log +2 hidden G.O.D. OS for hacking this Matrix hazard">+2 OS</button>` : ''}
                      <button type="button" aria-label="Remove hazard" onclick="SR5GMChaseTracker.removeHazard('${esc(hz.id)}')" class="md-icon-btn w-5 h-5 text-[10px]">X</button>
                    </div>
                  </div>
                `).join("")}
              </div>
            ` : `<div class="md-body-sm text-[11px]">No route hazards active. Launch from a Location or click <b>+ Add Hazard</b> for roadblocks, GridGuide traps, or Astral tails.</div>`}
          </div>

          <!-- SYMMETRIC 9-BAND RANGE BOARD (PLAYER VEHICLE = CENTER 0, BEHIND -4..-1 | AHEAD +1..+4) -->
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span class="md-overline text-[10px]">Chase Track // Centered on Player Vehicle (Drag Enemy Vehicles Across Bands)</span>
            <span class="md-body-sm text-[11px]">&larr; Behind (-4 to -1) &bull; <b>0 = Close / Boarding</b> &bull; Ahead (+1 to +4) &rarr;</span>
          </div>
          <div style="display: grid; grid-template-columns: repeat(9, minmax(92px, 1fr)); gap: 6px; overflow-x: auto;" data-swn-chase-range-board="true">
            ${SYMMETRIC_BANDS.map(sb => {
              const isCenter = sb.pos === 0;
              const inBand = chaseState.vehicles.filter(v => {
                const pos = isOrigoVehicle(v) ? 0 : Math.max(-4, Math.min(4, Number(v.rangeBand || 0)));
                return pos === sb.pos;
              });
              return `
                <div class="${isCenter ? 'md-card-high' : 'md-card-inner'} p-2 space-y-1.5" data-swn-chase-band="${sb.pos}"
                  ondragover="SR5GMChaseTracker.onDragOverBand(event)"
                  ondragleave="SR5GMChaseTracker.onDragLeaveBand(event)"
                  ondrop="SR5GMChaseTracker.onDropBand(event, ${sb.pos})"
                  style="${isCenter ? 'outline: 2px solid var(--md-primary);' : ''} min-height: 74px;">
                  <div class="pb-1 border-b md-divider text-center">
                    <div class="text-[11px] font-bold" style="color: ${isCenter ? 'var(--md-primary)' : 'inherit'};">${esc(sb.shortLabel)}</div>
                    <div class="md-body-sm mono text-[10px]">${esc(sb.dist)} (${esc(sb.mod)})</div>
                  </div>
                  <div class="space-y-1">
                    ${inBand.map(v => {
                      const origo = isOrigoVehicle(v);
                      const vSafeId = escJs(String(v.id));
                      const vPos = Math.max(-4, Math.min(4, Number(v.rangeBand || 0)));
                      if (origo) {
                        return `
                          <div class="md-badge-primary px-1.5 py-1 text-[10px] mono flex items-center justify-between gap-1" title="${esc(v.name)} (Player Vehicle, 0m)">
                            <span class="font-bold truncate">&#9673; ${esc(v.name)}</span>
                          </div>
                        `;
                      }
                      return `
                        <div draggable="true"
                          ondragstart="SR5GMChaseTracker.onDragStart(event, '${vSafeId}')"
                          ondragend="SR5GMChaseTracker.onDragEnd(event)"
                          class="${v.side === 'PC' ? 'md-badge-primary' : 'md-badge-error'} px-1 py-1 text-[10px] mono flex items-center justify-between gap-0.5"
                          style="cursor: grab;"
                          title="Drag to move ${esc(v.name)} (Spd ${v.speed}) to any band, or use arrows">
                          <button type="button" aria-label="Move ${esc(v.name)} back 1 band" title="Move back 1 band" onclick="event.stopPropagation(); SR5GMChaseTracker.moveRange('${vSafeId}', -1)" ${vPos <= -4 ? 'disabled' : ''} class="bg-transparent border-0 p-0 px-0.5 cursor-pointer font-bold disabled:opacity-30" style="color: inherit;">&lsaquo;</button>
                          <span class="font-bold truncate flex-1 text-center">${esc(v.name)}</span>
                          <button type="button" aria-label="Move ${esc(v.name)} ahead 1 band" title="Move ahead 1 band" onclick="event.stopPropagation(); SR5GMChaseTracker.moveRange('${vSafeId}', 1)" ${vPos >= 4 ? 'disabled' : ''} class="bg-transparent border-0 p-0 px-0.5 cursor-pointer font-bold disabled:opacity-30" style="color: inherit;">&rsaquo;</button>
                        </div>
                      `;
                    }).join("") || '<div class="md-body-sm text-[10px] text-center opacity-50">&mdash;</div>'}
                  </div>
                </div>
              `;
            }).join("")}
          </div>

          <!-- SR5 CHASE ACTIONS CHEAT BAR -->
          <div class="md-card-inner p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
            <div><b style="color: var(--md-primary);">Catch Up / Break Away:</b> Opposed Pilot + REA [Handling] (or +Speed diff); net hits shift 1 Range Band.</div>
            <div><b style="color: var(--md-primary);">Cut Off / Stunt:</b> Complex Action vs Terrain Threshold (${ter.threshold}); target loses control or -2 next test.</div>
            <div><b style="color: var(--md-tertiary);">Sensor Lock:</b> Electronic Warfare + INT [Sensor] vs Pilot + Sleaze; adds +Sensor to Gunnery &amp; ignores signature.</div>
            <div><b style="color: var(--md-error);">Ramming (Close Band):</b> DV = Body (Med), Body&times;2 (High), Body&times;3 (Very High), AP -6; rammer takes half DV.</div>
          </div>
        </section>

        <!-- ACTIVE VEHICLES & PURSUERS -->
        <div class="gm-split-main">
          <div class="min-w-0 space-y-3">
            ${chaseState.vehicles.map(v => {
              const rb = RANGE_BANDS[v.rangeBand] || RANGE_BANDS[0];
              const woundPen = -Math.floor(Number(v.damage || 0) / 3);
              const effPilot = Math.max(0, Number(v.pilotPool || 0) + woundPen);
              const ramMed = Number(v.body || 4);
              const ramHigh = ramMed * 2;
              const safeId = escJs(String(v.id));
              const origoCard = isOrigoVehicle(v);
              const symBand = getSymmetricBandInfo(origoCard ? 0 : v.rangeBand);
              return `
                <div class="md-card p-4 space-y-3 text-xs" style="${origoCard ? 'outline: 1px solid var(--md-primary);' : ''}">
                  <div class="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b md-divider">
                    <div class="flex flex-wrap items-center gap-2 min-w-0">
                      <span class="${v.side === 'PC' ? 'md-badge-primary' : 'md-badge-error'} px-2.5 py-0.5 mono font-bold">${esc(v.side)}</span>
                      <span class="text-sm font-bold">${esc(v.name)}</span>
                      ${origoCard
                        ? `<span class="md-badge-primary px-2 py-0.5 mono font-bold">PLAYER (0m)</span>`
                        : `<span class="md-badge-secondary px-2 py-0.5 mono"><b>${esc(symBand.shortLabel)}</b> (${esc(symBand.dist)}, ${esc(symBand.mod)})</span>`}
                      ${v.sensorLocked ? '<span class="md-badge-tertiary px-2 py-0.5 mono font-bold">SENSOR LOCKED</span>' : ''}
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 mono shrink-0">
                      <button type="button" onclick="SR5GMChaseTracker.syncVehicleToCombat('${safeId}')" class="md-btn-outlined py-1 px-2 text-[10px]" title="Sync vehicle/pursuer &amp; damage into Combat Tracker">${v.combatSynced ? '&#10003; Combat' : '&rarr; Combat'}</button>
                      ${v.side === 'NPC' && v.plane !== 'astral' ? `<button type="button" onclick="SR5GMChaseTracker.logChaseMatrixHack('${safeId}', 2)" class="md-btn-tonal py-1 px-2 text-[10px]" title="Log +2 hidden G.O.D. OS for Spoof/Control Device hack on this vehicle">Hack +2 OS</button>` : ''}
                      ${!origoCard ? (() => {
                        const bandNum = Math.max(-4, Math.min(4, Number(v.rangeBand || 0)));
                        return `
                          <button type="button" onclick="SR5GMChaseTracker.moveRange('${safeId}', -1)" ${bandNum <= -4 ? 'disabled' : ''} class="md-btn-outlined py-1 px-2 disabled:opacity-30">&larr; Back</button>
                          <button type="button" onclick="SR5GMChaseTracker.moveRange('${safeId}', 1)" ${bandNum >= 4 ? 'disabled' : ''} class="md-btn-outlined py-1 px-2 disabled:opacity-30">Ahead &rarr;</button>
                        `;
                      })() : ''}
                      <button aria-label="Remove" type="button" onclick="SR5GMChaseTracker.removeVehicle('${safeId}')" class="md-icon-btn w-7 h-7 text-xs">X</button>
                    </div>
                  </div>

                  <div class="gm-stat-6 text-center mono">
                    <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Handling</div><b>${esc(v.handling)}</b></div>
                    <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Speed / Acc</div><b>${v.speed} / ${v.accel}</b></div>
                    <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Body / Armor</div><b style="color: var(--md-tertiary);">${v.body} / ${v.armor}</b></div>
                    <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Pilot / Sens</div><b>${v.pilot} / ${v.sensor}</b></div>
                    <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Drive Pool</div><b style="color: var(--md-primary);">${effPilot}d6</b></div>
                    <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Ram DV</div><b style="color: var(--md-error);">${ramMed}P / ${ramHigh}P</b></div>
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-2 mono">
                    <div class="flex flex-wrap items-center gap-2">
                      <span style="color: var(--md-error); font-weight: 700;">Hull Dmg ${v.damage}/${v.maxCM} ${woundPen < 0 ? `(${woundPen}d6)` : ''}</span>
                      <button type="button" onclick="SR5GMChaseTracker.modDamage('${safeId}', 1)" class="md-btn-error py-0.5 px-2">+1</button>
                      <button type="button" onclick="SR5GMChaseTracker.modDamage('${safeId}', 3)" class="md-btn-error py-0.5 px-2">+3</button>
                      <button type="button" onclick="SR5GMChaseTracker.modDamage('${safeId}', -1)" class="md-btn-outlined py-0.5 px-2">-1</button>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                      <label class="flex items-center gap-1"><span>Drive Pool:</span><input type="number" value="${v.pilotPool}" onchange="SR5GMChaseTracker.setVehicleField('${safeId}', 'pilotPool', this.value)" class="md-input w-14 py-0.5 px-1 text-center font-bold text-xs" /></label>
                      <button type="button" onclick="SR5GMChaseTracker.toggleSensorLock('${safeId}')" class="md-chip ${v.sensorLocked ? 'selected' : ''}" style="height:28px; padding:0 10px;">
                        ${v.sensorLocked ? '&#10003; Sensor Lock' : 'Sensor Lock'}
                      </button>
                    </div>
                  </div>

                  <!-- PASSENGERS & COVER POSITIONS -->
                  <div class="pt-2 border-t md-divider space-y-2">
                    <div class="flex items-center justify-between">
                      <span class="md-overline">Crew &amp; Passenger Cover (${(v.passengers || []).length})</span>
                      <button type="button" onclick="SR5GMChaseTracker.addPassenger('${safeId}')" class="md-btn-outlined py-0.5 px-2.5 text-[11px]">+ Passenger</button>
                    </div>
                    <div class="space-y-1.5">
                      ${(v.passengers || []).map((p, pIdx) => `
                        <div class="md-card-inner px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
                          <div class="flex flex-wrap items-center gap-1.5 flex-1 min-w-[160px]">
                            <input type="text" value="${esc(p.name)}" onchange="SR5GMChaseTracker.setPassengerField('${safeId}', ${pIdx}, 'name', this.value)" class="md-input py-0.5 px-2 text-xs flex-1 min-w-[100px]" />
                            <select onchange="SR5GMChaseTracker.setPassengerField('${safeId}', ${pIdx}, 'role', this.value)" class="md-select py-0.5 px-1.5 text-[11px]">
                              ${["Driver", "Gunner", "Passenger", "Rigger (VR)"].map(r => `<option value="${r}" ${p.role === r ? 'selected' : ''}>${r}</option>`).join("")}
                            </select>
                          </div>
                          <div class="flex items-center gap-1.5 shrink-0">
                            <select onchange="SR5GMChaseTracker.setPassengerField('${safeId}', ${pIdx}, 'cover', this.value)" class="md-select py-0.5 px-1.5 text-[11px] mono">
                              ${COVER_OPTS.map(co => `<option value="${co.id}" ${p.cover === co.id ? 'selected' : ''}>${esc(co.label)}</option>`).join("")}
                            </select>
                            <button aria-label="Remove" type="button" onclick="SR5GMChaseTracker.removePassenger('${safeId}', ${pIdx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                          </div>
                        </div>
                      `).join("") || '<div class="md-body-sm">Unmanned / Drone.</div>'}
                    </div>
                  </div>
                </div>
              `;
            }).join("") || '<div class="md-card p-5 md-body-sm">No vehicles in chase. Sync PC vehicles or add pursuers on the right!</div>'}
          </div>

          <!-- RIGHT (4 COLS): QUICK PURSUERS + 380 VEHICLE DATABASE SPAWNER (FOLDABLE) -->
          <aside class="min-w-0 space-y-3">
            <details class="swn-hud-fold" data-fold-id="chase-quick-spawner">
              <summary class="swn-hud-fold-sum">
                <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Quick Spawner</span></span>
                <span class="swn-fold-meta">${getQuickPursuers().length} presets</span>
              </summary>
              <div class="swn-hud-fold-body space-y-2">
                ${getQuickPursuers().map((qp, idx) => {
                  const safeQId = escJs(qp._qId || "");
                  return `
                  <div class="md-card-inner p-2.5 flex items-center justify-between gap-2">
                    <button type="button" onclick="SR5GMChaseTracker.spawnQuickPursuer(${idx})" class="flex-1 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer text-inherit hover:brightness-110">
                      <div class="text-xs font-semibold truncate">+ ${esc(qp.name)}</div>
                      <div class="md-body-sm mono text-[11px]">Hnd ${esc(qp.handling)} | Spd ${qp.speed} | Bod ${qp.body} | Arm ${qp.armor}</div>
                    </button>
                    <div class="flex items-center gap-1 shrink-0">
                      <button type="button" onclick="SR5GMChaseTracker.spawnQuickPursuer(${idx})" class="md-btn-error py-0.5 px-2 text-[10px] mono font-bold">ADD</button>
                      <button type="button" onclick="SR5GMChaseTracker.removeQuickPursuer('${safeQId}', ${qp._isCustom ? 'true' : 'false'})" class="md-icon-btn w-6 h-6 text-[10px]" aria-label="Remove preset" title="Remove from Quick Spawner">X</button>
                    </div>
                  </div>
                `;
                }).join("") || '<div class="md-body-sm text-xs">Quick Spawner is empty. Pin any vehicle below or add a custom preset.</div>'}

                <!-- ADD CUSTOM QUICK PRESET -->
                <div class="pt-2 border-t md-divider space-y-1.5 text-xs">
                  <div class="flex items-center justify-between">
                    <span class="md-overline text-[10px]">Add Custom Preset</span>
                    ${quickConfig.hiddenDefaultIds.length > 0 ? `<button type="button" onclick="SR5GMChaseTracker.resetQuickPursuers()" class="md-btn-text py-0 px-1.5 text-[10px]">Restore Defaults</button>` : ""}
                  </div>
                  <input id="swn-qp-name" type="text" placeholder="Vehicle name (e.g. Yakuza Van)..." class="md-input w-full py-1 px-2 text-xs" />
                  <div class="grid grid-cols-4 gap-1 mono">
                    <input id="swn-qp-hnd" type="text" value="3/3" placeholder="Hnd" title="Handling" class="md-input py-1 px-1 text-center text-[11px]" />
                    <input id="swn-qp-spd" type="number" value="4" min="1" placeholder="Spd" title="Speed" class="md-input py-1 px-1 text-center text-[11px]" />
                    <input id="swn-qp-bod" type="number" value="12" min="1" placeholder="Bod" title="Body" class="md-input py-1 px-1 text-center text-[11px]" />
                    <input id="swn-qp-arm" type="number" value="10" min="0" placeholder="Arm" title="Armor" class="md-input py-1 px-1 text-center text-[11px]" />
                  </div>
                  <button type="button" onclick="SR5GMChaseTracker.addCustomQuickPursuerFromInputs()" class="md-btn-tonal w-full py-1 text-xs">+ Save to Quick Spawner</button>
                </div>
              </div>
            </details>

            <details class="swn-hud-fold" data-fold-id="chase-vehicle-db" ${chaseState.dbFilter ? 'open' : ''}>
              <summary class="swn-hud-fold-sum">
                <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Vehicle &amp; Drone Spawner</span></span>
                <span class="swn-fold-meta">${allDbVeh.length} vehicles</span>
              </summary>
              <div class="swn-hud-fold-body space-y-3">
                <input type="text" value="${esc(chaseState.dbFilter || '')}" placeholder="Search ${allDbVeh.length} vehicles (Mirage, Roadmaster, Eurocar)..."
                  oninput="SR5GMChaseTracker.setSceneField('dbFilter', this.value)" class="md-search-bar w-full" style="height:38px;" />
                <div class="space-y-1.5 max-h-64 overflow-y-auto pr-1 text-xs">
                  ${filteredDb.map(v => {
                    const safeN = escJs(v.name || "");
                    return `
                      <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2">
                        <div class="min-w-0">
                          <div class="font-semibold truncate">${esc(v.name)}</div>
                          <div class="md-body-sm mono text-[11px]">Spd ${v.speed || 0} | Bod ${v.body || 0} | Arm ${Array.isArray(v.armor) ? v.armor[0] : (v.armor || 0)}</div>
                        </div>
                        <div class="flex gap-1 shrink-0">
                          <button type="button" onclick="SR5GMChaseTracker.pinDbVehicleToQuick('${safeN}')" class="md-btn-outlined py-0.5 px-1.5 text-[10px]" title="Pin to Quick Spawner">+Pin</button>
                          <button type="button" onclick="SR5GMChaseTracker.spawnFromDb('${safeN}', 'PC')" class="md-btn-tonal py-0.5 px-2 text-[11px]">+PC</button>
                          <button type="button" onclick="SR5GMChaseTracker.spawnFromDb('${safeN}', 'NPC')" class="md-btn-error py-0.5 px-2 text-[11px]">+NPC</button>
                        </div>
                      </div>
                    `;
                  }).join("")}
                </div>
              </div>
            </details>
          </aside>
        </div>
      </div>
    `;
  }

  return {
    getState: () => chaseState,
    getOrigoVehicle,
    getFocusVehicle,
    setFocusVehicle,
    getRelativeRange,
    loadLocationById,
    getEffectiveMods,
    launchFromLocation,
    launchFromSecurity,
    toggleHazard,
    addHazardPreset,
    addCustomHazardFromInputs,
    removeHazard,
    toggleAddHazardForm,
    saveHazardsToLocation,
    syncVehicleToCombat,
    logChaseMatrixHack,
    spawnAstralPursuer,
    setSceneField,
    setTerrain,
    modTurn,
    moveRange,
    setVehicleRange,
    onDragStart,
    onDragEnd,
    onDragOverBand,
    onDragLeaveBand,
    onDropBand,
    modDamage,
    toggleSensorLock,
    setVehicleField,
    removeVehicle,
    addPassenger,
    setPassengerField,
    removePassenger,
    spawnQuickPursuer,
    pinDbVehicleToQuick,
    addCustomQuickPursuerFromInputs,
    removeQuickPursuer,
    resetQuickPursuers,
    syncPcVehicles,
    spawnFromDb,
    clearNpcs,
    renderPanel
  };
})();
