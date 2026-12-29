/**
 * SIXTH WORLD NEXUS UI - MATRIX HOST ORTHOGONAL MINDMAP RENDERER
 * Pure stateless SVG mindmap layout, topological sorting, orthogonal cables & 5px arc bridges.
 * Exposed globally on window.SR5HostMindmap (loaded before ui/gm_host_builder.js).
 */
window.SR5HostMindmap = (function() {
  const OFFSET_STORAGE_KEY = "swn_host_mindmap_offsets_v1";
  const lastRenderCtx = new Map();
  let savedOffsets = {};
  try {
    const raw = localStorage.getItem(OFFSET_STORAGE_KEY);
    if (raw) savedOffsets = JSON.parse(raw) || {};
  } catch (_) {}

  function saveOffsets() {
    try { localStorage.setItem(OFFSET_STORAGE_KEY, JSON.stringify(savedOffsets)); } catch (_) {}
  }

  function getNodeOffset(hostKey, nid) {
    const entry = savedOffsets[hostKey] && savedOffsets[hostKey][nid];
    if (!entry) return { dx: 0, dy: 0 };
    return {
      dx: Number.isFinite(Number(entry.dx)) ? Math.round(Number(entry.dx)) : 0,
      dy: Number.isFinite(Number(entry.dy)) ? Math.round(Number(entry.dy)) : 0
    };
  }

  function refreshViewportLive(canvasId, hostKey) {
    const ctx = lastRenderCtx.get(hostKey);
    const vp = document.getElementById(`${canvasId}-vp`);
    if (!ctx || !vp) return;
    const built = buildInnerSvg(ctx.h, ctx.opts, hostKey);
    vp.innerHTML = built.innerSvg;
  }

  function resetLayout(hostKey) {
    if (hostKey && savedOffsets[hostKey]) delete savedOffsets[hostKey];
    else if (!hostKey) savedOffsets = {};
    saveOffsets();
    if (hostKey) refreshViewportLive("swn-host-mindmap", hostKey);
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function bindHostNodeDrag(canvasId, hostKey) {
    const stage = document.getElementById(`${canvasId}-stage`);
    const svg = document.getElementById(canvasId);
    const vp = document.getElementById(`${canvasId}-vp`);
    if (!stage || !svg || !vp) return;

    if (stage.dataset.hostDragBound === "1") return;
    stage.dataset.hostDragBound = "1";

    let drag = null;
    let dragRaf = 0;
    const toWorld = (ev) => {
      const ctm = vp.getScreenCTM?.();
      if (!ctm || typeof svg.createSVGPoint !== "function") return { x: 0, y: 0 };
      const pt = svg.createSVGPoint();
      pt.x = ev.clientX;
      pt.y = ev.clientY;
      const wpt = pt.matrixTransform(ctm.inverse());
      return { x: wpt.x, y: wpt.y };
    };

    stage.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 && ev.pointerType === "mouse") return;
      const nodeEl = ev.target?.closest ? ev.target.closest("[data-swn-node]") : null;
      if (!nodeEl) return;
      const nid = nodeEl.getAttribute("data-swn-node");
      const activeHostKey = stage.dataset.hostKey || hostKey;
      if (!nid) return;
      ev.stopPropagation();
      const start = toWorld(ev);
      const cur = getNodeOffset(activeHostKey, nid);
      drag = {
        nid, hostKey: activeHostKey, pointerId: ev.pointerId,
        startX: start.x, startY: start.y,
        origDx: cur.dx, origDy: cur.dy,
        moved: false,
        captured: false
      };
    }, true);

    stage.addEventListener("pointermove", (ev) => {
      if (!drag || ev.pointerId !== drag.pointerId) return;
      const pos = toWorld(ev);
      const ddx = pos.x - drag.startX;
      const ddy = pos.y - drag.startY;
      if (!drag.moved && (Math.abs(ddx) > 4 || Math.abs(ddy) > 4)) {
        drag.moved = true;
        if (!drag.captured) {
          drag.captured = true;
          try { stage.setPointerCapture(ev.pointerId); } catch (_) {}
        }
      }
      if (!drag.moved) return;
      ev.stopPropagation();
      ev.preventDefault();
      const tx = Math.round(Math.max(-420, Math.min(420, drag.origDx + ddx)));
      const ty = Math.round(Math.max(-320, Math.min(320, drag.origDy + ddy)));
      if (!savedOffsets[drag.hostKey]) savedOffsets[drag.hostKey] = {};
      savedOffsets[drag.hostKey][drag.nid] = { dx: tx, dy: ty };
      const activeKey = drag.hostKey;
      if (!dragRaf) {
        dragRaf = requestAnimationFrame(() => {
          dragRaf = 0;
          refreshViewportLive(canvasId, activeKey);
        });
      }
    }, true);

    const endDrag = (ev) => {
      if (!drag || ev.pointerId !== drag.pointerId) return;
      if (dragRaf) { cancelAnimationFrame(dragRaf); dragRaf = 0; }
      try { stage.releasePointerCapture(ev.pointerId); } catch (_) {}
      if (drag.moved) {
        ev.stopPropagation();
        refreshViewportLive(canvasId, drag.hostKey);
        const suppressClick = (ce) => { ce.stopPropagation(); ce.preventDefault(); };
        stage.addEventListener("click", suppressClick, { capture: true, once: true });
        setTimeout(() => stage.removeEventListener("click", suppressClick, { capture: true }), 100);
        saveOffsets();
      }
      drag = null;
    };
    stage.addEventListener("pointerup", endDrag, true);
    stage.addEventListener("pointercancel", endDrag, true);
  }

  const esc = (s) => (window.escHtml
    ? window.escHtml(s)
    : String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;"));

  function renderNodeLegend(hasPans) {
    return `
      <div class="swn-map-legend mono">
        <span class="swn-map-legend-title">Legend:</span>
        <span class="swn-map-legend-item"><svg width="15" height="15" viewBox="0 0 16 16"><polygon points="5,1 11,1 15,5 15,11 11,15 5,15 1,11 1,5" fill="#0B5C6E" stroke="#7AD4E6" stroke-width="1.4"/></svg><span>Host Core</span></span>
        <span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><polygon points="4,1 14,1 17,7 14,13 4,13 1,7" fill="#292D36" stroke="#7AD4E6" stroke-width="1.4"/></svg><span>Subsystem</span></span>
        <span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><rect x="1" y="2" width="16" height="10" rx="3" fill="#1F2229" stroke="#B4CBD6" stroke-width="1.4"/></svg><span>Slaved Device</span></span>
        <span class="swn-map-legend-item"><svg width="15" height="15" viewBox="0 0 16 16"><polygon points="2,1 11,1 14,4 14,15 2,15" fill="#1F2229" stroke="#F0C06E" stroke-width="1.4"/></svg><span>Paydata File</span></span>
        <span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><polygon points="9,1 17,7 9,13 1,7" fill="#292D36" stroke="#FFB4AB" stroke-width="1.4"/></svg><span>IC Queue</span></span>
        <span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><polygon points="4,2 17,2 14,12 1,12" fill="#004E5C" stroke="#7AD4E6" stroke-width="1.4"/></svg><span>Sub-Host</span></span>
        ${hasPans ? `<span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><rect x="1" y="1" width="16" height="12" rx="2" fill="#151821" stroke="#6EE7B7" stroke-width="1.4" stroke-dasharray="3 2"/></svg><span>Actor PAN</span></span>` : ""}
        <span class="swn-map-legend-item"><svg width="19" height="10" viewBox="0 0 20 10"><line x1="1" y1="5" x2="19" y2="5" stroke="#F0C06E" stroke-width="2" stroke-dasharray="4 2"/><circle cx="17" cy="5" r="2.2" fill="#F0C06E"/></svg><span>MARK Tether</span></span>
      </div>
    `;
  }

  function buildInnerSvg(h, opts, hostKey) {
    const o = opts || {};
    const hosts = Array.isArray(o.hosts) ? o.hosts : [];
    const selectedNode = o.selectedNode || null;
    const interactive = o.interactive !== false;
    const snap = o.meshSnapshot || null;
    const off = (nid) => getNodeOffset(hostKey, nid);

    // Använd filtrerade snapshot-listor om meshSnapshot finns (fail-closed för Player POV)
    const subs   = snap ? (snap.host.subsystems || []) : (h.subsystems || []).map((s, origIdx) => ({ ...s, origIdx, nodeId: `sub_${origIdx}`, marks: 0, silent: false, spotted: false }));
    const devs   = snap ? (snap.host.slavedDevices || []) : (h.slavedDevices || []).map((d, origIdx) => ({ ...d, origIdx, nodeId: `dev_${origIdx}`, dr: d.rating || 3, marks: 0, silent: false, spotted: false }));
    const files  = snap ? (snap.host.paydataFiles || []) : (h.paydataFiles || []).map((f, origIdx) => ({ ...f, origIdx, nodeId: `file_${origIdx}`, marks: 0, silent: false, spotted: false }));
    const ics    = snap
      ? (snap.host.icQueue || [])
      : (h.icQueue || []).map((ic, origIdx) => ({ name: String(ic), origIdx, nodeId: `ic_${origIdx}`, marks: 0, silent: false, spotted: false }));
    const pans   = snap && Array.isArray(snap.pans) ? snap.pans : [];
    const markLinks = snap && Array.isArray(snap.markLinks) ? snap.markLinks : [];
    const coreMarks = snap ? Number(snap.host.coreMarks || 0) : 0;
    const coreSilent = snap ? Boolean(snap.host.coreSilent) : false;
    const isPlayerPov = snap?.mode === "player";

    const linked = (h.linkedHostIds || []).map(id => hosts.find(x => x.id === id)).filter(Boolean);
    const hasMarkedSlave = devs.some(d => d.status === "Marked" || (d.marks || 0) > 0);
    const nodeCenters = new Map();

    const trim = (s, n) => {
      const str = String(s || "");
      return str.length > n ? str.slice(0, n - 1) + "\u2026" : str;
    };
    const statusColor = (st) => st === "Online" ? "#7AD4E6" : (st === "Marked" ? "#F0C06E" : "#FFB4AB");
    const renderMicroBadge = (x, y, txt, bg, fg, borderCol) => {
      const w = Math.max(22, Math.round(txt.length * 5.6 + 8));
      return `<g><rect x="${x}" y="${y}" width="${w}" height="12" rx="3" fill="${bg}" stroke="${borderCol || fg}" stroke-width="0.9" /><text x="${x + w / 2}" y="${y + 8.8}" text-anchor="middle" fill="${fg}" font-size="7.8" font-family="monospace" font-weight="bold">${esc(txt)}</text></g>`;
    };

    const subOrderMap = new Map(subs.map((s, idx) => [s.id, idx]));
    const midSubIdx = Math.ceil(subs.length / 2);

    const orderedDevs = devs.map((d) => ({ d, origIdx: d.origIdx })).sort((a, b) => {
      const ia = subOrderMap.has(a.d.subsystemId) ? subOrderMap.get(a.d.subsystemId) : -1;
      const ib = subOrderMap.has(b.d.subsystemId) ? subOrderMap.get(b.d.subsystemId) : -1;
      return ia - ib || a.origIdx - b.origIdx;
    });

    const fileTier = (f) => {
      if (!subOrderMap.has(f.subsystemId)) return 1;
      return subOrderMap.get(f.subsystemId) < midSubIdx ? 0 : 2;
    };
    const orderedFiles = files.map((f) => ({ f, origIdx: f.origIdx })).sort((a, b) => {
      const ta = fileTier(a.f), tb = fileTier(b.f);
      if (ta !== tb) return ta - tb;
      const ia = subOrderMap.has(a.f.subsystemId) ? subOrderMap.get(a.f.subsystemId) : 0;
      const ib = subOrderMap.has(b.f.subsystemId) ? subOrderMap.get(b.f.subsystemId) : 0;
      return ia - ib || a.origIdx - b.origIdx;
    });

    const coreDirectDevCount = orderedDevs.filter(x => !subOrderMap.has(x.d.subsystemId)).length;
    const upperSubFileCount  = orderedFiles.filter(x => fileTier(x.f) === 0).length;
    const lowerSubFileCount  = orderedFiles.filter(x => fileTier(x.f) === 2).length;
    const coreFileCount      = orderedFiles.filter(x => fileTier(x.f) === 1).length;

    const devX = 16, devW = 192;
    const leftGapW = Math.max(46, 20 + orderedDevs.length * 8);
    const subX = devX + devW + leftGapW, subW = 160;
    const midLeftGapW = Math.max(58, 26 + (subs.length + upperSubFileCount + lowerSubFileCount) * 8);
    const baseCoreX = subX + subW + midLeftGapW, coreW = 176, coreH = 108;
    const midRightGapW = Math.max(66, 26 + orderedFiles.length * 9);
    const fileX = baseCoreX + coreW + midRightGapW, fileW = 246;

    const topLanesCount = coreDirectDevCount + upperSubFileCount;
    const topCorridorH = Math.max(38, 22 + topLanesCount * 11);
    const lowerCorridorH = lowerSubFileCount > 0 ? (18 + lowerSubFileCount * 11) : 0;

    const rowCount = Math.max(3, subs.length, orderedDevs.length, orderedFiles.length);
    const contentTopY = topCorridorH + 26;
    const bandH = Math.max(185, rowCount * 46);
    const baseCoreY = Math.round(contentTopY + bandH / 2 - coreH / 2);

    const coreOff = off("core");
    const coreX = baseCoreX + coreOff.dx;
    const coreY = baseCoreY + coreOff.dy;
    const coreCx = coreX + coreW / 2;
    const coreCy = coreY + coreH / 2;
    nodeCenters.set("core", { x: coreCx, y: coreCy, left: coreX, right: coreX + coreW, top: coreY, bottom: coreY + coreH });

    const lowerCorridorTop = contentTopY + bandH + 12;
    const hasBottomRow = ics.length > 0 || linked.length > 0;
    const bottomY = lowerCorridorTop + lowerCorridorH + 46;
    const hostWanEndY = hasBottomRow ? (bottomY + 56) : (lowerCorridorTop + lowerCorridorH + 24);

    // Beräkna yta för Actor PAN-kluster under Host WAN
    const panCols = 3;
    const panBoxW = 290;
    const panGapX = 18;
    const panGapY = 18;
    const panTopY = hostWanEndY + 26;
    let panMaxY = hostWanEndY;
    let panMaxX = 0;

    const icAreaEnd = ics.length > 0 ? (20 + ics.length * 116) : 0;
    const linkStartX = Math.max(baseCoreX + coreW + 16, icAreaEnd + 28);
    const linkAreaEnd = linked.length > 0 ? (linkStartX + linked.length * 162 + 16) : 0;

    const cables = [];
    let cableSeq = 0;
    function addCable(pts, style) {
      const segs = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
        if (x1 === x2 && y1 === y2) continue;
        segs.push({ x1, y1, x2, y2, orient: y1 === y2 ? "H" : "V" });
      }
      cables.push({ id: ++cableSeq, pts, segs, style });
    }

    const subAnchors = {};
    const subSpacing = Math.max(48, Math.floor(bandH / Math.max(1, subs.length)));
    subs.forEach((s, i) => {
      const so = off(`sub_${s.origIdx}`);
      const x = subX + so.dx;
      const y = contentTopY + i * subSpacing + so.dy;
      subAnchors[s.id] = { x, y, cy: y + 17, dx: so.dx, dy: so.dy, s, idx: s.origIdx };
      nodeCenters.set(`sub_${s.origIdx}`, { x: x + subW / 2, y: y + 17, left: x, right: x + subW, top: y, bottom: y + 34 });
    });

    const subNodesSvg = subs.map((s) => {
      const a = subAnchors[s.id];
      const origIdx = s.origIdx;
      const isSel = selectedNode?.type === "sub" && selectedNode.idx === origIdx;
      const hasMarkedChild = devs.some(d => d.subsystemId === s.id && (d.status === "Marked" || (d.marks || 0) > 0));
      const col = (s.marks > 0 || hasMarkedChild) ? "#F0C06E" : (s.silent ? "#C5B3FF" : statusColor(s.status));
      const secTag = s.linkedSec ? ` [${s.linkedSec.slice(0, 4).toUpperCase()}]` : "";
      const dmgTag = s.matrixDmg > 0 ? ` !${s.matrixDmg}` : "";
      const hBox = 34;
      const sx = a.x;
      const pts = `${sx + 12},${a.y} ${sx + subW - 12},${a.y} ${sx + subW},${a.cy} ${sx + subW - 12},${a.y + hBox} ${sx + 12},${a.y + hBox} ${sx},${a.cy}`;
      const posIdx = subOrderMap.get(s.id) ?? 0;
      const targetY = coreCy + (posIdx - (subs.length - 1) / 2) * Math.min(16, Math.floor(64 / Math.max(1, subs.length)));
      const laneX = (a.dx === 0 && coreOff.dx === 0)
        ? (coreX - 14 - (subs.length - 1 - posIdx) * 8)
        : Math.round((sx + subW + coreX) / 2);
      addCable(
        [[sx + subW, a.cy], [laneX, a.cy], [laneX, targetY], [coreX, targetY]],
        { stroke: col, opacity: (isSel || hasMarkedChild || s.marks > 0) ? "1" : "0.78", width: (isSel || hasMarkedChild || s.marks > 0) ? "2.4" : "1.6", dash: s.silent ? "4 3" : "" }
      );
      const clickAttr = interactive ? ` onclick="SR5GMHostBuilder.selectNode('sub', ${origIdx})"` : "";
      return `
        <g data-swn-node="sub_${origIdx}" class="${interactive ? 'cursor-pointer ' : ''}${isSel ? 'is-selected' : ''}" style="touch-action: none;"${clickAttr}>
          <polygon points="${pts}" fill="${isSel ? '#0B5C6E' : '#292D36'}" stroke="${isSel ? '#FFFFFF' : col}" stroke-width="${isSel ? '2.2' : '1.5'}" ${s.silent ? 'stroke-dasharray="4 2"' : ''} />
          <text x="${sx + subW / 2}" y="${a.y + 15}" text-anchor="middle" fill="#FFFFFF" font-size="10" font-family="JetBrains Mono, monospace" font-weight="bold">${esc(trim(s.name, 16))}</text>
          <text x="${sx + subW / 2}" y="${a.y + 27}" text-anchor="middle" fill="${col}" font-size="8.6" font-family="monospace">${esc(s.status.toUpperCase())}${esc(secTag)}${esc(dmgTag)}</text>
          ${s.marks > 0 ? renderMicroBadge(sx + subW - 26, a.y - 7, `M${s.marks}`, "#422E00", "#FFE09E", "#F0C06E") : ""}
          ${s.silent ? renderMicroBadge(sx + 6, a.y - 7, s.spotted ? "SIL/SPOT" : "SILENT", "#2B1E4A", "#DFD2FF", "#C5B3FF") : ""}
        </g>
      `;
    }).join("");

    let coreDevLane = 0;
    const devNodesSvg = orderedDevs.map(({ d, origIdx }, pos) => {
      const doff = off(`dev_${origIdx}`);
      const dx0 = devX + doff.dx;
      const y = contentTopY + pos * 44 + doff.dy;
      const cy = y + 15;
      const isSel = selectedNode?.type === "dev" && selectedNode.idx === origIdx;
      const col = (d.marks > 0) ? "#F0C06E" : (d.silent ? "#C5B3FF" : statusColor(d.status));
      nodeCenters.set(`dev_${origIdx}`, { x: dx0 + devW / 2, y: cy, left: dx0, right: dx0 + devW, top: y, bottom: y + 30 });
      const tgtSub = subAnchors[d.subsystemId];
      if (tgtSub) {
        const busX = (doff.dx === 0 && tgtSub.dx === 0)
          ? (devX + devW + 12 + pos * 8)
          : Math.round((dx0 + devW + tgtSub.x) / 2);
        addCable(
          [[dx0 + devW, cy], [busX, cy], [busX, tgtSub.cy], [tgtSub.x, tgtSub.cy]],
          { stroke: col, opacity: (isSel || d.status === "Marked" || d.marks > 0) ? "1" : "0.75", width: (d.status === "Marked" || d.marks > 0) ? "2.4" : "1.5", dash: "5 3" }
        );
      } else {
        const busX = dx0 + devW + 12 + pos * 8;
        const laneY = Math.min(16 + coreDevLane * 11, cy - 12, coreY - 12);
        const entryX = coreX + 26 + coreDevLane * 12;
        coreDevLane++;
        addCable(
          [[dx0 + devW, cy], [busX, cy], [busX, laneY], [entryX, laneY], [entryX, coreY]],
          { stroke: col, opacity: (isSel || d.status === "Marked" || d.marks > 0) ? "1" : "0.75", width: (d.status === "Marked" || d.marks > 0) ? "2.4" : "1.5", dash: "5 3" }
        );
      }
      const clickAttr = interactive ? ` onclick="SR5GMHostBuilder.selectNode('dev', ${origIdx})"` : "";
      const drVal = Number(d.dr || d.rating || 3);
      return `
        <g data-swn-node="dev_${origIdx}" class="${interactive ? 'cursor-pointer ' : ''}${isSel ? 'is-selected' : ''}" style="touch-action: none;"${clickAttr}>
          <rect x="${dx0}" y="${y}" width="${devW}" height="30" rx="7" fill="${isSel ? '#0B5C6E' : '#1F2229'}" stroke="${isSel ? '#FFFFFF' : col}" stroke-width="${isSel ? '2.2' : '1.3'}" ${d.silent ? 'stroke-dasharray="4 2"' : ''} />
          <text x="${dx0 + 8}" y="${y + 19}" fill="#E2E2E9" font-size="9.8" font-family="monospace">${esc(trim(d.name, 18))}${d.matrixDmg > 0 ? ' !' + d.matrixDmg : ''}</text>
          ${renderMicroBadge(dx0 + devW - 34, y + 9, `DR${drVal}`, "#14242D", "#9CE4F5", "#438799")}
          ${d.marks > 0 ? renderMicroBadge(dx0 + devW - 26, y - 7, `M${d.marks}`, "#422E00", "#FFE09E", "#F0C06E") : ""}
          ${d.silent ? renderMicroBadge(dx0 + 6, y - 7, d.spotted ? "SIL/SPOT" : "SILENT", "#2B1E4A", "#DFD2FF", "#C5B3FF") : ""}
        </g>
      `;
    }).join("");

    let upperLane = 0;
    let lowerLane = 0;
    let coreFileLane = 0;
    const fileNodesSvg = orderedFiles.map(({ f, origIdx }, pos) => {
      const foff = off(`file_${origIdx}`);
      const fx0 = fileX + foff.dx;
      const y = contentTopY + pos * 44 + foff.dy;
      const cy = y + 15;
      const hBox = 30;
      const isSel = selectedNode?.type === "file" && selectedNode.idx === origIdx;
      const col = f.silent ? "#C5B3FF" : (f.status === "Stolen" ? "#FFB4AB" : (f.dataBomb > 0 ? "#FFB4AB" : "#F0C06E"));
      nodeCenters.set(`file_${origIdx}`, { x: fx0 + fileW / 2, y: cy, left: fx0, right: fx0 + fileW, top: y, bottom: y + hBox });
      const tgtSub = subAnchors[f.subsystemId];
      const tier = fileTier(f);

      if (tgtSub && tier === 0) {
        const laneY = 16 + (coreDirectDevCount + upperLane) * 11;
        const leftUpX = tgtSub.x + subW + 10 + upperLane * 8;
        const rightDropX = fx0 - 14 - upperLane * 9;
        upperLane++;
        addCable(
          [[tgtSub.x + subW, tgtSub.cy], [leftUpX, tgtSub.cy], [leftUpX, laneY], [rightDropX, laneY], [rightDropX, cy], [fx0, cy]],
          { stroke: col, opacity: isSel ? "1" : "0.78", width: isSel ? "2.2" : "1.5", dash: "" }
        );
      } else if (tgtSub && tier === 2) {
        const laneY = lowerCorridorTop + 8 + lowerLane * 11;
        const leftDnX = tgtSub.x + subW + 10 + (upperSubFileCount + lowerLane) * 8;
        const rightUpX = fx0 - 14 - (upperSubFileCount + coreFileCount + lowerLane) * 9;
        lowerLane++;
        addCable(
          [[tgtSub.x + subW, tgtSub.cy], [leftDnX, tgtSub.cy], [leftDnX, laneY], [rightUpX, laneY], [rightUpX, cy], [fx0, cy]],
          { stroke: col, opacity: isSel ? "1" : "0.78", width: isSel ? "2.2" : "1.5", dash: "" }
        );
      } else {
        const startY = coreCy + (coreFileLane - (coreFileCount - 1) / 2) * Math.min(16, Math.floor(60 / Math.max(1, coreFileCount)));
        const midX = (foff.dx === 0 && coreOff.dx === 0)
          ? (coreX + coreW + 16 + coreFileLane * 9)
          : Math.round((coreX + coreW + fx0) / 2);
        coreFileLane++;
        addCable(
          [[coreX + coreW, startY], [midX, startY], [midX, cy], [fx0, cy]],
          { stroke: col, opacity: isSel ? "1" : "0.78", width: isSel ? "2.2" : "1.5", dash: "" }
        );
      }

      const pts = `${fx0},${y} ${fx0 + fileW - 11},${y} ${fx0 + fileW},${y + 11} ${fx0 + fileW},${y + hBox} ${fx0},${y + hBox}`;
      const fold = `M ${fx0 + fileW - 11} ${y} V ${y + 11} H ${fx0 + fileW}`;
      const clickAttr = interactive ? ` onclick="SR5GMHostBuilder.selectNode('file', ${origIdx})"` : "";
      return `
        <g data-swn-node="file_${origIdx}" class="${interactive ? 'cursor-pointer ' : ''}${isSel ? 'is-selected' : ''}" style="touch-action: none;"${clickAttr}>
          <polygon points="${pts}" fill="${isSel ? '#5C4200' : '#1F2229'}" stroke="${isSel ? '#FFFFFF' : col}" stroke-width="${isSel ? '2.2' : '1.4'}" ${f.silent ? 'stroke-dasharray="4 2"' : ''} />
          <path d="${fold}" fill="none" stroke="${col}" stroke-width="1.2" />
          <text x="${fx0 + 10}" y="${y + 19}" fill="#E2E2E9" font-size="10" font-family="monospace">${esc(trim(f.name, 22))}${f.dataBomb > 0 ? ' [B' + f.dataBomb + ']' : ''}</text>
          ${f.marks > 0 ? renderMicroBadge(fx0 + fileW - 36, y - 7, `M${f.marks}`, "#422E00", "#FFE09E", "#F0C06E") : ""}
          ${f.silent ? renderMicroBadge(fx0 + 6, y - 7, f.spotted ? "SIL/SPOT" : "SILENT", "#2B1E4A", "#DFD2FF", "#C5B3FF") : ""}
        </g>
      `;
    }).join("");

    const icBusY = bottomY - 18;
    const icTrunkX = coreCx - 26;
    let icNodesSvg = "";
    if (ics.length > 0) {
      const icGeom = ics.map((icObj, i) => {
        const io = off(`ic_${icObj.origIdx}`);
        const x = 20 + i * 116 + io.dx, y = bottomY + io.dy, w = 108, hBox = 32;
        nodeCenters.set(`ic_${icObj.origIdx}`, { x: x + w / 2, y: y + hBox / 2, left: x, right: x + w, top: y, bottom: y + hBox });
        return { icObj, i, x, y, w, hBox, cx: x + w / 2, cy: y + hBox / 2 };
      });
      const busMinX = Math.min(icTrunkX, ...icGeom.map(g => g.cx));
      const busMaxX = Math.max(icTrunkX, ...icGeom.map(g => g.cx));
      addCable([[icTrunkX, coreY + coreH], [icTrunkX, icBusY]], { stroke: "#FFB4AB", opacity: "0.65", width: "1.6", dash: "" });
      addCable([[busMinX, icBusY], [busMaxX, icBusY]], { stroke: "#FFB4AB", opacity: "0.65", width: "1.6", dash: "" });
      icNodesSvg = icGeom.map(({ icObj, x, y, w, hBox, cx, cy }) => {
        const origIdx = icObj.origIdx;
        const isSel = selectedNode?.type === "ic" && selectedNode.idx === origIdx;
        const pts = `${x + 12},${y} ${x + w - 12},${y} ${x + w},${cy} ${x + w - 12},${y + hBox} ${x + 12},${y + hBox} ${x},${cy}`;
        addCable([[cx, icBusY], [cx, y]], { stroke: "#FFB4AB", opacity: isSel ? "1" : "0.65", width: isSel ? "2.2" : "1.5", dash: "" });
        const clickAttr = interactive ? ` onclick="SR5GMHostBuilder.selectNode('ic', ${origIdx})"` : "";
        return `
          <g data-swn-node="ic_${origIdx}" class="${interactive ? 'cursor-pointer ' : ''}${isSel ? 'is-selected' : ''}" style="touch-action: none;"${clickAttr}>
            <polygon points="${pts}" fill="${isSel ? '#8C1D18' : '#292D36'}" stroke="${isSel ? '#FFFFFF' : '#FFB4AB'}" stroke-width="${isSel ? '2.2' : '1.4'}" />
            <text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#FFEAE8" font-size="9.5" font-family="monospace" font-weight="bold">#${origIdx + 1} ${esc(trim(icObj.name.replace(" IC", ""), 9))}</text>
            ${icObj.marks > 0 ? renderMicroBadge(x + w - 26, y - 7, `M${icObj.marks}`, "#422E00", "#FFE09E", "#F0C06E") : ""}
          </g>
        `;
      }).join("");
    }

    let linkedNodesSvg = "";
    if (linked.length > 0) {
      const linkTrunkX = coreCx + 26;
      const linkGeom = linked.map((lh, i) => {
        const lo = off(`link_${i}`);
        const x = linkStartX + i * 162 + lo.dx, y = bottomY + lo.dy, w = 152, hBox = 32;
        return { lh, i, x, y, w, hBox, cx: x + w / 2, cy: y + hBox / 2 };
      });
      const busMinX = Math.min(linkTrunkX, ...linkGeom.map(g => g.cx));
      const busMaxX = Math.max(linkTrunkX, ...linkGeom.map(g => g.cx));
      addCable([[linkTrunkX, coreY + coreH], [linkTrunkX, icBusY]], { stroke: "#7AD4E6", opacity: "0.82", width: "1.8", dash: "6 3" });
      addCable([[busMinX, icBusY], [busMaxX, icBusY]], { stroke: "#7AD4E6", opacity: "0.82", width: "1.8", dash: "6 3" });
      linkedNodesSvg = linkGeom.map(({ lh, i, x, y, w, hBox, cx, cy }) => {
        const pts = `${x + 12},${y} ${x + w},${y} ${x + w - 12},${y + hBox} ${x},${y + hBox}`;
        addCable([[cx, icBusY], [cx, y]], { stroke: "#7AD4E6", opacity: "0.82", width: "1.8", dash: "6 3" });
        const clickAttr = interactive ? ` onclick="SR5GMHostBuilder.jumpToLinkedHost('${esc(lh.id)}')"` : "";
        return `
          <g data-swn-node="link_${i}" class="${interactive ? 'cursor-pointer' : ''}" style="touch-action: none;"${clickAttr}>
            <polygon points="${pts}" fill="#004E5C" stroke="#7AD4E6" stroke-width="1.8" />
            <text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#E6FAFF" font-size="9.5" font-family="monospace" font-weight="bold">&rarr; ${esc(trim(lh.name, 12))} (R${lh.rating})</text>
          </g>
        `;
      }).join("");
    }

    // --- ACTOR PAN CLUSTER BOXES (UNDER HOST WAN) ---
    let panClustersSvg = "";
    if (pans.length > 0) {
      const colY = new Array(panCols).fill(panTopY + 22);
      panClustersSvg = pans.map((pan, pIdx) => {
        const col = pIdx % panCols;
        const bx = 18 + col * (panBoxW + panGapX);
        const by = colY[col];
        const devRows = Math.max(0, pan.devices.length);
        const boxH = 74 + devRows * 26;
        colY[col] = by + boxH + panGapY;
        panMaxY = Math.max(panMaxY, by + boxH + 16);
        panMaxX = Math.max(panMaxX, bx + panBoxW + 20);

        const accent = pan.isSelectedDecker ? "#6EE7B7" : (pan.actorType === "PC" ? "#7AD4E6" : "#FFB4AB");
        const mOff = off(pan.masterNodeId);
        const mx = bx + 10 + mOff.dx;
        const my = by + 32 + mOff.dy;
        const mw = panBoxW - 20;
        const mh = 28;
        nodeCenters.set(pan.masterNodeId, { x: mx + mw / 2, y: my + mh / 2, left: mx, right: mx + mw, top: my, bottom: my + mh });

        const isMasterSel = selectedNode?.type === "pan_master" && selectedNode.nodeId === pan.masterNodeId;
        const safeActorId = esc(pan.actorId).replace(/'/g, "\\'");
        const safeMasterId = esc(pan.masterNodeId).replace(/'/g, "\\'");
        const masterClick = interactive ? ` onclick="SR5GMHostBuilder.selectMeshNode('pan_master', '${safeMasterId}', '${safeActorId}')"` : "";
        const mCol = pan.masterStatus === "Bricked" || pan.masterStatus === "Spoofed / Off"
          ? "#FFB4AB"
          : (pan.masterMarks > 0 ? "#F0C06E" : (pan.masterSilent ? "#C5B3FF" : accent));

        const devSvg = pan.devices.map((d, dIdx) => {
          const dy = by + 68 + dIdx * 26;
          const dx = bx + 22;
          const dw = panBoxW - 32;
          const dh = 22;
          nodeCenters.set(d.nodeId, { x: dx + dw / 2, y: dy + dh / 2, left: dx, right: dx + dw, top: dy, bottom: dy + dh });
          const isDevSel = selectedNode?.type === "pan_dev" && selectedNode.nodeId === d.nodeId;
          const dCol = d.status === "Bricked" || d.status === "Spoofed / Off"
            ? "#FFB4AB"
            : (d.marks > 0 ? "#F0C06E" : (d.silent ? "#C5B3FF" : "#B4CBD6"));
          const safeDevId = esc(d.nodeId).replace(/'/g, "\\'");
          const devClick = interactive ? ` onclick="SR5GMHostBuilder.selectMeshNode('pan_dev', '${safeDevId}', '${safeActorId}')"` : "";
          return `
            <path d="M ${bx + 14} ${my + mh} V ${dy + dh / 2} H ${dx}" fill="none" stroke="${dCol}" stroke-opacity="0.65" stroke-width="1.2" />
            <circle cx="${dx}" cy="${dy + dh / 2}" r="2" fill="${dCol}" />
            <g data-swn-node="${esc(d.nodeId)}" class="${interactive ? 'cursor-pointer ' : ''}${isDevSel ? 'is-selected' : ''}"${devClick}>
              <rect x="${dx}" y="${dy}" width="${dw}" height="${dh}" rx="4" fill="${isDevSel ? '#0B5C6E' : '#1F2229'}" stroke="${isDevSel ? '#FFFFFF' : dCol}" stroke-width="${isDevSel ? '1.8' : '1.1'}" ${d.silent ? 'stroke-dasharray="3 2"' : ''} />
              <text x="${dx + 6}" y="${dy + 14}" fill="#E2E2E9" font-size="9" font-family="monospace">${esc(trim(d.name, 20))}</text>
              ${renderMicroBadge(dx + dw - 34, dy + 5, `DR${d.effectiveDr}`, "#14242D", "#9CE4F5", "#438799")}
              ${d.marks > 0 ? renderMicroBadge(dx + dw - 62, dy + 5, `M${d.marks}`, "#422E00", "#FFE09E", "#F0C06E") : ""}
              ${d.silent ? renderMicroBadge(dx + dw - (d.marks > 0 ? 104 : 78), dy + 5, d.spotted ? "SPOT" : "SIL", "#2B1E4A", "#DFD2FF", "#C5B3FF") : ""}
            </g>
          `;
        }).join("");

        return `
          <g data-swn-pan-cluster="${esc(pan.actorId)}">
            <rect x="${bx}" y="${by}" width="${panBoxW}" height="${boxH}" rx="8" fill="#141821" fill-opacity="0.92" stroke="${accent}" stroke-opacity="0.55" stroke-width="1.4" stroke-dasharray="${pan.remote ? '6 3' : ''}" />
            <rect x="${bx}" y="${by}" width="${panBoxW}" height="24" rx="8" fill="#1B2230" />
            <text x="${bx + 10}" y="${by + 15.5}" fill="#FFFFFF" font-size="10" font-family="JetBrains Mono, monospace" font-weight="bold">${esc(trim(pan.actorName, 16))}</text>
            ${renderMicroBadge(bx + panBoxW - 34, by + 6, pan.actorType, pan.actorType === "PC" ? "#0B5C6E" : "#5C1B1B", "#FFFFFF", accent)}
            ${pan.remote ? renderMicroBadge(bx + panBoxW - 86, by + 6, "REMOTE", "#3A2500", "#FFE09E", "#F0C06E") : ""}
            ${pan.osDisplay ? renderMicroBadge(bx + panBoxW - (pan.remote ? 148 : 96), by + 6, `OS ${pan.osDisplay}`, pan.osConverged ? "#7A1616" : "#1C2434", pan.osConverged ? "#FFDAD6" : "#FFE09E", pan.osConverged ? "#FFB4AB" : "#F0C06E") : ""}
            ${pan.masterVisible ? `
              <g data-swn-node="${esc(pan.masterNodeId)}" class="${interactive ? 'cursor-pointer ' : ''}${isMasterSel ? 'is-selected' : ''}"${masterClick}>
                <rect x="${mx}" y="${my}" width="${mw}" height="${mh}" rx="5" fill="${isMasterSel ? '#0B5C6E' : '#232834'}" stroke="${isMasterSel ? '#FFFFFF' : mCol}" stroke-width="${isMasterSel ? '2' : '1.3'}" ${pan.masterSilent ? 'stroke-dasharray="4 2"' : ''} />
                <text x="${mx + 8}" y="${my + 17.5}" fill="#E6FAFF" font-size="9.5" font-family="monospace" font-weight="bold">${esc(trim(pan.masterName, 20))}</text>
                ${renderMicroBadge(mx + mw - 34, my + 8, `DR${pan.masterDr}`, "#14242D", "#9CE4F5", "#438799")}
                ${pan.masterMarks > 0 ? renderMicroBadge(mx + mw - 62, my + 8, `M${pan.masterMarks}`, "#422E00", "#FFE09E", "#F0C06E") : ""}
                ${pan.masterSilent ? renderMicroBadge(mx + mw - (pan.masterMarks > 0 ? 104 : 78), my + 8, pan.masterSpotted ? "SPOT" : "SIL", "#2B1E4A", "#DFD2FF", "#C5B3FF") : ""}
              </g>
            ` : ""}
            ${devSvg}
          </g>
        `;
      }).join("");
    }

    const totalH = Math.max(hostWanEndY, panMaxY);
    const totalW = Math.max(fileX + fileW + 20, linkAreaEnd, icAreaEnd + 24, panMaxX);

    // --- MARK LINK TETHERS (DASHED ORTHOGONAL CABLES FROM DECKER TO MARKED NODES) ---
    let markTethersSvg = "";
    if (markLinks.length > 0) {
      markTethersSvg = markLinks.map((ml, idx) => {
        const tgt = nodeCenters.get(ml.toNodeId);
        if (!tgt) return "";
        const src = nodeCenters.get(ml.fromNodeId) || { x: 24, y: hostWanEndY - 8 };
        const midY = Math.round((src.y + tgt.y) / 2 + ((idx % 5) - 2) * 8);
        const d = `M ${src.x} ${src.y} V ${midY} H ${tgt.x} V ${tgt.y}`;
        return `
          <g class="swn-mark-tether">
            <path d="${d}" fill="none" stroke="#F0C06E" stroke-opacity="0.88" stroke-width="2" stroke-dasharray="6 3" />
            <circle cx="${src.x}" cy="${src.y}" r="3.2" fill="#6EE7B7" stroke="#0B1117" stroke-width="1" />
            <circle cx="${tgt.x}" cy="${tgt.y}" r="3.5" fill="#F0C06E" stroke="#0B1117" stroke-width="1" />
          </g>
        `;
      }).join("");
    }

    const allVSegs = [];
    for (const c of cables) {
      for (const s of c.segs) {
        if (s.orient === "V") {
          allVSegs.push({ cableId: c.id, x: s.x1, yMin: Math.min(s.y1, s.y2), yMax: Math.max(s.y1, s.y2) });
        }
      }
    }

    const cablesSvg = cables.map(c => {
      if (!c.pts.length) return "";
      let d = `M ${c.pts[0][0]} ${c.pts[0][1]}`;
      for (const s of c.segs) {
        if (s.orient === "V") {
          d += ` V ${s.y2}`;
        } else {
          const dir = s.x2 >= s.x1 ? 1 : -1;
          const xLo = Math.min(s.x1, s.x2);
          const xHi = Math.max(s.x1, s.x2);
          const jumps = [];
          for (const v of allVSegs) {
            if (v.cableId === c.id) continue;
            if (v.x > xLo + 7 && v.x < xHi - 7 && s.y1 > v.yMin + 2 && s.y1 < v.yMax - 2) {
              jumps.push(v.x);
            }
          }
          jumps.sort((a, b) => dir > 0 ? a - b : b - a);
          const cleanJumps = [];
          for (const jx of jumps) {
            if (!cleanJumps.length || Math.abs(jx - cleanJumps[cleanJumps.length - 1]) >= 12) {
              cleanJumps.push(jx);
            }
          }
          for (const jx of cleanJumps) {
            if (dir > 0) d += ` H ${jx - 5} A 5 5 0 0 1 ${jx + 5} ${s.y1}`;
            else d += ` H ${jx + 5} A 5 5 0 0 0 ${jx - 5} ${s.y1}`;
          }
          d += ` H ${s.x2}`;
        }
      }
      const dashAttr = c.style.dash ? ` stroke-dasharray="${c.style.dash}"` : "";
      return `<path d="${d}" fill="none" stroke="${c.style.stroke}" stroke-opacity="${c.style.opacity}" stroke-width="${c.style.width}"${dashAttr} stroke-linejoin="miter" />`;
    }).join("");

    const octCut = 18;
    const corePts = [
      `${coreX + octCut},${coreY}`,
      `${coreX + coreW - octCut},${coreY}`,
      `${coreX + coreW},${coreY + octCut}`,
      `${coreX + coreW},${coreY + coreH - octCut}`,
      `${coreX + coreW - octCut},${coreY + coreH}`,
      `${coreX + octCut},${coreY + coreH}`,
      `${coreX},${coreY + coreH - octCut}`,
      `${coreX},${coreY + octCut}`
    ].join(" ");

    const pillLabel = (cx, y, txt, col) => {
      const pw = Math.max(96, txt.length * 6.8 + 16);
      return `<g><rect x="${Math.round(cx - pw / 2)}" y="${y - 12}" width="${Math.round(pw)}" height="16" rx="8" fill="#191C22" stroke="${col}" stroke-opacity="0.4" stroke-width="1" /><text x="${cx}" y="${y - 1}" text-anchor="middle" fill="${col}" font-size="9.5" font-family="monospace" font-weight="bold">${txt}</text></g>`;
    };

    const coreClick = interactive ? ` onclick="SR5GMHostBuilder.selectMeshNode('core', 'core', '')"` : "";
    const isCoreSel = selectedNode?.type === "core";

    const innerSvg = `
      ${cablesSvg}
      ${devs.length > 0 ? pillLabel(devX + devW / 2, contentTopY - 8, `SLAVED DEVICES (${devs.length})`, "#B4CBD6") : ""}
      ${subs.length > 0 ? pillLabel(subX + subW / 2, contentTopY - 8, `SUBSYSTEMS (${subs.length})`, "#7AD4E6") : ""}
      ${files.length > 0 ? pillLabel(fileX + fileW / 2, contentTopY - 8, `PAYDATA FILES (${files.length})`, "#F0C06E") : ""}
      ${ics.length > 0 ? pillLabel(76, bottomY - 26, `IC QUEUE (${ics.length})`, "#FFB4AB") : ""}
      ${linked.length > 0 ? pillLabel(linkStartX + 76, bottomY - 26, `SUB-HOSTS (${linked.length})`, "#7AD4E6") : ""}
      ${pans.length > 0 ? `
        <line x1="16" y1="${hostWanEndY + 6}" x2="${totalW - 16}" y2="${hostWanEndY + 6}" stroke="#334155" stroke-width="1" stroke-dasharray="6 4" />
        ${pillLabel(136, panTopY + 6, `ACTOR PAN CLUSTERS (${pans.length})`, "#6EE7B7")}
      ` : ""}

      ${subNodesSvg}
      ${devNodesSvg}
      ${fileNodesSvg}
      ${icNodesSvg}
      ${linkedNodesSvg}

      <g data-swn-node="core" class="${interactive ? 'cursor-pointer ' : ''}${isCoreSel ? 'is-selected' : ''}" style="touch-action: none;"${coreClick}>
        <polygon points="${corePts}" fill="${isCoreSel ? '#0E7490' : '#0B5C6E'}" stroke="${isCoreSel ? '#FFFFFF' : (hasMarkedSlave || coreMarks > 0 ? '#F0C06E' : '#7AD4E6')}" stroke-width="${(hasMarkedSlave || coreMarks > 0 || isCoreSel) ? '3' : '2.2'}" ${coreSilent ? 'stroke-dasharray="5 3"' : ''} />
        <text x="${coreCx}" y="${coreY + 22}" text-anchor="middle" fill="#E6FAFF" font-size="10" font-family="monospace" font-weight="bold">HOST CORE // R${h.rating}${isPlayerPov ? ' // POV' : ''}</text>
        <text x="${coreCx}" y="${coreY + 42}" text-anchor="middle" fill="#FFFFFF" font-size="11.5" font-family="JetBrains Mono, monospace" font-weight="bold">${esc(trim(h.name, 17))}</text>
        <text x="${coreCx}" y="${coreY + 61}" text-anchor="middle" fill="#B8EEFA" font-size="10.5" font-family="monospace">A:${h.asdf.attack} S:${h.asdf.sleaze} D:${h.asdf.dataProc} F:${h.asdf.firewall}</text>
        <text x="${coreCx}" y="${coreY + 78}" text-anchor="middle" fill="#FFE09E" font-size="9.5" font-family="monospace">IC ${h.rating * 2}d6 | WAN ${h.rating + h.asdf.firewall}d6</text>
        ${(hasMarkedSlave || coreMarks > 0) ? `<text x="${coreCx}" y="${coreY + 95}" text-anchor="middle" fill="#F0C06E" font-size="9.5" font-family="monospace" font-weight="bold">! WAN MARK ON HOST !</text>` : `<text x="${coreCx}" y="${coreY + 95}" text-anchor="middle" fill="#B8EEFA" font-size="9" font-family="monospace">WAN Tactical Mesh</text>`}
        ${coreMarks > 0 ? renderMicroBadge(coreX + coreW - 28, coreY - 6, `M${coreMarks}`, "#422E00", "#FFE09E", "#F0C06E") : ""}
        ${coreSilent ? renderMicroBadge(coreX + 10, coreY - 6, "SILENT", "#2B1E4A", "#DFD2FF", "#C5B3FF") : ""}
      </g>

      ${panClustersSvg}
      ${markTethersSvg}
    `;

    return { innerSvg, totalW, totalH, hasPans: pans.length > 0 };
  }

  function renderStandaloneSvg(h, opts) {
    const hostKey = String(h.id || h.name || "default");
    const { innerSvg, totalW, totalH, hasPans } = buildInnerSvg(h, { ...(opts || {}), interactive: false }, hostKey);
    return `
      <div class="space-y-2">
        <div class="overflow-x-auto rounded-xl" style="-webkit-overflow-scrolling: touch;">
          <svg viewBox="0 0 ${totalW} ${totalH}" class="w-full h-auto rounded-xl select-none" style="min-width: 520px; background-color: var(--md-surface-container-lowest, #0E1117); border: 1px solid var(--md-outline-variant, #334155);" role="img" aria-label="Matrix Tactical Mesh (Player POV)">
            <defs>
              <pattern id="swn-mesh-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(122,212,230,0.06)" stroke-width="1" />
              </pattern>
            </defs>
            <rect width="${totalW}" height="${totalH}" fill="url(#swn-mesh-grid)" />
            ${innerSvg}
          </svg>
        </div>
        ${renderNodeLegend(hasPans)}
      </div>
    `;
  }

  function renderNodeSvg(h, opts) {
    const canvasId = "swn-host-mindmap";
    const hostKey = String(h.id || h.name || "default");
    lastRenderCtx.set(hostKey, { h, opts });
    const { innerSvg, totalW, totalH, hasPans } = buildInnerSvg(h, opts, hostKey);
    const safeHostKey = esc(hostKey).replace(/'/g, "\\'");
    if (window.SR5SvgCanvas) {
      setTimeout(() => {
        window.SR5SvgCanvas.mount(canvasId);
        const stEl = document.getElementById(`${canvasId}-stage`);
        if (stEl) stEl.dataset.hostKey = hostKey;
        bindHostNodeDrag(canvasId, hostKey);
      }, 0);
      return `
        <div class="space-y-2">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div class="min-w-0">${renderNodeLegend(hasPans)}</div>
            <button type="button" onclick="SR5HostMindmap.resetLayout('${safeHostKey}')" class="md-btn-outlined py-1.5 px-3 text-xs shrink-0 self-start sm:self-auto" title="Reset all Host Mindmap nodes to default auto-layout">Reset Auto-Layout</button>
          </div>
          ${window.SR5SvgCanvas.renderShell(canvasId, innerSvg, {
            title: `Matrix Tactical Mesh // ${h.name} (Drag nodes to arrange • Drag canvas to pan • Wheel to zoom)`,
            height: hasPans ? 520 : 400,
            contentWidth: totalW,
            contentHeight: totalH
          })}
        </div>
      `;
    }
    return `
      <div class="space-y-2">
        ${renderNodeLegend(hasPans)}
        <svg viewBox="0 0 ${totalW} ${totalH}" class="w-full h-auto rounded-xl select-none" style="background-color: var(--md-surface-container-lowest); border: 1px solid var(--md-outline-variant);" role="img" aria-label="Matrix Host Architecture Map">${innerSvg}</svg>
      </div>
    `;
  }

  return { renderNodeLegend, renderNodeSvg, renderStandaloneSvg, resetLayout };
})();