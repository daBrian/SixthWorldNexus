// @ts-check
/**
 * SIXTH WORLD NEXUS UI - SKIVA 4.7: VISUAL EVIDENCE BOARD (CLUE & INTEL CORKBOARD)
 * Interaktiv SVG-bevistavla i Matrix Host Tactical Format (docs/SVG_DIAGRAM_STANDARD.md):
 * - Direkt drag-and-drop av noder med mus och touch (getScreenCTM-exakt vid alla zoomnivåer)
 * - Panorering och zoom (+/-, mushjul, Fit, 100%) via SR5SvgCanvas
 * - Semantiska nodformer, ortogonala kablar med kopplingspunkter och swn-map-legend
 * - GM-Reveal-filter som pushar avslöjade ledtrådar till Table Mode utan att läcka dolda noder.
 */
window.SR5EvidenceBoard = (function() {
  const STORAGE_KEY = "swn_evidence_board_v1";
  const CANVAS_ID = "swn-evidence-board";
  const NODE_W = 176;
  const NODE_H = 54;

  /** @type {Record<string, { label: string, color: string, fill: string, shape: string, icon: string }>} */
  const NODE_TYPES = {
    poi:        { label: "Person of Interest", color: "#F6A65B", fill: "#29221C", shape: "octagon", icon: "poi" },
    clue:       { label: "Clue / Intel",       color: "#7AD4E6", fill: "#292D36", shape: "hexagon", icon: "clue" },
    location:   { label: "Location / Site",    color: "#7AD4E6", fill: "#0B5C6E", shape: "octagon", icon: "location" },
    datachip:   { label: "Datachip / Paydata", color: "#F0C06E", fill: "#1F2229", shape: "file",    icon: "datachip" },
    credstick:  { label: "Credstick / Money",  color: "#7FE09E", fill: "#1A2820", shape: "rect",    icon: "credstick" },
    commlink:   { label: "Commlink / Comm",    color: "#9EC2FF", fill: "#1C2230", shape: "rect",    icon: "commlink" },
    sin:        { label: "ID Badge / Fake SIN",color: "#C5B3FF", fill: "#221E30", shape: "rect",    icon: "sin" },
    ballistics: { label: "Bullet Casing / Gear",color: "#FF9E80", fill: "#2A1F1D", shape: "hexagon",icon: "ballistics" },
    drone:      { label: "Drone / Surv.",      color: "#80DEEA", fill: "#1A282C", shape: "octagon", icon: "drone" },
    contact:    { label: "Contact",            color: "#B4CBD6", fill: "#1F2229", shape: "rect",    icon: "poi" },
    suspect:    { label: "Suspect / Threat",   color: "#FFB4AB", fill: "#292D36", shape: "danger",  icon: "suspect" }
  };

  /**
   * Normaliserar äldre nodtyper (t.ex. legacy "paydata" -> "datachip") med fail-safe fallback till "clue".
   * @param {any} rawType
   */
  function normalizeNodeType(rawType) {
    const t = String(rawType || "").trim();
    if (t === "paydata") return "datachip";
    return NODE_TYPES[t] ? t : "clue";
  }

  /**
   * Renderar Shadowrun-specifik realistisk pin-ikon (14x14 SVG) för både canvas och kortlista.
   * @param {string} type
   * @param {string} color
   */
  function renderPinGlyph(type, color) {
    const ic = (NODE_TYPES[type]?.icon) || "clue";
    const c = color || "#7AD4E6";
    if (ic === "credstick") {
      return `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="${c}" stroke-width="1.4"><rect x="1.5" y="4.5" width="13" height="7" rx="1.5"/><line x1="4" y1="8" x2="8" y2="8"/><rect x="10" y="6.5" width="2.5" height="3"/></svg>`;
    }
    if (ic === "datachip") {
      return `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="${c}" stroke-width="1.4"><polygon points="3,2 10,2 13,5 13,14 3,14"/><rect x="5.5" y="7" width="5" height="4"/><line x1="6" y1="2" x2="6" y2="5"/></svg>`;
    }
    if (ic === "commlink") {
      return `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="${c}" stroke-width="1.4"><rect x="4" y="2.5" width="8" height="11" rx="1.5"/><line x1="6" y1="11" x2="10" y2="11"/><path d="M11.5 1.5 C13.5 3 13.5 5 11.5 6.5"/></svg>`;
    }
    if (ic === "sin") {
      return `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="${c}" stroke-width="1.4"><rect x="1.5" y="3" width="13" height="10" rx="1"/><circle cx="5.5" cy="7.5" r="1.6"/><line x1="9" y1="6.5" x2="12.5" y2="6.5"/><line x1="9" y1="9.5" x2="12.5" y2="9.5"/></svg>`;
    }
    if (ic === "ballistics") {
      return `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="${c}" stroke-width="1.4"><path d="M6 14 V6 L8 2 L10 6 V14 Z"/><line x1="6" y1="11" x2="10" y2="11"/></svg>`;
    }
    if (ic === "drone") {
      return `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="${c}" stroke-width="1.4"><circle cx="8" cy="8" r="2.2"/><circle cx="3.5" cy="3.5" r="1.8"/><circle cx="12.5" cy="3.5" r="1.8"/><circle cx="3.5" cy="12.5" r="1.8"/><circle cx="12.5" cy="12.5" r="1.8"/><line x1="5" y1="5" x2="6.5" y2="6.5"/><line x1="11" y1="5" x2="9.5" y2="6.5"/><line x1="5" y1="11" x2="6.5" y2="9.5"/><line x1="11" y1="11" x2="9.5" y2="9.5"/></svg>`;
    }
    if (ic === "poi" || ic === "suspect") {
      return `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="${c}" stroke-width="1.4"><circle cx="8" cy="5.5" r="2.8"/><path d="M3 14 C3 10.8 5.2 9.5 8 9.5 C10.8 9.5 13 10.8 13 14"/></svg>`;
    }
    if (ic === "location") {
      return `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="${c}" stroke-width="1.4"><path d="M8 14 C8 14 13 9.5 13 6 A5 5 0 1 0 3 6 C3 9.5 8 14 8 14 Z"/><circle cx="8" cy="6" r="1.6"/></svg>`;
    }
    return `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="${c}" stroke-width="1.4"><circle cx="7" cy="7" r="4.5"/><line x1="10.5" y1="10.5" x2="14" y2="14"/></svg>`;
  }

  /** @type {{ nodes: Array<{ id: string, type: string, title: string, notes: string, x: number, y: number, revealed: boolean, addedBy?: string, sourceJournalId?: string, poi?: { affiliation?: string, threatTrust?: string, lastSeen?: string, linkedNpc?: string } }>, links: Array<{ id: string, from: string, to: string, label: string, color: string, bendOffset?: number }> }} */
  let boardState = {
    nodes: [
      { id: "ev_1", type: "clue", title: "Shift Change 02:00", notes: "Loading bay camera cycles offline for 90s.", x: 150, y: 120, revealed: true, addedBy: "gm" },
      { id: "ev_2", type: "location", title: "Renraku Bellevue Annex", notes: "Air-gapped R6 vault + Force 5 Ward.", x: 460, y: 180, revealed: true, addedBy: "gm" },
      { id: "ev_3", type: "suspect", title: "Takahashi Double-Cross", notes: "GM ONLY: Will burn team on Active Alert.", x: 760, y: 260, revealed: false, addedBy: "gm" }
    ],
    links: [
      { id: "lnk_1", from: "ev_1", to: "ev_2", label: "Entry Window", color: "#7AD4E6" },
      { id: "lnk_2", from: "ev_2", to: "ev_3", label: "Hidden Sponsor", color: "#FFB4AB" }
    ]
  };

  let draftNode = { type: "clue", title: "", notes: "", revealed: true, affiliation: "", threatTrust: "Neutral", lastSeen: "", linkedNpc: "" };
  let draftLink = { from: "ev_1", to: "ev_2", label: "" };
  let playerPreview = false;
  let filterType = "ALL";
  let filterQuery = "";
  /** @type {string | null} */
  let editingNodeId = null;
  /** @type {string | null} */
  let editingLinkId = null;

  function load() {
    try {
      const w = /** @type {any} */ (window);
      const raw = (w.SR5StorageDB && w.SR5StorageDB.getItem(STORAGE_KEY))
        || (typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && Array.isArray(p.nodes) && Array.isArray(p.links)) {
          p.nodes = p.nodes.map((/** @type {any} */ n) => (n && typeof n === "object"
            ? { ...n, type: normalizeNodeType(n.type) }
            : n));
          boardState = p;
        }
      }
    } catch (_) {}
  }

  function save() {
    try {
      const w = /** @type {any} */ (window);
      const json = JSON.stringify(boardState);
      if (w.SR5StorageDB && typeof w.SR5StorageDB.setItem === "function") {
        w.SR5StorageDB.setItem(STORAGE_KEY, json);
      } else if (typeof localStorage !== "undefined") {
        localStorage.setItem(STORAGE_KEY, json);
      }
    } catch (_) {}
  }

  load();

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
    save();
    const w = /** @type {any} */ (window);
    if (w.AppStore && typeof w.AppStore.update === "function") {
      w.AppStore.update(() => {});
    }
  }

  /** @param {any} input */
  function addNode(input) {
    const src = input || {};
    const defaultX = 140 + (boardState.nodes.length * 110) % 660;
    const defaultY = 110 + (boardState.nodes.length * 75) % 280;
    const parsedX = Number(src.x ?? defaultX);
    const parsedY = Number(src.y ?? defaultY);
    const node = {
      id: src.id || ("ev_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5)),
      type: normalizeNodeType(src.type),
      title: String(src.title ?? "New Intel").trim() || "New Intel",
      notes: String(src.notes ?? ""),
      gmNotes: String(src.gmNotes ?? ""),
      x: Math.max(-800, Math.min(2400, Number.isFinite(parsedX) ? parsedX : defaultX)),
      y: Math.max(-600, Math.min(1800, Number.isFinite(parsedY) ? parsedY : defaultY)),
      revealed: src.revealed !== undefined ? Boolean(src.revealed) : true,
      addedBy: src.addedBy === "player" ? "player" : "gm",
      ...(src.sourceJournalId ? { sourceJournalId: String(src.sourceJournalId) } : {}),
      ...((src.type === "poi" || src.poi) ? {
        poi: {
          affiliation: String(src.poi?.affiliation ?? src.affiliation ?? "").trim(),
          threatTrust: String(src.poi?.threatTrust ?? src.threatTrust ?? "Neutral").trim(),
          lastSeen: String(src.poi?.lastSeen ?? src.lastSeen ?? "").trim(),
          linkedNpc: String(src.poi?.linkedNpc ?? src.linkedNpc ?? "").trim(),
          linkedNpcId: String(src.poi?.linkedNpcId ?? src.linkedNpcId ?? "").trim(),
          linkedNpcSnapshotName: String(src.poi?.linkedNpcSnapshotName ?? src.linkedNpcSnapshotName ?? "").trim(),
          linkedNpcStatus: String(src.poi?.linkedNpcStatus ?? src.linkedNpcStatus ?? "").trim()
        }
      } : {})
    };
    boardState.nodes.push(node);
    save();
    return node;
  }

  /**
   * Synkar en spelarsäker Session Journal-post till Bevistavlan (deduplicerad).
   * Rensar alltid ev. GM-sekretessfält (gmOnly / gmPrivate).
   * @param {any} entry
   */
  function importFromJournalEntry(entry) {
    if (!entry || typeof entry !== "object") return null;
    if (entry.gmOnly) return null; // Fail-closed: skicka aldrig GM-only-poster till spelarbrädet
    const jId = String(entry.id || entry.title || "");
    const existing = jId ? boardState.nodes.find((n) => n.sourceJournalId === jId) : null;
    if (existing) return existing;
    const rawSummary = String(entry.summary || entry.notes || "").trim();
    const safeNotes = rawSummary.length > 220 ? rawSummary.slice(0, 217) + "..." : rawSummary;
    const typeLower = String(entry.type || "").toLowerCase();
    const mappedType = /npc|contact|person/.test(typeLower)
      ? "poi"
      : (/location|site|place/.test(typeLower) ? "location" : (/paydata|matrix|hack/.test(typeLower) ? "datachip" : "clue"));
    const node = addNode({
      type: mappedType,
      title: String(entry.title || "Journal Intel").trim(),
      notes: safeNotes,
      revealed: true,
      addedBy: "player",
      sourceJournalId: jId
    });
    rerender();
    return node;
  }

  /** @param {string} t */
  function setFilterType(t) { filterType = String(t || "ALL"); rerender(); }
  /** @param {string} q */
  function setFilterQuery(q) { filterQuery = String(q || ""); rerender(); }

  /** @param {string} fromId @param {string} toId @param {string} [label] @param {string} [color] */
  function addLink(fromId, toId, label, color) {
    if (!fromId || !toId || fromId === toId) return null;
    const targetNode = boardState.nodes.find((n) => n.id === toId);
    const autoColor = targetNode ? (NODE_TYPES[targetNode.type]?.color ?? "#7AD4E6") : "#7AD4E6";
    const link = {
      id: "lnk_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5),
      from: fromId,
      to: toId,
      label: String(label ?? ""),
      color: color || autoColor
    };
    boardState.links.push(link);
    save();
    return link;
  }

  /** @param {string} id */
  function removeLink(id) {
    boardState.links = boardState.links.filter((l) => l.id !== id);
    rerender();
  }

  /** @param {string} id */
  function toggleReveal(id) {
    const n = boardState.nodes.find((x) => x.id === id);
    if (!n) return;
    n.revealed = !n.revealed;
    rerender();
  }

  /** @param {string} id */
  function removeNode(id) {
    if (editingNodeId === id) editingNodeId = null;
    boardState.nodes = boardState.nodes.filter((n) => n.id !== id);
    boardState.links = boardState.links.filter((l) => l.from !== id && l.to !== id);
    rerender();
  }

  /** @param {string} id */
  function startEditNode(id) {
    editingNodeId = id || null;
    rerender();
  }

  function cancelEditNode() {
    editingNodeId = null;
    rerender();
  }

  /** @param {string} id @param {Record<string, any>} patch */
  function updateNode(id, patch) {
    const n = boardState.nodes.find((x) => x.id === id);
    if (!n || !patch || typeof patch !== "object") return null;
    if (patch.type !== undefined) n.type = normalizeNodeType(patch.type);
    if (patch.title !== undefined) {
      const clean = String(patch.title).trim();
      if (clean) n.title = clean;
    }
    if (patch.notes !== undefined) n.notes = String(patch.notes);
    if (patch.gmNotes !== undefined) n.gmNotes = String(patch.gmNotes);
    if (patch.revealed !== undefined) n.revealed = Boolean(patch.revealed);
    if (n.type === "poi" || patch.poi || patch.affiliation !== undefined || patch.threatTrust !== undefined || patch.lastSeen !== undefined || patch.linkedNpc !== undefined) {
      n.poi = n.poi || {};
      const srcPoi = patch.poi && typeof patch.poi === "object" ? patch.poi : patch;
      if (srcPoi.affiliation !== undefined) n.poi.affiliation = String(srcPoi.affiliation).trim();
      if (srcPoi.threatTrust !== undefined) n.poi.threatTrust = String(srcPoi.threatTrust).trim();
      if (srcPoi.lastSeen !== undefined) n.poi.lastSeen = String(srcPoi.lastSeen).trim();
      if (srcPoi.linkedNpc !== undefined) n.poi.linkedNpc = String(srcPoi.linkedNpc).trim();
      if (srcPoi.linkedNpcId !== undefined) n.poi.linkedNpcId = String(srcPoi.linkedNpcId).trim();
      if (srcPoi.linkedNpcSnapshotName !== undefined) n.poi.linkedNpcSnapshotName = String(srcPoi.linkedNpcSnapshotName).trim();
      if (srcPoi.linkedNpcStatus !== undefined) n.poi.linkedNpcStatus = String(srcPoi.linkedNpcStatus).trim();
    }
    rerender();
    return n;
  }

  /**
   * Löser en kopplad NPC-referens mot NPC Library (stöder både kanoniskt linkedNpcId och äldre fritextnamn).
   * @param {any} node
   */
  function resolveNpcLink(node) {
    const poi = node?.poi;
    if (!poi) return null;
    const gmPro = typeof window !== "undefined" ? window.SR5GMPro : null;
    if (poi.linkedNpcId) {
      const live = gmPro?.findNpcByIdOrName?.(poi.linkedNpcId) || null;
      if (live) {
        return {
          linked: true,
          id: live.id,
          name: live.name,
          pr: live.pr,
          status: live.status || "alive",
          deleted: false
        };
      }
      return {
        linked: true,
        id: poi.linkedNpcId,
        name: poi.linkedNpcSnapshotName || poi.linkedNpc || "Unknown NPC",
        pr: null,
        status: poi.linkedNpcStatus === "kia" ? "kia" : "deleted",
        deleted: true
      };
    }
    // Bakåtkompatibel upplösning av äldre fritext-länkar sparade före v2.1
    if (poi.linkedNpc && gmPro?.findNpcByIdOrName) {
      const legacyMatch = gmPro.findNpcByIdOrName(poi.linkedNpc);
      if (legacyMatch) {
        poi.linkedNpcId = legacyMatch.id;
        poi.linkedNpcSnapshotName = legacyMatch.name;
        poi.linkedNpcStatus = legacyMatch.status || "alive";
        save();
        return {
          linked: true,
          id: legacyMatch.id,
          name: legacyMatch.name,
          pr: legacyMatch.pr,
          status: legacyMatch.status || "alive",
          deleted: false
        };
      }
    }
    return null;
  }

  /**
   * GM-only: Kopplar valfritt POI-kort (även spelarskapade kort) till en NPC i NPC Library
   * utan att ändra spelarens egen titel eller anteckning.
   * @param {string} nodeId
   * @param {string} npcId
   */
  function linkCardToNpc(nodeId, npcId) {
    const n = boardState.nodes.find((x) => x.id === nodeId);
    if (!n) return null;
    n.poi = n.poi || { affiliation: "", threatTrust: "Neutral", lastSeen: "", linkedNpc: "" };
    const cleanId = String(npcId || "").trim();
    if (!cleanId) {
      n.poi.linkedNpcId = "";
      n.poi.linkedNpcSnapshotName = "";
      n.poi.linkedNpcStatus = "";
      if (n.addedBy !== "player") n.poi.linkedNpc = "";
      rerender();
      return n;
    }
    const live = window.SR5GMPro?.findNpcByIdOrName?.(cleanId) || null;
    n.poi.linkedNpcId = live ? live.id : cleanId;
    n.poi.linkedNpcSnapshotName = live ? live.name : cleanId;
    n.poi.linkedNpcStatus = live ? (live.status || "alive") : "alive";
    // För GM-kort uppdateras även läsbar etikett; för spelarkort behålls spelarens titel/text orörd
    if (n.addedBy !== "player" && live) {
      n.poi.linkedNpc = `${live.name} (PR ${live.pr})`;
    }
    rerender();
    return n;
  }

  /**
   * Tar emot namnbyte, dödsstatus eller radering från NPC Library och uppdaterar alla länkade kort.
   * @param {{ type: string, id?: string, oldName?: string, newName?: string, status?: string }} ev
   */
  function onNpcLibraryChange(ev) {
    if (!ev || typeof ev !== "object") return 0;
    let touched = 0;
    const oldLow = String(ev.oldName || "").trim().toLowerCase();
    for (const n of boardState.nodes) {
      if (!n.poi) continue;
      const matchesId = Boolean(ev.id && n.poi.linkedNpcId === ev.id);
      const legacyClean = String(n.poi.linkedNpc || "").replace(/\s*\(PR\s*\d+\)\s*$/i, "").trim().toLowerCase();
      const matchesLegacy = Boolean(!n.poi.linkedNpcId && oldLow && legacyClean === oldLow);
      if (!matchesId && !matchesLegacy) continue;
      if (ev.id) n.poi.linkedNpcId = ev.id;
      if (ev.type === "rename" && ev.newName) {
        n.poi.linkedNpcSnapshotName = ev.newName;
        if (n.addedBy !== "player") {
          n.poi.linkedNpc = ev.newName;
          if (oldLow && String(n.title || "").trim().toLowerCase() === oldLow) {
            n.title = ev.newName;
          }
        }
        touched++;
      } else if (ev.type === "status" && ev.status) {
        n.poi.linkedNpcStatus = ev.status;
        if (ev.newName) n.poi.linkedNpcSnapshotName = ev.newName;
        touched++;
      } else if (ev.type === "delete") {
        n.poi.linkedNpcSnapshotName = n.poi.linkedNpcSnapshotName || ev.oldName || n.poi.linkedNpc || "Deleted NPC";
        n.poi.linkedNpcStatus = "deleted";
        touched++;
      }
    }
    if (touched > 0) save();
    return touched;
  }

  /**
   * Slår ihop två kort på Bevistavlan (t.ex. ett spelarkort + ett GM-kort, gäller alla korttyper).
   * - Behåller information från båda korten (titel, anteckningar, POI-fält, kopplingar).
   * - Avslöjar det sammanslagna kortet (revealed = true) för spelarna, men håller gmNotes & GM NPC-länk strikt dolda.
   * - Kopplar om alla anslutna länkar från sourceId till targetId och rensar självloopar/dubbletter.
   * @param {string} targetId
   * @param {string} sourceId
   */
  function mergeNodes(targetId, sourceId) {
    if (!targetId || !sourceId || targetId === sourceId) return null;
    const target = boardState.nodes.find((n) => n.id === targetId);
    const source = boardState.nodes.find((n) => n.id === sourceId);
    if (!target || !source) return null;

    const combineText = (a, b, sep = " | ") => {
      const sa = String(a || "").trim();
      const sb = String(b || "").trim();
      if (!sa) return sb;
      if (!sb) return sa;
      if (sa.toLowerCase().includes(sb.toLowerCase())) return sa;
      if (sb.toLowerCase().includes(sa.toLowerCase())) return sb;
      return `${sa}${sep}${sb}`;
    };

    const srcTitle = source.title;
    target.title = combineText(target.title, source.title, " / ");
    target.notes = combineText(target.notes, source.notes, " | ");
    target.gmNotes = combineText(target.gmNotes, source.gmNotes, " | ");
    target.revealed = true;
    if (source.type === "poi" && target.type !== "poi") {
      target.type = "poi";
    }

    if (target.type === "poi" || target.poi || source.poi) {
      const tp = target.poi || {};
      const sp = source.poi || {};
      target.poi = {
        affiliation: combineText(tp.affiliation, sp.affiliation, " / "),
        threatTrust: (tp.threatTrust && tp.threatTrust !== "Neutral") ? tp.threatTrust : (sp.threatTrust || tp.threatTrust || "Neutral"),
        lastSeen: combineText(tp.lastSeen, sp.lastSeen, " / "),
        linkedNpc: combineText(tp.linkedNpc, sp.linkedNpc, " / "),
        linkedNpcId: tp.linkedNpcId || sp.linkedNpcId || "",
        linkedNpcSnapshotName: tp.linkedNpcSnapshotName || sp.linkedNpcSnapshotName || "",
        linkedNpcStatus: tp.linkedNpcStatus || sp.linkedNpcStatus || ""
      };
    }

    // Koppla om alla länkar som pekade på sourceId till targetId och ta bort självloopar/dubbletter
    const seenLinks = new Set();
    const nextLinks = [];
    for (const l of boardState.links) {
      const from = l.from === sourceId ? targetId : l.from;
      const to = l.to === sourceId ? targetId : l.to;
      if (from === to) continue;
      const sig = `${from}->${to}::${String(l.label || "").toLowerCase()}`;
      if (seenLinks.has(sig)) continue;
      seenLinks.add(sig);
      nextLinks.push({ ...l, from, to });
    }
    boardState.links = nextLinks;

    if (editingNodeId === sourceId) editingNodeId = null;
    boardState.nodes = boardState.nodes.filter((n) => n.id !== sourceId);
    rerender();
    if (typeof window !== "undefined" && window.SR5Toast) {
      window.SR5Toast.success(`Merged "${srcTitle}" into "${target.title}" (revealed; GM notes stay private).`);
    }
    return target;
  }

  /** @param {string} id */
  function startEditLink(id) {
    editingLinkId = id || null;
    rerender();
  }

  function cancelEditLink() {
    editingLinkId = null;
    rerender();
  }

  /** @param {string} id @param {Record<string, any>} patch */
  function updateLink(id, patch) {
    const l = boardState.links.find((x) => x.id === id);
    if (!l || !patch || typeof patch !== "object") return null;
    if (patch.label !== undefined) l.label = String(patch.label).trim();
    if (patch.color !== undefined && patch.color) l.color = String(patch.color);
    rerender();
    return l;
  }

  /**
   * Bygger fristående SVG för export i Matrix Host Tactical Format.
   * @param {{ playerSafe?: boolean }} [opts]
   */
  function buildExportSvg(opts) {
    const useSafe = Boolean(opts?.playerSafe);
    const data = useSafe ? getPlayerSafeSnapshot() : boardState;
    const byId = new Map(data.nodes.map((n) => [n.id, n]));
    const parOffsets = computeParallelOffsets(data.links);
    const linksSvg = data.links.map((l) => {
      const a = byId.get(l.from);
      const b = byId.get(l.to);
      if (!a || !b) return "";
      const geom = computeOrthogonalLink(a, b, l.bendOffset || 0, parOffsets.get(l.id) || 0);
      const col = esc(l.color || "#7AD4E6");
      return `<g><path d="${geom.d}" fill="none" stroke="${col}" stroke-width="1.8" stroke-dasharray="5 3" opacity="0.86" /><circle cx="${geom.x1}" cy="${geom.y1}" r="2.6" fill="${col}" /><circle cx="${geom.x2}" cy="${geom.y2}" r="2.6" fill="${col}" />${l.label ? `<text x="${geom.lx}" y="${geom.ly - 8}" text-anchor="middle" fill="#E2E2E9" font-size="9.5" font-family="monospace" font-weight="700" paint-order="stroke" stroke="#0d1118" stroke-width="3">${esc(l.label)}</text>` : ""}</g>`;
    }).join("");
    const nodesSvg = data.nodes.map((n) => {
      const meta = NODE_TYPES[n.type] || NODE_TYPES.clue;
      const titleTrim = n.title.length > 20 ? `${n.title.slice(0, 18)}...` : n.title;
      const noteTrim = n.notes ? (n.notes.length > 24 ? `${n.notes.slice(0, 22)}...` : n.notes) : "";
      const tx = Math.round(n.x - NODE_W / 2);
      const ty = Math.round(n.y - NODE_H / 2);
      return `<g transform="translate(${tx}, ${ty})">${renderNodeShape(n)}<text x="15" y="16" fill="${meta.color}" font-size="8.5" font-family="monospace" font-weight="700">${esc(meta.label.toUpperCase())}</text><text x="15" y="32" fill="#FFFFFF" font-size="10.5" font-family="monospace" font-weight="700">${esc(titleTrim)}</text>${noteTrim ? `<text x="15" y="45" fill="#9EB3C2" font-size="8" font-family="monospace">${esc(noteTrim)}</text>` : ""}</g>`;
    }).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 420" width="960" height="420"><rect width="960" height="420" fill="#0D1118" /><defs><pattern id="ev-exp-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(122,212,230,0.08)" stroke-width="1"/></pattern></defs><rect width="960" height="420" fill="url(#ev-exp-grid)" />${linksSvg}${nodesSvg}</svg>`;
  }

  /** @param {boolean} [playerSafe] */
  function exportBoardSvg(playerSafe) {
    const svgStr = buildExportSvg({ playerSafe: Boolean(playerSafe || playerPreview) });
    const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_evidence_board.svg";
    a.click();
    URL.revokeObjectURL(a.href);
    return svgStr;
  }

  /** @param {boolean} [playerSafe] */
  function exportBoardJson(playerSafe) {
    const src = (playerSafe || playerPreview) ? getPlayerSafeSnapshot() : boardState;
    const payload = {
      format: "SixthWorldNexus.EvidenceBoard.v1",
      exportedAt: new Date().toISOString(),
      nodes: src.nodes,
      links: src.links
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_evidence_board.json";
    a.click();
    URL.revokeObjectURL(a.href);
    return payload;
  }

  /**
   * Fail-closed JSON-import för bevistavlan: avvisar ogiltigt format utan att mutera befintligt tillstånd.
   * @param {any} rawOrObj
   */
  function importBoardJsonData(rawOrObj) {
    try {
      const data = typeof rawOrObj === "string" ? JSON.parse(rawOrObj) : rawOrObj;
      if (!data || typeof data !== "object" || !Array.isArray(data.nodes) || !Array.isArray(data.links)) {
        return { ok: false, error: "Invalid Evidence Board JSON: expected nodes[] and links[] arrays." };
      }
      const cleanNodes = data.nodes
        .filter((/** @type {any} */ n) => n && typeof n === "object" && String(n.title || "").trim())
        .map((/** @type {any} */ n, /** @type {number} */ idx) => ({
          id: String(n.id || `ev_imp_${Date.now().toString(36)}_${idx}`),
          type: normalizeNodeType(n.type),
          title: String(n.title).trim(),
          notes: String(n.notes ?? ""),
          x: Math.max(-800, Math.min(2400, Number.isFinite(Number(n.x)) ? Number(n.x) : 140 + (idx % 4) * 220)),
          y: Math.max(-600, Math.min(1800, Number.isFinite(Number(n.y)) ? Number(n.y) : 120 + Math.floor(idx / 4) * 120)),
          revealed: n.revealed !== undefined ? Boolean(n.revealed) : true,
          addedBy: n.addedBy === "player" ? "player" : "gm",
          ...(n.poi && typeof n.poi === "object" ? {
            poi: {
              affiliation: String(n.poi.affiliation ?? "").trim(),
              threatTrust: String(n.poi.threatTrust ?? "Neutral").trim(),
              lastSeen: String(n.poi.lastSeen ?? "").trim(),
              linkedNpc: String(n.poi.linkedNpc ?? "").trim()
            }
          } : {})
        }));
      const validIds = new Set(cleanNodes.map((/** @type {any} */ n) => n.id));
      const cleanLinks = data.links
        .filter((/** @type {any} */ l) => l && typeof l === "object" && validIds.has(String(l.from)) && validIds.has(String(l.to)) && String(l.from) !== String(l.to))
        .map((/** @type {any} */ l, /** @type {number} */ idx) => ({
          id: String(l.id || `lnk_imp_${Date.now().toString(36)}_${idx}`),
          from: String(l.from),
          to: String(l.to),
          label: String(l.label ?? ""),
          color: String(l.color || "#7AD4E6"),
          ...(Number.isFinite(Number(l.bendOffset)) ? { bendOffset: Number(l.bendOffset) } : {})
        }));
      boardState = { nodes: cleanNodes, links: cleanLinks };
      editingNodeId = null;
      editingLinkId = null;
      rerender();
      return { ok: true, nodeCount: cleanNodes.length, linkCount: cleanLinks.length };
    } catch (err) {
      return { ok: false, error: String(/** @type {any} */ (err)?.message || err) };
    }
  }

  /** @param {HTMLInputElement} inputEl */
  function importBoardJsonFile(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const w = /** @type {any} */ (window);
      const res = importBoardJsonData(String(ev.target?.result || ""));
      if (w.SR5Toast) {
        if (res.ok) w.SR5Toast.success(`Imported ${res.nodeCount} card(s) and ${res.linkCount} link(s).`);
        else w.SR5Toast.error(res.error || "Could not import Evidence Board JSON.");
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  function getPlayerSafeSnapshot() {
    const visibleNodes = boardState.nodes.filter((n) => n.revealed);
    const visIds = new Set(visibleNodes.map((n) => n.id));
    const visibleLinks = boardState.links.filter((l) => visIds.has(l.from) && visIds.has(l.to));
    return {
      nodes: visibleNodes.map((n) => {
        const clone = { ...n };
        // Strippa strikt GM-anteckningar så ingen GM-sekretess läcker till spelarevyn
        delete clone.gmNotes;
        if (clone.poi && typeof clone.poi === "object") {
          // Strippa strikt GM-interna NPC-länkar så ingen GM-data läcker till spelarevyn
          const safePoi = {
            affiliation: clone.poi.affiliation || "",
            threatTrust: clone.poi.threatTrust || "Neutral",
            lastSeen: clone.poi.lastSeen || ""
          };
          if (clone.addedBy !== "player" && clone.poi.linkedNpc && !clone.poi.linkedNpcId) {
            safePoi.linkedNpc = clone.poi.linkedNpc;
          }
          clone.poi = safePoi;
        }
        return clone;
      }),
      links: visibleLinks.map((l) => ({ ...l }))
    };
  }

  function pushToTableMode() {
    const w = /** @type {any} */ (window);
    const safe = getPlayerSafeSnapshot();
    if (w.SR5TableSync && typeof w.SR5TableSync.broadcastGmSnapshot === "function") {
      w.SR5TableSync.broadcastGmSnapshot({ evidenceBoard: safe });
    }
    if (w.SR5Toast) {
      w.SR5Toast.success(`Pushed ${safe.nodes.length} revealed clue(s) to Table Mode.`);
    }
    return safe;
  }

  /** @param {string} k @param {any} v */
  function setDraftNode(k, v) {
    /** @type {any} */ (draftNode)[k] = k === "revealed" ? Boolean(v) : String(v ?? "");
    if (k === "type") rerender();
  }

  /** @param {string} k @param {any} v */
  function setDraftLink(k, v) {
    /** @type {any} */ (draftLink)[k] = String(v ?? "");
  }

  function togglePlayerPreview() {
    playerPreview = !playerPreview;
    rerender();
  }

  /** @param {string} [mode] */
  function submitDraftNode(mode) {
    if (!String(draftNode.title ?? "").trim()) return;
    const isPlayerMode = mode === "player";
    const linkedNpcId = !isPlayerMode ? String(draftNode.linkedNpcId || "").trim() : "";
    const liveNpc = linkedNpcId ? window.SR5GMPro?.findNpcByIdOrName?.(linkedNpcId) : null;
    addNode({
      ...draftNode,
      linkedNpcId: liveNpc ? liveNpc.id : linkedNpcId,
      linkedNpcSnapshotName: liveNpc ? liveNpc.name : "",
      linkedNpcStatus: liveNpc ? (liveNpc.status || "alive") : "",
      linkedNpc: liveNpc ? `${liveNpc.name} (PR ${liveNpc.pr})` : (draftNode.linkedNpc || ""),
      revealed: isPlayerMode ? true : Boolean(draftNode.revealed),
      addedBy: isPlayerMode ? "player" : "gm"
    });
    draftNode.title = "";
    draftNode.notes = "";
    draftNode.gmNotes = "";
    draftNode.affiliation = "";
    draftNode.lastSeen = "";
    draftNode.linkedNpc = "";
    draftNode.linkedNpcId = "";
    rerender();
  }

  function submitDraftLink() {
    if (!draftLink.from || !draftLink.to || draftLink.from === draftLink.to) return;
    addLink(draftLink.from, draftLink.to, draftLink.label);
    draftLink.label = "";
    rerender();
  }

  /**
   * Beräknar ortogonal kabelväg (90°) mellan två noder med ankarpunkter på närmaste sida,
   * stöd för parallell förskjutning (parallelOffset) samt valfri enpunkts-böjning (bendOffset).
   * @param {{ x: number, y: number }} a
   * @param {{ x: number, y: number }} b
   * @param {number} [bendOffset]
   * @param {number} [parallelOffset]
   */
  function computeOrthogonalLink(a, b, bendOffset = 0, parallelOffset = 0) {
    const hw = NODE_W / 2;
    const hh = NODE_H / 2;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const bend = Number.isFinite(Number(bendOffset)) ? Math.round(Number(bendOffset)) : 0;
    const par = Number.isFinite(Number(parallelOffset)) ? Math.round(Number(parallelOffset)) : 0;

    if (Math.abs(dx) >= Math.abs(dy)) {
      const dir = dx >= 0 ? 1 : -1;
      const x1 = a.x + dir * hw;
      const y1 = a.y + par;
      const x2 = b.x - dir * hw;
      const y2 = b.y + par;
      const midX = Math.round((x1 + x2) / 2) + bend;
      const midY = Math.round((y1 + y2) / 2);
      return {
        d: `M ${x1} ${y1} H ${midX} V ${y2} H ${x2}`,
        x1, y1, x2, y2,
        lx: midX,
        ly: midY,
        hx: midX,
        hy: midY,
        axis: "x"
      };
    }
    const dir = dy >= 0 ? 1 : -1;
    const x1 = a.x + par;
    const y1 = a.y + dir * hh;
    const x2 = b.x + par;
    const y2 = b.y - dir * hh;
    const midX = Math.round((x1 + x2) / 2);
    const midY = Math.round((y1 + y2) / 2) + bend;
    return {
      d: `M ${x1} ${y1} V ${midY} H ${x2} V ${y2}`,
      x1, y1, x2, y2,
      lx: midX,
      ly: midY,
      hx: midX,
      hy: midY,
      axis: "y"
    };
  }

  /**
   * Beräknar parallell förskjutning per länk så att flera kablar mellan samma nodpar aldrig överlappar.
   * @param {Array<{ id: string, from: string, to: string }>} links
   */
  function computeParallelOffsets(links) {
    /** @type {Map<string, string[]>} */
    const pairGroups = new Map();
    for (const l of links) {
      const pairKey = [l.from, l.to].sort().join("__");
      if (!pairGroups.has(pairKey)) pairGroups.set(pairKey, []);
      pairGroups.get(pairKey)?.push(l.id);
    }
    /** @type {Map<string, number>} */
    const offsets = new Map();
    for (const ids of pairGroups.values()) {
      const n = ids.length;
      ids.forEach((id, i) => {
        offsets.set(id, n <= 1 ? 0 : Math.round((i - (n - 1) / 2) * 14));
      });
    }
    return offsets;
  }

  function resetLayout() {
    boardState.links.forEach((l) => { l.bendOffset = 0; });
    boardState.nodes.forEach((n, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      n.x = 180 + col * 290;
      n.y = 120 + row * 130;
    });
    rerender();
  }

  /**
   * Renderar semantisk nodform i exakt Matrix Host Tactical Format (0..NODE_W, 0..NODE_H).
   * @param {{ type: string, revealed: boolean }} n
   */
  function renderNodeShape(n) {
    const meta = NODE_TYPES[n.type] || NODE_TYPES.clue;
    const w = NODE_W;
    const h = NODE_H;
    const cy = h / 2;
    const dash = n.revealed ? "" : 'stroke-dasharray="4 3"';
    const sw = n.revealed ? "1.7" : "1.4";

    if (meta.shape === "octagon") {
      const ch = 11;
      const pts = `${ch},0 ${w - ch},0 ${w},${ch} ${w},${h - ch} ${w - ch},${h} ${ch},${h} 0,${h - ch} 0,${ch}`;
      return `<polygon points="${pts}" fill="${meta.fill}" stroke="${meta.color}" stroke-width="${sw}" ${dash} />`;
    }
    if (meta.shape === "hexagon" || meta.shape === "danger") {
      const hx = 12;
      const pts = `${hx},0 ${w - hx},0 ${w},${cy} ${w - hx},${h} ${hx},${h} 0,${cy}`;
      return `<polygon points="${pts}" fill="${meta.fill}" stroke="${meta.color}" stroke-width="${sw}" ${dash} />`;
    }
    if (meta.shape === "file") {
      const pts = `0,0 ${w - 13},0 ${w},13 ${w},${h} 0,${h}`;
      const fold = `M ${w - 13} 0 V 13 H ${w}`;
      return `<polygon points="${pts}" fill="${meta.fill}" stroke="${meta.color}" stroke-width="${sw}" ${dash} /><path d="${fold}" fill="none" stroke="${meta.color}" stroke-width="1.2" />`;
    }
    return `<rect x="0" y="0" width="${w}" height="${h}" rx="7" fill="${meta.fill}" stroke="${meta.color}" stroke-width="${sw}" ${dash} />`;
  }

  let showFullLegend = false;

  function toggleFullLegend() {
    showFullLegend = !showFullLegend;
    rerender();
  }

  function renderLegend(visibleNodes) {
    const allKeys = [
      ["poi", "POI"],
      ["clue", "Clue"],
      ["location", "Location"],
      ["datachip", "Datachip"],
      ["credstick", "Credstick"],
      ["commlink", "Commlink"],
      ["sin", "Fake SIN"],
      ["ballistics", "Ballistics"],
      ["drone", "Drone"],
      ["suspect", "Suspect"]
    ];
    const usedSet = new Set((Array.isArray(visibleNodes) ? visibleNodes : []).map(n => String(n?.type || "clue")));
    const filterActive = usedSet.size > 0 && !showFullLegend;
    const legendKeys = filterActive ? allKeys.filter(([k]) => usedSet.has(k)) : allKeys;
    const displayKeys = legendKeys.length ? legendKeys : allKeys;
    return `
      <div class="swn-map-legend mono flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="swn-map-legend-title">Legend:</span>
          ${displayKeys.map(([k, lbl]) => {
            const meta = NODE_TYPES[k] || NODE_TYPES.clue;
            return `<span class="swn-map-legend-item">${renderPinGlyph(k, meta.color)}<span>${lbl}</span></span>`;
          }).join("")}
        </div>
        ${usedSet.size > 0 && usedSet.size < allKeys.length ? `
          <button type="button" onclick="SR5EvidenceBoard.toggleFullLegend()" class="md-btn-outlined py-0 px-1.5 text-[10px] shrink-0">
            ${showFullLegend ? `Active Only (${usedSet.size})` : `+ All Types (${allKeys.length})`}
          </button>
        ` : ""}
      </div>
    `;
  }

  /**
   * Kopplar direkt mus- & touch-drag på varje nod i SVG-tavlan (utan att störa SR5SvgCanvas pan/zoom).
   * Använder getScreenCTM().inverse() för 1:1 världskoordinater vid alla zoomnivåer.
   */
  function bindInteractiveCanvas() {
    const w = /** @type {any} */ (window);
    if (w.SR5SvgCanvas && typeof w.SR5SvgCanvas.mount === "function") {
      w.SR5SvgCanvas.mount(CANVAS_ID);
    }
    const stage = document.getElementById(`${CANVAS_ID}-stage`);
    const svg = /** @type {SVGSVGElement | null} */ (/** @type {unknown} */ (document.getElementById(CANVAS_ID)));
    const vp = /** @type {SVGGElement | null} */ (/** @type {unknown} */ (document.getElementById(`${CANVAS_ID}-vp`)));
    if (!stage || !svg || !vp) return;
    if (stage.dataset.evDragBound === "1") return;
    stage.dataset.evDragBound = "1";

    /** @type {{ kind: "node", id: string, node: any, el: SVGGElement, pointerId: number, offX: number, offY: number } | { kind: "bend", id: string, link: any, axis: "x" | "y", startWorld: number, startBend: number, pointerId: number } | null} */
    let activeDrag = null;

    /** @param {PointerEvent} ev */
    const clientToWorld = (ev) => {
      const ctm = vp.getScreenCTM();
      if (!ctm) return { x: 0, y: 0 };
      const pt = svg.createSVGPoint();
      pt.x = ev.clientX;
      pt.y = ev.clientY;
      const worldPt = pt.matrixTransform(ctm.inverse());
      return { x: worldPt.x, y: worldPt.y };
    };

    const updateConnectedLinksDom = () => {
      const viewData = playerPreview ? getPlayerSafeSnapshot() : boardState;
      const byId = new Map(viewData.nodes.map((n) => [n.id, n]));
      const parOffsets = computeParallelOffsets(viewData.links);
      viewData.links.forEach((l) => {
        const a = byId.get(l.from);
        const b = byId.get(l.to);
        if (!a || !b) return;
        const geom = computeOrthogonalLink(a, b, l.bendOffset || 0, parOffsets.get(l.id) || 0);
        const pathEl = document.getElementById(`ev-link-path-${l.id}`);
        if (pathEl) pathEl.setAttribute("d", geom.d);
        const c1 = document.getElementById(`ev-link-c1-${l.id}`);
        if (c1) { c1.setAttribute("cx", String(geom.x1)); c1.setAttribute("cy", String(geom.y1)); }
        const c2 = document.getElementById(`ev-link-c2-${l.id}`);
        if (c2) { c2.setAttribute("cx", String(geom.x2)); c2.setAttribute("cy", String(geom.y2)); }
        const lbl = document.getElementById(`ev-link-lbl-${l.id}`);
        if (lbl) { lbl.setAttribute("x", String(geom.lx)); lbl.setAttribute("y", String(geom.ly - 8)); }
        const bendEl = document.getElementById(`ev-link-bend-${l.id}`);
        if (bendEl) { bendEl.setAttribute("cx", String(geom.hx)); bendEl.setAttribute("cy", String(geom.hy)); }
      });
    };

    // Capture-fas så nod-drag och desktop/tablet bend-handle fångas före SR5SvgCanvas bakgrundspanorering
    stage.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 && ev.pointerType === "mouse") return;
      const target = /** @type {Element | null} */ (ev.target);

      // 1. Desktop/Tablet-only bend-handle på länkar (>= 768px)
      const bendEl = target?.closest ? target.closest("[data-ev-bend]") : null;
      if (bendEl && (window.innerWidth || 1024) >= 768) {
        const linkId = bendEl.getAttribute("data-ev-bend");
        const link = boardState.links.find((l) => l.id === linkId);
        const a = link ? boardState.nodes.find((n) => n.id === link.from) : null;
        const b = link ? boardState.nodes.find((n) => n.id === link.to) : null;
        if (link && a && b) {
          ev.stopPropagation();
          ev.preventDefault();
          const geom = computeOrthogonalLink(a, b, link.bendOffset || 0, 0);
          const pos = clientToWorld(ev);
          activeDrag = {
            kind: "bend",
            id: link.id,
            link,
            axis: geom.axis,
            startWorld: geom.axis === "x" ? pos.x : pos.y,
            startBend: Number(link.bendOffset || 0),
            pointerId: ev.pointerId
          };
          try { stage.setPointerCapture(ev.pointerId); } catch (_) {}
          return;
        }
      }

      // 2. Nod-drag (mus & touch)
      const nodeEl = /** @type {SVGGElement | null} */ (target?.closest ? target.closest("[data-ev-node]") : null);
      if (!nodeEl) return;
      const id = nodeEl.getAttribute("data-ev-node");
      const node = boardState.nodes.find((n) => n.id === id);
      if (!id || !node) return;

      ev.stopPropagation();
      ev.preventDefault();
      const pos = clientToWorld(ev);
      activeDrag = {
        kind: "node",
        id,
        node,
        el: nodeEl,
        pointerId: ev.pointerId,
        offX: node.x - pos.x,
        offY: node.y - pos.y
      };
      nodeEl.style.cursor = "grabbing";
      try { stage.setPointerCapture(ev.pointerId); } catch (_) {}
    }, true);

    stage.addEventListener("pointermove", (ev) => {
      if (!activeDrag || ev.pointerId !== activeDrag.pointerId) return;
      ev.stopPropagation();
      ev.preventDefault();
      const pos = clientToWorld(ev);
      if (activeDrag.kind === "bend") {
        const delta = (activeDrag.axis === "x" ? pos.x : pos.y) - activeDrag.startWorld;
        activeDrag.link.bendOffset = Math.round(Math.max(-360, Math.min(360, activeDrag.startBend + delta)));
        updateConnectedLinksDom();
        return;
      }
      const nx = Math.round(Math.max(-800, Math.min(2400, pos.x + activeDrag.offX)));
      const ny = Math.round(Math.max(-600, Math.min(1800, pos.y + activeDrag.offY)));
      activeDrag.node.x = nx;
      activeDrag.node.y = ny;
      activeDrag.el.setAttribute("transform", `translate(${nx - NODE_W / 2}, ${ny - NODE_H / 2})`);
      updateConnectedLinksDom();
    }, true);

    /** @param {PointerEvent} ev */
    const endNodeDrag = (ev) => {
      if (!activeDrag || ev.pointerId !== activeDrag.pointerId) return;
      ev.stopPropagation();
      if (activeDrag.kind === "node") activeDrag.el.style.cursor = "grab";
      try { stage.releasePointerCapture(ev.pointerId); } catch (_) {}
      activeDrag = null;
      save();
    };

    stage.addEventListener("pointerup", endNodeDrag, true);
    stage.addEventListener("pointercancel", endNodeDrag, true);
  }

  /** @param {{ mode?: "gm" | "player" }} [opts] */
  function renderPanel(opts) {
    const w = /** @type {any} */ (window);
    const isPlayerBoard = opts?.mode === "player";
    const hideUnrevealed = isPlayerBoard || playerPreview;
    const baseData = hideUnrevealed ? getPlayerSafeSnapshot() : boardState;
    const qLow = filterQuery.trim().toLowerCase();
    const filteredNodes = baseData.nodes.filter((n) => {
      if (filterType !== "ALL" && n.type !== filterType) return false;
      if (qLow && !`${n.title} ${n.notes} ${n.poi?.affiliation || ""} ${n.poi?.linkedNpc || ""}`.toLowerCase().includes(qLow)) return false;
      return true;
    });
    const viewData = { nodes: filteredNodes, links: baseData.links };
    const nodeById = new Map(viewData.nodes.map((n) => [n.id, n]));

    const parOffsets = computeParallelOffsets(viewData.links);
    const linksSvg = viewData.links.map((l) => {
      const a = nodeById.get(l.from);
      const b = nodeById.get(l.to);
      if (!a || !b) return "";
      const geom = computeOrthogonalLink(a, b, l.bendOffset || 0, parOffsets.get(l.id) || 0);
      const col = esc(l.color || "#7AD4E6");
      return `
        <g class="swn-link-group">
          <path id="ev-link-path-${esc(l.id)}" d="${geom.d}" fill="none" stroke="${col}" stroke-width="1.8" stroke-dasharray="5 3" opacity="0.86" stroke-linecap="round" stroke-linejoin="round" />
          <circle id="ev-link-c1-${esc(l.id)}" cx="${geom.x1}" cy="${geom.y1}" r="2.6" fill="${col}" />
          <circle id="ev-link-c2-${esc(l.id)}" cx="${geom.x2}" cy="${geom.y2}" r="2.6" fill="${col}" />
          <circle id="ev-link-bend-${esc(l.id)}" class="swn-link-bend-handle" data-ev-bend="${esc(l.id)}" cx="${geom.hx}" cy="${geom.hy}" r="5.5" fill="#0d1118" stroke="${col}" stroke-width="1.8" style="cursor: ${geom.axis === 'x' ? 'ew-resize' : 'ns-resize'};"><title>Drag to slide cable elbow (Desktop &amp; Tablet)</title></circle>
          ${l.label ? `<text id="ev-link-lbl-${esc(l.id)}" x="${geom.lx}" y="${geom.ly - 8}" text-anchor="middle" fill="#E2E2E9" font-size="9.5" font-family="JetBrains Mono, monospace" font-weight="700" paint-order="stroke" stroke="#0d1118" stroke-width="3">${esc(l.label)}</text>` : ""}
        </g>
      `;
    }).join("");

    const nodesSvg = viewData.nodes.map((n) => {
      const meta = NODE_TYPES[n.type] || NODE_TYPES.clue;
      const titleTrim = n.title.length > 20 ? `${n.title.slice(0, 18)}…` : n.title;
      const noteTrim = n.notes ? (n.notes.length > 24 ? `${n.notes.slice(0, 22)}…` : n.notes) : "";
      const tx = Math.round(n.x - NODE_W / 2);
      const ty = Math.round(n.y - NODE_H / 2);
      return `
        <g data-ev-node="${esc(n.id)}" data-swn-node="ev_${esc(n.id)}" transform="translate(${tx}, ${ty})" style="cursor: grab; touch-action: none;">
          ${renderNodeShape(n)}
          <text x="15" y="16" fill="${meta.color}" font-size="8.5" font-family="JetBrains Mono, monospace" font-weight="700">${esc(meta.label.toUpperCase())}${n.revealed ? "" : " [HIDDEN]"}</text>
          <text x="15" y="32" fill="#FFFFFF" font-size="10.5" font-family="JetBrains Mono, monospace" font-weight="700">${esc(titleTrim)}</text>
          ${noteTrim ? `<text x="15" y="45" fill="#9EB3C2" font-size="8" font-family="JetBrains Mono, monospace">${esc(noteTrim)}</text>` : ""}
        </g>
      `;
    }).join("");

    const innerSvg = `
      <defs>
        <pattern id="ev-tactical-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(122,212,230,0.06)" stroke-width="1"/>
        </pattern>
      </defs>
      <rect x="-1200" y="-800" width="4000" height="3000" fill="url(#ev-tactical-grid)" />
      <g data-swn-fit-bounds="true">
        ${linksSvg}
        ${nodesSvg}
      </g>
    `;

    let canvasHtml = "";
    if (w.SR5SvgCanvas && typeof w.SR5SvgCanvas.renderShell === "function") {
      setTimeout(bindInteractiveCanvas, 0);
      canvasHtml = `
        <div class="space-y-2">
          ${renderLegend(viewData.nodes)}
          ${w.SR5SvgCanvas.renderShell(CANVAS_ID, innerSvg, {
            title: "Evidence Corkboard (Drag cards to move • Drag canvas to pan • Wheel / +/- to zoom)",
            height: 440,
            contentWidth: 960,
            contentHeight: 420
          })}
        </div>
      `;
    } else {
      canvasHtml = `
        <div class="space-y-2">
          ${renderLegend(viewData.nodes)}
          <div class="rounded overflow-hidden border" style="border-color:var(--md-outline-variant); background: radial-gradient(circle at 50% 45%, rgba(22,28,40,0.96), rgba(10,13,20,0.99));">
            <svg viewBox="0 0 960 420" class="w-full h-auto block select-none" role="img" aria-label="Evidence Corkboard Graph">${innerSvg}</svg>
          </div>
        </div>
      `;
    }

    return `
      <div class="space-y-4">
        <div class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span class="md-overline">${isPlayerBoard ? "Group Shared Intel &bull; Player-Safe Copy (Synced to GM)" : "Interactive Clue &amp; Intel Corkboard (GM Master)"}</span>
              <h2 class="md-headline">${isPlayerBoard ? "Team Evidence Board" : "Visual Evidence Board"}</h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="SR5EvidenceBoard.resetLayout()" class="md-btn-outlined py-1 px-2.5 text-xs" title="Reset card positions and cable bends to clean auto-layout">Reset Layout</button>
              <button type="button" onclick="SR5EvidenceBoard.exportBoardSvg(${isPlayerBoard ? "true" : "false"})" class="md-btn-outlined py-1 px-2.5 text-xs">Export .SVG</button>
              <button type="button" onclick="SR5EvidenceBoard.exportBoardJson(${isPlayerBoard ? "true" : "false"})" class="md-btn-outlined py-1 px-2.5 text-xs">Export .JSON</button>
              ${!isPlayerBoard ? `
                <label class="md-btn-outlined py-1 px-2.5 text-xs cursor-pointer">
                  <span>Import .JSON</span>
                  <input type="file" accept=".json" onchange="SR5EvidenceBoard.importBoardJsonFile(this)" class="hidden" />
                </label>
                <button type="button" onclick="SR5EvidenceBoard.togglePlayerPreview()" class="md-chip ${playerPreview ? "selected" : ""}">
                  ${playerPreview ? "Player-Safe Preview: ON" : "GM Full View"}
                </button>
                <button type="button" onclick="SR5EvidenceBoard.pushToTableMode()" class="md-btn-filled text-xs">Push Revealed to Table Mode</button>
              ` : `<span class="md-badge-primary px-2.5 py-1 mono text-[11px] font-bold">Two-Way GM Sync Active</span>`}
            </div>
          </div>

          <!-- FILTER & SEARCH TOOLBAR -->
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b md-divider">
            <div class="flex flex-wrap items-center gap-1">
              <button type="button" onclick="SR5EvidenceBoard.setFilterType('ALL')" class="md-chip py-0 px-2 text-[11px] ${filterType === "ALL" ? "selected" : ""}" style="height:24px;">All (${baseData.nodes.length})</button>
              ${["poi", "clue", "location", "datachip", "credstick", "commlink", "sin", "ballistics", "drone", "suspect"].map((k) => {
                const cnt = baseData.nodes.filter((n) => n.type === k).length;
                if (cnt === 0 && filterType !== k) return "";
                return `<button type="button" onclick="SR5EvidenceBoard.setFilterType('${k}')" class="md-chip py-0 px-2 text-[11px] inline-flex items-center gap-1 ${filterType === k ? "selected" : ""}" style="height:24px;">${renderPinGlyph(k, NODE_TYPES[k].color)}<span>${NODE_TYPES[k].label.split(" /")[0]} (${cnt})</span></button>`;
              }).join("")}
            </div>
            <input type="text" value="${esc(filterQuery)}" oninput="SR5EvidenceBoard.setFilterQuery(this.value)" placeholder="Filter cards, POI, affiliation..." class="md-input py-1 px-2.5 text-xs w-56" />
          </div>

          ${canvasHtml}

          <div class="space-y-4">
            <!-- NODE LIST -->
            <div class="space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="text-xs font-bold uppercase tracking-wider opacity-75">Evidence Cards (${filteredNodes.length})</div>
                <div class="text-[11px] opacity-65 mono">Drag any card directly on the board with mouse or touch.</div>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                ${filteredNodes.map((n) => {
                  const meta = NODE_TYPES[n.type] || NODE_TYPES.clue;
                  const canEdit = !isPlayerBoard || n.addedBy === "player";
                  const isEditing = editingNodeId === n.id;
                  if (isEditing && canEdit) {
                    return `
                    <div class="p-3 rounded space-y-2" style="background:var(--md-surface-container-high); border-left: 3px solid ${meta.color}; outline: 1px solid var(--md-primary);">
                      <div class="flex items-center justify-between gap-2">
                        <span class="mono text-[10px] font-bold uppercase" style="color:${meta.color};">Edit Card</span>
                        <button type="button" onclick="SR5EvidenceBoard.cancelEditNode()" class="md-btn-outlined py-0 px-2 text-[10px]">Done</button>
                      </div>
                      <select onchange="SR5EvidenceBoard.updateNode('${esc(n.id)}', { type: this.value })" class="md-select w-full py-1 text-xs">
                        ${Object.entries(NODE_TYPES).map(([k, v]) => `<option value="${k}" ${n.type === k ? "selected" : ""}>${v.label}</option>`).join("")}
                      </select>
                      <input type="text" value="${esc(n.title)}" onchange="SR5EvidenceBoard.updateNode('${esc(n.id)}', { title: this.value })" placeholder="Card title..." class="md-input w-full py-1 text-xs" />
                      <input type="text" value="${esc(n.notes || "")}" onchange="SR5EvidenceBoard.updateNode('${esc(n.id)}', { notes: this.value })" placeholder="Short intel note (visible when revealed)..." class="md-input w-full py-1 text-xs" />
                      ${!isPlayerBoard ? `<input type="text" value="${esc(n.gmNotes || "")}" onchange="SR5EvidenceBoard.updateNode('${esc(n.id)}', { gmNotes: this.value })" placeholder="GM-only secret notes (never shown to players)..." class="md-input w-full py-1 text-xs" />` : ""}
                      ${n.type === "poi" ? `
                        <div class="grid grid-cols-2 gap-1.5">
                          <input type="text" value="${esc(n.poi?.affiliation || "")}" onchange="SR5EvidenceBoard.updateNode('${esc(n.id)}', { affiliation: this.value })" placeholder="Affiliation..." class="md-input py-1 text-xs" />
                          <select onchange="SR5EvidenceBoard.updateNode('${esc(n.id)}', { threatTrust: this.value })" class="md-select py-1 text-xs">
                            ${["Trusted Ally", "Friendly", "Neutral", "Suspicious", "Hostile Threat"].map((t) => `<option value="${t}" ${(n.poi?.threatTrust || "Neutral") === t ? "selected" : ""}>${t}</option>`).join("")}
                          </select>
                          <input type="text" value="${esc(n.poi?.lastSeen || "")}" onchange="SR5EvidenceBoard.updateNode('${esc(n.id)}', { lastSeen: this.value })" placeholder="Last seen..." class="md-input py-1 text-xs" />
                          ${!isPlayerBoard ? `
                            <select onchange="SR5EvidenceBoard.linkCardToNpc('${esc(n.id)}', this.value)" class="md-select py-1 text-xs" aria-label="Link to NPC Library">
                              <option value="">-- Link to NPC Library --</option>
                              ${(window.SR5GMPro?.getAllNpcLinkOptions?.() || []).map((opt) => `<option value="${esc(opt.id)}" ${n.poi?.linkedNpcId === opt.id ? "selected" : ""}>${esc(opt.name)} (PR ${opt.pr})${opt.status === "kia" ? " [KIA]" : ""}</option>`).join("")}
                            </select>
                          ` : `<input type="text" value="${esc(n.poi?.linkedNpc || "")}" onchange="SR5EvidenceBoard.updateNode('${esc(n.id)}', { linkedNpc: this.value })" placeholder="Known alias / associate..." class="md-input py-1 text-xs" />`}
                        </div>
                      ` : ""}
                    </div>
                    `;
                  }
                  const npcLink = !isPlayerBoard ? resolveNpcLink(n) : null;
                  const npcOpts = (!isPlayerBoard && n.type === "poi") ? (window.SR5GMPro?.getAllNpcLinkOptions?.() || []) : [];
                  return `
                  <div class="p-3 rounded flex flex-col justify-between gap-2" style="background:var(--md-surface-container-low); border-left: 3px solid ${meta.color};">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-1.5">
                          <span class="inline-flex items-center gap-1 mono text-[10px] font-bold uppercase" style="color:${meta.color};">${renderPinGlyph(n.type, meta.color)}${esc(meta.label)}</span>
                          ${n.addedBy === "player" ? `<span class="md-badge-secondary px-1.5 py-0 text-[9px] mono">PLAYER</span>` : ""}
                          ${npcLink && npcLink.status === "kia" ? `<span class="md-badge-error px-1.5 py-0 text-[9px] mono font-bold">KIA / DEAD</span>` : ""}
                          ${npcLink && npcLink.status === "missing" ? `<span class="md-badge-tertiary px-1.5 py-0 text-[9px] mono font-bold">MISSING</span>` : ""}
                          ${npcLink && npcLink.deleted ? `<span class="md-badge-error px-1.5 py-0 text-[9px] mono font-bold">DELETED FROM LIBRARY</span>` : ""}
                        </div>
                        <div class="text-xs font-bold mt-0.5">${esc(n.title)}</div>
                        ${n.poi ? `<div class="text-[10px] mono opacity-85 mt-0.5">${[n.poi.affiliation ? `Aff: ${esc(n.poi.affiliation)}` : "", n.poi.threatTrust ? `Status: ${esc(n.poi.threatTrust)}` : "", n.poi.lastSeen ? `Seen: ${esc(n.poi.lastSeen)}` : "", npcLink ? `GM NPC: ${esc(npcLink.name)}${npcLink.pr !== null ? ` (PR ${npcLink.pr})` : ""}` : (!isPlayerBoard && n.poi.linkedNpc ? `NPC: ${esc(n.poi.linkedNpc)}` : "")].filter(Boolean).join(" | ")}</div>` : ""}
                        ${n.notes ? `<div class="text-[11px] opacity-75 mt-0.5">${esc(n.notes)}</div>` : ""}
                        ${!isPlayerBoard && n.gmNotes ? `<div class="text-[10px] mono mt-1 px-2 py-1 rounded" style="background:var(--md-surface-container-high); border-left: 2px solid var(--md-error);"><b style="color:var(--md-error);">GM ONLY:</b> ${esc(n.gmNotes)}</div>` : ""}
                      </div>
                      ${!isPlayerBoard ? `
                        <button type="button" onclick="SR5EvidenceBoard.toggleReveal('${esc(n.id)}')" class="md-chip py-0 px-2 text-[10px] shrink-0 ${n.revealed ? "selected" : ""}">
                          ${n.revealed ? "Revealed" : "Hidden"}
                        </button>
                      ` : ""}
                    </div>
                    ${(!isPlayerBoard && n.type === "poi") ? `
                      <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t md-divider text-[10px]">
                        <select onchange="SR5EvidenceBoard.linkCardToNpc('${esc(n.id)}', this.value)" class="md-select py-0.5 px-1.5 text-[10px] flex-1 min-w-0" aria-label="Link to NPC (GM Only)" title="GM-only link to NPC Library (invisible to players)">
                          <option value="">${n.addedBy === "player" ? "Link to NPC (GM Only)..." : "-- No NPC Link --"}</option>
                          ${npcOpts.map((opt) => `<option value="${esc(opt.id)}" ${npcLink && npcLink.id === opt.id ? "selected" : ""}>${esc(opt.name)} (PR ${opt.pr})${opt.status === "kia" ? " [KIA]" : ""}</option>`).join("")}
                        </select>
                        ${npcLink && !npcLink.deleted ? `<button type="button" onclick="SR5GMPro.spawnNpcById('${esc(npcLink.id)}')" class="md-btn-tonal py-0 px-2 text-[10px] shrink-0">+ Spawn</button>` : ""}
                      </div>
                    ` : ""}
                    ${canEdit ? `
                      <div class="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                        ${(!isPlayerBoard && baseData.nodes.length > 1) ? `
                          <select onchange="if(this.value){ SR5EvidenceBoard.mergeNodes('${esc(n.id)}', this.value); this.value=''; }" class="md-select py-0 px-1.5 text-[10px] max-w-[160px]" aria-label="Merge with another card" title="Merge another card into this card (keeps both infos, reveals non-GM fields, keeps GM notes private)">
                            <option value="">Merge with...</option>
                            ${baseData.nodes.filter((other) => other.id !== n.id).map((other) => `<option value="${esc(other.id)}">[${other.addedBy === "player" ? "PLAYER" : "GM"}] ${esc(other.title)}</option>`).join("")}
                          </select>
                        ` : `<span></span>`}
                        <div class="flex items-center gap-1">
                          <button type="button" onclick="SR5EvidenceBoard.startEditNode('${esc(n.id)}')" class="md-btn-outlined py-0 px-2">Edit</button>
                          <button type="button" onclick="SR5EvidenceBoard.removeNode('${esc(n.id)}')" class="md-btn-error py-0 px-2">Remove</button>
                        </div>
                      </div>
                    ` : ""}
                  </div>
                `;
                }).join("")}
              </div>
            </div>

            ${baseData.links.length > 0 ? `
              <div class="space-y-1.5">
                <div class="text-xs font-bold uppercase tracking-wider opacity-75">Active Connections (${baseData.links.length})</div>
                <div class="flex flex-wrap gap-1.5">
                  ${baseData.links.map((l) => {
                    const a = baseData.nodes.find((n) => n.id === l.from);
                    const b = baseData.nodes.find((n) => n.id === l.to);
                    if (!a || !b) return "";
                    if (editingLinkId === l.id) {
                      return `
                        <span class="inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] mono" style="background:var(--md-surface-container-high); border: 1px solid var(--md-primary);">
                          <span>${esc(a.title)} &rarr; ${esc(b.title)}:</span>
                          <input type="text" value="${esc(l.label || "")}" onchange="SR5EvidenceBoard.updateLink('${esc(l.id)}', { label: this.value })" placeholder="Label..." class="md-input py-0 px-1.5 text-[11px] w-36" />
                          <button type="button" onclick="SR5EvidenceBoard.cancelEditLink()" class="md-btn-outlined py-0 px-1.5 text-[10px]">Done</button>
                        </span>
                      `;
                    }
                    return `
                      <span class="inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] mono" style="background:var(--md-surface-container-low); border: 1px solid var(--md-outline-variant);">
                        <span>${esc(a.title)} &rarr; ${esc(b.title)}${l.label ? ` (${esc(l.label)})` : ""}</span>
                        <button type="button" onclick="SR5EvidenceBoard.startEditLink('${esc(l.id)}')" class="opacity-70 hover:opacity-100 text-[10px] underline" aria-label="Edit link">Edit</button>
                        <button type="button" onclick="SR5EvidenceBoard.removeLink('${esc(l.id)}')" class="opacity-70 hover:opacity-100 font-bold" aria-label="Remove link">&times;</button>
                      </span>
                    `;
                  }).join("")}
                </div>
              </div>
            ` : ""}

            <!-- ADD NODE & LINK -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div class="p-3 rounded space-y-2" style="background:var(--md-surface-container-low);">
                <div class="text-[11px] font-bold uppercase tracking-wider opacity-75">${isPlayerBoard ? "Add Team Intel / POI Card" : "Add Clue / POI Card"}</div>
                <select onchange="SR5EvidenceBoard.setDraftNode('type', this.value)" class="md-select w-full text-xs">
                  ${Object.entries(NODE_TYPES).map(([k, v]) => `<option value="${k}" ${draftNode.type === k ? "selected" : ""}>${v.label}</option>`).join("")}
                </select>
                <input type="text" value="${esc(draftNode.title)}" oninput="SR5EvidenceBoard.setDraftNode('title', this.value)" placeholder="${draftNode.type === "poi" ? "Alias / Person of Interest name..." : "Clue / Intel title..."}" class="md-input w-full text-xs" />
                ${draftNode.type === "poi" ? `
                  <div class="grid grid-cols-2 gap-1.5">
                    <input type="text" value="${esc(draftNode.affiliation || "")}" oninput="SR5EvidenceBoard.setDraftNode('affiliation', this.value)" placeholder="Affiliation (e.g. Renraku, Yakuza)" class="md-input text-xs" />
                    <select onchange="SR5EvidenceBoard.setDraftNode('threatTrust', this.value)" class="md-select text-xs">
                      ${["Trusted Ally", "Friendly", "Neutral", "Suspicious", "Hostile Threat"].map((t) => `<option value="${t}" ${draftNode.threatTrust === t ? "selected" : ""}>${t}</option>`).join("")}
                    </select>
                    <input type="text" value="${esc(draftNode.lastSeen || "")}" oninput="SR5EvidenceBoard.setDraftNode('lastSeen', this.value)" placeholder="Last seen location/date..." class="md-input text-xs" />
                    ${!isPlayerBoard ? `
                      <select onchange="SR5EvidenceBoard.setDraftNode('linkedNpcId', this.value)" class="md-select text-xs" aria-label="Link to NPC Library">
                        <option value="">-- Link to NPC Library (optional) --</option>
                        ${(window.SR5GMPro?.getAllNpcLinkOptions?.() || []).map((opt) => `<option value="${esc(opt.id)}" ${draftNode.linkedNpcId === opt.id ? "selected" : ""}>${esc(opt.name)} (PR ${opt.pr})${opt.status === "kia" ? " [KIA]" : ""}</option>`).join("")}
                      </select>
                    ` : `<input type="text" value="${esc(draftNode.linkedNpc || "")}" oninput="SR5EvidenceBoard.setDraftNode('linkedNpc', this.value)" placeholder="Known alias / associate (optional)..." class="md-input text-xs" />`}
                  </div>
                ` : ""}
                <input type="text" value="${esc(draftNode.notes)}" oninput="SR5EvidenceBoard.setDraftNode('notes', this.value)" placeholder="Short intel note (visible when revealed)..." class="md-input w-full text-xs" />
                ${!isPlayerBoard ? `<input type="text" value="${esc(draftNode.gmNotes || "")}" oninput="SR5EvidenceBoard.setDraftNode('gmNotes', this.value)" placeholder="GM-only secret notes (never shown to players)..." class="md-input w-full text-xs" />` : ""}
                ${!isPlayerBoard ? `<label class="flex items-center gap-2 text-xs"><input type="checkbox" ${draftNode.revealed ? "checked" : ""} onchange="SR5EvidenceBoard.setDraftNode('revealed', this.checked)" /> Revealed to Players</label>` : ""}
                <button type="button" onclick="SR5EvidenceBoard.submitDraftNode('${isPlayerBoard ? "player" : "gm"}')" class="md-btn-filled w-full text-xs">+ Add Card</button>
              </div>

              <div class="p-3 rounded space-y-2" style="background:var(--md-surface-container-low);">
                <div class="text-[11px] font-bold uppercase tracking-wider opacity-75">Connect Cards</div>
                <select onchange="SR5EvidenceBoard.setDraftLink('from', this.value)" class="md-select w-full text-xs">
                  ${baseData.nodes.map((n) => `<option value="${esc(n.id)}" ${draftLink.from === n.id ? "selected" : ""}>From: ${esc(n.title)}</option>`).join("")}
                </select>
                <select onchange="SR5EvidenceBoard.setDraftLink('to', this.value)" class="md-select w-full text-xs">
                  ${baseData.nodes.map((n) => `<option value="${esc(n.id)}" ${draftLink.to === n.id ? "selected" : ""}>To: ${esc(n.title)}</option>`).join("")}
                </select>
                <input type="text" value="${esc(draftLink.label)}" oninput="SR5EvidenceBoard.setDraftLink('label', this.value)" placeholder="Link label (e.g. Financed by)" class="md-input w-full text-xs" />
                <button type="button" onclick="SR5EvidenceBoard.submitDraftLink()" class="md-btn-tonal w-full text-xs">+ Connect</button>
              </div>
            </div>
            <!-- LEGWORK & MATRIX SEARCH QUEUE -> EVIDENCE BOARD (v2.3) -->
            <div class="p-3 rounded space-y-2.5 text-xs" style="background:var(--md-surface-container-low);" data-swn-legwork-queue="true">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-[11px] font-bold uppercase tracking-wider opacity-80">Legwork &amp; Matrix Search Queue (${legworkQueue.length})</span>
                <span class="mono text-[10px] opacity-70">Resolve advances Campaign Clock &rarr; 1-click Pin to Evidence Board</span>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-12 gap-1.5">
                <select onchange="SR5EvidenceBoard.setDraftLegwork('method', this.value)" class="md-select md:col-span-2 text-xs">
                  <option value="Matrix Search" ${draftLegwork.method === "Matrix Search" ? "selected" : ""}>Matrix Search</option>
                  <option value="Contact Legwork" ${draftLegwork.method === "Contact Legwork" ? "selected" : ""}>Contact Legwork</option>
                  <option value="Physical Recon" ${draftLegwork.method === "Physical Recon" ? "selected" : ""}>Physical Recon</option>
                </select>
                <input type="text" value="${esc(draftLegwork.target)}" oninput="SR5EvidenceBoard.setDraftLegwork('target', this.value)" placeholder="Target / query (e.g. Renraku Guard Shift Roster)..." class="md-input md:col-span-5 text-xs" />
                <input type="text" value="${esc(draftLegwork.runnerOrContact)}" oninput="SR5EvidenceBoard.setDraftLegwork('runnerOrContact', this.value)" placeholder="Runner / Contact" class="md-input md:col-span-2 text-xs" />
                <input type="number" min="0.5" max="72" step="0.5" value="${draftLegwork.hours}" onchange="SR5EvidenceBoard.setDraftLegwork('hours', this.value)" title="Time cost (hours)" class="md-input md:col-span-1 text-xs mono text-center" />
                <button type="button" onclick="SR5EvidenceBoard.submitLegworkTask()" class="md-btn-tonal md:col-span-2 text-xs">+ Queue</button>
              </div>
              ${legworkQueue.length ? `
                <div class="space-y-1.5 pt-1 border-t md-divider">
                  ${legworkQueue.map((lw) => `
                    <div class="md-card-high px-2.5 py-2 rounded flex flex-wrap items-center justify-between gap-2">
                      <div class="min-w-0">
                        <span class="${lw.status === "pinned" ? "md-badge-primary" : (lw.status === "resolved" ? "md-badge-tertiary" : "md-badge-secondary")} px-1.5 py-0.5 mono text-[10px] font-bold mr-1">${esc(lw.status.toUpperCase())}</span>
                        <span class="font-bold">${esc(lw.target)}</span>
                        <span class="mono opacity-75 text-[11px]"> (${esc(lw.method)} &middot; ${esc(lw.runnerOrContact || "Team")} &middot; ${lw.hours}h)</span>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        ${lw.status === "queued" ? `<button type="button" onclick="SR5EvidenceBoard.resolveLegworkTask('${esc(lw.id)}')" class="md-btn-outlined py-0.5 px-2 text-[10px]">Resolve (+${lw.hours}h)</button>` : ""}
                        ${lw.status !== "pinned" ? `<button type="button" onclick="SR5EvidenceBoard.promoteLegworkToCard('${esc(lw.id)}', ${isPlayerBoard ? "true" : "false"})" class="md-btn-filled py-0.5 px-2 text-[10px]">&rarr; Pin to Board</button>` : ""}
                        <button type="button" onclick="SR5EvidenceBoard.removeLegworkTask('${esc(lw.id)}')" class="md-icon-btn w-5 h-5 text-[10px]" aria-label="Remove">&times;</button>
                      </div>
                    </div>
                  `).join("")}
                </div>
              ` : ""}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  const LEGWORK_KEY = "swn_legwork_queue_v1";
  let legworkQueue = [];
  let draftLegwork = { method: "Matrix Search", target: "", runnerOrContact: "", hours: 1, notes: "" };

  function loadLegwork() {
    try {
      const raw = (window.SR5StorageDB && window.SR5StorageDB.getItem(LEGWORK_KEY))
        || (typeof localStorage !== "undefined" ? localStorage.getItem(LEGWORK_KEY) : null);
      if (raw) {
        const p = JSON.parse(raw);
        if (Array.isArray(p)) legworkQueue = p;
      }
    } catch (_) {}
  }
  function saveLegwork() {
    try {
      const json = JSON.stringify(legworkQueue);
      if (window.SR5StorageDB && typeof window.SR5StorageDB.setItem === "function") window.SR5StorageDB.setItem(LEGWORK_KEY, json);
      else if (typeof localStorage !== "undefined") localStorage.setItem(LEGWORK_KEY, json);
    } catch (_) {}
  }
  loadLegwork();

  function setDraftLegwork(k, v) {
    draftLegwork[k] = k === "hours" ? Math.max(0.5, Number(v || 1)) : String(v || "");
  }

  function addLegworkTask(input) {
    const src = input || draftLegwork;
    const target = String(src.target || "").trim();
    if (!target) return null;
    const task = {
      id: "lw_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5),
      method: String(src.method || "Matrix Search"),
      target,
      runnerOrContact: String(src.runnerOrContact || "").trim(),
      hours: Math.max(0.5, Number(src.hours ?? 1)),
      notes: String(src.notes || "").trim(),
      status: "queued",
      createdAt: window.SR5Calendar?.getCurrentDate?.() || new Date().toISOString().slice(0, 10)
    };
    legworkQueue.unshift(task);
    saveLegwork();
    rerender();
    return task;
  }

  function submitLegworkTask() {
    const added = addLegworkTask(draftLegwork);
    if (added) {
      draftLegwork.target = "";
      draftLegwork.notes = "";
      rerender();
    }
    return added;
  }

  function resolveLegworkTask(id, resultNotes) {
    const t = legworkQueue.find((x) => x.id === id);
    if (!t) return null;
    t.status = "resolved";
    if (resultNotes) t.notes = String(resultNotes);
    if (window.SR5Calendar && typeof window.SR5Calendar.advanceHours === "function") {
      window.SR5Calendar.advanceHours(Number(t.hours ?? 1));
    }
    saveLegwork();
    rerender();
    return t;
  }

  function promoteLegworkToCard(id, playerInitiated) {
    const t = legworkQueue.find((x) => x.id === id);
    if (!t) return null;
    const node = addNode({
      type: t.method === "Matrix Search" ? "paydata" : "clue",
      title: t.target,
      notes: t.notes || `${t.method} by ${t.runnerOrContact || "Team"} (${t.hours}h)`,
      revealed: true,
      playerCreated: Boolean(playerInitiated)
    });
    t.status = "pinned";
    t.pinnedNodeId = node?.id || "";
    saveLegwork();
    rerender();
    return node;
  }

  function removeLegworkTask(id) {
    legworkQueue = legworkQueue.filter((x) => x.id !== id);
    saveLegwork();
    rerender();
  }

  function getLegworkQueue() {
    return legworkQueue.slice();
  }

  return {
    NODE_TYPES,
    renderPinGlyph,
    addNode,
    addLegworkTask,
    submitLegworkTask,
    resolveLegworkTask,
    promoteLegworkToCard,
    removeLegworkTask,
    getLegworkQueue,
    setDraftLegwork,
    importFromJournalEntry,
    setFilterType,
    setFilterQuery,
    addLink,
    removeLink,
    toggleReveal,
    resetLayout,
    toggleFullLegend,
    removeNode,
    startEditNode,
    cancelEditNode,
    updateNode,
    resolveNpcLink,
    linkCardToNpc,
    onNpcLibraryChange,
    mergeNodes,
    startEditLink,
    cancelEditLink,
    updateLink,
    buildExportSvg,
    exportBoardSvg,
    exportBoardJson,
    importBoardJsonData,
    importBoardJsonFile,
    getPlayerSafeSnapshot,
    pushToTableMode,
    setDraftNode,
    setDraftLink,
    togglePlayerPreview,
    submitDraftNode,
    submitDraftLink,
    renderPanel
  };
})();
