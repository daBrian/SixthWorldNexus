/**
 * SIXTH WORLD NEXUS UI - PHASE 5: LEGWORK & CONTACT NETWORK (window.SR5CampaignContactsMap)
 * Interactive inline-SVG node graph for runner & group contacts with Connection/Loyalty,
 * Faction links, Run Faster Chips/Favors (-5..+5), and pre-calculated Legwork pools.
 */
window.SR5CampaignContactsMap = (function() {
  const STORAGE_KEY = "chummernext_campaign_contacts_v1";

  const FACTIONS = {
    Street:    { label: "Street / Independent", color: "#7AD4E6" },
    Megacorp:  { label: "Megacorporate",        color: "#F0C06E" },
    Syndicate: { label: "Crime Syndicate",      color: "#FFB4AB" },
    LawGov:    { label: "Law / Gov / KE",       color: "#B4CBD6" },
    MagicMat:  { label: "Awakened / Matrix",    color: "#B8EEFA" }
  };

  let viewScope = "active"; // active | party
  let selectedIdx = 0;
  let filterFaction = "ALL";
  let filterQuery = "";
  let metaStore = {}; // key: contactName -> { faction, chips, notes }
  let nodeOffsets = {}; // key: ctKey -> { dx, dy }
  let contactLinks = []; // Array<{ id, fromKey, toKey, fromName, toName, label, color }>
  let linkDraft = { fromName: "", toName: "", label: "" };
  let sharedContacts = [
    { name: "Mr. Johnson (Fixer Proxy)", role: "Corporate Broker", connection: 6, loyalty: 2, faction: "Megacorp", chips: 0, notes: "Handles Seattle high-sec contracts." }
  ];
  let draft = { name: "", role: "Fixer", faction: "Street", connection: 4, loyalty: 3, chips: 0, notes: "" };

  function toCtKey(name, fallbackIdx) {
    return String(name || `ct_${fallbackIdx ?? 0}`).toLowerCase().replace(/[^a-z0-9]+/g, "_");
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object") {
          if (p.metaStore) metaStore = p.metaStore;
          if (p.nodeOffsets && typeof p.nodeOffsets === "object") nodeOffsets = p.nodeOffsets;
          if (Array.isArray(p.contactLinks)) contactLinks = p.contactLinks;
          if (Array.isArray(p.sharedContacts)) sharedContacts = p.sharedContacts;
        }
      }
    } catch (_) {}
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ metaStore, nodeOffsets, contactLinks, sharedContacts }));
    } catch (_) {}
  }

  function resetLayout() {
    nodeOffsets = {};
    rerender();
  }

  load();

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function rerender() {
    save();
    refreshModalIfOpen();
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function inferFaction(role, name) {
    const blob = `${role || ""} ${name || ""}`.toLowerCase();
    if (/corp|exec|johnson|ares|renraku|aztech|evo|shiawase/i.test(blob)) return "Megacorp";
    if (/yakuza|vory|mafia|triad|syndicate|smuggler|fence/i.test(blob)) return "Syndicate";
    if (/cop|detective|knight errant|lone star|judge|agent/i.test(blob)) return "LawGov";
    if (/talismonger|mage|shaman|decker|techno|broker|matrix/i.test(blob)) return "MagicMat";
    return "Street";
  }

  function getContactMeta(c) {
    const key = String(c.name || "Contact").toLowerCase();
    if (!metaStore[key]) {
      metaStore[key] = {
        faction: c.faction || inferFaction(c.role, c.name),
        chips: Number(c.chips || 0),
        notes: c.notes || ""
      };
    }
    return metaStore[key];
  }

  function collectNetworkContacts() {
    const list = [];
    const seen = new Set();

    const pushContact = (c, ownerLabel, isShared = false, sharedIdx = -1) => {
      if (!c || !c.name) return;
      const key = `${String(c.name).toLowerCase()}__${ownerLabel}`;
      if (seen.has(key)) return;
      seen.add(key);
      const m = getContactMeta(c);
      const rawConn = c.connection !== undefined && c.connection !== null && c.connection !== "" ? Number(c.connection) : 0;
      const rawLoy = c.loyalty !== undefined && c.loyalty !== null && c.loyalty !== "" ? Number(c.loyalty) : 0;
      list.push({
        name: c.name,
        role: c.role || "Contact",
        connection: Number.isFinite(rawConn) ? Math.max(0, Math.min(12, rawConn)) : 0,
        loyalty: Number.isFinite(rawLoy) ? Math.max(0, Math.min(6, rawLoy)) : 0,
        owner: ownerLabel,
        faction: FACTIONS[m.faction] ? m.faction : "Street",
        chips: Number(m.chips || 0),
        notes: m.notes || "",
        isShared,
        sharedIdx
      });
    };

    if (viewScope === "party" && window.AppStore?.roster) {
      for (const r of Object.values(window.AppStore.roster)) {
        if (!r || !Array.isArray(r.contacts)) continue;
        r.contacts.forEach(c => pushContact(c, r.name || "Runner"));
      }
    } else if (window.AppStore?.state) {
      const st = window.AppStore.state;
      (st.contacts || []).forEach(c => pushContact(c, st.name || "Active Runner"));
    }

    sharedContacts.forEach((sc, sIdx) => pushContact(sc, "Group Shared", true, sIdx));
    return list;
  }

  function setScope(sc) {
    viewScope = sc === "party" ? "party" : "active";
    selectedIdx = 0;
    rerender();
  }

  function setFilterFaction(fac) {
    filterFaction = (fac && FACTIONS[fac]) ? fac : "ALL";
    selectedIdx = 0;
    rerender();
  }

  function setFilterQuery(q) {
    filterQuery = String(q ?? "");
    selectedIdx = 0;
    rerender();
  }

  function setLinkDraft(field, val) {
    linkDraft[field] = String(val ?? "");
  }

  function addContactLink(fromName, toName, label) {
    const fName = String(fromName || "").trim();
    const tName = String(toName || "").trim();
    if (!fName || !tName) return null;
    const fromKey = toCtKey(fName);
    const toKey = toCtKey(tName);
    if (fromKey === toKey) return null;
    const exists = contactLinks.some(l =>
      (l.fromKey === fromKey && l.toKey === toKey) || (l.fromKey === toKey && l.toKey === fromKey)
    );
    if (exists) return null;
    const link = {
      id: "ctl_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5),
      fromKey,
      toKey,
      fromName: fName,
      toName: tName,
      label: String(label || "").trim(),
      color: "#F0C06E"
    };
    contactLinks.push(link);
    rerender();
    return link;
  }

  function submitLinkDraft() {
    const contacts = collectNetworkContacts();
    const fromN = linkDraft.fromName || contacts[0]?.name || "";
    const toN = linkDraft.toName || contacts[1]?.name || "";
    if (!fromN || !toN || fromN === toN) return null;
    const res = addContactLink(fromN, toN, linkDraft.label);
    if (res) linkDraft.label = "";
    return res;
  }

  function removeContactLink(linkId) {
    contactLinks = contactLinks.filter(l => l.id !== linkId);
    rerender();
  }

  function getContactLinks() {
    return contactLinks.slice();
  }

  function updateSharedContact(sharedIdx, patch) {
    const idx = Number(sharedIdx);
    if (!Number.isInteger(idx) || idx < 0 || idx >= sharedContacts.length || !patch || typeof patch !== "object") return null;
    const target = sharedContacts[idx];
    const oldName = target.name;
    const oldMetaKey = String(oldName || "").toLowerCase();
    const oldCtKey = toCtKey(oldName, idx);

    if (patch.name !== undefined) {
      const clean = String(patch.name).trim();
      if (clean) target.name = clean;
    }
    if (patch.role !== undefined) {
      const cleanRole = String(patch.role).trim();
      if (cleanRole) target.role = cleanRole;
    }
    if (patch.connection !== undefined) {
      const n = Number(patch.connection);
      if (Number.isFinite(n)) target.connection = Math.max(0, Math.min(12, Math.round(n)));
    }
    if (patch.loyalty !== undefined) {
      const n = Number(patch.loyalty);
      if (Number.isFinite(n)) target.loyalty = Math.max(0, Math.min(6, Math.round(n)));
    }
    if (patch.faction !== undefined && FACTIONS[patch.faction]) {
      target.faction = patch.faction;
    }

    const newMetaKey = String(target.name || "").toLowerCase();
    if (newMetaKey !== oldMetaKey) {
      if (metaStore[oldMetaKey]) {
        metaStore[newMetaKey] = { ...metaStore[oldMetaKey], faction: target.faction || metaStore[oldMetaKey].faction };
        delete metaStore[oldMetaKey];
      }
      const newCtKey = toCtKey(target.name, idx);
      if (nodeOffsets[oldCtKey]) {
        nodeOffsets[newCtKey] = nodeOffsets[oldCtKey];
        delete nodeOffsets[oldCtKey];
      }
      contactLinks.forEach(l => {
        if (l.fromKey === oldCtKey) { l.fromKey = newCtKey; l.fromName = target.name; }
        if (l.toKey === oldCtKey) { l.toKey = newCtKey; l.toName = target.name; }
      });
    } else if (metaStore[newMetaKey] && patch.faction && FACTIONS[patch.faction]) {
      metaStore[newMetaKey].faction = patch.faction;
    }

    rerender();
    return target;
  }

  function selectNode(idx) {
    selectedIdx = Math.max(0, parseInt(idx, 10) || 0);
    rerender();
  }

  function modChips(contactName, delta) {
    const key = String(contactName || "").toLowerCase();
    if (!metaStore[key]) metaStore[key] = { faction: "Street", chips: 0, notes: "" };
    metaStore[key].chips = Math.max(-5, Math.min(5, Number(metaStore[key].chips || 0) + Number(delta || 0)));
    rerender();
  }

  function setMetaField(contactName, field, val) {
    const key = String(contactName || "").toLowerCase();
    if (!metaStore[key]) metaStore[key] = { faction: "Street", chips: 0, notes: "" };
    metaStore[key][field] = String(val ?? "");
    rerender();
  }

  function setDraft(field, val) {
    if (["connection", "loyalty", "chips"].includes(field)) draft[field] = parseInt(val, 10) || 0;
    else draft[field] = String(val ?? "");
  }

  function addSharedContact() {
    const nm = (draft.name || "").trim();
    if (!nm) return;
    const rawConn = Number.isFinite(Number(draft.connection)) ? Number(draft.connection) : 0;
    const rawLoy = Number.isFinite(Number(draft.loyalty)) ? Number(draft.loyalty) : 0;
    const entry = {
      name: nm,
      role: (draft.role || "").trim() || "Fixer",
      faction: FACTIONS[draft.faction] ? draft.faction : "Street",
      connection: Math.max(0, Math.min(12, rawConn)),
      loyalty: Math.max(0, Math.min(6, rawLoy)),
      chips: Math.max(-5, Math.min(5, Number(draft.chips) || 0)),
      notes: (draft.notes || "").trim()
    };
    sharedContacts.unshift(entry);
    metaStore[nm.toLowerCase()] = { faction: entry.faction, chips: entry.chips, notes: entry.notes };
    draft.name = "";
    draft.notes = "";
    rerender();
  }

  function removeSharedContact(sIdx) {
    if (sIdx >= 0 && sIdx < sharedContacts.length) {
      const target = sharedContacts[sIdx];
      if (typeof window.confirm === "function" && !window.confirm(`Remove shared contact "${target?.name || "Contact"}" from the network?`)) {
        return;
      }
      sharedContacts.splice(sIdx, 1);
      selectedIdx = 0;
      rerender();
    }
  }

  // =========================================================================
  // NIVÅ 4A.2: CONTACT NETWORK SVG MINDMAP v2 (90° ORTHOGONAL + FACTION SHAPES + CANVAS)
  // =========================================================================
  function factionShapeSvg(faction, x, y, w, h, fill, stroke, sw) {
    const cy = y + h / 2;
    if (faction === "Megacorp") {
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
    }
    if (faction === "Syndicate") {
      const c = 10;
      const pts = `${x + c},${y} ${x + w - c},${y} ${x + w},${cy} ${x + w - c},${y + h} ${x + c},${y + h} ${x},${cy}`;
      return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
    }
    if (faction === "LawGov") {
      const pts = `${x},${y} ${x + w - 12},${y} ${x + w},${cy} ${x + w - 12},${y + h} ${x},${y + h}`;
      return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
    }
    if (faction === "MagicMat") {
      // Chamfered octagon: vertical side edges at exact x and x+w so orthogonal lines meet with 0px gap
      const c = 8;
      const pts = `${x + c},${y} ${x + w - c},${y} ${x + w},${y + c} ${x + w},${y + h - c} ${x + w - c},${y + h} ${x + c},${y + h} ${x},${y + h - c} ${x},${y + c}`;
      return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
    }
    // Street / Independent: Rounded Rectangle
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
  }

  function renderFactionLegend() {
    const icons = {
      Street:    `<rect x="1" y="2" width="16" height="10" rx="4" fill="#1F2229" stroke="#7AD4E6" stroke-width="1.5"/>`,
      Megacorp:  `<rect x="1" y="2" width="16" height="10" rx="1" fill="#1F2229" stroke="#F0C06E" stroke-width="1.5"/>`,
      Syndicate: `<polygon points="4,1 14,1 17,7 14,13 4,13 1,7" fill="#1F2229" stroke="#FFB4AB" stroke-width="1.5"/>`,
      LawGov:    `<polygon points="1,2 13,2 17,7 13,12 1,12" fill="#1F2229" stroke="#B4CBD6" stroke-width="1.5"/>`,
      MagicMat:  `<polygon points="4,1 14,1 17,4 17,10 14,13 4,13 1,10 1,4" fill="#1F2229" stroke="#B8EEFA" stroke-width="1.5"/>`
    };
    return `
      <div class="swn-map-legend mono">
        <span class="swn-map-legend-title">Shapes:</span>
        ${Object.entries(FACTIONS).map(([k, f]) => `
          <span class="swn-map-legend-item">
            <svg width="18" height="14" viewBox="0 0 18 14">${icons[k] || icons.Street}</svg>
            <span>${esc(f.label)}</span>
          </span>
        `).join("")}
        <span class="swn-map-legend-note"><span class="swn-map-legend-item"><svg width="16" height="8" viewBox="0 0 16 8"><line x1="0" y1="4" x2="16" y2="4" stroke="#7AD4E6" stroke-width="2"/></svg><span>Loy 3+</span></span><span class="swn-map-legend-item"><svg width="16" height="8" viewBox="0 0 16 8"><line x1="0" y1="4" x2="16" y2="4" stroke="#7AD4E6" stroke-width="2" stroke-dasharray="4 2"/></svg><span>Loy 1&ndash;2</span></span></span>
      </div>
    `;
  }

  function renderNetworkSvg(contacts, safeIdx) {
    const trim = (s, max) => {
      const str = String(s || "");
      return str.length > max ? str.slice(0, max - 1) + "…" : str;
    };

    // Group contacts by Faction (keeping original index) so branches stay clean & never cross
    const facKeys = Object.keys(FACTIONS);
    const ordered = contacts.map((c, idx) => ({ c, idx })).sort((a, b) => {
      return facKeys.indexOf(a.c.faction) - facKeys.indexOf(b.c.faction) || a.c.name.localeCompare(b.c.name);
    });

    const half = Math.ceil(ordered.length / 2);
    const leftList = ordered.slice(0, half);
    const rightList = ordered.slice(half);

    const nodeW = 208, nodeH = 40, rowGap = 54;
    const rows = Math.max(3, leftList.length, rightList.length);
    const totalH = Math.max(320, 68 + rows * rowGap);
    const hubW = 148, hubH = 74;
    const cx = 470, cy = Math.round(totalH / 2);
    const hx = cx - hubW / 2, hy = cy - hubH / 2;

    const leftX = 28;
    const rightX = 940 - 28 - nodeW;
    const leftBusX = 310;
    const rightBusX = 630;
    const nodePosMap = {};

    const renderBranch = (list, isLeft) => {
      if (!list.length) return "";
      const startY = Math.round((totalH - ((list.length - 1) * rowGap + nodeH)) / 2);
      const firstNy = startY + nodeH / 2;
      const lastNy = startY + (list.length - 1) * rowGap + nodeH / 2;
      const busX = isLeft ? leftBusX : rightBusX;
      const hubEdgeX = isLeft ? hx : (hx + hubW);

      // Single clean neutral trunk + vertical spine (zero overlapping multi-colored lines)
      const trunk = `
        <path d="M ${hubEdgeX} ${cy} H ${busX}" fill="none" stroke="#64748B" stroke-width="2" />
        <path d="M ${busX} ${Math.min(cy, firstNy)} V ${Math.max(cy, lastNy)}" fill="none" stroke="#64748B" stroke-width="1.8" />
      `;

      const nodesHtml = list.map((item, pos) => {
        const y = startY + pos * rowGap;
        const ny = y + nodeH / 2;
        const x = isLeft ? leftX : rightX;
        const fCol = FACTIONS[item.c.faction]?.color || "#7AD4E6";
        const isSel = item.idx === safeIdx;
        const sw = Math.max(1.5, Math.min(3.0, item.c.loyalty * 0.55));
        const dash = item.c.loyalty <= 2 ? 'stroke-dasharray="5 3"' : "";
        const chipTxt = item.c.chips !== 0 ? ` [${item.c.chips > 0 ? '+' + item.c.chips : item.c.chips}]` : "";
        const spurX = isLeft ? (x + nodeW) : x;
        const ctKey = toCtKey(item.c.name, item.idx);
        const off = nodeOffsets[ctKey] || { dx: 0, dy: 0 };
        const tx = Math.round(Number(off.dx || 0));
        const ty = Math.round(Number(off.dy || 0));
        const endX = spurX + tx;
        const endY = ny + ty;
        const midX = Math.round((busX + endX) / 2);
        const linkD = (tx === 0 && ty === 0) ? `M ${busX} ${ny} H ${spurX}` : `M ${busX} ${ny} H ${midX} V ${endY} H ${endX}`;
        nodePosMap[ctKey] = { cx: x + nodeW / 2 + tx, cy: ny + ty, baseCx: x + nodeW / 2, baseCy: ny };

        return `
          <path id="ct-link-${esc(ctKey)}" d="${linkD}" fill="none" stroke="${isSel ? '#FFFFFF' : fCol}" stroke-opacity="${isSel ? '1' : '0.85'}" stroke-width="${isSel ? sw + 1 : sw}" ${dash} />
          <circle cx="${busX}" cy="${ny}" r="3" fill="${isSel ? '#FFFFFF' : fCol}" />
          <g data-swn-node="ct_${item.idx}" data-ct-drag="${esc(ctKey)}" data-ct-idx="${item.idx}" data-ct-busx="${busX}" data-ct-ny="${ny}" data-ct-spurx="${spurX}" data-ct-basecx="${x + nodeW / 2}" data-ct-basecy="${ny}" transform="translate(${tx}, ${ty})" class="cursor-grab ${isSel ? 'is-selected' : ''}" style="touch-action: none;">
            ${factionShapeSvg(item.c.faction, x, y, nodeW, nodeH, isSel ? '#0B5C6E' : '#1F2229', isSel ? '#FFFFFF' : fCol, isSel ? '2.4' : '1.6')}
            <text x="${x + nodeW / 2}" y="${y + 16}" text-anchor="middle" fill="#FFFFFF" font-size="11" font-family="JetBrains Mono, monospace" font-weight="bold">${esc(trim(item.c.name, 20))}</text>
            <text x="${x + nodeW / 2}" y="${y + 31}" text-anchor="middle" fill="${fCol}" font-size="9.5" font-family="monospace">C${item.c.connection === 0 ? '?' : item.c.connection}/L${item.c.loyalty === 0 ? '?' : item.c.loyalty} &bull; ${esc(trim(item.c.role, 12))}${esc(chipTxt)}</text>
          </g>
        `;
      }).join("");

      return trunk + nodesHtml;
    };

    const leftBranchHtml = renderBranch(leftList, true);
    const rightBranchHtml = renderBranch(rightList, false);

    // Kontakt-till-kontakt-länkar (ortogonala streckade kablar med etikett)
    const peerLinksHtml = contactLinks.map(l => {
      const a = nodePosMap[l.fromKey];
      const b = nodePosMap[l.toKey];
      if (!a || !b) return "";
      const mx = Math.round((a.cx + b.cx) / 2);
      const my = Math.round((a.cy + b.cy) / 2);
      const d = `M ${a.cx} ${a.cy} H ${mx} V ${b.cy} H ${b.cx}`;
      const col = esc(l.color || "#F0C06E");
      return `
        <g data-ct-peer="${esc(l.id)}" data-ct-from="${esc(l.fromKey)}" data-ct-to="${esc(l.toKey)}">
          <path id="ct-peer-link-${esc(l.id)}" d="${d}" fill="none" stroke="${col}" stroke-width="1.8" stroke-dasharray="4 3" opacity="0.9" />
          <circle id="ct-peer-c1-${esc(l.id)}" cx="${a.cx}" cy="${a.cy}" r="3" fill="${col}" />
          <circle id="ct-peer-c2-${esc(l.id)}" cx="${b.cx}" cy="${b.cy}" r="3" fill="${col}" />
          ${l.label ? `<text id="ct-peer-lbl-${esc(l.id)}" x="${mx}" y="${my - 6}" text-anchor="middle" fill="${col}" font-size="9" font-family="monospace" font-weight="bold" paint-order="stroke" stroke="#0d1118" stroke-width="3">${esc(l.label)}</text>` : ""}
        </g>
      `;
    }).join("");

    const hubTitle = viewScope === "party" ? "PARTY NETWORK" : (window.AppStore?.state?.name || "RUNNER");
    const hc = 16;
    const hubPts = [
      `${hx + hc},${hy}`, `${hx + hubW - hc},${hy}`,
      `${hx + hubW},${hy + hc}`, `${hx + hubW},${hy + hubH - hc}`,
      `${hx + hubW - hc},${hy + hubH}`, `${hx + hc},${hy + hubH}`,
      `${hx},${hy + hubH - hc}`, `${hx},${hy + hc}`
    ].join(" ");

    const innerSvg = `
      ${peerLinksHtml}
      ${leftBranchHtml}
      ${rightBranchHtml}
      <g data-swn-node="hub">
        <polygon points="${hubPts}" fill="#004E5C" stroke="#7AD4E6" stroke-width="2.4" />
        <text x="${cx}" y="${cy - 8}" text-anchor="middle" fill="#E6FAFF" font-size="9.5" font-family="monospace" font-weight="bold">LEGWORK HUB</text>
        <text x="${cx}" y="${cy + 9}" text-anchor="middle" fill="#FFFFFF" font-size="11.5" font-family="JetBrains Mono, monospace" font-weight="bold">${esc(trim(hubTitle, 15))}</text>
        <text x="${cx}" y="${cy + 24}" text-anchor="middle" fill="#B8EEFA" font-size="9" font-family="monospace">${contacts.length} Contact${contacts.length === 1 ? "" : "s"}</text>
      </g>
    `;

    const canvasId = "swn-contacts-mindmap";
    if (window.SR5SvgCanvas) {
      setTimeout(() => {
        window.SR5SvgCanvas.mount(canvasId);
        bindContactDrag(canvasId);
      }, 0);
      return window.SR5SvgCanvas.renderShell(canvasId, innerSvg, {
        title: `Contact Network Map // Drag cards to arrange • Drag canvas to pan • Wheel to zoom`,
        height: 390,
        contentWidth: 940,
        contentHeight: totalH
      });
    }
    return `<svg viewBox="0 0 940 ${totalH}" class="w-full h-auto rounded-xl select-none" style="background-color: var(--md-surface-container-lowest); border: 1px solid var(--md-outline-variant);" role="img" aria-label="Legwork & Contact Network Map">${innerSvg}</svg>`;
  }

  function bindContactDrag(canvasId) {
    const stage = document.getElementById(`${canvasId}-stage`);
    const svg = document.getElementById(canvasId);
    const vp = document.getElementById(`${canvasId}-vp`);
    if (!stage || !svg || !vp || stage.dataset.ctDragBound === "1") return;
    stage.dataset.ctDragBound = "1";

    let drag = null;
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
      const nodeEl = ev.target?.closest ? ev.target.closest("[data-ct-drag]") : null;
      if (!nodeEl) return;
      ev.stopPropagation();
      const key = nodeEl.getAttribute("data-ct-drag");
      const idx = parseInt(nodeEl.getAttribute("data-ct-idx") || "0", 10) || 0;
      const start = toWorld(ev);
      const cur = nodeOffsets[key] || { dx: 0, dy: 0 };
      drag = {
        key, idx, el: nodeEl, pointerId: ev.pointerId,
        startX: start.x, startY: start.y,
        origDx: Number(cur.dx || 0), origDy: Number(cur.dy || 0),
        busX: Number(nodeEl.getAttribute("data-ct-busx") || 0),
        ny: Number(nodeEl.getAttribute("data-ct-ny") || 0),
        spurX: Number(nodeEl.getAttribute("data-ct-spurx") || 0),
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
      nodeOffsets[drag.key] = { dx: tx, dy: ty };
      drag.el.setAttribute("transform", `translate(${tx}, ${ty})`);
      const linkEl = document.getElementById(`ct-link-${drag.key}`);
      if (linkEl) {
        const endX = drag.spurX + tx;
        const endY = drag.ny + ty;
        const midX = Math.round((drag.busX + endX) / 2);
        linkEl.setAttribute("d", `M ${drag.busX} ${drag.ny} H ${midX} V ${endY} H ${endX}`);
      }
      // Uppdatera eventuella kontakt-till-kontakt-länkar live under drag
      contactLinks.forEach(l => {
        if (l.fromKey !== drag.key && l.toKey !== drag.key) return;
        const aNode = stage.querySelector(`[data-ct-drag="${l.fromKey}"]`);
        const bNode = stage.querySelector(`[data-ct-drag="${l.toKey}"]`);
        if (!aNode || !bNode) return;
        const aOff = nodeOffsets[l.fromKey] || { dx: 0, dy: 0 };
        const bOff = nodeOffsets[l.toKey] || { dx: 0, dy: 0 };
        const ax = Number(aNode.getAttribute("data-ct-basecx") || 0) + Number(aOff.dx || 0);
        const ay = Number(aNode.getAttribute("data-ct-basecy") || 0) + Number(aOff.dy || 0);
        const bx = Number(bNode.getAttribute("data-ct-basecx") || 0) + Number(bOff.dx || 0);
        const by = Number(bNode.getAttribute("data-ct-basecy") || 0) + Number(bOff.dy || 0);
        const mx = Math.round((ax + bx) / 2);
        const my = Math.round((ay + by) / 2);
        const pEl = document.getElementById(`ct-peer-link-${l.id}`);
        if (pEl) pEl.setAttribute("d", `M ${ax} ${ay} H ${mx} V ${by} H ${bx}`);
        const c1 = document.getElementById(`ct-peer-c1-${l.id}`);
        if (c1) { c1.setAttribute("cx", String(ax)); c1.setAttribute("cy", String(ay)); }
        const c2 = document.getElementById(`ct-peer-c2-${l.id}`);
        if (c2) { c2.setAttribute("cx", String(bx)); c2.setAttribute("cy", String(by)); }
        const lbl = document.getElementById(`ct-peer-lbl-${l.id}`);
        if (lbl) { lbl.setAttribute("x", String(mx)); lbl.setAttribute("y", String(my - 6)); }
      });
    }, true);

    const endDrag = (ev) => {
      if (!drag || ev.pointerId !== drag.pointerId) return;
      ev.stopPropagation();
      try { stage.releasePointerCapture(ev.pointerId); } catch (_) {}
      const finished = drag;
      drag = null;
      if (!finished.moved) {
        selectNode(finished.idx);
      } else {
        save();
      }
    };
    stage.addEventListener("pointerup", endDrag, true);
    stage.addEventListener("pointercancel", endDrag, true);
  }

  function renderPanel() {
    const allContacts = collectNetworkContacts();
    const qLow = filterQuery.trim().toLowerCase();
    const contacts = allContacts.filter(c => {
      if (filterFaction !== "ALL" && c.faction !== filterFaction) return false;
      if (qLow && !`${c.name} ${c.role} ${c.owner} ${c.notes || ""}`.toLowerCase().includes(qLow)) return false;
      return true;
    });
    const safeIdx = contacts.length > 0 ? Math.min(selectedIdx, contacts.length - 1) : 0;
    const sel = contacts[safeIdx] || null;

    // Active runner social stats for Legwork Test calculation
    const st = window.AppStore?.state || {};
    const sh = window.SR5Calculator ? window.SR5Calculator.compute(st) : {};
    const cha = Number(sh.attrs?.CHA?.total || 3);
    const etiq = Number(sh.skillRatings?.["etiquette"] || sh.skillRatings?.["negotiation"] || 0);
    const socialLim = Number(sh.derived?.limits?.Social || 4);

    return `
      <div class="gm-split-main">
        <!-- LEFT: INTERACTIVE SVG CONTACT NETWORK & INSPECTOR -->
        <section class="min-w-0 md-card p-5 space-y-4 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
            <div>
              <h2 class="md-headline">Contacts &amp; Factions (${contacts.length})</h2>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <button type="button" onclick="SR5CampaignContactsMap.resetLayout()" class="md-btn-outlined py-1 px-2.5 text-xs" title="Reset contact cards to default orthogonal bus">Reset Layout</button>
              <button type="button" onclick="SR5CampaignContactsMap.setScope('active')" class="md-chip ${viewScope === 'active' ? 'selected' : ''}">
                ${viewScope === 'active' ? '&#10003; ' : ''}Active Runner
              </button>
              <button type="button" onclick="SR5CampaignContactsMap.setScope('party')" class="md-chip ${viewScope === 'party' ? 'selected' : ''}">
                ${viewScope === 'party' ? '&#10003; ' : ''}Full Party Roster
              </button>
            </div>
          </div>

          <!-- FACTION FILTER & SEARCH BAR -->
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1">
              <button type="button" onclick="SR5CampaignContactsMap.setFilterFaction('ALL')" class="md-chip py-0 px-2 text-[11px] ${filterFaction === 'ALL' ? 'selected' : ''}" style="height:24px;">All (${allContacts.length})</button>
              ${Object.entries(FACTIONS).map(([fk, fv]) => `
                <button type="button" onclick="SR5CampaignContactsMap.setFilterFaction('${fk}')" class="md-chip py-0 px-2 text-[11px] ${filterFaction === fk ? 'selected' : ''}" style="height:24px;">
                  <span class="inline-block w-2 h-2 rounded-full mr-1" style="background:${fv.color};"></span>${esc(fv.label.split(" /")[0])}
                </button>
              `).join("")}
            </div>
            <input type="text" value="${esc(filterQuery)}" oninput="SR5CampaignContactsMap.setFilterQuery(this.value)" placeholder="Search contacts, role, notes..." class="md-input py-1 px-2.5 text-xs w-52" />
          </div>

          <!-- FACTION SHAPE & COLOR LEGEND -->
          ${renderFactionLegend()}

          <!-- INLINE SVG GRAPH -->
          ${renderNetworkSvg(contacts, safeIdx)}

          <!-- SELECTED CONTACT LEGWORK & CHIPS INSPECTOR -->
          ${sel ? (() => {
            const chipBonus = Math.max(0, Math.min(4, sel.chips));
            const callFavorPool = cha + etiq + sel.loyalty + chipBonus;
            const contactSearchPool = sel.connection * 2;
            const contactLegworkLimit = sel.connection + sel.loyalty;
            const safeKey = esc(String(sel.name).replace(/\\/g, "\\\\").replace(/'/g, "\\'"));
            return `
              <div class="md-card-high p-4 rounded-xl space-y-3" style="outline: 1px solid var(--md-primary);">
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span class="md-badge-primary px-2 py-0.5 mono font-bold mr-1.5">C${sel.connection === 0 ? '?' : sel.connection} / L${sel.loyalty === 0 ? '?' : sel.loyalty}</span>
                    <b class="text-sm">${esc(sel.name)}</b>
                    <span class="md-body-sm ml-1">(${esc(sel.role)} &bull; ${esc(sel.owner)}${sel.connection === 0 || sel.loyalty === 0 ? ' &bull; Unknown C/L' : ''})</span>
                  </div>
                  <div class="flex items-center gap-1.5 mono">
                    <span class="md-body-sm">Chips / Favors:</span>
                    <button aria-label="Decrease" type="button" onclick="SR5CampaignContactsMap.modChips('${safeKey}', -1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                    <span class="${sel.chips > 0 ? 'md-badge-primary' : (sel.chips < 0 ? 'md-badge-error' : 'md-badge-secondary')} px-2.5 py-0.5 font-bold">${sel.chips > 0 ? '+' + sel.chips + ' Owed to You' : (sel.chips < 0 ? sel.chips + ' You Owe' : '0 Even')}</span>
                    <button aria-label="Increase" type="button" onclick="SR5CampaignContactsMap.modChips('${safeKey}', 1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
                    ${sel.isShared ? `<button aria-label="Delete shared contact" title="Delete shared contact" type="button" onclick="SR5CampaignContactsMap.removeSharedContact(${sel.sharedIdx})" class="md-btn-outlined py-0.5 px-2 text-[10px] ml-1" style="color: var(--md-error); border-color: var(--md-error);">Delete</button>` : ''}
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center mono">
                  <div class="md-card p-2 rounded-lg">
                    <div class="md-overline text-[10px]">Your Call-a-Favor Pool</div>
                    <div class="text-sm font-bold mt-0.5" style="color: var(--md-primary);">${callFavorPool}d6 [Lim ${socialLim}]</div>
                    <div class="md-body-sm">CHA + Etiq + Loy ${sel.loyalty}${chipBonus > 0 ? ` + ${chipBonus} Chip` : ''}</div>
                  </div>
                  <div class="md-card p-2 rounded-lg">
                    <div class="md-overline text-[10px]">Contact Legwork / Search</div>
                    <div class="text-sm font-bold mt-0.5" style="color: var(--md-tertiary);">${contactSearchPool}d6 [Lim ${contactLegworkLimit}]</div>
                    <div class="md-body-sm">Conn ${sel.connection} &times; 2 (Gear/Info lookup)</div>
                  </div>
                  <div class="md-card p-2 rounded-lg">
                    <div class="md-overline text-[10px]">Faction Alignment</div>
                    <select onchange="SR5CampaignContactsMap.setMetaField('${safeKey}', 'faction', this.value)" class="md-select w-full py-0.5 mt-0.5 text-xs">
                      ${Object.entries(FACTIONS).map(([fk, fv]) => `<option value="${fk}" ${sel.faction === fk ? 'selected' : ''}>${esc(fv.label)}</option>`).join("")}
                    </select>
                  </div>
                </div>

                ${sel.isShared ? `
                  <div class="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1 border-t md-divider">
                    <input type="text" value="${esc(sel.name)}" onchange="SR5CampaignContactsMap.updateSharedContact(${sel.sharedIdx}, { name: this.value })" placeholder="Contact name..." class="md-input py-1 px-2 text-xs" title="Edit shared contact name" />
                    <input type="text" value="${esc(sel.role)}" onchange="SR5CampaignContactsMap.updateSharedContact(${sel.sharedIdx}, { role: this.value })" placeholder="Role..." class="md-input py-1 px-2 text-xs" title="Edit shared contact role" />
                    <input type="number" min="0" max="12" value="${sel.connection}" onchange="SR5CampaignContactsMap.updateSharedContact(${sel.sharedIdx}, { connection: Number(this.value) })" class="md-input py-1 px-2 text-xs text-center mono font-bold" title="Connection (0 = Unknown, 1-12)" />
                    <input type="number" min="0" max="6" value="${sel.loyalty}" onchange="SR5CampaignContactsMap.updateSharedContact(${sel.sharedIdx}, { loyalty: Number(this.value) })" class="md-input py-1 px-2 text-xs text-center mono font-bold" title="Loyalty (0 = Unknown, 1-6)" />
                  </div>
                ` : ""}

                <input type="text" value="${esc(sel.notes || '')}" onchange="SR5CampaignContactsMap.setMetaField('${safeKey}', 'notes', this.value)"
                  placeholder="Contact legwork specialties, hooks, debts or location notes..." class="md-input w-full py-1 text-xs" />
              </div>
            `;
          })() : '<div class="md-body-sm">No contacts in network yet. Add a shared contact on the right or in Builder Tab 5.</div>'}
        </section>

        <!-- RIGHT: ADD SHARED GROUP CONTACT & ROSTER LIST -->
        <aside class="min-w-0 space-y-4 text-xs">
          <section class="md-card p-5 space-y-3">
            <div>
              <span class="md-overline">Shared Campaign Network</span>
              <h3 class="md-title">Add Group Contact</h3>
            </div>
            <input type="text" value="${esc(draft.name)}" oninput="SR5CampaignContactsMap.setDraft('name', this.value)" placeholder="Contact name..." class="md-input w-full py-1.5" />
            <div class="grid grid-cols-2 gap-2">
              <input type="text" value="${esc(draft.role)}" oninput="SR5CampaignContactsMap.setDraft('role', this.value)" placeholder="Role (Fixer, Doc)..." class="md-input w-full py-1.5" />
              <select onchange="SR5CampaignContactsMap.setDraft('faction', this.value)" class="md-select w-full py-1.5 text-xs">
                ${Object.entries(FACTIONS).map(([fk, fv]) => `<option value="${fk}" ${draft.faction === fk ? 'selected' : ''}>${esc(fv.label)}</option>`).join("")}
              </select>
            </div>
            <div class="grid grid-cols-3 gap-2 mono">
              <div><label class="md-overline block text-[10px] mb-1">Conn (0=?</label><input type="number" min="0" max="12" value="${draft.connection}" oninput="SR5CampaignContactsMap.setDraft('connection', this.value)" class="md-input w-full py-1 text-center font-bold" title="0 = Unknown, 1-12 = Known Connection" /></div>
              <div><label class="md-overline block text-[10px] mb-1">Loy (0=?)</label><input type="number" min="0" max="6" value="${draft.loyalty}" oninput="SR5CampaignContactsMap.setDraft('loyalty', this.value)" class="md-input w-full py-1 text-center font-bold" title="0 = Unknown, 1-6 = Known Loyalty" /></div>
              <div><label class="md-overline block text-[10px] mb-1">Chips</label><input type="number" min="-5" max="5" value="${draft.chips}" oninput="SR5CampaignContactsMap.setDraft('chips', this.value)" class="md-input w-full py-1 text-center font-bold" /></div>
            </div>
            <button type="button" onclick="SR5CampaignContactsMap.addSharedContact()" class="md-btn-filled w-full py-2">+ Add to Network</button>
          </section>

          <!-- CONTACT-TO-CONTACT PEER LINKS -->
          <section class="md-card p-5 space-y-2.5">
            <div>
              <span class="md-overline">Peer Relationships</span>
              <h3 class="md-title">Link Contacts (${contactLinks.length})</h3>
            </div>
            ${allContacts.length >= 2 ? `
              <select onchange="SR5CampaignContactsMap.setLinkDraft('fromName', this.value)" class="md-select w-full py-1 text-xs">
                ${allContacts.map((c, i) => `<option value="${esc(c.name)}" ${(linkDraft.fromName || allContacts[0]?.name) === c.name ? 'selected' : ''}>From: ${esc(c.name)}</option>`).join("")}
              </select>
              <select onchange="SR5CampaignContactsMap.setLinkDraft('toName', this.value)" class="md-select w-full py-1 text-xs">
                ${allContacts.map((c, i) => `<option value="${esc(c.name)}" ${(linkDraft.toName || allContacts[1]?.name) === c.name ? 'selected' : ''}>To: ${esc(c.name)}</option>`).join("")}
              </select>
              <input type="text" value="${esc(linkDraft.label)}" oninput="SR5CampaignContactsMap.setLinkDraft('label', this.value)" placeholder="Relationship (e.g. Supplier, Rival)..." class="md-input w-full py-1 text-xs" />
              <button type="button" onclick="SR5CampaignContactsMap.submitLinkDraft()" class="md-btn-tonal w-full py-1.5 text-xs">+ Link Contacts</button>
            ` : '<div class="md-body-sm">Add at least 2 contacts to create peer links.</div>'}
            ${contactLinks.length ? `
              <div class="space-y-1 pt-1 border-t md-divider">
                ${contactLinks.map(l => `
                  <div class="md-card-inner px-2.5 py-1.5 flex items-center justify-between gap-2 mono text-[11px]">
                    <span class="truncate">${esc(l.fromName)} &harr; ${esc(l.toName)}${l.label ? ` (${esc(l.label)})` : ""}</span>
                    <button type="button" onclick="SR5CampaignContactsMap.removeContactLink('${esc(l.id)}')" class="opacity-70 hover:opacity-100 font-bold" aria-label="Remove contact link">&times;</button>
                  </div>
                `).join("")}
              </div>
            ` : ""}
          </section>

          <section class="md-card p-5 space-y-2">
            <span class="md-overline block">All Nodes in View (${contacts.length})</span>
            <div class="space-y-1.5 max-h-60 overflow-y-auto pr-1">
              ${contacts.map((c, idx) => `
                <button type="button" onclick="SR5CampaignContactsMap.selectNode(${idx})"
                  class="${idx === safeIdx ? 'md-card-high' : 'md-card-inner'} w-full p-2.5 text-left border-0 cursor-pointer rounded-lg flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="font-bold truncate">${esc(c.name)}</div>
                    <div class="md-body-sm truncate">${esc(c.role)} &bull; ${esc(c.owner)}</div>
                  </div>
                  <span class="md-badge-secondary px-2 py-0.5 mono font-bold shrink-0">C${c.connection === 0 ? '?' : c.connection}/L${c.loyalty === 0 ? '?' : c.loyalty}</span>
                </button>
              `).join("")}
            </div>
          </section>
        </aside>
      </div>
    `;
  }

  function ensureModalDOM() {
    if (document.getElementById("sr5-contacts-map-modal")) return;
    const m = document.createElement("div");
    m.id = "sr5-contacts-map-modal";
    m.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-4";
    m.style.backgroundColor = "rgba(12, 14, 19, 0.85)";
    m.innerHTML = `
      <div class="md-dialog max-w-6xl w-full max-h-[90vh] flex flex-col">
        <div class="px-5 py-3.5 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline block">CAMPAIGN LEGWORK ENGINE</span>
            <h3 class="md-title">Legwork &amp; Contact Network Map</h3>
          </div>
          <button type="button" onclick="SR5CampaignContactsMap.closeModal()" class="md-btn-outlined py-1 px-3">Close</button>
        </div>
        <div id="sr5-contacts-map-modal-body" class="p-5 overflow-y-auto" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(m);
  }

  function refreshModalIfOpen() {
    const m = document.getElementById("sr5-contacts-map-modal");
    const b = document.getElementById("sr5-contacts-map-modal-body");
    if (m && !m.classList.contains("hidden") && b) b.innerHTML = renderPanel();
  }

  function openModal() {
    ensureModalDOM();
    document.getElementById("sr5-contacts-map-modal").classList.remove("hidden");
    refreshModalIfOpen();
  }

  function closeModal() {
    const m = document.getElementById("sr5-contacts-map-modal");
    if (m) m.classList.add("hidden");
  }

  return {
    setScope,
    setFilterFaction,
    setFilterQuery,
    selectNode,
    modChips,
    setMetaField,
    setDraft,
    addSharedContact,
    updateSharedContact,
    removeSharedContact,
    setLinkDraft,
    addContactLink,
    submitLinkDraft,
    removeContactLink,
    getContactLinks,
    resetLayout,
    renderPanel,
    openModal,
    closeModal
  };
})();
