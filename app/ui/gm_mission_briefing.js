/**
 * SIXTH WORLD NEXUS UI - NIVÅ 4A.3: MR. JOHNSON MISSION FILES v2 (window.SR5GMMissionBriefing)
 * - Vector Drawing Studio (Walls, Rooms, Zones, Doors, Freehand, Text, Tactical Pins, Eraser, Undo/Redo, Grid Snap)
 * - Map Library & External Map Export/Import (.svg / .json)
 * - Custom Briefing Entries (with GM-Only / Player-Visible toggle)
 * - Storage Strategy: compressed vector geometry, live KB quota meter & safe localStorage guard
 */
window.SR5GMMissionBriefing = (function() {
  const STORAGE_KEY = "chummernext_gm_missions_v1";
  const MAP_LIB_KEY = "chummernext_gm_map_library_v1";
  const MAP_TEMPLATES_KEY = "swn_map_templates_v1";

  const STATUS_OPTS = ["Briefing", "In Progress", "Completed", "Burned"];

  const {
    DRAW_TOOLS, POLY_PRESETS, SHAPE_KINDS, WALL_THICKNESSES, DOOR_STYLES, ROUTE_STYLES,
    BARRIER_PRESETS, COVER_PRESETS, LOCK_TYPES, SENSOR_TYPES,
    MAP_LAYERS, OVERLAY_MODES, OVERLAY_PRESETS, DRAW_COLORS, PIN_TYPES, BLUEPRINTS, MULTI_FLOOR_PRESETS,
    renderPinGlyphSvg, buildPolygonPoints, computeDistanceMeters, formatMeasureReadout, formatItemSpecSummary,
    inferDefaultLayer, resolveItemLayer, countLayerItems, renderScaleBar, renderOverlayLegend, cloneBlueprintShapes
  } = window.SR5MissionVectorStudio;

  let showWiringLayer = false;
  let mapTemplates = [];
  function loadMapTemplates() {
    try {
      const raw = (window.SR5StorageDB && window.SR5StorageDB.getItem(MAP_TEMPLATES_KEY))
        || (typeof localStorage !== "undefined" ? localStorage.getItem(MAP_TEMPLATES_KEY) : null);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) mapTemplates = parsed;
      }
    } catch (_) {}
  }
  function saveMapTemplates() {
    try {
      const json = JSON.stringify(mapTemplates);
      if (window.SR5StorageDB && typeof window.SR5StorageDB.setItem === "function") {
        window.SR5StorageDB.setItem(MAP_TEMPLATES_KEY, json);
      } else if (typeof localStorage !== "undefined") {
        localStorage.setItem(MAP_TEMPLATES_KEY, json);
      }
    } catch (_) {}
  }
  loadMapTemplates();

  const DEFAULT_MISSIONS = [
    {
      id: "mis_glass_pagoda",
      title: "Operation: Glass Pagoda",
      status: "Briefing",
      johnson: "Mr. Takahashi (Silent Proxy)",
      meetLocation: "Club Penumbra - Private Booth #4 (Downtown)",
      deadline: "48 Hours (Before Friday Data Sync)",
      summary: "Infiltrate the Renraku Regional R&D Annex in Bellevue, extract the uncompiled prototype cyberlimb schematics from the air-gapped vault server, and leave no forensic trail linking back to the client.",
      basePay: 12000,
      bonusPerHit: 1000,
      negHits: 0,
      upfrontPct: 25,
      karmaReward: 6,
      objectives: [
        { text: "Acquire Prototype_Cyberlimb_Schematics.enc from Server Vault", type: "Primary", status: "Pending" },
        { text: "Zero civilian or Renraku executive fatalities (Clean Run Bonus +2,500¥)", type: "Sub-Goal", status: "Pending" },
        { text: "Plant false Evo corp signature inside Host access logs", type: "Sub-Goal", status: "Pending" }
      ],
      clues: [
        { text: "Shift change occurs at 02:00 - loading bay camera cycles offline for 90 seconds.", revealed: true },
        { text: "A direct-wire maintenance junction box sits behind the rooftop HVAC unit.", revealed: true },
        { text: "The vault is protected by a Force 5 Astral Ward and a Rating 4 Data Bomb.", revealed: false }
      ],
      customEntries: [
        { title: "Comms & Extraction Protocol", body: "Encrypted tac-net channel 4B. Exfil van waits 2 blocks south on Bellevue Way.", gmOnly: false }
      ],
      blueprint: "lab",
      mapPins: [
        { type: "entry",  label: "Roof HVAC", x: 115, y: 120 },
        { type: "camera", label: "Bay Cam",   x: 255, y: 205 },
        { type: "guard",  label: "2x Patrol", x: 325, y: 105 },
        { type: "server", label: "Vault R6",  x: 545, y: 80 },
        { type: "ward",   label: "Ward F5",   x: 545, y: 132 },
        { type: "exit",   label: "Bay Gate",  x: 410, y: 235 }
      ],
      drawShapes: [],
      gmSecrets: "Mr. Takahashi actually works for an internal Renraku rival faction. If the team trips Active Alert, he will claim deniability and withhold the clean-run bonus."
    }
  ];

  let missions = JSON.parse(JSON.stringify(DEFAULT_MISSIONS)).map(normalizeMission);
  let mapLibrary = [];
  let selectedId = missions[0].id;
  let playerSafeMode = false;

  // Vector drawing state
  let drawTool = "pan"; // pan | move | pin | wall | room | zone | circle | door | freehand | text | erase
  let drawColor = "#7AD4E6";
  let activeLayer = "physical"; // physical | matrix | astral
  let overlayMode = "all"; // all | physical | matrix | astral
  let visibleLayers = { physical: true, matrix: true, astral: true };
  let lockedLayers = { physical: false, matrix: false, astral: false };
  let collapsedLayers = { physical: false, matrix: false, astral: false };
  let snapGrid = true;
  let doorVertical = false;
  let draftPinType = "entry";
  let draftShapeKind = "rect"; // rect | circle | triangle | diamond | pentagon | hexagon | octagon
  let draftPolyPreset = "hexagon";
  let draftWallThickness = 3; // 2 | 3 | 5 | 8
  let draftDoorStyle = "standard"; // standard | double | sliding | maglock | vault | window | window_armored
  let draftRouteStyle = "route"; // route | duct
  let draftPinLabel = "";
  let draftTextLabel = "";
  let draftMapName = "";
  let lastMeasureText = "";
  let mapKeyFilter = "all"; // all | security | matrix | astral | architecture | nav
  let mapKeyQuery = "";
  let mapKeyCollapsed = {};

  // Briefing drafts
  let draftObjText = "";
  let draftObjType = "Primary";
  let draftClueText = "";
  let draftClueRevealed = true;
  let draftCustomTitle = "";
  let draftCustomBody = "";
  let draftCustomGmOnly = false;

  // Per-mission Undo / Redo stacks (in-memory only to save localStorage)
  const undoMap = new Map();
  const redoMap = new Map();

  // Active pointer drag state & smooth viewBox Zoom/Pan state (50% - 400%)
  const BASE_W = 680;
  const BASE_H = 280;
  let mapView = { scale: 1, vx: 0, vy: 0, _raf: 0 };
  let activeDrag = null;
  let dragRaf = 0;
  let selectedObj = null; // { kind: 'shape'|'pin', idx: number, floorId?: string }
  let multiSelected = []; // [{ kind: 'shape'|'pin', idx: number }]
  let sidePanelTab = "properties"; // "properties" | "layers"
  function setSidePanelTab(tab) {
    sidePanelTab = tab === "layers" ? "layers" : "properties";
    rerender();
  }

  const CANVAS_MIN_X = -600;
  const CANVAS_MAX_X = 1280;
  const CANVAS_MIN_Y = -400;
  const CANVAS_MAX_Y = 680;

  function clampMapView() {
    mapView.scale = Math.max(0.5, Math.min(4.0, mapView.scale));
    const vw = BASE_W / mapView.scale;
    const vh = BASE_H / mapView.scale;
    mapView.vx = Math.max(CANVAS_MIN_X, Math.min(CANVAS_MAX_X - vw, mapView.vx));
    mapView.vy = Math.max(CANVAS_MIN_Y, Math.min(CANVAS_MAX_Y - vh, mapView.vy));
  }

  function currentViewBoxStr() {
    const vw = BASE_W / mapView.scale;
    const vh = BASE_H / mapView.scale;
    return `${mapView.vx.toFixed(1)} ${mapView.vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`;
  }

  function applyMapViewNow() {
    mapView._raf = 0;
    const svg = document.getElementById("swn-mb-svg");
    if (svg) svg.setAttribute("viewBox", currentViewBoxStr());
    const zPct = `${Math.round(mapView.scale * 100)}%`;
    const lbl = document.getElementById("swn-mb-zoom-lbl");
    if (lbl) lbl.textContent = zPct;
    const scaleZoom = document.getElementById("swn-mb-scale-zoom");
    if (scaleZoom) scaleZoom.textContent = `Zoom ${zPct}`;
    // Kalibrera skalstockens pixelbredd exakt mot verkliga SVG-rutor vid aktuell zoom och skärmbredd
    const track = document.getElementById("swn-mb-scale-track");
    if (svg && track && typeof svg.getBoundingClientRect === "function") {
      const rect = svg.getBoundingClientRect();
      if (rect && rect.width > 0) {
        const pxPerSq = (rect.width / (BASE_W / mapView.scale)) * 20;
        const sqCount = [10, 5, 2, 1].find(n => n * pxPerSq <= 320) || 1;
        const m = getActive();
        const sqM = Math.max(0.5, Number(m?.gridScaleMeters || 1));
        const totalM = Math.round(sqM * sqCount * 10) / 10;
        const halfM = Math.round((totalM / 2) * 10) / 10;
        track.style.width = `${Math.round(sqCount * pxPerSq)}px`;
        const tEl = document.getElementById("swn-mb-scale-title");
        if (tEl) tEl.textContent = `Scale (${sqCount} sq):`;
        const mEl = document.getElementById("swn-mb-scale-mid");
        if (mEl) mEl.textContent = `${halfM}m`;
        const xEl = document.getElementById("swn-mb-scale-max");
        if (xEl) xEl.textContent = `${totalM}m`;
        const ticksEl = document.getElementById("swn-mb-scale-ticks");
        if (ticksEl && ticksEl.childElementCount !== sqCount) {
          ticksEl.innerHTML = Array.from({ length: sqCount }, (_, i) =>
            `<span style="flex:1; height:6px; background:${i % 2 === 0 ? "var(--md-primary, #7AD4E6)" : "rgba(122,212,230,0.22)"};"></span>`
          ).join("");
        }
      }
    }
  }

  function scheduleMapView() {
    if (mapView._raf) return;
    mapView._raf = requestAnimationFrame(applyMapViewNow);
  }

  function zoomMap(factor, anchorX, anchorY) {
    const prevScale = mapView.scale;
    const prevVw = BASE_W / prevScale;
    const prevVh = BASE_H / prevScale;
    const ax = anchorX !== undefined ? anchorX : (mapView.vx + prevVw / 2);
    const ay = anchorY !== undefined ? anchorY : (mapView.vy + prevVh / 2);
    const relX = (ax - mapView.vx) / prevVw;
    const relY = (ay - mapView.vy) / prevVh;

    mapView.scale = Math.max(0.5, Math.min(4.0, prevScale * factor));
    const nextVw = BASE_W / mapView.scale;
    const nextVh = BASE_H / mapView.scale;
    mapView.vx = ax - relX * nextVw;
    mapView.vy = ay - relY * nextVh;
    clampMapView();
    scheduleMapView();
  }

  function resetMapZoom() {
    mapView.scale = 1;
    mapView.vx = 0;
    mapView.vy = 0;
    scheduleMapView();
  }

  function fitMapToContent() {
    const m = getActive();
    if (!m) { resetMapZoom(); return; }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const addPt = (x, y) => {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    };
    for (const sh of (m.drawShapes || [])) {
      if (sh.t === "wall" || sh.t === "room" || sh.t === "zone") { addPt(sh.x1, sh.y1); addPt(sh.x2, sh.y2); }
      else if (sh.t === "circle") { const r = Number(sh.r || 48); addPt(sh.x - r, sh.y - r); addPt(sh.x + r, sh.y + r); }
      else if (sh.t === "door" || sh.t === "text") { addPt(sh.x - 24, sh.y - 12); addPt(sh.x + 24, sh.y + 12); }
      else if (sh.t === "freehand" && Array.isArray(sh.pts)) { for (const p of sh.pts) addPt(p[0], p[1]); }
    }
    for (const p of (m.mapPins || [])) { addPt(p.x - 24, p.y - 14); addPt(p.x + 24, p.y + 28); }
    if (!isFinite(minX) || maxX <= minX || maxY <= minY) { resetMapZoom(); return; }
    const pad = 28;
    const bw = (maxX - minX) + pad * 2;
    const bh = (maxY - minY) + pad * 2;
    mapView.scale = Math.max(0.5, Math.min(3.0, Math.min(BASE_W / bw, BASE_H / bh)));
    const vw = BASE_W / mapView.scale;
    const vh = BASE_H / mapView.scale;
    mapView.vx = (minX + maxX) / 2 - vw / 2;
    mapView.vy = (minY + maxY) / 2 - vh / 2;
    clampMapView();
    scheduleMapView();
  }

  function onMapWheel(evt) {
    evt.preventDefault();
    const svg = evt.currentTarget;
    if (!svg) return;
    const pt = getSvgPointRaw(evt, svg);
    const factor = evt.deltaY < 0 ? 1.16 : 0.86;
    zoomMap(factor, pt.x, pt.y);
  }

  function syncAllFloorsObjects(m, sourceFl) {
    if (!m || !Array.isArray(m.mapFloors) || !sourceFl || sourceFl.viewType === "elevation") return;
    const planFloors = m.mapFloors.filter(f => f.id !== sourceFl.id && f.viewType !== "elevation");
    if (!planFloors.length) return;

    const syncList = (prop) => {
      const srcItems = (sourceFl[prop] || []).filter(it => it && it.allFloors && it.sharedId);
      for (const pf of planFloors) {
        pf[prop] = Array.isArray(pf[prop]) ? pf[prop] : [];
        for (const src of srcItems) {
          const idx = pf[prop].findIndex(x => x && x.sharedId === src.sharedId);
          const clone = JSON.parse(JSON.stringify(src));
          if (idx >= 0) pf[prop][idx] = clone;
          else pf[prop].push(clone);
        }
      }
    };
    syncList("drawShapes");
    syncList("mapPins");
  }

  function removeSharedObjectFromOtherFloors(m, prop, sharedId) {
    if (!m || !sharedId || !Array.isArray(m.mapFloors)) return;
    for (const fl of m.mapFloors) {
      if (fl.id === m.activeFloorId || fl.viewType === "elevation") continue;
      if (Array.isArray(fl[prop])) {
        fl[prop] = fl[prop].filter(x => !x || x.sharedId !== sharedId);
      }
    }
  }

  function syncMissionToActiveFloor(m) {
    if (!m || !Array.isArray(m.mapFloors) || !m.mapFloors.length) return;
    const fl = m.mapFloors.find(f => f.id === m.activeFloorId) || m.mapFloors[0];
    if (!fl) return;
    m.activeFloorId = fl.id;
    fl.blueprint = m.blueprint || "blank";
    fl.drawShapes = Array.isArray(m.drawShapes) ? m.drawShapes : [];
    fl.mapPins = Array.isArray(m.mapPins) ? m.mapPins : [];
    fl.mapTokens = Array.isArray(m.mapTokens) ? m.mapTokens : [];
    fl.wiringLinks = Array.isArray(m.wiringLinks) ? m.wiringLinks : [];
    syncAllFloorsObjects(m, fl);
  }

  function loadFloorIntoMission(m, fl) {
    if (!m || !fl) return;
    m.activeFloorId = fl.id;
    m.blueprint = fl.blueprint || "blank";
    m.drawShapes = Array.isArray(fl.drawShapes) ? fl.drawShapes : [];
    m.mapPins = Array.isArray(fl.mapPins) ? fl.mapPins : [];
    m.mapTokens = Array.isArray(fl.mapTokens) ? fl.mapTokens : [];
    m.wiringLinks = Array.isArray(fl.wiringLinks) ? fl.wiringLinks : [];
  }

  function normalizeMission(m) {
    if (!m || typeof m !== "object") return m;
    if (!Array.isArray(m.objectives)) m.objectives = [];
    if (!Array.isArray(m.clues)) m.clues = [];
    if (!Array.isArray(m.mapPins)) m.mapPins = [];
    if (!Array.isArray(m.drawShapes)) m.drawShapes = [];
    if (!Array.isArray(m.mapTokens)) m.mapTokens = [];
    if (!Array.isArray(m.wiringLinks)) m.wiringLinks = [];
    if (!Array.isArray(m.customEntries)) m.customEntries = [];
    if (!m.blueprint) m.blueprint = "lab";
    if (!m.gridScaleV2 && Number(m.gridScaleMeters) === 2) m.gridScaleMeters = 1;
    m.gridScaleV2 = true;
    if (!Number.isFinite(Number(m.gridScaleMeters)) || Number(m.gridScaleMeters) <= 0) m.gridScaleMeters = 1;
    if (!Number.isFinite(Number(m.floorHeightMeters)) || Number(m.floorHeightMeters) <= 0) m.floorHeightMeters = 3;
    if (m.linkedLocationId === undefined) m.linkedLocationId = "";
    if (m.linkedHostId === undefined) m.linkedHostId = "";
    if (!m.blueprintHydrated) {
      if (m.blueprint !== "blank" && m.drawShapes.length === 0) {
        m.drawShapes = cloneBlueprintShapes(m.blueprint);
      }
      m.blueprintHydrated = true;
    }
    if (!Array.isArray(m.mapFloors) || m.mapFloors.length === 0) {
      m.mapFloors = [{
        id: "fl_1",
        name: "Floor 1 (Ground)",
        viewType: "plan",
        blueprint: m.blueprint || "lab",
        drawShapes: m.drawShapes,
        mapPins: m.mapPins,
        mapTokens: m.mapTokens,
        wiringLinks: m.wiringLinks
      }];
      m.activeFloorId = "fl_1";
    } else {
      m.mapFloors = m.mapFloors.map((f, idx) => ({
        id: String(f?.id || `fl_${idx + 1}`),
        name: String(f?.name || `Floor ${idx + 1}`),
        viewType: f?.viewType === "elevation" ? "elevation" : "plan",
        ...(f?.direction ? { direction: String(f.direction) } : {}),
        ...(f?.underlayFloorId ? { underlayFloorId: String(f.underlayFloorId) } : {}),
        blueprint: String(f?.blueprint || "blank"),
        drawShapes: Array.isArray(f?.drawShapes) ? f.drawShapes : [],
        mapPins: Array.isArray(f?.mapPins) ? f.mapPins : [],
        mapTokens: Array.isArray(f?.mapTokens) ? f.mapTokens : [],
        wiringLinks: Array.isArray(f?.wiringLinks) ? f.wiringLinks : [],
        ...(f?.bgImage && f.bgImage.dataUrl ? { bgImage: f.bgImage } : {})
      }));
      const activeFl = m.mapFloors.find(f => f.id === m.activeFloorId) || m.mapFloors[0];
      loadFloorIntoMission(m, activeFl);
    }
    return m;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          missions = parsed.map(normalizeMission);
          selectedId = missions[0].id;
        }
      }
    } catch (_) {}
    try {
      const rawLib = localStorage.getItem(MAP_LIB_KEY);
      if (rawLib) {
        const parsedLib = JSON.parse(rawLib);
        if (Array.isArray(parsedLib)) mapLibrary = parsedLib;
      }
    } catch (_) {}
  }

  function save() {
    try {
      missions.forEach(syncMissionToActiveFloor);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(missions));
      localStorage.setItem(MAP_LIB_KEY, JSON.stringify(mapLibrary));
      return true;
    } catch (err) {
      if (window.SR5Toast) {
        window.SR5Toast.error("Storage limit near 5 MB! Export Map Library (.json) and prune old maps.");
      }
      return false;
    }
  }

  function getStorageStats() {
    let misBytes = 0, libBytes = 0;
    try {
      misBytes = new Blob([JSON.stringify(missions)]).size;
      libBytes = new Blob([JSON.stringify(mapLibrary)]).size;
    } catch (_) {
      misBytes = JSON.stringify(missions).length;
      libBytes = JSON.stringify(mapLibrary).length;
    }
    const totalKB = ((misBytes + libBytes) / 1024);
    const pctOf5MB = Math.min(100, (totalKB / 5120) * 100);
    return { misKB: (misBytes / 1024).toFixed(1), libKB: (libBytes / 1024).toFixed(1), totalKB: totalKB.toFixed(1), pct: pctOf5MB.toFixed(1) };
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

  function getActive() {
    return missions.find(m => m.id === selectedId) || missions[0];
  }

  function pushUndoSnapshot(m) {
    if (!m) return;
    const snap = JSON.stringify({ drawShapes: m.drawShapes || [], mapPins: m.mapPins || [] });
    const st = undoMap.get(m.id) || [];
    st.push(snap);
    if (st.length > 35) st.shift();
    undoMap.set(m.id, st);
    redoMap.set(m.id, []);
  }

  function undoDraw() {
    const m = getActive();
    if (!m) return;
    const st = undoMap.get(m.id) || [];
    if (!st.length) return;
    const rd = redoMap.get(m.id) || [];
    rd.push(JSON.stringify({ drawShapes: m.drawShapes || [], mapPins: m.mapPins || [] }));
    redoMap.set(m.id, rd);
    const prev = JSON.parse(st.pop());
    m.drawShapes = prev.drawShapes || [];
    m.mapPins = prev.mapPins || [];
    rerender();
  }

  function redoDraw() {
    const m = getActive();
    if (!m) return;
    const rd = redoMap.get(m.id) || [];
    if (!rd.length) return;
    const st = undoMap.get(m.id) || [];
    st.push(JSON.stringify({ drawShapes: m.drawShapes || [], mapPins: m.mapPins || [] }));
    undoMap.set(m.id, st);
    const next = JSON.parse(rd.pop());
    m.drawShapes = next.drawShapes || [];
    m.mapPins = next.mapPins || [];
    rerender();
  }

  // --- MISSION CRUD ---
  function selectMission(idx) {
    if (missions[idx]) { selectedId = missions[idx].id; selectedObj = null; rerender(); }
  }

  function createMission() {
    const m = normalizeMission({
      id: "mis_" + Date.now(),
      title: `Shadowrun Contract #${missions.length + 1}`,
      status: "Briefing",
      johnson: "Mr. Johnson",
      meetLocation: "Downtown Noodle Bar",
      deadline: "72 Hours",
      summary: "Describe the client's objective and mission parameters here.",
      basePay: 8000,
      bonusPerHit: 1000,
      negHits: 0,
      upfrontPct: 20,
      karmaReward: 5,
      objectives: [{ text: "Complete primary run objective", type: "Primary", status: "Pending" }],
      clues: [],
      customEntries: [],
      blueprint: "warehouse",
      mapPins: [],
      drawShapes: [],
      gmSecrets: ""
    });
    missions.unshift(m);
    selectedId = m.id;
    rerender();
  }

  function deleteMission(idx) {
    if (missions.length <= 1) return;
    const rem = missions.splice(idx, 1)[0];
    if (rem && rem.id === selectedId) selectedId = missions[0].id;
    rerender();
  }

  function cloneMission(idx) {
    const src = missions[idx];
    if (!src) return;
    const copy = normalizeMission(JSON.parse(JSON.stringify(src)));
    copy.id = "mis_" + Date.now();
    copy.title = `${src.title} (Copy)`;
    missions.splice(idx + 1, 0, copy);
    selectedId = copy.id;
    selectedObj = null;
    if (window.SR5Toast) window.SR5Toast.success(`Cloned mission '${src.title}'.`);
    rerender();
  }

  function getSavedLocationsList() {
    try {
      const raw = localStorage.getItem("chummernext_gm_locations_v1");
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(l => l && l.id && l.name) : [];
    } catch (_) {
      return [];
    }
  }

  function launchRun() {
    const m = getActive();
    if (!m) return;
    const steps = [];

    // 1. Load linked Location (if any) into Overwatch Env & Security Engine
    if (m.linkedLocationId) {
      const locs = getSavedLocationsList();
      const locIdx = locs.findIndex(l => l.id === m.linkedLocationId);
      if (locIdx >= 0) {
        const loc = locs[locIdx];
        if (window.SR5GMLocationBuilder?.loadIntoEncounter) {
          window.SR5GMLocationBuilder.loadIntoEncounter(locIdx);
        } else {
          if (window.SR5GMOverwatch?.applyLocationEnv) {
            window.SR5GMOverwatch.applyLocationEnv(loc.noise, loc.bgCount, Math.max(1, loc.hostRating || 1));
          }
          if (window.SR5GMSecurityEngine?.loadFacilityProfile) {
            window.SR5GMSecurityEngine.loadFacilityProfile({ name: loc.name, zone: loc.zone, hostRating: loc.hostRating, wardForce: loc.wardForce });
          }
        }
        steps.push(`Site: ${loc.name}`);
      }
    }

    // 2. Load linked Matrix Host (if any) & sync Host Rating
    if (m.linkedHostId) {
      const hosts = getSavedHostsList();
      const hIdx = hosts.findIndex(h => h.id === m.linkedHostId);
      if (hIdx >= 0) {
        const host = hosts[hIdx];
        if (window.SR5GMHostBuilder?.selectHost) window.SR5GMHostBuilder.selectHost(hIdx);
        if (window.SR5GMOverwatch?.setHostRating) window.SR5GMOverwatch.setHostRating(host.rating || 6);
        steps.push(`Host: ${host.name} (R${host.rating || "?"})`);
      }
    }

    // 3. Sync all Roster PCs into Combat Tracker & jump to GM Mode
    if (window.SR5GMOverwatch?.syncAllRosterPCs) {
      window.SR5GMOverwatch.syncAllRosterPCs();
      steps.push("Roster PCs synced");
    }
    if (window.SR5GMOverwatch?.setGmSubTab) {
      window.SR5GMOverwatch.setGmSubTab("tracker");
    } else if (window.AppStore?.setView) {
      window.AppStore.setView("gm");
    }

    if (window.SR5Toast) {
      window.SR5Toast.success(`Launched '${m.title}' -> GM Mode (${steps.join(" | ") || "Ready"}).`);
    }
  }

  function setField(field, val) {
    const m = getActive();
    if (!m) return;
    if (["basePay", "bonusPerHit", "negHits", "upfrontPct", "karmaReward"].includes(field)) {
      const n = parseInt(val, 10) || 0;
      if (field === "upfrontPct") m.upfrontPct = Math.max(0, Math.min(100, n));
      else if (field === "negHits") m.negHits = Math.max(-5, Math.min(20, n));
      else m[field] = Math.max(0, n);
      rerender();
    } else if (field === "blueprint") {
      pushUndoSnapshot(m);
      m.blueprint = String(val || "blank");
      m.drawShapes = cloneBlueprintShapes(m.blueprint);
      m.blueprintHydrated = true;
      rerender();
    } else if (field === "status") {
      m[field] = String(val || "");
      rerender();
    } else {
      m[field] = String(val ?? "");
      save();
    }
  }

  function modNegHits(delta) {
    const m = getActive();
    if (!m) return;
    m.negHits = Math.max(-5, Math.min(20, Number(m.negHits || 0) + Number(delta || 0)));
    rerender();
  }

  function togglePlayerSafe() { playerSafeMode = !playerSafeMode; rerender(); }

  function setDrawTool(t) {
    if (t === "circle") {
      drawTool = "room";
      draftShapeKind = "circle";
      rerender();
      return;
    }
    if (t === "poly") {
      drawTool = "room";
      draftShapeKind = draftPolyPreset || "hexagon";
      rerender();
      return;
    }
    const normalized = (t === "move") ? "pan" : t;
    if (DRAW_TOOLS.some(x => x.id === normalized)) {
      drawTool = normalized;
      rerender();
    }
  }

  function setDrawColor(c) { drawColor = String(c || "#7AD4E6"); rerender(); }
  function setActiveLayer(layer) {
    if (!MAP_LAYERS || !MAP_LAYERS[layer]) return;
    activeLayer = layer;
    visibleLayers[layer] = true;
    rerender();
  }
  function setOverlayMode(mode) {
    if (!OVERLAY_MODES || !OVERLAY_MODES[mode]) return;
    overlayMode = mode;
    if (mode === "all") {
      visibleLayers = { physical: true, matrix: true, astral: true };
    } else if (mode === "physical") {
      visibleLayers = { physical: true, matrix: false, astral: false };
      activeLayer = "physical";
    } else if (mode === "matrix") {
      visibleLayers = { physical: true, matrix: true, astral: false };
      activeLayer = "matrix";
    } else if (mode === "astral") {
      visibleLayers = { physical: true, matrix: false, astral: true };
      activeLayer = "astral";
    }
    rerender();
  }
  function toggleLayerVisibility(layer) {
    if (!MAP_LAYERS || !MAP_LAYERS[layer]) return;
    overlayMode = "all";
    visibleLayers[layer] = !visibleLayers[layer];
    rerender();
  }
  function getLayerState() {
    return {
      activeLayer,
      overlayMode,
      visibleLayers: { ...visibleLayers },
      lockedLayers: { ...lockedLayers }
    };
  }
  function isItemLocked(kind, item) {
    if (!item) return false;
    if (item.locked) return true;
    const ly = resolveItemLayer(kind, item);
    return Boolean(lockedLayers[ly]);
  }
  function toggleLayerLock(layer) {
    if (!MAP_LAYERS || !MAP_LAYERS[layer]) return;
    lockedLayers[layer] = !lockedLayers[layer];
    rerender();
  }
  function toggleLayerPanelCollapse(layer) {
    if (!MAP_LAYERS || !MAP_LAYERS[layer]) return;
    collapsedLayers[layer] = !collapsedLayers[layer];
    rerender();
  }
  function toggleItemHidden(kind, idx) {
    const m = getActive();
    const list = kind === "pin" ? m?.mapPins : m?.drawShapes;
    const item = list?.[Number(idx)];
    if (!item) return;
    item.hidden = !item.hidden;
    rerender();
  }
  function toggleItemLocked(kind, idx) {
    const m = getActive();
    const list = kind === "pin" ? m?.mapPins : m?.drawShapes;
    const item = list?.[Number(idx)];
    if (!item) return;
    item.locked = !item.locked;
    rerender();
  }
  function reorderShape(idx, delta) {
    const m = getActive();
    const shapes = m?.drawShapes;
    const i = Number(idx);
    const next = i + Number(delta || 0);
    if (!Array.isArray(shapes) || i < 0 || i >= shapes.length || next < 0 || next >= shapes.length) return;
    pushUndoSnapshot(m);
    const [moved] = shapes.splice(i, 1);
    shapes.splice(next, 0, moved);
    if (selectedObj?.kind === "shape") {
      if (selectedObj.idx === i) selectedObj.idx = next;
      else if (selectedObj.idx === next) selectedObj.idx = i;
    }
    rerender();
  }

  // --- MULTI-FLOOR / LEVEL MANAGEMENT ---
  function selectFloor(floorId) {
    const m = getActive();
    if (!m || !Array.isArray(m.mapFloors)) return;
    syncMissionToActiveFloor(m);
    const target = m.mapFloors.find(f => f.id === floorId);
    if (!target) return;
    loadFloorIntoMission(m, target);
    selectedObj = null;
    rerender();
  }
  function addFloor(name, copyCurrent = false) {
    const m = getActive();
    if (!m) return null;
    syncMissionToActiveFloor(m);
    const planFloors = (m.mapFloors || []).filter(f => f.viewType !== "elevation");
    const n = planFloors.length + 1;
    const cleanName = String(name || "").trim() || `Floor ${n}`;
    const sharedShapes = [];
    const sharedPins = [];
    if (!copyCurrent && planFloors.length) {
      const seenS = new Set(), seenP = new Set();
      for (const pf of planFloors) {
        for (const sh of (pf.drawShapes || [])) {
          if (sh.allFloors && sh.sharedId && !seenS.has(sh.sharedId)) { seenS.add(sh.sharedId); sharedShapes.push(JSON.parse(JSON.stringify(sh))); }
        }
        for (const p of (pf.mapPins || [])) {
          if (p.allFloors && p.sharedId && !seenP.has(p.sharedId)) { seenP.add(p.sharedId); sharedPins.push(JSON.parse(JSON.stringify(p))); }
        }
      }
    }
    const newFl = {
      id: "fl_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5),
      name: cleanName,
      viewType: "plan",
      blueprint: copyCurrent ? (m.blueprint || "blank") : "blank",
      drawShapes: copyCurrent ? JSON.parse(JSON.stringify(m.drawShapes || [])) : sharedShapes,
      mapPins: copyCurrent ? JSON.parse(JSON.stringify(m.mapPins || [])) : sharedPins
    };
    // Infoga planvåningen före eventuella fasadvyer (elevations)
    const firstElevIdx = m.mapFloors.findIndex(f => f.viewType === "elevation");
    if (firstElevIdx >= 0) m.mapFloors.splice(firstElevIdx, 0, newFl);
    else m.mapFloors.push(newFl);
    loadFloorIntoMission(m, newFl);
    selectedObj = null;
    rerender();
    return newFl;
  }

  function addCardinalElevations() {
    const m = getActive();
    if (!m) return;
    syncMissionToActiveFloor(m);
    const defs = [
      { dir: "N", name: "North Facade" },
      { dir: "E", name: "East Facade" },
      { dir: "W", name: "West Facade" },
      { dir: "S", name: "South Facade" }
    ];
    let firstElev = null;
    for (const d of defs) {
      let existing = m.mapFloors.find(f => f.viewType === "elevation" && f.direction === d.dir);
      if (!existing) {
        existing = {
          id: `elev_${d.dir.toLowerCase()}_${Date.now().toString(36)}`,
          name: d.name,
          viewType: "elevation",
          direction: d.dir,
          blueprint: "blank",
          drawShapes: [],
          mapPins: []
        };
        m.mapFloors.push(existing);
      }
      if (!firstElev) firstElev = existing;
    }
    if (firstElev) {
      loadFloorIntoMission(m, firstElev);
      selectedObj = null;
    }
    rerender();
  }

  function setFloorUnderlay(floorId) {
    const m = getActive();
    const fl = getActiveFloorObj(m);
    if (!fl || fl.viewType === "elevation") return;
    fl.underlayFloorId = String(floorId || "");
    rerender();
  }

  function setFloorHeight(metersVal) {
    const m = getActive();
    if (!m) return;
    const h = Number(metersVal);
    if (!Number.isFinite(h) || h < 1.5) return;
    m.floorHeightMeters = Math.max(2, Math.min(12, Math.round(h * 10) / 10));
    rerender();
  }

  function toggleSelectedAllFloors() {
    const m = getActive();
    const fl = getActiveFloorObj(m);
    const item = getSelectedItem(m);
    if (!item || !fl || fl.viewType === "elevation") return;
    pushUndoSnapshot(m);
    const prop = selectedObj.kind === "pin" ? "mapPins" : "drawShapes";
    if (item.allFloors) {
      const oldId = item.sharedId;
      item.allFloors = false;
      delete item.sharedId;
      removeSharedObjectFromOtherFloors(m, prop, oldId);
    } else {
      item.allFloors = true;
      item.sharedId = item.sharedId || ("sh_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5));
      syncAllFloorsObjects(m, fl);
    }
    rerender();
  }
  function renameFloor(floorId, name) {
    const m = getActive();
    const fl = m?.mapFloors?.find(f => f.id === floorId);
    if (!fl) return;
    const clean = String(name || "").trim();
    if (!clean) return;
    fl.name = clean;
    rerender();
  }
  function moveFloor(floorId, delta) {
    const m = getActive();
    if (!m || !Array.isArray(m.mapFloors)) return;
    const idx = m.mapFloors.findIndex(f => f.id === floorId);
    const next = idx + Number(delta || 0);
    if (idx < 0 || next < 0 || next >= m.mapFloors.length) return;
    const [fl] = m.mapFloors.splice(idx, 1);
    m.mapFloors.splice(next, 0, fl);
    rerender();
  }
  function deleteFloor(floorId) {
    const m = getActive();
    if (!m || !Array.isArray(m.mapFloors)) return;
    if (m.mapFloors.length <= 1) {
      if (window.SR5Toast) window.SR5Toast.info("A Site Map must have at least one floor.");
      return;
    }
    syncMissionToActiveFloor(m);
    const idx = m.mapFloors.findIndex(f => f.id === floorId);
    if (idx < 0) return;
    m.mapFloors.splice(idx, 1);
    if (m.activeFloorId === floorId) {
      loadFloorIntoMission(m, m.mapFloors[Math.max(0, idx - 1)]);
      selectedObj = null;
    }
    rerender();
  }

  // --- GRID SCALE, TRACE FLOORPLAN IMAGE, FOG & SR5 SPECS ---
  function setGridScale(val) {
    const m = getActive();
    if (!m) return;
    const num = Number(val);
    if (!Number.isFinite(num) || num <= 0) return;
    m.gridScaleMeters = Math.max(0.5, Math.min(50, num));
    rerender();
  }

  function getActiveFloorObj(m) {
    if (!m || !Array.isArray(m.mapFloors)) return null;
    return m.mapFloors.find(f => f.id === m.activeFloorId) || m.mapFloors[0] || null;
  }

  function setFloorBgImage(dataUrl, name) {
    const m = getActive();
    const fl = getActiveFloorObj(m);
    if (!fl || !dataUrl) return;
    fl.bgImage = {
      dataUrl: String(dataUrl),
      name: String(name || "floorplan.png"),
      opacity: fl.bgImage?.opacity ?? 0.45,
      visible: true
    };
    rerender();
  }

  function uploadFloorBgImage(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = String(ev.target?.result || "");
      if (url.startsWith("data:image/")) {
        setFloorBgImage(url, file.name);
        if (window.SR5Toast) window.SR5Toast.success(`Loaded trace floorplan '${file.name}'.`);
      }
      inputEl.value = "";
    };
    reader.readAsDataURL(file);
  }

  function setFloorBgOpacity(val) {
    const m = getActive();
    const fl = getActiveFloorObj(m);
    if (!fl || !fl.bgImage) return;
    const op = Math.max(0.05, Math.min(1, Number(val)));
    if (Number.isFinite(op)) fl.bgImage.opacity = Math.round(op * 100) / 100;
    rerender();
  }

  function toggleFloorBgVisible() {
    const m = getActive();
    const fl = getActiveFloorObj(m);
    if (!fl || !fl.bgImage) return;
    fl.bgImage.visible = fl.bgImage.visible === false;
    rerender();
  }

  function clearFloorBgImage() {
    const m = getActive();
    const fl = getActiveFloorObj(m);
    if (!fl) return;
    delete fl.bgImage;
    rerender();
  }

  function toggleItemFog(kind, idx) {
    const m = getActive();
    if (kind !== "shape") return;
    const sh = m?.drawShapes?.[Number(idx)];
    if (!sh) return;
    sh.fogged = !sh.fogged;
    rerender();
  }

  function setSelectedSpec(key, val) {
    const m = getActive();
    const item = getSelectedItem(m);
    if (!item || !key) return;
    pushUndoSnapshot(m);
    item.spec = item.spec && typeof item.spec === "object" ? item.spec : {};
    if (key === "wifiPaint" || key === "astralBarrier" || key === "ballistic" || key === "slaved" || key === "fovEnabled") {
      item.spec[key] = Boolean(val);
    } else if (key === "lockRating" || key === "antiTamper" || key === "deviceRating" || key === "fovAngle" || key === "fovSpread" || key === "fovRange") {
      item.spec[key] = Math.max(0, Number(val || 0));
    } else {
      item.spec[key] = String(val ?? "").trim();
    }
    rerender();
  }

  function setSelectedSize(dim, metersVal) {
    const m = getActive();
    const item = getSelectedItem(m);
    if (!item || selectedObj?.kind !== "shape") return;
    const meters = Number(metersVal);
    if (!Number.isFinite(meters) || meters <= 0) return;
    const pxPerM = 20 / Math.max(0.5, Number(m.gridScaleMeters || 1));
    const targetPx = Math.max(8, Math.min(1800, meters * pxPerM));
    pushUndoSnapshot(m);

    if (item.t === "room" || item.t === "zone") {
      const minX = Math.min(item.x1, item.x2), maxX = Math.max(item.x1, item.x2);
      const minY = Math.min(item.y1, item.y2), maxY = Math.max(item.y1, item.y2);
      if (dim === "width") {
        item.x1 = minX;
        item.x2 = Math.max(CANVAS_MIN_X, Math.min(CANVAS_MAX_X, Math.round(minX + targetPx)));
      } else if (dim === "height") {
        item.y1 = minY;
        item.y2 = Math.max(CANVAS_MIN_Y, Math.min(CANVAS_MAX_Y, Math.round(minY + targetPx)));
      }
    } else if ((item.t === "wall" || item.t === "route" || item.t === "duct") && dim === "length") {
      const dx = item.x2 - item.x1;
      const dy = item.y2 - item.y1;
      const curLen = Math.hypot(dx, dy);
      const ux = curLen > 0.001 ? dx / curLen : 1;
      const uy = curLen > 0.001 ? dy / curLen : 0;
      item.x2 = Math.max(CANVAS_MIN_X, Math.min(CANVAS_MAX_X, Math.round(item.x1 + ux * targetPx)));
      item.y2 = Math.max(CANVAS_MIN_Y, Math.min(CANVAS_MAX_Y, Math.round(item.y1 + uy * targetPx)));
    } else if ((item.t === "circle" || item.t === "poly") && dim === "radius") {
      item.r = Math.max(10, Math.min(400, Math.round(targetPx)));
    }
    rerender();
  }

  function jumpToLinkedFloor(floorId) {
    if (!floorId) return;
    selectFloor(floorId);
  }

  let spacePanHeld = false;
  const MAP_TOOL_SHORTCUTS = {
    v: "pan",
    w: "wall",
    r: "room",
    z: "zone",
    d: "door",
    a: "route",
    f: "freehand",
    t: "text",
    p: "pin",
    o: "fog",
    m: "measure",
    e: "erase"
  };

  function handleMapKeyDown(evt) {
    if (!evt) return;
    const svg = typeof document !== "undefined" ? document.getElementById("swn-mb-svg") : null;
    if (!svg) return;
    if (typeof svg.getBoundingClientRect === "function") {
      const r = svg.getBoundingClientRect();
      if (r && r.width === 0 && r.height === 0) return;
    }
    const cmdPal = typeof document !== "undefined" ? document.getElementById("swn-cmd-palette") : null;
    if (cmdPal && cmdPal.classList && !cmdPal.classList.contains("hidden")) return;

    const tag = String(evt.target?.tagName || "").toUpperCase();
    const key = String(evt.key || "");
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || evt.target?.isContentEditable) {
      if (key === "Escape") {
        evt.target?.blur?.();
        if (selectedObj) { selectedObj = null; rerender(); }
      }
      return;
    }

    if (key === "Escape") {
      evt.preventDefault?.();
      evt.stopPropagation?.();
      if (selectedObj || multiSelected.length) {
        selectedObj = null;
        multiSelected = [];
        rerender();
      } else if (drawTool !== "pan") {
        drawTool = "pan";
        rerender();
      }
      return;
    }
    if ((key === "Delete" || key === "Backspace") && (selectedObj || multiSelected.length)) {
      evt.preventDefault?.();
      evt.stopPropagation?.();
      deleteSelected();
      return;
    }
    if ((evt.ctrlKey || evt.metaKey) && !evt.altKey) {
      const low = key.toLowerCase();
      if (low === "z" && !evt.shiftKey) {
        evt.preventDefault?.();
        evt.stopPropagation?.();
        undoDraw();
      } else if (low === "y" || (low === "z" && evt.shiftKey)) {
        evt.preventDefault?.();
        evt.stopPropagation?.();
        redoDraw();
      }
      return;
    }
    if (evt.ctrlKey || evt.metaKey || evt.altKey) return;

    // Space = temporär Pan-drag från valfritt verktyg (utan att trigga fokuserad knapp)
    if (key === " " || evt.code === "Space") {
      evt.preventDefault?.();
      evt.stopPropagation?.();
      spacePanHeld = true;
      return;
    }

    const low = key.toLowerCase();
    if (MAP_TOOL_SHORTCUTS[low]) {
      evt.preventDefault?.();
      evt.stopPropagation?.();
      setDrawTool(MAP_TOOL_SHORTCUTS[low]);
      return;
    }
    if (low === "g") {
      evt.preventDefault?.();
      evt.stopPropagation?.();
      toggleSnapGrid();
    } else if (key === "+" || key === "=") {
      evt.preventDefault?.();
      evt.stopPropagation?.();
      zoomMap(1.25);
    } else if (key === "-") {
      evt.preventDefault?.();
      evt.stopPropagation?.();
      zoomMap(0.8);
    } else if (key === "0") {
      evt.preventDefault?.();
      evt.stopPropagation?.();
      fitMapToContent();
    }
  }

  function handleMapKeyUp(evt) {
    if (!evt) return;
    if (evt.key === " " || evt.code === "Space") spacePanHeld = false;
  }

  if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    document.addEventListener("keydown", handleMapKeyDown, true);
    document.addEventListener("keyup", handleMapKeyUp, true);
  }
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("blur", () => { spacePanHeld = false; });
    window.addEventListener("resize", () => { scheduleMapView(); });
  }
  function stampOverlayPreset(presetId) {
    const m = getActive();
    const preset = OVERLAY_PRESETS && OVERLAY_PRESETS[presetId];
    if (!m || !preset) return null;
    pushUndoSnapshot(m);
    m.drawShapes = m.drawShapes || [];
    const shape = JSON.parse(JSON.stringify(preset.shape));
    const offset = (m.drawShapes.length % 5) * 14;
    if (shape.t === "circle") {
      shape.x = Math.min(600, shape.x + offset);
      shape.y = Math.min(220, shape.y + (offset % 28));
    } else if (shape.t === "zone" || shape.t === "room") {
      shape.x1 = Math.min(540, shape.x1 + offset);
      shape.x2 = Math.min(650, shape.x2 + offset);
    }
    m.drawShapes.push(shape);
    visibleLayers[preset.layer] = true;
    activeLayer = preset.layer;
    drawTool = "pan";
    selectedObj = { kind: "shape", idx: m.drawShapes.length - 1 };
    rerender();
    return shape;
  }
  function toggleSnapGrid() { snapGrid = !snapGrid; rerender(); }
  function toggleDoorOrient() { doorVertical = !doorVertical; rerender(); }

  function setDraft(key, val) {
    if (key === "pinType") {
      draftPinType = String(val || "entry");
      const inferred = inferDefaultLayer("pin", draftPinType);
      if (inferred !== "physical") {
        activeLayer = inferred;
        visibleLayers[inferred] = true;
      }
      rerender();
    }
    else if (key === "shapeKind") {
      if (SHAPE_KINDS.some(s => s.id === val)) {
        draftShapeKind = String(val);
        if (POLY_PRESETS.some(p => p.id === val)) draftPolyPreset = String(val);
        rerender();
      }
    }
    else if (key === "polyPreset") {
      if (POLY_PRESETS.some(p => p.id === val)) {
        draftPolyPreset = String(val);
        draftShapeKind = String(val);
        rerender();
      }
    }
    else if (key === "wallThickness") {
      const w = Number(val);
      if (WALL_THICKNESSES.some(t => t.id === w)) {
        draftWallThickness = w;
        rerender();
      }
    }
    else if (key === "doorStyle") {
      if (DOOR_STYLES.some(d => d.id === val)) {
        draftDoorStyle = String(val);
        rerender();
      }
    }
    else if (key === "routeStyle") {
      if (ROUTE_STYLES.some(r => r.id === val)) {
        draftRouteStyle = String(val);
        rerender();
      }
    }
    else if (key === "pinLabel") draftPinLabel = String(val ?? "");
    else if (key === "textLabel") draftTextLabel = String(val ?? "");
    else if (key === "mapName") draftMapName = String(val ?? "");
    else if (key === "objText") draftObjText = String(val ?? "");
    else if (key === "objType") draftObjType = String(val || "Primary");
    else if (key === "clueText") draftClueText = String(val ?? "");
    else if (key === "clueRev") { draftClueRevealed = !draftClueRevealed; rerender(); }
    else if (key === "customTitle") draftCustomTitle = String(val ?? "");
    else if (key === "customBody") draftCustomBody = String(val ?? "");
    else if (key === "customGmOnly") { draftCustomGmOnly = !draftCustomGmOnly; rerender(); }
  }

  // --- OBJECTIVES, CLUES & CUSTOM ENTRIES ---
  function addObjective() {
    const m = getActive();
    if (!m || !draftObjText.trim()) return;
    m.objectives = m.objectives || [];
    m.objectives.push({ text: draftObjText.trim(), type: draftObjType || "Primary", status: "Pending" });
    draftObjText = "";
    rerender();
  }

  function cycleObjective(idx) {
    const m = getActive();
    const o = m?.objectives?.[idx];
    if (!o) return;
    const st = ["Pending", "Complete", "Failed"];
    o.status = st[(st.indexOf(o.status) + 1) % st.length];
    rerender();
  }

  function removeObjective(idx) {
    const m = getActive();
    if (m?.objectives) { m.objectives.splice(idx, 1); rerender(); }
  }

  function addClue() {
    const m = getActive();
    if (!m || !draftClueText.trim()) return;
    m.clues = m.clues || [];
    m.clues.push({ text: draftClueText.trim(), revealed: Boolean(draftClueRevealed) });
    draftClueText = "";
    rerender();
  }

  function toggleClueReveal(idx) {
    const m = getActive();
    if (m?.clues?.[idx]) {
      m.clues[idx].revealed = !m.clues[idx].revealed;
      if (window.SR5TableSync && window.SR5TableSync.getStatus?.().role === "gm") {
        if (m.clues[idx].revealed) {
          window.SR5TableSync.send("CLUE_REVEAL", { clue: { text: m.clues[idx].text, revealed: true } });
        }
        window.SR5TableSync.broadcastGmSnapshot();
      }
      rerender();
    }
  }

  function pushClueToEvidenceBoard(idx) {
    const m = getActive();
    const c = m?.clues?.[idx];
    if (!c) return;
    if (window.SR5EvidenceBoard && typeof window.SR5EvidenceBoard.addNode === "function") {
      const txt = String(c.text || "").trim();
      window.SR5EvidenceBoard.addNode({
        type: "clue",
        title: txt.length > 44 ? txt.slice(0, 41) + "..." : txt,
        notes: txt,
        revealed: Boolean(c.revealed)
      });
      if (window.SR5Toast) window.SR5Toast.success("Clue pinned to Evidence Board.");
    }
  }

  function removeClue(idx) {
    const m = getActive();
    if (m?.clues) { m.clues.splice(idx, 1); rerender(); }
  }

  function addCustomEntry() {
    const m = getActive();
    if (!m || (!draftCustomTitle.trim() && !draftCustomBody.trim())) return;
    m.customEntries = m.customEntries || [];
    m.customEntries.push({
      title: draftCustomTitle.trim() || "Custom Note",
      body: draftCustomBody.trim(),
      gmOnly: Boolean(draftCustomGmOnly)
    });
    draftCustomTitle = "";
    draftCustomBody = "";
    rerender();
  }

  function toggleCustomEntryScope(idx) {
    const m = getActive();
    if (m?.customEntries?.[idx]) {
      m.customEntries[idx].gmOnly = !m.customEntries[idx].gmOnly;
      rerender();
    }
  }

  function removeCustomEntry(idx) {
    const m = getActive();
    if (m?.customEntries) { m.customEntries.splice(idx, 1); rerender(); }
  }

  // --- SELECTED OBJECT MANIPULATION ACTIONS ---
  function getSelectedContainer(m) {
    if (!m || !selectedObj) return null;
    if (selectedObj.floorId && selectedObj.floorId !== m.activeFloorId) {
      const fl = (m.mapFloors || []).find(f => f.id === selectedObj.floorId);
      if (!fl) return null;
      return { shapes: fl.drawShapes || [], pins: fl.mapPins || [], floor: fl, isProjected: true };
    }
    return { shapes: m.drawShapes || [], pins: m.mapPins || [], floor: getActiveFloorObj(m), isProjected: false };
  }

  function getSelectedItem(m) {
    const c = getSelectedContainer(m);
    if (!c || !selectedObj) return null;
    if (selectedObj.kind === "shape") return c.shapes[selectedObj.idx] || null;
    if (selectedObj.kind === "pin") return c.pins[selectedObj.idx] || null;
    return null;
  }

  function clearSelection() {
    selectedObj = null;
    multiSelected = [];
    rerender();
  }

  function recolorSelected(col) {
    const m = getActive();
    if (!m) return;
    if (multiSelected.length) {
      pushUndoSnapshot(m);
      const nextCol = String(col || "#7AD4E6");
      multiSelected.forEach(sel => {
        if (sel.kind === "shape" && m.drawShapes?.[sel.idx] && !isItemLocked("shape", m.drawShapes[sel.idx])) {
          m.drawShapes[sel.idx].c = nextCol;
        }
      });
      rerender();
      return;
    }
    const item = getSelectedItem(m);
    if (!item || selectedObj?.kind !== "shape") return;
    pushUndoSnapshot(m);
    item.c = String(col || "#7AD4E6");
    rerender();
  }

  function rotateSelectedDoor() {
    const m = getActive();
    const item = getSelectedItem(m);
    if (!item || selectedObj?.kind !== "shape") return;
    if (item.t === "door") {
      pushUndoSnapshot(m);
      item.v = !item.v;
      rerender();
    } else if (item.t === "poly") {
      pushUndoSnapshot(m);
      const cur = Number(item.rot ?? 0);
      item.rot = (cur + 15) % 360;
      rerender();
    }
  }

  function duplicateSelected() {
    const m = getActive();
    if (!m) return;
    const off = 16;
    const cloneWithOffset = (kind, item) => {
      const copy = JSON.parse(JSON.stringify(item));
      if (kind === "pin") {
        copy.x = Math.min(CANVAS_MAX_X, copy.x + off);
        copy.y = Math.min(CANVAS_MAX_Y, copy.y + off);
      } else if (copy.t === "wall" || copy.t === "route" || copy.t === "duct" || copy.t === "room" || copy.t === "zone") {
        copy.x1 = Math.min(CANVAS_MAX_X, copy.x1 + off); copy.x2 = Math.min(CANVAS_MAX_X, copy.x2 + off);
        copy.y1 = Math.min(CANVAS_MAX_Y, copy.y1 + off); copy.y2 = Math.min(CANVAS_MAX_Y, copy.y2 + off);
      } else if (copy.t === "door" || copy.t === "text" || copy.t === "circle" || copy.t === "poly") {
        copy.x = Math.min(CANVAS_MAX_X, copy.x + off); copy.y = Math.min(CANVAS_MAX_Y, copy.y + off);
      } else if (copy.t === "freehand" && Array.isArray(copy.pts)) {
        copy.pts = copy.pts.map(p => [Math.min(CANVAS_MAX_X, p[0] + off), Math.min(CANVAS_MAX_Y, p[1] + off)]);
      }
      return copy;
    };
    if (multiSelected.length) {
      pushUndoSnapshot(m);
      const nextSel = [];
      multiSelected.forEach(sel => {
        if (sel.kind === "pin" && m.mapPins?.[sel.idx]) {
          m.mapPins.push(cloneWithOffset("pin", m.mapPins[sel.idx]));
          nextSel.push({ kind: "pin", idx: m.mapPins.length - 1 });
        } else if (sel.kind === "shape" && m.drawShapes?.[sel.idx]) {
          m.drawShapes.push(cloneWithOffset("shape", m.drawShapes[sel.idx]));
          nextSel.push({ kind: "shape", idx: m.drawShapes.length - 1 });
        }
      });
      multiSelected = nextSel;
      rerender();
      return;
    }
    const cont = getSelectedContainer(m);
    const item = getSelectedItem(m);
    if (!item || !cont) return;
    pushUndoSnapshot(m);
    const copy = cloneWithOffset(selectedObj.kind, item);
    const flId = cont.isProjected ? cont.floor.id : undefined;
    if (selectedObj.kind === "pin") {
      cont.pins.push(copy);
      selectedObj = flId ? { kind: "pin", idx: cont.pins.length - 1, floorId: flId } : { kind: "pin", idx: cont.pins.length - 1 };
    } else {
      cont.shapes.push(copy);
      selectedObj = flId ? { kind: "shape", idx: cont.shapes.length - 1, floorId: flId } : { kind: "shape", idx: cont.shapes.length - 1 };
    }
    rerender();
  }

  function deleteSelected() {
    const m = getActive();
    if (!m) return;
    if (multiSelected.length) {
      pushUndoSnapshot(m);
      const pinIdxs = multiSelected.filter(s => s.kind === "pin").map(s => s.idx).sort((a, b) => b - a);
      const shapeIdxs = multiSelected.filter(s => s.kind === "shape").map(s => s.idx).sort((a, b) => b - a);
      pinIdxs.forEach(idx => {
        if (m.mapPins?.[idx] && !isItemLocked("pin", m.mapPins[idx])) m.mapPins.splice(idx, 1);
      });
      shapeIdxs.forEach(idx => {
        if (m.drawShapes?.[idx] && !isItemLocked("shape", m.drawShapes[idx])) m.drawShapes.splice(idx, 1);
      });
      multiSelected = [];
      selectedObj = null;
      rerender();
      return;
    }
    if (!selectedObj) return;
    const cont = getSelectedContainer(m);
    const { kind, idx } = selectedObj;
    const targetItem = getSelectedItem(m);
    if (!cont || !targetItem) { selectedObj = null; rerender(); return; }
    if (isItemLocked(kind, targetItem)) {
      if (window.SR5Toast) window.SR5Toast.info("Object or layer is locked — unlock it before deleting.");
      return;
    }
    if (cont.isProjected) {
      pushUndoSnapshot(m);
      if (kind === "pin") cont.pins.splice(idx, 1);
      else cont.shapes.splice(idx, 1);
      selectedObj = null;
      rerender();
      return;
    }
    selectedObj = null;
    if (kind === "pin") removeMapPin(idx);
    else removeShape(idx);
  }

  function setMultiLayer(layer) {
    const m = getActive();
    if (!m || !multiSelected.length || !MAP_LAYERS?.[layer]) return;
    pushUndoSnapshot(m);
    multiSelected.forEach(sel => {
      const it = sel.kind === "pin" ? m.mapPins?.[sel.idx] : m.drawShapes?.[sel.idx];
      if (it && !isItemLocked(sel.kind, it)) it.layer = layer;
    });
    visibleLayers[layer] = true;
    rerender();
  }

  function toggleMultiGmOnly() {
    const m = getActive();
    if (!m || !multiSelected.length) return;
    pushUndoSnapshot(m);
    const items = multiSelected.map(sel => sel.kind === "pin" ? m.mapPins?.[sel.idx] : m.drawShapes?.[sel.idx]).filter(Boolean);
    const allGm = items.length > 0 && items.every(it => it.gmOnly);
    items.forEach(it => { it.gmOnly = !allGm; });
    rerender();
  }

  function getSavedHostsList() {
    try {
      const raw = localStorage.getItem("chummernext_gm_hosts_v1");
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(h => h && h.id && h.name) : [];
    } catch (_) {
      return [];
    }
  }

  function getSavedLocationsList() {
    if (window.SR5GMLocationBuilder && typeof window.SR5GMLocationBuilder.getLocations === "function") {
      return window.SR5GMLocationBuilder.getLocations().filter(l => l && l.id && l.name);
    }
    try {
      const raw = localStorage.getItem("chummernext_gm_locations_v1");
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(l => l && l.id && l.name) : [];
    } catch (_) {
      return [];
    }
  }

  function resolveLinkMeta(m, linkRef, forPlayerSafe = false) {
    if (!linkRef || typeof linkRef !== "string") return null;
    const parts = linkRef.split(":");
    const kind = parts[0];
    const refVal = parts.slice(1).join(":");
    if (kind === "obj") {
      const idx = parseInt(refVal, 10);
      const o = m?.objectives?.[idx];
      if (!o) return null;
      return { kind: "obj", badge: `OBJ (${o.type})`, label: o.text, status: o.status };
    }
    if (kind === "clue") {
      const idx = parseInt(refVal, 10);
      const c = m?.clues?.[idx];
      if (!c || (forPlayerSafe && !c.revealed)) return null;
      return { kind: "clue", badge: c.revealed ? "CLUE" : "CLUE (HIDDEN)", label: c.text };
    }
    if (kind === "custom") {
      const idx = parseInt(refVal, 10);
      const ce = m?.customEntries?.[idx];
      if (!ce || (forPlayerSafe && ce.gmOnly)) return null;
      return { kind: "custom", badge: ce.gmOnly ? "ENTRY (GM)" : "ENTRY", label: ce.title };
    }
    if (kind === "host") {
      const h = getSavedHostsList().find(x => x.id === refVal);
      if (!h) return null;
      return { kind: "host", badge: `HOST R${h.rating || "?"}`, label: h.name, hostId: h.id };
    }
    if (kind === "loc") {
      const loc = getSavedLocationsList().find(x => x.id === refVal);
      if (!loc) return null;
      return { kind: "loc", badge: `LOC (${loc.zone || "C"})`, label: loc.name, locId: loc.id };
    }
    if (kind === "locroom") {
      const locId = parts[1];
      const roomId = parts.slice(2).join(":");
      const loc = getSavedLocationsList().find(x => x.id === locId);
      if (!loc) return null;
      const rm = (loc.rooms || []).find(r => r.id === roomId);
      return {
        kind: "locroom",
        badge: "LOC ROOM",
        label: rm ? `${loc.name} / ${rm.name}` : loc.name,
        locId: loc.id,
        roomId: rm?.id || roomId
      };
    }
    return null;
  }

  function setSelectedField(field, val) {
    const m = getActive();
    const item = getSelectedItem(m);
    if (!item) return;
    pushUndoSnapshot(m);
    const v = String(val ?? "");
    if (field === "details") item.details = v.trim();
    else if (field === "linkRef") item.linkRef = v;
    else if (field === "layer") {
      if (MAP_LAYERS && MAP_LAYERS[v]) item.layer = v;
    }
    else if (field === "wallThickness") {
      const w = Number(val);
      if (WALL_THICKNESSES.some(t => t.id === w)) item.w = w;
    }
    else if (field === "doorStyle") {
      if (DOOR_STYLES.some(d => d.id === v)) item.doorStyle = v;
    }
    else if (field === "name") {
      if (selectedObj.kind === "pin") item.label = v.trim() || "PIN";
      else if (item.t === "text" || item.t === "circle" || item.t === "poly") item.txt = v.trim();
      else item.name = v.trim();
    }
    rerender();
  }

  function toggleSelectedGmOnly() {
    const m = getActive();
    const item = getSelectedItem(m);
    if (!item) return;
    pushUndoSnapshot(m);
    item.gmOnly = !item.gmOnly;
    rerender();
  }

  function selectMapItem(kind, idx, floorId) {
    const m = getActive();
    drawTool = "pan";
    multiSelected = [];
    sidePanelTab = "properties";
    if (floorId && m && m.activeFloorId !== floorId) {
      selectedObj = { kind, idx: Number(idx), floorId };
    } else {
      selectedObj = { kind, idx: Number(idx) };
    }
    rerender();
  }

  function openLinkedHost(hostId) {
    if (!hostId) return;
    if (window.SR5GMOverwatch && typeof window.SR5GMOverwatch.setViewTab === "function") {
      window.SR5GMOverwatch.setViewTab("run_planner", "hosts");
    }
    if (window.SR5GMHostBuilder && typeof window.SR5GMHostBuilder.jumpToLinkedHost === "function") {
      window.SR5GMHostBuilder.jumpToLinkedHost(hostId);
    }
  }

  function openLinkedLocation(locId) {
    if (!locId) return;
    if (window.SR5GMOverwatch && typeof window.SR5GMOverwatch.setViewTab === "function") {
      window.SR5GMOverwatch.setViewTab("run_planner", "locations");
    }
    if (window.SR5GMLocationBuilder && typeof window.SR5GMLocationBuilder.editLocation === "function") {
      window.SR5GMLocationBuilder.editLocation(locId);
    }
  }

  function buildLinkOptionsHtml(m, curRef) {
    const hosts = getSavedHostsList();
    const locs = getSavedLocationsList();
    let html = `<option value="">-- No Link --</option>`;
    if ((m.objectives || []).length) {
      html += `<optgroup label="Objectives">`;
      m.objectives.forEach((o, i) => {
        const val = `obj:${i}`;
        html += `<option value="${val}" ${curRef === val ? 'selected' : ''}>[${esc(o.type)}] ${esc(String(o.text || "").slice(0, 46))}</option>`;
      });
      html += `</optgroup>`;
    }
    if ((m.clues || []).length) {
      html += `<optgroup label="Clues / Intel">`;
      m.clues.forEach((c, i) => {
        const val = `clue:${i}`;
        html += `<option value="${val}" ${curRef === val ? 'selected' : ''}>${c.revealed ? '' : '[HIDDEN] '}${esc(String(c.text || "").slice(0, 46))}</option>`;
      });
      html += `</optgroup>`;
    }
    if ((m.customEntries || []).length) {
      html += `<optgroup label="Custom Entries">`;
      m.customEntries.forEach((ce, i) => {
        const val = `custom:${i}`;
        html += `<option value="${val}" ${curRef === val ? 'selected' : ''}>${ce.gmOnly ? '[GM] ' : ''}${esc(String(ce.title || "").slice(0, 46))}</option>`;
      });
      html += `</optgroup>`;
    }
    if (hosts.length) {
      html += `<optgroup label="Matrix Hosts">`;
      hosts.forEach(h => {
        const val = `host:${h.id}`;
        html += `<option value="${val}" ${curRef === val ? 'selected' : ''}>${esc(h.name)} (R${h.rating || "?"})</option>`;
      });
      html += `</optgroup>`;
    }
    if (locs.length) {
      html += `<optgroup label="Locations &amp; Rooms">`;
      locs.forEach(loc => {
        const lVal = `loc:${loc.id}`;
        html += `<option value="${lVal}" ${curRef === lVal ? 'selected' : ''}>[LOC] ${esc(String(loc.name || "").slice(0, 40))} (${esc(loc.zone || "C")})</option>`;
        (loc.rooms || []).forEach(rm => {
          const rVal = `locroom:${loc.id}:${rm.id}`;
          html += `<option value="${rVal}" ${curRef === rVal ? 'selected' : ''}>&nbsp;&nbsp;&bull; ${esc(String(loc.name || "").slice(0, 20))} / ${esc(String(rm.name || "").slice(0, 26))}</option>`;
        });
      });
      html += `</optgroup>`;
    }
    return html;
  }

  const MAP_KEY_GROUPS = [
    { id: "security",     label: "Security & Access", color: "#FFB4AB" },
    { id: "matrix",       label: "Matrix",            color: "#7AD4E6" },
    { id: "astral",       label: "Astral",            color: "#C5B3FF" },
    { id: "architecture", label: "Architecture",      color: "#C4C7D0" },
    { id: "nav",          label: "Nav & Intel",       color: "#F0C06E" }
  ];

  function classifyMapKeyEntry(e) {
    if (e.layer === "matrix") return "matrix";
    if (e.layer === "astral") return "astral";
    if (e.kind === "pin") {
      if (["secdoor", "sensor", "camera", "guard", "chk"].includes(e.subType)) return "security";
      return "nav";
    }
    if (e.subType === "door") {
      if (e.doorStyle === "window" || e.doorStyle === "window_armored") return "architecture";
      return "security";
    }
    if (e.subType === "route" || e.subType === "text") return "nav";
    return "architecture";
  }

  function setMapKeyFilter(cat) {
    mapKeyFilter = String(cat || "all");
    rerender();
  }

  function setMapKeyQuery(val) {
    mapKeyQuery = String(val ?? "");
    rerender();
  }

  function toggleMapKeyGroup(cat) {
    mapKeyCollapsed[cat] = !mapKeyCollapsed[cat];
    rerender();
  }

  function collectMapKeyEntries(m, forPlayerSafe = false, filterByVisible = false) {
    const rows = [];
    const activeFl = getActiveFloorObj(m);
    const isElevation = Boolean(activeFl && activeFl.viewType === "elevation");

    const pushPinEntry = (p, idx, sourceFloor) => {
      if (forPlayerSafe && p.gmOnly) return;
      if (filterByVisible && p.hidden) return;
      const layer = resolveItemLayer("pin", p);
      if (filterByVisible && visibleLayers[layer] === false) return;
      const layerMeta = MAP_LAYERS[layer] || MAP_LAYERS.physical;
      const info = PIN_TYPES[p.type] || PIN_TYPES.entry;
      const link = resolveLinkMeta(m, p.linkRef, forPlayerSafe);
      const specSum = formatItemSpecSummary("pin", p, m.mapFloors);
      const fullDetails = [specSum, p.details || ""].filter(Boolean).join(" — ");
      const row = {
        kind: "pin",
        subType: p.type || "entry",
        idx,
        sourceFloorId: sourceFloor ? sourceFloor.id : null,
        sourceFloorName: sourceFloor ? sourceFloor.name : null,
        layer,
        layerShort: layerMeta.short,
        layerColor: layerMeta.color,
        badge: info.short,
        color: info.color,
        title: p.label || info.label,
        details: fullDetails,
        gmOnly: Boolean(p.gmOnly),
        link
      };
      row.group = classifyMapKeyEntry(row);
      rows.push(row);
    };

    const pushShapeEntry = (sh, idx, sourceFloor, requireMeta) => {
      if (forPlayerSafe && sh.gmOnly) return;
      if (filterByVisible && sh.hidden) return;
      const layer = resolveItemLayer("shape", sh);
      if (filterByVisible && visibleLayers[layer] === false) return;
      const specSum = formatItemSpecSummary("shape", sh, m.mapFloors);
      const hasMeta = Boolean((sh.details && sh.details.trim()) || specSum || sh.linkRef || (sh.name && sh.name.trim()) || sh.gmOnly);
      if (requireMeta && !hasMeta) return;
      const layerMeta = MAP_LAYERS[layer] || MAP_LAYERS.physical;
      const link = resolveLinkMeta(m, sh.linkRef, forPlayerSafe);
      const fullDetails = [specSum, sh.details || ""].filter(Boolean).join(" — ");
      let badge = String(sh.t || "OBJ").toUpperCase().slice(0, 4);
      let defaultTitle = `${String(sh.t || "Shape").toUpperCase()} #${idx + 1}`;
      if (sh.t === "door" && sh.doorStyle === "window") {
        badge = "WIN";
        defaultTitle = `Window #${idx + 1}`;
      } else if (sh.t === "door" && sh.doorStyle === "window_armored") {
        badge = "AWIN";
        defaultTitle = `Armored Window #${idx + 1}`;
      } else if (sh.t === "duct") {
        badge = "HVAC";
        defaultTitle = `HVAC Duct #${idx + 1}`;
      }
      const row = {
        kind: "shape",
        subType: sh.t || "shape",
        doorStyle: sh.doorStyle || null,
        idx,
        sourceFloorId: sourceFloor ? sourceFloor.id : null,
        sourceFloorName: sourceFloor ? sourceFloor.name : null,
        layer,
        layerShort: layerMeta.short,
        layerColor: layerMeta.color,
        badge,
        color: sh.c || "#7AD4E6",
        title: sh.name || sh.txt || defaultTitle,
        details: fullDetails,
        gmOnly: Boolean(sh.gmOnly),
        link
      };
      row.group = classifyMapKeyEntry(row);
      rows.push(row);
    };

    // Aktiv vånings egna objekt
    (m.mapPins || []).forEach((p, idx) => pushPinEntry(p, idx, null));
    (m.drawShapes || []).forEach((sh, idx) => pushShapeEntry(sh, idx, null, true));

    // På fasadvyer (N/E/W/S): inkludera alla synliga projicerade objekt från planvåningarna
    if (isElevation) {
      const projectedTypes = new Set(["wall", "room", "zone", "circle", "poly", "door", "duct"]);
      const planFloors = (m.mapFloors || []).filter(f => f.viewType !== "elevation");
      planFloors.forEach(fl => {
        (fl.drawShapes || []).forEach((sh, idx) => {
          if (!projectedTypes.has(sh.t)) return;
          pushShapeEntry(sh, idx, fl, false);
        });
        (fl.mapPins || []).forEach((p, idx) => {
          const layer = resolveItemLayer("pin", p);
          if (layer === "physical") return; // Matchar renderElevationDatums: projicerar Matrix/Astral-noder
          pushPinEntry(p, idx, fl);
        });
      });
    }
    return rows;
  }

  function renderMapKeyPanel(m) {
    const allEntries = collectMapKeyEntries(m, playerSafeMode, true);
    if (!allEntries.length) return "";
    const q = mapKeyQuery.trim().toLowerCase();
    const filtered = allEntries.filter(e => {
      if (mapKeyFilter !== "all" && e.group !== mapKeyFilter) return false;
      if (q) {
        const hay = `${e.title} ${e.details} ${e.badge} ${e.layerShort} ${e.sourceFloorName || ""} ${e.link?.label || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const groupCounts = {};
    allEntries.forEach(e => { groupCounts[e.group] = (groupCounts[e.group] || 0) + 1; });

    const groupsHtml = MAP_KEY_GROUPS.map(g => {
      const items = filtered.filter(e => e.group === g.id);
      if (!items.length) return "";
      const isCol = Boolean(mapKeyCollapsed[g.id]);
      return `
        <div class="space-y-1.5" data-swn-mapkey-group="${g.id}">
          <button type="button" onclick="SR5GMMissionBriefing.toggleMapKeyGroup('${g.id}')" class="w-full flex items-center justify-between gap-2 px-2 py-1 rounded text-left border-0 cursor-pointer text-inherit" style="background:var(--md-surface-container-low);">
            <span class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider">
              <span class="mono text-[10px] opacity-70">${isCol ? '&#9656;' : '&#9662;'}</span>
              <span class="inline-block w-2 h-2 rounded-full" style="background:${g.color};"></span>
              <span>${esc(g.label)}</span>
              <span class="mono text-[10px] opacity-65">(${items.length})</span>
            </span>
          </button>
          ${!isCol ? `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
              ${items.map(e => {
                const isSel = selectedObj && selectedObj.kind === e.kind && selectedObj.idx === e.idx && (e.sourceFloorId ? selectedObj.floorId === e.sourceFloorId : !selectedObj.floorId);
                const floorArg = e.sourceFloorId ? `, '${esc(e.sourceFloorId)}'` : "";
                return `
                  <div onclick="SR5GMMissionBriefing.selectMapItem('${e.kind}', ${e.idx}${floorArg})"
                    class="${isSel ? 'md-card-high' : 'md-card'} p-2.5 rounded-lg cursor-pointer space-y-1"
                    style="border-left: 3px solid ${e.gmOnly ? 'var(--md-error)' : e.color}; ${isSel ? 'outline: 1px solid var(--md-primary);' : ''}">
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center gap-1.5 min-w-0">
                        <span class="md-badge-secondary px-1.5 py-0.5 mono text-[10px] font-bold shrink-0" style="color:${e.layerColor};">${esc(e.layerShort)}</span>
                        <span class="md-badge-secondary px-1.5 py-0.5 mono text-[10px] font-bold shrink-0" style="color:${e.color};">${esc(e.badge)}</span>
                        <b class="truncate">${esc(e.title)}</b>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        ${e.sourceFloorName ? `<span class="md-badge-secondary px-1.5 py-0.5 mono text-[10px] opacity-80" title="Click to jump to this floor &amp; select">${esc(e.sourceFloorName)}</span>` : ''}
                        ${e.gmOnly ? '<span class="md-badge-error px-1.5 py-0.5 mono text-[10px] font-bold">GM ONLY</span>' : ''}
                      </div>
                    </div>
                    ${e.details ? `<div class="md-body-sm leading-snug">${esc(e.details)}</div>` : ''}
                    ${e.link ? `
                      <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t md-divider mono text-[11px]">
                        <span class="truncate"><span class="md-badge-primary px-1.5 py-0.5 text-[10px] font-bold mr-1">${esc(e.link.badge)}</span>${esc(e.link.label)}</span>
                        ${e.link.hostId ? `<button type="button" onclick="event.stopPropagation(); SR5GMMissionBriefing.openLinkedHost('${esc(e.link.hostId)}')" class="md-btn-tonal py-0 px-2 text-[10px] shrink-0">Open Host</button>` : ''}
                        ${e.link.locId ? `<button type="button" onclick="event.stopPropagation(); SR5GMMissionBriefing.openLinkedLocation('${esc(e.link.locId)}')" class="md-btn-tonal py-0 px-2 text-[10px] shrink-0">Open Location</button>` : ''}
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join("")}
            </div>
          ` : ''}
        </div>
      `;
    }).join("");

    return `
      <div data-swn-mapkey="true" class="md-card-inner p-3 space-y-2.5 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="md-overline">Map Key &amp; Linked Details (${filtered.length} / ${allEntries.length})</span>
          <input type="text" value="${esc(mapKeyQuery)}" oninput="SR5GMMissionBriefing.setMapKeyQuery(this.value)" placeholder="Filter objects, specs, links..." class="md-input py-0.5 px-2 text-xs w-full sm:w-48" />
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" onclick="SR5GMMissionBriefing.setMapKeyFilter('all')" class="md-chip py-0 px-2 text-[10px] max-w-full ${mapKeyFilter === 'all' ? 'selected' : ''}" style="height:28px; min-height:28px; font-size:10px; padding:0 6px; letter-spacing:0.02em; overflow:hidden; text-overflow:ellipsis;">All (${allEntries.length})</button>
          ${MAP_KEY_GROUPS.filter(g => groupCounts[g.id] > 0).map(g => `
            <button type="button" onclick="SR5GMMissionBriefing.setMapKeyFilter('${g.id}')" class="md-chip py-0 px-2 text-[10px] max-w-full ${mapKeyFilter === g.id ? 'selected' : ''}" style="height:28px; min-height:28px; font-size:10px; padding:0 6px; letter-spacing:0.02em; overflow:hidden; text-overflow:ellipsis;">
              <span class="inline-block w-1.5 h-1.5 rounded-full mr-1 shrink-0" style="background:${g.color};"></span><span class="truncate">${esc(g.label)} (${groupCounts[g.id]})</span>
            </button>
          `).join("")}
        </div>
        <div class="space-y-2.5">
          ${groupsHtml || '<div class="md-body-sm py-2">No map features match the current filter.</div>'}
        </div>
      </div>
    `;
  }

  function renderSelectionHandles(m) {
    return window.SR5MissionVectorStudio.renderSelectionHandles(m, { drawTool, selectedObj, scale: mapView.scale });
  }

  // --- VECTOR DRAWING & SMOOTH rAF MOVE/RESIZE ENGINE ---
  function getSvgPointRaw(evt, svgEl) {
    const rect = svgEl.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return { x: 0, y: 0 };
    const vw = BASE_W / mapView.scale;
    const vh = BASE_H / mapView.scale;
    const scale = Math.max(vw / rect.width, vh / rect.height);
    const offX = (rect.width - vw / scale) / 2;
    const offY = (rect.height - vh / scale) / 2;
    return {
      x: mapView.vx + (evt.clientX - rect.left - offX) * scale,
      y: mapView.vy + (evt.clientY - rect.top - offY) * scale
    };
  }

  function getSvgPoint(evt, svgEl) {
    const raw = getSvgPointRaw(evt, svgEl);
    let x = raw.x, y = raw.y;
    if (snapGrid && drawTool !== "freehand") {
      x = Math.round(x / 10) * 10;
      y = Math.round(y / 10) * 10;
    } else {
      x = Math.round(x);
      y = Math.round(y);
    }
    return {
      x: Math.max(CANVAS_MIN_X, Math.min(CANVAS_MAX_X, x)),
      y: Math.max(CANVAS_MIN_Y, Math.min(CANVAS_MAX_Y, y))
    };
  }

  function clampDelta(minVal, maxVal, delta, lo, hi) {
    let d = delta;
    if (minVal + d < lo) d = lo - minVal;
    if (maxVal + d > hi) d = hi - maxVal;
    return d;
  }

  function renderShapeElement(sh, idx, interactive) {
    return window.SR5MissionVectorStudio.renderShapeElement(sh, idx, interactive, { drawTool, selectedObj });
  }

  function getItemBounds(kind, item) {
    if (!item) return null;
    if (kind === "pin" || item.t === "door" || item.t === "text") {
      const x = Number(item.x ?? 0), y = Number(item.y ?? 0);
      return { x1: x - 12, y1: y - 12, x2: x + 12, y2: y + 12 };
    }
    if (item.t === "circle" || item.t === "poly") {
      const r = Number(item.r || 42), x = Number(item.x ?? 0), y = Number(item.y ?? 0);
      return { x1: x - r, y1: y - r, x2: x + r, y2: y + r };
    }
    if (item.t === "freehand" && Array.isArray(item.pts) && item.pts.length) {
      let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
      for (const p of item.pts) {
        if (p[0] < x1) x1 = p[0]; if (p[0] > x2) x2 = p[0];
        if (p[1] < y1) y1 = p[1]; if (p[1] > y2) y2 = p[1];
      }
      return { x1, y1, x2, y2 };
    }
    if (item.x1 !== undefined && item.x2 !== undefined) {
      return {
        x1: Math.min(item.x1, item.x2), y1: Math.min(item.y1, item.y2),
        x2: Math.max(item.x1, item.x2), y2: Math.max(item.y1, item.y2)
      };
    }
    return null;
  }

  function translateMapItem(m, kind, idx, rDx, rDy) {
    if (kind === "token" && m.mapTokens?.[idx]) {
      const tk = m.mapTokens[idx];
      tk.x = Math.max(CANVAS_MIN_X, Math.min(CANVAS_MAX_X, Math.round(tk.x + rDx)));
      tk.y = Math.max(CANVAS_MIN_Y, Math.min(CANVAS_MAX_Y, Math.round(tk.y + rDy)));
    } else if (kind === "pin" && m.mapPins?.[idx]) {
      const p = m.mapPins[idx];
      p.x = Math.max(CANVAS_MIN_X, Math.min(CANVAS_MAX_X, Math.round(p.x + rDx)));
      p.y = Math.max(CANVAS_MIN_Y, Math.min(CANVAS_MAX_Y, Math.round(p.y + rDy)));
    } else if (kind === "shape" && m.drawShapes?.[idx]) {
      const sh = m.drawShapes[idx];
      if (sh.t === "wall" || sh.t === "route" || sh.t === "duct" || sh.t === "room" || sh.t === "zone") {
        const dX = Math.round(clampDelta(Math.min(sh.x1, sh.x2), Math.max(sh.x1, sh.x2), rDx, CANVAS_MIN_X, CANVAS_MAX_X));
        const dY = Math.round(clampDelta(Math.min(sh.y1, sh.y2), Math.max(sh.y1, sh.y2), rDy, CANVAS_MIN_Y, CANVAS_MAX_Y));
        sh.x1 += dX; sh.x2 += dX;
        sh.y1 += dY; sh.y2 += dY;
      } else if (sh.t === "door" || sh.t === "text" || sh.t === "circle" || sh.t === "poly") {
        sh.x = Math.max(CANVAS_MIN_X, Math.min(CANVAS_MAX_X, Math.round(sh.x + rDx)));
        sh.y = Math.max(CANVAS_MIN_Y, Math.min(CANVAS_MAX_Y, Math.round(sh.y + rDy)));
      } else if (sh.t === "freehand" && Array.isArray(sh.pts) && sh.pts.length) {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const pt of sh.pts) {
          if (pt[0] < minX) minX = pt[0]; if (pt[0] > maxX) maxX = pt[0];
          if (pt[1] < minY) minY = pt[1]; if (pt[1] > maxY) maxY = pt[1];
        }
        const dX = Math.round(clampDelta(minX, maxX, rDx, CANVAS_MIN_X, CANVAS_MAX_X));
        const dY = Math.round(clampDelta(minY, maxY, rDy, CANVAS_MIN_Y, CANVAS_MAX_Y));
        sh.pts = sh.pts.map(pt => [pt[0] + dX, pt[1] + dY]);
      }
    }
  }

  function updateStatusBar(pt, extra) {
    if (typeof document === "undefined") return;
    const el = document.getElementById("swn-mb-status");
    if (!el) return;
    const m = getActive();
    const sqM = Math.max(0.5, Number(m?.gridScaleMeters || 1));
    const xm = ((pt.x / 20) * sqM).toFixed(1);
    const ym = ((pt.y / 20) * sqM).toFixed(1);
    el.textContent = extra ? `X: ${xm}m · Y: ${ym}m · ${extra}` : `X: ${xm}m · Y: ${ym}m`;
  }

  function applyActiveDragFrame() {
    dragRaf = 0;
    const drag = activeDrag;
    if (!drag) return;

    if (drag.tool === "move") {
      const tStr = `translate(${drag.dx.toFixed(2)}, ${drag.dy.toFixed(2)})`;
      if (Array.isArray(drag.groupEls) && drag.groupEls.length) {
        drag.groupEls.forEach(el => el.setAttribute("transform", tStr));
      } else {
        if (drag.el) drag.el.setAttribute("transform", tStr);
        if (drag.handlesEl) drag.handlesEl.setAttribute("transform", tStr);
      }
      return;
    }

    if (drag.tool === "resize") {
      const sh = drag.live;
      const el = drag.el;
      if (!sh || !el) return;
      if (sh.t === "wall" || sh.t === "route" || sh.t === "duct") {
        el.querySelectorAll("line").forEach(ln => {
          ln.setAttribute("x1", sh.x1.toFixed(1));
          ln.setAttribute("y1", sh.y1.toFixed(1));
          ln.setAttribute("x2", sh.x2.toFixed(1));
          ln.setAttribute("y2", sh.y2.toFixed(1));
        });
        if (drag.handleEl) {
          const hx = drag.handle === "p1" ? sh.x1 : sh.x2;
          const hy = drag.handle === "p1" ? sh.y1 : sh.y2;
          drag.handleEl.setAttribute("cx", hx.toFixed(1));
          drag.handleEl.setAttribute("cy", hy.toFixed(1));
        }
      } else if (sh.t === "room" || sh.t === "zone") {
        const x1 = Math.min(sh.x1, sh.x2), x2 = Math.max(sh.x1, sh.x2);
        const y1 = Math.min(sh.y1, sh.y2), y2 = Math.max(sh.y1, sh.y2);
        const w = Math.max(8, x2 - x1), h = Math.max(8, y2 - y1);
        const rect = el.querySelector("rect");
        if (rect) {
          rect.setAttribute("x", x1.toFixed(1));
          rect.setAttribute("y", y1.toFixed(1));
          rect.setAttribute("width", w.toFixed(1));
          rect.setAttribute("height", h.toFixed(1));
        }
        const sb = document.getElementById("swn-mb-selbox");
        if (sb) {
          sb.setAttribute("x", x1.toFixed(1)); sb.setAttribute("y", y1.toFixed(1));
          sb.setAttribute("width", w.toFixed(1)); sb.setAttribute("height", h.toFixed(1));
        }
        const hWrap = document.getElementById("swn-mb-handles");
        if (hWrap) {
          const pos = { nw: [x1, y1], ne: [x2, y1], sw: [x1, y2], se: [x2, y2] };
          Object.entries(pos).forEach(([k, [hx, hy]]) => {
            const c = hWrap.querySelector(`[data-swn-handle="${k}"]`);
            if (c) { c.setAttribute("cx", hx.toFixed(1)); c.setAttribute("cy", hy.toFixed(1)); }
          });
        }
      } else if (sh.t === "circle") {
        const c = el.querySelector("circle");
        if (c) c.setAttribute("r", sh.r.toFixed(1));
        if (drag.handleEl) drag.handleEl.setAttribute("cx", (sh.x + sh.r).toFixed(1));
      } else if (sh.t === "poly") {
        const pg = el.querySelector("polygon");
        if (pg) pg.setAttribute("points", buildPolygonPoints(sh.x, sh.y, sh.r, sh.sides, sh.rot));
        if (drag.handleEl) drag.handleEl.setAttribute("cx", (sh.x + sh.r).toFixed(1));
      }
      return;
    }

    const preview = document.getElementById("swn-mb-preview");
    if (!preview) return;
    if (drag.tool === "marquee") {
      const rx = Math.min(drag.x1, drag.x2), ry = Math.min(drag.y1, drag.y2);
      const rw = Math.abs(drag.x2 - drag.x1), rh = Math.abs(drag.y2 - drag.y1);
      preview.innerHTML = `<rect class="swn-mb-marquee" x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" fill="rgba(122,212,230,0.14)" stroke="#7AD4E6" stroke-width="1.3" stroke-dasharray="5 3" />`;
    } else if (drag.tool === "measure") {
      const m = getActive();
      const distM = computeDistanceMeters(drag.x1, drag.y1, drag.x2, drag.y2, m?.gridScaleMeters || 1);
      const midX = ((drag.x1 + drag.x2) / 2).toFixed(1);
      const midY = (((drag.y1 + drag.y2) / 2) - 8).toFixed(1);
      preview.innerHTML = `<line x1="${drag.x1}" y1="${drag.y1}" x2="${drag.x2}" y2="${drag.y2}" stroke="#7AD4E6" stroke-width="2" stroke-dasharray="4 3" /><circle cx="${drag.x1}" cy="${drag.y1}" r="3" fill="#7AD4E6" /><circle cx="${drag.x2}" cy="${drag.y2}" r="3" fill="#7AD4E6" /><rect x="${Number(midX) - 24}" y="${Number(midY) - 10}" width="48" height="14" rx="3" fill="#0C0E13" stroke="#7AD4E6" stroke-width="0.9" /><text x="${midX}" y="${Number(midY)}" text-anchor="middle" fill="#7AD4E6" font-size="9" font-family="monospace" font-weight="bold">${distM.toFixed(1)}m</text>`;
      const readEl = document.getElementById("swn-mb-measure-lbl");
      if (readEl) readEl.textContent = formatMeasureReadout(distM, m?.gridScaleMeters || 1);
    } else if (drag.tool === "freehand") {
      preview.innerHTML = renderShapeElement({ t: "freehand", pts: drag.pts, c: drag.color }, -1, false);
    } else if (drag.tool === "circle") {
      const r = Math.max(10, Math.round(Math.hypot(drag.x2 - drag.x1, drag.y2 - drag.y1)));
      preview.innerHTML = renderShapeElement({ t: "circle", role: drag.role || "room", x: drag.x1, y: drag.y1, r, c: drag.color }, -1, false);
    } else if (drag.tool === "poly") {
      const pr = POLY_PRESETS.find(p => p.id === (drag.polyId || draftShapeKind)) || POLY_PRESETS[3];
      const r = Math.max(10, Math.round(Math.hypot(drag.x2 - drag.x1, drag.y2 - drag.y1)));
      preview.innerHTML = renderShapeElement({ t: "poly", role: drag.role || "room", sides: pr.sides, rot: pr.rot, x: drag.x1, y: drag.y1, r, c: drag.color }, -1, false);
    } else {
      preview.innerHTML = renderShapeElement({
        t: drag.tool,
        w: drag.tool === "wall" ? draftWallThickness : undefined,
        x1: drag.x1, y1: drag.y1, x2: drag.x2, y2: drag.y2, c: drag.color
      }, -1, false);
    }
  }

  function scheduleDragFrame() {
    if (dragRaf) return;
    dragRaf = requestAnimationFrame(applyActiveDragFrame);
  }

  function onMapPointerDown(evt) {
    const svg = evt.currentTarget;
    const m = getActive();
    if (!m || !svg) return;
    // Släpp fokus från eventuella input/select-fält i inspektorn så Delete/Ctrl+Z/Esc fungerar direkt
    if (typeof document !== "undefined" && document.activeElement && document.activeElement !== document.body) {
      try { document.activeElement.blur?.(); } catch (_) {}
    }

    const forcePan = evt.button === 1 || (evt.button === 0 && (evt.altKey || spacePanHeld));
    const startPanDrag = () => {
      evt.preventDefault();
      const rect = svg.getBoundingClientRect();
      const vw = BASE_W / mapView.scale, vh = BASE_H / mapView.scale;
      const unitsPerPx = (rect.width && rect.height) ? Math.max(vw / rect.width, vh / rect.height) : 1;
      activeDrag = {
        tool: "pan",
        startClientX: evt.clientX,
        startClientY: evt.clientY,
        startVx: mapView.vx,
        startVy: mapView.vy,
        unitsPerPx,
        moved: false,
        pointerId: evt.pointerId
      };
      svg.classList.add("is-dragging");
      try { svg.setPointerCapture(evt.pointerId); } catch (_) {}
    };

    if (forcePan) {
      startPanDrag();
      return;
    }

    if (evt.button !== 0 && evt.pointerType === "mouse") return;
    if (drawTool === "erase") return;

    if (drawTool === "pan") {
      const rect = svg.getBoundingClientRect();
      const vw = BASE_W / mapView.scale, vh = BASE_H / mapView.scale;
      const unitsPerPx = (rect.width && rect.height) ? Math.max(vw / rect.width, vh / rect.height) : 1;

      // 1. Check if user grabbed a Resize / Endpoint Handle
      const handleEl = evt.target && evt.target.closest ? evt.target.closest("[data-swn-handle]") : null;
      if (handleEl && selectedObj?.kind === "shape") {
        const sh = m.drawShapes?.[selectedObj.idx];
        const shapeEl = svg.querySelector(`[data-swn-kind="shape"][data-swn-idx="${selectedObj.idx}"]`);
        if (sh && shapeEl && !isItemLocked("shape", sh)) {
          evt.preventDefault?.();
          const hId = handleEl.getAttribute("data-swn-handle");
          const orig = JSON.parse(JSON.stringify(sh));
          if (orig.t === "room" || orig.t === "zone") {
            const x1 = Math.min(orig.x1, orig.x2), x2 = Math.max(orig.x1, orig.x2);
            const y1 = Math.min(orig.y1, orig.y2), y2 = Math.max(orig.y1, orig.y2);
            orig.x1 = x1; orig.x2 = x2; orig.y1 = y1; orig.y2 = y2;
          }
          activeDrag = {
            tool: "resize",
            idx: selectedObj.idx,
            handle: hId,
            el: shapeEl,
            handleEl,
            orig,
            live: JSON.parse(JSON.stringify(orig)),
            startClientX: evt.clientX,
            startClientY: evt.clientY,
            unitsPerPx,
            moved: false,
            pointerId: evt.pointerId
          };
          svg.classList.add("is-dragging");
          try { svg.setPointerCapture(evt.pointerId); } catch (_) {}
          return;
        }
      }

      // 2. Check if user clicked/dragged a Shape or Pin
      const hitEl = evt.target && evt.target.closest ? evt.target.closest("[data-swn-kind]") : null;
      if (!hitEl) {
        // 3. Tom yta: Touch panorerar; mus/penna drar marquee-box för multival (enkelt klick avmarkerar)
        if (evt.pointerType === "touch") {
          startPanDrag();
          return;
        }
        evt.preventDefault?.();
        const ptM = getSvgPointRaw(evt, svg);
        activeDrag = {
          tool: "marquee",
          x1: ptM.x,
          y1: ptM.y,
          x2: ptM.x,
          y2: ptM.y,
          pointerId: evt.pointerId
        };
        svg.classList.add("is-dragging");
        try { svg.setPointerCapture(evt.pointerId); } catch (_) {}
        return;
      }
      const kind = hitEl.getAttribute("data-swn-kind");
      const idx = parseInt(hitEl.getAttribute("data-swn-idx"), 10);
      if (isNaN(idx) || idx < 0) return;
      const hitFloorId = hitEl.getAttribute("data-swn-floor-id");
      if (hitFloorId && hitFloorId !== m.activeFloorId) {
        evt.preventDefault?.();
        multiSelected = [];
        selectedObj = { kind, idx, floorId: hitFloorId };
        sidePanelTab = "properties";
        rerender();
        return;
      }
      const targetItem = kind === "token" ? m.mapTokens?.[idx] : (kind === "pin" ? m.mapPins?.[idx] : m.drawShapes?.[idx]);
      if (isItemLocked(kind, targetItem)) {
        multiSelected = [];
        selectedObj = { kind, idx };
        sidePanelTab = "properties";
        rerender();
        if (window.SR5Toast) window.SR5Toast.info("Object or layer is locked — unlock it in Layers & Objects to move.");
        return;
      }

      evt.preventDefault?.();
      const inMulti = multiSelected.some(s => s.kind === kind && s.idx === idx);
      const groupItems = inMulti ? multiSelected.slice() : null;
      const groupEls = groupItems && typeof svg.querySelector === "function"
        ? groupItems.map(s => svg.querySelector(`[data-swn-kind="${s.kind}"][data-swn-idx="${s.idx}"]`)).filter(Boolean)
        : null;
      if (!inMulti) multiSelected = [];
      const isSameSel = !inMulti && selectedObj && selectedObj.kind === kind && selectedObj.idx === idx;
      activeDrag = {
        tool: "move",
        kind,
        idx,
        groupItems,
        groupEls,
        el: hitEl,
        handlesEl: isSameSel ? document.getElementById("swn-mb-handles") : null,
        startClientX: evt.clientX,
        startClientY: evt.clientY,
        unitsPerPx,
        dx: 0,
        dy: 0,
        moved: false,
        pointerId: evt.pointerId
      };
      svg.classList.add("is-dragging");
      try { svg.setPointerCapture(evt.pointerId); } catch (_) {}
      return;
    }

    const pt = getSvgPoint(evt, svg);

    if (drawTool === "pin") {
      pushUndoSnapshot(m);
      const info = PIN_TYPES[draftPinType] || PIN_TYPES.entry;
      const pinLayer = activeLayer !== "physical" ? activeLayer : inferDefaultLayer("pin", draftPinType);
      m.mapPins = m.mapPins || [];
      m.mapPins.push({
        type: draftPinType,
        label: (draftPinLabel || "").trim() || info.short,
        x: Math.max(CANVAS_MIN_X, Math.min(CANVAS_MAX_X, pt.x)),
        y: Math.max(CANVAS_MIN_Y, Math.min(CANVAS_MAX_Y, pt.y)),
        layer: pinLayer
      });
      selectedObj = { kind: "pin", idx: m.mapPins.length - 1 };
      draftPinLabel = "";
      rerender();
      return;
    }

    if (drawTool === "door") {
      pushUndoSnapshot(m);
      m.drawShapes = m.drawShapes || [];
      m.drawShapes.push({ t: "door", doorStyle: draftDoorStyle, x: pt.x, y: pt.y, v: Boolean(doorVertical), c: drawColor, layer: activeLayer });
      selectedObj = { kind: "shape", idx: m.drawShapes.length - 1 };
      rerender();
      return;
    }

    if (drawTool === "text") {
      const txt = (draftTextLabel || "").trim();
      if (!txt) {
        if (window.SR5Toast) window.SR5Toast.info("Type a label in the Text input first, then click the map.");
        return;
      }
      pushUndoSnapshot(m);
      m.drawShapes = m.drawShapes || [];
      m.drawShapes.push({ t: "text", x: pt.x, y: pt.y, txt, c: drawColor, layer: activeLayer });
      selectedObj = { kind: "shape", idx: m.drawShapes.length - 1 };
      draftTextLabel = "";
      rerender();
      return;
    }

    let resolvedDragTool = drawTool;
    let dragRole = undefined;
    let dragPolyId = undefined;
    if (drawTool === "room" || drawTool === "zone") {
      dragRole = drawTool;
      if (draftShapeKind === "circle") resolvedDragTool = "circle";
      else if (POLY_PRESETS.some(p => p.id === draftShapeKind)) {
        resolvedDragTool = "poly";
        dragPolyId = draftShapeKind;
      }
    } else if (drawTool === "route" && draftRouteStyle === "duct") {
      resolvedDragTool = "duct";
    }

    activeDrag = {
      tool: resolvedDragTool,
      role: dragRole,
      polyId: dragPolyId,
      color: drawColor,
      x1: pt.x,
      y1: pt.y,
      x2: pt.x,
      y2: pt.y,
      pts: [[pt.x, pt.y]],
      pointerId: evt.pointerId
    };
    svg.classList.add("is-dragging");
    try { svg.setPointerCapture(evt.pointerId); } catch (_) {}
  }

  function onMapPointerMove(evt) {
    const svg = evt.currentTarget;
    if (!svg) return;
    if (!activeDrag) {
      updateStatusBar(getSvgPointRaw(evt, svg));
      return;
    }

    if (activeDrag.tool === "pan") {
      if (Math.hypot(evt.clientX - activeDrag.startClientX, evt.clientY - activeDrag.startClientY) >= 3) {
        activeDrag.moved = true;
      }
      mapView.vx = activeDrag.startVx - (evt.clientX - activeDrag.startClientX) * activeDrag.unitsPerPx;
      mapView.vy = activeDrag.startVy - (evt.clientY - activeDrag.startClientY) * activeDrag.unitsPerPx;
      clampMapView();
      scheduleMapView();
      return;
    }

    if (activeDrag.tool === "move") {
      let dx = (evt.clientX - activeDrag.startClientX) * activeDrag.unitsPerPx;
      let dy = (evt.clientY - activeDrag.startClientY) * activeDrag.unitsPerPx;
      if (snapGrid) {
        dx = Math.round(dx / 10) * 10;
        dy = Math.round(dy / 10) * 10;
      }
      if (Math.hypot(dx, dy) >= 1.5) activeDrag.moved = true;
      activeDrag.dx = dx;
      activeDrag.dy = dy;
      scheduleDragFrame();
      return;
    }

    if (activeDrag.tool === "resize") {
      let dx = (evt.clientX - activeDrag.startClientX) * activeDrag.unitsPerPx;
      let dy = (evt.clientY - activeDrag.startClientY) * activeDrag.unitsPerPx;
      const snapV = (v) => snapGrid ? Math.round(v / 10) * 10 : v;
      const clampX = (v) => Math.max(CANVAS_MIN_X, Math.min(CANVAS_MAX_X, v));
      const clampY = (v) => Math.max(CANVAS_MIN_Y, Math.min(CANVAS_MAX_Y, v));
      const o = activeDrag.orig;
      const l = activeDrag.live;

      if (o.t === "wall" || o.t === "route" || o.t === "duct") {
        if (activeDrag.handle === "p1") { l.x1 = clampX(snapV(o.x1 + dx)); l.y1 = clampY(snapV(o.y1 + dy)); }
        else { l.x2 = clampX(snapV(o.x2 + dx)); l.y2 = clampY(snapV(o.y2 + dy)); }
      } else if (o.t === "room" || o.t === "zone") {
        if (activeDrag.handle.includes("w")) l.x1 = clampX(snapV(o.x1 + dx));
        if (activeDrag.handle.includes("e")) l.x2 = clampX(snapV(o.x2 + dx));
        if (activeDrag.handle.includes("n")) l.y1 = clampY(snapV(o.y1 + dy));
        if (activeDrag.handle.includes("s")) l.y2 = clampY(snapV(o.y2 + dy));
      } else if (o.t === "circle" || o.t === "poly") {
        l.r = Math.max(12, Math.min(400, snapV(Number(o.r || 48) + dx)));
      }
      activeDrag.moved = true;
      scheduleDragFrame();
      return;
    }

    const pt = activeDrag.tool === "marquee" ? getSvgPointRaw(evt, svg) : getSvgPoint(evt, svg);
    activeDrag.x2 = pt.x;
    activeDrag.y2 = pt.y;
    const m = getActive();
    const sqM = Math.max(0.5, Number(m?.gridScaleMeters || 1));
    if (activeDrag.tool === "wall" || activeDrag.tool === "route" || activeDrag.tool === "duct" || activeDrag.tool === "measure") {
      const lenM = computeDistanceMeters(activeDrag.x1, activeDrag.y1, activeDrag.x2, activeDrag.y2, sqM);
      updateStatusBar(pt, `${activeDrag.tool.toUpperCase()}: ${lenM.toFixed(1)}m`);
    } else if (activeDrag.tool === "room" || activeDrag.tool === "zone" || activeDrag.tool === "marquee") {
      const wm = ((Math.abs(activeDrag.x2 - activeDrag.x1) / 20) * sqM).toFixed(1);
      const hm = ((Math.abs(activeDrag.y2 - activeDrag.y1) / 20) * sqM).toFixed(1);
      updateStatusBar(pt, `${activeDrag.tool === "marquee" ? "BOX" : activeDrag.tool.toUpperCase()}: ${wm}m × ${hm}m`);
    } else {
      updateStatusBar(pt);
    }

    if (activeDrag.tool === "freehand") {
      const last = activeDrag.pts[activeDrag.pts.length - 1];
      if (!last || Math.hypot(pt.x - last[0], pt.y - last[1]) >= 5) {
        activeDrag.pts.push([pt.x, pt.y]);
      }
    }
    scheduleDragFrame();
  }

  function onMapPointerUp(evt) {
    if (!activeDrag) return;
    const svg = evt.currentTarget;
    const drag = activeDrag;
    activeDrag = null;
    if (dragRaf) { cancelAnimationFrame(dragRaf); dragRaf = 0; }
    if (svg) svg.classList.remove("is-dragging");
    try { svg.releasePointerCapture(drag.pointerId); } catch (_) {}

    const m = getActive();
    if (!m) return;

    if (drag.tool === "pan") {
      if (!drag.moved && (selectedObj || multiSelected.length)) {
        selectedObj = null;
        multiSelected = [];
        rerender();
      }
      return;
    }

    if (drag.tool === "marquee") {
      const preview = document.getElementById("swn-mb-preview");
      if (preview) preview.innerHTML = "";
      const bx1 = Math.min(drag.x1, drag.x2), by1 = Math.min(drag.y1, drag.y2);
      const bx2 = Math.max(drag.x1, drag.x2), by2 = Math.max(drag.y1, drag.y2);
      if (bx2 - bx1 < 4 && by2 - by1 < 4) {
        selectedObj = null;
        multiSelected = [];
        rerender();
        return;
      }
      const hits = [];
      (m.drawShapes || []).forEach((sh, idx) => {
        if (sh.hidden || (playerSafeMode && sh.gmOnly)) return;
        const ly = resolveItemLayer("shape", sh);
        if (visibleLayers[ly] === false || isItemLocked("shape", sh)) return;
        const b = getItemBounds("shape", sh);
        if (b && b.x2 >= bx1 && b.x1 <= bx2 && b.y2 >= by1 && b.y1 <= by2) {
          hits.push({ kind: "shape", idx });
        }
      });
      (m.mapPins || []).forEach((p, idx) => {
        if (p.hidden || (playerSafeMode && p.gmOnly)) return;
        const ly = resolveItemLayer("pin", p);
        if (visibleLayers[ly] === false || isItemLocked("pin", p)) return;
        if (p.x >= bx1 && p.x <= bx2 && p.y >= by1 && p.y <= by2) {
          hits.push({ kind: "pin", idx });
        }
      });
      if (hits.length === 1) {
        selectedObj = hits[0];
        multiSelected = [];
        sidePanelTab = "properties";
      } else if (hits.length > 1) {
        selectedObj = null;
        multiSelected = hits;
        sidePanelTab = "properties";
      } else {
        selectedObj = null;
        multiSelected = [];
      }
      if (drawTool === "box") drawTool = "pan";
      rerender();
      return;
    }

    if (drag.tool === "resize") {
      if (drag.moved && m.drawShapes?.[drag.idx]) {
        pushUndoSnapshot(m);
        const target = m.drawShapes[drag.idx];
        const l = drag.live;
        if (target.t === "wall" || target.t === "route" || target.t === "duct" || target.t === "room" || target.t === "zone") {
          target.x1 = Math.round(l.x1); target.y1 = Math.round(l.y1);
          target.x2 = Math.round(l.x2); target.y2 = Math.round(l.y2);
        } else if (target.t === "circle" || target.t === "poly") {
          target.r = Math.round(l.r);
        }
        rerender();
      }
      return;
    }

    if (drag.tool === "move") {
      const isGroup = Array.isArray(drag.groupItems) && drag.groupItems.length > 1;
      if (!isGroup) {
        selectedObj = { kind: drag.kind, idx: drag.idx };
        sidePanelTab = "properties";
      }
      if (!drag.moved || (Math.abs(drag.dx) < 0.5 && Math.abs(drag.dy) < 0.5)) {
        if (Array.isArray(drag.groupEls)) drag.groupEls.forEach(el => el.removeAttribute("transform"));
        if (drag.el) drag.el.removeAttribute("transform");
        if (drag.handlesEl) drag.handlesEl.removeAttribute("transform");
        rerender();
        return;
      }
      pushUndoSnapshot(m);
      const rDx = Math.round(drag.dx);
      const rDy = Math.round(drag.dy);
      if (isGroup) {
        drag.groupItems.forEach(s => translateMapItem(m, s.kind, s.idx, rDx, rDy));
      } else {
        translateMapItem(m, drag.kind, drag.idx, rDx, rDy);
      }
      rerender();
      return;
    }

    if (drag.tool === "measure") {
      const distM = computeDistanceMeters(drag.x1, drag.y1, drag.x2, drag.y2, m?.gridScaleMeters || 1);
      lastMeasureText = formatMeasureReadout(distM, m?.gridScaleMeters || 1);
      const preview = document.getElementById("swn-mb-preview");
      if (preview) preview.innerHTML = "";
      rerender();
      return;
    }

    const dist = Math.hypot(drag.x2 - drag.x1, drag.y2 - drag.y1);
    if (drag.tool === "freehand") {
      if (drag.pts.length >= 2) {
        pushUndoSnapshot(m);
        m.drawShapes = m.drawShapes || [];
        m.drawShapes.push({ t: "freehand", pts: drag.pts, c: drag.color, layer: activeLayer });
        selectedObj = { kind: "shape", idx: m.drawShapes.length - 1 };
        rerender();
      }
    } else if (drag.tool === "circle" && dist >= 6) {
      pushUndoSnapshot(m);
      m.drawShapes = m.drawShapes || [];
      m.drawShapes.push({
        t: "circle",
        role: drag.role || "room",
        x: drag.x1,
        y: drag.y1,
        r: Math.max(10, Math.min(400, Math.round(dist))),
        txt: "",
        c: drag.color,
        layer: activeLayer
      });
      selectedObj = { kind: "shape", idx: m.drawShapes.length - 1 };
      rerender();
    } else if (drag.tool === "poly" && dist >= 6) {
      const pr = POLY_PRESETS.find(p => p.id === (drag.polyId || draftShapeKind)) || POLY_PRESETS[3];
      pushUndoSnapshot(m);
      m.drawShapes = m.drawShapes || [];
      m.drawShapes.push({
        t: "poly",
        role: drag.role || "room",
        sides: pr.sides,
        rot: pr.rot,
        x: drag.x1,
        y: drag.y1,
        r: Math.max(10, Math.min(400, Math.round(dist))),
        txt: "",
        c: drag.color,
        layer: activeLayer
      });
      selectedObj = { kind: "shape", idx: m.drawShapes.length - 1 };
      rerender();
    } else if (dist >= 6) {
      pushUndoSnapshot(m);
      m.drawShapes = m.drawShapes || [];
      const shObj = { t: drag.tool, x1: drag.x1, y1: drag.y1, x2: drag.x2, y2: drag.y2, c: drag.color, layer: activeLayer };
      if (drag.tool === "wall") shObj.w = draftWallThickness;
      m.drawShapes.push(shObj);
      selectedObj = { kind: "shape", idx: m.drawShapes.length - 1 };
      rerender();
    } else {
      const preview = document.getElementById("swn-mb-preview");
      if (preview) preview.innerHTML = "";
    }
  }

  function removeShape(idx) {
    const m = getActive();
    if (m?.drawShapes && idx >= 0 && idx < m.drawShapes.length) {
      if (isItemLocked("shape", m.drawShapes[idx])) {
        if (window.SR5Toast) window.SR5Toast.info("Shape or layer is locked — unlock it before erasing.");
        return;
      }
      pushUndoSnapshot(m);
      const removed = m.drawShapes.splice(idx, 1)[0];
      if (removed?.allFloors && removed?.sharedId) removeSharedObjectFromOtherFloors(m, "drawShapes", removed.sharedId);
      rerender();
    }
  }

  function removeMapPin(idx) {
    const m = getActive();
    if (m?.mapPins && idx >= 0 && idx < m.mapPins.length) {
      if (isItemLocked("pin", m.mapPins[idx])) {
        if (window.SR5Toast) window.SR5Toast.info("Pin or layer is locked — unlock it before erasing.");
        return;
      }
      pushUndoSnapshot(m);
      const removed = m.mapPins.splice(idx, 1)[0];
      if (removed?.allFloors && removed?.sharedId) removeSharedObjectFromOtherFloors(m, "mapPins", removed.sharedId);
      rerender();
    }
  }

  function clearMapPins() {
    const m = getActive();
    if (!m) return;
    pushUndoSnapshot(m);
    m.mapPins = [];
    rerender();
  }

  function clearDrawings() {
    const m = getActive();
    if (!m) return;
    pushUndoSnapshot(m);
    m.drawShapes = [];
    rerender();
  }

  // --- MAP LIBRARY & EXTERNAL EXPORT (.SVG / .JSON) ---
  function saveCurrentMapToLibrary() {
    const m = getActive();
    if (!m) return;
    const name = (draftMapName || "").trim() || `${m.title.slice(0, 24)} Map`;
    mapLibrary.unshift({
      id: "map_" + Date.now(),
      name,
      blueprint: m.blueprint || "blank",
      drawShapes: JSON.parse(JSON.stringify(m.drawShapes || [])),
      mapPins: JSON.parse(JSON.stringify(m.mapPins || [])),
      savedAt: new Date().toISOString().slice(0, 10)
    });
    draftMapName = "";
    if (save() && window.SR5Toast) window.SR5Toast.success(`Saved map '${name}' to Map Library.`);
    rerender();
  }

  function loadMapFromLibrary(idx) {
    const m = getActive();
    const tpl = mapLibrary[idx];
    if (!m || !tpl) return;
    pushUndoSnapshot(m);
    m.blueprint = tpl.blueprint || "blank";
    m.drawShapes = JSON.parse(JSON.stringify(tpl.drawShapes || []));
    m.mapPins = JSON.parse(JSON.stringify(tpl.mapPins || []));
    if (window.SR5Toast) window.SR5Toast.info(`Loaded map '${tpl.name}' into ${m.title}.`);
    rerender();
  }

  function deleteMapFromLibrary(idx) {
    if (idx >= 0 && idx < mapLibrary.length) {
      mapLibrary.splice(idx, 1);
      rerender();
    }
  }

  function exportMapSvg() {
    const m = getActive();
    if (!m) return;
    const svgStr = renderMapSvg(m, false, true, playerSafeMode);
    const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
    const a = document.createElement("a");
    const safe = String(m.title || "Tactical_Map").replace(/[^a-z0-9_-]+/gi, "_");
    a.href = URL.createObjectURL(blob);
    a.download = `${safe}_Map.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function exportMapJson() {
    const m = getActive();
    if (!m) return;
    syncMissionToActiveFloor(m);
    const payload = {
      format: "SixthWorldNexus.TacticalMap.v2",
      exportedAt: new Date().toISOString(),
      name: m.title,
      blueprint: m.blueprint || "blank",
      drawShapes: m.drawShapes || [],
      mapPins: m.mapPins || [],
      activeFloorId: m.activeFloorId || "fl_1",
      mapFloors: m.mapFloors || []
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    const safe = String(m.title || "Tactical_Map").replace(/[^a-z0-9_-]+/gi, "_");
    a.href = URL.createObjectURL(blob);
    a.download = `${safe}_Map.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importMapJson(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(String(ev.target.result || "{}"));
        const m = getActive();
        if (!m) return;
        if (Array.isArray(data.mapLibrary)) {
          data.mapLibrary.forEach(item => { if (item && item.name) mapLibrary.unshift(item); });
          if (window.SR5Toast) window.SR5Toast.success(`Imported ${data.mapLibrary.length} map(s) into Map Library.`);
        } else if (Array.isArray(data.mapFloors) && data.mapFloors.length > 0) {
          pushUndoSnapshot(m);
          m.mapFloors = data.mapFloors.map((f, idx) => ({
            id: String(f?.id || `fl_${idx + 1}`),
            name: String(f?.name || `Floor ${idx + 1}`),
            blueprint: String(f?.blueprint || "blank"),
            drawShapes: Array.isArray(f?.drawShapes) ? f.drawShapes : [],
            mapPins: Array.isArray(f?.mapPins) ? f.mapPins : []
          }));
          const activeFl = m.mapFloors.find(f => f.id === data.activeFloorId) || m.mapFloors[0];
          loadFloorIntoMission(m, activeFl);
          if (window.SR5Toast) window.SR5Toast.success(`Loaded ${m.mapFloors.length}-floor vector map '${data.name || file.name}'.`);
        } else {
          pushUndoSnapshot(m);
          if (data.blueprint) m.blueprint = data.blueprint;
          if (Array.isArray(data.drawShapes)) m.drawShapes = data.drawShapes;
          if (Array.isArray(data.mapPins)) m.mapPins = data.mapPins;
          syncMissionToActiveFloor(m);
          if (window.SR5Toast) window.SR5Toast.success(`Loaded vector map '${data.name || file.name}'.`);
        }
        rerender();
      } catch (err) {
        if (window.SR5Toast) window.SR5Toast.error("Could not import map JSON: " + err.message);
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  function exportMapLibraryArchive() {
    const payload = {
      format: "SixthWorldNexus.MapLibrary.v1",
      exportedAt: new Date().toISOString(),
      mapLibrary
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_map_library.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // --- PAYOUT & EXPORT ---
  function calcPayout(m) {
    const total = Math.max(0, Number(m.basePay || 0) + (Number(m.negHits || 0) * Number(m.bonusPerHit || 0)));
    const upfront = Math.round(total * (Number(m.upfrontPct || 0) / 100));
    const onDelivery = Math.max(0, total - upfront);
    return { total, upfront, onDelivery };
  }

  function payActiveRunner() {
    const m = getActive();
    if (!m || !window.AppStore) return;
    const pay = calcPayout(m);
    window.AppStore.update(c => {
      c.careerLedger = c.careerLedger || [];
      c.careerLedger.unshift({
        date: new Date().toISOString().slice(0, 10),
        note: `Mission Payout: ${m.title}`,
        karma: Number(m.karmaReward || 0),
        nuyen: pay.total
      });
    });
    if (window.SR5Toast) window.SR5Toast.success(`Logged ${pay.total.toLocaleString()}¥ + ${m.karmaReward}K to Active Runner.`);
  }

  // === v2.2: LIVE TOKENS, CUSTOM PORTRAIT UPLOAD, FOG/DOOR, ALARM WIRING, TEMPLATES, PRE-FLIGHT & RUN SNAPSHOT ===

  function syncTokensFromCombat() {
    const m = getActive();
    if (!m) return [];
    const gmState = window.SR5GMOverwatch?.getState?.();
    const combatants = Array.isArray(gmState?.combatants) ? gmState.combatants : [];
    if (!Array.isArray(m.mapTokens)) m.mapTokens = [];
    const activeId = gmState?.activeCombatantId || null;

    const existingById = new Map();
    m.mapTokens.forEach((tk) => {
      if (tk && tk.combatantId) existingById.set(String(tk.combatantId), tk);
    });

    combatants.forEach((c, idx) => {
      if (!c) return;
      const cid = String(c.id || `c_${idx}`);
      const prev = existingById.get(cid);
      const role = c.type === "PC" ? "PC" : (c.type === "Ally" ? "Ally" : "NPC");
      if (prev) {
        prev.name = c.name || prev.name;
        prev.role = role;
        prev.initScore = c.initScore ?? prev.initScore;
        prev.physDmg = Number(c.physDmg || 0);
        prev.maxPhys = Math.max(1, Number(c.maxPhys || 10));
        prev.stunDmg = Number(c.stunDmg || 0);
        prev.maxStun = Math.max(1, Number(c.maxStun || 10));
        prev.activeTurn = activeId ? (cid === String(activeId)) : (idx === 0);
      } else {
        m.mapTokens.push({
          id: "tok_" + Date.now().toString(36) + "_" + idx,
          combatantId: cid,
          name: c.name || "Unit",
          role,
          x: 90 + (idx % 6) * 44,
          y: 215 - Math.floor(idx / 6) * 40,
          initScore: c.initScore ?? 10,
          physDmg: Number(c.physDmg || 0),
          maxPhys: Math.max(1, Number(c.maxPhys || 10)),
          stunDmg: Number(c.stunDmg || 0),
          maxStun: Math.max(1, Number(c.maxStun || 10)),
          activeTurn: activeId ? (cid === String(activeId)) : (idx === 0),
          gmOnly: role !== "PC" && Boolean(c.hidden),
          avatarDataUrl: c.avatarDataUrl || ""
        });
      }
    });

    syncMissionToActiveFloor(m);
    rerender();
    if (window.SR5Toast) window.SR5Toast.success(`Synced ${combatants.length} Combat Tracker token(s) to Site Map.`);
    return m.mapTokens;
  }

  function addToken(opts) {
    const m = getActive();
    if (!m) return null;
    if (!Array.isArray(m.mapTokens)) m.mapTokens = [];
    const o = opts || {};
    const idx = m.mapTokens.length;
    const tok = {
      id: "tok_" + Date.now().toString(36) + "_" + idx,
      combatantId: o.combatantId || "",
      name: String(o.name || `Runner ${idx + 1}`).trim() || `Runner ${idx + 1}`,
      role: o.role === "PC" || o.role === "Ally" ? o.role : "NPC",
      x: Number.isFinite(Number(o.x)) ? Number(o.x) : (100 + (idx % 6) * 44),
      y: Number.isFinite(Number(o.y)) ? Number(o.y) : 140,
      initScore: o.initScore ?? 10,
      physDmg: Number(o.physDmg || 0),
      maxPhys: Math.max(1, Number(o.maxPhys || 10)),
      stunDmg: Number(o.stunDmg || 0),
      maxStun: Math.max(1, Number(o.maxStun || 10)),
      activeTurn: Boolean(o.activeTurn),
      gmOnly: Boolean(o.gmOnly),
      avatarDataUrl: typeof o.avatarDataUrl === "string" && o.avatarDataUrl.startsWith("data:image/") ? o.avatarDataUrl : ""
    };
    m.mapTokens.push(tok);
    syncMissionToActiveFloor(m);
    rerender();
    return tok;
  }

  function removeToken(idx) {
    const m = getActive();
    if (!m || !Array.isArray(m.mapTokens)) return;
    m.mapTokens.splice(Number(idx), 1);
    if (selectedObj?.kind === "token") selectedObj = null;
    syncMissionToActiveFloor(m);
    rerender();
  }

  function toggleTokenGmOnly(idx) {
    const m = getActive();
    const tk = m?.mapTokens?.[Number(idx)];
    if (!tk) return;
    tk.gmOnly = !tk.gmOnly;
    syncMissionToActiveFloor(m);
    rerender();
  }

  function setTokenAvatarDataUrl(idx, dataUrl) {
    const m = getActive();
    const tk = m?.mapTokens?.[Number(idx)];
    if (!tk) return false;
    if (dataUrl && !/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,/i.test(String(dataUrl))) {
      return false;
    }
    tk.avatarDataUrl = String(dataUrl || "");
    syncMissionToActiveFloor(m);
    rerender();
    return true;
  }

  /**
   * Laddar upp egen spelar-/NPC-porträttbild (PNG, JPG, WebP eller SVG).
   * Rasterbilder beskärs centrerat och skalas ned till 128x128 för låg lagringsstorlek (~10-15 KB).
   */
  function uploadTokenAvatar(idx, inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(file.name || "");
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result || "");
      if (isSvg) {
        if (rawUrl.length > 64000) {
          if (window.SR5Toast) window.SR5Toast.error("SVG token exceeds 64 KB limit.");
          return;
        }
        setTokenAvatarDataUrl(idx, rawUrl);
        if (window.SR5Toast) window.SR5Toast.success("Custom SVG token portrait updated.");
        return;
      }
      if (typeof Image === "undefined" || typeof document === "undefined") {
        setTokenAvatarDataUrl(idx, rawUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const size = 128;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          if (!ctx) { setTokenAvatarDataUrl(idx, rawUrl); return; }
          const minSide = Math.min(img.width, img.height);
          const sx = Math.floor((img.width - minSide) / 2);
          const sy = Math.floor((img.height - minSide) / 2);
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          let out = "";
          try { out = canvas.toDataURL("image/webp", 0.82); } catch (_) {}
          if (!out || !out.startsWith("data:image/webp")) out = canvas.toDataURL("image/png");
          setTokenAvatarDataUrl(idx, out);
          if (window.SR5Toast) window.SR5Toast.success("Custom token portrait uploaded (128x128).");
        } catch (_) {
          setTokenAvatarDataUrl(idx, rawUrl);
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
    if (inputEl) inputEl.value = "";
  }

  function toggleDoorOpen(idx) {
    const m = getActive();
    const sh = m?.drawShapes?.[Number(idx)];
    if (!sh || sh.t !== "door") return;
    if (!sh.spec || typeof sh.spec !== "object") sh.spec = {};
    sh.spec.isOpen = !sh.spec.isOpen;
    syncMissionToActiveFloor(m);
    rerender();
  }

  function setAllRoomsFogged(fogged) {
    const m = getActive();
    if (!m || !Array.isArray(m.drawShapes)) return;
    pushUndoSnapshot(m);
    m.drawShapes.forEach((sh) => {
      if (sh && (sh.t === "room" || sh.t === "zone" || sh.t === "poly")) {
        sh.fogged = Boolean(fogged);
      }
    });
    syncMissionToActiveFloor(m);
    rerender();
  }

  function toggleWiringLayer() {
    showWiringLayer = !showWiringLayer;
    rerender();
  }

  function addWiringLink(fromRef, toRef, type, label) {
    const m = getActive();
    if (!m) return null;
    if (!Array.isArray(m.wiringLinks)) m.wiringLinks = [];
    const lnk = {
      id: "wire_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5),
      from: fromRef,
      to: toRef,
      type: type === "slave" || type === "power" ? type : "alarm",
      label: String(label || "").trim()
    };
    m.wiringLinks.push(lnk);
    showWiringLayer = true;
    syncMissionToActiveFloor(m);
    rerender();
    return lnk;
  }

  function removeWiringLink(id) {
    const m = getActive();
    if (!m || !Array.isArray(m.wiringLinks)) return;
    m.wiringLinks = m.wiringLinks.filter((w) => w.id !== id);
    syncMissionToActiveFloor(m);
    rerender();
  }

  // === v2.5: SITE MAP <-> SECURITY ENGINE DEFENSE STATE SYNC ===
  function syncMapDefenseState(mapRef, enabled) {
    const m = getActive();
    const ref = String(mapRef || "").trim();
    if (!m || !ref) return false;
    let hit = false;
    const next = Boolean(enabled);
    (m.mapPins || []).forEach((p, idx) => {
      if (!p) return;
      const pRef = String(p.id || `pin:${String(p.type || "").toLowerCase()}:${p.label || idx}`);
      if (pRef === ref) { p.secActive = next; hit = true; }
    });
    (m.drawShapes || []).forEach((sh, idx) => {
      if (!sh) return;
      const sRef = String(sh.id || `shape:${sh.t || "sec"}:${sh.name || idx}`);
      if (sRef === ref) { sh.secActive = next; hit = true; }
    });
    if (hit) {
      syncMissionToActiveFloor(m);
      save();
    }
    return hit;
  }

  function tripMapDefense(mapRef, enabled, reason) {
    const ref = String(mapRef || "").trim();
    if (!ref) return 0;
    const next = enabled === undefined ? true : Boolean(enabled);
    syncMapDefenseState(ref, next);
    let triggered = 0;
    if (window.SR5GMSecurityEngine?.triggerByMapRef) {
      triggered += window.SR5GMSecurityEngine.triggerByMapRef(ref, next, reason);
    }
    // Följ eventuella utgående alarm-kablar (wiringLinks) från denna enhet
    const m = getActive();
    const wires = Array.isArray(m?.wiringLinks) ? m.wiringLinks : [];
    wires.forEach((w) => {
      if (w && w.from === ref && w.to && w.to !== ref) {
        syncMapDefenseState(w.to, next);
        if (window.SR5GMSecurityEngine?.triggerByMapRef) {
          triggered += window.SR5GMSecurityEngine.triggerByMapRef(w.to, next, reason || `Wired Alarm (${w.label || w.type}) triggered`);
        }
      }
    });
    rerender();
    return triggered;
  }

  function applyMultiFloorPreset(presetId) {
    const m = getActive();
    const preset = MULTI_FLOOR_PRESETS?.[presetId];
    if (!m || !preset) return false;
    pushUndoSnapshot(m);
    m.blueprint = presetId;
    m.gridScaleMeters = preset.gridScaleMeters || 1;
    m.mapFloors = JSON.parse(JSON.stringify(preset.floors)).map((fl, i) => ({
      ...fl,
      id: fl.id || `fl_${presetId}_${i + 1}`,
      mapTokens: Array.isArray(fl.mapTokens) ? fl.mapTokens : [],
      wiringLinks: Array.isArray(fl.wiringLinks) ? fl.wiringLinks : []
    }));
    loadFloorIntoMission(m, m.mapFloors[0]);
    selectedObj = null;
    multiSelected = [];
    rerender();
    if (window.SR5Toast) window.SR5Toast.success(`Loaded multi-floor preset: ${preset.label}`);
    return true;
  }

  function saveCurrentMapAsTemplate(name) {
    const m = getActive();
    if (!m) return null;
    syncMissionToActiveFloor(m);
    const tpl = {
      id: "tpl_" + Date.now().toString(36),
      name: String(name || `${m.title || "Custom"} Template`).trim() || "Custom Template",
      savedAt: new Date().toISOString(),
      gridScaleMeters: m.gridScaleMeters || 1,
      floorHeightMeters: m.floorHeightMeters || 3,
      floors: JSON.parse(JSON.stringify(m.mapFloors || []))
    };
    mapTemplates.unshift(tpl);
    saveMapTemplates();
    rerender();
    if (window.SR5Toast) window.SR5Toast.success(`Saved reusable template: ${tpl.name}`);
    return tpl;
  }

  function loadMapTemplate(id) {
    const m = getActive();
    const tpl = mapTemplates.find((t) => t.id === id);
    if (!m || !tpl) return false;
    pushUndoSnapshot(m);
    m.gridScaleMeters = tpl.gridScaleMeters || 1;
    m.floorHeightMeters = tpl.floorHeightMeters || 3;
    m.mapFloors = JSON.parse(JSON.stringify(tpl.floors || []));
    if (m.mapFloors.length > 0) loadFloorIntoMission(m, m.mapFloors[0]);
    selectedObj = null;
    multiSelected = [];
    rerender();
    if (window.SR5Toast) window.SR5Toast.success(`Loaded map template: ${tpl.name}`);
    return true;
  }

  function deleteMapTemplate(id) {
    mapTemplates = mapTemplates.filter((t) => t.id !== id);
    saveMapTemplates();
    rerender();
  }

  function getMapTemplates() {
    return mapTemplates.slice();
  }

  /**
   * Mission Pre-Flight: flaggar saknade kartor/hosts/platser, raderade/KIA NPC-länkar och onåbara ledtrådar.
   */
  function runMissionPreFlight(missionIdx) {
    const m = missionIdx !== undefined ? missions[Number(missionIdx)] : getActive();
    if (!m) return { ok: false, issues: [{ severity: "error", code: "NO_MISSION", message: "No active mission selected." }] };
    const issues = [];

    // 1. Site Map kontroll
    const totalShapes = (m.mapFloors || []).reduce((s, fl) => s + (fl.drawShapes?.length || 0), 0);
    const totalPins = (m.mapFloors || []).reduce((s, fl) => s + (fl.mapPins?.length || 0), 0);
    if (totalShapes === 0 && totalPins === 0) {
      issues.push({ severity: "warning", code: "MISSING_MAP", message: "Site Map has 0 shapes and 0 pins — load a multi-floor preset or draw a blueprint." });
    }

    // 2. Linked Location & Matrix Host kontroll
    if (m.linkedLocationId) {
      const locs = window.SR5GMLocationBuilder?.getLocations?.() || [];
      if (locs.length > 0 && !locs.some((l) => l.id === m.linkedLocationId)) {
        issues.push({ severity: "error", code: "MISSING_LOCATION", message: `Linked Location (${m.linkedLocationId}) no longer exists in Location Builder.` });
      }
    } else {
      issues.push({ severity: "info", code: "UNLINKED_LOCATION", message: "No Location linked to this mission yet." });
    }
    if (m.linkedHostId) {
      const hosts = window.SR5GMHostBuilder?.getHosts?.() || [];
      if (hosts.length > 0 && !hosts.some((h) => h.id === m.linkedHostId)) {
        issues.push({ severity: "error", code: "MISSING_HOST", message: `Linked Matrix Host (${m.linkedHostId}) no longer exists in Matrix Host Builder.` });
      }
    }

    // 3. Objectives & Unreachable/Unrevealed Clues
    if (!Array.isArray(m.objectives) || m.objectives.length === 0) {
      issues.push({ severity: "warning", code: "NO_OBJECTIVES", message: "Mission has no primary or secondary objectives." });
    }
    const clues = Array.isArray(m.clues) ? m.clues : [];
    if (clues.length > 0 && !clues.some((c) => c.revealed)) {
      issues.push({ severity: "warning", code: "UNREACHABLE_CLUES", message: `All ${clues.length} mission clue(s) are still GM Hidden — players have 0 starting leads.` });
    }

    // 4. Evidence Board: deleted/KIA NPC links & orphan clues
    const evSnap = window.SR5EvidenceBoard?.getPlayerSafeSnapshot?.();
    if (evSnap && Array.isArray(evSnap.nodes) && evSnap.nodes.length > 0) {
      const linkedNodeIds = new Set();
      (evSnap.links || []).forEach((lk) => {
        if (lk?.from) linkedNodeIds.add(lk.from);
        if (lk?.to) linkedNodeIds.add(lk.to);
      });
      evSnap.nodes.forEach((n) => {
        if (n.linkedNpcId && typeof window.SR5EvidenceBoard?.resolveNpcLink === "function") {
          const st = window.SR5EvidenceBoard.resolveNpcLink(n);
          if (st?.status === "deleted") {
            issues.push({ severity: "error", code: "DELETED_NPC_LINK", message: `Evidence card "${n.title}" points to a deleted NPC (${st.name || n.linkedNpcId}).` });
          } else if (st?.status === "dead") {
            issues.push({ severity: "warning", code: "KIA_NPC_LINK", message: `Evidence card "${n.title}" points to a KIA/Dead NPC (${st.name}).` });
          }
        }
        if (evSnap.nodes.length > 1 && n.type === "clue" && !linkedNodeIds.has(n.id)) {
          issues.push({ severity: "warning", code: "ISOLATED_CLUE", message: `Evidence clue "${n.title}" has 0 links on the Evidence Board (may be unreachable).` });
        }
      });
    }

    const errors = issues.filter((i) => i.severity === "error");
    const warnings = issues.filter((i) => i.severity === "warning");
    return { ok: errors.length === 0 && warnings.length === 0, errorsCount: errors.length, warningsCount: warnings.length, issues };
  }

  /**
   * Run Snapshot Export: engångsdump (JSON eller HTML) av sessionen (strid, avslöjade ledtrådar, karta).
   */
  function buildRunSnapshot(missionIdx) {
    const m = missionIdx !== undefined ? missions[Number(missionIdx)] : getActive();
    if (!m) return null;
    const gmState = window.SR5GMOverwatch?.getState?.() || {};
    const evSnap = window.SR5EvidenceBoard?.getPlayerSafeSnapshot?.() || { nodes: [], links: [] };
    const mapSafe = getPlayerSafeMapSnapshot();
    return {
      format: "SixthWorldNexus.RunSnapshot.v1",
      readOnlyExport: true,
      exportedAt: new Date().toISOString(),
      inGameDate: window.SR5Calendar?.getCurrentDate?.() || "2075-03-10",
      mission: {
        id: m.id,
        title: m.title,
        status: m.status,
        johnson: m.johnson,
        meetLocation: m.meetLocation,
        deadline: m.deadline,
        summary: m.summary,
        payout: calcPayout(m),
        objectives: (m.objectives || []).slice(),
        revealedClues: (m.clues || []).filter((c) => c.revealed)
      },
      combat: {
        round: gmState.round || 1,
        pass: gmState.pass || 1,
        combatants: Array.isArray(gmState.combatants) ? gmState.combatants.map((c) => ({
          id: c.id, name: c.name, type: c.type, initScore: c.initScore,
          physDmg: c.physDmg, maxPhys: c.maxPhys, stunDmg: c.stunDmg, maxStun: c.maxStun
        })) : []
      },
      evidenceBoard: evSnap,
      siteMap: {
        floorName: mapSafe?.floorName || "Floor 1",
        floorCount: mapSafe?.floorCount || 1,
        tokenCount: (m.mapTokens || []).filter((t) => !t.gmOnly).length,
        svg: mapSafe?.svg || ""
      }
    };
  }

  function exportRunSnapshot(format) {
    const snap = buildRunSnapshot();
    if (!snap) return null;
    const safeTitle = String(snap.mission.title || "Run").replace(/[^a-z0-9_-]+/gi, "_");
    if (format === "html") {
      const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(snap.mission.title)} — Run Snapshot</title>
<style>body{font-family:system-ui,sans-serif;background:#111318;color:#e2e2e9;max-width:960px;margin:20px auto;padding:16px}
.card{background:#191c22;border:1px solid #39404d;border-radius:12px;padding:16px;margin-bottom:14px}
h1,h2{margin:0 0 8px 0} .mono{font-family:monospace;font-size:12px;color:#9eb3c2}</style></head><body>
<div class="card"><div class="mono">SIXTH WORLD NEXUS // RUN SNAPSHOT (${esc(snap.inGameDate)} · ${esc(snap.exportedAt)})</div>
<h1>${esc(snap.mission.title)}</h1><p>${esc(snap.mission.summary)}</p></div>
<div class="card"><h2>Combat Tracker (Round ${snap.combat.round} / Pass ${snap.combat.pass})</h2>
${snap.combat.combatants.length ? `<ul>${snap.combat.combatants.map((c) => `<li><b>${esc(c.name)}</b> (${esc(c.type)}) — Init ${c.initScore} | P:${c.physDmg}/${c.maxPhys} S:${c.stunDmg}/${c.maxStun}</li>`).join("")}</ul>` : "<p>No active combatants.</p>"}</div>
<div class="card"><h2>Revealed Clues (${snap.mission.revealedClues.length})</h2>
${snap.mission.revealedClues.length ? `<ul>${snap.mission.revealedClues.map((c) => `<li>${esc(c.text)}</li>`).join("")}</ul>` : "<p>No revealed clues.</p>"}</div>
<div class="card"><h2>Site Map (${esc(snap.siteMap.floorName)})</h2>${snap.siteMap.svg}</div>
</body></html>`;
      if (typeof document !== "undefined" && typeof Blob !== "undefined") {
        const blob = new Blob([html], { type: "text/html;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${safeTitle}_RunSnapshot.html`;
        a.click();
        URL.revokeObjectURL(a.href);
      }
      return html;
    }
    const json = JSON.stringify(snap, null, 2);
    if (typeof document !== "undefined" && typeof Blob !== "undefined") {
      const blob = new Blob([json], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${safeTitle}_RunSnapshot.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    }
    return json;
  }

  function renderMapSvg(m, interactive = true, standalone = false, hideGmOnly = false) {
    return window.SR5MissionVectorStudio.renderMapSvg(m, {
      interactive, standalone, hideGmOnly, drawTool, selectedObj, multiSelected, visibleLayers, overlayMode, showWiringLayer,
      gridScaleMeters: m?.gridScaleMeters || 1,
      scale: mapView.scale, viewBoxStr: currentViewBoxStr(), resolveLinkFn: resolveLinkMeta
    });
  }

  function getPlayerSafeMapSnapshot() {
    const m = getActive();
    if (!m) return null;
    const layerCounts = countLayerItems(m, true);
    const activeFl = (m.mapFloors || []).find(f => f.id === m.activeFloorId) || m.mapFloors?.[0];
    return {
      missionTitle: m.title || "Active Run",
      floorName: activeFl?.name || "Floor 1 (Ground)",
      floorCount: (m.mapFloors || []).length || 1,
      svg: renderMapSvg(m, false, true, true),
      overlayMode,
      visibleLayers: { ...visibleLayers },
      layerCounts,
      key: collectMapKeyEntries(m, true, true).filter(e => e.details || e.link).map(e => ({
        layer: e.layer,
        layerShort: e.layerShort,
        layerColor: e.layerColor,
        badge: e.badge,
        title: e.title,
        details: e.details,
        color: e.color
      }))
    };
  }

  function pushMapToTableMode() {
    const safe = getPlayerSafeMapSnapshot();
    if (!safe) return null;
    if (window.SR5TableSync && typeof window.SR5TableSync.broadcastGmSnapshot === "function") {
      window.SR5TableSync.broadcastGmSnapshot({ siteMap: safe });
    }
    if (window.SR5Toast) {
      window.SR5Toast.success("Pushed player-safe Site Map to Table Mode.");
    }
    return safe;
  }

  function exportPlayerHandoutHtml() {
    const m = getActive();
    if (!m) return;
    window.SR5MissionVectorStudio.exportPlayerHandoutHtml(m, {
      pay: calcPayout(m),
      mapKey: collectMapKeyEntries(m, true).filter(e => e.details || e.link),
      svgSketch: renderMapSvg(m, false, true, true)
    });
  }

  function exportJson() {
    const payload = { format: "SixthWorldNexus.Missions.v2", exportedAt: new Date().toISOString(), missions, mapLibrary };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_missions.json";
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
        const list = Array.isArray(data.missions) ? data.missions : (Array.isArray(data) ? data : []);
        if (!list.length) throw new Error("No missions array found.");
        list.forEach(item => {
          if (item && item.title) missions.unshift(normalizeMission({ ...item, id: "mis_" + Date.now() + Math.random() }));
        });
        if (Array.isArray(data.mapLibrary)) {
          data.mapLibrary.forEach(ml => { if (ml && ml.name) mapLibrary.unshift(ml); });
        }
        selectedId = missions[0].id;
        rerender();
      } catch (err) {
        if (window.SR5Toast) window.SR5Toast.error("Could not import missions JSON: " + err.message);
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  function openSiteMapTab() {
    if (window.SR5GMOverwatch && typeof window.SR5GMOverwatch.setViewTab === "function") {
      window.SR5GMOverwatch.setViewTab("run_planner", "site_map");
    }
  }

  function openMissionFilesTab() {
    if (window.SR5GMOverwatch && typeof window.SR5GMOverwatch.setViewTab === "function") {
      window.SR5GMOverwatch.setViewTab("run_planner", "missions");
    }
  }

  function renderPanel(gmState) {
    const m = getActive();
    if (!m) return "";
    const pay = calcPayout(m);
    const doneObjs = (m.objectives || []).filter(o => o.status === "Complete").length;
    const totalObjs = (m.objectives || []).length;
    const visibleClues = (m.clues || []).map((c, idx) => ({ c, idx })).filter(({ c }) => !playerSafeMode || c.revealed);
    const visibleCustoms = (m.customEntries || []).map((ce, idx) => ({ ce, idx })).filter(({ ce }) => !playerSafeMode || !ce.gmOnly);
    const layerCounts = countLayerItems(m, playerSafeMode);
    const bpLabel = BLUEPRINTS[m.blueprint]?.label || "Custom Blueprint";

    return `
      <div class="gm-split-main">
        <!-- LEFT: ACTIVE MISSION FILE -->
        <div class="min-w-0 space-y-5">
          <!-- BRIEFING HEADER & CLIENT INFO -->
          <section class="md-card p-5 space-y-4 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
              <div>
                <span class="md-overline">Mission Dossier &amp; Briefing</span>
                <h2 class="md-headline">${esc(m.title)}</h2>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="SR5GMMissionBriefing.togglePlayerSafe()" class="${playerSafeMode ? 'md-chip selected' : 'swn-chip-tonal'}" style="height:30px;">
                  ${playerSafeMode ? '&#10003; Player-Safe ON' : 'Preview Player-Safe'}
                </button>
                <button type="button" onclick="SR5GMMissionBriefing.exportPlayerHandoutHtml()" class="md-btn-outlined py-1.5 px-3">Player Handout (.html)</button>
                <button type="button" onclick="SR5GMMissionBriefing.exportRunSnapshot('json')" class="md-btn-outlined py-1.5 px-3" title="Export one-shot session snapshot (.json)">Snapshot .JSON</button>
                <button type="button" onclick="SR5GMMissionBriefing.exportRunSnapshot('html')" class="md-btn-outlined py-1.5 px-3" title="Export printable one-shot session snapshot (.html)">Snapshot .HTML</button>
                <button type="button" onclick="SR5GMMissionBriefing.createMission()" class="md-btn-tonal py-1.5 px-3">+ New Run</button>
                <button type="button" onclick="SR5GMMissionBriefing.launchRun()" class="md-btn-filled py-1.5 px-3" title="Sync linked Location, Matrix Host &amp; Roster PCs and open GM Mode">Launch Run &rarr; GM Mode</button>
              </div>
            </div>

            ${(() => {
              if (playerSafeMode) return "";
              const pf = runMissionPreFlight();
              const badgeCls = pf.errorsCount > 0 ? "md-badge-error" : (pf.warningsCount > 0 ? "md-badge-tertiary" : "md-badge-primary");
              const statusTxt = pf.ok ? "PRE-FLIGHT READY" : `${pf.errorsCount} ERROR(S) · ${pf.warningsCount} WARN`;
              return `
                <details class="md-card-inner p-2.5 text-xs">
                  <summary class="flex items-center justify-between gap-2 cursor-pointer list-none select-none">
                    <span class="font-semibold">Mission Pre-Flight Check</span>
                    <span class="${badgeCls} px-2 py-0.5 mono text-[10px] font-bold">${statusTxt}</span>
                  </summary>
                  <div class="mt-2 pt-2 border-t md-divider space-y-1">
                    ${pf.issues.length ? pf.issues.map((it) => `
                      <div class="flex items-start gap-2">
                        <span class="${it.severity === 'error' ? 'md-badge-error' : (it.severity === 'warning' ? 'md-badge-tertiary' : 'md-badge-secondary')} px-1.5 py-0.5 mono text-[9px] font-bold uppercase shrink-0">${esc(it.severity)}</span>
                        <span>${esc(it.message)}</span>
                      </div>
                    `).join("") : '<div class="md-body-sm">All Pre-Flight checks passed (map, links, objectives &amp; clues ready).</div>'}
                  </div>
                </details>
              `;
            })()}

            <div class="gm-config-3">
              <div class="min-w-0">
                <label class="md-overline block mb-1">Mission Codename</label>
                <input type="text" value="${esc(m.title)}" onchange="SR5GMMissionBriefing.setField('title', this.value)" class="md-input w-full py-1.5" />
              </div>
              <div class="min-w-0">
                <label class="md-overline block mb-1">Mr. Johnson / Client</label>
                <input type="text" value="${esc(m.johnson)}" onchange="SR5GMMissionBriefing.setField('johnson', this.value)" class="md-input w-full py-1.5" />
              </div>
              <div class="min-w-0">
                <label class="md-overline block mb-1">Run Status</label>
                <select onchange="SR5GMMissionBriefing.setField('status', this.value)" class="md-select w-full py-1.5 text-xs">
                  ${STATUS_OPTS.map(s => `<option value="${s}" ${m.status === s ? 'selected' : ''}>${s}</option>`).join("")}
                </select>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label class="md-overline block mb-1">Meet Location</label>
                <input type="text" value="${esc(m.meetLocation)}" onchange="SR5GMMissionBriefing.setField('meetLocation', this.value)" class="md-input w-full py-1.5" />
              </div>
              <div>
                <label class="md-overline block mb-1">Deadline / Window</label>
                <input type="text" value="${esc(m.deadline)}" onchange="SR5GMMissionBriefing.setField('deadline', this.value)" class="md-input w-full py-1.5" />
              </div>
            </div>

            <div class="md-card-inner p-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div>
                <label class="md-overline block text-[10px] mb-1">Linked Encounter Location (for Launch Run)</label>
                <div class="flex items-center gap-1.5">
                  <select onchange="SR5GMMissionBriefing.setField('linkedLocationId', this.value)" class="md-select flex-1 min-w-0 py-1 text-xs">
                    <option value="">-- No Linked Location --</option>
                    ${getSavedLocationsList().map(l => `<option value="${esc(l.id)}" ${m.linkedLocationId === l.id ? 'selected' : ''}>${esc(l.name)} (Zone ${esc(l.zone)} | Host R${l.hostRating})</option>`).join("")}
                  </select>
                  ${m.linkedLocationId ? `<button type="button" onclick="SR5GMMissionBriefing.openLinkedLocation('${esc(m.linkedLocationId)}')" class="md-btn-tonal py-1 px-2 text-xs shrink-0" title="Open linked Location">Open &rarr;</button>` : ''}
                </div>
              </div>
              <div>
                <label class="md-overline block text-[10px] mb-1">Linked Matrix Host (for Launch Run)</label>
                <div class="flex items-center gap-1.5">
                  <select onchange="SR5GMMissionBriefing.setField('linkedHostId', this.value)" class="md-select flex-1 min-w-0 py-1 text-xs">
                    <option value="">-- No Linked Matrix Host --</option>
                    ${getSavedHostsList().map(h => `<option value="${esc(h.id)}" ${m.linkedHostId === h.id ? 'selected' : ''}>${esc(h.name)} (R${h.rating || "?"})</option>`).join("")}
                  </select>
                  ${m.linkedHostId ? `<button type="button" onclick="SR5GMMissionBriefing.openLinkedHost('${esc(m.linkedHostId)}')" class="md-btn-tonal py-1 px-2 text-xs shrink-0" title="Open linked Matrix Host">Open &rarr;</button>` : ''}
                </div>
              </div>
            </div>

            <div>
              <label class="md-overline block mb-1">Mission Briefing Summary (Shown to Players)</label>
              <textarea rows="2" onchange="SR5GMMissionBriefing.setField('summary', this.value)" class="md-input w-full text-xs">${esc(m.summary || "")}</textarea>
            </div>

            <!-- PAYOUT & NEGOTIATION TRACKER -->
            <div class="md-card-inner p-4 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="md-overline">Payout &amp; Mr. Johnson Negotiation (Per Runner)</span>
                <button type="button" onclick="SR5GMMissionBriefing.payActiveRunner()" class="md-btn-tonal py-1 px-3 text-xs" title="Log negotiated payout to active runner's ledger">+ Log to Ledger</button>
              </div>

              <div class="gm-grid-4 mono">
                <div>
                  <label class="md-overline block text-[10px] mb-1">Base Offer (&yen;)</label>
                  <input type="number" step="500" min="0" value="${m.basePay}" onchange="SR5GMMissionBriefing.setField('basePay', this.value)" class="md-input w-full py-1 px-2.5 font-bold text-xs" />
                </div>
                <div>
                  <label class="md-overline block text-[10px] mb-1">+&yen; / Net Hit</label>
                  <input type="number" step="100" min="0" value="${m.bonusPerHit}" onchange="SR5GMMissionBriefing.setField('bonusPerHit', this.value)" class="md-input w-full py-1 px-2.5 font-bold text-xs" />
                </div>
                <div>
                  <label class="md-overline block text-[10px] mb-1">Upfront (%)</label>
                  <input type="number" step="5" min="0" max="100" value="${m.upfrontPct}" onchange="SR5GMMissionBriefing.setField('upfrontPct', this.value)" class="md-input w-full py-1 px-2.5 font-bold text-xs" />
                </div>
                <div>
                  <label class="md-overline block text-[10px] mb-1">Karma Reward</label>
                  <input type="number" min="0" max="30" value="${m.karmaReward}" onchange="SR5GMMissionBriefing.setField('karmaReward', this.value)" class="md-input w-full py-1 px-2.5 font-bold text-xs" />
                </div>
              </div>

              <div class="md-card-high p-3 rounded-xl flex flex-wrap items-center justify-between gap-3 mono">
                <div class="flex items-center gap-2">
                  <span class="md-body-sm">Negotiation Net Hits:</span>
                  <button aria-label="Decrease" type="button" onclick="SR5GMMissionBriefing.modNegHits(-1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                  <span class="w-7 text-center font-bold text-sm" style="color: var(--md-primary);">${m.negHits >= 0 ? '+' + m.negHits : m.negHits}</span>
                  <button aria-label="Increase" type="button" onclick="SR5GMMissionBriefing.modNegHits(1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="md-badge-secondary px-2.5 py-1">Upfront: <b>${pay.upfront.toLocaleString()}&yen;</b></span>
                  <span class="md-badge-secondary px-2.5 py-1">Delivery: <b>${pay.onDelivery.toLocaleString()}&yen;</b></span>
                  <span class="md-badge-tertiary px-3 py-1 font-bold text-sm">Total: ${pay.total.toLocaleString()}&yen; + ${m.karmaReward}K</span>
                </div>
              </div>
            </div>
          </section>

          <!-- OBJECTIVES & CLUES SIDE-BY-SIDE -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-5 items-start text-xs">
            <section class="md-card p-5 space-y-3">
              <div class="flex items-center justify-between">
                <div>
                  <span class="md-overline">Run Checklist</span>
                  <h3 class="md-title">Objectives &amp; Sub-Goals</h3>
                </div>
                <span class="md-badge-primary px-2.5 py-0.5 mono font-bold">${doneObjs}/${totalObjs}</span>
              </div>

              <div class="flex flex-wrap gap-1.5">
                <input type="text" value="${esc(draftObjText)}" oninput="SR5GMMissionBriefing.setDraft('objText', this.value)" placeholder="Add objective or bonus sub-goal..." class="md-input flex-1 min-w-[140px] py-1" />
                <select onchange="SR5GMMissionBriefing.setDraft('objType', this.value)" class="md-select py-1 text-xs">
                  <option value="Primary" ${draftObjType === 'Primary' ? 'selected' : ''}>Primary</option>
                  <option value="Sub-Goal" ${draftObjType === 'Sub-Goal' ? 'selected' : ''}>Sub-Goal</option>
                </select>
                <button type="button" onclick="SR5GMMissionBriefing.addObjective()" class="md-btn-filled py-1 px-3">+ Add</button>
              </div>

              <div class="space-y-1.5">
                ${(m.objectives || []).map((o, idx) => {
                  const stCls = o.status === "Complete" ? "md-badge-primary" : (o.status === "Failed" ? "md-badge-error" : "md-badge-secondary");
                  return `
                    <div class="md-card-inner p-2.5 flex items-start justify-between gap-2">
                      <div class="min-w-0 flex-1">
                        <span class="${o.type === 'Primary' ? 'md-badge-tertiary' : 'md-badge-secondary'} px-1.5 py-0.5 mono text-[10px] font-bold mr-1">${esc(o.type)}</span>
                        <span class="${o.status === 'Complete' ? 'line-through opacity-70' : ''}">${esc(o.text)}</span>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="SR5GMMissionBriefing.cycleObjective(${idx})" class="${stCls} px-2 py-0.5 mono text-[10px] font-bold border-0 cursor-pointer">${esc(o.status)}</button>
                        <button aria-label="Remove" type="button" onclick="SR5GMMissionBriefing.removeObjective(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                    </div>
                  `;
                }).join("") || '<div class="md-body-sm">No objectives added yet.</div>'}
              </div>
            </section>

            <section class="md-card p-5 space-y-3">
              <div class="flex items-center justify-between">
                <div>
                  <span class="md-overline">Legwork &amp; Paydata Intel</span>
                  <h3 class="md-title">Known Clues (${visibleClues.length})</h3>
                </div>
                <span class="md-body-sm mono">Only Revealed clues export</span>
              </div>

              ${!playerSafeMode ? `
                <div class="space-y-1.5">
                  <input type="text" value="${esc(draftClueText)}" oninput="SR5GMMissionBriefing.setDraft('clueText', this.value)" placeholder="Add legwork clue or site intel..." class="md-input w-full py-1" />
                  <div class="flex items-center justify-between gap-2">
                    <button type="button" onclick="SR5GMMissionBriefing.setDraft('clueRev')" class="md-chip ${draftClueRevealed ? 'selected' : ''}" style="height:26px; padding:0 10px;">
                      ${draftClueRevealed ? '&#10003; Revealed to Players' : 'GM Hidden'}
                    </button>
                    <button type="button" onclick="SR5GMMissionBriefing.addClue()" class="md-btn-filled py-1 px-3">+ Add Clue</button>
                  </div>
                </div>
              ` : `
                <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                  <span class="md-body-sm">Player-Safe View hides GM clue controls &amp; unrevealed intel.</span>
                  <button type="button" onclick="SR5GMMissionBriefing.togglePlayerSafe()" class="md-btn-tonal py-0.5 px-2 text-[11px] shrink-0">GM Full View</button>
                </div>
              `}

              <div class="space-y-1.5">
                ${visibleClues.map(({ c, idx }) => `
                  <div class="md-card-inner p-2.5 flex items-start justify-between gap-2">
                    <div class="min-w-0 flex-1 leading-relaxed">${esc(c.text)}</div>
                    ${!playerSafeMode ? `
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="SR5GMMissionBriefing.pushClueToEvidenceBoard(${idx})" class="md-btn-outlined py-0.5 px-1.5 mono text-[10px]" title="Pin this clue to Evidence Board">+ Board</button>
                        <button type="button" onclick="SR5GMMissionBriefing.toggleClueReveal(${idx})" class="${c.revealed ? 'md-badge-primary' : 'md-badge-secondary'} px-2 py-0.5 mono text-[10px] font-bold border-0 cursor-pointer">${c.revealed ? 'REVEALED' : 'HIDDEN'}</button>
                        <button aria-label="Remove" type="button" onclick="SR5GMMissionBriefing.removeClue(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                    ` : ''}
                  </div>
                `).join("") || '<div class="md-body-sm">No clues revealed yet.</div>'}
              </div>
            </section>
          </div>

          <!-- CUSTOM BRIEFING ENTRIES -->
          <section class="md-card p-5 space-y-3 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="md-overline">Custom Mission Modules</span>
                <h3 class="md-title">Custom Entries (${visibleCustoms.length})</h3>
              </div>
              <span class="md-body-sm">Add Comms, Security Rosters, Exfil Routes or NPC Hooks</span>
            </div>

            ${!playerSafeMode ? `
              <div class="md-card-inner p-3 space-y-2">
                <div class="flex flex-wrap gap-2">
                  <input type="text" value="${esc(draftCustomTitle)}" oninput="SR5GMMissionBriefing.setDraft('customTitle', this.value)" placeholder="Entry title (e.g. Security Shift Roster)..." class="md-input flex-1 min-w-[160px] py-1" />
                  <button type="button" onclick="SR5GMMissionBriefing.setDraft('customGmOnly')" class="md-chip ${draftCustomGmOnly ? 'selected' : ''}" style="height:28px;">
                    ${draftCustomGmOnly ? '&#128274; GM Only' : 'Player Visible'}
                  </button>
                  <button type="button" onclick="SR5GMMissionBriefing.addCustomEntry()" class="md-btn-filled py-1 px-3">+ Add Entry</button>
                </div>
                <textarea rows="2" oninput="SR5GMMissionBriefing.setDraft('customBody', this.value)" placeholder="Details, frequencies, passwords, patrol timing..." class="md-input w-full text-xs">${esc(draftCustomBody)}</textarea>
              </div>
            ` : `
              <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                <span class="md-body-sm">Player-Safe View hides the Add Entry form &amp; GM-only entries.</span>
                <button type="button" onclick="SR5GMMissionBriefing.togglePlayerSafe()" class="md-btn-tonal py-0.5 px-2 text-[11px] shrink-0">GM Full View</button>
              </div>
            `}

            <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              ${visibleCustoms.map(({ ce, idx }) => `
                <div class="md-card-inner p-3 space-y-1.5" style="${ce.gmOnly ? 'border-left: 3px solid var(--md-error);' : ''}">
                  <div class="flex items-center justify-between gap-2">
                    <b class="text-sm truncate">${esc(ce.title)}</b>
                    ${!playerSafeMode ? `
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="SR5GMMissionBriefing.toggleCustomEntryScope(${idx})" class="${ce.gmOnly ? 'md-badge-error' : 'md-badge-primary'} px-2 py-0.5 mono text-[10px] font-bold border-0 cursor-pointer">${ce.gmOnly ? 'GM ONLY' : 'PLAYER VISIBLE'}</button>
                        <button aria-label="Remove" type="button" onclick="SR5GMMissionBriefing.removeCustomEntry(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                    ` : ''}
                  </div>
                  <div class="md-body-sm leading-relaxed">${esc(ce.body)}</div>
                </div>
              `).join("") || '<div class="md-body-sm">No custom entries added yet.</div>'}
            </div>
          </section>
        </div>

        <!-- RIGHT: GM SIDEBAR (MISSION FILES, TACTICAL SITE MAP LAUNCHER & GM SECRETS) -->
        <aside class="min-w-0 space-y-4">
          <!-- SAVED MISSION FILES -->
          <section class="md-card p-5 space-y-3 text-xs">
            <div>
              <span class="md-overline">Campaign Contracts</span>
              <h3 class="md-title">Mission Files (${missions.length})</h3>
            </div>
            <div class="grid grid-cols-3 gap-1.5">
              <label class="md-btn-tonal py-1 px-2 text-[11px] text-center cursor-pointer">
                <span>Import</span>
                <input type="file" accept=".json" onchange="SR5GMMissionBriefing.importJson(this)" class="hidden" />
              </label>
              <button type="button" onclick="SR5GMMissionBriefing.exportJson()" class="md-btn-outlined py-1 px-2 text-[11px]">Export</button>
              <button type="button" onclick="if(window.SR5SyncBackup?.exportGmPrepPack) SR5SyncBackup.exportGmPrepPack()" title="Export full GM Prep Pack (.json)" class="md-btn-outlined py-1 px-2 text-[11px]">Prep Pack</button>
            </div>

            <div class="space-y-2">
              ${missions.map((item, idx) => {
                const sel = item.id === m.id;
                const p = calcPayout(item);
                return `
                  <div class="${sel ? 'md-card-high' : 'md-card-inner'} p-3 flex items-center justify-between gap-2" style="${sel ? 'outline: 1px solid var(--md-primary);' : ''}">
                    <button type="button" onclick="SR5GMMissionBriefing.selectMission(${idx})" class="flex-1 min-w-0 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit">
                      <div class="font-bold text-sm truncate">${esc(item.title)}</div>
                      <div class="md-body-sm mono">${esc(item.status)} | ${p.total.toLocaleString()}&yen; | ${item.karmaReward}K</div>
                    </button>
                    <div class="flex items-center gap-1 shrink-0">
                      <button type="button" onclick="SR5GMMissionBriefing.cloneMission(${idx})" title="Clone Mission" class="md-btn-outlined py-0.5 px-2 text-[10px]">Clone</button>
                      ${missions.length > 1 ? `<button aria-label="Remove" type="button" onclick="SR5GMMissionBriefing.deleteMission(${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>` : ''}
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </section>

          <!-- TACTICAL SITE MAP LAUNCHER -->
          <section class="md-card p-5 space-y-3 text-xs">
            <div class="space-y-0.5">
              <span class="md-overline">Tactical Blueprint &amp; Overlays</span>
              <h3 class="md-title">${esc(bpLabel)}</h3>
              <div class="md-body-sm mono">${(m.drawShapes || []).length} shapes &bull; ${(m.mapPins || []).length} pins &bull; PHY ${layerCounts.physical} / MTX ${layerCounts.matrix} / AST ${layerCounts.astral}</div>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <button type="button" onclick="SR5GMMissionBriefing.openSiteMapTab()" class="md-btn-filled flex-1 py-1.5 px-3 text-xs">Open Site Map &rarr;</button>
              <button type="button" onclick="SR5GMMissionBriefing.pushMapToTableMode()" class="md-btn-tonal py-1.5 px-2.5 text-xs" title="Push player-safe blueprint (excluding GM-only items) to Table Mode">Push to Table</button>
            </div>
          </section>

          <!-- GM EYES ONLY SECRETS (ALWAYS VISIBLE IN GM SIDEBAR) -->
          ${!playerSafeMode ? `
            <section class="md-card p-5 space-y-2 text-xs" style="border-left: 3px solid var(--md-error);">
              <span class="md-overline block" style="color: var(--md-error);">GM Eyes Only // Twist &amp; Hidden Agenda</span>
              <textarea rows="4" onchange="SR5GMMissionBriefing.setField('gmSecrets', this.value)" placeholder="Secret employer, double-cross trigger, rival team..." class="md-input w-full text-xs">${esc(m.gmSecrets || "")}</textarea>
              <div class="md-body-sm text-[11px]">Excluded from Player Handout &amp; Table Mode.</div>
            </section>
          ` : ''}
        </aside>
      </div>
    `;
  }

  function renderLayersPanel(m) {
    const shapes = m.drawShapes || [];
    const pins = m.mapPins || [];
    const totalCount = shapes.length + pins.length;
    const planeOrder = ["physical", "matrix", "astral"];

    const groupsHtml = planeOrder.map(planeId => {
      const ly = MAP_LAYERS[planeId];
      if (!ly) return "";
      const items = [];
      shapes.forEach((sh, idx) => {
        if (playerSafeMode && sh.gmOnly) return;
        if (resolveItemLayer("shape", sh) !== planeId) return;
        const badge = String(sh.t || "shape").toUpperCase().slice(0, 4);
        const label = sh.name || sh.txt || `${badge} #${idx + 1}`;
        items.push({ kind: "shape", idx, badge, label, hidden: Boolean(sh.hidden), locked: Boolean(sh.locked), gmOnly: Boolean(sh.gmOnly) });
      });
      pins.forEach((p, idx) => {
        if (playerSafeMode && p.gmOnly) return;
        if (resolveItemLayer("pin", p) !== planeId) return;
        const info = PIN_TYPES[p.type] || PIN_TYPES.entry;
        items.push({ kind: "pin", idx, badge: info.short, label: p.label || info.label, hidden: Boolean(p.hidden), locked: Boolean(p.locked), gmOnly: Boolean(p.gmOnly) });
      });
      const isVis = visibleLayers[planeId] !== false;
      const isLocked = Boolean(lockedLayers[planeId]);
      const isCollapsed = Boolean(collapsedLayers[planeId]) || !isVis;

      return `
        <div class="md-card-inner p-2 space-y-1.5">
          <div class="flex items-center justify-between gap-1">
            <button type="button" onclick="SR5GMMissionBriefing.toggleLayerPanelCollapse('${planeId}')" class="flex items-center gap-1.5 min-w-0 bg-transparent border-0 p-0 cursor-pointer text-inherit text-left">
              <span class="mono text-[10px] opacity-70">${isCollapsed ? '&#9656;' : '&#9662;'}</span>
              <span class="inline-block w-2 h-2 rounded-full shrink-0" style="background:${ly.color};"></span>
              <span class="font-bold text-[11px] truncate">${esc(ly.label)}</span>
              <span class="mono text-[10px] opacity-65">(${items.length})</span>
            </button>
            <div class="flex items-center gap-1 shrink-0">
              <button type="button" onclick="SR5GMMissionBriefing.toggleLayerVisibility('${planeId}')" title="${isVis ? 'Hide plane' : 'Show plane'}"
                class="md-btn-outlined py-0 px-1.5 text-[10px] ${isVis ? '' : 'opacity-45'}">${isVis ? 'Show' : 'Off'}</button>
              <button type="button" onclick="SR5GMMissionBriefing.toggleLayerLock('${planeId}')" title="${isLocked ? 'Unlock plane' : 'Lock plane'}"
                class="${isLocked ? 'md-badge-error' : 'md-btn-outlined'} py-0 px-1.5 text-[10px] border-0 cursor-pointer">${isLocked ? 'Locked' : 'Lock'}</button>
            </div>
          </div>
          ${!isCollapsed ? `
            <div class="space-y-1 max-h-36 overflow-y-auto pr-0.5">
              ${items.map(it => {
                const isSel = selectedObj && selectedObj.kind === it.kind && selectedObj.idx === it.idx;
                return `
                  <div class="flex items-center justify-between gap-1 px-1.5 py-1 rounded text-[11px] ${it.hidden ? 'opacity-45' : ''}"
                    style="background:${isSel ? 'var(--md-surface-container-highest)' : 'var(--md-surface-container-low)'}; ${isSel ? 'outline:1px solid var(--md-primary);' : ''}">
                    <button type="button" onclick="SR5GMMissionBriefing.selectMapItem('${it.kind}', ${it.idx})" class="flex items-center gap-1.5 min-w-0 flex-1 bg-transparent border-0 p-0 cursor-pointer text-inherit text-left">
                      <span class="mono text-[9px] px-1 rounded font-bold shrink-0" style="background:rgba(122,212,230,0.12); color:${ly.color};">${esc(it.badge)}</span>
                      <span class="truncate">${esc(it.label)}</span>
                      ${it.gmOnly ? `<span class="mono text-[9px] shrink-0" style="color:var(--md-error);">GM</span>` : ''}
                    </button>
                    <div class="flex items-center gap-0.5 shrink-0 mono">
                      ${it.kind === "shape" ? `
                        <button type="button" onclick="SR5GMMissionBriefing.reorderShape(${it.idx}, 1)" title="Bring forward" class="md-icon-btn w-5 h-5 text-[10px]">&uarr;</button>
                        <button type="button" onclick="SR5GMMissionBriefing.reorderShape(${it.idx}, -1)" title="Send backward" class="md-icon-btn w-5 h-5 text-[10px]">&darr;</button>
                      ` : ''}
                      <button type="button" onclick="SR5GMMissionBriefing.toggleItemHidden('${it.kind}', ${it.idx})" title="${it.hidden ? 'Show object' : 'Hide object'}" class="md-icon-btn w-5 h-5 text-[10px]">${it.hidden ? '&#9675;' : '&#9679;'}</button>
                      <button type="button" onclick="SR5GMMissionBriefing.toggleItemLocked('${it.kind}', ${it.idx})" title="${it.locked ? 'Unlock object' : 'Lock object'}" class="md-icon-btn w-5 h-5 text-[10px] ${it.locked ? 'text-red-400' : ''}">${it.locked ? 'L' : 'U'}</button>
                    </div>
                  </div>
                `;
              }).join("") || `<div class="md-body-sm text-[10px] px-1 opacity-60">No objects on ${esc(ly.label)} layer.</div>`}
            </div>
          ` : ''}
        </div>
      `;
    }).join("");

    return `
      <section class="md-card p-4 space-y-2.5 text-xs">
        <div class="flex items-center justify-between gap-2">
          <div>
            <span class="md-overline">CAD Object Tree</span>
            <h3 class="md-title">Layers &amp; Objects (${totalCount})</h3>
          </div>
          <span class="md-body-sm mono text-[10px]">&#9679;=Vis &bull; L=Lock</span>
        </div>
        <div class="space-y-2">${groupsHtml}</div>
      </section>
    `;
  }

  function renderSiteMapPanel(gmState) {
    const m = getActive();
    if (!m) return "";
    syncMissionToActiveFloor(m);
    const activeIdx = Math.max(0, missions.findIndex(x => x.id === m.id));
    const floors = m.mapFloors || [];
    const activeFloor = floors.find(f => f.id === m.activeFloorId) || floors[0];
    const activeFloorIdx = Math.max(0, floors.findIndex(f => f.id === activeFloor?.id));
    const canUndo = (undoMap.get(m.id)?.length || 0) > 0;
    const canRedo = (redoMap.get(m.id)?.length || 0) > 0;
    const storage = getStorageStats();

    const is3D = Boolean(window.SR5GMSiteMap3DHolo && window.SR5GMSiteMap3DHolo.is3DMode());
    const contextBarHtml = `
        <!-- ACTIVE MISSION CONTEXT BAR -->
        <div class="md-card p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div class="flex flex-wrap items-center gap-2 min-w-0">
            <span class="md-overline">Active Mission Map:</span>
            <select onchange="SR5GMMissionBriefing.selectMission(Number(this.value))" class="md-select py-1 px-2.5 text-xs font-bold min-w-[200px]">
              ${missions.map((item, idx) => `<option value="${idx}" ${idx === activeIdx ? 'selected' : ''}>${esc(item.title)} (${esc(item.status)})</option>`).join("")}
            </select>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            ${window.SR5GMSiteMap3DHolo ? `
              <div class="inline-flex items-center rounded-lg overflow-hidden border md-divider mono" role="group" aria-label="Site Map View Mode">
                <button type="button" onclick="SR5GMSiteMap3DHolo.set3DMode(false)" class="${!is3D ? 'md-btn-filled' : 'md-btn-outlined'} py-1 px-3 text-xs font-bold" style="border:0; border-radius:0;">2D CAD Edit</button>
                <button type="button" onclick="SR5GMSiteMap3DHolo.set3DMode(true)" class="${is3D ? 'md-btn-filled' : 'md-btn-outlined'} py-1 px-3 text-xs font-bold" style="border:0; border-radius:0;">&#9635; 3D Holo View</button>
              </div>
            ` : ''}
            <button type="button" onclick="SR5GMMissionBriefing.togglePlayerSafe()" class="md-chip ${playerSafeMode ? 'selected' : ''}">
              ${playerSafeMode ? '&#10003; Player-Safe View ON' : 'GM Full View'}
            </button>
            <button type="button" onclick="SR5GMMissionBriefing.openMissionFilesTab()" class="md-btn-outlined py-1 px-2.5 text-xs">&larr; Open Mission File</button>
          </div>
        </div>
    `;

    if (is3D && window.SR5GMSiteMap3DHolo) {
      return `
        <div class="space-y-4">
          ${contextBarHtml}
          ${window.SR5GMSiteMap3DHolo.renderPanel(m, { playerSafe: playerSafeMode })}
        </div>
      `;
    }

    return `
      <div class="space-y-4">
        ${contextBarHtml}

        <!-- MULTI-FLOOR / LEVEL & ELEVATION VIEWS BAR -->
        <div class="md-card p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex flex-wrap items-center gap-1.5 min-w-0">
            <span class="md-overline mr-1">Levels &amp; Views (${floors.length}):</span>
            ${floors.filter(f => f.viewType !== "elevation").map(fl => {
              const isAct = fl.id === activeFloor?.id;
              const cnt = (fl.drawShapes?.length || 0) + (fl.mapPins?.length || 0);
              return `
                <button type="button" onclick="SR5GMMissionBriefing.selectFloor('${esc(fl.id)}')"
                  class="md-chip py-0.5 px-2.5 text-xs ${isAct ? 'selected' : ''}" style="height:28px;">
                  ${esc(fl.name)} <span class="mono text-[10px] opacity-75 ml-1">(${cnt})</span>
                </button>
              `;
            }).join("")}
            <button type="button" onclick="SR5GMMissionBriefing.addFloor('', false)" class="md-btn-tonal py-0.5 px-2 text-xs" style="height:28px;" title="Add blank plan floor">+ Floor</button>
            <button type="button" onclick="SR5GMMissionBriefing.addFloor('', true)" class="md-btn-outlined py-0.5 px-2 text-xs" style="height:28px;" title="Duplicate current floor layout">+ Dup</button>
            ${floors.some(f => f.viewType === "elevation") ? `
              <span class="opacity-35 px-0.5">|</span>
              ${floors.filter(f => f.viewType === "elevation").map(el => {
                const isAct = el.id === activeFloor?.id;
                return `
                  <button type="button" onclick="SR5GMMissionBriefing.selectFloor('${esc(el.id)}')"
                    class="md-chip py-0.5 px-2 text-xs mono ${isAct ? 'selected' : ''}" style="height:28px;" title="${esc(el.name)}">
                    ${esc(el.direction || "E")}: ${esc(el.name.replace(" Facade", ""))}
                  </button>
                `;
              }).join("")}
            ` : `
              <button type="button" onclick="SR5GMMissionBriefing.addCardinalElevations()" class="md-btn-outlined py-0.5 px-2 text-xs" style="height:28px;" title="Add North / East / West / South 2D facade elevation views with floor datum lines">+ N/E/W/S</button>
            `}
          </div>
          ${activeFloor ? `
            <div class="flex flex-wrap items-center gap-1.5 shrink-0">
              ${activeFloor.viewType === "elevation" ? `
                <select onchange="SR5GMMissionBriefing.setFloorHeight(this.value)" title="Floor-to-floor height (meters)" class="md-select py-0.5 px-2 text-xs mono">
                  ${[2.5, 3, 3.5, 4, 5, 6].map(fh => `<option value="${fh}" ${Number(m.floorHeightMeters || 3) === fh ? 'selected' : ''}>Floor H: ${fh}m</option>`).join("")}
                </select>
              ` : (floors.filter(f => f.viewType !== "elevation").length > 1 ? `
                <select onchange="SR5GMMissionBriefing.setFloorUnderlay(this.value)" title="Ghost another plan floor underneath as a drafting underlay" class="md-select py-0.5 px-2 text-xs">
                  <option value="">Underlay: None</option>
                  ${floors.filter(f => f.viewType !== "elevation" && f.id !== activeFloor.id).map(uf => `<option value="${esc(uf.id)}" ${activeFloor.underlayFloorId === uf.id ? 'selected' : ''}>Underlay: ${esc(uf.name)}</option>`).join("")}
                </select>
              ` : '')}
              <input type="text" value="${esc(activeFloor.name)}" onchange="SR5GMMissionBriefing.renameFloor('${esc(activeFloor.id)}', this.value)" aria-label="Floor name" placeholder="Floor name..." class="md-input py-0.5 px-2 text-xs w-32" />
              <button type="button" onclick="SR5GMMissionBriefing.moveFloor('${esc(activeFloor.id)}', -1)" ${activeFloorIdx <= 0 ? 'disabled' : ''} title="Move left" class="md-icon-btn w-7 h-7 text-xs disabled:opacity-30">&larr;</button>
              <button type="button" onclick="SR5GMMissionBriefing.moveFloor('${esc(activeFloor.id)}', 1)" ${activeFloorIdx >= floors.length - 1 ? 'disabled' : ''} title="Move right" class="md-icon-btn w-7 h-7 text-xs disabled:opacity-30">&rarr;</button>
              ${floors.length > 1 ? `<button type="button" onclick="SR5GMMissionBriefing.deleteFloor('${esc(activeFloor.id)}')" title="Delete view" class="md-btn-error py-0.5 px-2 text-xs" style="height:28px;">Delete</button>` : ''}
            </div>
          ` : ''}
        </div>

        <div class="gm-split-main">
          <!-- LEFT: FULL INTERACTIVE VECTOR DRAWING STUDIO -->
          <div class="min-w-0 space-y-4">
            <section class="md-card p-4 space-y-2.5 text-xs">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  ${(() => {
                    if (activeFloor?.viewType === "elevation") {
                      const dirNames = { N: "North", E: "East", W: "West", S: "South" };
                      const projCount = collectMapKeyEntries(m, playerSafeMode, true).length;
                      return `<h3 class="md-title">${dirNames[activeFloor.direction] || "Side"} Elevation (${projCount} Projected)</h3>`;
                    }
                    return `<h3 class="md-title">Site Map (${(m.drawShapes || []).length} Shapes &bull; ${(m.mapPins || []).length} Pins)</h3>`;
                  })()}
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                  <select onchange="SR5GMMissionBriefing.setGridScale(this.value)" title="Grid scale (meters per minor square)" class="md-select py-1 px-2 text-xs mono">
                    ${[1, 2, 3, 5, 10].map(sc => `<option value="${sc}" ${Number(m.gridScaleMeters || 1) === sc ? 'selected' : ''}>1 sq = ${sc}m</option>`).join("")}
                  </select>
                  <details data-swn-file-menu="true" class="relative">
                    <summary class="md-btn-outlined py-1 px-2.5 text-xs cursor-pointer list-none select-none">File &amp; Clear &#9662;</summary>
                    <div class="md-card-high p-2.5 rounded-lg space-y-2 text-xs shadow-lg" style="position:absolute; right:0; top:calc(100% + 4px); z-index:40; min-width:220px; border:1px solid var(--md-outline-variant);">
                      <div class="space-y-1">
                        <span class="md-overline text-[10px]">Multi-Floor Presets (v2.2)</span>
                        <select onchange="if(this.value){SR5GMMissionBriefing.applyMultiFloorPreset(this.value); this.value='';}" class="md-select w-full py-1 text-xs">
                          <option value="">Load Multi-Floor Preset...</option>
                          ${Object.values(MULTI_FLOOR_PRESETS || {}).map((pr) => `<option value="${esc(pr.id)}">${esc(pr.label)}</option>`).join("")}
                        </select>
                      </div>
                      <div class="space-y-1 pt-1 border-t md-divider">
                        <span class="md-overline text-[10px]">Reusable Map Templates (${mapTemplates.length})</span>
                        <button type="button" onclick="const n=prompt('Template name:', (SR5GMMissionBriefing.getActiveMission()?.title || 'Site') + ' Template'); if(n) SR5GMMissionBriefing.saveCurrentMapAsTemplate(n);" class="md-btn-tonal w-full py-1 px-2 text-[11px]">+ Save Current Map as Template</button>
                        ${mapTemplates.length ? `
                          <select onchange="if(this.value){SR5GMMissionBriefing.loadMapTemplate(this.value); this.value='';}" class="md-select w-full py-1 text-xs">
                            <option value="">Load Saved Template...</option>
                            ${mapTemplates.map((t) => `<option value="${esc(t.id)}">${esc(t.name)} (${(t.floors || []).length}F)</option>`).join("")}
                          </select>
                        ` : ""}
                      </div>
                      <div class="space-y-1 pt-1 border-t md-divider">
                        <span class="md-overline text-[10px]">Single-Floor Blueprint</span>
                        <select onchange="SR5GMMissionBriefing.setField('blueprint', this.value)" class="md-select w-full py-1 text-xs">
                          ${Object.entries(BLUEPRINTS).map(([k, bp]) => `<option value="${k}" ${m.blueprint === k ? 'selected' : ''}>${esc(bp.label)}</option>`).join("")}
                        </select>
                      </div>
                      <div class="grid grid-cols-2 gap-1.5 pt-1 border-t md-divider">
                        <label class="md-btn-outlined py-1 px-2 text-[11px] text-center cursor-pointer" title="Upload PNG/JPG floorplan image under this floor">
                          <span>Trace Img</span>
                          <input type="file" accept="image/*" onchange="SR5GMMissionBriefing.uploadFloorBgImage(this)" class="hidden" />
                        </label>
                        <button type="button" onclick="SR5GMMissionBriefing.exportMapSvg()" class="md-btn-tonal py-1 px-2 text-[11px]">Export .SVG</button>
                        <button type="button" onclick="SR5GMMissionBriefing.exportMapJson()" class="md-btn-outlined py-1 px-2 text-[11px]">Export .JSON</button>
                        <label class="md-btn-outlined py-1 px-2 text-[11px] text-center cursor-pointer">
                          <span>Load .JSON</span>
                          <input type="file" accept=".json" onchange="SR5GMMissionBriefing.importMapJson(this)" class="hidden" />
                        </label>
                      </div>
                      <div class="grid grid-cols-2 gap-1.5 pt-1 border-t md-divider">
                        <button type="button" onclick="SR5GMMissionBriefing.clearDrawings()" class="md-btn-error py-1 px-2 text-[11px]">Clear Shapes</button>
                        <button type="button" onclick="SR5GMMissionBriefing.clearMapPins()" class="md-btn-error py-1 px-2 text-[11px]">Clear Pins</button>
                      </div>
                    </div>
                  </details>
                  <button type="button" onclick="SR5GMMissionBriefing.pushMapToTableMode()" class="md-btn-filled py-1 px-2.5 text-xs" title="Push player-safe blueprint (excluding GM-only items) to Table Mode">Push to Table Mode</button>
                </div>
              </div>

              ${activeFloor?.bgImage?.dataUrl ? `
                <div class="md-card-inner p-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="md-overline">Trace Image:</span>
                    <span class="mono truncate max-w-[160px]">${esc(activeFloor.bgImage.name || "floorplan")}</span>
                    <label class="flex items-center gap-1.5 text-[11px] mono">
                      <span>Opacity</span>
                      <input type="range" min="0.1" max="1" step="0.05" value="${activeFloor.bgImage.opacity ?? 0.45}" oninput="SR5GMMissionBriefing.setFloorBgOpacity(this.value)" class="w-20" />
                      <span>${Math.round((activeFloor.bgImage.opacity ?? 0.45) * 100)}%</span>
                    </label>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <button type="button" onclick="SR5GMMissionBriefing.toggleFloorBgVisible()" class="swn-chip-tonal ${activeFloor.bgImage.visible !== false ? 'is-active' : ''}" style="height:24px;">${activeFloor.bgImage.visible !== false ? 'Visible' : 'Hidden'}</button>
                    <button type="button" onclick="SR5GMMissionBriefing.clearFloorBgImage()" class="md-btn-error py-0 px-2 text-[10px]" style="height:24px;">Remove</button>
                  </div>
                </div>
              ` : ''}

              <!-- COMPACT SINGLE-ROW OVERLAY & LAYER BAR (THEME-COMPLIANT TONAL TOGGLES) -->
              <div class="md-card-inner px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="md-overline mr-0.5">Focus:</span>
                  ${Object.values(OVERLAY_MODES).map(om => `
                    <button type="button" onclick="SR5GMMissionBriefing.setOverlayMode('${om.id}')" title="${esc(om.tip)}"
                      class="swn-chip-tonal ${overlayMode === om.id ? 'is-active' : ''}" style="height:24px;">
                      ${esc(om.label)}
                    </button>
                  `).join("")}
                  <span class="opacity-30 px-0.5">|</span>
                  ${Object.values(MAP_LAYERS).map(ly => `
                    <button type="button" onclick="SR5GMMissionBriefing.toggleLayerVisibility('${ly.id}')" title="Toggle ${esc(ly.label)} layer visibility"
                      class="swn-chip-tonal ${visibleLayers[ly.id] ? 'is-active' : ''}" style="height:24px;">
                      <span class="inline-block w-2 h-2 rounded-full" style="background:${ly.color};"></span>${esc(ly.short)}
                    </button>
                  `).join("")}
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                  <select onchange="SR5GMMissionBriefing.setActiveLayer(this.value)" title="Active drawing layer" class="md-select py-0.5 px-2 text-[11px]">
                    ${Object.values(MAP_LAYERS).map(ly => `<option value="${ly.id}" ${activeLayer === ly.id ? 'selected' : ''}>Draw: ${esc(ly.short)}</option>`).join("")}
                  </select>
                  <select onchange="if(this.value){SR5GMMissionBriefing.stampOverlayPreset(this.value); this.value='';}" title="Stamp a quick Matrix or Astral overlay zone" class="md-select py-0.5 px-2 text-[11px]">
                    <option value="">+ Quick Overlay...</option>
                    ${Object.values(OVERLAY_PRESETS).map(pr => `<option value="${pr.id}">${esc(pr.label)}</option>`).join("")}
                  </select>
                </div>
              </div>

              <!-- ORGANIZED 2-ROW CAD TOOL RIBBON -->
              <div class="swn-draw-bar flex-col items-stretch gap-2" data-swn-toolbar-ribbon="true">
                ${(() => {
                  const byId = Object.fromEntries(DRAW_TOOLS.map(t => [t.id, t]));
                  const btn = (id, extraCls = "") => {
                    const t = byId[id];
                    if (!t) return "";
                    return `<button type="button" onclick="SR5GMMissionBriefing.setDrawTool('${t.id}')" title="${esc(t.tip)}" class="md-chip py-0.5 px-2.5 text-xs ${drawTool === t.id ? 'selected' : ''} ${extraCls}" style="height:28px;">${esc(t.label)}${t.key ? `<span class="mono text-[9px] opacity-60 ml-1">${esc(t.key)}</span>` : ''}</button>`;
                  };
                  const secondaryIds = ["zone", "route", "freehand", "text", "fog", "measure", "erase"];
                  const activeSecondary = secondaryIds.includes(drawTool) ? DRAW_TOOLS.find(t => t.id === drawTool) : null;
                  return `
                    <!-- ROW 1: PRIMARY TOOLS + MORE DRAWER + ACTIONS -->
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <div class="swn-draw-group" title="Primary CAD Tools (Select, Wall, Room, Door, Pin)">
                          ${btn("pan")}${btn("wall")}${btn("room")}${btn("door")}${btn("pin")}
                        </div>
                        <details class="relative inline-block">
                          <summary class="md-chip py-0.5 px-2.5 text-xs cursor-pointer list-none ${activeSecondary ? 'selected' : ''}" style="height:28px;" title="More CAD tools: Zone, Route/Duct, Freehand, Text, Fog, Measure, Erase">
                            <span>${activeSecondary ? `More: ${esc(activeSecondary.label)}` : "More Tools"} &#9662;</span>
                          </summary>
                          <div class="md-card-high p-2 rounded-xl shadow-xl flex flex-wrap gap-1.5" style="position:absolute; top:32px; left:0; z-index:40; min-width:300px; border:1px solid var(--md-outline-variant);">
                            ${secondaryIds.map(id => btn(id)).join("")}
                            <div class="w-full pt-1.5 mt-1 border-t md-divider flex flex-wrap items-center gap-1.5">
                              <button type="button" onclick="SR5GMMissionBriefing.toggleWiringLayer()" class="swn-chip-tonal ${showWiringLayer ? 'is-active' : ''}" style="height:24px;" title="Toggle GM-only logical alarm &amp; security wiring overlay">GM Wiring</button>
                              <button type="button" onclick="SR5GMMissionBriefing.setAllRoomsFogged(false)" class="md-btn-outlined py-0 px-2 text-[11px]" style="height:24px;">Reveal All</button>
                              <button type="button" onclick="SR5GMMissionBriefing.setAllRoomsFogged(true)" class="md-btn-outlined py-0 px-2 text-[11px]" style="height:24px;">Fog All</button>
                            </div>
                          </div>
                        </details>
                        <div class="swn-draw-group">
                          ${DRAW_COLORS.map(c => `
                            <button type="button" onclick="SR5GMMissionBriefing.setDrawColor('${c.id}')" title="${esc(c.label)}"
                              class="swn-color-dot ${drawColor === c.id ? 'is-active' : ''}" style="background-color:${c.id};"></button>
                          `).join("")}
                        </div>
                      </div>

                      <div class="flex flex-wrap items-center gap-1.5">
                        <button type="button" onclick="SR5GMMissionBriefing.toggleSnapGrid()" title="[G] Toggle 10px grid snapping" class="swn-chip-tonal ${snapGrid ? 'is-active' : ''}" style="height:26px;">Snap<span class="mono text-[9px] opacity-60 ml-0.5">G</span></button>
                        <div class="swn-draw-group">
                          <button type="button" onclick="SR5GMMissionBriefing.undoDraw()" ${canUndo ? '' : 'disabled'} class="md-btn-outlined py-0.5 px-2 text-xs disabled:opacity-35" style="height:26px;">Undo</button>
                          <button type="button" onclick="SR5GMMissionBriefing.redoDraw()" ${canRedo ? '' : 'disabled'} class="md-btn-outlined py-0.5 px-2 text-xs disabled:opacity-35" style="height:26px;">Redo</button>
                        </div>
                        <div class="swn-draw-group mono">
                          <button type="button" onclick="SR5GMMissionBriefing.zoomMap(0.83)" title="Zoom Out" class="md-icon-btn w-6 h-6 text-xs">&minus;</button>
                          <button type="button" onclick="SR5GMMissionBriefing.resetMapZoom()" id="swn-mb-zoom-lbl" title="Reset Zoom to 100%" class="md-btn-outlined py-0.5 px-1.5 text-[11px] font-bold" style="height:26px;">${Math.round(mapView.scale * 100)}%</button>
                          <button type="button" onclick="SR5GMMissionBriefing.zoomMap(1.2)" title="Zoom In" class="md-icon-btn w-6 h-6 text-xs">+</button>
                          <button type="button" onclick="SR5GMMissionBriefing.fitMapToContent()" title="[0] Fit all map objects in view" class="md-btn-tonal py-0.5 px-2 text-xs" style="height:26px;">Fit</button>
                        </div>
                        <button type="button" onclick="SR5GMMissionBriefing.syncTokensFromCombat()" class="md-btn-tonal py-0.5 px-2 text-xs" style="height:26px;" title="Sync live HP/Stun/Initiative tokens from Combat Tracker">Tokens (${(m.mapTokens || []).length})</button>
                        <button type="button" onclick="SR5GMMissionBriefing.addToken()" class="md-btn-outlined py-0.5 px-2 text-xs" style="height:26px;" title="Add a custom token to this floor">+</button>
                      </div>
                    </div>
                  `;
                })()}
              </div>

              <!-- FIXED-HEIGHT SINGLE-ROW TOOL OPTIONS BAR (PREVENTS CANVAS JUMP) -->
              <div class="md-card-inner px-2.5 py-2 flex flex-wrap items-center gap-2" style="min-height:40px;">
                ${(drawTool === "room" || drawTool === "zone") ? `
                  <span class="md-overline">${drawTool === "room" ? "Room Shape:" : "Zone Shape:"}</span>
                  ${SHAPE_KINDS.map(sk => `
                    <button type="button" onclick="SR5GMMissionBriefing.setDraft('shapeKind', '${sk.id}')"
                      class="swn-chip-tonal ${draftShapeKind === sk.id ? 'is-active' : ''}" style="height:24px;">${esc(sk.label)}</button>
                  `).join("")}
                ` : (drawTool === "wall" ? `
                  <span class="md-overline">Wall Thickness:</span>
                  ${WALL_THICKNESSES.map(wt => `
                    <button type="button" onclick="SR5GMMissionBriefing.setDraft('wallThickness', ${wt.id})" title="${esc(wt.tip)}"
                      class="swn-chip-tonal ${draftWallThickness === wt.id ? 'is-active' : ''}" style="height:24px;">${esc(wt.label)}</button>
                  `).join("")}
                ` : (drawTool === "door" ? `
                  <span class="md-overline">Doors:</span>
                  ${DOOR_STYLES.filter(ds => ds.id !== "window" && ds.id !== "window_armored").map(ds => `
                    <button type="button" onclick="SR5GMMissionBriefing.setDraft('doorStyle', '${ds.id}')" title="${esc(ds.tip)}"
                      class="swn-chip-tonal ${draftDoorStyle === ds.id ? 'is-active' : ''}" style="height:24px;">${esc(ds.label)}</button>
                  `).join("")}
                  <span class="opacity-35 px-0.5">|</span>
                  <span class="md-overline" style="color:var(--md-primary);">Windows:</span>
                  ${DOOR_STYLES.filter(ds => ds.id === "window" || ds.id === "window_armored").map(ds => `
                    <button type="button" onclick="SR5GMMissionBriefing.setDraft('doorStyle', '${ds.id}')" title="${esc(ds.tip)}"
                      class="swn-chip-tonal ${draftDoorStyle === ds.id ? 'is-active' : ''}" style="height:24px;">${esc(ds.label)}</button>
                  `).join("")}
                  <button type="button" onclick="SR5GMMissionBriefing.toggleDoorOrient()" class="md-btn-tonal py-0 px-2 text-[11px]" style="height:24px;">Orient: ${doorVertical ? 'Vertical' : 'Horizontal'}</button>
                ` : (drawTool === "route" ? `
                  <span class="md-overline">Path Type:</span>
                  ${ROUTE_STYLES.map(rs => `
                    <button type="button" onclick="SR5GMMissionBriefing.setDraft('routeStyle', '${rs.id}')" title="${esc(rs.tip)}"
                      class="swn-chip-tonal ${draftRouteStyle === rs.id ? 'is-active' : ''}" style="height:24px;">${esc(rs.label)}</button>
                  `).join("")}
                ` : (drawTool === "pin" ? `
                  <span class="md-overline">Pin:</span>
                  <select onchange="SR5GMMissionBriefing.setDraft('pinType', this.value)" class="md-select py-0.5 text-xs">
                    ${Object.entries(PIN_TYPES).map(([k, info]) => `<option value="${k}" ${draftPinType === k ? 'selected' : ''}>${esc(info.label)} (${info.short})</option>`).join("")}
                  </select>
                  <input type="text" value="${esc(draftPinLabel)}" oninput="SR5GMMissionBriefing.setDraft('pinLabel', this.value)" placeholder="Pin label (e.g. Maglock R5)..." class="md-input flex-1 min-w-[140px] py-0.5 text-xs" />
                ` : (drawTool === "text" ? `
                  <span class="md-overline">Text Label:</span>
                  <input type="text" value="${esc(draftTextLabel)}" oninput="SR5GMMissionBriefing.setDraft('textLabel', this.value)" placeholder="Type room/zone label, then click map..." class="md-input flex-1 min-w-[180px] py-0.5 text-xs" />
                ` : (drawTool === "measure" ? `
                  <span class="md-overline">Measure Ruler (1 sq = ${Number(m.gridScaleMeters || 1)}m):</span>
                  <span id="swn-mb-measure-lbl" class="mono text-xs font-bold" style="color:var(--md-primary);">${esc(lastMeasureText || "Drag anywhere on the map to measure distance in meters & squares.")}</span>
                ` : `
                  <span class="md-overline">${esc(DRAW_TOOLS.find(t => t.id === drawTool)?.label || "Select / Pan")}:</span>
                  <span class="md-body-sm">${esc(DRAW_TOOLS.find(t => t.id === drawTool)?.tip || "Click/drag objects to select & move; drag empty space to box-select; Middle-click / Space+drag to pan.")}<span class="hidden sm:inline"> &bull; Keys: <b>V/M/W/R/Z/D/A/P/F/T/E</b>, <b>Space</b> pan, <b>G</b> snap, <b>+/- /0</b> zoom, <b>Del</b>, <b>Ctrl+Z/Y</b>.</span></span>
                `))))))}
              </div>

              ${renderMapSvg(m, true, false, playerSafeMode)}
              ${renderScaleBar(m.gridScaleMeters || 1, mapView.scale)}
              ${renderOverlayLegend(countLayerItems(m, playerSafeMode), overlayMode)}

              ${Array.isArray(m.mapTokens) && m.mapTokens.length > 0 ? `
                <div class="md-card-inner p-2.5 space-y-2 text-xs" data-swn-tokens-strip="true">
                  <div class="flex items-center justify-between gap-2">
                    <span class="md-overline">Live Tokens on Floor (${m.mapTokens.length}) &middot; Drag on Map or Upload Custom Portrait</span>
                    <button type="button" onclick="SR5GMMissionBriefing.pushMapToTableMode()" class="md-btn-tonal py-0.5 px-2 text-[10px]">Push Tokens &rarr; Table</button>
                  </div>
                  <div class="flex flex-wrap gap-2">
                    ${m.mapTokens.map((tk, idx) => `
                      <div class="md-card-high px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-[11px] mono">
                        <span class="font-bold">${esc(tk.name)}</span>
                        <span class="opacity-70">Init ${esc(tk.initScore ?? "?")} &middot; P:${tk.physDmg}/${tk.maxPhys} S:${tk.stunDmg}/${tk.maxStun}</span>
                        <label class="md-btn-outlined py-0.5 px-1.5 text-[10px] cursor-pointer" title="Upload PNG, JPG, WebP, or SVG portrait (auto-resized to 128x128)">
                          <span>${tk.avatarDataUrl ? "Change Img" : "+ Img"}</span>
                          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onchange="SR5GMMissionBriefing.uploadTokenAvatar(${idx}, this)" class="hidden" />
                        </label>
                        ${!playerSafeMode ? `<button type="button" onclick="SR5GMMissionBriefing.toggleTokenGmOnly(${idx})" class="swn-chip-tonal ${tk.gmOnly ? 'is-active' : ''}" style="height:22px; font-size:10px;">${tk.gmOnly ? "GM Only" : "Public"}</button>` : ""}
                        <button type="button" onclick="SR5GMMissionBriefing.removeToken(${idx})" class="md-icon-btn w-5 h-5 text-[10px]" aria-label="Remove token">X</button>
                      </div>
                    `).join("")}
                  </div>
                </div>
              ` : ""}

              ${renderMapKeyPanel(m)}
            </section>
          </div>

          <!-- RIGHT: REVIT-STYLE CAD SIDE PANEL (PROPERTIES + LAYERS) + MAP LIBRARY -->
          <aside class="min-w-0 space-y-4">
            <section data-swn-side-panel="true" class="md-card p-4 space-y-3 text-xs">
              <div class="flex items-center gap-1.5 border-b md-divider pb-2">
                <button type="button" onclick="SR5GMMissionBriefing.setSidePanelTab('properties')"
                  class="swn-chip-tonal flex-1 justify-center ${sidePanelTab === 'properties' ? 'is-active' : ''}" style="height:28px;">
                  Properties${multiSelected.length ? ` (${multiSelected.length})` : (selectedObj ? ' (1)' : '')}
                </button>
                <button type="button" onclick="SR5GMMissionBriefing.setSidePanelTab('layers')"
                  class="swn-chip-tonal flex-1 justify-center ${sidePanelTab === 'layers' ? 'is-active' : ''}" style="height:28px;">
                  Layers (${(m.drawShapes || []).length + (m.mapPins || []).length})
                </button>
              </div>
              ${sidePanelTab === "layers" ? renderLayersPanel(m) : (() => {
                if (multiSelected.length > 0) {
                  const sCnt = multiSelected.filter(s => s.kind === "shape").length;
                  const pCnt = multiSelected.filter(s => s.kind === "pin").length;
                  return `
                    <div data-swn-map-inspector="true" class="md-card-high p-3 rounded-lg space-y-2.5 text-xs" style="outline: 1px solid var(--md-primary);">
                      <div class="flex items-center justify-between gap-2">
                        <span class="md-badge-primary px-2 py-0.5 mono font-bold">${multiSelected.length} Selected</span>
                        <button aria-label="Clear selection" type="button" onclick="SR5GMMissionBriefing.clearSelection()" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                      <div class="md-body-sm">${sCnt} shape(s) &bull; ${pCnt} pin(s). Drag any highlighted object to move the whole group together.</div>
                      ${sCnt > 0 ? `
                        <div class="flex flex-wrap items-center gap-1.5">
                          <span class="md-overline text-[10px]">Recolor:</span>
                          ${DRAW_COLORS.map(c => `
                            <button type="button" onclick="SR5GMMissionBriefing.recolorSelected('${c.id}')" title="Recolor all: ${esc(c.label)}"
                              class="swn-color-dot" style="background-color:${c.id};"></button>
                          `).join("")}
                        </div>
                      ` : ''}
                      <div class="space-y-1.5">
                        <select onchange="if(this.value){SR5GMMissionBriefing.setMultiLayer(this.value); this.value='';}" class="md-select w-full py-1 text-xs">
                          <option value="">Move group to Layer...</option>
                          ${Object.values(MAP_LAYERS).map(ly => `<option value="${ly.id}">Layer: ${esc(ly.label)} (${ly.short})</option>`).join("")}
                        </select>
                        <div class="flex flex-wrap items-center gap-1.5">
                          <button type="button" onclick="SR5GMMissionBriefing.toggleMultiGmOnly()" class="md-btn-outlined py-1 px-2 text-[11px] flex-1">Toggle GM Only</button>
                          <button type="button" onclick="SR5GMMissionBriefing.duplicateSelected()" class="md-btn-tonal py-1 px-2 text-[11px]">Duplicate</button>
                          <button type="button" onclick="SR5GMMissionBriefing.deleteSelected()" class="md-btn-error py-1 px-2 text-[11px]">Delete All</button>
                        </div>
                      </div>
                    </div>
                  `;
                }
                const selItem = getSelectedItem(m);
                if (!selItem) {
                  return `
                    <div data-swn-map-inspector="true" class="md-card-inner p-3 rounded-lg space-y-1 text-xs" style="border:1px dashed var(--md-outline-variant);">
                      <span class="md-overline">Object Details &amp; SR5 Specs</span>
                      <div class="md-body-sm">Click any wall, room, door, window, duct, or pin to inspect its Size, Barrier, Maglock, Vision Cone &amp; Notes here. Drag empty canvas to box-select multiple objects; hold <b>Space</b> or Middle-click to pan.</div>
                    </div>
                  `;
                }
                const selCont = getSelectedContainer(m);
                const isPin = selectedObj.kind === "pin";
                const typeLbl = isPin ? `PIN (${selItem.type})` : (selItem.t === "poly" ? `${selItem.sides || 6}-SIDED POLY` : String(selItem.t || "shape").toUpperCase());
                const curName = isPin ? (selItem.label || "") : (selItem.t === "text" || selItem.t === "circle" || selItem.t === "poly" ? (selItem.txt || "") : (selItem.name || ""));
                const curLink = selItem.linkRef || "";
                const resolvedLink = resolveLinkMeta(m, curLink, false);
                const sp = selItem.spec || {};
                const pxPerM = 20 / Math.max(0.5, Number(m.gridScaleMeters || 1));
                const isWallLike = !isPin && (selItem.t === "wall" || selItem.t === "route" || selItem.t === "duct" || selItem.t === "room" || selItem.t === "zone" || selItem.t === "circle" || selItem.t === "poly");
                const isDoorLike = (!isPin && selItem.t === "door") || (isPin && selItem.type === "secdoor");
                const isSensorLike = isPin && (selItem.type === "camera" || selItem.type === "sensor");
                const canFog = !isPin && (selItem.t === "room" || selItem.t === "zone" || selItem.t === "poly");
                const canLinkFloor = isPin && (selItem.type === "stairs" || selItem.type === "vent" || selItem.type === "entry" || selItem.type === "secdoor");
                return `
                  <div data-swn-map-inspector="true" class="md-card-high p-3 rounded-lg space-y-2.5 text-xs" style="outline: 1px solid ${selItem.gmOnly ? 'var(--md-error)' : 'var(--md-primary)'};">
                    <div class="flex items-center justify-between gap-2">
                      <span class="md-badge-primary px-2 py-0.5 mono font-bold">${esc(typeLbl)}</span>
                      <div class="flex items-center gap-1">
                        ${selCont?.isProjected && selCont.floor ? `
                          <button type="button" onclick="SR5GMMissionBriefing.jumpToLinkedFloor('${esc(selCont.floor.id)}')" class="md-btn-tonal py-0.5 px-2 text-[10px]" title="Switch to this object's plan floor to move or resize in 2D">
                            Open ${esc(selCont.floor.name)} &rarr;
                          </button>
                        ` : ''}
                        <button aria-label="Close" type="button" onclick="SR5GMMissionBriefing.clearSelection()" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                    </div>
                    <input type="text" value="${esc(curName)}" onchange="SR5GMMissionBriefing.setSelectedField('name', this.value)" placeholder="${isPin ? 'Pin label...' : 'Object title (for Map Key)...'}" class="md-input w-full py-1 px-2 text-xs" />
                    ${!isPin ? `
                      <div class="flex flex-wrap items-center gap-1.5">
                        ${DRAW_COLORS.map(c => `
                          <button type="button" onclick="SR5GMMissionBriefing.recolorSelected('${c.id}')" title="Recolor: ${esc(c.label)}"
                            class="swn-color-dot ${selItem.c === c.id ? 'is-active' : ''}" style="background-color:${c.id};"></button>
                        `).join("")}
                        ${selItem.t === "door" ? `<button type="button" onclick="SR5GMMissionBriefing.rotateSelectedDoor()" class="md-btn-tonal py-0.5 px-2 text-[11px] ml-auto">Rotate (${selItem.v ? 'V' : 'H'})</button>` : ""}
                        ${selItem.t === "poly" ? `<button type="button" onclick="SR5GMMissionBriefing.rotateSelectedDoor()" class="md-btn-tonal py-0.5 px-2 text-[11px] ml-auto">Rotate +15&deg;</button>` : ""}
                      </div>
                    ` : ""}
                    <input type="text" value="${esc(selItem.details || '')}" onchange="SR5GMMissionBriefing.setSelectedField('details', this.value)" placeholder="Details / rules / rating (e.g. Maglock R5, Ward F5)..." class="md-input w-full py-1 px-2 text-xs" />
                    <select onchange="SR5GMMissionBriefing.setSelectedField('layer', this.value)" class="md-select w-full py-1 text-xs" title="Overlay layer">
                      ${Object.values(MAP_LAYERS).map(ly => {
                        const curLy = resolveItemLayer(isPin ? "pin" : "shape", selItem);
                        return `<option value="${ly.id}" ${curLy === ly.id ? 'selected' : ''}>Layer: ${esc(ly.label)} (${ly.short})</option>`;
                      }).join("")}
                    </select>
                    <div class="flex items-center gap-1.5">
                      <select onchange="SR5GMMissionBriefing.setSelectedField('linkRef', this.value)" class="md-select flex-1 min-w-0 py-1 text-xs">
                        ${buildLinkOptionsHtml(m, curLink)}
                      </select>
                      ${resolvedLink?.hostId ? `<button type="button" onclick="SR5GMMissionBriefing.openLinkedHost('${esc(resolvedLink.hostId)}')" class="md-btn-tonal py-1 px-2 text-xs shrink-0">Open Host</button>` : ''}
                      ${resolvedLink?.locId ? `<button type="button" onclick="SR5GMMissionBriefing.openLinkedLocation('${esc(resolvedLink.locId)}')" class="md-btn-tonal py-1 px-2 text-xs shrink-0">Open Location</button>` : ''}
                    </div>
                    ${(isWallLike || isDoorLike || isSensorLike || (canLinkFloor && floors.length > 1)) ? `
                      <div class="pt-2 border-t md-divider space-y-2">
                        ${isWallLike ? `
                          <div class="flex flex-wrap items-center gap-1.5">
                            ${(selItem.t === "room" || selItem.t === "zone") ? `
                              <label class="flex items-center gap-1 text-[11px] mono" title="Width in meters">W<input type="number" min="0.5" max="100" step="0.5" value="${(Math.abs(selItem.x2 - selItem.x1) / pxPerM).toFixed(1)}" onchange="SR5GMMissionBriefing.setSelectedSize('width', this.value)" class="md-input py-0 px-1 text-xs w-14" />m</label>
                              <label class="flex items-center gap-1 text-[11px] mono" title="Height in meters">H<input type="number" min="0.5" max="100" step="0.5" value="${(Math.abs(selItem.y2 - selItem.y1) / pxPerM).toFixed(1)}" onchange="SR5GMMissionBriefing.setSelectedSize('height', this.value)" class="md-input py-0 px-1 text-xs w-14" />m</label>
                            ` : ((selItem.t === "wall" || selItem.t === "route" || selItem.t === "duct") ? `
                              <label class="flex items-center gap-1 text-[11px] mono" title="Length in meters">Len<input type="number" min="0.5" max="100" step="0.5" value="${(Math.hypot(selItem.x2 - selItem.x1, selItem.y2 - selItem.y1) / pxPerM).toFixed(1)}" onchange="SR5GMMissionBriefing.setSelectedSize('length', this.value)" class="md-input py-0 px-1 text-xs w-14" />m</label>
                              ${selItem.t === "wall" ? `
                                <select onchange="SR5GMMissionBriefing.setSelectedField('wallThickness', this.value)" class="md-select py-0.5 px-2 text-[11px]" title="Wall Thickness">
                                  ${WALL_THICKNESSES.map(wt => `<option value="${wt.id}" ${Number(selItem.w || 3) === wt.id ? 'selected' : ''}>${esc(wt.label)}</option>`).join("")}
                                </select>
                              ` : ''}
                            ` : ((selItem.t === "circle" || selItem.t === "poly") ? `
                              <label class="flex items-center gap-1 text-[11px] mono" title="Radius in meters">Rad<input type="number" min="0.5" max="100" step="0.5" value="${(Number(selItem.r || 48) / pxPerM).toFixed(1)}" onchange="SR5GMMissionBriefing.setSelectedSize('radius', this.value)" class="md-input py-0 px-1 text-xs w-14" />m</label>
                            ` : ''))}
                            <select onchange="SR5GMMissionBriefing.setSelectedSpec('barrier', this.value)" class="md-select w-full py-0.5 px-2 text-[11px]" title="SR5 Barrier Material (p. 197)">
                              <option value="">Barrier Material...</option>
                              ${Object.values(BARRIER_PRESETS).map(bp => `<option value="${bp.id}" ${sp.barrier === bp.id ? 'selected' : ''}>${esc(bp.label)} (S${bp.structure}/A${bp.armor})</option>`).join("")}
                            </select>
                            <select onchange="SR5GMMissionBriefing.setSelectedSpec('cover', this.value)" class="md-select w-full py-0.5 px-2 text-[11px]" title="SR5 Cover Modifier">
                              ${Object.values(COVER_PRESETS).map(cv => `<option value="${cv.id}" ${(sp.cover || "none") === cv.id ? 'selected' : ''}>${esc(cv.label)}</option>`).join("")}
                            </select>
                            <button type="button" onclick="SR5GMMissionBriefing.setSelectedSpec('wifiPaint', ${!sp.wifiPaint})" class="swn-chip-tonal ${sp.wifiPaint ? 'is-active' : ''}" style="height:24px;">Wi-Fi Paint (+4)</button>
                            <button type="button" onclick="SR5GMMissionBriefing.setSelectedSpec('astralBarrier', ${!sp.astralBarrier})" class="swn-chip-tonal ${sp.astralBarrier ? 'is-active' : ''}" style="height:24px;">Astral/FAB</button>
                            <button type="button" onclick="SR5GMMissionBriefing.setSelectedSpec('ballistic', ${!sp.ballistic})" class="swn-chip-tonal ${sp.ballistic ? 'is-active' : ''}" style="height:24px;">Ballistic</button>
                            ${canFog ? `<button type="button" onclick="SR5GMMissionBriefing.toggleItemFog('shape', ${selectedObj.idx})" class="${selItem.fogged ? 'md-badge-error' : 'md-btn-outlined'} py-0 px-2 text-[10px] border-0 cursor-pointer" style="height:24px;">${selItem.fogged ? 'Reveal Room (Fogged)' : 'Fog Room'}</button>` : ''}
                          </div>
                        ` : ''}
                        ${isDoorLike ? `
                          <div class="flex flex-wrap items-center gap-1.5">
                            ${!isPin && selItem.t === "door" ? `
                              <select onchange="SR5GMMissionBriefing.setSelectedField('doorStyle', this.value)" class="md-select w-full py-0.5 px-2 text-[11px]" title="Architectural Door / Window Style">
                                ${DOOR_STYLES.map(ds => `<option value="${ds.id}" ${(selItem.doorStyle || "standard") === ds.id ? 'selected' : ''}>Style: ${esc(ds.label)}</option>`).join("")}
                              </select>
                            ` : ''}
                            <select onchange="SR5GMMissionBriefing.setSelectedSpec('lockType', this.value)" class="md-select flex-1 py-0.5 px-2 text-[11px]" title="Lock Type">
                              <option value="">Lock Type...</option>
                              ${LOCK_TYPES.map(lt => `<option value="${esc(lt)}" ${sp.lockType === lt ? 'selected' : ''}>${esc(lt)}</option>`).join("")}
                            </select>
                            <label class="flex items-center gap-1 text-[11px] mono">R<input type="number" min="0" max="12" value="${Number(sp.lockRating || 0)}" onchange="SR5GMMissionBriefing.setSelectedSpec('lockRating', this.value)" class="md-input py-0 px-1 text-xs w-12" /></label>
                            <label class="flex items-center gap-1 text-[11px] mono">AT<input type="number" min="0" max="6" value="${Number(sp.antiTamper || 0)}" onchange="SR5GMMissionBriefing.setSelectedSpec('antiTamper', this.value)" class="md-input py-0 px-1 text-xs w-12" /></label>
                            <select onchange="SR5GMMissionBriefing.setSelectedSpec('barrier', this.value)" class="md-select w-full py-0.5 px-2 text-[11px]" title="Door Barrier Material">
                              <option value="">Door Armor...</option>
                              ${Object.values(BARRIER_PRESETS).map(bp => `<option value="${bp.id}" ${sp.barrier === bp.id ? 'selected' : ''}>${esc(bp.label)} (S${bp.structure}/A${bp.armor})</option>`).join("")}
                            </select>
                            <button type="button" onclick="SR5GMMissionBriefing.setSelectedSpec('slaved', ${!sp.slaved})" class="swn-chip-tonal ${sp.slaved ? 'is-active' : ''}" style="height:24px;">Slaved to Host</button>
                          </div>
                        ` : ''}
                        ${isSensorLike ? `
                          <div class="flex flex-wrap items-center gap-1.5">
                            <select onchange="SR5GMMissionBriefing.setSelectedSpec('sensorType', this.value)" class="md-select flex-1 py-0.5 px-2 text-[11px]">
                              <option value="">Sensor Type...</option>
                              ${SENSOR_TYPES.map(st => `<option value="${esc(st)}" ${sp.sensorType === st ? 'selected' : ''}>${esc(st)}</option>`).join("")}
                            </select>
                            <label class="flex items-center gap-1 text-[11px] mono">DR<input type="number" min="1" max="6" value="${Number(sp.deviceRating || 2)}" onchange="SR5GMMissionBriefing.setSelectedSpec('deviceRating', this.value)" class="md-input py-0 px-1 text-xs w-12" /></label>
                            <button type="button" onclick="SR5GMMissionBriefing.setSelectedSpec('slaved', ${!sp.slaved})" class="swn-chip-tonal ${sp.slaved ? 'is-active' : ''}" style="height:24px;">Slaved</button>
                            <button type="button" onclick="SR5GMMissionBriefing.setSelectedSpec('fovEnabled', ${!sp.fovEnabled})" class="swn-chip-tonal ${sp.fovEnabled ? 'is-active' : ''}" style="height:24px;">Vision Cone</button>
                            ${sp.fovEnabled ? `
                              <label class="flex items-center gap-1 text-[10px] mono">Dir<input type="range" min="0" max="360" step="15" value="${Number(sp.fovAngle || 0)}" oninput="SR5GMMissionBriefing.setSelectedSpec('fovAngle', this.value)" class="w-16" /></label>
                              <label class="flex items-center gap-1 text-[10px] mono">Arc<input type="range" min="15" max="180" step="15" value="${Number(sp.fovSpread || 60)}" oninput="SR5GMMissionBriefing.setSelectedSpec('fovSpread', this.value)" class="w-14" /></label>
                              <label class="flex items-center gap-1 text-[10px] mono">Rng<input type="range" min="25" max="180" step="10" value="${Number(sp.fovRange || 70)}" oninput="SR5GMMissionBriefing.setSelectedSpec('fovRange', this.value)" class="w-14" /></label>
                            ` : ''}
                          </div>
                        ` : ''}
                        ${canLinkFloor && floors.length > 1 ? `
                          <div class="flex flex-wrap items-center gap-1.5">
                            <span class="md-overline text-[10px]">Links to Floor:</span>
                            <select onchange="SR5GMMissionBriefing.setSelectedSpec('targetFloorId', this.value)" class="md-select flex-1 py-0.5 px-2 text-[11px]">
                              <option value="">-- None --</option>
                              ${floors.map(fl => `<option value="${esc(fl.id)}" ${sp.targetFloorId === fl.id ? 'selected' : ''}>${esc(fl.name)}</option>`).join("")}
                            </select>
                            ${sp.targetFloorId ? `<button type="button" onclick="SR5GMMissionBriefing.jumpToLinkedFloor('${esc(sp.targetFloorId)}')" class="md-btn-tonal py-0.5 px-2 text-[10px]">Jump &rarr;</button>` : ''}
                          </div>
                        ` : ''}
                      </div>
                    ` : ''}
                    <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t md-divider">
                      ${activeFloor?.viewType !== "elevation" ? `
                        <button type="button" onclick="SR5GMMissionBriefing.toggleSelectedAllFloors()" class="swn-chip-tonal ${selItem.allFloors ? 'is-active' : ''}" style="height:24px;" title="Pin this column, stairwell, or shaft across every plan floor">
                          ${selItem.allFloors ? '&#10003; All Floors' : 'All Floors'}
                        </button>
                      ` : ''}
                      <button type="button" onclick="SR5GMMissionBriefing.toggleSelectedGmOnly()" class="${selItem.gmOnly ? 'md-badge-error' : 'md-badge-secondary'} px-2 py-1 mono text-[10px] font-bold border-0 cursor-pointer" title="GM Only items are hidden in Player-Safe View &amp; Handout Export">
                        ${selItem.gmOnly ? '&#128274; GM ONLY' : 'Player Visible'}
                      </button>
                      <button type="button" onclick="SR5GMMissionBriefing.duplicateSelected()" class="md-btn-tonal py-0.5 px-2 text-[11px] ml-auto">Duplicate</button>
                      <button type="button" onclick="SR5GMMissionBriefing.deleteSelected()" class="md-btn-error py-0.5 px-2 text-[11px]">Delete</button>
                    </div>
                  </div>
                `;
              })()}
            </section>
            <section class="md-card p-5 space-y-3 text-xs">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <span class="md-overline">Reusable Blueprints</span>
                  <h3 class="md-title">Map Library (${mapLibrary.length})</h3>
                </div>
                <button type="button" onclick="SR5GMMissionBriefing.exportMapLibraryArchive()" class="md-btn-outlined py-1 px-2 text-xs">Archive .JSON</button>
              </div>

              <div class="flex gap-1.5">
                <input type="text" value="${esc(draftMapName)}" oninput="SR5GMMissionBriefing.setDraft('mapName', this.value)" placeholder="Save current map as..." class="md-input flex-1 min-w-0 py-1 text-xs" />
                <button type="button" onclick="SR5GMMissionBriefing.saveCurrentMapToLibrary()" class="md-btn-filled py-1 px-2.5 shrink-0">Save</button>
              </div>

              <div class="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                ${mapLibrary.map((ml, idx) => `
                  <div class="md-card-inner p-2.5 flex items-center justify-between gap-2">
                    <div class="min-w-0 flex-1">
                      <div class="font-bold truncate">${esc(ml.name)}</div>
                      <div class="md-body-sm mono">${(ml.drawShapes || []).length} shapes | ${(ml.mapPins || []).length} pins</div>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                      <button type="button" onclick="SR5GMMissionBriefing.loadMapFromLibrary(${idx})" class="md-btn-tonal py-0.5 px-2 text-[11px]">Load</button>
                      <button aria-label="Remove" type="button" onclick="SR5GMMissionBriefing.deleteMapFromLibrary(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                    </div>
                  </div>
                `).join("") || '<div class="md-body-sm">No saved maps yet. Sketch a site and click Save.</div>'}
              </div>

              <!-- STORAGE QUOTA METER (5 MB PROTECTION) -->
              <div class="md-card-high p-2.5 rounded-lg mono text-[11px] space-y-1">
                <div class="flex items-center justify-between">
                  <span class="md-overline text-[10px]">Vector Storage Used</span>
                  <span style="color: ${Number(storage.pct) > 65 ? 'var(--md-error)' : 'var(--md-primary)'};"><b>${storage.totalKB} KB</b> (${storage.pct}% of 5 MB)</span>
                </div>
                <div class="md-body-sm">Missions: ${storage.misKB} KB | Maps: ${storage.libKB} KB (auto-compressed)</div>
              </div>
            </section>
          </aside>
        </div>
      </div>
    `;
  }

  return {
    getMissions: () => missions.slice(),
    save,
    selectMission,
    createMission,
    deleteMission,
    cloneMission,
    launchRun,
    setField,
    modNegHits,
    togglePlayerSafe,
    setDrawTool,
    setDrawColor,
    setActiveLayer,
    setOverlayMode,
    toggleLayerVisibility,
    toggleLayerLock,
    toggleLayerPanelCollapse,
    toggleItemHidden,
    toggleItemLocked,
    reorderShape,
    selectFloor,
    addFloor,
    addCardinalElevations,
    setFloorUnderlay,
    setFloorHeight,
    toggleSelectedAllFloors,
    renameFloor,
    moveFloor,
    deleteFloor,
    setGridScale,
    setFloorBgImage,
    uploadFloorBgImage,
    setFloorBgOpacity,
    toggleFloorBgVisible,
    clearFloorBgImage,
    toggleItemFog,
    setSelectedSpec,
    setSelectedSize,
    setMapKeyFilter,
    setMapKeyQuery,
    toggleMapKeyGroup,
    jumpToLinkedFloor,
    handleMapKeyDown,
    getLayerState,
    stampOverlayPreset,
    toggleSnapGrid,
    toggleDoorOrient,
    undoDraw,
    redoDraw,
    setDraft,
    addObjective,
    cycleObjective,
    removeObjective,
    addClue,
    pushClueToEvidenceBoard,
    toggleClueReveal,
    removeClue,
    addCustomEntry,
    toggleCustomEntryScope,
    removeCustomEntry,
    onMapWheel,
    zoomMap,
    resetMapZoom,
    fitMapToContent,
    onMapPointerDown,
    onMapPointerMove,
    onMapPointerUp,
    removeShape,
    removeMapPin,
    clearMapPins,
    clearDrawings,
    recolorSelected,
    rotateSelectedDoor,
    duplicateSelected,
    deleteSelected,
    clearSelection,
    setSelectedField,
    toggleSelectedGmOnly,
    setSidePanelTab,
    setMultiLayer,
    toggleMultiGmOnly,
    selectMapItem,
    openLinkedHost,
    openLinkedLocation,
    saveCurrentMapToLibrary,
    loadMapFromLibrary,
    deleteMapFromLibrary,
    exportMapSvg,
    exportMapJson,
    importMapJson,
    exportMapLibraryArchive,
    payActiveRunner,
    syncTokensFromCombat,
    addToken,
    removeToken,
    toggleTokenGmOnly,
    setTokenAvatarDataUrl,
    uploadTokenAvatar,
    toggleDoorOpen,
    setAllRoomsFogged,
    toggleWiringLayer,
    addWiringLink,
    removeWiringLink,
    syncMapDefenseState,
    tripMapDefense,
    applyMultiFloorPreset,
    saveCurrentMapAsTemplate,
    loadMapTemplate,
    deleteMapTemplate,
    getMapTemplates,
    runMissionPreFlight,
    buildRunSnapshot,
    exportRunSnapshot,
    getPlayerSafeMapSnapshot,
    pushMapToTableMode,
    exportPlayerHandoutHtml,
    exportJson,
    importJson,
    getActiveMission: getActive,
    openSiteMapTab,
    openMissionFilesTab,
    renderSiteMapPanel,
    renderPanel
  };
})();
