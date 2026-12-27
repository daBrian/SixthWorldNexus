// @ts-check
/**
 * SIXTH WORLD NEXUS UI - FAS 3 (3.11): TECHNOMANCER RESONANCE STUDIO & FOUNDATION MAP (DATA TRAILS / KILL CODE)
 * - Härleder Living Persona ASDF från mentala attribut + Echoes/Streams
 * - Spårar -2 Sustained Complex Form-avdrag & Fading-skada
 * - Interaktiv Foundation Run Node Map i Matrix Host Tactical Format (docs/SVG_DIAGRAM_STANDARD.md):
 *   redigerbar Paradigm, Hitchhikers, Dissonance-nivå och klickbar nodstatus (Unexplored / Cleared / Alert).
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5TechnoStudio = (function() {
  const FOUNDATION_NODES = [
    { id: "portal",  label: "Portal",       role: "Entry Gate",   shape: "octagon", x: 64,  y: 84 },
    { id: "archive", label: "Archive Node", role: "Data Vault",   shape: "hexagon", x: 210, y: 40 },
    { id: "control", label: "Control Node", role: "Host Routing", shape: "hexagon", x: 210, y: 128 },
    { id: "core",    label: "Host Core",    role: "Deep Target",  shape: "diamond", x: 356, y: 84 }
  ];

  const PARADIGM_PRESETS = [
    "Neo-Noir Metropolis",
    "Aztec Blood Jungle",
    "Victorian Clockwork Spire",
    "Zero-G Orbital Vault",
    "Medieval Citadel"
  ];

  const STATUS_CYCLE = ["unexplored", "cleared", "alert"];
  /** @type {Record<string, { stroke: string, fill: string, badge: string }>} */
  const STATUS_STYLE = {
    unexplored: { stroke: "#7AD4E6", fill: "#1F2229", badge: "OPEN" },
    cleared:    { stroke: "#7FE09E", fill: "#182820", badge: "CLEARED" },
    alert:      { stroke: "#FFB4AB", fill: "#301B1B", badge: "ALERT" }
  };

  let activeNodeId = "portal";
  let paradigm = "Neo-Noir Metropolis";
  let hitchhikers = 0;
  let dissonance = 0;
  /** @type {Record<string, string>} */
  const nodeStatus = { portal: "cleared", archive: "unexplored", control: "unexplored", core: "unexplored" };

  /** @param {any} s */
  function esc(s) {
    const w = /** @type {any} */ (window);
    if (typeof w.escHtml === "function") return w.escHtml(s);
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function rerender() {
    const w = /** @type {any} */ (window);
    if (w.AppStore && typeof w.AppStore.update === "function") {
      w.AppStore.update(() => {});
    }
  }

  /** @param {any} opts */
  function computeLivingPersona(opts) {
    const o = opts || {};
    const eb = o.echoBonus || {};
    const attack = Math.max(0, Number(o.CHA ?? 1) + Number(eb.attack ?? 0));
    const sleaze = Math.max(0, Number(o.INT ?? 1) + Number(eb.sleaze ?? 0));
    const dataProc = Math.max(0, Number(o.LOG ?? 1) + Number(eb.dataProc ?? 0));
    const firewall = Math.max(0, Number(o.WIL ?? 1) + Number(eb.firewall ?? 0));
    const deviceRating = Math.max(0, Number(o.RES ?? 0));
    const sustained = Math.max(0, Number(o.sustainedComplexForms || 0));
    return {
      attack,
      sleaze,
      dataProc,
      firewall,
      deviceRating,
      sustainedComplexForms: sustained,
      sustainingPenalty: sustained * -2
    };
  }

  /** @param {string} nodeId */
  function selectNode(nodeId) {
    if (FOUNDATION_NODES.some(n => n.id === nodeId)) {
      activeNodeId = nodeId;
      rerender();
    }
  }

  /** @param {string} nodeId */
  function cycleNodeStatus(nodeId) {
    if (!FOUNDATION_NODES.some(n => n.id === nodeId)) return;
    const cur = nodeStatus[nodeId] || "unexplored";
    const next = STATUS_CYCLE[(STATUS_CYCLE.indexOf(cur) + 1) % STATUS_CYCLE.length];
    nodeStatus[nodeId] = next;
    activeNodeId = nodeId;
    rerender();
  }

  /** @param {string} val */
  function setParadigm(val) {
    const clean = String(val ?? "").trim();
    paradigm = clean || "Neo-Noir Metropolis";
    rerender();
  }

  /** @param {number} delta */
  function modHitchhikers(delta) {
    hitchhikers = Math.max(0, Math.min(6, hitchhikers + Number(delta || 0)));
    rerender();
  }

  /** @param {number} delta */
  function modDissonance(delta) {
    dissonance = Math.max(0, Math.min(6, dissonance + Number(delta || 0)));
    rerender();
  }

  /**
   * Renderar semantisk polygonform i Matrix Host Tactical Format för en Foundation-nod.
   * @param {{ shape: string }} n
   * @param {string} stroke
   * @param {string} fill
   * @param {boolean} isSel
   */
  function renderNodePolygon(n, stroke, fill, isSel) {
    const sw = isSel ? "2.4" : "1.5";
    const w = 96;
    const h = 42;
    const hw = w / 2;
    const hh = h / 2;
    if (n.shape === "octagon") {
      const c = 8;
      return `<polygon points="${-hw + c},${-hh} ${hw - c},${-hh} ${hw},${-hh + c} ${hw},${hh - c} ${hw - c},${hh} ${-hw + c},${hh} ${-hw},${hh - c} ${-hw},${-hh + c}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
    }
    if (n.shape === "diamond") {
      return `<polygon points="0,${-hh - 4} ${hw + 4},0 0,${hh + 4} ${-hw - 4},0" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
    }
    const ch = 10;
    return `<polygon points="${-hw + ch},${-hh} ${hw - ch},${-hh} ${hw},0 ${hw - ch},${hh} ${-hw + ch},${hh} ${-hw},0" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
  }

  function renderFoundationMap() {
    const edges = [
      { from: FOUNDATION_NODES[0], to: FOUNDATION_NODES[1] },
      { from: FOUNDATION_NODES[0], to: FOUNDATION_NODES[2] },
      { from: FOUNDATION_NODES[1], to: FOUNDATION_NODES[3] },
      { from: FOUNDATION_NODES[2], to: FOUNDATION_NODES[3] }
    ];

    const cablesSvg = edges.map(({ from, to }) => {
      const x1 = from.x + 48;
      const y1 = from.y;
      const x2 = to.x - 48;
      const y2 = to.y;
      const midX = Math.round((x1 + x2) / 2);
      const st = nodeStatus[to.id] || "unexplored";
      const col = (STATUS_STYLE[st] || STATUS_STYLE.unexplored).stroke;
      return `
        <path d="M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}" fill="none" stroke="${col}" stroke-width="1.6" stroke-dasharray="${st === "cleared" ? "none" : "5 3"}" opacity="0.85" />
        <circle cx="${x1}" cy="${y1}" r="2.4" fill="${col}" />
        <circle cx="${x2}" cy="${y2}" r="2.4" fill="${col}" />
      `;
    }).join("");

    const nodesSvg = FOUNDATION_NODES.map(n => {
      const isSel = activeNodeId === n.id;
      const st = nodeStatus[n.id] || "unexplored";
      const sty = STATUS_STYLE[st] || STATUS_STYLE.unexplored;
      return `
        <g transform="translate(${n.x}, ${n.y})" style="cursor:pointer" onclick="SR5TechnoStudio.selectNode('${n.id}')">
          ${renderNodePolygon(n, isSel ? "#F6A65B" : sty.stroke, sty.fill, isSel)}
          <text x="0" y="-4" text-anchor="middle" fill="#FFFFFF" font-size="9" font-family="monospace" font-weight="700">${esc(n.label)}</text>
          <text x="0" y="9" text-anchor="middle" fill="${sty.stroke}" font-size="7.5" font-family="monospace">${esc(sty.badge)}</text>
        </g>
      `;
    }).join("");

    return `
      <svg viewBox="0 0 420 168" width="100%" height="168" role="img" aria-label="Foundation Run Node Map" class="w-full rounded" style="max-width:460px; background:#0D1118; border:1px solid var(--md-outline-variant);">
        <defs>
          <pattern id="swn-foundation-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(122,212,230,0.09)" stroke-width="1" />
          </pattern>
        </defs>
        <rect width="420" height="168" fill="url(#swn-foundation-grid)" />
        ${cablesSvg}
        ${nodesSvg}
      </svg>
    `;
  }

  /** @param {any} state @param {any} sheet */
  function renderPanel(state, sheet) {
    const res = Number(sheet?.attrs?.RES?.total || 0);
    if (res <= 0 && !sheet?.matrix?.isTechnomancer) return "";
    const lp = computeLivingPersona({
      CHA: sheet?.attrs?.CHA?.total || 3,
      INT: sheet?.attrs?.INT?.total || 3,
      LOG: sheet?.attrs?.LOG?.total || 3,
      WIL: sheet?.attrs?.WIL?.total || 3,
      RES: res ?? 0,
      sustainedComplexForms: Number(state?.sustainedComplexForms || 0)
    });
    const selNode = FOUNDATION_NODES.find(n => n.id === activeNodeId) || FOUNDATION_NODES[0];
    const selStatus = nodeStatus[selNode.id] || "unexplored";

    return `
      <div class="md-card-inner p-3 space-y-2.5 text-xs mono">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="md-overline">Technomancer Resonance Studio &amp; Foundation Map</span>
          <span class="md-badge-tertiary px-2 py-0.5 font-bold">LP ${lp.attack}/${lp.sleaze}/${lp.dataProc}/${lp.firewall} | DR ${lp.deviceRating}</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
          <label class="flex flex-col gap-0.5">
            <span class="text-[10px] opacity-70 uppercase">Host Paradigm</span>
            <input type="text" list="swn-paradigm-presets" value="${esc(paradigm)}" onchange="SR5TechnoStudio.setParadigm(this.value)" class="md-input py-1 px-2 text-xs" placeholder="Paradigm..." />
            <datalist id="swn-paradigm-presets">
              ${PARADIGM_PRESETS.map(p => `<option value="${esc(p)}"></option>`).join("")}
            </datalist>
          </label>
          <div class="flex items-center justify-between gap-1 px-2 py-1 rounded" style="background:var(--md-surface-container-low); border:1px solid var(--md-outline-variant);">
            <span class="text-[10px] opacity-75">Hitchhikers</span>
            <div class="flex items-center gap-1">
              <button type="button" onclick="SR5TechnoStudio.modHitchhikers(-1)" class="md-btn-outlined py-0 px-1.5 text-[11px]" aria-label="Remove hitchhiker">&minus;</button>
              <strong class="px-1">${hitchhikers}</strong>
              <button type="button" onclick="SR5TechnoStudio.modHitchhikers(1)" class="md-btn-outlined py-0 px-1.5 text-[11px]" aria-label="Add hitchhiker">+</button>
            </div>
          </div>
          <div class="flex items-center justify-between gap-1 px-2 py-1 rounded" style="background:var(--md-surface-container-low); border:1px solid var(--md-outline-variant);">
            <span class="text-[10px] opacity-75">Dissonance</span>
            <div class="flex items-center gap-1">
              <button type="button" onclick="SR5TechnoStudio.modDissonance(-1)" class="md-btn-outlined py-0 px-1.5 text-[11px]" aria-label="Decrease dissonance">&minus;</button>
              <strong class="px-1">${dissonance}</strong>
              <button type="button" onclick="SR5TechnoStudio.modDissonance(1)" class="md-btn-outlined py-0 px-1.5 text-[11px]" aria-label="Increase dissonance">+</button>
            </div>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span>Selected: <b>${esc(selNode.label)}</b> (${esc(selNode.role)}) | Sustaining: <b>${lp.sustainingPenalty}d6</b></span>
          <button type="button" onclick="SR5TechnoStudio.cycleNodeStatus('${selNode.id}')" class="md-btn-tonal py-0.5 px-2 text-[10px]">Status: ${esc(selStatus.toUpperCase())} (Cycle)</button>
        </div>

        <div class="flex justify-center">${renderFoundationMap()}</div>

        <div class="swn-map-legend">
          <span class="swn-map-legend-item"><span class="swn-map-legend-swatch" style="background:#7AD4E6;"></span>Open Node</span>
          <span class="swn-map-legend-item"><span class="swn-map-legend-swatch" style="background:#7FE09E;"></span>Cleared</span>
          <span class="swn-map-legend-item"><span class="swn-map-legend-swatch" style="background:#FFB4AB;"></span>Alert / IC</span>
          <span class="swn-map-legend-item"><span class="swn-map-legend-swatch" style="background:#F6A65B;"></span>Selected</span>
        </div>
      </div>
    `;
  }

  return {
    FOUNDATION_NODES,
    computeLivingPersona,
    selectNode,
    cycleNodeStatus,
    setParadigm,
    modHitchhikers,
    modDissonance,
    renderFoundationMap,
    renderPanel
  };
})();
