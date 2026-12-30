/**
 * SIXTH WORLD NEXUS UI - PHASE 3: FACILITY SECURITY & ALERT ESCALATION ENGINE
 * Exposed on window.SR5GMSecurityEngine. 100% offline, zero dice rollers.
 * Integrates directly with SR5GMOverwatch (Tri-Plane spawning, Noise, Turn ticks).
 */
window.SR5GMSecurityEngine = (function() {
  const STORAGE_KEY = "chummernext_gm_security_v1";

  const ZONES = {
    AAA: { label: "AAA (Corporate Enclave / Zero-Zone)", htrMins: 3,  guardPR: 5, hostR: 8, wardF: 6, maglockR: 6 },
    AA:  { label: "AA (High-Sec Commercial / Corp)",     htrMins: 5,  guardPR: 4, hostR: 6, wardF: 5, maglockR: 5 },
    A:   { label: "A (Upscale / Secure Corporate)",      htrMins: 8,  guardPR: 3, hostR: 5, wardF: 4, maglockR: 4 },
    B:   { label: "B (Middle-Class / Standard Patrol)",  htrMins: 12, guardPR: 3, hostR: 4, wardF: 3, maglockR: 4 },
    C:   { label: "C (Lower-Middle / Industrial)",       htrMins: 20, guardPR: 2, hostR: 3, wardF: 2, maglockR: 3 },
    D:   { label: "D (Slums / Minimal Patrol)",          htrMins: 35, guardPR: 2, hostR: 2, wardF: 0, maglockR: 2 },
    E:   { label: "E (Outer Fringe / Slow Response)",    htrMins: 60, guardPR: 1, hostR: 1, wardF: 0, maglockR: 2 },
    Z:   { label: "Z (Barrens / No Official HTR)",       htrMins: 0,  guardPR: 1, hostR: 0, wardF: 0, maglockR: 1 }
  };

  const STAGES = [
    { id: 0, name: "Normal Operations", badge: "md-badge-primary",   desc: "Routine patrols, passive sensors, standard access." },
    { id: 1, name: "Passive Alert",     badge: "md-badge-secondary", desc: "Anomaly flagged. Patrols investigate, Patrol IC scans actively." },
    { id: 2, name: "Active Alert",      badge: "md-badge-tertiary",  desc: "Intruders confirmed! On-site guards mobilize, Spider enters VR, HTR dispatched." },
    { id: 3, name: "Lockdown / HTR",    badge: "md-badge-error",     desc: "Full facility lockdown, blast doors sealed, lethal IC & HTR breach inbound!" }
  ];

  const COUNTERMEASURE_PRESETS = [
    { id: "maglocks",     label: "Maglock & Blast Door Lockdown", detail: "Seals all sector exits; doors require Maglock bypass or Barrier breach.", plane: "physical", triggerStage: 3, noiseMod: 0, bgcMod: 0, defaultOn: false, spawnKind: "" },
    { id: "turrets",      label: "Automated Turrets / Drones",    detail: "Pop-up ceiling turrets & security drones armed on active corridors.", plane: "physical", triggerStage: 3, noiseMod: 0, bgcMod: 0, defaultOn: false, spawnKind: "drones" },
    { id: "hostIC",       label: "Host Combat IC Active",         detail: "Killer / Tar Baby / Black IC queued in facility Host.", plane: "matrix",   triggerStage: 2, noiseMod: 0, bgcMod: 0, defaultOn: false, spawnKind: "matrix" },
    { id: "astralWard",   label: "Astral Ward & Spirit Patrol",   detail: "Mana Barrier active around sensitive vaults; creator mage alerted on breach (SR5 p. 315).", plane: "astral",   triggerStage: 0, noiseMod: 0, bgcMod: 0, defaultOn: true,  spawnKind: "astral" },
    { id: "gasVents",     label: "Neuro-Stun / Tear Gas Vents",   detail: "Inhalation hazard active in sealed rooms (Neuro-Stun VIII: 10S, Speed 1 Turn).", plane: "physical", triggerStage: 0, noiseMod: 0, bgcMod: 0, defaultOn: false, spawnKind: "" },
    { id: "jammer",       label: "Area Signal Jammer (+4 Noise)", detail: "Adds +4 Matrix Noise directly to GM Overwatch Scene Modifiers.", plane: "matrix",   triggerStage: 0, noiseMod: 4, bgcMod: 0, defaultOn: false, spawnKind: "" },
    // v2.5: Utökade Tri-Plane & Astral/Magic starter-presets (SR5 pp. 315-317, SG pp. 30-32, 211)
    { id: "watcher",      label: "Watcher Spirit Tripwire",       detail: "Astral alarm spirit watching entryways; reports unauthorized auras/foci to on-call mage.", plane: "astral",   triggerStage: 0, noiseMod: 0, bgcMod: 0, defaultOn: true,  spawnKind: "watcher" },
    { id: "patrolSpirit", label: "Bound Patrol Spirit",           detail: "Bound spirit patrolling astral perimeter; engages intruders on Alert Stage 1+.", plane: "astral",   triggerStage: 1, noiseMod: 0, bgcMod: 0, defaultOn: false, spawnKind: "astral" },
    { id: "fabCloud",     label: "FAB I / II / III Cloud",        detail: "Fluorescing Astral Bacteria: glows on astral forms (I), forms mana barrier (II), or drains foci/spells (III).", plane: "astral",   triggerStage: 2, noiseMod: 0, bgcMod: 1, defaultOn: false, spawnKind: "" },
    { id: "critters",     label: "Dual-Natured Critter Patrol",   detail: "Hellhounds / Barghests guarding physical corridors & Astral plane simultaneously.", plane: "physical", triggerStage: 2, noiseMod: 0, bgcMod: 0, defaultOn: false, spawnKind: "critter" },
    { id: "anchoredTrap", label: "Anchored / Alchemical Trap",    detail: "Prepared spell ward (e.g. Mana Static or Stunball) triggered on unauthorized vault entry.", plane: "astral",   triggerStage: 0, noiseMod: 0, bgcMod: 2, defaultOn: false, spawnKind: "" },
    { id: "magicLodge",   label: "Security Magical Lodge",        detail: "Ritual lodge acting as a Mana Barrier (Force F) for facility mages.", plane: "astral",   triggerStage: 0, noiseMod: 0, bgcMod: 0, defaultOn: true,  spawnKind: "" }
  ];

  const DEFAULT_COUNTERMEASURE_IDS = ["maglocks", "turrets", "hostIC", "astralWard", "gasVents", "jammer"];

  function cloneDefaultCountermeasures() {
    return COUNTERMEASURE_PRESETS
      .filter((p) => DEFAULT_COUNTERMEASURE_IDS.includes(p.id))
      .map((p) => ({ ...p, linkedRoomId: "", linkedMapRef: "", linkedHostId: "", linkedSubId: "" }));
  }

  function normalizeCountermeasure(cm) {
    const id = String(cm?.id || ("cm_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 999))).trim();
    const plane = ["physical", "matrix", "astral"].includes(cm?.plane) ? cm.plane : "physical";
    return {
      id,
      label: String(cm?.label || "Custom Countermeasure").trim() || "Custom Countermeasure",
      detail: String(cm?.detail || "").trim(),
      plane,
      triggerStage: Math.max(0, Math.min(3, parseInt(cm?.triggerStage, 10) || 0)),
      noiseMod: Math.max(0, Math.min(12, parseInt(cm?.noiseMod, 10) || (id === "jammer" ? 4 : 0))),
      bgcMod: Math.max(0, Math.min(12, parseInt(cm?.bgcMod, 10) || 0)),
      defaultOn: Boolean(cm?.defaultOn),
      linkedRoomId: String(cm?.linkedRoomId || "").trim(),
      linkedMapRef: String(cm?.linkedMapRef || "").trim(),
      linkedHostId: String(cm?.linkedHostId || "").trim(),
      linkedSubId: String(cm?.linkedSubId || "").trim(),
      spawnKind: String(cm?.spawnKind || "").trim()
    };
  }

  const BGC_ASPECTS = ["Unaspected", "Hermetic", "Shamanic", "Blood", "Toxic", "Tradition-Specific"];

  let secState = {
    locationId: null,
    facilityName: "Renraku Regional R&D Annex",
    zone: "AA",
    stage: 0,
    hostRating: 6,
    wardForce: 5,
    bgcAspect: "Unaspected",
    linkedHostId: "",
    astralMage: { name: "On-Call Security Mage", tradition: "Hermetic", rating: 4, etaTurns: 2 },
    htrDispatched: false,
    htrTurnsLeft: 100, // 5 min * 20 turns/min (1 turn = 3 sec)
    htrArrived: false,
    countermeasuresList: cloneDefaultCountermeasures(),
    countermeasures: { maglocks: false, turrets: false, hostIC: false, astralWard: true, gasVents: false, jammer: false },
    godTrackers: [],
    lastCalMs: null,
    log: []
  };

  let showAddCmForm = false;
  let editingCmId = null;

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object") {
          const list = Array.isArray(p.countermeasuresList) && p.countermeasuresList.length > 0
            ? p.countermeasuresList.map(normalizeCountermeasure)
            : cloneDefaultCountermeasures();
          const cmMap = { ...secState.countermeasures, ...(p.countermeasures || {}) };
          list.forEach((cm) => {
            if (!(cm.id in cmMap)) cmMap[cm.id] = Boolean(cm.defaultOn);
          });
          secState = {
            ...secState,
            ...p,
            countermeasuresList: list,
            countermeasures: cmMap,
            astralMage: p.astralMage && typeof p.astralMage === "object"
              ? { name: "On-Call Security Mage", tradition: "Hermetic", rating: 4, etaTurns: 2, ...p.astralMage }
              : secState.astralMage,
            godTrackers: Array.isArray(p.godTrackers) ? p.godTrackers : []
          };
        }
      }
    } catch (_) {}
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(secState)); } catch (_) {}
  }

  load();

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function addLog(msg) {
    const turn = window.SR5GMOverwatch?.getState?.()?.combatTurn || 1;
    secState.log = secState.log || [];
    secState.log.unshift({ turn, msg });
    if (secState.log.length > 25) secState.log.length = 25;
  }

  function rerender() {
    save();
    if (window.SR5TableSync && window.SR5TableSync.getStatus?.().role === "gm") {
      window.SR5TableSync.broadcastGmSnapshot();
    }
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function formatCountdown(turns) {
    const t = Math.max(0, Number(turns || 0));
    const secs = t * 3;
    const mins = Math.floor(secs / 60);
    const remS = secs % 60;
    return `${t} Turns (${mins}m ${String(remS).padStart(2, "0")}s)`;
  }

  function setFacilityName(val) {
    secState.facilityName = String(val || "").trim() || "Unnamed Facility";
    save();
  }

  function setZone(zoneCode) {
    const z = ZONES[zoneCode] ? zoneCode : "AA";
    const cfg = ZONES[z];
    secState.zone = z;
    secState.hostRating = cfg.hostR;
    secState.wardForce = cfg.wardF;
    secState.htrTurnsLeft = cfg.htrMins * 20;
    secState.htrArrived = false;
    if (z === "Z") secState.htrDispatched = false;
    addLog(`Security Zone set to ${z} (HTR ${cfg.htrMins > 0 ? cfg.htrMins + ' min' : 'None'}, Host R${cfg.hostR})`);
    rerender();
  }

  function ensureCountermeasuresList() {
    if (!Array.isArray(secState.countermeasuresList) || secState.countermeasuresList.length === 0) {
      secState.countermeasuresList = cloneDefaultCountermeasures();
    }
    return secState.countermeasuresList;
  }

  function applyCmEnvDelta(cm, becameActive) {
    if (!cm || !window.SR5GMOverwatch?.modEnv) return false;
    let changed = false;
    const nm = Number(cm.noiseMod || 0);
    const bm = Number(cm.bgcMod || 0);
    if (nm > 0) {
      window.SR5GMOverwatch.modEnv("noise", becameActive ? nm : -nm);
      changed = true;
    }
    if (bm > 0) {
      window.SR5GMOverwatch.modEnv("bgCount", becameActive ? bm : -bm);
      changed = true;
    }
    return changed;
  }

  function notifyExternalSync(cm, nextState, fromHost) {
    if (!cm) return;
    if (!fromHost && window.SR5GMHostBuilder?.syncFromSecurity) {
      try { window.SR5GMHostBuilder.syncFromSecurity(cm.id, nextState); } catch (_) {}
    }
    if (cm.linkedMapRef && window.SR5GMMissionBriefing?.syncMapDefenseState) {
      try { window.SR5GMMissionBriefing.syncMapDefenseState(cm.linkedMapRef, nextState); } catch (_) {}
    }
  }

  function setStage(stageIdx) {
    const next = Math.max(0, Math.min(3, parseInt(stageIdx, 10) || 0));
    const prev = secState.stage;
    secState.stage = next;
    const stObj = STAGES[next];
    addLog(`Alert Stage -> ${stObj.name}`);

    // Auto-trigger escalation protocols baserat på varje motåtgärds triggerStage
    const list = ensureCountermeasuresList();
    if (next > prev) {
      const triggeredNames = [];
      list.forEach((cm) => {
        if (cm.triggerStage > 0 && cm.triggerStage <= next && prev < cm.triggerStage) {
          if (!secState.countermeasures[cm.id]) {
            secState.countermeasures[cm.id] = true;
            applyCmEnvDelta(cm, true);
            notifyExternalSync(cm, true, false);
            triggeredNames.push(cm.label);
          }
        }
      });
      if (triggeredNames.length > 0) {
        addLog(`Auto-Triggered (Stage ${next}): ${triggeredNames.join(", ")}`);
      }
    }
    if (next >= 2 && prev < 2) {
      if (ZONES[secState.zone]?.htrMins > 0 && !secState.htrDispatched) {
        secState.htrDispatched = true;
        secState.htrTurnsLeft = ZONES[secState.zone].htrMins * 20;
        secState.htrArrived = false;
        addLog(`HTR Dispatched for Zone ${secState.zone} (${formatCountdown(secState.htrTurnsLeft)})`);
      }
    }
    if (next === 0) {
      secState.htrDispatched = false;
      secState.htrArrived = false;
      secState.htrTurnsLeft = (ZONES[secState.zone]?.htrMins || 0) * 20;
    }
    rerender();
  }

  function escalate() {
    if (secState.stage < 3) setStage(secState.stage + 1);
  }

  function toggleCountermeasure(cmId) {
    const cur = Boolean(secState.countermeasures[cmId]);
    const next = !cur;
    secState.countermeasures[cmId] = next;
    const cm = ensureCountermeasuresList().find(x => x.id === cmId);
    addLog(`${cm ? cm.label : cmId}: ${next ? "ACTIVATED" : "Deactivated"}`);
    notifyExternalSync(cm, next, false);
    if (applyCmEnvDelta(cm, next)) {
      save();
      return;
    }
    rerender();
  }

  function setCountermeasureState(cmId, enabled, customReason, opts) {
    const list = ensureCountermeasuresList();
    const cm = list.find(x => x.id === cmId);
    if (!cm && !(cmId in secState.countermeasures)) return;
    const prev = Boolean(secState.countermeasures[cmId]);
    const next = Boolean(enabled);
    if (prev === next) return;
    secState.countermeasures[cmId] = next;
    addLog(customReason || `${cm ? cm.label : cmId}: ${next ? "ACTIVATED" : "Deactivated"}`);
    notifyExternalSync(cm, next, Boolean(opts?.fromHost));
    if (applyCmEnvDelta(cm, next)) {
      save();
      return;
    }
    save();
  }

  function getCountermeasures() {
    return ensureCountermeasuresList().map((cm) => ({
      ...cm,
      active: Boolean(secState.countermeasures[cm.id])
    }));
  }

  function addCountermeasure(cmInput) {
    const cm = normalizeCountermeasure(cmInput);
    const list = ensureCountermeasuresList();
    // Undvik dubblett-ID
    if (list.some((x) => x.id === cm.id)) {
      cm.id = `${cm.id}_${Date.now().toString(36).slice(-4)}`;
    }
    list.push(cm);
    secState.countermeasures[cm.id] = Boolean(cm.defaultOn);
    if (cm.defaultOn) applyCmEnvDelta(cm, true);
    addLog(`Added Countermeasure: ${cm.label} (${cm.plane.toUpperCase()})`);
    showAddCmForm = false;
    rerender();
    return cm;
  }

  function addCountermeasurePreset(presetId) {
    const p = COUNTERMEASURE_PRESETS.find((x) => x.id === presetId);
    if (!p) return null;
    return addCountermeasure({ ...p });
  }

  function addCustomCountermeasureFromInputs() {
    if (typeof document === "undefined") return null;
    const label = String(document.getElementById("swn-sec-cm-label")?.value || "").trim();
    if (!label) return null;
    const detail = String(document.getElementById("swn-sec-cm-detail")?.value || "").trim();
    const plane = String(document.getElementById("swn-sec-cm-plane")?.value || "physical");
    const triggerStage = parseInt(document.getElementById("swn-sec-cm-stage")?.value, 10) || 0;
    const noiseMod = parseInt(document.getElementById("swn-sec-cm-noise")?.value, 10) || 0;
    const bgcMod = parseInt(document.getElementById("swn-sec-cm-bgc")?.value, 10) || 0;
    const defaultOn = Boolean(document.getElementById("swn-sec-cm-on")?.checked);
    return addCountermeasure({ label, detail, plane, triggerStage, noiseMod, bgcMod, defaultOn });
  }

  function updateCountermeasure(cmId, patch) {
    const list = ensureCountermeasuresList();
    const idx = list.findIndex((x) => x.id === cmId);
    if (idx === -1) return null;
    const prev = list[idx];
    const wasActive = Boolean(secState.countermeasures[cmId]);
    if (wasActive) applyCmEnvDelta(prev, false);
    const next = normalizeCountermeasure({ ...prev, ...(patch || {}), id: prev.id });
    list[idx] = next;
    if (wasActive) applyCmEnvDelta(next, true);
    editingCmId = null;
    addLog(`Updated Countermeasure: ${next.label}`);
    rerender();
    return next;
  }

  function saveInlineEditFromInputs(cmId) {
    if (typeof document === "undefined") return null;
    const label = String(document.getElementById(`swn-sec-edit-label-${cmId}`)?.value || "").trim();
    if (!label) return null;
    const detail = String(document.getElementById(`swn-sec-edit-detail-${cmId}`)?.value || "").trim();
    const plane = String(document.getElementById(`swn-sec-edit-plane-${cmId}`)?.value || "physical");
    const triggerStage = parseInt(document.getElementById(`swn-sec-edit-stage-${cmId}`)?.value, 10) || 0;
    const noiseMod = parseInt(document.getElementById(`swn-sec-edit-noise-${cmId}`)?.value, 10) || 0;
    const bgcMod = parseInt(document.getElementById(`swn-sec-edit-bgc-${cmId}`)?.value, 10) || 0;
    return updateCountermeasure(cmId, { label, detail, plane, triggerStage, noiseMod, bgcMod });
  }

  function removeCountermeasure(cmId) {
    const list = ensureCountermeasuresList();
    const idx = list.findIndex((x) => x.id === cmId);
    if (idx === -1) return false;
    const removed = list.splice(idx, 1)[0];
    if (secState.countermeasures[cmId]) applyCmEnvDelta(removed, false);
    delete secState.countermeasures[cmId];
    if (editingCmId === cmId) editingCmId = null;
    addLog(`Removed Countermeasure: ${removed.label}`);
    rerender();
    return true;
  }

  function triggerByMapRef(mapRef, enabled, reason) {
    const ref = String(mapRef || "").trim();
    if (!ref) return 0;
    const next = enabled === undefined ? true : Boolean(enabled);
    const matches = ensureCountermeasuresList().filter((cm) => cm.linkedMapRef === ref);
    matches.forEach((cm) => {
      setCountermeasureState(cm.id, next, reason || `Site Map Alarm (${ref}) -> ${cm.label}: ${next ? "ACTIVATED" : "Deactivated"}`);
    });
    if (matches.length > 0) rerender();
    return matches.length;
  }

  function saveCountermeasuresToLocation() {
    if (!secState.locationId || !window.SR5GMLocationBuilder?.saveSecurityStateFromEngine) return false;
    const ok = window.SR5GMLocationBuilder.saveSecurityStateFromEngine(secState.locationId, {
      countermeasures: ensureCountermeasuresList().map((c) => ({ ...c })),
      bgcAspect: secState.bgcAspect,
      linkedHostId: secState.linkedHostId,
      astralMage: secState.astralMage ? { ...secState.astralMage } : null
    });
    if (ok) {
      addLog(`Saved ${secState.countermeasuresList.length} countermeasure(s) back to Location "${secState.facilityName}".`);
      if (window.SR5Toast) window.SR5Toast.success(`Saved countermeasures to Location "${secState.facilityName}".`);
      rerender();
    }
    return ok;
  }

  function toggleAddCmForm(open) {
    showAddCmForm = open === undefined ? !showAddCmForm : Boolean(open);
    editingCmId = null;
    rerender();
  }

  function setEditingCmId(cmId) {
    editingCmId = editingCmId === cmId ? null : (cmId || null);
    showAddCmForm = false;
    rerender();
  }

  function toggleHtrDispatch() {
    if (secState.zone === "Z") return;
    secState.htrDispatched = !secState.htrDispatched;
    if (secState.htrDispatched && secState.htrTurnsLeft <= 0) {
      secState.htrTurnsLeft = (ZONES[secState.zone]?.htrMins || 5) * 20;
      secState.htrArrived = false;
    }
    addLog(secState.htrDispatched ? `HTR Dispatched (${formatCountdown(secState.htrTurnsLeft)})` : "HTR Dispatch stood down");
    rerender();
  }

  function resetHtr() {
    const z = ZONES[secState.zone] || ZONES.AA;
    secState.stage = 0;
    secState.htrDispatched = false;
    secState.htrArrived = false;
    secState.htrTurnsLeft = z.htrMins > 0 ? z.htrMins * 20 : 0;
    addLog(`Alert Stage & HTR Countdown reset to Green / Standby (${z.htrMins > 0 ? formatCountdown(secState.htrTurnsLeft) : "Zone Z"}).`);
    rerender();
  }

  function tickHtr(deltaTurns) {
    if (!secState.htrDispatched) return;
    secState.htrTurnsLeft = Math.max(0, Number(secState.htrTurnsLeft || 0) + Number(deltaTurns || 0));
    if (secState.htrTurnsLeft === 0 && !secState.htrArrived) {
      secState.htrArrived = true;
      addLog("HTR ARRIVAL! High-Threat Response breach team is ON SITE!");
    } else if (secState.htrTurnsLeft > 0) {
      secState.htrArrived = false;
    }
    rerender();
  }

  function onCombatTurnAdvance() {
    if (!secState.htrDispatched || secState.htrTurnsLeft <= 0) return;
    secState.htrTurnsLeft = Math.max(0, secState.htrTurnsLeft - 1);
    if (secState.htrTurnsLeft === 0 && !secState.htrArrived) {
      secState.htrArrived = true;
      addLog("HTR ARRIVAL! Countdown hit 0 on Combat Turn advance!");
    }
    save();
  }

  function spawnWave(waveType) {
    if (!window.SR5GMOverwatch?.spawnNpcEntry) return;
    const z = ZONES[secState.zone] || ZONES.AA;
    const pr = z.guardPR || 3;
    const hr = Math.max(1, Number(secState.hostRating || z.hostR || 4));
    const wf = Math.max(2, Number(secState.wardForce || z.wardF || 4));

    if (waveType === "guards") {
      const pool = 6 + (pr * 2);
      const arm = 8 + (pr * 2);
      const ini = 9 + (pr * 2);
      for (let i = 1; i <= 2; i++) {
        window.SR5GMOverwatch.spawnNpcEntry({
          name: `${secState.zone} Security Guard #${i} (PR ${pr})`,
          plane: "meatspace", initScore: ini, baseInit: `${ini - 3}+1d6`,
          pool, armor: arm, maxPhys: 10, maxStun: 10, isGrunt: true,
          notes: `Zone ${secState.zone} on-site patrol | Maglock R${z.maglockR}`
        });
      }
      addLog(`Spawned Wave: 2x Security Guards (PR ${pr}) in Meatspace.`);
    } else if (waveType === "drones") {
      for (let i = 1; i <= 2; i++) {
        window.SR5GMOverwatch.spawnNpcEntry({
          name: `Security Steel Lynx / Turret #${i}`,
          plane: "meatspace", initScore: 14, baseInit: "6+4d6",
          pool: 10 + Math.min(4, pr), armor: 12, maxPhys: 10, maxStun: 0, isGrunt: true,
          notes: "Automated Facility Defense | LMG / Assault Rifle"
        });
      }
      addLog("Spawned Wave: 2x Automated Security Drones/Turrets in Meatspace.");
    } else if (waveType === "matrix") {
      const icName = secState.stage >= 3 ? "Black IC" : (secState.stage >= 2 ? "Killer IC" : "Patrol IC");
      window.SR5GMOverwatch.spawnNpcEntry({
        name: `Host ${icName} (R${hr})`,
        plane: "matrix", initScore: (hr * 2) + 14, baseInit: `${hr * 2 + 2}+4d6`,
        pool: hr * 2, armor: hr * 2, maxPhys: 8 + Math.ceil(hr / 2), maxStun: 0, isGrunt: true,
        notes: `Host Rating ${hr} Countermeasure (${icName})`
      });
      window.SR5GMOverwatch.spawnNpcEntry({
        name: `Facility Security Spider (VR)`,
        plane: "matrix", initScore: 22, baseInit: "10+4d6",
        pool: 10 + pr, armor: 9, maxPhys: 10, maxStun: 10, isGrunt: false,
        notes: `Hot-Sim VR Defender | Host R${hr}`
      });
      addLog(`Spawned Wave: Host ${icName} (R${hr}) + Security Spider in Matrix.`);
    } else if (waveType === "astral") {
      window.SR5GMOverwatch.spawnNpcEntry({
        name: `Facility Security Spirit (F${wf})`,
        plane: "astral", initScore: (wf * 2) + 7, baseInit: `${wf * 2}+2d6`,
        pool: wf * 2, armor: wf * 2, maxPhys: 8 + Math.ceil(wf / 2), maxStun: 8 + Math.ceil(wf / 2), isGrunt: false,
        notes: `Astral Patrol / Ward Guardian (Force ${wf})`
      });
      addLog(`Spawned Wave: Security Spirit (F${wf}) in Astral Space.`);
    } else if (waveType === "watcher") {
      window.SR5GMOverwatch.spawnNpcEntry({
        name: `Watcher Spirit Tripwire (F2)`,
        plane: "astral", initScore: 11, baseInit: "4+2d6",
        pool: 4, armor: 0, maxPhys: 9, maxStun: 9, isGrunt: true,
        notes: "Astral Tripwire: alerts On-Call Security Mage immediately on intruder sighting."
      });
      addLog("Spawned Wave: Watcher Spirit Tripwire (F2) in Astral Space.");
    } else if (waveType === "astral_mage") {
      const am = secState.astralMage || { name: "On-Call Security Mage", tradition: "Hermetic", rating: 4, etaTurns: 2 };
      const r = Math.max(2, Number(am.rating || 4));
      window.SR5GMOverwatch.spawnNpcEntry({
        name: `${am.name || "Security Mage"} (Astral Proj, ${am.tradition || "Hermetic"})`,
        plane: "astral", initScore: (r * 2) + 11, baseInit: `${r * 2 + 2}+3d6`,
        pool: r * 2 + 4, armor: r, maxPhys: 10, maxStun: 10, isGrunt: false,
        notes: `Astral Spider (${am.tradition || "Hermetic"}, Magic ${r}, ETA ${am.etaTurns || 2}T) | Ward F${wf}`
      });
      addLog(`Spawned Astral Security Mage: ${am.name} (${am.tradition}, Magic ${r}) in Astral Space.`);
    } else if (waveType === "critter") {
      for (let i = 1; i <= 2; i++) {
        window.SR5GMOverwatch.spawnNpcEntry({
          name: `Security Hellhound / Barghest #${i} (Dual-Natured)`,
          plane: "meatspace", initScore: 13, baseInit: "8+1d6",
          pool: 10, armor: 6, maxPhys: 10, maxStun: 10, isGrunt: true,
          notes: "Dual-Natured Awakened Guard Critter (perceives & engages both Meatspace and Astral)."
        });
      }
      addLog("Spawned Wave: 2x Dual-Natured Security Critters in Meatspace/Astral.");
    } else if (waveType === "htr") {
      const htrPR = Math.min(6, Math.max(4, pr + 1));
      window.SR5GMOverwatch.spawnNpcEntry({
        name: `HTR Team Lead (PR ${htrPR})`,
        plane: "meatspace", initScore: 23, baseInit: "13+3d6",
        pool: 14 + Math.max(0, htrPR - 4) * 2, armor: 18, maxPhys: 12, maxStun: 11, isGrunt: false,
        notes: "HTR Commander | Ares Alpha (APDS) + Tactical Network"
      });
      for (let i = 1; i <= 2; i++) {
        window.SR5GMOverwatch.spawnNpcEntry({
          name: `HTR Breacher #${i} (PR ${htrPR})`,
          plane: "meatspace", initScore: 20, baseInit: "12+2d6",
          pool: 13 + Math.max(0, htrPR - 4) * 2, armor: 16, maxPhys: 11, maxStun: 10, isGrunt: true,
          notes: "HTR Strike Squad | Flash-Bangs, Heavy Armor, APDS"
        });
      }
      addLog(`BREACH! Spawned HTR Strike Team (Lead + 2x Breachers, PR ${htrPR}) into Meatspace.`);
    }
    save();
  }

  function clearLog() {
    secState.log = [];
    rerender();
  }

  function launchExfilChase() {
    if (!window.SR5GMChaseTracker?.launchFromSecurity) return false;
    window.SR5GMChaseTracker.launchFromSecurity(secState);
    addLog(`Launched Exfil Chase from ${secState.facilityName} (Zone ${secState.zone}).`);
    if (window.SR5GMOverwatch?.setGmSubTab) window.SR5GMOverwatch.setGmSubTab("chase");
    save();
    return true;
  }

  function loadFacilityProfile(profile) {
    if (!profile || typeof profile !== "object") return;
    secState.locationId = profile.id || null;
    secState.facilityName = profile.name || secState.facilityName;
    if (profile.zone && ZONES[profile.zone]) setZone(profile.zone);
    if (profile.hostRating !== undefined) secState.hostRating = Number(profile.hostRating);
    if (profile.wardForce !== undefined) secState.wardForce = Number(profile.wardForce);
    if (profile.bgcAspect !== undefined) secState.bgcAspect = String(profile.bgcAspect || "Unaspected");
    if (profile.linkedHostId !== undefined) secState.linkedHostId = String(profile.linkedHostId || "");
    if (profile.astralMage && typeof profile.astralMage === "object") {
      secState.astralMage = { name: "On-Call Security Mage", tradition: "Hermetic", rating: 4, etaTurns: 2, ...profile.astralMage };
    }
    const nextList = Array.isArray(profile.countermeasures) && profile.countermeasures.length > 0
      ? profile.countermeasures.map(normalizeCountermeasure)
      : cloneDefaultCountermeasures();
    secState.countermeasuresList = nextList;
    secState.countermeasures = {};
    nextList.forEach((cm) => {
      secState.countermeasures[cm.id] = Boolean(cm.defaultOn);
    });
    showAddCmForm = false;
    editingCmId = null;
    addLog(`Loaded Location Profile: ${secState.facilityName} (Zone ${secState.zone}, ${nextList.length} countermeasures, BGC Aspect: ${secState.bgcAspect})`);
    rerender();
  }

  function renderStatusPill() {
    const st = STAGES[secState.stage] || STAGES[0];
    if (secState.stage === 0 && !secState.htrDispatched) return "";
    const htrTxt = secState.htrArrived
      ? " | HTR ON SITE!"
      : (secState.htrDispatched ? ` | HTR ${secState.htrTurnsLeft}T` : "");
    return `<button type="button" onclick="SR5GMOverwatch.setGmSubTab('security')" class="${st.badge} px-2.5 py-1 mono text-xs font-bold border-0 cursor-pointer">${esc(secState.zone)}: ${esc(st.name)}${htrTxt}</button>`;
  }

  // === v2.4: GM HIDDEN G.O.D. & OVERWATCH CHECKUP (SR5 pp. 231–232, 238) ===

  function ensureGodList() {
    if (!Array.isArray(secState.godTrackers)) secState.godTrackers = [];
    return secState.godTrackers;
  }

  function findGodEntry(idOrUid) {
    const key = String(idOrUid || "");
    return ensureGodList().find((g) => g && (String(g.id) === key || (g.uid && String(g.uid) === key) || String(g.name) === key)) || null;
  }

  function getGodEntryForRunner(uid, name) {
    const list = ensureGodList();
    if (uid) {
      const byUid = list.find((g) => g && g.uid && String(g.uid) === String(uid));
      if (byUid) return byUid;
    }
    if (name) {
      const byName = list.find((g) => g && g.name && String(g.name).toLowerCase() === String(name).toLowerCase());
      if (byName) return byName;
    }
    return null;
  }

  function syncGodFromRoster() {
    const list = ensureGodList();
    const rosterObj = window.AppStore?.roster;
    const runners = rosterObj && typeof rosterObj === "object"
      ? Object.values(rosterObj)
      : (window.AppStore?.state ? [window.AppStore.state] : []);
    let added = 0;
    for (const r of runners) {
      if (!r || typeof r !== "object") continue;
      const isMatrix = Boolean(r.cyberdeck?.name || r.cyberdeck?.active || r.selectedTalent === "Technomancer" || Number(r.attrs?.RES || 0) > 0);
      if (!isMatrix) continue;
      if (getGodEntryForRunner(r.uid, r.name)) continue;
      const hasDataHog = Array.isArray(r.qualities) && r.qualities.some((q) => /data\s*hog/i.test(String(q?.name || q || "")));
      const startOs = Math.max(0, Number(r.cyberdeck?.overwatchScore || 0));
      const cap = hasDataHog ? 30 : 40;
      list.push({
        id: "god_" + Date.now().toString(36) + "_" + added,
        uid: r.uid || "",
        name: r.name || "Decker",
        realOs: startOs,
        lastKnownOs: null,
        threshold: cap,
        elapsedMins: 0,
        tickDue: false,
        converged: startOs >= cap
      });
      added += 1;
    }
    if (added > 0) addLog(`Synced ${added} Matrix PC(s) into GM Hidden G.O.D. tracker.`);
    rerender();
    return list;
  }

  function addGodDecker(name, threshold) {
    const clean = String(name || "").trim() || `Decker ${ensureGodList().length + 1}`;
    const cap = Number(threshold) === 30 ? 30 : 40;
    const entry = {
      id: "god_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5),
      uid: "",
      name: clean,
      realOs: 0,
      lastKnownOs: null,
      threshold: cap,
      elapsedMins: 0,
      tickDue: false,
      converged: false
    };
    ensureGodList().push(entry);
    rerender();
    return entry;
  }

  function removeGodDecker(id) {
    secState.godTrackers = ensureGodList().filter((g) => g.id !== id);
    rerender();
  }

  function setGodThreshold(id, threshold) {
    const g = findGodEntry(id);
    if (!g) return;
    g.threshold = Number(threshold) === 30 ? 30 : 40;
    g.converged = g.realOs >= g.threshold;
    rerender();
  }

  function modGodOs(id, delta, reason) {
    const g = findGodEntry(id);
    if (!g) return null;
    const prev = Number(g.realOs || 0);
    const next = Math.max(0, prev + Number(delta || 0));
    g.realOs = next;
    if (prev === 0 && next > 0) {
      g.elapsedMins = 0;
      g.tickDue = false;
    }
    if (next === 0) {
      g.elapsedMins = 0;
      g.tickDue = false;
      g.converged = false;
      g.lastKnownOs = 0;
    } else if (next >= g.threshold && !g.converged) {
      g.converged = true;
      addLog(`G.O.D. CONVERGENCE! ${g.name} hit ${next}/${g.threshold} OS — 12 DV Matrix, Forced Reboot & Physical GPS Trace (SR5 p. 231).`);
      if (window.SR5Toast) window.SR5Toast.error(`G.O.D. CONVERGENCE: ${g.name} (${next}/${g.threshold} OS)!`);
    } else if (reason) {
      addLog(`G.O.D. [${g.name}]: ${delta >= 0 ? "+" : ""}${delta} OS (${reason}) -> hidden ${next}/${g.threshold}.`);
    }
    rerender();
    return g;
  }

  function advanceGodMinutes(mins) {
    const m = Math.max(0, Number(mins || 0));
    if (m <= 0) return;
    let anyDue = false;
    for (const g of ensureGodList()) {
      if (!g || g.realOs <= 0 || g.converged) continue;
      g.elapsedMins = Number(g.elapsedMins || 0) + m;
      if (g.elapsedMins >= 15) {
        g.tickDue = true;
        anyDue = true;
      }
    }
    if (anyDue) addLog(`G.O.D. 15-minute Overwatch tick due (+2d6 OS, SR5 p. 231).`);
    rerender();
  }

  function applyGod15mTick(id, rolled2d6) {
    const g = findGodEntry(id);
    if (!g) return null;
    const roll = Math.max(2, Math.min(12, parseInt(rolled2d6, 10) || 7));
    g.elapsedMins = Math.max(0, Number(g.elapsedMins || 0) - 15);
    g.tickDue = g.elapsedMins >= 15;
    return modGodOs(id, roll, `15m G.O.D. +2d6 tick`);
  }

  function checkOverwatchScore(id, gmDefenseHits) {
    const g = findGodEntry(id);
    if (!g) return null;
    const hits = Math.max(0, parseInt(gmDefenseHits, 10) || 0);
    modGodOs(id, hits, `Check OS (+${hits} GM hits)`);
    g.lastKnownOs = g.realOs;
    const st = window.AppStore?.state;
    if (st && ((g.uid && st.uid === g.uid) || (g.name && st.name === g.name))) {
      st.cyberdeck = st.cyberdeck || { overwatchScore: 0 };
      st.cyberdeck.overwatchScore = g.lastKnownOs;
    }
    addLog(`Check Overwatch Score [${g.name}]: revealed OS = ${g.lastKnownOs}/${g.threshold}.`);
    rerender();
    return g;
  }

  function rebootGodDecker(idOrUid) {
    const g = findGodEntry(idOrUid);
    if (!g) return null;
    g.realOs = 0;
    g.lastKnownOs = 0;
    g.elapsedMins = 0;
    g.tickDue = false;
    g.converged = false;
    const st = window.AppStore?.state;
    if (st && ((g.uid && st.uid === g.uid) || (g.name && st.name === g.name))) {
      if (st.cyberdeck) st.cyberdeck.overwatchScore = 0;
    }
    addLog(`G.O.D. [${g.name}]: Persona rebooted — OS reset to 0.`);
    rerender();
    return g;
  }

  function escalateFromConvergence(id) {
    const g = findGodEntry(id);
    if (!g) return;
    if (secState.stage < 3) setStage(3);
    addLog(`G.O.D. GPS Trace from ${g.name} Convergence escalated physical facility security!`);
    rerender();
  }

  function getGodAlerts() {
    const list = ensureGodList();
    return {
      converged: list.filter((g) => g && g.converged),
      ticksDue: list.filter((g) => g && g.tickDue && !g.converged)
    };
  }

  if (window.SR5Calendar && typeof window.SR5Calendar.subscribe === "function") {
    try {
      const initCal = window.SR5Calendar.getState?.();
      if (initCal && typeof initCal.ms === "number") secState.lastCalMs = initCal.ms;
      window.SR5Calendar.subscribe((calSt) => {
        if (!calSt || typeof calSt.ms !== "number") return;
        if (typeof secState.lastCalMs === "number" && calSt.ms > secState.lastCalMs) {
          const diffMins = Math.floor((calSt.ms - secState.lastCalMs) / 60000);
          if (diffMins > 0) advanceGodMinutes(diffMins);
        }
        secState.lastCalMs = calSt.ms;
      });
    } catch (_) {}
  }

  function renderPanel(gmState) {
    const z = ZONES[secState.zone] || ZONES.AA;
    const st = STAGES[secState.stage] || STAGES[0];

    return `
      <div class="space-y-5">
        <!-- HEADER & ESCALATION TRACK -->
        <section class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span class="md-overline">Facility Security &amp; Escalation Engine</span>
                ${secState.locationId ? `
                  <button type="button" data-swn-loaded-site-breadcrumb="true" onclick="SR5GMLocationBuilder.openLocationEditById('${esc(secState.locationId)}')" class="md-badge-primary px-2 py-0.5 mono text-[10px] font-bold border-0 cursor-pointer" title="Jump to Run Planner Locations and edit this site">
                    Loaded Site: ${esc(secState.facilityName)} (Edit &rarr;)
                  </button>
                ` : ''}
              </div>
              <h2 class="md-headline">${esc(secState.facilityName)}</h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="${st.badge} px-3 py-1 mono text-xs font-bold">${esc(st.name.toUpperCase())}</span>
              <button type="button" onclick="SR5GMSecurityEngine.escalate()" ${secState.stage >= 3 ? 'disabled' : ''} class="md-btn-error py-1.5 px-3.5 disabled:opacity-40">Escalate Alert &rarr;</button>
            </div>
          </div>

          <!-- FACILITY CONFIG ROW -->
          <div class="gm-config-3 text-xs">
            <div class="min-w-0">
              <label class="md-overline block mb-1">Facility / Site Name</label>
              <input type="text" value="${esc(secState.facilityName)}" onchange="SR5GMSecurityEngine.setFacilityName(this.value)" class="md-input w-full py-1.5" />
            </div>
            <div class="min-w-0">
              <label class="md-overline block mb-1">Security Zone (AAA–Z)</label>
              <select onchange="SR5GMSecurityEngine.setZone(this.value)" class="md-select w-full py-1.5 text-xs">
                ${Object.entries(ZONES).map(([code, info]) => `<option value="${code}" ${secState.zone === code ? 'selected' : ''}>${esc(info.label)}</option>`).join("")}
              </select>
            </div>
            <div class="md-card-inner p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center mono">
              <div><div class="md-overline text-[10px]">Guard PR</div><b class="text-sm">${z.guardPR}</b></div>
              <div><div class="md-overline text-[10px]">Host</div><b class="text-sm" style="color: var(--md-primary);">R${secState.hostRating}</b></div>
              <div><div class="md-overline text-[10px]">Ward</div><b class="text-sm" style="color: var(--md-tertiary);">F${secState.wardForce}</b></div>
              <div><div class="md-overline text-[10px]">Maglock</div><b class="text-sm">R${z.maglockR}</b></div>
            </div>
          </div>

          <!-- 4-STAGE ESCALATION BAR -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            ${STAGES.map(s => {
              const active = secState.stage === s.id;
              return `
                <button type="button" onclick="SR5GMSecurityEngine.setStage(${s.id})"
                  class="${active ? 'md-card-high' : 'md-card-inner'} p-3.5 text-left border-0 cursor-pointer space-y-1 transition"
                  style="${active ? 'outline: 2px solid var(--md-primary);' : 'opacity: 0.78;'}">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm font-bold">${s.id}. ${esc(s.name)}</span>
                    ${active ? `<span class="${s.badge} px-2 py-0.5 text-[10px] font-bold mono">ACTIVE</span>` : ''}
                  </div>
                  <div class="md-body-sm">${esc(s.desc)}</div>
                </button>
              `;
            }).join("")}
          </div>
        </section>

        <!-- MIDDLE GRID: HTR COUNTDOWN + REINFORCEMENT WAVES + COUNTERMEASURES -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <!-- LEFT (5 COLS): HTR COUNTDOWN & WAVE SPAWNER -->
          <div class="lg:col-span-5 space-y-5">
            <section class="md-card p-5 space-y-3.5">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <div class="flex items-center gap-2 mb-1">
                    <span class="md-overline">High-Threat Response</span>
                    ${window.SR5Appearance?.renderZoneBadge ? window.SR5Appearance.renderZoneBadge(secState.zone) : `<span class="md-overline">(Zone ${esc(secState.zone)})</span>`}
                  </div>
                  <h3 class="md-title">HTR Arrival Countdown</h3>
                </div>
                <div class="flex items-center gap-1.5">
                  <button type="button" onclick="SR5GMSecurityEngine.resetHtr()" class="md-btn-outlined py-1 px-2.5 text-xs" title="Reset Alert Stage to 0 (Green) and restore base HTR ETA">Reset</button>
                  <button type="button" onclick="SR5GMSecurityEngine.toggleHtrDispatch()" ${secState.zone === 'Z' ? 'disabled' : ''} class="${secState.htrDispatched ? 'md-btn-error' : 'md-btn-tonal'} py-1 px-3 text-xs disabled:opacity-40">
                    ${secState.zone === 'Z' ? 'No HTR (Zone Z)' : (secState.htrDispatched ? 'Stand Down' : 'Dispatch HTR')}
                  </button>
                </div>
              </div>

              <div class="${secState.htrArrived ? 'md-badge-error' : 'md-card-inner'} p-4 text-center mono space-y-1">
                <div class="md-overline">${secState.htrArrived ? 'HTR ON SITE' : (secState.htrDispatched ? 'ETA (Ticks on Next Turn)' : 'Standby (Base ETA)')}</div>
                <div class="text-xl font-bold" style="color: ${secState.htrArrived ? 'inherit' : 'var(--md-primary)'};">
                  ${secState.zone === 'Z' ? 'NONE (Barrens)' : (secState.htrArrived ? 'HTR ON SITE' : formatCountdown(secState.htrTurnsLeft))}
                </div>
              </div>

              ${secState.htrDispatched && secState.zone !== 'Z' ? `
                <div class="grid grid-cols-4 gap-1.5 mono text-xs">
                  <button type="button" onclick="SR5GMSecurityEngine.tickHtr(-1)" class="md-btn-outlined py-1.5">-1 Turn</button>
                  <button type="button" onclick="SR5GMSecurityEngine.tickHtr(-10)" class="md-btn-tonal py-1.5">-10T (30s)</button>
                  <button type="button" onclick="SR5GMSecurityEngine.tickHtr(-20)" class="md-btn-error py-1.5">-1 Min</button>
                  <button type="button" onclick="SR5GMSecurityEngine.tickHtr(20)" class="md-btn-outlined py-1.5">+1 Min</button>
                </div>
              ` : ''}
            </section>

            <!-- 1-CLICK REINFORCEMENT WAVE SPAWNER -->
            <section class="md-card p-5 space-y-3">
              <div>
                <span class="md-overline">Tri-Plane Auto-Spawn</span>
                <h3 class="md-title">Deploy Facility Reinforcements</h3>
              </div>
              <div class="space-y-2">
                <!-- PRIMARY ESCALATION ACTIONS -->
                <button type="button" onclick="SR5GMSecurityEngine.spawnWave('htr')" class="md-btn-error w-full justify-between gap-2 py-2.5 px-3.5">
                  <span class="text-left font-bold">+ DEPLOY HTR BREACH TEAM (Lead + 2x)</span><span class="mono text-[11px] shrink-0">HTR BREACH</span>
                </button>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <button type="button" onclick="SR5GMSecurityEngine.spawnWave('guards')" class="md-btn-tonal justify-between gap-1.5 py-2 px-3 text-xs">
                    <span class="truncate">+ Patrol (2x PR ${z.guardPR})</span><span class="mono text-[10px] shrink-0">PHY</span>
                  </button>
                  <button type="button" onclick="SR5GMSecurityEngine.launchExfilChase()" class="md-btn-tonal justify-between gap-1.5 py-2 px-3 text-xs" title="Open Chase Tracker pre-loaded with Zone ${esc(secState.zone)} pursuers, active Location terrain &amp; hazards">
                    <span class="truncate">Exfil Chase (Z-${esc(secState.zone)}) &rarr;</span><span class="mono text-[10px] shrink-0">CHASE</span>
                  </button>
                </div>

                <!-- SECONDARY / SITUATIONAL SUPPORT SPAWNS -->
                <div class="pt-1.5 border-t md-divider space-y-1.5">
                  <span class="md-overline block text-[10px] opacity-80">Secondary / Specialist Reinforcements</span>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <button type="button" onclick="SR5GMSecurityEngine.spawnWave('drones')" class="md-btn-outlined justify-between gap-1.5 py-1.5 px-2.5 text-xs">
                      <span class="truncate">+ Turrets / Drones (2x)</span><span class="mono text-[10px] opacity-80 shrink-0">PHY</span>
                    </button>
                    <button type="button" onclick="SR5GMSecurityEngine.spawnWave('matrix')" class="md-btn-outlined justify-between gap-1.5 py-1.5 px-2.5 text-xs">
                      <span class="truncate">+ Host IC R${secState.hostRating} &amp; Spider</span><span class="mono text-[10px] opacity-80 shrink-0">MTX</span>
                    </button>
                    <button type="button" onclick="SR5GMSecurityEngine.spawnWave('astral')" class="md-btn-outlined justify-between gap-1.5 py-1.5 px-2.5 text-xs">
                      <span class="truncate">+ Sec Spirit (F${Math.max(2, secState.wardForce)})</span><span class="mono text-[10px] opacity-80 shrink-0">AST</span>
                    </button>
                    <button type="button" onclick="SR5GMSecurityEngine.spawnWave('astral_mage')" class="md-btn-outlined justify-between gap-1.5 py-1.5 px-2.5 text-xs" title="Spawn On-Call Astral Security Mage (ETA ${secState.astralMage?.etaTurns || 2}T)">
                      <span class="truncate">+ Astral Mage (M${secState.astralMage?.rating || 4})</span><span class="mono text-[10px] opacity-80 shrink-0">${esc(secState.astralMage?.tradition || "Hermetic").slice(0, 4).toUpperCase()}</span>
                    </button>
                    <button type="button" onclick="SR5GMSecurityEngine.spawnWave('watcher')" class="md-btn-outlined justify-between gap-1.5 py-1.5 px-2.5 text-xs">
                      <span class="truncate">+ Watcher (F2)</span><span class="mono text-[10px] opacity-80 shrink-0">TRIP</span>
                    </button>
                    <button type="button" onclick="SR5GMSecurityEngine.spawnWave('critter')" class="md-btn-outlined justify-between gap-1.5 py-1.5 px-2.5 text-xs">
                      <span class="truncate">+ Critters (2x Dual)</span><span class="mono text-[10px] opacity-80 shrink-0">DUAL</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <!-- RIGHT (7 COLS): FACILITY COUNTERMEASURES + G.O.D. + EVENT LOG -->
          <div class="lg:col-span-7 space-y-5">
            <section class="md-card p-5 space-y-3" data-swn-sec-countermeasures="true">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span class="md-overline">Tri-Plane Automated Defenses${secState.bgcAspect && secState.bgcAspect !== 'Unaspected' ? ` // BGC: ${esc(secState.bgcAspect)}` : ''}</span>
                  <h3 class="md-title">Facility Countermeasures</h3>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 text-xs">
                  ${secState.locationId ? `<button type="button" onclick="SR5GMSecurityEngine.saveCountermeasuresToLocation()" class="md-btn-outlined py-1 px-2.5" title="Write these countermeasures back to the active Location">Save &rarr; Location</button>` : ''}
                  <button type="button" onclick="SR5GMSecurityEngine.toggleAddCmForm()" class="md-btn-tonal py-1 px-2.5">${showAddCmForm ? 'Close' : '+ Add / Preset'}</button>
                </div>
              </div>

              ${showAddCmForm ? `
                <div class="md-card-inner p-3.5 space-y-2.5 text-xs">
                  <div>
                    <div class="md-overline mb-1.5">1-Click SR5 Starter Presets (Physical / Matrix / Astral)</div>
                    <div class="flex flex-wrap gap-1.5">
                      ${COUNTERMEASURE_PRESETS.map(p => `
                        <button type="button" onclick="SR5GMSecurityEngine.addCountermeasurePreset('${p.id}')" class="md-chip text-[11px] py-0.5 px-2">+ ${esc(p.label)} <span class="opacity-70">(${p.plane.slice(0,3).toUpperCase()})</span></button>
                      `).join("")}
                    </div>
                  </div>
                  <div class="pt-2 border-t md-divider space-y-2">
                    <div style="display: grid; grid-template-columns: 1.6fr 1fr 1fr; gap: 8px; align-items: end;">
                      <div class="min-w-0">
                        <label class="md-overline block text-[10px] mb-1">Custom Name</label>
                        <input id="swn-sec-cm-label" type="text" placeholder="e.g. Halon Fire Suppression" class="md-input w-full py-1 px-2 text-xs" />
                      </div>
                      <div class="min-w-0">
                        <label class="md-overline block text-[10px] mb-1">Plane</label>
                        <select id="swn-sec-cm-plane" class="md-select w-full py-1 px-2 text-xs">
                          <option value="physical">Physical</option>
                          <option value="matrix">Matrix</option>
                          <option value="astral">Astral / Magic</option>
                        </select>
                      </div>
                      <div class="min-w-0">
                        <label class="md-overline block text-[10px] mb-1">Auto-Trigger</label>
                        <select id="swn-sec-cm-stage" class="md-select w-full py-1 px-2 text-xs">
                          <option value="0">Manual Only</option>
                          <option value="1">Stage 1: Passive</option>
                          <option value="2">Stage 2: Active</option>
                          <option value="3">Stage 3: Lockdown</option>
                        </select>
                      </div>
                    </div>
                    <div style="display: grid; grid-template-columns: 2fr 0.6fr 0.6fr auto auto; gap: 8px; align-items: end;">
                      <div class="min-w-0">
                        <label class="md-overline block text-[10px] mb-1">Effect / GM Notes</label>
                        <input id="swn-sec-cm-detail" type="text" placeholder="Rule effect, Force/Rating, DV..." class="md-input w-full py-1 px-2 text-xs" />
                      </div>
                      <div class="min-w-0">
                        <label class="md-overline block text-[10px] mb-1">+Noise</label>
                        <input id="swn-sec-cm-noise" type="number" min="0" max="12" value="0" class="md-input w-full py-1 px-2 text-xs mono" />
                      </div>
                      <div class="min-w-0">
                        <label class="md-overline block text-[10px] mb-1">+BGC</label>
                        <input id="swn-sec-cm-bgc" type="number" min="0" max="12" value="0" class="md-input w-full py-1 px-2 text-xs mono" />
                      </div>
                      <label class="flex items-center gap-1 pb-1.5 cursor-pointer whitespace-nowrap"><input id="swn-sec-cm-on" type="checkbox" /><span>ON</span></label>
                      <button type="button" onclick="SR5GMSecurityEngine.addCustomCountermeasureFromInputs()" class="md-btn-primary py-1.5 px-3 text-xs whitespace-nowrap">+ Add</button>
                    </div>
                  </div>
                </div>
              ` : ''}

              ${window.SR5HudTileKit && typeof window.SR5HudTileKit.ensureStyles === "function" ? window.SR5HudTileKit.ensureStyles() : ""}
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                ${ensureCountermeasuresList().map(cm => {
                  const on = Boolean(secState.countermeasures[cm.id]);
                  const isEdit = editingCmId === cm.id;
                  const planeBadge = cm.plane === "astral" ? "md-badge-tertiary" : (cm.plane === "matrix" ? "md-badge-primary" : "md-badge-secondary");
                  const planeShort = cm.plane === "astral" ? "AST" : (cm.plane === "matrix" ? "MTX" : "PHY");
                  const cmIcon = window.SR5HudTileKit ? window.SR5HudTileKit.renderCountermeasureIcon(cm) : "";
                  if (isEdit) {
                    return `
                      <div class="md-card-high p-3 space-y-2 text-xs" style="outline: 1px solid var(--md-primary);">
                        <div class="flex items-center justify-between gap-2">
                          <span class="md-overline">Edit Countermeasure</span>
                          <button type="button" onclick="SR5GMSecurityEngine.setEditingCmId(null)" class="md-btn-outlined py-0.5 px-2 text-[10px]">Cancel</button>
                        </div>
                        <input id="swn-sec-edit-label-${esc(cm.id)}" type="text" value="${esc(cm.label)}" class="md-input w-full py-1 px-2 text-xs" />
                        <input id="swn-sec-edit-detail-${esc(cm.id)}" type="text" value="${esc(cm.detail)}" placeholder="Effect / notes..." class="md-input w-full py-1 px-2 text-xs" />
                        <div class="grid grid-cols-4 gap-1.5">
                          <select id="swn-sec-edit-plane-${esc(cm.id)}" class="md-select py-1 px-1.5 text-[11px]">
                            <option value="physical" ${cm.plane === 'physical' ? 'selected' : ''}>Physical</option>
                            <option value="matrix" ${cm.plane === 'matrix' ? 'selected' : ''}>Matrix</option>
                            <option value="astral" ${cm.plane === 'astral' ? 'selected' : ''}>Astral</option>
                          </select>
                          <select id="swn-sec-edit-stage-${esc(cm.id)}" class="md-select py-1 px-1.5 text-[11px]">
                            <option value="0" ${cm.triggerStage === 0 ? 'selected' : ''}>Manual</option>
                            <option value="1" ${cm.triggerStage === 1 ? 'selected' : ''}>Stage 1</option>
                            <option value="2" ${cm.triggerStage === 2 ? 'selected' : ''}>Stage 2</option>
                            <option value="3" ${cm.triggerStage === 3 ? 'selected' : ''}>Stage 3</option>
                          </select>
                          <input id="swn-sec-edit-noise-${esc(cm.id)}" type="number" min="0" max="12" value="${cm.noiseMod || 0}" title="+Matrix Noise" class="md-input py-1 px-1.5 text-[11px] mono" />
                          <input id="swn-sec-edit-bgc-${esc(cm.id)}" type="number" min="0" max="12" value="${cm.bgcMod || 0}" title="+Background Count" class="md-input py-1 px-1.5 text-[11px] mono" />
                        </div>
                        <div class="flex justify-end gap-1.5">
                          <button type="button" onclick="SR5GMSecurityEngine.removeCountermeasure('${esc(cm.id)}')" class="md-btn-error py-0.5 px-2 text-[11px]">Delete</button>
                          <button type="button" onclick="SR5GMSecurityEngine.saveInlineEditFromInputs('${esc(cm.id)}')" class="md-btn-primary py-0.5 px-2.5 text-[11px]">Save</button>
                        </div>
                      </div>
                    `;
                  }
                  return `
                    <div class="swn-hud-tile ${on ? 'is-alert' : 'is-dim'} p-3 flex flex-col justify-between gap-2">
                      <button type="button" onclick="SR5GMSecurityEngine.toggleCountermeasure('${esc(cm.id)}')" class="text-left border-0 bg-transparent p-0 cursor-pointer flex items-start gap-2.5 w-full" style="color: inherit;">
                        <div class="shrink-0 flex items-center justify-center rounded" style="width:34px;height:34px;background:rgba(10,14,22,0.72);border:1px solid ${on ? 'rgba(239,68,68,0.55)' : 'rgba(122,212,230,0.28)'};color:${on ? '#fca5a5' : '#9ce6f5'};">
                          ${cmIcon}
                        </div>
                        <div class="min-w-0 flex-1">
                          <div class="flex items-start justify-between gap-1.5">
                            <div class="text-xs font-bold leading-snug" style="color:#eef8fc;">${esc(cm.label)}</div>
                            <span class="${on ? 'md-badge-error' : 'md-badge-secondary'} px-1.5 py-0.5 mono text-[9px] font-bold shrink-0">${on ? 'ACTIVE' : 'OFF'}</span>
                          </div>
                          <div class="text-[11px] opacity-80 mt-0.5 leading-snug">${esc(cm.detail)}</div>
                        </div>
                      </button>
                      <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-white/10 text-[10px] mono">
                        <div class="flex flex-wrap items-center gap-1">
                          <span class="${planeBadge} px-1.5 py-0.5 font-bold">${planeShort}</span>
                          ${cm.triggerStage > 0 ? `<span class="swn-hud-tile-code">S${cm.triggerStage}+</span>` : ''}
                          ${cm.noiseMod > 0 ? `<span class="swn-hud-tile-tag">+${cm.noiseMod}N</span>` : ''}
                          ${cm.bgcMod > 0 ? `<span class="md-badge-tertiary px-1.5 py-0.5">+${cm.bgcMod} BGC</span>` : ''}
                          ${cm.linkedMapRef ? `<span class="swn-hud-tile-code" title="Linked to Site Map device">MAP</span>` : ''}
                          ${cm.linkedHostId || cm.linkedSubId ? `<span class="swn-hud-tile-tag" title="Linked to Matrix Host">HOST</span>` : ''}
                        </div>
                        <div class="flex items-center gap-1">
                          ${cm.spawnKind ? `<button type="button" onclick="SR5GMSecurityEngine.spawnWave('${esc(cm.spawnKind)}')" class="md-btn-tonal py-0 px-1.5 text-[10px]">+Spawn</button>` : ''}
                          <button type="button" onclick="SR5GMSecurityEngine.setEditingCmId('${esc(cm.id)}')" class="md-btn-outlined py-0 px-1.5 text-[10px]" title="Edit countermeasure">Edit</button>
                        </div>
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>
            </section>

            <!-- GM HIDDEN G.O.D. & OVERWATCH CHECKUP (v2.4 — SR5 pp. 231, 238) -->
            <section class="md-card p-5 space-y-3" data-swn-god-panel="true">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span class="md-overline">Matrix Security // GM Secret (SR5 p. 231, 238)</span>
                  <h3 class="md-title">G.O.D. &amp; Hidden Overwatch Score Tracker</h3>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 text-xs">
                  <button type="button" onclick="SR5GMSecurityEngine.syncGodFromRoster()" class="md-btn-tonal py-1 px-2.5">+ Sync Matrix PCs</button>
                  <button type="button" onclick="const n=prompt('Decker / Technomancer name:'); if(n) SR5GMSecurityEngine.addGodDecker(n, 40);" class="md-btn-outlined py-1 px-2.5">+ Add Decker</button>
                  <button type="button" onclick="SR5GMSecurityEngine.advanceGodMinutes(15)" class="md-btn-outlined py-1 px-2.5 mono" title="Advance G.O.D. timer by +15 minutes for all illegally online deckers">+15 min</button>
                </div>
              </div>

              ${ensureGodList().length ? `
                <div class="space-y-2.5 text-xs">
                  ${ensureGodList().map((g) => `
                    <div class="${g.converged ? 'md-card-high' : 'md-card-inner'} p-3.5 space-y-2.5 rounded-lg" style="${g.converged ? 'border:1.5px solid var(--md-error);' : ''}">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex flex-wrap items-center gap-2">
                          <span class="text-sm font-bold">${esc(g.name)}</span>
                          <span class="${g.converged ? 'md-badge-error' : (g.realOs >= g.threshold - 10 ? 'md-badge-tertiary' : 'md-badge-primary')} px-2 py-0.5 mono font-bold">
                            REAL OS: ${g.realOs}/${g.threshold}
                          </span>
                          <span class="md-badge-secondary px-2 py-0.5 mono">
                            Player Knows: ${g.lastKnownOs === null ? "Unknown" : g.lastKnownOs}
                          </span>
                          <select onchange="SR5GMSecurityEngine.setGodThreshold('${esc(g.id)}', this.value)" class="md-select py-0 px-1.5 text-[11px] mono" style="height:24px;" title="Convergence threshold (40 Standard, 30 Data Hog)">
                            <option value="40" ${g.threshold === 40 ? "selected" : ""}>Cap 40</option>
                            <option value="30" ${g.threshold === 30 ? "selected" : ""}>Cap 30 (Data Hog)</option>
                          </select>
                        </div>
                        <div class="flex items-center gap-1 mono">
                          <button type="button" onclick="SR5GMSecurityEngine.modGodOs('${esc(g.id)}', 1, 'Action hits')" class="md-btn-outlined py-0.5 px-2 text-xs">+1</button>
                          <button type="button" onclick="SR5GMSecurityEngine.modGodOs('${esc(g.id)}', 2, 'Action hits')" class="md-btn-outlined py-0.5 px-2 text-xs">+2</button>
                          <button type="button" onclick="SR5GMSecurityEngine.modGodOs('${esc(g.id)}', 3, 'Action hits')" class="md-btn-outlined py-0.5 px-2 text-xs">+3</button>
                          <button type="button" onclick="SR5GMSecurityEngine.modGodOs('${esc(g.id)}', 5, 'Action hits')" class="md-btn-tonal py-0.5 px-2 text-xs">+5</button>
                          <button type="button" onclick="SR5GMSecurityEngine.rebootGodDecker('${esc(g.id)}')" class="md-btn-outlined py-0.5 px-2 text-xs" title="Reboot persona &amp; reset OS to 0">Reboot (0)</button>
                          <button type="button" onclick="SR5GMSecurityEngine.removeGodDecker('${esc(g.id)}')" class="md-icon-btn w-6 h-6 text-xs" aria-label="Remove">&times;</button>
                        </div>
                      </div>

                      ${g.converged ? `
                        <div class="md-badge-error p-2.5 rounded flex flex-wrap items-center justify-between gap-2">
                          <span><b>G.O.D. CONVERGENCE!</b> 12 DV Matrix Damage &bull; Forced Reboot (Dumpshock 6S/6P) &bull; Physical GPS Trace Sent!</span>
                          <button type="button" onclick="SR5GMSecurityEngine.escalateFromConvergence('${esc(g.id)}')" class="md-btn-filled py-0.5 px-2.5 text-[11px]">Escalate Physical Alert &rarr;</button>
                        </div>
                      ` : ""}

                      ${g.tickDue && !g.converged ? `
                        <div class="md-badge-tertiary p-2 rounded flex flex-wrap items-center justify-between gap-2 mono">
                          <span><b>15m G.O.D. Tick Due!</b> Roll physical 2d6 &amp; apply:</span>
                          <div class="flex items-center gap-1.5">
                            <input id="god-tick-${esc(g.id)}" type="number" min="2" max="12" value="7" class="md-input w-14 py-0.5 px-1.5 text-center mono text-xs" />
                            <button type="button" onclick="SR5GMSecurityEngine.applyGod15mTick('${esc(g.id)}', document.getElementById('god-tick-${esc(g.id)}')?.value)" class="md-btn-filled py-0.5 px-2.5 text-[11px]">Apply +2d6</button>
                          </div>
                        </div>
                      ` : ""}

                      <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t md-divider mono text-[11px]">
                        <span class="opacity-75">Timer: ${g.elapsedMins || 0}/15 min &middot; Check OS: EW+LOG [Sleaze] vs 6 dice</span>
                        <div class="flex items-center gap-1.5">
                          <label class="opacity-80">GM 6d6 Hits:</label>
                          <input id="god-chk-${esc(g.id)}" type="number" min="0" max="6" value="2" class="md-input w-12 py-0.5 px-1 text-center text-xs" />
                          <button type="button" onclick="SR5GMSecurityEngine.checkOverwatchScore('${esc(g.id)}', document.getElementById('god-chk-${esc(g.id)}')?.value)" class="md-btn-tonal py-0.5 px-2.5 text-[11px]">Check OS &rarr; Reveal</button>
                        </div>
                      </div>
                    </div>
                  `).join("")}
                </div>
              ` : `<div class="md-body-sm">No deckers tracked yet. Click <b>+ Sync Matrix PCs</b> to track hidden G.O.D. Overwatch Scores behind the GM screen.</div>`}
            </section>

            <section class="md-card p-5 space-y-3">
              <div class="flex items-center justify-between">
                <div>
                  <span class="md-overline">Security Timeline</span>
                  <h3 class="md-title">Escalation &amp; Response Log</h3>
                </div>
                <button type="button" onclick="SR5GMSecurityEngine.clearLog()" class="md-btn-outlined py-1 px-2.5 text-xs">Clear Log</button>
              </div>
              <div class="space-y-1.5 max-h-48 overflow-y-auto pr-1 text-xs mono">
                ${(secState.log || []).map(e => `
                  <div class="md-card-inner px-3 py-1.5 flex items-center gap-2">
                    <span class="md-badge-secondary px-1.5 py-0.5 text-[10px] font-bold shrink-0">T${e.turn}</span>
                    <span>${esc(e.msg)}</span>
                  </div>
                `).join("") || '<div class="md-body-sm">No security events triggered yet.</div>'}
              </div>
            </section>
          </div>
        </div>
      </div>
    `;
  }

  return {
    ZONES,
    BGC_ASPECTS,
    COUNTERMEASURE_PRESETS,
    getState: () => secState,
    getPresets: () => COUNTERMEASURE_PRESETS.slice(),
    getCountermeasures,
    addCountermeasure,
    addCountermeasurePreset,
    addCustomCountermeasureFromInputs,
    updateCountermeasure,
    saveInlineEditFromInputs,
    removeCountermeasure,
    triggerByMapRef,
    saveCountermeasuresToLocation,
    toggleAddCmForm,
    setEditingCmId,
    setFacilityName,
    setZone,
    setStage,
    escalate,
    resetHtr,
    toggleCountermeasure,
    setCountermeasureState,
    toggleHtrDispatch,
    tickHtr,
    onCombatTurnAdvance,
    spawnWave,
    launchExfilChase,
    clearLog,
    loadFacilityProfile,
    syncGodFromRoster,
    addGodDecker,
    removeGodDecker,
    setGodThreshold,
    modGodOs,
    advanceGodMinutes,
    applyGod15mTick,
    checkOverwatchScore,
    rebootGodDecker,
    escalateFromConvergence,
    getGodEntryForRunner,
    getGodAlerts,
    renderStatusPill,
    renderPanel
  };
})();
