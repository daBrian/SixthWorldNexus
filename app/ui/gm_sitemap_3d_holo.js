// @ts-check
/**
 * SIXTH WORLD NEXUS UI - v3.1 (3.1.2): SITE MAP 3D HOLO-BUILDING VIEW
 * Extruderar befintliga 2D-flervåningskartor (wall, room, zone, poly, circle, door, duct,
 * text, mapPins, wiringLinks & tokens) till en roterbar 3D-holografisk byggnadsritning via window.SR5Holo3D.
 * Horisontell 360°-rotation + låst arkitektonisk isometrisk tilt (+18°..+62°).
 * Fail-closed Player-Safe: döljer gmOnly-pins, fogged-rum, dimtäckta tokens & wiringLinks när playerSafe=true.
 * 100 % offline, noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5GMSiteMap3DHolo = (function () {
  let enabled3D = false;
  let floorSpread = 1.45; // 1.0 (kompakt) .. 2.6 (exploderad våningsstapel)
  let focusFloorId = "";  // "" = alla våningar
  let planeFilter = "all"; // "all" | "physical" | "matrix" | "astral"
  let labelMode = "hover"; // "hover" | "pins" | "off"
  let renderStyle = "walls"; // "walls" (standard) | "footprint"
  let showObjectsPanel = true;
  /** @type {Set<string>} */
  const footprintObjectKeys = new Set();
  /** @type {{ floorId: string, kind: "shape"|"pin", idx: number } | null} */
  let selectedObj = null;
  let hoveredLabel = "";
  let pointerPos = { x: -9999, y: -9999 };
  let activeRaf = 0;
  /** @type {{ destroy: () => void, isDragging: () => boolean } | null} */
  let activeControls = null;

  function getHolo() {
    return (/** @type {any} */ (window)).SR5Holo3D;
  }

  function createDefaultCam() {
    const H = getHolo();
    const opts = {
      yaw: 0.62,
      pitch: 0.56,        // ~32 deg isometrisk vy
      minPitch: 0.31,     // +18 deg (aldrig under markplanet)
      maxPitch: 1.08,     // +62 deg (översikt uppifrån)
      restPitch: 0.56,
      springBackPitch: false,
      zoom: 1.0,
      minZoom: 0.6,
      maxZoom: 2.2,
      dist: 15.0,
      fovFactor: 0.24,
      ortho: true,
      autoSpin: true,
      autoSpinSpeed: 0.16
    };
    return H ? H.createCamera(opts) : { ...opts, targetYaw: opts.yaw };
  }

  let cam = createDefaultCam();

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function rerenderParent() {
    if ((/** @type {any} */ (window)).AppStore && typeof (/** @type {any} */ (window)).AppStore.update === "function") {
      (/** @type {any} */ (window)).AppStore.update(() => {});
    }
  }

  function is3DMode() { return enabled3D; }
  function set3DMode(on) {
    enabled3D = Boolean(on);
    if (!enabled3D) stopLoop();
    rerenderParent();
  }
  function toggle3DMode() { set3DMode(!enabled3D); }
  function setFloorSpread(v) {
    floorSpread = Math.max(1.0, Math.min(2.6, Number(v) || 1.45));
    rerenderParent();
  }
  function setFocusFloor(id) {
    focusFloorId = String(id || "");
    rerenderParent();
  }
  function setPlaneFilter(p) {
    planeFilter = ["all", "physical", "matrix", "astral"].includes(p) ? p : "all";
    rerenderParent();
  }
  function setLabelMode(m) {
    labelMode = ["hover", "pins", "off"].includes(m) ? m : "hover";
    rerenderParent();
  }
  function cycleLabelMode() {
    const order = ["hover", "pins", "off"];
    labelMode = order[(order.indexOf(labelMode) + 1) % order.length];
    rerenderParent();
  }

  function toggleObjectsPanel() {
    showObjectsPanel = !showObjectsPanel;
    rerenderParent();
  }

  function toggleRenderStyle() {
    renderStyle = renderStyle === "footprint" ? "walls" : "footprint";
    rerenderParent();
  }
  function setRenderStyle(st) {
    renderStyle = st === "walls" ? "walls" : "footprint";
    rerenderParent();
  }

  /**
   * Växlar synlighet (hidden) på ett enskilt objekt på en våning — synkas 1:1 med 2D Site Map.
   * @param {string} floorId
   * @param {"shape"|"pin"} kind
   * @param {number} idx
   */
  function toggleObjectHidden(floorId, kind, idx) {
    const mb = (/** @type {any} */ (window)).SR5GMMissionBriefing;
    const active = mb && typeof mb.getActiveMission === "function" ? mb.getActiveMission() : null;
    if (!active) return;
    const fl = (active.mapFloors || []).find((f) => f && f.id === floorId);
    if (!fl) return;
    const list = kind === "pin" ? (fl.mapPins || []) : (fl.drawShapes || []);
    const item = list[idx];
    if (!item) return;
    item.hidden = !item.hidden;
    if (active.activeFloorId === fl.id) {
      if (kind === "pin" && active.mapPins?.[idx]) active.mapPins[idx].hidden = item.hidden;
      if (kind === "shape" && active.drawShapes?.[idx]) active.drawShapes[idx].hidden = item.hidden;
    }
    if (typeof mb.save === "function") mb.save();
    rerenderParent();
  }

  /**
   * Växlar ett enskilt rum/vägg i 3D mellan extruderade 3D-väggar och platt golv-footprint
   * (utan att dölja objektet i 2D-editorn).
   * @param {string} floorId
   * @param {number} idx
   */
  function toggleObjectFootprint(floorId, idx) {
    const key = `${floorId}|${idx}`;
    if (footprintObjectKeys.has(key)) footprintObjectKeys.delete(key);
    else footprintObjectKeys.add(key);
    rerenderParent();
  }

  function restoreAllWalls() {
    footprintObjectKeys.clear();
    renderStyle = "walls";
    rerenderParent();
  }

  /**
   * Markerar ett objekt för läsbar inspektion i 3D-vyn.
   * @param {string} floorId
   * @param {"shape"|"pin"} kind
   * @param {number} idx
   */
  function selectObject(floorId, kind, idx) {
    selectedObj = { floorId: String(floorId || ""), kind, idx: Number(idx) };
    rerenderParent();
  }

  function clearSelection() {
    selectedObj = null;
    rerenderParent();
  }

  function editSelectedIn2D() {
    const sel = selectedObj;
    const mb = (/** @type {any} */ (window)).SR5GMMissionBriefing;
    enabled3D = false;
    stopLoop();
    if (sel && mb) {
      if (typeof mb.selectFloor === "function") mb.selectFloor(sel.floorId);
      if (typeof mb.selectMapItem === "function") mb.selectMapItem(sel.kind, sel.idx);
    }
    rerenderParent();
  }
  function toggleAutoSpin() {
    cam.autoSpin = !cam.autoSpin;
    rerenderParent();
  }
  function snapView(preset) {
    cam.autoSpin = false;
    if (preset === "front") { cam.targetYaw = 0; cam.pitch = 0.36; }
    else if (preset === "side") { cam.targetYaw = Math.PI * 0.5; cam.pitch = 0.36; }
    else if (preset === "back") { cam.targetYaw = Math.PI; cam.pitch = 0.36; }
    else if (preset === "top") { cam.targetYaw = 0; cam.pitch = 1.05; }
    else { cam.targetYaw = 0.62; cam.pitch = 0.56; }
    cam.pitch = Math.max(cam.minPitch, Math.min(cam.maxPitch, cam.pitch));
  }

  function stopLoop() {
    if (activeRaf && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(activeRaf);
      activeRaf = 0;
    }
    if (activeControls) {
      activeControls.destroy();
      activeControls = null;
    }
  }

  /**
   * Normaliserar både { x1, y1, x2, y2 } (Site Map CAD) och { x, y, w, h } till { x, y, w, h }.
   * @param {any} sh
   */
  function getRectBounds(sh) {
    if (sh.x1 !== undefined && sh.y1 !== undefined && sh.x2 !== undefined && sh.y2 !== undefined) {
      const x1 = Number(sh.x1), y1 = Number(sh.y1), x2 = Number(sh.x2), y2 = Number(sh.y2);
      return { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
    }
    if (sh.x !== undefined && sh.y !== undefined && sh.w !== undefined && sh.h !== undefined) {
      return { x: Number(sh.x), y: Number(sh.y), w: Math.abs(Number(sh.w)), h: Math.abs(Number(sh.h)) };
    }
    return null;
  }

  /**
   * Lyfter mörka grå strukturlinjer (t.ex. #646B78) till skarp holografisk cyan så väggar syns tydligt.
   * @param {string} hex
   * @param {[number, number, number]} holoCyan
   * @returns {[number, number, number]}
   */
  function resolveWallRgb(hex, holoCyan) {
    const H = getHolo();
    if (!hex || !H) return holoCyan;
    const rgb = H.parseRgb(hex, holoCyan);
    const maxCh = Math.max(rgb[0], rgb[1], rgb[2]);
    const minCh = Math.min(rgb[0], rgb[1], rgb[2]);
    // Låg mättnad + mörk grå -> gör om till ljus holo-cyan
    if (maxCh < 150 && (maxCh - minCh) < 35) return holoCyan;
    return rgb;
  }

  /**
   * Löser ut plan (physical | matrix | astral) för en form/pin med samma logik som 2D Site Map.
   * @param {"shape"|"pin"} kind
   * @param {any} item
   * @returns {"physical"|"matrix"|"astral"}
   */
  function resolveLayer(kind, item) {
    const vs = (/** @type {any} */ (window)).SR5VectorStudio;
    if (vs && typeof vs.resolveItemLayer === "function") {
      return vs.resolveItemLayer(kind, item);
    }
    const raw = String(item?.layer || "").toLowerCase();
    if (raw === "matrix" || raw === "astral" || raw === "physical") return raw;
    const txt = `${item?.t || ""} ${item?.type || ""} ${item?.kind || ""} ${item?.name || ""} ${item?.label || ""}`.toLowerCase();
    if (/ward|astral|bgc|mana|spirit|lodge|fab|ritual/.test(txt)) return "astral";
    if (/host|server|matrix|wifi|jammer|noise|camera|sensor|commlink|node|deck/.test(txt)) return "matrix";
    return "physical";
  }

  /**
   * Extruderar alla planvåningar i ett uppdrag till en SR5Holo3D-scen.
   * @param {any} mission
   * @param {{ playerSafe?: boolean, focusFloorId?: string, floorSpread?: number, planeFilter?: string, labelMode?: string }} [opts]
   */
  function buildBuildingScene(mission, opts) {
    const o = opts || {};
    const playerSafe = Boolean(o.playerSafe);
    const focusId = typeof o.focusFloorId === "string" ? o.focusFloorId : focusFloorId;
    const spread = typeof o.floorSpread === "number" ? o.floorSpread : floorSpread;
    const activePlane = typeof o.planeFilter === "string" ? o.planeFilter : planeFilter;
    const activeLabelMode = typeof o.labelMode === "string" ? o.labelMode : labelMode;
    const footprintOnly = (typeof o.renderStyle === "string" ? o.renderStyle : renderStyle) === "footprint";

    /** @type {[number, number, number]} */
    const HOLO_CYAN = [122, 212, 230];
    /** @type {[number, number, number]} */
    const HOLO_AMBER = [240, 192, 110];
    /** @type {[number, number, number]} */
    const HOLO_TEAL = [94, 234, 212];
    /** @type {[number, number, number]} */
    const HOLO_VIOLET = [197, 179, 255];
    /** @type {[number, number, number]} */
    const HOLO_RED = [248, 113, 113];

    const rawFloors = Array.isArray(mission?.mapFloors) && mission.mapFloors.length > 0
      ? mission.mapFloors.filter((f) => f && f.viewType !== "elevation")
      : [{ id: "fl_1", name: "Ground Floor", drawShapes: mission?.drawShapes || [], mapPins: mission?.mapPins || [], fogZones: mission?.fogZones || [], wiringLinks: mission?.wiringLinks || [] }];

    const floors = rawFloors.length > 0 ? rawFloors : [{ id: "fl_1", name: "Ground Floor", drawShapes: [], mapPins: [] }];

    // 1. Beräkna gemensam 2D-bounding-box över alla våningar
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const touch = (x, y) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    };
    for (const fl of floors) {
      for (const sh of (fl.drawShapes || [])) {
        if (!sh || sh.hidden) continue;
        if (sh.x1 !== undefined && sh.y1 !== undefined) {
          touch(Number(sh.x1), Number(sh.y1));
          if (sh.x2 !== undefined && sh.y2 !== undefined) touch(Number(sh.x2), Number(sh.y2));
        } else if (sh.x !== undefined && sh.y !== undefined) {
          touch(Number(sh.x), Number(sh.y));
          if (sh.w !== undefined && sh.h !== undefined) touch(Number(sh.x) + Number(sh.w), Number(sh.y) + Number(sh.h));
        }
        if (Array.isArray(sh.pts)) {
          for (const pt of sh.pts) if (Array.isArray(pt)) touch(Number(pt[0]), Number(pt[1]));
        }
      }
      for (const p of (fl.mapPins || [])) {
        if (p && !p.hidden) touch(Number(p.x), Number(p.y));
      }
    }
    if (!Number.isFinite(minX)) { minX = 0; maxX = 640; minY = 0; maxY = 300; }
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const span = Math.max(180, maxX - minX, maxY - minY);
    const scale2D = 3.1 / span;
    const wallH = 0.34;
    const floorStep = wallH * spread * 1.45;
    const totalH = (floors.length - 1) * floorStep + wallH;
    const baseYOffset = totalH * 0.45;

    /** @param {number} x @param {number} y @param {number} elevY @returns {[number, number, number]} */
    const to3D = (x, y, elevY) => [(x - cx) * scale2D, elevY, (y - cy) * scale2D];

    /** @type {any[]} */
    const quads = [];
    /** @type {any[]} */
    const lines = [];
    /** @type {any[]} */
    const nodes = [];

    let wallCount = 0;
    let pinCount = 0;
    let wireCount = 0;
    let tokenCount = 0;

    /**
     * Klipper ut fysiska dörröppningar längs ett väggsegment så spelarna ser exakt var ingångarna är!
     * @param {number} ax @param {number} ay @param {number} bx @param {number} by
     * @param {Array<{ x: number, y: number, half: number }>} openings
     */
    const splitByOpenings = (ax, ay, bx, by, openings) => {
      const dx = bx - ax, dy = by - ay;
      const len = Math.hypot(dx, dy);
      if (len < 12 || !openings.length) return [[ax, ay, bx, by]];
      /** @type {Array<[number, number]>} */
      const cuts = [];
      for (const op of openings) {
        const t = ((op.x - ax) * dx + (op.y - ay) * dy) / (len * len);
        if (t < -0.05 || t > 1.05) continue;
        const px = ax + dx * t, py = ay + dy * t;
        const perpDist = Math.hypot(op.x - px, op.y - py);
        if (perpDist <= 14) {
          const dt = op.half / len;
          cuts.push([Math.max(0, t - dt), Math.min(1, t + dt)]);
        }
      }
      if (!cuts.length) return [[ax, ay, bx, by]];
      cuts.sort((a, b) => a[0] - b[0]);
      const segs = [];
      let cur = 0;
      for (const [c0, c1] of cuts) {
        if (c0 > cur + 0.01) {
          segs.push([ax + dx * cur, ay + dy * cur, ax + dx * c0, ay + dy * c0]);
        }
        cur = Math.max(cur, c1);
      }
      if (cur < 0.99) {
        segs.push([ax + dx * cur, ay + dy * cur, bx, by]);
      }
      return segs;
    };

    const extrudeSegment = (ax, ay, bx, by, yBot, yTop, rgb, isFocused, dimmed, fillMult, openings, forceFootprint, objRef) => {
      const pieces = openings && openings.length ? splitByOpenings(ax, ay, bx, by, openings) : [[ax, ay, bx, by]];
      const asFlat = footprintOnly || Boolean(forceFootprint);
      for (const [x0, y0, x1, y1] of pieces) {
        if (asFlat) {
          lines.push({
            pts: [to3D(x0, y0, yBot), to3D(x1, y1, yBot)],
            rgb,
            alpha: dimmed ? 0.14 : (isFocused ? 0.88 : 0.48),
            width: dimmed ? 0.7 : (isFocused ? 1.75 : 1.1)
          });
          wallCount++;
          continue;
        }
        quads.push({
          pts: [to3D(x0, y0, yBot), to3D(x1, y1, yBot), to3D(x1, y1, yTop), to3D(x0, y0, yTop)],
          rgb,
          hot: isFocused,
          fillAlpha: dimmed ? 0.015 : (isFocused ? 0.08 : 0.045) * (fillMult || 1),
          strokeAlpha: dimmed ? 0.10 : (isFocused ? 0.74 : 0.38),
          lineWidth: dimmed ? 0.55 : (isFocused ? 1.3 : 0.9),
          objRef: objRef || null
        });
        wallCount++;
      }
    };

    const resolveEndpoint = (fl, ref) => {
      if (!ref) return null;
      if (ref.kind === "pin") {
        const p = (fl.mapPins || [])[Number(ref.idx)];
        return p ? { x: Number(p.x), y: Number(p.y) } : null;
      }
      if (ref.kind === "shape") {
        const sh = (fl.drawShapes || [])[Number(ref.idx)];
        if (!sh) return null;
        if (sh.x !== undefined && sh.y !== undefined) return { x: Number(sh.x), y: Number(sh.y) };
        if (sh.x1 !== undefined && sh.x2 !== undefined) return { x: (Number(sh.x1) + Number(sh.x2)) * 0.5, y: (Number(sh.y1) + Number(sh.y2)) * 0.5 };
      }
      return null;
    };

    floors.forEach((fl, fIdx) => {
      const yBot = baseYOffset - fIdx * floorStep;
      const yTop = yBot - wallH;
      const isFocused = !focusId || focusId === fl.id;
      const dimmed = Boolean(focusId) && focusId !== fl.id;

      // Våningsplatta + subtilt 3D-rutnät för skarp djupkänsla
      const pad = Math.max(18, span * 0.045);
      const sx0 = minX - pad, sx1 = maxX + pad, sy0 = minY - pad, sy1 = maxY + pad;
      quads.push({
        pts: [to3D(sx0, sy0, yBot), to3D(sx1, sy0, yBot), to3D(sx1, sy1, yBot), to3D(sx0, sy1, yBot)],
        rgb: isFocused ? HOLO_CYAN : [100, 116, 139],
        fillAlpha: dimmed ? 0.012 : 0.038,
        strokeAlpha: dimmed ? 0.10 : 0.34,
        lineWidth: 0.9
      });
      if (!dimmed) {
        const gridN = 6;
        for (let g = 1; g < gridN; g++) {
          const t = g / gridN;
          const gx = sx0 + (sx1 - sx0) * t;
          const gy = sy0 + (sy1 - sy0) * t;
          lines.push({ pts: [to3D(gx, sy0, yBot), to3D(gx, sy1, yBot)], rgb: HOLO_CYAN, alpha: 0.10, width: 0.65 });
          lines.push({ pts: [to3D(sx0, gy, yBot), to3D(sx1, gy, yBot)], rgb: HOLO_CYAN, alpha: 0.10, width: 0.65 });
        }
      }
      if (activeLabelMode !== "off" && !dimmed) {
        nodes.push({
          pt: to3D(sx0, sy0, yBot - 0.05),
          rgb: HOLO_CYAN,
          radius: 2.5,
          label: `L${fIdx + 1}: ${fl.name || ("Floor " + (fIdx + 1))}`,
          hoverTitle: `Floor L${fIdx + 1}: ${fl.name || ("Floor " + (fIdx + 1))}`
        });
      }

      // Samla alla dimtäckta rektanglar (både fogZones och rum med fogged: true)
      const fogRects = [];
      for (const fz of (fl.fogZones || [])) {
        if (fz && fz.active !== false) fogRects.push({ x: Number(fz.x), y: Number(fz.y), w: Number(fz.w), h: Number(fz.h) });
      }
      for (const sh of (fl.drawShapes || [])) {
        if (sh && sh.fogged) {
          const rb = getRectBounds(sh);
          if (rb) fogRects.push(rb);
        }
      }
      const inFog = (x, y) => {
        if (!playerSafe || !fogRects.length) return false;
        return fogRects.some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
      };

      // Samla alla dörrar på våningen så vi kan klippa fysiska dörröppningar i väggarna
      const floorOpenings = [];
      for (const sh of (fl.drawShapes || [])) {
        if (!sh || sh.hidden || (playerSafe && sh.gmOnly)) continue;
        const st = String(sh.t || sh.kind || "").toLowerCase();
        if (st === "door") {
          floorOpenings.push({ x: Number(sh.x || 0), y: Number(sh.y || 0), half: sh.doorStyle === "double" ? 18 : 13 });
        }
      }

      // Extrudera alla ritade former (wall, room, zone, rect, poly, circle, door, duct)
      (fl.drawShapes || []).forEach((sh, shIdx) => {
        if (!sh || sh.hidden) return;
        if (playerSafe && sh.gmOnly) return;

        const layer = resolveLayer("shape", sh);
        if (activePlane !== "all" && layer !== activePlane) {
          const isStruct = ["wall", "line", "room", "rect"].includes(String(sh.t || sh.kind || "").toLowerCase());
          if (!(layer === "physical" && isStruct)) return;
        }
        const planeDim = dimmed || (activePlane !== "all" && layer !== activePlane);
        const objFlat = footprintObjectKeys.has(`${fl.id}|${shIdx}`);

        const t = String(sh.t || sh.kind || "rect").toLowerCase();
        const defaultRgb = layer === "astral" ? HOLO_VIOLET : (layer === "matrix" ? HOLO_TEAL : HOLO_CYAN);
        const rgb = layer === "astral" ? HOLO_VIOLET : resolveWallRgb(sh.c, defaultRgb);

        if (t === "rect" || t === "room" || t === "zone") {
          const rb = getRectBounds(sh);
          if (!rb || rb.w <= 0 || rb.h <= 0) return;
          if (playerSafe && (sh.fogged || inFog(rb.x + rb.w * 0.5, rb.y + rb.h * 0.5))) return;
          const isZone = t === "zone";
          const hTop = isZone ? yBot - wallH * 0.52 : yTop;
          const ref = { floorId: fl.id, kind: /** @type {"shape"} */ ("shape"), idx: shIdx };
          const isSelObj = Boolean(selectedObj && selectedObj.floorId === fl.id && selectedObj.kind === "shape" && selectedObj.idx === shIdx);
          const drawRgb = isSelObj ? HOLO_AMBER : rgb;
          quads.push({
            pts: [to3D(rb.x, rb.y, yBot), to3D(rb.x + rb.w, rb.y, yBot), to3D(rb.x + rb.w, rb.y + rb.h, yBot), to3D(rb.x, rb.y + rb.h, yBot)],
            rgb: drawRgb,
            hot: (isFocused && !planeDim && isZone) || isSelObj,
            fillAlpha: planeDim ? 0.012 : (isSelObj ? 0.18 : (isZone ? 0.11 : 0.055)),
            strokeAlpha: planeDim ? 0.08 : (isSelObj ? 0.95 : 0.36),
            lineWidth: planeDim ? 0.5 : (isSelObj ? 1.6 : 0.85),
            objRef: ref
          });
          extrudeSegment(rb.x, rb.y, rb.x + rb.w, rb.y, yBot, hTop, drawRgb, isFocused && !planeDim, planeDim, isZone ? 0.8 : 1, isZone ? null : floorOpenings, objFlat, ref);
          extrudeSegment(rb.x + rb.w, rb.y, rb.x + rb.w, rb.y + rb.h, yBot, hTop, drawRgb, isFocused && !planeDim, planeDim, isZone ? 0.8 : 1, isZone ? null : floorOpenings, objFlat, ref);
          extrudeSegment(rb.x + rb.w, rb.y + rb.h, rb.x, rb.y + rb.h, yBot, hTop, drawRgb, isFocused && !planeDim, planeDim, isZone ? 0.8 : 1, isZone ? null : floorOpenings, objFlat, ref);
          extrudeSegment(rb.x, rb.y + rb.h, rb.x, rb.y, yBot, hTop, drawRgb, isFocused && !planeDim, planeDim, isZone ? 0.8 : 1, isZone ? null : floorOpenings, objFlat, ref);
          if (!planeDim) {
            const labelTxt = String(sh.name || `${t.charAt(0).toUpperCase() + t.slice(1)} #${shIdx + 1}`);
            nodes.push({
              pt: to3D(rb.x + rb.w * 0.5, rb.y + rb.h * 0.5, yBot - 0.02),
              rgb: drawRgb,
              radius: isSelObj ? 4.4 : 2.2,
              pulse: isSelObj,
              label: "",
              hoverTitle: `${labelTxt} [${layer.toUpperCase()} · L${fIdx + 1}]`,
              objRef: ref
            });
          }
        } else if (t === "line" || t === "wall") {
          const x1 = Number(sh.x1 || 0), y1 = Number(sh.y1 || 0), x2 = Number(sh.x2 || 0), y2 = Number(sh.y2 || 0);
          if (inFog((x1 + x2) * 0.5, (y1 + y2) * 0.5)) return;
          const ref = { floorId: fl.id, kind: /** @type {"shape"} */ ("shape"), idx: shIdx };
          const isSelWall = Boolean(selectedObj && selectedObj.floorId === fl.id && selectedObj.kind === "shape" && selectedObj.idx === shIdx);
          extrudeSegment(x1, y1, x2, y2, yBot, yTop, isSelWall ? HOLO_AMBER : rgb, isFocused && !planeDim, planeDim, 1.15, floorOpenings, objFlat, ref);
        } else if (t === "duct") {
          const x1 = Number(sh.x1 || 0), y1 = Number(sh.y1 || 0), x2 = Number(sh.x2 || 0), y2 = Number(sh.y2 || 0);
          if (inFog((x1 + x2) * 0.5, (y1 + y2) * 0.5)) return;
          lines.push({ pts: [to3D(x1, y1, yTop - 0.03), to3D(x2, y2, yTop - 0.03)], rgb: HOLO_TEAL, alpha: planeDim ? 0.12 : 0.78, width: 2.0, dashed: true });
        } else if (t === "circle") {
          const rb = getRectBounds(sh);
          if (!rb || rb.w <= 0) return;
          const rcx = rb.x + rb.w * 0.5, rcy = rb.y + rb.h * 0.5;
          if (inFog(rcx, rcy)) return;
          const segs = 12;
          for (let i = 0; i < segs; i++) {
            const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
            extrudeSegment(
              rcx + Math.cos(a0) * rb.w * 0.5, rcy + Math.sin(a0) * rb.h * 0.5,
              rcx + Math.cos(a1) * rb.w * 0.5, rcy + Math.sin(a1) * rb.h * 0.5,
              yBot, yTop, rgb, isFocused && !planeDim, planeDim, 0.9, null, objFlat
            );
          }
        } else if (t === "poly" || t === "polygon") {
          let pts = Array.isArray(sh.pts) ? sh.pts : null;
          if (!pts) {
            const rb = getRectBounds(sh);
            const sides = Math.max(3, Number(sh.sides || 6));
            if (rb && rb.w > 0) {
              pts = [];
              for (let i = 0; i < sides; i++) {
                const a = (i / sides) * Math.PI * 2 - Math.PI * 0.5;
                pts.push([rb.x + rb.w * 0.5 + Math.cos(a) * rb.w * 0.5, rb.y + rb.h * 0.5 + Math.sin(a) * rb.h * 0.5]);
              }
            }
          }
          if (pts && pts.length >= 3) {
            for (let i = 0; i < pts.length; i++) {
              const p0 = pts[i], p1 = pts[(i + 1) % pts.length];
              extrudeSegment(Number(p0[0]), Number(p0[1]), Number(p1[0]), Number(p1[1]), yBot, yTop, rgb, isFocused && !planeDim, planeDim, 1, null, objFlat);
            }
          }
        } else if (t === "door" || t === "window") {
          const x = Number(sh.x || 0), y = Number(sh.y || 0);
          if (inFog(x, y)) return;
          const isVert = Boolean(sh.v);
          const half = sh.doorStyle === "double" ? 18 : 13;
          const x0 = isVert ? x : x - half, y0 = isVert ? y - half : y;
          const x1 = isVert ? x : x + half, y1 = isVert ? y + half : y;
          const doorRgb = sh.doorStyle === "maglock" || sh.doorStyle === "vault" ? HOLO_AMBER : HOLO_TEAL;
          lines.push({ pts: [to3D(x0, y0, yBot), to3D(x1, y1, yBot)], rgb: doorRgb, alpha: planeDim ? 0.2 : 0.95, width: 2.2 });
          if (!footprintOnly && !objFlat) {
            const lintelY = yBot - wallH * 0.82;
            lines.push({
              pts: [to3D(x0, y0, yBot), to3D(x0, y0, lintelY), to3D(x1, y1, lintelY), to3D(x1, y1, yBot)],
              rgb: doorRgb,
              alpha: planeDim ? 0.2 : 0.95,
              width: 1.9
            });
          }
          if (!planeDim) {
            const isSelDoor = Boolean(selectedObj && selectedObj.floorId === fl.id && selectedObj.kind === "shape" && selectedObj.idx === shIdx);
            nodes.push({
              pt: to3D(x, y, yBot - (footprintOnly ? 0.04 : wallH * 0.45)),
              rgb: isSelDoor ? HOLO_AMBER : doorRgb,
              radius: isSelDoor ? 4.2 : 2.4,
              pulse: isSelDoor,
              label: "",
              hoverTitle: `${String(sh.name || (sh.doorStyle ? sh.doorStyle + " Door" : "Door"))} [${layer.toUpperCase()} · L${fIdx + 1}]`,
              objRef: { floorId: fl.id, kind: "shape", idx: shIdx }
            });
          }
          wallCount++;
        }
      });

      // Säkerhetspins & POI-markörer (respekterar planfilter & Player-Safe fail-closed)
      (fl.mapPins || []).forEach((p, pIdx) => {
        if (!p || p.hidden) return;
        if (playerSafe && p.gmOnly) return;
        const pLayer = resolveLayer("pin", p);
        if (activePlane !== "all" && pLayer !== activePlane) return;
        const px = Number(p.x || 0), py = Number(p.y || 0);
        if (inFog(px, py)) return;
        const isSec = /camera|turret|maglock|sensor|alarm|ward|spirit|gas|fab|lodge|server/i.test(String(p.type || p.kind || ""));
        const pinRgb = pLayer === "astral" ? HOLO_VIOLET : (isSec ? HOLO_AMBER : HOLO_TEAL);
        const title = String(p.label || p.name || p.type || "Pin");
        const isSelPin = Boolean(selectedObj && selectedObj.floorId === fl.id && selectedObj.kind === "pin" && selectedObj.idx === pIdx);
        nodes.push({
          pt: to3D(px, py, yTop - 0.10),
          stemBase: to3D(px, py, yBot),
          rgb: dimmed ? [100, 116, 139] : (isSelPin ? HOLO_AMBER : pinRgb),
          radius: dimmed ? 2.0 : (isSelPin ? 5.0 : 3.8),
          pulse: !dimmed && (isSec || isSelPin),
          label: activeLabelMode === "pins" && !dimmed ? title.slice(0, 16) : "",
          hoverTitle: `${title} [${pLayer.toUpperCase()} · L${fIdx + 1}]`,
          objRef: { floorId: fl.id, kind: "pin", idx: pIdx }
        });
        pinCount++;
      });

      // GM-larmkablar (STRIKT dolda i Player-Safe & i ren Astral-vy)
      if (!playerSafe && activePlane !== "astral") {
        const wLinks = Array.isArray(fl.wiringLinks) ? fl.wiringLinks : (fIdx === 0 && Array.isArray(mission?.wiringLinks) ? mission.wiringLinks : []);
        for (const wl of wLinks) {
          const a = resolveEndpoint(fl, wl?.from);
          const b = resolveEndpoint(fl, wl?.to);
          if (!a || !b) continue;
          lines.push({
            pts: [to3D(a.x, a.y, yTop - 0.04), to3D(b.x, b.y, yTop - 0.04)],
            rgb: HOLO_RED,
            alpha: dimmed ? 0.18 : 0.85,
            width: 1.5,
            dashed: true
          });
          wireCount++;
        }
        const wires = Array.isArray(fl.securityWires) ? fl.securityWires : (fIdx === 0 && Array.isArray(mission?.securityWires) ? mission.securityWires : []);
        for (const w of wires) {
          if (!w || w.x1 === undefined || w.x2 === undefined) continue;
          lines.push({
            pts: [to3D(Number(w.x1), Number(w.y1), yTop - 0.04), to3D(Number(w.x2), Number(w.y2), yTop - 0.04)],
            rgb: HOLO_RED,
            alpha: dimmed ? 0.18 : 0.85,
            width: 1.5,
            dashed: true
          });
          wireCount++;
        }
      }

      // Live Combat Tokens (dolda i dimma i Player-Safe)
      for (const tok of (fl.tokens || [])) {
        if (!tok) continue;
        const tx = Number(tok.x || 0), ty = Number(tok.y || 0);
        if (inFog(tx, ty)) continue;
        const isNpc = String(tok.type || "").toUpperCase() === "NPC";
        const tokName = String(tok.name || "Token");
        nodes.push({
          pt: to3D(tx, ty, yBot - wallH * 0.55),
          stemBase: to3D(tx, ty, yBot),
          rgb: isNpc ? HOLO_RED : HOLO_TEAL,
          radius: 4.2,
          label: activeLabelMode === "pins" && !dimmed ? tokName.slice(0, 14) : "",
          hoverTitle: `${tokName} [${isNpc ? "NPC" : "PC"} · L${fIdx + 1}]`
        });
        tokenCount++;
      }
    });

    return {
      quads,
      lines,
      nodes,
      yCenterFactor: 0.54,
      scanBeam: true,
      stats: { floorCount: floors.length, wallCount, pinCount, wireCount, tokenCount }
    };
  }

  function mountCanvas(mission, opts) {
    if (typeof document === "undefined" || typeof requestAnimationFrame !== "function") return;
    stopLoop();
    const canvas = /** @type {HTMLCanvasElement | null} */ (document.getElementById("swn-sitemap-3d-canvas"));
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const H = getHolo();
    if (!ctx || !H) return;

    const scene = buildBuildingScene(mission, opts);
    activeControls = H.bindPointerControls(canvas, cam);
    let downPt = { x: 0, y: 0 };
    const pointInPoly = (px, py, poly) => {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
        const intersect = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
        if (intersect) inside = !inside;
      }
      return inside;
    };

    const onHoverDown = (e) => { downPt = { x: e.clientX, y: e.clientY }; };
    const onHoverUp = (e) => {
      // Snabbklick (<= 8 px förflyttning) väljer närmaste 3D-pin/dörr eller klickat 3D-rum/vägg!
      if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 8) return;
      const r = canvas.getBoundingClientRect();
      const cx = e.clientX - r.left, cy = e.clientY - r.top;
      const W = Math.max(300, Math.floor(r.width || 720));
      const Hpx = Math.max(360, Math.floor(r.height || 480));
      let hit = null, bestD = 28;
      // 1. Prioritera pins, dörrar och rumspunkter
      for (const n of (scene.nodes || [])) {
        if (!n.objRef) continue;
        const pr = H.projectPoint(H.transformPoint(n.pt, cam), cam, W, Hpx, scene.yCenterFactor);
        const d = Math.hypot(pr.x - cx, pr.y - cy);
        if (d < bestD) { bestD = d; hit = n.objRef; }
      }
      // 2. Annars träfftesta direkt mot främsta 3D-quad (rumsgolv / vägg) under muspekaren
      if (!hit) {
        let bestZ = -Infinity;
        for (const q of (scene.quads || [])) {
          if (!q.objRef || !q.pts || q.pts.length < 3) continue;
          const tv = q.pts.map((p) => H.transformPoint(p, cam));
          const pr = tv.map((v) => H.projectPoint(v, cam, W, Hpx, scene.yCenterFactor));
          if (pointInPoly(cx, cy, pr)) {
            const avgZ = tv.reduce((s, v) => s + v[2], 0) / tv.length;
            if (avgZ > bestZ) { bestZ = avgZ; hit = q.objRef; }
          }
        }
      }
      if (hit) selectObject(hit.floorId, hit.kind, hit.idx);
    };
    const onHoverMove = (e) => {
      const r = canvas.getBoundingClientRect();
      pointerPos = { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onHoverLeave = () => { pointerPos = { x: -9999, y: -9999 }; };
    canvas.addEventListener("pointerdown", onHoverDown);
    canvas.addEventListener("pointerup", onHoverUp);
    canvas.addEventListener("pointermove", onHoverMove);
    canvas.addEventListener("pointerleave", onHoverLeave);
    const prevDestroy = activeControls.destroy;
    activeControls.destroy = () => {
      canvas.removeEventListener("pointerdown", onHoverDown);
      canvas.removeEventListener("pointerup", onHoverUp);
      canvas.removeEventListener("pointermove", onHoverMove);
      canvas.removeEventListener("pointerleave", onHoverLeave);
      prevDestroy();
    };

    let lastT = performance.now();
    const tick = (now) => {
      if (!document.getElementById("swn-sitemap-3d-canvas")) {
        stopLoop();
        return;
      }
      const dt = (now - lastT) / 1000;
      lastT = now;
      H.stepCamera(cam, dt, Boolean(activeControls && activeControls.isDragging()));

      const rect = canvas.parentElement ? canvas.parentElement.getBoundingClientRect() : { width: 720, height: 480 };
      const W = Math.max(300, Math.floor(rect.width || 720));
      const Hpx = Math.max(360, Math.floor(rect.height || 480));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.floor(W * dpr) || canvas.height !== Math.floor(Hpx * dpr)) {
        canvas.width = Math.floor(W * dpr);
        canvas.height = Math.floor(Hpx * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      H.renderScene(ctx, scene, cam, W, Hpx, now);

      // Ren 3D-hover-callout (noll textröra — visar bara noden under muspekaren!)
      let bestNode = null;
      let bestDist = 24;
      for (const n of (scene.nodes || [])) {
        if (!n.hoverTitle) continue;
        const pr = H.projectPoint(H.transformPoint(n.pt, cam), cam, W, Hpx, scene.yCenterFactor);
        const d = Math.hypot(pr.x - pointerPos.x, pr.y - pointerPos.y);
        if (d < bestDist) { bestDist = d; bestNode = { n, pr }; }
      }
      const hoverEl = document.getElementById("swn-sitemap-3d-hover");
      if (bestNode) {
        hoveredLabel = bestNode.n.hoverTitle;
        const { pr, n } = bestNode;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, (n.radius || 3.4) + 5, 0, Math.PI * 2);
        ctx.strokeStyle = "#F0C06E";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.font = "700 11px 'JetBrains Mono', Consolas, monospace";
        const tw = ctx.measureText(hoveredLabel).width;
        const bx = Math.max(10, Math.min(W - tw - 22, pr.x + 12));
        const by = Math.max(36, pr.y - 26);
        ctx.fillStyle = "rgba(11, 14, 20, 0.92)";
        ctx.strokeStyle = "#F0C06E";
        ctx.lineWidth = 1.1;
        ctx.fillRect(bx, by, tw + 14, 20);
        ctx.strokeRect(bx, by, tw + 14, 20);
        ctx.fillStyle = "#F8FAFC";
        ctx.fillText(hoveredLabel, bx + 7, by + 13.5);
        if (hoverEl) hoverEl.textContent = `INSPECT: ${hoveredLabel}`;
      } else {
        hoveredLabel = "";
        if (hoverEl) hoverEl.textContent = `Walls: ${scene.stats.wallCount} · Pins: ${scene.stats.pinCount} · Wires: ${scene.stats.wireCount} · Tokens: ${scene.stats.tokenCount}`;
      }

      const angleEl = document.getElementById("swn-sitemap-3d-angle");
      if (angleEl) {
        const yawDeg = Math.round(((cam.yaw * 180 / Math.PI) % 360 + 360) % 360);
        const pitchDeg = Math.round(cam.pitch * 180 / Math.PI);
        angleEl.textContent = `YAW ${String(yawDeg).padStart(3, "0")}° · TILT +${pitchDeg}°`;
      }
      activeRaf = requestAnimationFrame(tick);
    };
    activeRaf = requestAnimationFrame(tick);
  }

  function renderPanel(mission, opts) {
    const o = opts || {};
    const playerSafe = Boolean(o.playerSafe);
    const floors = (mission?.mapFloors || []).filter((f) => f && f.viewType !== "elevation");
    const preview = buildBuildingScene(mission, { playerSafe });

    if (typeof requestAnimationFrame === "function" && typeof document !== "undefined") {
      requestAnimationFrame(() => mountCanvas(mission, o));
    }

    return `
      <section class="md-card p-4 space-y-3 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b md-divider">
          <div>
            <span class="md-overline">3D Holographic Building Schematic</span>
            <h4 class="md-title text-sm">${esc(mission?.title || "Active Site")} — ${preview.stats.floorCount} Floor${preview.stats.floorCount === 1 ? "" : "s"}</h4>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 mono">
            <button type="button" onclick="SR5GMSiteMap3DHolo.snapView('iso')" class="md-btn-outlined py-1 px-2 text-[11px]">Iso</button>
            <button type="button" onclick="SR5GMSiteMap3DHolo.snapView('front')" class="md-btn-outlined py-1 px-2 text-[11px]">Front</button>
            <button type="button" onclick="SR5GMSiteMap3DHolo.snapView('side')" class="md-btn-outlined py-1 px-2 text-[11px]">Side</button>
            <button type="button" onclick="SR5GMSiteMap3DHolo.snapView('back')" class="md-btn-outlined py-1 px-2 text-[11px]">Back</button>
            <button type="button" onclick="SR5GMSiteMap3DHolo.snapView('top')" class="md-btn-outlined py-1 px-2 text-[11px]">Top</button>
            <button type="button" onclick="SR5GMSiteMap3DHolo.toggleAutoSpin()" class="md-chip py-0.5 px-2 text-[11px] ${cam.autoSpin ? "selected" : ""}" style="height:26px;">
              Auto: ${cam.autoSpin ? "ON" : "OFF"}
            </button>
            <button type="button" onclick="SR5GMSiteMap3DHolo.cycleLabelMode()" class="md-chip py-0.5 px-2 text-[11px] ${labelMode !== "off" ? "selected" : ""}" style="height:26px;" title="Cycle 3D labels: Hover Only (cleanest) / Pins / Off">
              Labels: ${labelMode.toUpperCase()}
            </button>
            <div class="inline-flex items-center rounded overflow-hidden border md-divider" role="group" aria-label="3D Render Style">
              <button type="button" onclick="SR5GMSiteMap3DHolo.setRenderStyle('footprint')" class="${renderStyle === "footprint" ? "md-btn-filled" : "md-btn-outlined"} py-1 px-2 text-[11px]" style="border:0; border-radius:0;">Footprint</button>
              <button type="button" onclick="SR5GMSiteMap3DHolo.setRenderStyle('walls')" class="${renderStyle === "walls" ? "md-btn-filled" : "md-btn-outlined"} py-1 px-2 text-[11px]" style="border:0; border-radius:0;">3D Walls</button>
            </div>
            <button type="button" onclick="SR5GMSiteMap3DHolo.toggleObjectsPanel()" class="md-chip py-0.5 px-2 text-[11px] ${showObjectsPanel ? "selected" : ""}" style="height:26px;" title="Show or hide individual 3D object visibility list">
              Objects
            </button>
            <button type="button" onclick="SR5GMSiteMap3DHolo.set3DMode(false)" class="md-btn-filled py-1 px-2.5 text-[11px]">
              &larr; 2D Edit
            </button>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="md-overline mr-1">Plane:</span>
            ${[
              { id: "all", label: "All Planes" },
              { id: "physical", label: "Physical" },
              { id: "matrix", label: "Matrix" },
              { id: "astral", label: "Astral" }
            ].map((pl) => `
              <button type="button" onclick="SR5GMSiteMap3DHolo.setPlaneFilter('${pl.id}')" class="md-chip py-0.5 px-2 text-[11px] ${planeFilter === pl.id ? "selected" : ""}" style="height:26px;">
                ${pl.label}
              </button>
            `).join("")}
            <span class="opacity-30 px-1">|</span>
            <span class="md-overline mr-1">Floor:</span>
            <button type="button" onclick="SR5GMSiteMap3DHolo.setFocusFloor('')" class="md-chip py-0.5 px-2 text-[11px] ${!focusFloorId ? "selected" : ""}" style="height:26px;">All Floors</button>
            ${floors.map((fl, idx) => `
              <button type="button" onclick="SR5GMSiteMap3DHolo.setFocusFloor('${esc(fl.id)}')" class="md-chip py-0.5 px-2 text-[11px] ${focusFloorId === fl.id ? "selected" : ""}" style="height:26px;">
                L${idx + 1}: ${esc(fl.name || ("Floor " + (idx + 1)))}
              </button>
            `).join("")}
          </div>
          ${floors.length > 1 ? `
            <label class="flex items-center gap-2 mono text-[11px]">
              <span class="md-body-sm">Floor Explode:</span>
              <input type="range" min="1.0" max="2.6" step="0.15" value="${floorSpread.toFixed(2)}"
                oninput="SR5GMSiteMap3DHolo.setFloorSpread(this.value)" aria-label="Floor vertical spread" />
              <span class="font-bold">${floorSpread.toFixed(1)}x</span>
            </label>
          ` : ""}
        </div>

        <div class="${showObjectsPanel ? "gm-split-main" : ""}" style="${showObjectsPanel ? "gap: 12px;" : ""}">
          <div class="relative rounded-xl overflow-hidden border md-divider min-w-0" style="height: 520px; background: radial-gradient(circle at 50% 48%, rgba(122,212,230,0.12) 0%, rgba(11,14,20,0.95) 70%);">
            <div class="flex items-center justify-between pointer-events-none mono text-[11px]" style="position:absolute; top:10px; left:12px; right:12px; z-index:10;">
              <span class="md-badge-secondary px-2 py-0.5">${playerSafe ? "PLAYER-SAFE HOLO (FOG ACTIVE)" : "GM FULL HOLO"} · ${planeFilter.toUpperCase()}</span>
              <span id="swn-sitemap-3d-angle" class="md-badge-tertiary px-2 py-0.5">YAW 036° · TILT +32°</span>
            </div>
            <canvas id="swn-sitemap-3d-canvas" style="position:absolute; inset:0; width:100%; height:100%; cursor:grab; display:block;"></canvas>
            <div class="flex flex-wrap items-center justify-between gap-2 pointer-events-none mono text-[10px]" style="position:absolute; bottom:10px; left:12px; right:12px; z-index:10; opacity:0.85;">
              <span id="swn-sitemap-3d-hover">Walls: ${preview.stats.wallCount} · Pins: ${preview.stats.pinCount} · Wires: ${preview.stats.wireCount} · Tokens: ${preview.stats.tokenCount}</span>
              <span>Hover any pin/room to inspect · Drag horizontally 360° · Scroll to zoom</span>
            </div>
          </div>

          ${showObjectsPanel ? (() => {
            const targetFloors = focusFloorId ? floors.filter((f) => f.id === focusFloorId) : floors;
            /** @type {Array<{ floorId: string, floorLabel: string, kind: "shape"|"pin", idx: number, title: string, layer: string, hidden: boolean, badge: string }>} */
            const rows = [];
            targetFloors.forEach((fl, fIdx) => {
              const flLabel = `L${fIdx + 1}`;
              (fl.drawShapes || []).forEach((sh, idx) => {
                if (!sh) return;
                if (playerSafe && sh.gmOnly) return;
                const t = String(sh.t || sh.kind || "shape").toLowerCase();
                if (t === "text") return;
                const layer = resolveLayer("shape", sh);
                if (planeFilter !== "all" && layer !== planeFilter) return;
                const title = String(sh.name || `${t.charAt(0).toUpperCase() + t.slice(1)} #${idx + 1}`);
                rows.push({ floorId: fl.id, floorLabel: flLabel, kind: "shape", idx, title, layer, hidden: Boolean(sh.hidden), badge: t.toUpperCase() });
              });
              (fl.mapPins || []).forEach((p, idx) => {
                if (!p) return;
                if (playerSafe && p.gmOnly) return;
                const layer = resolveLayer("pin", p);
                if (planeFilter !== "all" && layer !== planeFilter) return;
                const title = String(p.label || p.name || p.type || `Pin #${idx + 1}`);
                rows.push({ floorId: fl.id, floorLabel: flLabel, kind: "pin", idx, title, layer, hidden: Boolean(p.hidden), badge: "PIN" });
              });
            });
            const flatCount = footprintObjectKeys.size;
            return `
              <aside class="md-card-inner p-3 flex flex-col gap-2" style="height: 520px;">
                <div class="flex items-center justify-between gap-2 pb-1.5 border-b md-divider">
                  <span class="md-overline">Objects (${rows.length})</span>
                  ${flatCount > 0 ? `<button type="button" onclick="SR5GMSiteMap3DHolo.restoreAllWalls()" class="md-btn-outlined py-0 px-1.5 text-[10px] mono">Restore 3D (${flatCount})</button>` : `<span class="md-body-sm text-[10px] mono">Per-Object 3D</span>`}
                </div>
                <div class="flex-1 overflow-y-auto space-y-1 pr-1">
                  ${rows.map((r) => {
                    const isFlat = r.kind === "shape" && (renderStyle === "footprint" || footprintObjectKeys.has(`${r.floorId}|${r.idx}`));
                    const isSelectedRow = Boolean(selectedObj && selectedObj.floorId === r.floorId && selectedObj.kind === r.kind && selectedObj.idx === r.idx);
                    return `
                    <div class="flex items-center justify-between gap-1.5 px-2 py-1 rounded border text-[11px] ${r.hidden ? "opacity-45" : ""}" style="${isSelectedRow ? "border-color: var(--md-tertiary, #F0C06E); background: rgba(240,192,110,0.09);" : "border-color: var(--md-outline-variant);"}">
                      <button type="button"
                        onclick="SR5GMSiteMap3DHolo.selectObject('${esc(r.floorId)}', '${r.kind}', ${r.idx})"
                        class="min-w-0 flex-1 truncate text-left bg-transparent border-0 p-0 cursor-pointer text-inherit" title="Inspect ${esc(r.title)} (${esc(r.layer)})">
                        <span class="mono text-[9px] opacity-65 mr-1">${esc(r.floorLabel)}·${esc(r.badge)}</span>
                        <span class="font-semibold">${esc(r.title)}</span>
                      </button>
                      ${r.kind === "shape" ? `
                        <button type="button"
                          aria-label="Toggle ${esc(r.title)} between 3D and footprint"
                          onclick="SR5GMSiteMap3DHolo.toggleObjectFootprint('${esc(r.floorId)}', ${r.idx})"
                          class="${isFlat ? "md-btn-outlined" : "md-btn-tonal"} py-0 px-1.5 text-[10px] mono shrink-0">
                          ${(r.badge === "DOOR" || r.badge === "WINDOW") ? (isFlat ? "Flat" : "Door ON") : (isFlat ? "Footprint" : "3D Walls")}
                        </button>
                      ` : `
                        <button type="button"
                          aria-label="${r.hidden ? "Show" : "Hide"} ${esc(r.title)}"
                          onclick="SR5GMSiteMap3DHolo.toggleObjectHidden('${esc(r.floorId)}', 'pin', ${r.idx})"
                          class="${r.hidden ? "md-btn-outlined" : "md-btn-tonal"} py-0 px-1.5 text-[10px] mono shrink-0">
                          ${r.hidden ? "Hidden" : "Pin ON"}
                        </button>
                      `}
                    </div>
                  `;
                  }).join("") || '<div class="md-body-sm p-2">No objects in this plane/floor filter.</div>'}
                </div>
              </aside>
            `;
          })() : ""}
        </div>

        ${(() => {
          const defaultPrompt = `<div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2 text-[11px] md-body-sm mono"><span>INSPECTOR: Click any room, door, or pin in the 3D hologram or Objects list to inspect its SR5 specs.</span></div>`;
          if (!selectedObj) return defaultPrompt;
          const fl = floors.find((f) => f && f.id === selectedObj.floorId);
          const flIdx = fl ? floors.indexOf(fl) : -1;
          const item = fl ? (selectedObj.kind === "pin" ? (fl.mapPins || [])[selectedObj.idx] : (fl.drawShapes || [])[selectedObj.idx]) : null;
          if (!item) {
            selectedObj = null;
            return defaultPrompt;
          }
          if (playerSafe && item.gmOnly) {
            return `<div class="md-card-inner px-3 py-2 text-[11px] md-body-sm mono">INSPECTOR: Selected object is GM-only (hidden in Player-Safe view).</div>`;
          }
          const vs = (/** @type {any} */ (window)).SR5VectorStudio;
          const specSummary = vs && typeof vs.formatItemSpecSummary === "function" ? vs.formatItemSpecSummary(selectedObj.kind, item, mission?.mapFloors || []) : "";
          const layer = resolveLayer(selectedObj.kind, item);
          const title = String(item.label || item.name || item.type || item.t || "Object");
          const notes = String(item.notes || item.desc || "").trim();
          const isFlat = selectedObj.kind === "shape" && (renderStyle === "footprint" || footprintObjectKeys.has(`${selectedObj.floorId}|${selectedObj.idx}`));
          return `
            <div class="md-card-high p-3 flex flex-wrap items-center justify-between gap-3 text-xs" style="border-left: 3px solid var(--md-tertiary, #F0C06E);">
              <div class="min-w-0 flex-1 space-y-1">
                <div class="flex flex-wrap items-center gap-1.5 mono">
                  <span class="md-badge-tertiary px-2 py-0.5 text-[10px] font-bold">L${flIdx + 1}: ${esc(fl?.name || "Floor")}</span>
                  <span class="md-badge-secondary px-2 py-0.5 text-[10px] font-bold">${esc(layer.toUpperCase())}</span>
                  <span class="font-bold text-sm">${esc(title)}</span>
                  ${item.fogged ? `<span class="md-badge-error px-1.5 py-0.5 text-[10px]">FOGGED</span>` : ""}
                </div>
                <div class="md-body-sm mono text-[11px]">
                  ${specSummary ? esc(specSummary) : "No special SR5 security/barrier specs attached."}
                  ${notes ? ` · ${esc(notes)}` : ""}
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-1.5 mono shrink-0">
                ${selectedObj.kind === "shape" ? `
                  <button type="button" onclick="SR5GMSiteMap3DHolo.toggleObjectFootprint('${esc(selectedObj.floorId)}', ${selectedObj.idx})" class="md-btn-outlined py-1 px-2 text-[11px]">
                    ${isFlat ? "Show 3D Walls" : "Flatten to Footprint"}
                  </button>
                ` : ""}
                <button type="button" onclick="SR5GMSiteMap3DHolo.editSelectedIn2D()" class="md-btn-filled py-1 px-2.5 text-[11px]">Edit in 2D &rarr;</button>
                <button type="button" aria-label="Clear 3D selection" onclick="SR5GMSiteMap3DHolo.clearSelection()" class="md-icon-btn w-7 h-7 text-xs">X</button>
              </div>
            </div>
          `;
        })()}
      </section>
    `;
  }

  return {
    is3DMode,
    set3DMode,
    toggle3DMode,
    setFloorSpread,
    setFocusFloor,
    setPlaneFilter,
    setLabelMode,
    cycleLabelMode,
    toggleRenderStyle,
    setRenderStyle,
    toggleObjectsPanel,
    toggleObjectFootprint,
    restoreAllWalls,
    selectObject,
    clearSelection,
    editSelectedIn2D,
    toggleObjectHidden,
    toggleAutoSpin,
    snapView,
    buildBuildingScene,
    mountCanvas,
    stopLoop,
    renderPanel,
    getCamera: () => cam
  };
})();
