/**
 * SIXTH WORLD NEXUS UI - MISSION TACTICAL VECTOR STUDIO & HANDOUT RENDERER
 * Pure stateless SVG blueprint presets, shape/handle rendering & Player-Safe HTML handout export.
 * Exposed globally on window.SR5MissionVectorStudio (loaded before ui/gm_mission_briefing.js).
 */
window.SR5MissionVectorStudio = (function() {
  const esc = (s) => (window.escHtml
    ? window.escHtml(s)
    : String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;"));

  const BASE_W = 680;
  const BASE_H = 280;

  const DRAW_TOOLS = [
    { id: "pan",      key: "V", label: "Select / Pan", tip: "[V] Click/drag objects to select & move; drag empty space to box-select; Middle-click / Space+drag / Alt+drag (or touch) to pan" },
    { id: "wall",     key: "W", label: "Wall",     tip: "[W] Click & drag to draw a straight wall (pick Thin / Standard / Thick / Heavy)" },
    { id: "room",     key: "R", label: "Room",     tip: "[R] Click & drag to draw a room (Rect, Circle, or Polygon shape)" },
    { id: "zone",     key: "Z", label: "Zone",     tip: "[Z] Click & drag to mark a shaded tactical zone (Rect, Circle, or Polygon shape)" },
    { id: "door",     key: "D", label: "Door / Win", tip: "[D] Click map to place a Door (Standard, Double, Sliding, Maglock, Vault) or Window (Standard, Armored)" },
    { id: "route",    key: "A", label: "Route / Duct", tip: "[A] Click & drag to draw a Patrol/Escape Route arrow or HVAC Ventilation Duct" },
    { id: "freehand", key: "F", label: "Freehand", tip: "[F] Click & drag to sketch freehand (auto-compressed)" },
    { id: "text",     key: "T", label: "Text",     tip: "[T] Click map to place a text label" },
    { id: "pin",      key: "P", label: "Pin",      tip: "[P] Click map to place Shadowrun tactical pins" },
    { id: "fog",      key: "O", label: "Fog / Door", tip: "[O] 1-click any Room/Zone to toggle Fog-of-War, or click any Door to toggle Open/Closed (updates LOS cones)" },
    { id: "measure",  key: "M", label: "Measure",  tip: "[M] Click & drag anywhere to measure exact distance in meters & squares" },
    { id: "erase",    key: "E", label: "Erase",    tip: "[E] Click any drawn shape or pin to delete it" }
  ];

  const POLY_PRESETS = [
    { id: "triangle", label: "Triangle", sides: 3, rot: -90 },
    { id: "diamond",  label: "Diamond",  sides: 4, rot: 0 },
    { id: "pentagon", label: "Pentagon", sides: 5, rot: -90 },
    { id: "hexagon",  label: "Hexagon",  sides: 6, rot: 0 },
    { id: "octagon",  label: "Octagon",  sides: 8, rot: 22.5 }
  ];

  const SHAPE_KINDS = [
    { id: "rect",   label: "Rect" },
    { id: "circle", label: "Circle" },
    ...POLY_PRESETS
  ];

  const WALL_THICKNESSES = [
    { id: 2, label: "Thin (2px)",     tip: "Drywall / Glass partition" },
    { id: 3, label: "Standard (3px)", tip: "Standard interior / concrete wall" },
    { id: 5, label: "Thick (5px)",    tip: "Exterior / structural load-bearing wall" },
    { id: 8, label: "Heavy (8px)",    tip: "Reinforced vault / blast wall" }
  ];

  const DOOR_STYLES = [
    { id: "standard",       label: "Standard",    tip: "Single-swing architectural door" },
    { id: "double",         label: "Double",      tip: "Double-leaf lobby / security doors" },
    { id: "sliding",        label: "Sliding",     tip: "Automated corp sliding door" },
    { id: "maglock",        label: "Maglock",     tip: "Armored maglock security door with LED status" },
    { id: "vault",          label: "Vault",       tip: "Heavy blast / vault bulkhead door" },
    { id: "window",         label: "Window",      tip: "Standard glazing window (auto-projects at sill height on N/E/W/S)" },
    { id: "window_armored", label: "Armored Win", tip: "Ballistic / armored security window (auto-projects on N/E/W/S)" }
  ];

  const ROUTE_STYLES = [
    { id: "route", label: "Patrol / Route", tip: "Directional dashed patrol, drone, or escape arrow" },
    { id: "duct",  label: "HVAC / Air Duct", tip: "Ventilation ductwork (double-line sheet-metal duct, projects in ceiling plenum on N/E/W/S)" }
  ];

  /** Renderar taktisk Shadowrun-vektorikon (centered vid cx, cy) inuti en kartpin. */
  function renderPinGlyphSvg(type, cx, cy, color) {
    const c = color || "#7AD4E6";
    const g = (inner) => `<g data-swn-pin-glyph="true" transform="translate(${cx}, ${cy})" stroke="${c}" fill="none" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" pointer-events="none">${inner}</g>`;
    switch (type) {
      case "camera":
        return g(`<rect x="-5.5" y="-3.2" width="7.5" height="6.4" rx="1" /><polygon points="2,-1.8 5.8,-3.5 5.8,3.5 2,1.8" /><circle cx="-1.8" cy="0" r="1.4" fill="${c}" />`);
      case "secdoor":
        return g(`<rect x="-4.5" y="-1" width="9" height="6.2" rx="1" /><path d="M -2.6,-1 V -3.5 A 2.6,2.6 0 0 1 2.6,-3.5 V -1" /><circle cx="0" cy="2" r="1" fill="${c}" />`);
      case "sensor":
        return g(`<circle cx="0" cy="0" r="1.4" fill="${c}" /><path d="M -3.5,-3.5 A 5,5 0 0 0 -3.5,3.5" /><path d="M 3.5,-3.5 A 5,5 0 0 1 3.5,3.5" /><path d="M -5.8,-5.2 A 7.5,7.5 0 0 0 -5.8,5.2" opacity="0.6" /><path d="M 5.8,-5.2 A 7.5,7.5 0 0 1 5.8,5.2" opacity="0.6" />`);
      case "stairs":
        return g(`<polyline points="-5.5,4.5 -2,4.5 -2,1.5 1.5,1.5 1.5,-1.5 5,-1.5 5,-4.5" />`);
      case "vent":
        return g(`<rect x="-5.2" y="-4.5" width="10.4" height="9" rx="1" /><line x1="-3.2" y1="-2" x2="3.2" y2="-2" /><line x1="-3.2" y1="0" x2="3.2" y2="0" /><line x1="-3.2" y1="2" x2="3.2" y2="2" />`);
      case "obj":
        return g(`<circle cx="0" cy="0" r="4.8" /><circle cx="0" cy="0" r="1.5" fill="${c}" /><line x1="0" y1="-6.5" x2="0" y2="-3.5" /><line x1="0" y1="3.5" x2="0" y2="6.5" /><line x1="-6.5" y1="0" x2="-3.5" y2="0" /><line x1="3.5" y1="0" x2="6.5" y2="0" />`);
      case "guard":
        return g(`<path d="M 0,-5.5 L 5,-3.2 V 1 C 5,3.8 2.8,5.4 0,6.2 C -2.8,5.4 -5,3.8 -5,1 V -3.2 Z" /><line x1="-2.5" y1="-0.5" x2="2.5" y2="-0.5" />`);
      case "server":
        return g(`<rect x="-5" y="-5" width="10" height="3.8" rx="0.8" /><rect x="-5" y="1.2" width="10" height="3.8" rx="0.8" /><circle cx="2.5" cy="-3.1" r="0.8" fill="${c}" /><circle cx="2.5" cy="3.1" r="0.8" fill="${c}" />`);
      case "jammer":
        return g(`<path d="M -4.2,-1.5 A 5.5,5.5 0 0 1 4.2,-1.5" /><path d="M -2.2,1 A 3,3 0 0 1 2.2,1" /><circle cx="0" cy="3.5" r="1" fill="${c}" /><line x1="-5" y1="-5" x2="5" y2="5" stroke="#FFB4AB" />`);
      case "datatap":
        return g(`<polygon points="0,-5.5 5.2,-2.5 5.2,2.5 0,5.5 -5.2,2.5 -5.2,-2.5" /><circle cx="0" cy="0" r="1.6" fill="${c}" />`);
      case "ward":
        return g(`<polygon points="0,-5.8 5,2.8 -5,2.8" /><polygon points="0,5.8 5,-2.8 -5,-2.8" opacity="0.85" />`);
      case "bgc":
        return g(`<circle cx="0" cy="0" r="5" stroke-dasharray="2.5 2" /><path d="M 0,-3.5 C 2.8,-3.5 3.5,0 0,0 C -3.5,0 -2.8,3.5 0,3.5" />`);
      case "lodge":
        return g(`<path d="M -5.8,0 Q 0,-5 5.8,0 Q 0,5 -5.8,0 Z" /><circle cx="0" cy="0" r="1.8" fill="${c}" />`);
      case "chk":
        return g(`<polygon points="0,-5.5 5.5,4.5 -5.5,4.5" /><line x1="0" y1="-2" x2="0" y2="1.3" /><circle cx="0" cy="3.1" r="0.7" fill="${c}" />`);
      case "exit":
        return g(`<path d="M -4.5,-4.5 H 1 V -2.5 M 1,2.5 V 4.5 H -4.5 V -4.5" /><line x1="-1" y1="0" x2="5.5" y2="0" /><polyline points="3,-2.5 5.5,0 3,2.5" />`);
      case "entry":
      default:
        return g(`<line x1="-5.5" y1="0" x2="4.5" y2="0" /><polyline points="1.5,-3 4.8,0 1.5,3" /><line x1="5.5" y1="-4.5" x2="5.5" y2="4.5" opacity="0.7" />`);
    }
  }

  function buildPolygonPoints(cx, cy, r, sides, rotDeg) {
    const n = Math.max(3, Math.min(12, Math.round(Number(sides || 6))));
    const rad = Math.max(10, Number(r || 42));
    const baseRad = ((Number(rotDeg || 0)) * Math.PI) / 180;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = baseRad + (i * 2 * Math.PI) / n;
      pts.push(`${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`);
    }
    return pts.join(" ");
  }

  // SR5 Core p. 197 Barrier Ratings & Architectural Presets
  const BARRIER_PRESETS = {
    glass:      { id: "glass",      label: "Glass / Fragile",             structure: 1,  armor: 1 },
    drywall:    { id: "drywall",    label: "Drywall / Wood Door",         structure: 4,  armor: 4 },
    concrete:   { id: "concrete",   label: "Standard Concrete / Brick",   structure: 8,  armor: 12 },
    reinforced: { id: "reinforced", label: "Reinforced Concrete / Steel", structure: 12, armor: 16 },
    plasteel:   { id: "plasteel",   label: "Heavy Security / Plasteel",   structure: 14, armor: 20 },
    vault:      { id: "vault",      label: "Vault / Hardened Military",   structure: 16, armor: 24 }
  };

  const COVER_PRESETS = {
    none:    { id: "none",    label: "No Cover",          mod: 0 },
    partial: { id: "partial", label: "Partial Cover (+2)",mod: 2 },
    good:    { id: "good",    label: "Good Cover (+4)",   mod: 4 }
  };

  const LOCK_TYPES = [
    "Mechanical",
    "Maglock (Keypad)",
    "Maglock (Cardreader)",
    "Biometric (Print)",
    "Biometric (Voice)",
    "Biometric (Retinal)",
    "Biometric (DNA)",
    "Blast / Vault Door"
  ];

  const SENSOR_TYPES = [
    "Optical Camera",
    "MAD Scanner",
    "Motion / Ultrasound",
    "Laser Tripwire",
    "Pressure Pad",
    "Automated Turret",
    "Bio / Olfactory Scanner"
  ];

  function computeDistanceMeters(x1, y1, x2, y2, gridScaleMeters) {
    const pxDist = Math.hypot(Number(x2 || 0) - Number(x1 || 0), Number(y2 || 0) - Number(y1 || 0));
    const scale = Math.max(0.5, Number(gridScaleMeters || 1));
    return Math.round((pxDist / 20) * scale * 10) / 10;
  }

  function formatMeasureReadout(meters, gridScaleMeters) {
    const m = Math.max(0, Number(meters || 0));
    const sqM = Math.max(0.5, Number(gridScaleMeters || 1));
    const sq = Math.round((m / sqM) * 10) / 10;
    const fragDrop = Math.floor(m) * -1;
    const heDrop = Math.floor(m) * -2;
    return `${m.toFixed(1)} m (${sq} sq) | Blast Drop: Frag ${fragDrop} / HE ${heDrop} DV`;
  }

  function formatItemSpecSummary(kind, item, floors) {
    if (!item || !item.spec || typeof item.spec !== "object") return "";
    const sp = item.spec;
    const parts = [];
    if (sp.barrier && BARRIER_PRESETS[sp.barrier]) {
      const bp = BARRIER_PRESETS[sp.barrier];
      parts.push(`${bp.label} (S${bp.structure}/A${bp.armor})`);
    }
    if (sp.cover && sp.cover !== "none" && COVER_PRESETS[sp.cover]) {
      parts.push(`Cover +${COVER_PRESETS[sp.cover].mod}`);
    }
    if (sp.wifiPaint) parts.push("Wi-Fi Paint (+4 Noise)");
    if (sp.astralBarrier) parts.push("Astral/FAB Barrier");
    if (sp.ballistic) parts.push("Ballistic Glass");
    if (sp.lockType) {
      const r = Number(sp.lockRating || 0);
      parts.push(r > 0 ? `${sp.lockType} R${r}` : sp.lockType);
    } else if (Number(sp.lockRating || 0) > 0) {
      parts.push(`Lock R${Number(sp.lockRating)}`);
    }
    if (Number(sp.antiTamper || 0) > 0) parts.push(`AT R${Number(sp.antiTamper)}`);
    if (sp.sensorType) {
      const dr = Number(sp.deviceRating || 0);
      parts.push(dr > 0 ? `${sp.sensorType} DR${dr}` : sp.sensorType);
    } else if (Number(sp.deviceRating || 0) > 0) {
      parts.push(`DR${Number(sp.deviceRating)}`);
    }
    if (sp.slaved) parts.push("Slaved");
    if (sp.targetFloorId && Array.isArray(floors)) {
      const fl = floors.find(f => f.id === sp.targetFloorId);
      if (fl) parts.push(`-> ${fl.name}`);
    }
    return parts.join(" · ");
  }

  /**
   * Extraherar alla siktblockerande vägg- och stängda dörrsegment (fönster och öppna dörrar släpper igenom LOS).
   * @param {Array<any>} shapes
   * @returns {Array<{ x1: number, y1: number, x2: number, y2: number }>}
   */
  function collectLosBlockers(shapes) {
    const segs = [];
    for (const sh of (shapes || [])) {
      if (!sh || sh.hidden) continue;
      const layer = resolveItemLayer("shape", sh);
      if (layer !== "physical") continue;
      if (sh.t === "wall") {
        segs.push({ x1: Number(sh.x1), y1: Number(sh.y1), x2: Number(sh.x2), y2: Number(sh.y2) });
      } else if (sh.t === "room") {
        const x1 = Math.min(Number(sh.x1), Number(sh.x2));
        const x2 = Math.max(Number(sh.x1), Number(sh.x2));
        const y1 = Math.min(Number(sh.y1), Number(sh.y2));
        const y2 = Math.max(Number(sh.y1), Number(sh.y2));
        segs.push({ x1, y1, x2, y2: y1 });
        segs.push({ x1: x2, y1, x2, y2 });
        segs.push({ x1: x2, y1: y2, x2: x1, y2 });
        segs.push({ x1, y1: y2, x2: x1, y2: y1 });
      } else if (sh.t === "door") {
        const isWindow = sh.doorStyle === "window" || sh.doorStyle === "window_armored";
        const isOpen = Boolean(sh.spec?.isOpen);
        if (!isWindow && !isOpen) {
          const cx = Number(sh.x || 0), cy = Number(sh.y || 0);
          if (sh.v) segs.push({ x1: cx, y1: cy - 12, x2: cx, y2: cy + 12 });
          else segs.push({ x1: cx - 12, y1: cy, x2: cx + 12, y2: cy });
        }
      }
    }
    return segs;
  }

  /**
   * Strål-segment-skärning: returnerar avståndet t >= 0.5 längs enhetsstrålen (ox, oy) + t*(dx, dy) eller null.
   */
  function raySegmentDist(ox, oy, dx, dy, seg) {
    const sx = seg.x2 - seg.x1;
    const sy = seg.y2 - seg.y1;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < 1e-9) return null;
    const qpx = seg.x1 - ox;
    const qpy = seg.y1 - oy;
    const t = (qpx * sy - qpy * sx) / denom;
    const u = (qpx * dy - qpy * dx) / denom;
    if (t >= 0.5 && u >= -1e-6 && u <= 1 + 1e-6) return t;
    return null;
  }

  /**
   * Beräknar LOS-klippt polygon för en kameras/vakts synkon mot väggar och stängda dörrar.
   * @param {any} pin
   * @param {Array<any>} shapes
   * @returns {Array<[number, number]> | null}
   */
  function computeClippedFovPolygon(pin, shapes) {
    const sp = pin?.spec;
    if (!sp || !sp.fovEnabled) return null;
    const ox = Number(pin.x || 0);
    const oy = Number(pin.y || 0);
    const range = Math.max(20, Math.min(240, Number(sp.fovRange || 70)));
    const spread = Math.max(15, Math.min(180, Number(sp.fovSpread || 60)));
    const centerDeg = Number(sp.fovAngle || 0);
    const startRad = ((centerDeg - spread / 2) * Math.PI) / 180;
    const endRad = ((centerDeg + spread / 2) * Math.PI) / 180;
    const blockers = collectLosBlockers(shapes);

    // Samla regelbundna strålar (var 3:e grad) + exakta hörnvinklar inom synkonen
    const angles = [];
    const steps = Math.max(12, Math.ceil(spread / 3));
    for (let i = 0; i <= steps; i++) {
      angles.push(startRad + ((endRad - startRad) * i) / steps);
    }
    const normDiff = (a) => {
      let d = (a - startRad) % (2 * Math.PI);
      if (d < 0) d += 2 * Math.PI;
      return d;
    };
    const spanRad = endRad - startRad;
    for (const seg of blockers) {
      for (const [px, py] of [[seg.x1, seg.y1], [seg.x2, seg.y2]]) {
        const dist = Math.hypot(px - ox, py - oy);
        if (dist < 1 || dist > range + 2) continue;
        const a = Math.atan2(py - oy, px - ox);
        const rel = normDiff(a);
        if (rel >= 0 && rel <= spanRad) {
          angles.push(startRad + Math.max(0, rel - 0.001));
          angles.push(startRad + rel);
          angles.push(startRad + Math.min(spanRad, rel + 0.001));
        }
      }
    }
    angles.sort((a, b) => a - b);

    const pts = [[ox, oy]];
    for (const rad of angles) {
      const dx = Math.cos(rad);
      const dy = Math.sin(rad);
      let bestT = range;
      for (const seg of blockers) {
        const hit = raySegmentDist(ox, oy, dx, dy, seg);
        if (hit !== null && hit < bestT) bestT = hit;
      }
      pts.push([Number((ox + dx * bestT).toFixed(1)), Number((oy + dy * bestT).toFixed(1))]);
    }
    return pts;
  }

  function renderFovWedge(pin, shapes) {
    const sp = pin?.spec;
    if (!sp || !sp.fovEnabled) return "";
    const col = pin.type === "sensor" ? "#FFB4AB" : "#F0C06E";
    const clipped = Array.isArray(shapes) && shapes.length > 0 ? computeClippedFovPolygon(pin, shapes) : null;
    if (clipped && clipped.length >= 3) {
      const ptsStr = clipped.map((p) => `${p[0]},${p[1]}`).join(" ");
      return `<polygon data-swn-fov="true" data-swn-los-clipped="true" points="${ptsStr}" fill="${col}" fill-opacity="0.15" stroke="${col}" stroke-opacity="0.55" stroke-width="1" stroke-dasharray="4 3" pointer-events="none" />`;
    }
    const range = Math.max(20, Math.min(240, Number(sp.fovRange || 70)));
    const spread = Math.max(15, Math.min(180, Number(sp.fovSpread || 60)));
    const angle = Number(sp.fovAngle || 0);
    const a1 = ((angle - spread / 2) * Math.PI) / 180;
    const a2 = ((angle + spread / 2) * Math.PI) / 180;
    const x1 = (pin.x + Math.cos(a1) * range).toFixed(1);
    const y1 = (pin.y + Math.sin(a1) * range).toFixed(1);
    const x2 = (pin.x + Math.cos(a2) * range).toFixed(1);
    const y2 = (pin.y + Math.sin(a2) * range).toFixed(1);
    const largeArc = spread > 180 ? 1 : 0;
    return `<path data-swn-fov="true" d="M ${pin.x} ${pin.y} L ${x1} ${y1} A ${range} ${range} 0 ${largeArc} 1 ${x2} ${y2} Z" fill="${col}" fill-opacity="0.14" stroke="${col}" stroke-opacity="0.52" stroke-width="1" stroke-dasharray="4 3" pointer-events="none" />`;
  }

  /**
   * Kontrollera om punkt (x, y) ligger inuti ett dimhöljt (fogged) rum/zon.
   */
  function isPointInFog(x, y, shapes) {
    for (const sh of (shapes || [])) {
      if (!sh || !sh.fogged || sh.hidden) continue;
      if (sh.t === "room" || sh.t === "zone") {
        const x1 = Math.min(Number(sh.x1), Number(sh.x2));
        const x2 = Math.max(Number(sh.x1), Number(sh.x2));
        const y1 = Math.min(Number(sh.y1), Number(sh.y2));
        const y2 = Math.max(Number(sh.y1), Number(sh.y2));
        if (x >= x1 && x <= x2 && y >= y1 && y <= y2) return true;
      } else if (sh.t === "poly" || sh.t === "circle") {
        const r = Math.max(10, Number(sh.r || 42));
        if (Math.hypot(x - Number(sh.x || 0), y - Number(sh.y || 0)) <= r) return true;
      }
    }
    return false;
  }

  /**
   * Renderar Live Tokens (med cirkulär porträttbild PNG/JPG/WebP/SVG eller initialer,
   * HP/Stun-bågar samt Initiativ-badge).
   */
  function renderTokensLayer(tokens, opts) {
    const o = opts || {};
    const interactive = o.interactive !== false;
    const hideGmOnly = Boolean(o.hideGmOnly);
    const drawTool = o.drawTool || "pan";
    const selectedObj = o.selectedObj || null;
    const shapes = o.shapes || [];
    const clipPrefix = o.standalone ? "swn-tok-clip-exp" : "swn-tok-clip";

    return (tokens || []).map((tk, idx) => {
      if (!tk || tk.hidden) return "";
      if (hideGmOnly && tk.gmOnly) return "";
      if (hideGmOnly && tk.role !== "PC" && isPointInFog(Number(tk.x || 0), Number(tk.y || 0), shapes)) return "";
      const x = Number(tk.x || 80);
      const y = Number(tk.y || 80);
      const r = 14;
      const isPC = tk.role === "PC";
      const baseColor = tk.color || (isPC ? "#7AD4E6" : (tk.role === "Ally" ? "#A6D8A8" : "#FFB4AB"));
      const maxPhys = Math.max(1, Number(tk.maxPhys || 10));
      const physDmg = Math.max(0, Math.min(maxPhys, Number(tk.physDmg || 0)));
      const maxStun = Math.max(1, Number(tk.maxStun || 10));
      const stunDmg = Math.max(0, Math.min(maxStun, Number(tk.stunDmg || 0)));
      const physRatio = physDmg / maxPhys;
      const stunRatio = stunDmg / maxStun;
      const circ = 2 * Math.PI * (r + 2.5);
      const physArc = (physRatio * (circ / 2)).toFixed(1);
      const stunArc = (stunRatio * (circ / 2)).toFixed(1);
      const isMove = interactive && (drawTool === "pan" || drawTool === "move");
      const isErase = interactive && drawTool === "erase";
      const isSel = isMove && selectedObj?.kind === "token" && selectedObj.idx === idx;
      const tokAttrs = isMove
        ? `data-swn-kind="token" data-swn-idx="${idx}" data-swn-token="true" class="swn-mb-movable"`
        : (isErase
          ? `data-swn-kind="token" data-swn-idx="${idx}" data-swn-token="true" class="cursor-pointer" onclick="event.stopPropagation(); SR5GMMissionBriefing.removeToken(${idx})"`
          : `data-swn-token="true"`);
      const initials = String(tk.name || "TK").trim().split(/\s+/).map((w) => w[0] || "").join("").slice(0, 2).toUpperCase() || "TK";
      const clipId = `${clipPrefix}-${idx}`;
      const hasAvatar = typeof tk.avatarDataUrl === "string" && tk.avatarDataUrl.startsWith("data:image/");
      const avatarSvg = hasAvatar
        ? `<defs><clipPath id="${clipId}"><circle cx="${x}" cy="${y}" r="${r - 1.5}" /></clipPath></defs><image href="${esc(tk.avatarDataUrl)}" x="${x - r + 1.5}" y="${y - r + 1.5}" width="${(r - 1.5) * 2}" height="${(r - 1.5) * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})" pointer-events="none" />`
        : `<text x="${x}" y="${y + 4}" text-anchor="middle" fill="${baseColor}" font-size="10" font-family="monospace" font-weight="bold" pointer-events="none">${esc(initials)}</text>`;
      const initVal = tk.initScore !== undefined && tk.initScore !== null ? String(tk.initScore) : "";
      const activeGlow = tk.activeTurn ? `<circle cx="${x}" cy="${y}" r="${r + 6}" fill="none" stroke="#F0C06E" stroke-width="2" stroke-dasharray="4 2" opacity="0.95" />` : "";
      const tip = `${tk.name || "Token"} (${tk.role || "NPC"}) | Init ${initVal || "?"} | Phys ${physDmg}/${maxPhys} | Stun ${stunDmg}/${maxStun}${tk.gmOnly ? " (GM ONLY)" : ""}`;
      return `
        <g ${tokAttrs}>
          <title>${esc(tip)}</title>
          ${activeGlow}
          <circle cx="${x}" cy="${y}" r="${r}" fill="#111318" stroke="${isSel ? "#FFFFFF" : baseColor}" stroke-width="${isSel ? "2.6" : "2"}" />
          ${avatarSvg}
          ${physDmg > 0 ? `<circle cx="${x}" cy="${y}" r="${r + 2.5}" fill="none" stroke="#FFB4AB" stroke-width="2.4" stroke-dasharray="${physArc} ${circ.toFixed(1)}" transform="rotate(-90 ${x} ${y})" pointer-events="none" />` : ""}
          ${stunDmg > 0 ? `<circle cx="${x}" cy="${y}" r="${r + 2.5}" fill="none" stroke="#7AD4E6" stroke-width="2.4" stroke-dasharray="${stunArc} ${circ.toFixed(1)}" transform="rotate(90 ${x} ${y})" pointer-events="none" />` : ""}
          ${initVal ? `<rect x="${x + 7}" y="${y - 18}" width="20" height="12" rx="4" fill="#0C0E13" stroke="${tk.activeTurn ? "#F0C06E" : baseColor}" stroke-width="1" /><text x="${x + 17}" y="${y - 9}" text-anchor="middle" fill="${tk.activeTurn ? "#F0C06E" : "#E2E2E9"}" font-size="8.5" font-family="monospace" font-weight="bold">${esc(initVal)}</text>` : ""}
          <rect x="${x - 36}" y="${y + 16}" width="72" height="13" rx="4" fill="#111318" fill-opacity="0.9" />
          <text x="${x}" y="${y + 25}" text-anchor="middle" fill="${tk.gmOnly ? "#FFB4AB" : "#E2E2E9"}" font-size="8.5" font-family="monospace" font-weight="bold">${esc(String(tk.name || "").slice(0, 11))}</text>
        </g>
      `;
    }).join("");
  }

  /**
   * Renderar GM-exklusiva logiska larm- och säkerhetskopplingar (ortogonala kablar med kopplingspunkter).
   */
  function renderWiringLayer(wiringLinks, m, opts) {
    const o = opts || {};
    if (o.hideGmOnly || !o.showWiringLayer) return "";
    const links = Array.isArray(wiringLinks) ? wiringLinks : [];
    if (links.length === 0) return "";

    const resolveEndpoint = (ref) => {
      if (!ref) return null;
      if (ref.kind === "pin") {
        const p = (m?.mapPins || [])[Number(ref.idx)];
        return p ? { x: Number(p.x), y: Number(p.y) } : null;
      }
      if (ref.kind === "shape") {
        const sh = (m?.drawShapes || [])[Number(ref.idx)];
        if (!sh) return null;
        if (sh.x !== undefined && sh.y !== undefined) return { x: Number(sh.x), y: Number(sh.y) };
        if (sh.x1 !== undefined && sh.x2 !== undefined) {
          return { x: (Number(sh.x1) + Number(sh.x2)) / 2, y: (Number(sh.y1) + Number(sh.y2)) / 2 };
        }
      }
      return null;
    };

    const WIRE_COLORS = {
      alarm: "#FFB4AB",
      slave: "#7AD4E6",
      power: "#F0C06E"
    };

    const lines = links.map((lnk) => {
      const a = resolveEndpoint(lnk.from);
      const b = resolveEndpoint(lnk.to);
      if (!a || !b) return "";
      const col = WIRE_COLORS[lnk.type] || "#FFB4AB";
      const midX = ((a.x + b.x) / 2).toFixed(1);
      const d = `M ${a.x} ${a.y} H ${midX} V ${b.y} H ${b.x}`;
      const lbl = lnk.label ? `<rect x="${Number(midX) - 28}" y="${((a.y + b.y) / 2 - 7).toFixed(1)}" width="56" height="13" rx="3" fill="#0C0E13" fill-opacity="0.92" stroke="${col}" stroke-width="0.9" /><text x="${midX}" y="${((a.y + b.y) / 2 + 2.5).toFixed(1)}" text-anchor="middle" fill="${col}" font-size="7.5" font-family="monospace" font-weight="bold">${esc(String(lnk.label).slice(0, 10))}</text>` : "";
      return `
        <g data-swn-wiring-link="true" data-swn-wire-id="${esc(lnk.id || "")}">
          <path d="${d}" fill="none" stroke="${col}" stroke-width="1.6" stroke-dasharray="${lnk.type === "slave" ? "4 2" : "6 3"}" opacity="0.88" />
          <circle cx="${a.x}" cy="${a.y}" r="3.2" fill="${col}" />
          <circle cx="${midX}" cy="${a.y}" r="2.2" fill="${col}" />
          <circle cx="${midX}" cy="${b.y}" r="2.2" fill="${col}" />
          <circle cx="${b.x}" cy="${b.y}" r="3.6" fill="#0C0E13" stroke="${col}" stroke-width="1.6" />
          ${lbl}
        </g>
      `;
    }).join("");

    return `<g id="swn-mb-wiring" data-swn-gm-wiring="true" pointer-events="none">${lines}</g>`;
  }

  const MAP_LAYERS = {
    physical: { id: "physical", label: "Physical", short: "PHY", color: "#C4C7D0" },
    matrix:   { id: "matrix",   label: "Matrix",   short: "MTX", color: "#7AD4E6" },
    astral:   { id: "astral",   label: "Astral",   short: "AST", color: "#C5B3FF" }
  };

  const OVERLAY_MODES = {
    all:      { id: "all",      label: "All Planes",     short: "ALL", tip: "Show Physical, Matrix and Astral overlays together" },
    physical: { id: "physical", label: "Physical Only",  short: "PHY", tip: "Show Physical architecture and meatspace security only" },
    matrix:   { id: "matrix",   label: "Matrix Focus",   short: "MTX", tip: "Ghost Physical blueprint and highlight Matrix hosts, PANs & noise zones" },
    astral:   { id: "astral",   label: "Astral Focus",   short: "AST", tip: "Ghost Physical blueprint and highlight Astral wards, lodges & background count" }
  };

  const OVERLAY_PRESETS = {
    wifi_jammer: {
      id: "wifi_jammer",
      label: "+ Wi-Fi Jammer",
      layer: "matrix",
      shape: { t: "circle", x: 340, y: 140, r: 54, txt: "JAM +4", c: "#7AD4E6", layer: "matrix", name: "Area Jammer (+4 Noise)", details: "Rating 4 Area Jammer — adds +4 Noise inside radius (SR5 p. 441)" }
    },
    host_subnet: {
      id: "host_subnet",
      label: "+ Host Subnet",
      layer: "matrix",
      shape: { t: "zone", x1: 230, y1: 60, x2: 430, y2: 190, c: "#7AD4E6", layer: "matrix", name: "Host Subnet / PAN", details: "Slaved devices inside subnet share Host Firewall & rating" }
    },
    astral_ward: {
      id: "astral_ward",
      label: "+ Astral Ward",
      layer: "astral",
      shape: { t: "circle", x: 340, y: 140, r: 52, txt: "WRD F5", c: "#C5B3FF", layer: "astral", name: "Astral Ward (Force 5)", details: "Force 5 Mana Barrier — blocks astral perception & projection (SR5 p. 315)" }
    },
    bgc_zone: {
      id: "bgc_zone",
      label: "+ BGC Zone",
      layer: "astral",
      shape: { t: "zone", x1: 230, y1: 70, x2: 430, y2: 200, c: "#C5B3FF", layer: "astral", name: "Background Count (-2)", details: "BGC -2 penalty to Magic & Resonance tests inside zone" }
    }
  };

  function inferDefaultLayer(kind, subType) {
    if (kind === "pin") {
      if (subType === "server" || subType === "jammer" || subType === "datatap") return "matrix";
      if (subType === "ward" || subType === "bgc" || subType === "lodge") return "astral";
    }
    return "physical";
  }

  function resolveItemLayer(kind, item) {
    if (item && MAP_LAYERS[item.layer]) return item.layer;
    return inferDefaultLayer(kind, kind === "pin" ? item?.type : item?.t);
  }

  const DRAW_COLORS = [
    { id: "#7AD4E6", label: "Cyan (Matrix / Access)" },
    { id: "#C5B3FF", label: "Violet (Astral / Magic)" },
    { id: "#F0C06E", label: "Amber (Objective / Alert)" },
    { id: "#FFB4AB", label: "Red (Threat / Security)" },
    { id: "#A6D8A8", label: "Green (Safe / Exfil)" },
    { id: "#C4C7D0", label: "Slate (Structure / Wall)" }
  ];

  const PIN_TYPES = {
    entry:   { label: "Entry Point",           short: "IN",   color: "#7AD4E6" },
    secdoor: { label: "Maglock / Sec Door",    short: "DOOR", color: "#F0C06E" },
    sensor:  { label: "Sensor / Trap / Turret",short: "SENS", color: "#FFB4AB" },
    stairs:  { label: "Stairs / Elevator",     short: "LIFT", color: "#9EC2FF" },
    vent:    { label: "Vent / Duct / Hatch",   short: "VENT", color: "#80DEEA" },
    obj:     { label: "Objective",             short: "OBJ",  color: "#F0C06E" },
    guard:   { label: "Guard / Patrol",        short: "GRD",  color: "#FFB4AB" },
    camera:  { label: "Camera / Mag",          short: "CAM",  color: "#B4CBD6" },
    server:  { label: "Server / Host",         short: "SRV",  color: "#7AD4E6" },
    jammer:  { label: "Wi-Fi Jammer / Noise",  short: "JAM",  color: "#7AD4E6" },
    datatap: { label: "Data Tap / Node",       short: "TAP",  color: "#5EEAD4" },
    ward:    { label: "Astral Ward",           short: "WRD",  color: "#C5B3FF" },
    bgc:     { label: "Background Count",      short: "BGC",  color: "#C5B3FF" },
    lodge:   { label: "Magical Lodge / Spirit",short: "MAG",  color: "#C5B3FF" },
    chk:     { label: "Checkpoint (CHK)",      short: "CHK",  color: "#FFB4AB" },
    exit:    { label: "Exfil / Exit",          short: "OUT",  color: "#A6D8A8" }
  };

  const BLUEPRINTS = {
    lab: {
      label: "Corporate R&D Lab Floor",
      shapes: [
        { t: "wall", x1: 40,  y1: 30,  x2: 640, y2: 30,  c: "#646B78" },
        { t: "wall", x1: 640, y1: 30,  x2: 640, y2: 250, c: "#646B78" },
        { t: "wall", x1: 640, y1: 250, x2: 40,  y2: 250, c: "#646B78" },
        { t: "wall", x1: 40,  y1: 250, x2: 40,  y2: 30,  c: "#646B78" },
        { t: "wall", x1: 210, y1: 30,  x2: 210, y2: 170, c: "#646B78" },
        { t: "wall", x1: 210, y1: 195, x2: 210, y2: 250, c: "#646B78" },
        { t: "wall", x1: 450, y1: 30,  x2: 450, y2: 120, c: "#646B78" },
        { t: "wall", x1: 450, y1: 150, x2: 450, y2: 250, c: "#646B78" },
        { t: "wall", x1: 210, y1: 135, x2: 450, y2: 135, c: "#646B78" },
        { t: "room", x1: 480, y1: 55,  x2: 615, y2: 145, c: "#7AD4E6" },
        { t: "zone", x1: 472, y1: 48,  x2: 624, y2: 154, c: "#7AD4E6", layer: "matrix", name: "Host R6 Vault Subnet", details: "Slaved vault devices + Rating 2 Noise buffer" },
        { t: "circle", x: 547, y: 102, r: 58, txt: "", c: "#C5B3FF", layer: "astral", name: "Force 5 Astral Ward", details: "Mana Barrier enclosing Server Vault" },
        { t: "text", x: 125,  y: 52,   txt: "LOBBY / RECEPTION",    c: "#B4CBD6" },
        { t: "text", x: 330,  y: 52,   txt: "CLEANROOM CORRIDOR",   c: "#B4CBD6" },
        { t: "text", x: 547,  y: 105,  txt: "SERVER VAULT",         c: "#7AD4E6" },
        { t: "text", x: 330,  y: 235,  txt: "LOADING BAY / GARAGE", c: "#B4CBD6" }
      ]
    },
    warehouse: {
      label: "Warehouse & Smuggling Dock",
      shapes: [
        { t: "wall", x1: 40,  y1: 30,  x2: 480, y2: 30,  c: "#646B78" },
        { t: "wall", x1: 480, y1: 30,  x2: 480, y2: 250, c: "#646B78" },
        { t: "wall", x1: 480, y1: 250, x2: 40,  y2: 250, c: "#646B78" },
        { t: "wall", x1: 40,  y1: 250, x2: 40,  y2: 30,  c: "#646B78" },
        { t: "zone", x1: 480, y1: 30,  x2: 640, y2: 250, c: "#7AD4E6" },
        { t: "room", x1: 90,  y1: 75,  x2: 180, y2: 120, c: "#646B78" },
        { t: "room", x1: 210, y1: 75,  x2: 300, y2: 120, c: "#646B78" },
        { t: "room", x1: 90,  y1: 155, x2: 220, y2: 205, c: "#646B78" },
        { t: "room", x1: 350, y1: 45,  x2: 460, y2: 120, c: "#8E9099" },
        { t: "zone", x1: 52,  y1: 42,  x2: 468, y2: 238, c: "#7AD4E6", layer: "matrix", name: "Static Noise Zone (+2)", details: "Corrugated metal & Barrens interference (+2 Noise)" },
        { t: "text", x: 405,  y: 86,   txt: "OFFICE",       c: "#B4CBD6" },
        { t: "text", x: 560,  y: 145,  txt: "PUGET SOUND",  c: "#7AD4E6" },
        { t: "text", x: 155,  y: 185,  txt: "CRATE STACKS", c: "#B4CBD6" }
      ]
    },
    penthouse: {
      label: "Executive Penthouse & Helipad",
      shapes: [
        { t: "wall",   x1: 60,  y1: 35,  x2: 440, y2: 35,  c: "#646B78" },
        { t: "wall",   x1: 440, y1: 35,  x2: 440, y2: 245, c: "#646B78" },
        { t: "wall",   x1: 440, y1: 245, x2: 60,  y2: 245, c: "#646B78" },
        { t: "wall",   x1: 60,  y1: 245, x2: 60,  y2: 35,  c: "#646B78" },
        { t: "wall",   x1: 220, y1: 35,  x2: 220, y2: 245, c: "#646B78" },
        { t: "wall",   x1: 440, y1: 120, x2: 487, y2: 120, c: "#646B78" },
        { t: "wall",   x1: 440, y1: 160, x2: 487, y2: 160, c: "#646B78" },
        { t: "circle", x: 555,  y: 140,  r: 68,   txt: "H", c: "#7AD4E6" },
        { t: "zone",   x1: 230, y1: 44,  x2: 432, y2: 236, c: "#C5B3FF", layer: "astral", name: "Executive Astral Ward (F6)", details: "Force 6 Mana Barrier protecting Executive Suite" },
        { t: "zone",   x1: 70,  y1: 44,  x2: 432, y2: 236, c: "#7AD4E6", layer: "matrix", name: "Zero-Zone Host Mesh (R8)", details: "Downtown Spam Zone (+3 Noise) + Host R8 PAN" },
        { t: "text",   x: 140,  y: 60,   txt: "ELEVATOR FOYER",  c: "#B4CBD6" },
        { t: "text",   x: 330,  y: 60,   txt: "EXECUTIVE SUITE", c: "#B4CBD6" }
      ]
    },
    blank: {
      label: "Blank Tactical Grid (Custom Map)",
      shapes: []
    }
  };

  const MULTI_FLOOR_PRESETS = {
    stuffer_shack: {
      id: "stuffer_shack",
      label: "Stuffer Shack (2 Floors)",
      gridScaleMeters: 1,
      floors: [
        {
          id: "fl_ss_1",
          name: "1F Retail & Counter",
          viewType: "plan",
          drawShapes: [
            { t: "wall", x1: 60, y1: 30, x2: 620, y2: 30, w: 5, c: "#646B78" },
            { t: "wall", x1: 620, y1: 30, x2: 620, y2: 245, w: 5, c: "#646B78" },
            { t: "wall", x1: 620, y1: 245, x2: 60, y2: 245, w: 5, c: "#646B78" },
            { t: "wall", x1: 60, y1: 245, x2: 60, y2: 30, w: 5, c: "#646B78" },
            { t: "room", x1: 75, y1: 45, x2: 430, y2: 230, c: "#646B78", name: "Retail Aisles" },
            { t: "room", x1: 445, y1: 45, x2: 605, y2: 145, c: "#F0C06E", name: "Bulletproof Counter", fogged: false },
            { t: "room", x1: 445, y1: 155, x2: 605, y2: 230, c: "#7AD4E6", name: "Cold Storage & Backroom", fogged: true },
            { t: "door", x: 180, y: 245, doorStyle: "sliding", c: "#7AD4E6", name: "Front Auto-Door" },
            { t: "door", x: 445, y: 192, v: true, doorStyle: "maglock", c: "#F0C06E", name: "Stockroom Maglock", spec: { lockType: "Maglock (Keypad)", lockRating: 3 } },
            { t: "door", x: 620, y: 192, v: true, doorStyle: "maglock", c: "#FFB4AB", name: "Alley Delivery Door", spec: { lockType: "Maglock (Cardreader)", lockRating: 3 } },
            { t: "text", x: 250, y: 138, txt: "SOYKAF & AISLES", c: "#B4CBD6" },
            { t: "text", x: 525, y: 95, txt: "CLERK COUNTER", c: "#F0C06E" },
            { t: "text", x: 525, y: 196, txt: "BACKROOM", c: "#7AD4E6" }
          ],
          mapPins: [
            { x: 180, y: 225, type: "entry", label: "Front Entry" },
            { x: 465, y: 65, type: "camera", label: "Counter Cam", spec: { fovEnabled: true, fovAngle: 165, fovRange: 110, fovSpread: 65, deviceRating: 2 } },
            { x: 565, y: 115, type: "server", label: "POS Host R2", layer: "matrix" },
            { x: 585, y: 170, type: "stairs", label: "Roof Hatch" }
          ],
          wiringLinks: [
            { id: "w_ss_1", from: { kind: "pin", idx: 1 }, to: { kind: "pin", idx: 2 }, type: "slave", label: "POS Feed" }
          ]
        },
        {
          id: "fl_ss_2",
          name: "2F Office & Roof",
          viewType: "plan",
          drawShapes: [
            { t: "room", x1: 60, y1: 30, x2: 440, y2: 245, c: "#646B78", name: "Flat Tar Roof & HVAC" },
            { t: "room", x1: 445, y1: 45, x2: 605, y2: 230, c: "#7AD4E6", name: "Manager Office", fogged: true },
            { t: "duct", x1: 180, y1: 95, x2: 445, y2: 95, c: "#80DEEA", name: "Roof HVAC Duct" },
            { t: "door", x: 445, y: 170, v: true, doorStyle: "standard", c: "#F0C06E", name: "Roof Access Door" },
            { t: "text", x: 250, y: 145, txt: "ROOFTOP / HVAC", c: "#B4CBD6" },
            { t: "text", x: 525, y: 138, txt: "MANAGER OFFICE", c: "#7AD4E6" }
          ],
          mapPins: [
            { x: 585, y: 170, type: "stairs", label: "Hatch Down" },
            { x: 530, y: 95, type: "obj", label: "Safe / Ledger" }
          ],
          wiringLinks: []
        }
      ]
    },
    corp_lobby_vault: {
      id: "corp_lobby_vault",
      label: "Corp Lobby + Vault (2 Floors)",
      gridScaleMeters: 1,
      floors: [
        {
          id: "fl_clv_1",
          name: "1F Corporate Lobby",
          viewType: "plan",
          drawShapes: [
            { t: "wall", x1: 40, y1: 30, x2: 640, y2: 30, w: 5, c: "#646B78" },
            { t: "wall", x1: 640, y1: 30, x2: 640, y2: 250, w: 5, c: "#646B78" },
            { t: "wall", x1: 640, y1: 250, x2: 40, y2: 250, w: 5, c: "#646B78" },
            { t: "wall", x1: 40, y1: 250, x2: 40, y2: 30, w: 5, c: "#646B78" },
            { t: "room", x1: 55, y1: 45, x2: 320, y2: 235, c: "#646B78", name: "Public Atrium & Reception" },
            { t: "room", x1: 335, y1: 45, x2: 485, y2: 140, c: "#FFB4AB", name: "Security Guardroom", fogged: true },
            { t: "room", x1: 335, y1: 150, x2: 625, y2: 235, c: "#7AD4E6", name: "Restricted Elevator Bank", fogged: true },
            { t: "door", x: 185, y: 250, doorStyle: "double", c: "#7AD4E6", name: "Main Plaza Doors" },
            { t: "door", x: 335, y: 192, v: true, doorStyle: "maglock", c: "#F0C06E", name: "Badge Turnstile R5", spec: { lockType: "Maglock (Cardreader)", lockRating: 5, antiTamper: 3 } },
            { t: "zone", x1: 330, y1: 40, x2: 630, y2: 240, c: "#7AD4E6", layer: "matrix", name: "Corp Host R6 Subnet" },
            { t: "text", x: 185, y: 140, txt: "MAIN ATRIUM", c: "#B4CBD6" },
            { t: "text", x: 410, y: 95, txt: "SEC DESK", c: "#FFB4AB" },
            { t: "text", x: 480, y: 196, txt: "BIOMETRIC LIFTS", c: "#7AD4E6" }
          ],
          mapPins: [
            { x: 185, y: 225, type: "chk", label: "SIN + MAD Gate" },
            { x: 300, y: 65, type: "camera", label: "Lobby Cam", spec: { fovEnabled: true, fovAngle: 140, fovRange: 130, fovSpread: 70, deviceRating: 4 } },
            { x: 410, y: 115, type: "guard", label: "Corp Guard", spec: { fovEnabled: true, fovAngle: 180, fovRange: 95, fovSpread: 60 } },
            { x: 575, y: 192, type: "stairs", label: "Vault Lift B1" },
            { x: 455, y: 70, type: "server", label: "Host R6 Panel", layer: "matrix" }
          ],
          wiringLinks: [
            { id: "w_clv_1", from: { kind: "pin", idx: 0 }, to: { kind: "pin", idx: 4 }, type: "alarm", label: "MAD Alert" },
            { id: "w_clv_2", from: { kind: "pin", idx: 1 }, to: { kind: "pin", idx: 4 }, type: "slave", label: "Cam Slave" }
          ]
        },
        {
          id: "fl_clv_2",
          name: "B1 Server Vault",
          viewType: "plan",
          drawShapes: [
            { t: "wall", x1: 80, y1: 35, x2: 600, y2: 35, w: 8, c: "#646B78" },
            { t: "wall", x1: 600, y1: 35, x2: 600, y2: 245, w: 8, c: "#646B78" },
            { t: "wall", x1: 600, y1: 245, x2: 80, y2: 245, w: 8, c: "#646B78" },
            { t: "wall", x1: 80, y1: 245, x2: 80, y2: 35, w: 8, c: "#646B78" },
            { t: "room", x1: 95, y1: 50, x2: 270, y2: 230, c: "#646B78", name: "Mantrap Airlock", fogged: true },
            { t: "room", x1: 285, y1: 50, x2: 585, y2: 230, c: "#7AD4E6", name: "Air-Gapped Server Vault", fogged: true },
            { t: "door", x: 285, y: 140, v: true, doorStyle: "vault", c: "#FFB4AB", name: "Vault Bulkhead R6", spec: { lockType: "Blast / Vault Door", lockRating: 6, antiTamper: 4 } },
            { t: "circle", x: 435, y: 140, r: 78, txt: "WRD F6", c: "#C5B3FF", layer: "astral", name: "Force 6 Astral Ward" },
            { t: "text", x: 182, y: 142, txt: "MANTRAP", c: "#B4CBD6" },
            { t: "text", x: 435, y: 80, txt: "AIR-GAPPED VAULT", c: "#7AD4E6" }
          ],
          mapPins: [
            { x: 145, y: 140, type: "stairs", label: "Lift to 1F" },
            { x: 435, y: 140, type: "obj", label: "Paydata Core" },
            { x: 330, y: 75, type: "sensor", label: "Motion/Laser", spec: { fovEnabled: true, fovAngle: 45, fovRange: 120, fovSpread: 80, sensorType: "Laser Tripwire", deviceRating: 5 } },
            { x: 530, y: 140, type: "server", label: "Vault Host R6", layer: "matrix" }
          ],
          wiringLinks: [
            { id: "w_clv_3", from: { kind: "pin", idx: 2 }, to: { kind: "pin", idx: 3 }, type: "alarm", label: "Vault Trip" }
          ]
        }
      ]
    },
    dock_warehouse: {
      id: "dock_warehouse",
      label: "Dock Warehouse (2 Floors)",
      gridScaleMeters: 1,
      floors: [
        {
          id: "fl_dw_1",
          name: "1F Warehouse & Pier",
          viewType: "plan",
          drawShapes: [
            { t: "wall", x1: 40, y1: 30, x2: 490, y2: 30, w: 5, c: "#646B78" },
            { t: "wall", x1: 490, y1: 30, x2: 490, y2: 250, w: 5, c: "#646B78" },
            { t: "wall", x1: 490, y1: 250, x2: 40, y2: 250, w: 5, c: "#646B78" },
            { t: "wall", x1: 40, y1: 250, x2: 40, y2: 30, w: 5, c: "#646B78" },
            { t: "zone", x1: 495, y1: 30, x2: 645, y2: 250, c: "#7AD4E6", name: "Puget Sound Pier" },
            { t: "room", x1: 70, y1: 55, x2: 190, y2: 120, c: "#646B78", name: "Container Row A", fogged: false },
            { t: "room", x1: 70, y1: 155, x2: 210, y2: 220, c: "#646B78", name: "Container Row B", fogged: true },
            { t: "room", x1: 320, y1: 50, x2: 475, y2: 145, c: "#F0C06E", name: "Smuggling Cage", fogged: true },
            { t: "door", x: 265, y: 250, doorStyle: "double", c: "#F0C06E", name: "Truck Bay Gate" },
            { t: "door", x: 490, y: 195, v: true, doorStyle: "sliding", c: "#7AD4E6", name: "Pier Dock Door" },
            { t: "text", x: 398, y: 100, txt: "CARGO CAGE", c: "#F0C06E" },
            { t: "text", x: 570, y: 142, txt: "BOAT PIER", c: "#7AD4E6" }
          ],
          mapPins: [
            { x: 265, y: 230, type: "entry", label: "Bay Entry" },
            { x: 470, y: 60, type: "camera", label: "Pier Cam", spec: { fovEnabled: true, fovAngle: 150, fovRange: 130, fovSpread: 70, deviceRating: 3 } },
            { x: 580, y: 195, type: "exit", label: "Exfil Boat" },
            { x: 290, y: 70, type: "stairs", label: "Catwalk Stairs" }
          ],
          wiringLinks: []
        },
        {
          id: "fl_dw_2",
          name: "2F Catwalk Mezzanine",
          viewType: "plan",
          drawShapes: [
            { t: "room", x1: 45, y1: 35, x2: 485, y2: 95, c: "#8E9099", name: "North Steel Catwalk", fogged: true },
            { t: "room", x1: 340, y1: 100, x2: 485, y2: 235, c: "#7AD4E6", name: "Foreman Overwatch Office", fogged: true },
            { t: "door", x: 412, y: 100, doorStyle: "maglock", c: "#F0C06E", name: "Office Maglock", spec: { lockType: "Maglock (Keypad)", lockRating: 4 } },
            { t: "text", x: 200, y: 68, txt: "STEEL CATWALK", c: "#B4CBD6" },
            { t: "text", x: 412, y: 170, txt: "OVERWATCH OFFICE", c: "#7AD4E6" }
          ],
          mapPins: [
            { x: 290, y: 70, type: "stairs", label: "Stairs Down" },
            { x: 375, y: 155, type: "guard", label: "Sniper / Lookout", spec: { fovEnabled: true, fovAngle: 180, fovRange: 150, fovSpread: 55 } },
            { x: 450, y: 205, type: "server", label: "Dock Host R3", layer: "matrix" }
          ],
          wiringLinks: []
        }
      ]
    },
    nightclub: {
      id: "nightclub",
      label: "Nightclub (2 Floors)",
      gridScaleMeters: 1,
      floors: [
        {
          id: "fl_nc_1",
          name: "1F Dancefloor & Bar",
          viewType: "plan",
          drawShapes: [
            { t: "wall", x1: 45, y1: 30, x2: 635, y2: 30, w: 5, c: "#646B78" },
            { t: "wall", x1: 635, y1: 30, x2: 635, y2: 250, w: 5, c: "#646B78" },
            { t: "wall", x1: 635, y1: 250, x2: 45, y2: 250, w: 5, c: "#646B78" },
            { t: "wall", x1: 45, y1: 250, x2: 45, y2: 30, w: 5, c: "#646B78" },
            { t: "room", x1: 60, y1: 45, x2: 380, y2: 235, c: "#C5B3FF", name: "Main Dancefloor & Stage" },
            { t: "room", x1: 395, y1: 45, x2: 620, y2: 135, c: "#7AD4E6", name: "Neon Bar & Booths" },
            { t: "room", x1: 395, y1: 145, x2: 620, y2: 235, c: "#FFB4AB", name: "Staff Corridor & Alley Exit", fogged: true },
            { t: "door", x: 185, y: 250, doorStyle: "double", c: "#C5B3FF", name: "Velvet Rope Entrance" },
            { t: "door", x: 635, y: 190, v: true, doorStyle: "maglock", c: "#FFB4AB", name: "Bouncer Alley Door", spec: { lockType: "Maglock (Keypad)", lockRating: 3 } },
            { t: "text", x: 220, y: 140, txt: "DANCEFLOOR / DJ", c: "#C5B3FF" },
            { t: "text", x: 508, y: 92, txt: "MAIN BAR", c: "#7AD4E6" },
            { t: "text", x: 508, y: 192, txt: "STAFF ONLY", c: "#FFB4AB" }
          ],
          mapPins: [
            { x: 185, y: 230, type: "chk", label: "Bouncer Pat-Down" },
            { x: 350, y: 65, type: "stairs", label: "VIP Stairs" },
            { x: 595, y: 190, type: "exit", label: "Alley Exit" }
          ],
          wiringLinks: []
        },
        {
          id: "fl_nc_2",
          name: "2F VIP Balcony & Backroom",
          viewType: "plan",
          drawShapes: [
            { t: "room", x1: 60, y1: 45, x2: 360, y2: 235, c: "#C5B3FF", name: "VIP Mezzanine & Booths", fogged: true },
            { t: "room", x1: 380, y1: 45, x2: 620, y2: 235, c: "#F0C06E", name: "Mr. Johnson Private Suite", fogged: true },
            { t: "door", x: 380, y: 140, v: true, doorStyle: "maglock", c: "#F0C06E", name: "VIP Suite Maglock", spec: { lockType: "Biometric (Print)", lockRating: 4 } },
            { t: "circle", x: 500, y: 140, r: 62, txt: "JAM +3", c: "#7AD4E6", layer: "matrix", name: "White Noise & Jammer" },
            { t: "text", x: 210, y: 140, txt: "VIP BALCONY", c: "#C5B3FF" },
            { t: "text", x: 500, y: 80, txt: "JOHNSON SUITE", c: "#F0C06E" }
          ],
          mapPins: [
            { x: 350, y: 65, type: "stairs", label: "VIP Stairs" },
            { x: 500, y: 140, type: "obj", label: "Meet / Paydata" },
            { x: 420, y: 75, type: "camera", label: "VIP Cam", spec: { fovEnabled: true, fovAngle: 45, fovRange: 110, fovSpread: 65, deviceRating: 4 } }
          ],
          wiringLinks: []
        }
      ]
    }
  };

  function cloneBlueprintShapes(key) {
    const bp = BLUEPRINTS[key];
    return (bp && Array.isArray(bp.shapes)) ? JSON.parse(JSON.stringify(bp.shapes)) : [];
  }

  function renderSelectionHandles(m, opts) {
    const { drawTool, selectedObj, scale } = opts || {};
    if ((drawTool !== "pan" && drawTool !== "move") || !selectedObj || selectedObj.kind !== "shape") return "";
    const sh = m.drawShapes?.[selectedObj.idx];
    if (!sh) return "";
    const r = Math.max(4, Math.min(7, 5.5 / Math.sqrt(scale || 1)));
    const hDot = (id, x, y, title) =>
      `<circle data-swn-handle="${id}" cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="#7AD4E6" stroke="#0B1116" stroke-width="1.6" class="swn-mb-handle" pointer-events="all"><title>${title}</title></circle>`;

    if (sh.t === "wall" || sh.t === "route" || sh.t === "duct") {
      return hDot("p1", sh.x1, sh.y1, "Drag endpoint 1") + hDot("p2", sh.x2, sh.y2, "Drag endpoint 2");
    }
    if (sh.t === "room" || sh.t === "zone") {
      const x1 = Math.min(sh.x1, sh.x2), x2 = Math.max(sh.x1, sh.x2);
      const y1 = Math.min(sh.y1, sh.y2), y2 = Math.max(sh.y1, sh.y2);
      return (
        `<rect id="swn-mb-selbox" x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}" fill="none" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width="1" stroke-dasharray="3 2" pointer-events="none" />` +
        hDot("nw", x1, y1, "Resize top-left") +
        hDot("ne", x2, y1, "Resize top-right") +
        hDot("sw", x1, y2, "Resize bottom-left") +
        hDot("se", x2, y2, "Resize bottom-right")
      );
    }
    if (sh.t === "circle" || sh.t === "poly") {
      const rad = Math.max(10, Number(sh.r || 48));
      return hDot("r", sh.x + rad, sh.y, "Drag to resize radius");
    }
    return "";
  }

  function renderShapeElement(sh, idx, interactive, opts) {
    const { drawTool, selectedObj, gridPatternId } = opts || {};
    const layer = resolveItemLayer("shape", sh);
    const defaultCol = layer === "matrix" ? "#7AD4E6" : (layer === "astral" ? "#C5B3FF" : "#7AD4E6");
    const col = sh.c || defaultCol;
    const isMove = interactive && (drawTool === "pan" || drawTool === "move");
    const isErase = interactive && drawTool === "erase";
    const isFogTool = interactive && drawTool === "fog";
    const isSel = isMove && selectedObj?.kind === "shape" && selectedObj.idx === idx;
    const strokeCol = isSel ? "#FFFFFF" : col;
    const dataAttrs = (interactive && idx >= 0) ? `data-swn-kind="shape" data-swn-idx="${idx}"` : "";
    const canFogShape = sh.t === "room" || sh.t === "zone" || sh.t === "poly";
    const canDoorToggle = sh.t === "door" && sh.doorStyle !== "window" && sh.doorStyle !== "window_armored";
    const clsAttr = isMove ? 'class="swn-mb-movable"' : ((isErase || (isFogTool && (canFogShape || canDoorToggle))) ? 'class="cursor-pointer"' : "");
    const clickAttr = isErase
      ? `onclick="event.stopPropagation(); SR5GMMissionBriefing.removeShape(${idx})"`
      : (isFogTool && canFogShape
        ? `onclick="event.stopPropagation(); SR5GMMissionBriefing.toggleItemFog('shape', ${idx})"`
        : (isFogTool && canDoorToggle
          ? `onclick="event.stopPropagation(); SR5GMMissionBriefing.toggleDoorOpen(${idx})"`
          : ""));
    const peAttr = (isMove || isErase || isFogTool) ? 'pointer-events="all"' : "";
    const wrapAttrs = `${dataAttrs} ${clsAttr} ${clickAttr} ${peAttr}`.trim();
    const patBase = gridPatternId || "swn-mb-grid-live";
    const overlayFill = layer === "matrix"
      ? `url(#${patBase}-matrix-hatch)`
      : (layer === "astral" ? `url(#${patBase}-astral-aura)` : null);
    const overlayDash = layer === "matrix"
      ? ' stroke-dasharray="4 2"'
      : (layer === "astral" ? ' stroke-dasharray="7 3 2 3"' : "");

    if (sh.t === "duct") {
      const hitLine = (isMove || isErase)
        ? `<line x1="${sh.x1}" y1="${sh.y1}" x2="${sh.x2}" y2="${sh.y2}" stroke="rgba(0,0,0,0.001)" stroke-width="18" stroke-linecap="round" pointer-events="stroke" />`
        : "";
      return `<g ${wrapAttrs} data-swn-duct="true">${hitLine}<line x1="${sh.x1}" y1="${sh.y1}" x2="${sh.x2}" y2="${sh.y2}" stroke="${strokeCol}" stroke-width="${isSel ? '9.5' : '8.5'}" stroke-linecap="butt" opacity="0.9" /><line x1="${sh.x1}" y1="${sh.y1}" x2="${sh.x2}" y2="${sh.y2}" stroke="#0F141D" stroke-width="5.2" stroke-linecap="butt" /><line x1="${sh.x1}" y1="${sh.y1}" x2="${sh.x2}" y2="${sh.y2}" stroke="${strokeCol}" stroke-width="1.2" stroke-dasharray="3 6" opacity="0.75" /></g>`;
    }
    if (sh.t === "route") {
      const hitLine = (isMove || isErase)
        ? `<line x1="${sh.x1}" y1="${sh.y1}" x2="${sh.x2}" y2="${sh.y2}" stroke="rgba(0,0,0,0.001)" stroke-width="16" stroke-linecap="round" pointer-events="stroke" />`
        : "";
      return `<g ${wrapAttrs}>${hitLine}<line x1="${sh.x1}" y1="${sh.y1}" x2="${sh.x2}" y2="${sh.y2}" stroke="${strokeCol}" stroke-width="${isSel ? '2.6' : '2'}" stroke-dasharray="6 4" marker-end="url(#${patBase}-arrow)" /></g>`;
    }
    if (sh.t === "wall") {
      const baseW = Math.max(1.5, Math.min(12, Number(sh.w || 3)));
      const sw = isSel ? (baseW + 0.8) : baseW;
      const hitLine = (isMove || isErase)
        ? `<line x1="${sh.x1}" y1="${sh.y1}" x2="${sh.x2}" y2="${sh.y2}" stroke="rgba(0,0,0,0.001)" stroke-width="${Math.max(16, baseW + 10)}" stroke-linecap="round" pointer-events="stroke" />`
        : "";
      return `<g ${wrapAttrs}>${hitLine}<line x1="${sh.x1}" y1="${sh.y1}" x2="${sh.x2}" y2="${sh.y2}" stroke="${strokeCol}" stroke-width="${sw}" stroke-linecap="square"${overlayDash} /></g>`;
    }
    if (sh.t === "room") {
      const x = Math.min(sh.x1, sh.x2), y = Math.min(sh.y1, sh.y2);
      const w = Math.abs(sh.x2 - sh.x1), h = Math.abs(sh.y2 - sh.y1);
      if (sh.fogged && opts?.hideGmOnly) {
        return `<g ${wrapAttrs}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#0B0E14" fill-opacity="0.97" stroke="#3A404D" stroke-width="1.5" stroke-dasharray="4 3" /><text x="${x + w / 2}" y="${y + h / 2 + 3}" text-anchor="middle" fill="#6F7A8A" font-size="9" font-family="monospace" font-weight="bold">UNEXPLORED</text></g>`;
      }
      const fillAttr = overlayFill ? `fill="${overlayFill}" fill-opacity="0.95"` : 'fill="#191C22" fill-opacity="0.72"';
      const fogBadge = sh.fogged ? `<rect x="${x + 2}" y="${y + 2}" width="${Math.max(0, w - 4)}" height="${Math.max(0, h - 4)}" fill="rgba(10,12,18,0.45)" pointer-events="none" /><text x="${x + w / 2}" y="${y + 13}" text-anchor="middle" fill="#FFB4AB" font-size="8" font-family="monospace" font-weight="bold" pointer-events="none">FOG</text>` : "";
      return `<g ${wrapAttrs}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" ${fillAttr} stroke="${strokeCol}" stroke-width="${isSel ? '2.4' : '2'}"${overlayDash} pointer-events="all" />${fogBadge}</g>`;
    }
    if (sh.t === "zone") {
      const x = Math.min(sh.x1, sh.x2), y = Math.min(sh.y1, sh.y2);
      const w = Math.abs(sh.x2 - sh.x1), h = Math.abs(sh.y2 - sh.y1);
      if (sh.fogged && opts?.hideGmOnly) {
        return `<g ${wrapAttrs}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#0B0E14" fill-opacity="0.97" stroke="#3A404D" stroke-width="1.5" stroke-dasharray="4 3" /><text x="${x + w / 2}" y="${y + h / 2 + 3}" text-anchor="middle" fill="#6F7A8A" font-size="9" font-family="monospace" font-weight="bold">UNEXPLORED</text></g>`;
      }
      const fillAttr = overlayFill ? `fill="${overlayFill}" fill-opacity="0.95"` : `fill="${col}" fill-opacity="0.16"`;
      const dash = layer === "astral" ? "7 3 2 3" : (layer === "matrix" ? "4 2" : "5 3");
      const fogBadge = sh.fogged ? `<text x="${x + w / 2}" y="${y + 13}" text-anchor="middle" fill="#FFB4AB" font-size="8" font-family="monospace" font-weight="bold" pointer-events="none">FOG</text>` : "";
      return `<g ${wrapAttrs}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" ${fillAttr} stroke="${strokeCol}" stroke-width="${isSel ? '2.2' : '1.5'}" stroke-dasharray="${dash}" pointer-events="all" />${fogBadge}</g>`;
    }
    if (sh.t === "poly") {
      const r = Math.max(10, Number(sh.r || 42));
      const sides = Math.max(3, Math.min(12, Math.round(Number(sh.sides || 6))));
      const rot = Number(sh.rot ?? (sides === 3 || sides === 5 ? -90 : (sides === 8 ? 22.5 : 0)));
      const pts = buildPolygonPoints(sh.x, sh.y, r, sides, rot);
      if (sh.fogged && opts?.hideGmOnly) {
        return `<g ${wrapAttrs}><polygon points="${pts}" fill="#0B0E14" fill-opacity="0.97" stroke="#3A404D" stroke-width="1.5" stroke-dasharray="4 3" /><text x="${sh.x}" y="${sh.y + 3}" text-anchor="middle" fill="#6F7A8A" font-size="8.5" font-family="monospace" font-weight="bold">UNEXPLORED</text></g>`;
      }
      const isZoneRole = sh.role === "zone";
      const fillAttr = overlayFill ? `fill="${overlayFill}" fill-opacity="0.92"` : (isZoneRole ? `fill="${col}" fill-opacity="0.16"` : 'fill="#191C22" fill-opacity="0.72"');
      const dash = layer === "astral" ? "7 3 2 3" : (layer === "matrix" ? "4 2" : (isZoneRole ? "5 3" : "none"));
      const dashAttr = dash === "none" ? "" : ` stroke-dasharray="${dash}"`;
      const lbl = sh.txt ? `<text x="${sh.x}" y="${sh.y + 4}" text-anchor="middle" fill="${col}" font-size="10" font-family="monospace" font-weight="bold">${esc(sh.txt)}</text>` : "";
      const fogBadge = sh.fogged ? `<text x="${sh.x}" y="${sh.y - r + 14}" text-anchor="middle" fill="#FFB4AB" font-size="8" font-family="monospace" font-weight="bold" pointer-events="none">FOG</text>` : "";
      return `<g ${wrapAttrs}><polygon points="${pts}" ${fillAttr} stroke="${strokeCol}" stroke-width="${isSel ? '2.4' : '1.8'}"${dashAttr} pointer-events="all" />${lbl}${fogBadge}</g>`;
    }
    if (sh.t === "circle") {
      const r = Math.max(10, Number(sh.r || 48));
      const isZoneRole = sh.role === "zone";
      const fillAttr = overlayFill ? `fill="${overlayFill}" fill-opacity="0.92"` : (isZoneRole ? `fill="${col}" fill-opacity="0.16"` : 'fill="#191C22" fill-opacity="0.75"');
      const dash = layer === "astral" ? "7 3 2 3" : (layer === "matrix" ? "4 2" : (isZoneRole ? "5 3" : "6 4"));
      const lbl = sh.txt ? `<text x="${sh.x}" y="${sh.y + 5}" text-anchor="middle" fill="${col}" font-size="${String(sh.txt).length > 3 ? '11' : '22'}" font-family="monospace" font-weight="bold">${esc(sh.txt)}</text>` : "";
      return `<g ${wrapAttrs}><circle cx="${sh.x}" cy="${sh.y}" r="${r}" ${fillAttr} stroke="${strokeCol}" stroke-opacity="${isSel ? '1' : '0.8'}" stroke-width="${isSel ? '2.4' : '1.8'}" stroke-dasharray="${dash}" pointer-events="all" />${lbl}</g>`;
    }
    if (sh.t === "door") {
      const style = DOOR_STYLES.some(d => d.id === sh.doorStyle) ? sh.doorStyle : "standard";
      const isOpen = Boolean(sh.spec?.isOpen) && style !== "window" && style !== "window_armored";
      const rot = sh.v ? `rotate(90 ${sh.x} ${sh.y})` : "";
      const hitBox = `<rect x="${sh.x - 16}" y="${sh.y - 12}" width="32" height="24" fill="rgba(0,0,0,0.001)" pointer-events="all" />`;
      const selStroke = isSel ? "#FFFFFF" : "#111318";
      const selSw = isSel ? "1.6" : "1";
      let doorGeom = "";
      if (isOpen) {
        doorGeom = `<line x1="${sh.x - 12}" y1="${sh.y}" x2="${sh.x + 12}" y2="${sh.y}" stroke="#111318" stroke-width="6" />` +
          `<line x1="${sh.x - 10}" y1="${sh.y}" x2="${sh.x - 10}" y2="${sh.y - 14}" stroke="#A6D8A8" stroke-width="2.4" stroke-linecap="round" />` +
          `<path d="M ${sh.x - 10},${sh.y - 14} A 14,14 0 0 1 ${sh.x + 4},${sh.y}" fill="none" stroke="#A6D8A8" stroke-width="1" stroke-dasharray="2 2" opacity="0.8" />`;
      } else if (style === "double") {
        doorGeom = `<line x1="${sh.x - 14}" y1="${sh.y}" x2="${sh.x + 14}" y2="${sh.y}" stroke="#111318" stroke-width="5" />` +
          `<rect x="${sh.x - 14}" y="${sh.y - 2.5}" width="12.5" height="5" rx="1" fill="${col}" stroke="${selStroke}" stroke-width="${selSw}" />` +
          `<rect x="${sh.x + 1.5}" y="${sh.y - 2.5}" width="12.5" height="5" rx="1" fill="${col}" stroke="${selStroke}" stroke-width="${selSw}" />` +
          `<path d="M ${sh.x - 14},${sh.y} A 13,13 0 0 1 ${sh.x - 1},${sh.y - 11}" fill="none" stroke="${col}" stroke-width="1" stroke-dasharray="2 2" opacity="0.7" />` +
          `<path d="M ${sh.x + 14},${sh.y} A 13,13 0 0 0 ${sh.x + 1},${sh.y - 11}" fill="none" stroke="${col}" stroke-width="1" stroke-dasharray="2 2" opacity="0.7" />`;
      } else if (style === "sliding") {
        doorGeom = `<line x1="${sh.x - 14}" y1="${sh.y}" x2="${sh.x + 14}" y2="${sh.y}" stroke="#111318" stroke-width="6" />` +
          `<rect x="${sh.x - 13}" y="${sh.y - 3.5}" width="14" height="3" rx="0.8" fill="${col}" stroke="${selStroke}" stroke-width="0.9" />` +
          `<rect x="${sh.x - 1}" y="${sh.y + 0.5}" width="14" height="3" rx="0.8" fill="${col}" stroke="${selStroke}" stroke-width="0.9" />`;
      } else if (style === "maglock") {
        doorGeom = `<line x1="${sh.x - 12}" y1="${sh.y}" x2="${sh.x + 12}" y2="${sh.y}" stroke="#111318" stroke-width="6" />` +
          `<rect x="${sh.x - 11}" y="${sh.y - 3.5}" width="22" height="7" rx="1.5" fill="#1F2229" stroke="${isSel ? "#FFFFFF" : col}" stroke-width="1.6" />` +
          `<circle cx="${sh.x + 6}" cy="${sh.y}" r="2.2" fill="#7AD4E6" />` +
          `<line x1="${sh.x - 7}" y1="${sh.y}" x2="${sh.x + 1}" y2="${sh.y}" stroke="${col}" stroke-width="1.6" />`;
      } else if (style === "vault") {
        doorGeom = `<line x1="${sh.x - 14}" y1="${sh.y}" x2="${sh.x + 14}" y2="${sh.y}" stroke="#111318" stroke-width="9" />` +
          `<rect x="${sh.x - 13}" y="${sh.y - 5}" width="26" height="10" rx="1.5" fill="#292D36" stroke="${isSel ? "#FFFFFF" : "#FFB4AB"}" stroke-width="2" />` +
          `<line x1="${sh.x - 8}" y1="${sh.y - 4.5}" x2="${sh.x - 8}" y2="${sh.y + 4.5}" stroke="#FFB4AB" stroke-width="1.4" />` +
          `<line x1="${sh.x + 8}" y1="${sh.y - 4.5}" x2="${sh.x + 8}" y2="${sh.y + 4.5}" stroke="#FFB4AB" stroke-width="1.4" />` +
          `<circle cx="${sh.x}" cy="${sh.y}" r="2.6" fill="none" stroke="${col}" stroke-width="1.3" />`;
      } else if (style === "window") {
        doorGeom = `<line x1="${sh.x - 12}" y1="${sh.y}" x2="${sh.x + 12}" y2="${sh.y}" stroke="#111318" stroke-width="6" />` +
          `<rect x="${sh.x - 12}" y="${sh.y - 2.5}" width="24" height="5" fill="#0B3B49" fill-opacity="0.75" stroke="${isSel ? "#FFFFFF" : "#7AD4E6"}" stroke-width="1.2" />` +
          `<line x1="${sh.x - 11}" y1="${sh.y}" x2="${sh.x + 11}" y2="${sh.y}" stroke="#7AD4E6" stroke-width="0.9" />`;
      } else if (style === "window_armored") {
        doorGeom = `<line x1="${sh.x - 13}" y1="${sh.y}" x2="${sh.x + 13}" y2="${sh.y}" stroke="#111318" stroke-width="7.5" />` +
          `<rect x="${sh.x - 13}" y="${sh.y - 3.2}" width="26" height="6.4" fill="#183242" stroke="${isSel ? "#FFFFFF" : "#9EC2FF"}" stroke-width="1.6" />` +
          `<line x1="${sh.x - 5}" y1="${sh.y - 3}" x2="${sh.x - 5}" y2="${sh.y + 3}" stroke="#9EC2FF" stroke-width="1.1" />` +
          `<line x1="${sh.x + 5}" y1="${sh.y - 3}" x2="${sh.x + 5}" y2="${sh.y + 3}" stroke="#9EC2FF" stroke-width="1.1" />`;
      } else {
        doorGeom = `<line x1="${sh.x - 10}" y1="${sh.y}" x2="${sh.x + 10}" y2="${sh.y}" stroke="#111318" stroke-width="5" />` +
          `<rect x="${sh.x - 10}" y="${sh.y - 2.5}" width="20" height="5" rx="1" fill="${col}" stroke="${selStroke}" stroke-width="${selSw}" />` +
          `<path d="M ${sh.x - 10},${sh.y} A 18,18 0 0 1 ${sh.x + 8},${sh.y - 14}" fill="none" stroke="${col}" stroke-width="1" stroke-dasharray="2 2" opacity="0.68" />`;
      }
      return `<g ${wrapAttrs} data-swn-door-style="${style}"${rot ? ` transform="${rot}"` : ""}>${hitBox}${doorGeom}</g>`;
    }
    if (sh.t === "freehand" && Array.isArray(sh.pts) && sh.pts.length > 1) {
      const d = sh.pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]} ${p[1]}`).join(" ");
      const hitPath = (isMove || isErase)
        ? `<path d="${d}" fill="none" stroke="rgba(0,0,0,0.001)" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" pointer-events="stroke" />`
        : "";
      return `<g ${wrapAttrs}>${hitPath}<path d="${d}" fill="none" stroke="${strokeCol}" stroke-width="${isSel ? '2.8' : '2.2'}" stroke-linecap="round" stroke-linejoin="round"${overlayDash} /></g>`;
    }
    if (sh.t === "text") {
      const lbl = String(sh.txt || "Label").slice(0, 28);
      const pw = Math.max(38, lbl.length * 6.5 + 12);
      return `<g ${wrapAttrs}><rect x="${Math.round(sh.x - pw / 2)}" y="${sh.y - 10}" width="${Math.round(pw)}" height="16" rx="4" fill="#111318" fill-opacity="0.86" stroke="${strokeCol}" stroke-opacity="${isSel ? '1' : '0.55'}" stroke-width="${isSel ? '1.6' : '1'}" pointer-events="all" /><text x="${sh.x}" y="${sh.y + 1}" text-anchor="middle" fill="${col}" font-size="9.5" font-family="monospace" font-weight="bold">${esc(lbl)}</text></g>`;
    }
    return "";
  }

  function computeExportBounds(m, hideGmOnly) {
    let minX = 0, minY = 0, maxX = BASE_W, maxY = BASE_H;
    const pad = 24;
    const expand = (x, y) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      if (x - pad < minX) minX = Math.floor(x - pad);
      if (x + pad > maxX) maxX = Math.ceil(x + pad);
      if (y - pad < minY) minY = Math.floor(y - pad);
      if (y + pad > maxY) maxY = Math.ceil(y + pad);
    };
    for (const sh of (m?.drawShapes || [])) {
      if (sh.hidden || (hideGmOnly && sh.gmOnly)) continue;
      if (sh.t === "wall" || sh.t === "route" || sh.t === "duct" || sh.t === "room" || sh.t === "zone") {
        expand(sh.x1, sh.y1); expand(sh.x2, sh.y2);
      } else if (sh.t === "circle" || sh.t === "poly") {
        const r = Math.max(10, Number(sh.r || 48));
        expand(sh.x - r, sh.y - r); expand(sh.x + r, sh.y + r);
      } else if (sh.t === "door" || sh.t === "text") {
        expand(sh.x, sh.y);
      } else if (sh.t === "freehand" && Array.isArray(sh.pts)) {
        for (const p of sh.pts) expand(p[0], p[1]);
      }
    }
    for (const p of (m?.mapPins || [])) {
      if (p.hidden || (hideGmOnly && p.gmOnly)) continue;
      expand(p.x, p.y);
    }
    return { x: minX, y: minY, w: Math.max(BASE_W, maxX - minX), h: Math.max(BASE_H, maxY - minY) };
  }

  function renderElevationDatums(m, activeFloor, opts) {
    if (!activeFloor || activeFloor.viewType !== "elevation") return "";
    const o = opts || {};
    const visibleLayers = o.visibleLayers || { physical: true, matrix: true, astral: true };
    const overlayMode = OVERLAY_MODES[o.overlayMode] ? o.overlayMode : "all";
    const ghostPhysical = overlayMode === "matrix" || overlayMode === "astral";
    const hideGmOnly = Boolean(o.hideGmOnly);
    const interactive = Boolean(o.interactive);
    const selectedObj = o.selectedObj || null;
    const patBase = o.gridPatternId || "swn-mb-grid-live";
    const gridScaleMeters = o.gridScaleMeters ?? m?.gridScaleMeters ?? 1;

    const dirNames = { N: "NORTH", E: "EAST", W: "WEST", S: "SOUTH" };
    const dir = activeFloor.direction || "N";
    const dirLabel = `${dirNames[dir] || "SIDE"} ELEVATION`;
    const planFloors = (m?.mapFloors || []).filter(f => f.viewType !== "elevation");
    const floorH = Math.max(2, Number(m?.floorHeightMeters || 3));
    const pxPerM = 20 / Math.max(0.5, Number(gridScaleMeters || 1));
    const stepPx = floorH * pxPerM;
    const groundY = 236;
    const isEW = dir === "E" || dir === "W";
    // Centrera Y-spannet (0..280) horisontellt på East/West-fasader
    const ewOffsetX = (BASE_W - BASE_H) / 2;

    const projectSpan = (sh) => {
      if (sh.t === "circle" || sh.t === "poly") {
        const r = Math.max(10, Number(sh.r || 42));
        const c = isEW
          ? (dir === "W" ? (BASE_H - Number(sh.y || 0)) : Number(sh.y || 0)) + ewOffsetX
          : (dir === "S" ? (BASE_W - Number(sh.x || 0)) : Number(sh.x || 0));
        return [c - r, c + r];
      }
      if (isEW) {
        const y1 = sh.y1 !== undefined ? sh.y1 : (sh.y ?? 0);
        const y2 = sh.y2 !== undefined ? sh.y2 : y1;
        const a = dir === "W" ? (BASE_H - y1) : y1;
        const b = dir === "W" ? (BASE_H - y2) : y2;
        return [ewOffsetX + Math.min(a, b), ewOffsetX + Math.max(a, b)];
      }
      const x1 = sh.x1 !== undefined ? sh.x1 : (sh.x ?? 0);
      const x2 = sh.x2 !== undefined ? sh.x2 : x1;
      const a = dir === "S" ? (BASE_W - x1) : x1;
      const b = dir === "S" ? (BASE_W - x2) : x2;
      return [Math.min(a, b), Math.max(a, b)];
    };

    const massingParts = [];
    const linesSvg = planFloors.map((fl, idx) => {
      const yBottom = groundY - idx * stepPx;
      const yTop = yBottom - stepPx;
      const elevM = (idx * floorH).toFixed(1);
      const isGround = idx === 0;
      const stroke = isGround ? "#7AD4E6" : "#64748B";
      const dash = isGround ? "none" : "8 4";

      // Projicera planvåningens väggar, rum, zoner, cirklar, dörrar, fönster och kanaler med klick-markering
      (fl.drawShapes || []).forEach((sh, sIdx) => {
        if (sh.hidden || (hideGmOnly && sh.gmOnly)) return;
        const layer = resolveItemLayer("shape", sh);
        if (visibleLayers[layer] === false) return;
        const isSel = Boolean(selectedObj && selectedObj.kind === "shape" && selectedObj.idx === sIdx && selectedObj.floorId === fl.id);
        const selAttr = isSel ? ' data-swn-elev-selected="true"' : "";
        const pickAttr = interactive ? ` data-swn-kind="shape" data-swn-idx="${sIdx}" data-swn-floor-id="${esc(fl.id)}" style="cursor:pointer;"` : "";
        const ghostAttr = (!isSel && ghostPhysical && layer === "physical") ? ' data-swn-ghosted="true" opacity="0.22"' : "";
        const overlayFill = layer === "matrix"
          ? `url(#${patBase}-matrix-hatch)`
          : (layer === "astral" ? `url(#${patBase}-astral-aura)` : null);

        if (sh.t === "wall" || sh.t === "room" || sh.t === "zone" || sh.t === "circle" || sh.t === "poly") {
          const [p1, p2] = projectSpan(sh);
          const span = p2 - p1;
          if (span < 4) return;
          const col = sh.c || (layer === "matrix" ? "#7AD4E6" : (layer === "astral" ? "#C5B3FF" : "#646B78"));
          const fillVal = overlayFill || col;
          const fillOp = overlayFill ? "0.92" : (sh.t === "room" ? "0.22" : (sh.t === "zone" ? "0.18" : "0.10"));
          const sw = isSel ? 2.6 : (sh.t === "wall" ? Math.min(3, Math.max(1.2, Number(sh.w || 3) * 0.5)) : (layer !== "physical" ? 1.8 : 1.2));
          const dashAttr = (!isSel && layer === "matrix") ? ' stroke-dasharray="4 2"' : ((!isSel && layer === "astral") ? ' stroke-dasharray="7 3 2 3"' : "");
          massingParts.push(`<rect${pickAttr} data-swn-layer="${layer}"${selAttr}${ghostAttr} x="${p1.toFixed(1)}" y="${yTop.toFixed(1)}" width="${span.toFixed(1)}" height="${stepPx.toFixed(1)}" fill="${fillVal}" fill-opacity="${fillOp}" stroke="${isSel ? "#FF9100" : col}" stroke-opacity="${isSel ? "1" : "0.72"}" stroke-width="${sw}"${dashAttr} />`);
        } else if (sh.t === "duct") {
          const [p1, p2] = projectSpan(sh);
          const span = Math.max(8, p2 - p1);
          const ductH = Math.max(5, Math.min(10, stepPx * 0.14));
          const ductY = yTop + 3;
          massingParts.push(`<rect${pickAttr} data-swn-layer="${layer}" data-swn-duct="true"${selAttr}${ghostAttr} x="${p1.toFixed(1)}" y="${ductY.toFixed(1)}" width="${span.toFixed(1)}" height="${ductH.toFixed(1)}" fill="#0F141D" fill-opacity="0.88" stroke="${isSel ? "#FF9100" : (sh.c || "#80DEEA")}" stroke-width="${isSel ? "2.4" : "1.2"}" stroke-dasharray="${isSel ? "none" : "4 2"}" />`);
        } else if (sh.t === "door") {
          const [px] = projectSpan(sh);
          const isWin = sh.doorStyle === "window" || sh.doorStyle === "window_armored";
          if (isWin) {
            const winW = Math.max(14, 1.6 * pxPerM);
            const winH = Math.min(stepPx * 0.42, 1.3 * pxPerM);
            const winY = yBottom - Math.min(stepPx * 0.78, 2.2 * pxPerM);
            const wCol = sh.doorStyle === "window_armored" ? "#9EC2FF" : "#7AD4E6";
            massingParts.push(`<rect${pickAttr} data-swn-layer="${layer}" data-swn-window-elev="true"${selAttr}${ghostAttr} x="${(px - winW / 2).toFixed(1)}" y="${winY.toFixed(1)}" width="${winW.toFixed(1)}" height="${winH.toFixed(1)}" fill="#0B3B49" fill-opacity="0.72" stroke="${isSel ? "#FF9100" : wCol}" stroke-width="${isSel ? "2.5" : (sh.doorStyle === "window_armored" ? "1.6" : "1.1")}" />`);
          } else {
            const doorH = Math.min(stepPx * 0.72, 2.2 * pxPerM);
            const doorW = Math.max(10, 1.1 * pxPerM);
            massingParts.push(`<rect${pickAttr} data-swn-layer="${layer}"${selAttr}${ghostAttr} x="${(px - doorW / 2).toFixed(1)}" y="${(yBottom - doorH).toFixed(1)}" width="${doorW.toFixed(1)}" height="${doorH.toFixed(1)}" fill="#0C0E13" fill-opacity="0.85" stroke="${isSel ? "#FF9100" : (sh.c || "#F0C06E")}" stroke-opacity="${isSel ? "1" : "0.85"}" stroke-width="${isSel ? "2.5" : "1.3"}" />`);
          }
        }
      });

      // Projicera även Matrix/Astral-pins (t.ex. Vault R6, Ward F5) som klickbara markörer på respektive våning
      (fl.mapPins || []).forEach((p, pIdx) => {
        if (p.hidden || (hideGmOnly && p.gmOnly)) return;
        const layer = resolveItemLayer("pin", p);
        if (visibleLayers[layer] === false) return;
        if (layer === "physical") return; // Håll fysiska plan-pins rena; visa Matrix/Astral-noder
        const isSel = Boolean(selectedObj && selectedObj.kind === "pin" && selectedObj.idx === pIdx && selectedObj.floorId === fl.id);
        const selAttr = isSel ? ' data-swn-elev-selected="true"' : "";
        const pickAttr = interactive ? ` data-swn-kind="pin" data-swn-idx="${pIdx}" data-swn-floor-id="${esc(fl.id)}" style="cursor:pointer;"` : "";
        const [px] = projectSpan(p);
        const info = PIN_TYPES[p.type] || PIN_TYPES.entry;
        const py = yTop + stepPx * 0.5;
        massingParts.push(`<g${pickAttr} data-swn-layer="${layer}"${selAttr}><circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${isSel ? "11" : "9"}" fill="#111318" stroke="${isSel ? "#FF9100" : info.color}" stroke-width="${isSel ? "2.4" : "1.6"}" />${renderPinGlyphSvg(p.type, px.toFixed(1), py.toFixed(1), info.color)}</g>`);
      });

      return `
        <line x1="-600" y1="${yBottom.toFixed(1)}" x2="1280" y2="${yBottom.toFixed(1)}" stroke="${stroke}" stroke-width="${isGround ? "1.6" : "1"}" stroke-dasharray="${dash}" opacity="${isGround ? "0.75" : "0.55"}" />
        <rect x="8" y="${(yBottom - 12).toFixed(1)}" width="136" height="13" rx="2" fill="#0C0E13" fill-opacity="0.86" />
        <text x="12" y="${(yBottom - 3).toFixed(1)}" fill="${isGround ? "#7AD4E6" : "#9EB3C2"}" font-size="8" font-family="monospace" font-weight="bold">${isGround ? "GL " : ""}+${elevM}m // ${esc(String(fl.name || "").slice(0, 14))}</text>
      `;
    }).join("");

    return `
      <g data-swn-elevation-massing="true"${interactive ? "" : ' pointer-events="none"'}>${massingParts.join("")}</g>
      <g data-swn-elevation-datums="true" pointer-events="none">
        ${linesSvg}
        <rect x="${BASE_W - 148}" y="8" width="138" height="18" rx="3" fill="#0C0E13" fill-opacity="0.9" stroke="#7AD4E6" stroke-width="1" />
        <text x="${BASE_W - 79}" y="20" text-anchor="middle" fill="#7AD4E6" font-size="9" font-family="monospace" font-weight="bold">${esc(dirLabel)}</text>
      </g>
    `;
  }

  function renderMapSvg(m, opts) {
    const o = opts || {};
    const interactive = o.interactive !== false;
    const standalone = Boolean(o.standalone);
    const hideGmOnly = Boolean(o.hideGmOnly);
    const drawTool = o.drawTool || "pan";
    const selectedObj = o.selectedObj || null;
    const multiSelected = Array.isArray(o.multiSelected) ? o.multiSelected : [];
    const isMultiSel = (kind, idx) => multiSelected.some(x => x.kind === kind && x.idx === idx);
    const resolveLinkFn = o.resolveLinkFn || (() => null);
    const visibleLayers = o.visibleLayers || { physical: true, matrix: true, astral: true };
    const overlayMode = OVERLAY_MODES[o.overlayMode] ? o.overlayMode : "all";
    const ghostPhysical = overlayMode === "matrix" || overlayMode === "astral";
    const expBounds = !interactive ? computeExportBounds(m, hideGmOnly) : { x: 0, y: 0, w: BASE_W, h: BASE_H };

    const gridPatternId = standalone ? "swn-mb-grid-export" : "swn-mb-grid-live";
    const gridLayer = `
      <defs>
        <pattern id="${gridPatternId}-minor" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="${standalone ? '#292D36' : 'rgba(122,212,230,0.08)'}" stroke-width="0.5" />
        </pattern>
        <pattern id="${gridPatternId}" width="40" height="40" patternUnits="userSpaceOnUse">
          <rect width="40" height="40" fill="url(#${gridPatternId}-minor)" />
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="${standalone ? '#2F3542' : 'rgba(122,212,230,0.16)'}" stroke-width="0.9" />
        </pattern>
        <pattern id="${gridPatternId}-matrix-hatch" width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill="rgba(122,212,230,0.08)" />
          <path d="M 12 0 L 0 0 0 12" fill="none" stroke="rgba(122,212,230,0.24)" stroke-width="0.7" />
        </pattern>
        <pattern id="${gridPatternId}-astral-aura" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="14" height="14" fill="rgba(197,179,255,0.09)" />
          <line x1="0" y1="0" x2="0" y2="14" stroke="rgba(197,179,255,0.28)" stroke-width="1.2" />
        </pattern>
        <marker id="${gridPatternId}-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#F6A65B" />
        </marker>
      </defs>
      <rect x="${standalone ? expBounds.x : -4000}" y="${standalone ? expBounds.y : -4000}" width="${standalone ? expBounds.w : 9000}" height="${standalone ? expBounds.h : 9000}" fill="url(#${gridPatternId})" pointer-events="none" />
      ${(() => {
        const activeFl = (m.mapFloors || []).find(f => f.id === m.activeFloorId) || m.mapFloors?.[0];
        const bg = activeFl?.bgImage || m.bgImage;
        if (!bg || !bg.dataUrl || bg.visible === false) return "";
        const op = Math.max(0.05, Math.min(1, Number(bg.opacity ?? 0.45)));
        return `<image data-swn-bg-trace="true" href="${esc(bg.dataUrl)}" x="0" y="0" width="${BASE_W}" height="${BASE_H}" preserveAspectRatio="xMidYMid meet" opacity="${op}" pointer-events="none" />`;
      })()}
      ${(() => {
        const activeFl = (m.mapFloors || []).find(f => f.id === m.activeFloorId) || m.mapFloors?.[0];
        if (!interactive || !activeFl || activeFl.viewType === "elevation" || !activeFl.underlayFloorId) return "";
        const refFl = (m.mapFloors || []).find(f => f.id === activeFl.underlayFloorId && f.id !== activeFl.id && f.viewType !== "elevation");
        if (!refFl) return "";
        const uShapes = (refFl.drawShapes || []).map(sh => {
          if (sh.hidden) return "";
          return renderShapeElement(sh, -1, false, { drawTool: "pan", gridPatternId });
        }).join("");
        return `<g data-swn-underlay="true" opacity="0.22" pointer-events="none">${uShapes}</g>`;
      })()}
      ${(() => {
        const activeFl = (m.mapFloors || []).find(f => f.id === m.activeFloorId) || m.mapFloors?.[0];
        return renderElevationDatums(m, activeFl, {
          gridScaleMeters: o.gridScaleMeters ?? m.gridScaleMeters ?? 1,
          visibleLayers,
          overlayMode,
          hideGmOnly,
          interactive,
          selectedObj,
          gridPatternId
        });
      })()}
    `;

    const shapesHtml = (m.drawShapes || []).map((sh, idx) => {
      if (sh.hidden) return "";
      if (hideGmOnly && sh.gmOnly) return "";
      const layer = resolveItemLayer("shape", sh);
      if (visibleLayers[layer] === false) return "";
      const el = renderShapeElement(sh, idx, interactive, { drawTool, selectedObj, gridPatternId, hideGmOnly });
      if (!el) return "";
      const tipParts = [];
      if (sh.name || sh.txt) tipParts.push(sh.name || sh.txt);
      if (layer !== "physical") tipParts.push(`[${MAP_LAYERS[layer].short}]`);
      const specSum = formatItemSpecSummary("shape", sh, m.mapFloors);
      if (specSum) tipParts.push(specSum);
      if (sh.details) tipParts.push(sh.details);
      const lnk = resolveLinkFn(m, sh.linkRef, hideGmOnly);
      if (lnk) tipParts.push(`[${lnk.badge}] ${lnk.label}`);
      if (sh.gmOnly) tipParts.push("(GM ONLY)");
      const ghostAttr = (ghostPhysical && layer === "physical") ? ' data-swn-ghosted="true" opacity="0.28"' : "";
      const mSel = isMultiSel("shape", idx);
      const multiAttr = mSel ? ' data-swn-multi-selected="true" style="filter: drop-shadow(0 0 2px #FF9100);"' : "";
      const layerDecor = el.replace("<g ", `<g data-swn-layer="${layer}"${ghostAttr}${multiAttr} `);
      if (!tipParts.length) return layerDecor;
      return layerDecor.replace("</g>", `<title>${esc(tipParts.join(" - "))}</title></g>`);
    }).join("");

    const pinsHtml = (m.mapPins || []).map((p, idx) => {
      if (p.hidden) return "";
      if (hideGmOnly && p.gmOnly) return "";
      const layer = resolveItemLayer("pin", p);
      if (visibleLayers[layer] === false) return "";
      const info = PIN_TYPES[p.type] || PIN_TYPES.entry;
      const isMove = interactive && (drawTool === "pan" || drawTool === "move");
      const mSel = isMultiSel("pin", idx);
      const isSel = (isMove && selectedObj?.kind === "pin" && selectedObj.idx === idx) || mSel;
      const canClickRemove = interactive && (drawTool === "erase" || drawTool === "pin");
      const ghostAttr = (ghostPhysical && layer === "physical") ? ' data-swn-ghosted="true" opacity="0.28"' : "";
      const multiAttr = mSel ? ' data-swn-multi-selected="true"' : "";
      const pinAttrs = isMove
        ? `data-swn-kind="pin" data-swn-idx="${idx}" data-swn-layer="${layer}"${ghostAttr}${multiAttr} class="swn-mb-movable"`
        : (canClickRemove ? `data-swn-kind="pin" data-swn-idx="${idx}" data-swn-layer="${layer}"${ghostAttr}${multiAttr} class="cursor-pointer" onclick="event.stopPropagation(); SR5GMMissionBriefing.removeMapPin(${idx})"` : `data-swn-layer="${layer}"${ghostAttr}${multiAttr}`);
      const lnk = resolveLinkFn(m, p.linkRef, hideGmOnly);
      const specSum = formatItemSpecSummary("pin", p, m.mapFloors);
      const hasMeta = Boolean((p.details && p.details.trim()) || lnk || specSum);
      const tipParts = [`${p.label || info.label} (${info.label})`];
      if (layer !== "physical") tipParts.push(`[${MAP_LAYERS[layer].short}]`);
      if (specSum) tipParts.push(specSum);
      if (p.details) tipParts.push(p.details);
      if (lnk) tipParts.push(`[${lnk.badge}] ${lnk.label}`);
      if (p.gmOnly) tipParts.push("(GM ONLY)");
      const fovSvg = renderFovWedge(p, m.drawShapes);
      const layerRing = layer === "matrix"
        ? `<circle cx="${p.x}" cy="${p.y}" r="14.5" fill="none" stroke="#7AD4E6" stroke-width="1.2" stroke-opacity="0.82" stroke-dasharray="2 2" />`
        : (layer === "astral"
          ? `<circle cx="${p.x}" cy="${p.y}" r="14.5" fill="none" stroke="#C5B3FF" stroke-width="1.3" stroke-opacity="0.85" stroke-dasharray="4 2" />`
          : "");
      return `
        <g ${pinAttrs}>
          <title>${esc(tipParts.join(" - "))}</title>
          ${fovSvg}
          ${layerRing}
          ${p.gmOnly ? `<circle cx="${p.x}" cy="${p.y}" r="14" fill="none" stroke="#FFB4AB" stroke-width="1.3" stroke-dasharray="3 2" />` : ''}
          <circle cx="${p.x}" cy="${p.y}" r="11" fill="#111318" stroke="${mSel ? '#FF9100' : (isSel ? '#FFFFFF' : info.color)}" stroke-width="${isSel ? '2.6' : '2'}" />
          ${hasMeta ? `<circle cx="${p.x + 8}" cy="${p.y - 8}" r="3.2" fill="${lnk ? '#F0C06E' : '#7AD4E6'}" stroke="#111318" stroke-width="1" />` : ''}
          ${renderPinGlyphSvg(p.type, p.x, p.y, info.color)}
          <rect x="${p.x - 38}" y="${p.y + 13}" width="76" height="14" rx="4" fill="#111318" fill-opacity="0.88" />
          <text x="${p.x}" y="${p.y + 23}" text-anchor="middle" fill="${p.gmOnly ? '#FFB4AB' : '#E2E2E9'}" font-size="9" font-family="monospace">${esc(String(p.label || "").slice(0, 11))}</text>
        </g>
      `;
    }).join("");

    const cursorCls = !interactive ? "" : (drawTool === "pan" ? "cursor-default" : (drawTool === "move" ? "" : (drawTool === "erase" ? "cursor-pointer" : "cursor-crosshair")));
    const events = interactive
      ? `id="swn-mb-svg" onwheel="SR5GMMissionBriefing.onMapWheel(event)" onpointerdown="SR5GMMissionBriefing.onMapPointerDown(event)" onpointermove="SR5GMMissionBriefing.onMapPointerMove(event)" onpointerup="SR5GMMissionBriefing.onMapPointerUp(event)" onpointercancel="SR5GMMissionBriefing.onMapPointerUp(event)"`
      : "";
    const xmlns = standalone ? ' xmlns="http://www.w3.org/2000/svg"' : "";
    const vbStr = interactive ? (o.viewBoxStr || `0 0 ${BASE_W} ${BASE_H}`) : `${expBounds.x} ${expBounds.y} ${expBounds.w} ${expBounds.h}`;

    const wiringHtml = renderWiringLayer(m.wiringLinks, m, { hideGmOnly, showWiringLayer: Boolean(o.showWiringLayer) });
    const tokensHtml = renderTokensLayer(m.mapTokens, { interactive, standalone, hideGmOnly, drawTool, selectedObj, shapes: m.drawShapes });

    const svgBgStyle = standalone
      ? "background-color: #0C0E13;"
      : "background: radial-gradient(circle at 50% 48%, rgba(122,212,230,0.085) 0%, rgba(11,14,20,0.97) 72%);";

    const isBlankFloor = interactive && !standalone && (m.drawShapes || []).length === 0 && (m.mapPins || []).length === 0;
    const emptyGuideSvg = isBlankFloor ? `
      <g pointer-events="none" opacity="0.88">
        <rect x="${Math.round(BASE_W / 2 - 210)}" y="${Math.round(BASE_H / 2 - 58)}" width="420" height="116" rx="10" fill="rgba(11,14,20,0.84)" stroke="rgba(122,212,230,0.38)" stroke-width="1.2" stroke-dasharray="6 4" />
        <text x="${Math.round(BASE_W / 2)}" y="${Math.round(BASE_H / 2 - 28)}" text-anchor="middle" fill="#7AD4E6" font-size="13" font-weight="700" letter-spacing="1.2">YOUR FIRST TACTICAL MAP</text>
        <text x="${Math.round(BASE_W / 2)}" y="${Math.round(BASE_H / 2 - 4)}" text-anchor="middle" fill="#E2E2E9" font-size="11">1. Pick Room (R) or Wall (W) and drag directly on the grid</text>
        <text x="${Math.round(BASE_W / 2)}" y="${Math.round(BASE_H / 2 + 16)}" text-anchor="middle" fill="#C4C6D0" font-size="11">2. Place a Door (D) &amp; Security Pin (P) — cameras, hosts, guards</text>
        <text x="${Math.round(BASE_W / 2)}" y="${Math.round(BASE_H / 2 + 36)}" text-anchor="middle" fill="#F0C06E" font-size="11">3. Switch to 3D Holo or load a Multi-Floor Preset above</text>
      </g>
    ` : "";

    return `<svg${xmlns} viewBox="${vbStr}" data-swn-overlay-mode="${overlayMode}" class="swn-mb-svg w-full h-auto rounded-xl ${cursorCls}" ${events} style="${svgBgStyle} border: 1px solid ${interactive ? 'var(--md-primary)' : '#444750'};" role="img" aria-label="Mission Tactical Blueprint Sketch">
      ${standalone ? `<rect x="${expBounds.x}" y="${expBounds.y}" width="${expBounds.w}" height="${expBounds.h}" fill="#0C0E13" />` : ''}
      ${gridLayer}
      ${emptyGuideSvg}
      <g id="swn-mb-shapes">${shapesHtml}</g>
      ${wiringHtml}
      ${interactive ? '<g id="swn-mb-preview" style="pointer-events:none; opacity:0.85;"></g>' : ''}
      <g id="swn-mb-pins">${pinsHtml}</g>
      <g id="swn-mb-tokens">${tokensHtml}</g>
      ${interactive ? `<g id="swn-mb-handles">${renderSelectionHandles(m, { drawTool, selectedObj, scale: o.scale })}</g>` : ""}
    </svg>`;
  }

  function renderScaleBar(gridScaleMeters, zoomScale) {
    const sqM = Math.max(0.5, Number(gridScaleMeters || 1));
    const z = Math.max(0.5, Number(zoomScale || 1));
    const zPct = Math.round(z * 100);
    // Välj antal rutor som ryms snyggt (10, 5, 2 eller 1) med exakt bredd = rutor * 20 * zoom
    const pxPerSqEst = 20 * z;
    const sqCount = [10, 5, 2, 1].find(n => n * pxPerSqEst <= 320) || 1;
    const barPx = Math.round(sqCount * pxPerSqEst);
    const totalM = Math.round(sqM * sqCount * 10) / 10;
    const halfM = Math.round((totalM / 2) * 10) / 10;
    const ticks = Array.from({ length: sqCount }, (_, i) => {
      const bg = i % 2 === 0 ? "var(--md-primary, #7AD4E6)" : "rgba(122,212,230,0.22)";
      return `<span style="flex:1; height:6px; background:${bg};"></span>`;
    }).join("");
    return `
      <div data-swn-scale-bar="true" class="md-card-inner px-3 py-1.5 flex flex-wrap items-center justify-between gap-3 text-[11px] mono" role="note" aria-label="Site Map Scale Bar">
        <div class="flex items-center gap-2.5 min-w-0">
          <span id="swn-mb-scale-title" class="md-overline text-[10px] shrink-0">Scale (${sqCount} sq):</span>
          <div id="swn-mb-scale-track" style="width:${barPx}px;" class="space-y-0.5 shrink-0">
            <div id="swn-mb-scale-ticks" class="flex w-full rounded-sm overflow-hidden" style="border:1px solid var(--md-outline-variant);">${ticks}</div>
            <div class="flex items-center justify-between text-[10px] opacity-80">
              <span>0</span>
              <span id="swn-mb-scale-mid">${halfM}m</span>
              <span id="swn-mb-scale-max" class="font-bold" style="color:var(--md-primary);">${totalM}m</span>
            </div>
          </div>
        </div>
        <div class="flex items-center gap-3 shrink-0">
          <span id="swn-mb-status" class="text-[10px] opacity-85">X: &mdash; &middot; Y: &mdash;</span>
          <span class="text-[10px] opacity-75">1 sq = ${sqM}m &bull; <span id="swn-mb-scale-zoom">Zoom ${zPct}%</span></span>
        </div>
      </div>
    `;
  }

  function countLayerItems(m, hideGmOnly) {
    const counts = { physical: 0, matrix: 0, astral: 0 };
    if (!m) return counts;
    for (const sh of (m.drawShapes || [])) {
      if (sh.hidden) continue;
      if (hideGmOnly && sh.gmOnly) continue;
      const ly = resolveItemLayer("shape", sh);
      counts[ly] = (counts[ly] || 0) + 1;
    }
    for (const p of (m.mapPins || [])) {
      if (p.hidden) continue;
      if (hideGmOnly && p.gmOnly) continue;
      const ly = resolveItemLayer("pin", p);
      counts[ly] = (counts[ly] || 0) + 1;
    }
    return counts;
  }

  function renderOverlayLegend(counts, overlayMode) {
    const c = counts || { physical: 0, matrix: 0, astral: 0 };
    const modeLabel = OVERLAY_MODES[overlayMode]?.label || "All Planes";
    return `
      <div class="swn-map-legend mono" role="note" aria-label="Tactical Site Map Overlay Legend">
        <span class="swn-map-legend-title">Planes:</span>
        <span class="swn-map-legend-item">
          <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true"><rect x="1" y="1" width="14" height="10" rx="1.5" fill="#191C22" stroke="#C4C7D0" stroke-width="1.5" /></svg>
          Physical (${c.physical})
        </span>
        <span class="swn-map-legend-item">
          <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true"><rect x="1" y="1" width="14" height="10" rx="1.5" fill="rgba(122,212,230,0.16)" stroke="#7AD4E6" stroke-width="1.4" stroke-dasharray="3 1.5" /></svg>
          Matrix (${c.matrix})
        </span>
        <span class="swn-map-legend-item">
          <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true"><circle cx="8" cy="6" r="5" fill="rgba(197,179,255,0.16)" stroke="#C5B3FF" stroke-width="1.4" stroke-dasharray="4 2" /></svg>
          Astral (${c.astral})
        </span>
        <span class="swn-map-legend-note">View: <b>${esc(modeLabel)}</b></span>
      </div>
    `;
  }

  function exportPlayerHandoutHtml(m, opts) {
    if (!m) return;
    const { pay, mapKey, svgSketch } = opts || {};
    const revealedClues = (m.clues || []).filter(c => c.revealed);
    const publicCustoms = (m.customEntries || []).filter(ce => !ce.gmOnly);

    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(m.title)} // Mr. Johnson Briefing</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;background:#111318;color:#E2E2E9;max-width:780px;margin:20px auto;padding:16px;line-height:1.5}
  .card{background:#191C22;border:1px solid #444750;border-radius:14px;padding:18px;margin-bottom:14px}
  .tag{display:inline-block;background:#0B5C6E;color:#E6FAFF;border-radius:6px;padding:3px 9px;font-size:12px;font-family:monospace;font-weight:700;margin-right:6px}
  .amber{background:#6E4E00;color:#FFF4D2}
  h1{margin:6px 0 4px 0;font-size:24px} h2{margin:0 0 10px 0;font-size:15px;text-transform:uppercase;letter-spacing:.06em;color:#7AD4E6}
  ul{margin:0;padding-left:18px} li{margin-bottom:6px}
  .meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;font-family:monospace;font-size:12px}
  .box{background:#1F2229;border-radius:10px;padding:10px}
  .key-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;margin-top:12px}
  @media print{body{background:#fff;color:#111}.card,.box{background:#fff;border:1px solid #ccc}.tag{background:#eee;color:#111;border:1px solid #999}}
</style></head><body>
  <div class="card">
    <span class="tag">MR. JOHNSON RUN HANDOUT</span><span class="tag amber">${esc(m.status.toUpperCase())}</span>
    <h1>${esc(m.title)}</h1>
    <p>${esc(m.summary)}</p>
    <div class="meta">
      <div class="box"><b>Client:</b><br>${esc(m.johnson)}</div>
      <div class="box"><b>Meet:</b><br>${esc(m.meetLocation)}</div>
      <div class="box"><b>Deadline:</b><br>${esc(m.deadline)}</div>
      <div class="box"><b>Negotiated Pay:</b><br>${pay.total.toLocaleString()}&yen; / runner (${pay.upfront.toLocaleString()}&yen; upfront)</div>
    </div>
  </div>
  <div class="card">
    <h2>Objectives &amp; Sub-Goals</h2>
    <ul>${(m.objectives || []).map(o => `<li><b>[${esc(o.type)}]</b> ${esc(o.text)} <i>(${esc(o.status)})</i></li>`).join("")}</ul>
  </div>
  <div class="card">
    <h2>Known Intel &amp; Clues</h2>
    ${revealedClues.length ? `<ul>${revealedClues.map(c => `<li>${esc(c.text)}</li>`).join("")}</ul>` : '<p>No verified legwork intel attached yet.</p>'}
  </div>
  ${publicCustoms.length ? `<div class="card"><h2>Additional Briefing Dossiers</h2>${publicCustoms.map(ce => `<div class="box" style="margin-bottom:8px;"><b>${esc(ce.title)}</b><div style="margin-top:4px;">${esc(ce.body)}</div></div>`).join("")}</div>` : ''}
  <div class="card">
    <h2>Tactical Site Blueprint</h2>
    ${svgSketch}
    ${mapKey.length ? `
      <div class="key-grid">
        ${mapKey.map(e => `
          <div class="box" style="border-left:3px solid ${e.color};">
            <div><span class="tag">${esc(e.badge)}</span><b>${esc(e.title)}</b></div>
            ${e.details ? `<div style="margin-top:4px;font-size:13px;">${esc(e.details)}</div>` : ''}
            ${e.link ? `<div style="margin-top:4px;font-size:12px;color:#7AD4E6;">Linked: <b>[${esc(e.link.badge)}]</b> ${esc(e.link.label)}</div>` : ''}
          </div>
        `).join("")}
      </div>
    ` : ''}
  </div>
</body></html>`;

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    const safe = String(m.title || "Mission").replace(/[^a-z0-9_-]+/gi, "_");
    a.href = URL.createObjectURL(blob);
    a.download = `${safe}_Player_Handout.html`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return {
    BASE_W,
    BASE_H,
    DRAW_TOOLS,
    POLY_PRESETS,
    SHAPE_KINDS,
    WALL_THICKNESSES,
    DOOR_STYLES,
    ROUTE_STYLES,
    BARRIER_PRESETS,
    COVER_PRESETS,
    LOCK_TYPES,
    SENSOR_TYPES,
    MAP_LAYERS,
    OVERLAY_MODES,
    OVERLAY_PRESETS,
    DRAW_COLORS,
    PIN_TYPES,
    BLUEPRINTS,
    MULTI_FLOOR_PRESETS,
    collectLosBlockers,
    computeClippedFovPolygon,
    isPointInFog,
    renderTokensLayer,
    renderWiringLayer,
    renderPinGlyphSvg,
    buildPolygonPoints,
    computeDistanceMeters,
    formatMeasureReadout,
    formatItemSpecSummary,
    inferDefaultLayer,
    resolveItemLayer,
    countLayerItems,
    renderScaleBar,
    renderOverlayLegend,
    cloneBlueprintShapes,
    renderSelectionHandles,
    renderShapeElement,
    renderMapSvg,
    exportPlayerHandoutHtml
  };
})();