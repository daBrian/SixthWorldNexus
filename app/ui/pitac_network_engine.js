// @ts-check
/**
 * SIXTH WORLD NEXUS UI - PI-TAC TACTICAL NETWORK COMMAND MODULE (Run & Gun pp. 108-110)
 * Fullbredds taktisk central som visas i egen villkorad Play Mode-flik ("PI-TAC")
 * endast när karaktären har en PI-TAC installerad i utrustningen (eller är länkad till lagets hubb):
 * - Level I  (Renraku Taka, DR 4, max 6 noder): +1 Perception, Team Biomonitor, Weapon Status, GPS/Feeds
 * - Level II (Novatech Tactician, DR 5, max 7 noder): +2 Perc, +1 Sneak, +1 Combat Mode, Host +2 FW/DP,
 *            Trauma Module (auto-injektor), Team Leader Simple Action + 5 Init-överföring
 * - Level III (ComPac-Esprit General, DR 6, max 9 noder): +3 Perc, +2 Sneak, +2 Track, +2 Combat Mode,
 *            Host +6 FW & DP, Team Leader 10 Init (eller 5+5), Remote Vehicle/Drone Dogbrain (3 Marks)
 * Bakåtkompatibel med befintliga tester för evaluateNetwork() och renderNetworkSvg().
 * 100% offline (file:///), noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5PiTacNetwork = (function() {
  const LEVEL_REQ = { 1: 2, 2: 4, 3: 6 };

  const LEVEL_SPECS = {
    1: {
      level: 1,
      model: "Renraku Taka",
      deviceRating: 4,
      maxMembers: 6, // floor(4 * 1.5)
      perception: 1,
      sneaking: 0,
      tracking: 0,
      combatBonus: 0,
      hostBoostMode: "none",
      hostBoostVal: 0,
      initTransferMax: 0,
      initTransferTargets: 0,
      traumaModule: false,
      droneOverrideMarks: 0
    },
    2: {
      level: 2,
      model: "Novatech Tactician",
      deviceRating: 5,
      maxMembers: 7, // floor(5 * 1.5)
      perception: 2,
      sneaking: 1,
      tracking: 0,
      combatBonus: 1,
      hostBoostMode: "single", // +floor(DR/2) = +2 to Firewall OR Data Processing
      hostBoostVal: 2,
      initTransferMax: 5,
      initTransferTargets: 1,
      traumaModule: true,
      droneOverrideMarks: 0
    },
    3: {
      level: 3,
      model: "ComPac-Esprit General",
      deviceRating: 6,
      maxMembers: 9, // floor(6 * 1.5)
      perception: 3,
      sneaking: 2,
      tracking: 2,
      combatBonus: 2,
      hostBoostMode: "both", // +DR = +6 to BOTH Firewall and Data Processing
      hostBoostVal: 6,
      initTransferMax: 10,
      initTransferTargets: 2,
      traumaModule: true,
      droneOverrideMarks: 3
    }
  };

  const COMBAT_MODE_SKILLS = ["Automatics", "Pistols", "Longarms", "Armed Combat", "Unarmed Combat"];
  const TRAUMA_TRIGGERS = ["On 6+ Physical Damage", "On Unconscious / Overflow", "On Stun Full", "Manual Remote Trigger"];
  const DRONE_COMMANDS = ["Move to Waypoint", "Engage Target", "Suppress Area", "Hold / Evade"];

  let draftMemberName = "";
  let draftMemberKind = "runner"; // runner | drone
  let mapOpen = true;
  let controlsOpen = true;

  /** @param {any} s */
  function esc(s) {
    const fn = /** @type {any} */ (window).escHtml;
    return fn ? fn(s) : String(s ?? "");
  }

  /** @param {any} s */
  function escAttr(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;");
  }

  /**
   * Detekterar om karaktären (eller en lagkamrat i rostern) har en PI-TAC installerad i gear.
   * @param {any} state
   * @returns {{ level: number, model: string, deviceRating: number, source: string, ownerName: string } | null}
   */
  function detectInstalledPiTac(state) {
    const st = state || {};
    const parseGearList = (/** @type {any[]} */ gearArr) => {
      let bestLevel = 0;
      let bestName = "";
      for (const g of (Array.isArray(gearArr) ? gearArr : [])) {
        const nm = String(g?.name || "");
        if (!/pi-?tac/i.test(nm)) continue;
        let lvl = 1;
        if (/level\s*iii|level\s*3|compac-?esprit|general/i.test(nm)) lvl = 3;
        else if (/level\s*ii|level\s*2|novatech|tactician/i.test(nm)) lvl = 2;
        if (lvl > bestLevel) {
          bestLevel = lvl;
          bestName = nm;
        }
      }
      return bestLevel > 0 ? { level: bestLevel, name: bestName } : null;
    };

    const ownHit = parseGearList(st.gear);
    if (ownHit) {
      const spec = LEVEL_SPECS[/** @type {1|2|3} */ (ownHit.level)];
      return {
        level: spec.level,
        model: ownHit.name || spec.model,
        deviceRating: spec.deviceRating,
        source: "owned",
        ownerName: String(st.name || st.alias || "Runner")
      };
    }

    // Kontrollera om någon i lagrostern äger en PI-TAC-hubb
    const store = /** @type {any} */ (window).AppStore;
    if (store && typeof store.getRoster === "function") {
      const roster = store.getRoster() || [];
      for (const r of roster) {
        if (!r || r.uid === st.uid) continue;
        const hit = parseGearList(r.gear);
        if (hit) {
          const spec = LEVEL_SPECS[/** @type {1|2|3} */ (hit.level)];
          return {
            level: spec.level,
            model: hit.name || spec.model,
            deviceRating: spec.deviceRating,
            source: "team",
            ownerName: String(r.name || r.alias || "Teammate")
          };
        }
      }
    }

    return null;
  }

  /** @param {any} st */
  function ensureNetworkState(st) {
    const detected = detectInstalledPiTac(st);
    const defaultLvl = detected
      ? detected.level
      : Math.max(1, Math.min(3, Number(st?.combatTactical?.pitacBonus ?? 1)));

    if (!st.pitacNetwork || typeof st.pitacNetwork !== "object") {
      st.pitacNetwork = {
        level: defaultLvl,
        combatSkill: "Automatics",
        hostTarget: "firewall", // firewall | dataProcessing
        traumaDrug: "Trauma Patch / Stim R6",
        traumaTrigger: TRAUMA_TRIGGERS[0],
        traumaArmed: true,
        traumaFired: false,
        initTransferred: 0,
        lastDroneCmd: "",
        members: [
          {
            id: "self",
            name: st?.name || "Runner",
            kind: "runner",
            isLeader: true,
            wirelessOn: true,
            jammed: false,
            incursion: false,
            gpsZone: "Point / Alpha",
            phys: Number(st?.damage?.physical ?? 0),
            stun: Number(st?.damage?.stun ?? 0),
            weaponStatus: "Ready",
            sensors: ["Commlink", "Smartlink"]
          }
        ]
      };
    }

    const pn = st.pitacNetwork;
    if (detected && pn.level !== detected.level && !pn._manualLevel) {
      pn.level = detected.level;
    }
    if (!pn.combatSkill) pn.combatSkill = "Automatics";
    if (!pn.hostTarget) pn.hostTarget = "firewall";
    if (pn.traumaDrug === undefined) pn.traumaDrug = "Trauma Patch / Stim R6";
    if (!pn.traumaTrigger) pn.traumaTrigger = TRAUMA_TRIGGERS[0];
    if (pn.traumaArmed === undefined) pn.traumaArmed = true;
    if (pn.traumaFired === undefined) pn.traumaFired = false;
    if (!Number.isFinite(Number(pn.initTransferred))) pn.initTransferred = 0;

    if (!Array.isArray(pn.members) || pn.members.length === 0) {
      pn.members = [
        {
          id: "self",
          name: st?.name || "Runner",
          kind: "runner",
          isLeader: true,
          wirelessOn: true,
          jammed: false,
          incursion: false,
          gpsZone: "Point / Alpha",
          phys: Number(st?.damage?.physical ?? 0),
          stun: Number(st?.damage?.stun ?? 0),
          weaponStatus: "Ready",
          sensors: ["Commlink", "Smartlink"]
        }
      ];
    } else if (pn.members[0]?.id === "self") {
      if (st?.name) pn.members[0].name = st.name;
      pn.members[0].phys = Number(st?.damage?.physical ?? 0);
      pn.members[0].stun = Number(st?.damage?.stun ?? 0);
      const firstW = Array.isArray(st?.weapons) && st.weapons[0] ? st.weapons[0] : null;
      if (firstW) {
        pn.members[0].weaponStatus = `${firstW.name || "Weapon"}${firstW.ammoType ? ` (${firstW.ammoType})` : ""}`;
      }
    }
    return pn;
  }

  /** @param {any} lvl */
  function setLevel(lvl) {
    const parsed = parseInt(String(lvl), 10);
    const next = Math.max(1, Math.min(3, Number.isFinite(parsed) && parsed > 0 ? parsed : 1));
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      const pn = ensureNetworkState(st);
      pn.level = next;
      pn._manualLevel = true;
    });
  }

  /** @param {string} field @param {any} val */
  function setConfigField(field, val) {
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      const pn = ensureNetworkState(st);
      if (field === "traumaArmed") pn.traumaArmed = Boolean(val);
      else if (field === "traumaFired") pn.traumaFired = Boolean(val);
      else if (field === "initTransferred") {
        const parsed = parseInt(String(val), 10);
        const spec = LEVEL_SPECS[/** @type {1|2|3} */ (Math.max(1, Math.min(3, Number(pn.level ?? 1))))];
        pn.initTransferred = Math.max(0, Math.min(spec.initTransferMax, Number.isFinite(parsed) ? parsed : 0));
      } else {
        pn[field] = String(val ?? "");
      }
    });
  }

  /** @param {string} sec @param {boolean} isOpen */
  function setSectionOpen(sec, isOpen) {
    if (sec === "map") mapOpen = Boolean(isOpen);
    else if (sec === "controls") controlsOpen = Boolean(isOpen);
  }

  /** @param {string} sec */
  function toggleSection(sec) {
    if (sec === "map") mapOpen = !mapOpen;
    else if (sec === "controls") controlsOpen = !controlsOpen;
    /** @type {any} */ (window).AppStore?.update(() => {});
  }

  /** @param {string} val */
  function setDraftName(val) {
    draftMemberName = String(val ?? "");
  }

  /** @param {string} kind */
  function setDraftKind(kind) {
    draftMemberKind = kind === "drone" ? "drone" : "runner";
  }

  function addMember() {
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      const pn = ensureNetworkState(st);
      const spec = LEVEL_SPECS[/** @type {1|2|3} */ (Math.max(1, Math.min(3, Number(pn.level ?? 1))))];
      if (pn.members.length >= spec.maxMembers) return;
      const isDrone = draftMemberKind === "drone";
      const cleanName = draftMemberName.trim() || (isDrone ? `Drone ${pn.members.length}` : `Runner ${pn.members.length}`);
      pn.members.push({
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        name: cleanName,
        kind: isDrone ? "drone" : "runner",
        isLeader: false,
        wirelessOn: true,
        jammed: false,
        incursion: false,
        gpsZone: isDrone ? "Overwatch" : "Flank",
        phys: 0,
        stun: 0,
        weaponStatus: isDrone ? "Mounted / Ready" : "Ready",
        sensors: isDrone ? ["Sensor Array", "Camera"] : ["Commlink", "Optics"]
      });
      draftMemberName = "";
    });
  }

  /** Synkar in lagkamrater & drönare från AppStore-rostern respektive st.vehicles. */
  function syncPartyAndDrones() {
    const store = /** @type {any} */ (window).AppStore;
    if (!store) return;
    store.update((/** @type {any} */ st) => {
      const pn = ensureNetworkState(st);
      const spec = LEVEL_SPECS[/** @type {1|2|3} */ (Math.max(1, Math.min(3, Number(pn.level ?? 1))))];
      const existingNames = new Set(pn.members.map((/** @type {any} */ m) => String(m.name || "").toLowerCase()));

      if (typeof store.getRoster === "function") {
        for (const r of (store.getRoster() || [])) {
          if (pn.members.length >= spec.maxMembers) break;
          if (!r || r.uid === st.uid) continue;
          const nm = String(r.name || r.alias || "Teammate");
          if (existingNames.has(nm.toLowerCase())) continue;
          existingNames.add(nm.toLowerCase());
          const firstW = Array.isArray(r.weapons) && r.weapons[0] ? r.weapons[0].name : "Ready";
          pn.members.push({
            id: `roster_${r.uid || Date.now()}`,
            name: nm,
            kind: "runner",
            isLeader: false,
            wirelessOn: true,
            jammed: false,
            incursion: false,
            gpsZone: "Team Link",
            phys: Number(r.damage?.physical ?? 0),
            stun: Number(r.damage?.stun ?? 0),
            weaponStatus: firstW,
            sensors: ["Commlink", "Smartlink"]
          });
        }
      }

      for (const v of (Array.isArray(st.vehicles) ? st.vehicles : [])) {
        if (pn.members.length >= spec.maxMembers) break;
        const nm = String(v?.name || "Drone");
        if (existingNames.has(nm.toLowerCase())) continue;
        existingNames.add(nm.toLowerCase());
        pn.members.push({
          id: `veh_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          name: nm,
          kind: "drone",
          isLeader: false,
          wirelessOn: true,
          jammed: false,
          incursion: false,
          gpsZone: "Overwatch",
          phys: 0,
          stun: 0,
          weaponStatus: v?.mountedWeapon || "Dogbrain Online",
          sensors: ["Sensor Array", "Camera"]
        });
      }
    });
  }

  /** @param {number} idx */
  function removeMember(idx) {
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      const pn = ensureNetworkState(st);
      if (idx > 0 && idx < pn.members.length) pn.members.splice(idx, 1);
    });
  }

  /** @param {number} idx */
  function setLeader(idx) {
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      const pn = ensureNetworkState(st);
      pn.members.forEach((/** @type {any} */ m, /** @type {number} */ i) => {
        m.isLeader = i === idx;
      });
    });
  }

  /** @param {number} idx @param {string} field */
  function toggleMemberFlag(idx, field) {
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      const pn = ensureNetworkState(st);
      const m = pn.members[idx];
      if (!m) return;
      if (field === "wirelessOn") m.wirelessOn = m.wirelessOn === false;
      else if (field === "jammed") m.jammed = !m.jammed;
      else if (field === "incursion") m.incursion = !m.incursion;
    });
  }

  /** @param {number} idx @param {string} field @param {string} val */
  function setMemberFieldSilent(idx, field, val) {
    const store = /** @type {any} */ (window).AppStore;
    if (!store || !store.state) return;
    const pn = ensureNetworkState(store.state);
    const m = pn.members[idx];
    if (!m) return;
    m[field] = String(val ?? "");
    if (field === "gpsZone") {
      const svgLbl = document.getElementById(`pitac-svg-gps-${idx}`);
      if (svgLbl) {
        const ch = Array.isArray(m.sensors) ? m.sensors.length : 1;
        svgLbl.textContent = `${m.gpsZone.slice(0, 14) || "Sector"} (${ch}ch)`;
      }
    }
  }

  /** @param {number} idx @param {number} delta */
  function modMemberSensors(idx, delta) {
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      const pn = ensureNetworkState(st);
      const m = pn.members[idx];
      if (!m) return;
      const cur = Array.isArray(m.sensors) ? m.sensors.length : 1;
      const next = Math.max(0, Math.min(6, cur + delta));
      m.sensors = Array.from({ length: next }, (_, i) => m.sensors?.[i] || `Sensor ${i + 1}`);
    });
  }

  /** @param {string} droneName @param {string} cmd */
  function issueDroneCommand(droneName, cmd) {
    /** @type {any} */ (window).AppStore?.update((/** @type {any} */ st) => {
      const pn = ensureNetworkState(st);
      pn.lastDroneCmd = `${droneName}: ${cmd} (3 Marks Dogbrain Override)`;
    });
  }

  /**
   * Utvärderar PI-TAC-nätverkets status, kanaler, störningar och Run & Gun-bonusar.
   * Bakåtkompatibel med Suite 2.6 & 3.9 tester.
   * @param {any} opts
   */
  function evaluateNetwork(opts) {
    const o = opts || {};
    const parsedLvl = parseInt(String(o.level ?? 1), 10);
    const level = /** @type {1|2|3} */ (Math.max(1, Math.min(3, Number.isFinite(parsedLvl) && parsedLvl > 0 ? parsedLvl : 1)));
    const spec = LEVEL_SPECS[level];
    const members = Array.isArray(o.members) ? o.members : [];
    const activeMembers = members.filter((/** @type {any} */ m) => m && m.wirelessOn !== false && !m.jammed);
    const activeChannels = activeMembers.reduce((/** @type {number} */ sum, /** @type {any} */ m) => sum + (Array.isArray(m.sensors) ? m.sensors.length : 1), 0);
    const requiredChannels = LEVEL_REQ[level];

    let bonusDice = 0;
    if (activeChannels >= LEVEL_REQ[3] && level >= 3) bonusDice = 3;
    else if (activeChannels >= LEVEL_REQ[2] && level >= 2) bonusDice = 2;
    else if (activeChannels >= LEVEL_REQ[1]) bonusDice = 1;

    const hostTarget = o.hostTarget === "dataProcessing" ? "dataProcessing" : "firewall";
    const fwBoost = level === 3 ? spec.hostBoostVal : (level === 2 && hostTarget === "firewall" ? spec.hostBoostVal : 0);
    const dpBoost = level === 3 ? spec.hostBoostVal : (level === 2 && hostTarget === "dataProcessing" ? spec.hostBoostVal : 0);
    const hasIncursion = members.some((/** @type {any} */ m) => Boolean(m?.incursion));

    return {
      level,
      model: spec.model,
      deviceRating: spec.deviceRating,
      maxMembers: spec.maxMembers,
      overMemberCap: members.length > spec.maxMembers,
      requiredChannels,
      activeChannels,
      activeMembersCount: activeMembers.length,
      totalMembersCount: members.length,
      bonusDice,
      valid: bonusDice > 0,
      hasIncursion,
      situationalAwareness: {
        perception: bonusDice > 0 ? spec.perception : 0,
        sneaking: bonusDice > 0 ? spec.sneaking : 0,
        tracking: bonusDice > 0 ? spec.tracking : 0
      },
      combatMode: {
        available: spec.combatBonus > 0,
        bonus: bonusDice > 0 ? spec.combatBonus : 0,
        skill: String(o.combatSkill || "Automatics")
      },
      hostBoost: {
        firewall: fwBoost,
        dataProcessing: dpBoost,
        target: hostTarget
      },
      leaderInitTransfer: {
        available: spec.initTransferMax > 0,
        maxPoints: spec.initTransferMax,
        maxTargets: spec.initTransferTargets,
        transferred: Math.min(spec.initTransferMax, Math.max(0, Number(o.initTransferred ?? 0)))
      },
      traumaModule: {
        available: spec.traumaModule,
        drug: String(o.traumaDrug || "Trauma Patch / Stim R6"),
        trigger: String(o.traumaTrigger || TRAUMA_TRIGGERS[0]),
        armed: o.traumaArmed !== false,
        fired: Boolean(o.traumaFired)
      },
      droneOverride: {
        available: spec.droneOverrideMarks > 0,
        marks: spec.droneOverrideMarks
      },
      members: members.map((/** @type {any} */ m) => ({
        name: m.name || "Runner",
        kind: m.kind === "drone" ? "drone" : "runner",
        isLeader: Boolean(m.isLeader),
        online: m.wirelessOn !== false && !m.jammed,
        jammed: Boolean(m.jammed),
        incursion: Boolean(m.incursion),
        wirelessOn: m.wirelessOn !== false,
        gpsZone: String(m.gpsZone || "Sector"),
        phys: Number(m.phys ?? 0),
        stun: Number(m.stun ?? 0),
        weaponStatus: String(m.weaponStatus || "Ready"),
        sensors: Array.isArray(m.sensors) ? m.sensors : []
      }))
    };
  }

  /**
   * Form-, färg- och linjekodad ortogonal PI-TAC-mindmap i exakt samma format som Matrix Host Mindmap:
   * - Center: Oktagon PI-TAC Hub Core (#0B5C6E / #7AD4E6)
   * - Vänster: Team Leader (Hexagon #F0C06E) & Runners (Rundad rektangel #7AD4E6) med stegade ortogonala kablar in i hubbens vänstersida
   * - Höger: Drones / Vehicles (Parallellogram #B4CBD6, streckad 6 3 länk) & aktiva L2/L3-moduler (Filer/Bonusar #F0C06E) in i hubbens högersida
   * - Incursion Alert: Romb (#FFB4AB) med röd varningskabel
   * @param {any} net
   */
  function renderNetworkSvg(net) {
    const n = net || evaluateNetwork({ level: 1, members: [] });
    const allMembers = Array.isArray(n.members) ? n.members : [];
    const runners = allMembers.filter((/** @type {any} */ m) => m.kind !== "drone");
    const drones = allMembers.filter((/** @type {any} */ m) => m.kind === "drone");

    // Högra sidan visar länkade drönare + aktiva PI-TAC-moduler (så högersidan alltid är meningsfull även utan drönare)
    /** @type {Array<{ type: string, label: string, sub: string, color: string, fill: string, dash: string, memberIdx?: number }>} */
    const rightNodes = [];
    allMembers.forEach((/** @type {any} */ m, /** @type {number} */ origIdx) => {
      if (m.kind !== "drone") return;
      rightNodes.push({
        type: m.incursion ? "incursion" : "drone",
        label: m.name || "Drone",
        sub: m.incursion ? "INCURSION!" : (!m.online ? (m.jammed ? "JAMMED" : "WIFI OFF") : (n.droneOverride?.available ? "3 MARKS OK" : `${m.gpsZone} (${m.sensors.length}ch)`)),
        color: m.incursion ? "#FFB4AB" : (m.online ? "#B4CBD6" : "#656D7A"),
        fill: m.incursion ? "#292D36" : (m.online ? "#004E5C" : "#161A22"),
        dash: m.online && !m.incursion ? "6 3" : "4 3",
        memberIdx: origIdx
      });
    });

    // Lägg till aktiva funktionella moduler på höger sida (visas som data/modul-noder i Host-stil)
    rightNodes.push({
      type: "module",
      label: `Situational Awareness`,
      sub: n.valid ? `+${n.situationalAwareness.perception} Perc${n.situationalAwareness.sneaking ? ` / +${n.situationalAwareness.sneaking} Snk` : ""}${n.situationalAwareness.tracking ? ` / +${n.situationalAwareness.tracking} Trk` : ""}` : "Offline",
      color: n.valid ? "#F0C06E" : "#656D7A",
      fill: "#1F2229",
      dash: ""
    });
    if (n.combatMode?.available) {
      rightNodes.push({
        type: "module",
        label: `Combat: ${n.combatMode.skill}`,
        sub: `+${n.combatMode.bonus}d6 (Simple Act.)`,
        color: "#F0C06E",
        fill: "#1F2229",
        dash: ""
      });
    }
    if (n.hostBoost && (n.hostBoost.firewall > 0 || n.hostBoost.dataProcessing > 0)) {
      rightNodes.push({
        type: "module",
        label: "Host Enhancement",
        sub: `+${n.hostBoost.firewall} FW / +${n.hostBoost.dataProcessing} DP`,
        color: "#7AD4E6",
        fill: "#1F2229",
        dash: ""
      });
    }
    if (n.traumaModule?.available) {
      rightNodes.push({
        type: "module",
        label: `Trauma: ${String(n.traumaModule.drug || "Dose").slice(0, 14)}`,
        sub: n.traumaModule.fired ? "FIRED" : (n.traumaModule.armed ? "ARMED" : "SAFE"),
        color: n.traumaModule.fired ? "#FFB4AB" : "#7AD4E6",
        fill: "#1F2229",
        dash: ""
      });
    }

    const leftNodes = runners.map((/** @type {any} */ m) => {
      const origIdx = allMembers.indexOf(m);
      return { m, origIdx };
    });

    const rowH = 44;
    const maxRows = Math.max(3, leftNodes.length, rightNodes.length);
    const padTop = 26;
    const padBot = 24;
    const bandH = maxRows * rowH;
    const W = 920;
    const H = Math.max(196, padTop + bandH + padBot);

    const leftX = 24;
    const leftW = 216;
    const coreW = 224;
    const coreH = 104;
    const coreX = Math.round((W - coreW) / 2);
    const coreY = Math.round(padTop + bandH / 2 - coreH / 2);
    const coreCy = coreY + coreH / 2;
    const rightW = 226;
    const rightX = W - 24 - rightW;

    const hubChamfer = 16;
    const hubFill = n.hasIncursion ? "#3B181C" : (n.valid ? "#0B5C6E" : "#292D36");
    const hubStroke = n.hasIncursion ? "#FFB4AB" : (n.valid ? "#7AD4E6" : "#F0C06E");
    const hubPts = [
      `${coreX + hubChamfer},${coreY}`,
      `${coreX + coreW - hubChamfer},${coreY}`,
      `${coreX + coreW},${coreY + hubChamfer}`,
      `${coreX + coreW},${coreY + coreH - hubChamfer}`,
      `${coreX + coreW - hubChamfer},${coreY + coreH}`,
      `${coreX + hubChamfer},${coreY + coreH}`,
      `${coreX},${coreY + coreH - hubChamfer}`,
      `${coreX},${coreY + hubChamfer}`
    ].join(" ");

    /** @type {string[]} */
    const cablesSvg = [];

    // Vänster kolumn: Team Leader (Hexagon) & Runners (Rundad rektangel) + ortogonala kablar in i hubbens vänstersida
    const leftTopOffset = padTop + Math.round((bandH - leftNodes.length * rowH) / 2);
    const leftNodesSvg = leftNodes.map(({ m, origIdx }, i) => {
      const y = leftTopOffset + i * rowH + 4;
      const hBox = 34;
      const cy = y + hBox / 2;
      const startY = coreCy + (i - (leftNodes.length - 1) / 2) * Math.min(18, Math.floor(66 / Math.max(1, leftNodes.length)));
      const midX = leftX + leftW + 24 + i * 11;
      const col = m.incursion ? "#FFB4AB" : (!m.online ? "#656D7A" : (m.isLeader ? "#F0C06E" : "#7AD4E6"));
      const dash = m.online && !m.incursion ? "" : 'stroke-dasharray="5 3"';
      const width = m.isLeader || m.incursion ? "2.0" : "1.5";
      const opacity = m.online ? "0.88" : "0.6";

      cablesSvg.push(
        `<path d="M ${leftX + leftW} ${cy} H ${midX} V ${startY} H ${coreX}" fill="none" stroke="${col}" stroke-width="${width}" ${dash} opacity="${opacity}" stroke-linecap="round" stroke-linejoin="round" />`
      );
      cablesSvg.push(`<circle cx="${coreX}" cy="${startY}" r="2.5" fill="${col}" />`);

      let shape = "";
      if (m.incursion) {
        const pts = `${leftX + leftW / 2},${y - 2} ${leftX + leftW + 2},${cy} ${leftX + leftW / 2},${y + hBox + 2} ${leftX - 2},${cy}`;
        shape = `<polygon points="${pts}" fill="#292D36" stroke="#FFB4AB" stroke-width="1.6" />`;
      } else if (m.isLeader) {
        const hx = 12;
        const pts = `${leftX + hx},${y} ${leftX + leftW - hx},${y} ${leftX + leftW},${cy} ${leftX + leftW - hx},${y + hBox} ${leftX + hx},${y + hBox} ${leftX},${cy}`;
        shape = `<polygon points="${pts}" fill="${m.online ? "#292D36" : "#161A22"}" stroke="${col}" stroke-width="1.6" ${dash} />`;
      } else {
        shape = `<rect x="${leftX}" y="${y}" width="${leftW}" height="${hBox}" rx="7" fill="${m.online ? "#1F2229" : "#161A22"}" stroke="${col}" stroke-width="1.4" ${dash} />`;
      }

      const nameTrim = m.name.length > 16 ? `${m.name.slice(0, 14)}…` : m.name;
      const subTxt = m.incursion ? "INCURSION!" : (!m.online ? (m.jammed ? "JAMMED" : "WIFI OFF") : `P:${m.phys} S:${m.stun} | ${m.gpsZone.slice(0, 10)}`);

      return `
        <g>
          ${shape}
          <text x="${leftX + 16}" y="${y + 14}" fill="${m.isLeader ? "#F0C06E" : "#E2E2E9"}" font-size="10" font-family="JetBrains Mono, monospace" font-weight="700">${m.isLeader ? "★ " : ""}${esc(nameTrim)}</text>
          <text id="pitac-svg-gps-${origIdx}" x="${leftX + 16}" y="${y + 27}" fill="${m.incursion || !m.online ? "#FFB4AB" : "#9EB3C2"}" font-size="8.5" font-family="JetBrains Mono, monospace">${esc(subTxt)} (${m.sensors.length}ch)</text>
        </g>
      `;
    }).join("");

    // Höger kolumn: Drönare (Parallellogram) & Aktiva moduler (Vikta kort) + ortogonala kablar från hubbens högersida
    const rightTopOffset = padTop + Math.round((bandH - rightNodes.length * rowH) / 2);
    const rightNodesSvg = rightNodes.map((rn, i) => {
      const y = rightTopOffset + i * rowH + 4;
      const hBox = 34;
      const cy = y + hBox / 2;
      const startY = coreCy + (i - (rightNodes.length - 1) / 2) * Math.min(18, Math.floor(66 / Math.max(1, rightNodes.length)));
      const midX = coreX + coreW + 24 + i * 11;
      const dash = rn.dash ? `stroke-dasharray="${rn.dash}"` : "";

      cablesSvg.push(
        `<path d="M ${coreX + coreW} ${startY} H ${midX} V ${cy} H ${rightX}" fill="none" stroke="${rn.color}" stroke-width="${rn.type === "drone" ? "1.8" : "1.5"}" ${dash} opacity="0.85" stroke-linecap="round" stroke-linejoin="round" />`
      );
      cablesSvg.push(`<circle cx="${coreX + coreW}" cy="${startY}" r="2.5" fill="${rn.color}" />`);

      let shape = "";
      if (rn.type === "incursion") {
        const pts = `${rightX + rightW / 2},${y - 2} ${rightX + rightW + 2},${cy} ${rightX + rightW / 2},${y + hBox + 2} ${rightX - 2},${cy}`;
        shape = `<polygon points="${pts}" fill="#292D36" stroke="#FFB4AB" stroke-width="1.6" />`;
      } else if (rn.type === "drone") {
        const sl = 10;
        const pts = `${rightX + sl},${y} ${rightX + rightW},${y} ${rightX + rightW - sl},${y + hBox} ${rightX},${y + hBox}`;
        shape = `<polygon points="${pts}" fill="${rn.fill}" stroke="${rn.color}" stroke-width="1.6" />`;
      } else {
        // Vikt data-/modulkort (samma form som Paydata File i Host Mindmap)
        const pts = `${rightX},${y} ${rightX + rightW - 11},${y} ${rightX + rightW},${y + 11} ${rightX + rightW},${y + hBox} ${rightX},${y + hBox}`;
        const fold = `M ${rightX + rightW - 11} ${y} V ${y + 11} H ${rightX + rightW}`;
        shape = `<polygon points="${pts}" fill="${rn.fill}" stroke="${rn.color}" stroke-width="1.4" /><path d="${fold}" fill="none" stroke="${rn.color}" stroke-width="1.2" />`;
      }

      const lblTrim = rn.label.length > 22 ? `${rn.label.slice(0, 20)}…` : rn.label;
      const subIdAttr = rn.memberIdx !== undefined ? `id="pitac-svg-gps-${rn.memberIdx}"` : "";
      return `
        <g>
          ${shape}
          <text x="${rightX + 14}" y="${y + 14}" fill="#E2E2E9" font-size="10" font-family="JetBrains Mono, monospace" font-weight="700">${esc(lblTrim)}</text>
          <text ${subIdAttr} x="${rightX + 14}" y="${y + 27}" fill="${rn.color}" font-size="8.5" font-family="JetBrains Mono, monospace">${esc(rn.sub)}</text>
        </g>
      `;
    }).join("");

    const legendHtml = `
      <div class="swn-map-legend mono px-3 py-1.5 border-t md-divider" style="background: rgba(10,13,20,0.85);">
        <span class="swn-map-legend-title">Legend:</span>
        <span class="swn-map-legend-item"><svg width="15" height="15" viewBox="0 0 16 16"><polygon points="5,1 11,1 15,5 15,11 11,15 5,15 1,11 1,5" fill="#0B5C6E" stroke="#7AD4E6" stroke-width="1.4"/></svg><span>PI-TAC Hub</span></span>
        <span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><polygon points="4,1 14,1 17,7 14,13 4,13 1,7" fill="#292D36" stroke="#F0C06E" stroke-width="1.4"/></svg><span>Team Leader</span></span>
        <span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><rect x="1" y="2" width="16" height="10" rx="3" fill="#1F2229" stroke="#7AD4E6" stroke-width="1.4"/></svg><span>Runner</span></span>
        <span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><polygon points="4,2 17,2 14,12 1,12" fill="#004E5C" stroke="#B4CBD6" stroke-width="1.4"/></svg><span>Drone / Vehicle</span></span>
        <span class="swn-map-legend-item"><svg width="15" height="15" viewBox="0 0 16 16"><polygon points="2,1 11,1 14,4 14,15 2,15" fill="#1F2229" stroke="#F0C06E" stroke-width="1.4"/></svg><span>Active Module</span></span>
        <span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><polygon points="9,1 17,7 9,13 1,7" fill="#292D36" stroke="#FFB4AB" stroke-width="1.4"/></svg><span>Incursion Alert</span></span>
      </div>
    `;

    return `
      <div class="w-full rounded overflow-hidden" style="background: radial-gradient(circle at 50% 45%, rgba(22,28,40,0.96), rgba(10,13,20,0.99)); border: 1px solid var(--md-outline-variant);">
        <svg viewBox="0 0 ${W} ${H}" class="w-full h-auto block select-none" role="img" aria-label="PI-TAC Tactical Network Mindmap">
          <defs>
            <pattern id="swn-pitac-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(122,212,230,0.05)" stroke-width="1" />
            </pattern>
          </defs>
          <rect width="${W}" height="${H}" fill="url(#swn-pitac-grid)" />
          ${cablesSvg.join("")}
          <!-- Central PI-TAC Hub Core (Octagon) -->
          <polygon points="${hubPts}" fill="${hubFill}" stroke="${hubStroke}" stroke-width="2" />
          <text x="${W / 2}" y="${coreY + 28}" text-anchor="middle" fill="#E6FAFF" font-size="11.5" font-family="JetBrains Mono, monospace" font-weight="700">PI-TAC LEVEL ${n.level}</text>
          <text x="${W / 2}" y="${coreY + 45}" text-anchor="middle" fill="#7AD4E6" font-size="9.5" font-family="JetBrains Mono, monospace">${esc(String(n.model || "").toUpperCase())} (DR ${n.deviceRating})</text>
          <text x="${W / 2}" y="${coreY + 66}" text-anchor="middle" fill="#F0C06E" font-size="10.5" font-family="JetBrains Mono, monospace" font-weight="700">${n.valid ? `+${n.situationalAwareness.perception} PERC${n.combatMode?.bonus ? ` | +${n.combatMode.bonus} CMBT` : ""}` : "LINK DEGRADED"}</text>
          <text x="${W / 2}" y="${coreY + 84}" text-anchor="middle" fill="#B4CBD6" font-size="9" font-family="JetBrains Mono, monospace">${n.activeMembersCount}/${n.maxMembers} NODES | ${n.activeChannels}/${n.requiredChannels} CH</text>
          ${leftNodesSvg}
          ${rightNodesSvg}
        </svg>
        ${legendHtml}
      </div>
    `;
  }

  /**
   * Fullbredds PI-TAC-panel (visas i egen Play Mode-flik när PI-TAC är installerad).
   * @param {any} state
   */
  function renderPanel(state) {
    const st = state || {};
    const detected = detectInstalledPiTac(st);
    const pn = ensureNetworkState(st);
    const net = evaluateNetwork(pn);
    const drones = pn.members.filter((/** @type {any} */ m) => m.kind === "drone");
    const leader = pn.members.find((/** @type {any} */ m) => m.isLeader) || pn.members[0];

    return `
      <section class="md-card p-5 space-y-4 text-xs mono">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b md-divider">
          <div>
            <span class="md-overline">Personal Integrated Tactical Network</span>
            <h3 class="md-title">PI-TAC Command HUD &mdash; ${esc(net.model)} (Level ${net.level} | DR ${net.deviceRating})</h3>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            ${detected ? `<span class="md-badge-secondary px-2 py-0.5 text-[10px]">${detected.source === "owned" ? "Installed Hardware" : `Team Link (${esc(detected.ownerName)})`}</span>` : ""}
            <span class="${net.overMemberCap ? "md-badge-error" : "md-badge-secondary"} px-2 py-0.5 font-bold">Cap: ${net.totalMembersCount}/${net.maxMembers}</span>
            <span class="${net.valid ? "md-badge-primary" : "md-badge-error"} px-2.5 py-0.5 font-bold">
              ${net.valid ? `ACTIVE (+${net.situationalAwareness.perception} Perc${net.situationalAwareness.sneaking ? ` / +${net.situationalAwareness.sneaking} Sneak` : ""}${net.situationalAwareness.tracking ? ` / +${net.situationalAwareness.tracking} Track` : ""})` : "LINK DEGRADED"}
            </span>
          </div>
        </div>

        <div class="rounded overflow-hidden" style="border: 1px solid var(--md-outline-variant); background: var(--md-surface-container-low);">
          <button type="button" onclick="SR5PiTacNetwork.toggleSection('map')" class="w-full flex items-center justify-between gap-2 px-3 py-2 text-left bg-transparent border-0 cursor-pointer text-inherit" style="${mapOpen ? "border-bottom: 1px solid var(--md-outline-variant);" : ""}">
            <span class="inline-flex items-center gap-2 font-bold uppercase tracking-wider text-xs">
              <span class="inline-block w-4 text-center" style="color: var(--cp-focus, var(--md-primary));">${mapOpen ? "v" : "&gt;"}</span>
              <span>Tactical Network Topology &amp; Legend</span>
            </span>
            <span class="md-body-sm text-[11px] shrink-0">${net.activeMembersCount}/${net.maxMembers} Nodes &bull; ${net.activeChannels}/${net.requiredChannels} ch</span>
          </button>
          ${mapOpen ? `<div class="p-3">${renderNetworkSvg(net)}</div>` : ""}
        </div>

        <div class="rounded overflow-hidden" style="border: 1px solid var(--md-outline-variant); background: var(--md-surface-container-low);">
          <button type="button" onclick="SR5PiTacNetwork.toggleSection('controls')" class="w-full flex items-center justify-between gap-2 px-3 py-2 text-left bg-transparent border-0 cursor-pointer text-inherit" style="${controlsOpen ? "border-bottom: 1px solid var(--md-outline-variant);" : ""}">
            <span class="inline-flex items-center gap-2 font-bold uppercase tracking-wider text-xs">
              <span class="inline-block w-4 text-center" style="color: var(--cp-focus, var(--md-primary));">${controlsOpen ? "v" : "&gt;"}</span>
              <span>Team Roster &amp; Command Controls</span>
            </span>
            <span class="md-body-sm text-[11px] shrink-0">Level ${net.level}${net.combatMode.available ? ` &bull; ${esc(net.combatMode.skill)} +${net.combatMode.bonus}` : ""}</span>
          </button>
          ${controlsOpen ? `
          <div class="p-3">
            <!-- DYNAMIC LEVEL-AWARE COMMAND LAYOUT (L1: Full-Width Roster | L2: Roster + Combat/Trauma | L3: Full 3-Panel Command) -->
            <div class="grid grid-cols-1 ${net.level === 1 ? "" : (net.level === 2 ? "lg:grid-cols-2" : "lg:grid-cols-3")} gap-4 items-start">
          <!-- PANEL 1: TEAM BIOMONITOR, WEAPON STATUS & GPS ROSTER (ALL LEVELS) -->
          <div class="md-card-inner p-4 space-y-3 min-w-0">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b md-divider pb-2">
              <div>
                <span class="md-overline">Team Biomonitor, Weapons &amp; GPS (${pn.members.length}/${net.maxMembers})</span>
                ${net.level === 1 ? `<div class="md-body-sm text-[11px]">Level I Active: <b>+1 Perception</b>, Shared Audio/Video &amp; GPS, Weapon Status &amp; Biomonitor.</div>` : ""}
              </div>
              <button type="button" onclick="SR5PiTacNetwork.syncPartyAndDrones()" class="md-btn-tonal py-1 px-2.5 text-xs shrink-0">+ Sync Party &amp; Drones</button>
            </div>

            <div class="grid grid-cols-1 ${net.level === 1 ? "md:grid-cols-2" : ""} gap-2">
              ${pn.members.map((/** @type {any} */ m, /** @type {number} */ idx) => {
                const online = m.wirelessOn !== false && !m.jammed;
                const ch = Array.isArray(m.sensors) ? m.sensors.length : 1;
                return `
                  <div class="md-card p-3 space-y-2 min-w-0" style="${m.incursion ? "outline: 1px solid var(--md-error);" : (m.isLeader ? "border-left: 3px solid var(--cp-focus, #FF9442);" : "")}">
                    <div class="flex flex-wrap items-center justify-between gap-1.5">
                      <div class="flex items-center gap-1.5 min-w-0">
                        <button type="button" onclick="SR5PiTacNetwork.setLeader(${idx})" class="md-icon-btn w-5 h-5 text-[11px] shrink-0" title="Set as Team Leader" style="${m.isLeader ? "color: var(--cp-focus, #FF9442);" : "opacity: 0.45;"}">&#9733;</button>
                        <span class="inline-block w-2 h-2 rounded-full shrink-0" style="background:${m.incursion ? "var(--md-error)" : (online ? "var(--md-primary)" : "var(--md-outline)")};"></span>
                        <b class="truncate">${esc(m.name || "Node")}</b>
                        <span class="md-badge-secondary px-1.5 py-0 text-[9px] uppercase shrink-0">${m.kind === "drone" ? "Drone" : "Runner"}</span>
                      </div>
                      <div class="flex flex-wrap items-center gap-1 shrink-0">
                        <button type="button" onclick="SR5PiTacNetwork.modMemberSensors(${idx}, -1)" class="md-icon-btn w-5 h-5 text-[10px]" title="Remove sensor channel">-</button>
                        <span class="px-0.5 text-[10px]">${ch}ch</span>
                        <button type="button" onclick="SR5PiTacNetwork.modMemberSensors(${idx}, 1)" class="md-icon-btn w-5 h-5 text-[10px]" title="Add sensor channel">+</button>
                        <button type="button" onclick="SR5PiTacNetwork.toggleMemberFlag(${idx}, 'wirelessOn')" class="md-chip py-0 px-1.5 text-[10px] ${m.wirelessOn !== false ? "selected" : ""}" style="height:22px;">WIFI</button>
                        <button type="button" onclick="SR5PiTacNetwork.toggleMemberFlag(${idx}, 'jammed')" class="md-chip py-0 px-1.5 text-[10px] ${m.jammed ? "selected" : ""}" style="height:22px;">JAM</button>
                        <button type="button" onclick="SR5PiTacNetwork.toggleMemberFlag(${idx}, 'incursion')" class="md-chip py-0 px-1.5 text-[10px] ${m.incursion ? "selected" : ""}" style="height:22px;" title="Toggle Matrix Incursion alert">INC</button>
                        ${idx > 0 ? `<button type="button" onclick="SR5PiTacNetwork.removeMember(${idx})" class="md-icon-btn w-5 h-5 text-[10px]" title="Remove node">&times;</button>` : ""}
                      </div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px]">
                      <div class="px-2 py-1 rounded flex items-center justify-between" style="background: var(--md-surface-container-low);">
                        <span class="md-body-sm">Bio</span>
                        <b>P:${Number(m.phys ?? 0)} / S:${Number(m.stun ?? 0)}</b>
                      </div>
                      <input type="text" value="${esc(m.gpsZone || "")}" oninput="SR5PiTacNetwork.setMemberFieldSilent(${idx}, 'gpsZone', this.value)"
                        placeholder="GPS Zone..." class="md-input py-1 px-2 text-[11px] min-w-0" />
                      <input type="text" value="${esc(m.weaponStatus || "")}" oninput="SR5PiTacNetwork.setMemberFieldSilent(${idx}, 'weaponStatus', this.value)"
                        placeholder="Weapon / Ammo..." class="md-input py-1 px-2 text-[11px] min-w-0" />
                    </div>
                  </div>
                `;
              }).join("")}
            </div>

            <div class="flex flex-wrap items-center gap-2 pt-2 border-t md-divider">
              <select onchange="SR5PiTacNetwork.setDraftKind(this.value)" class="md-select py-1 text-xs">
                <option value="runner" ${draftMemberKind === "runner" ? "selected" : ""}>Runner</option>
                <option value="drone" ${draftMemberKind === "drone" ? "selected" : ""}>Drone / Veh</option>
              </select>
              <input type="text" value="${esc(draftMemberName)}" oninput="SR5PiTacNetwork.setDraftName(this.value)" placeholder="Add teammate or drone..." class="md-input flex-1 min-w-[140px] py-1 text-xs" />
              <button type="button" ${pn.members.length >= net.maxMembers ? "disabled" : ""} onclick="SR5PiTacNetwork.addMember()" class="md-btn-filled py-1 px-3 text-xs shrink-0 disabled:opacity-35">+ Add Node</button>
            </div>
          </div>

          ${net.level >= 2 ? `
            <!-- PANEL 2 (L2 & L3 ONLY): COMBAT MODE, HOST BOOST & LEADER COORDINATION -->
            <div class="md-card-inner p-4 space-y-3 min-w-0">
              <div class="flex items-center justify-between border-b md-divider pb-2">
                <span class="md-overline">Combat Mode, Host &amp; Leader</span>
                <span class="md-badge-tertiary px-2 py-0.5 text-[10px]">Level ${net.level}</span>
              </div>

              <!-- Combat Mode -->
              <div class="space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-semibold">Combat Mode (Simple Action)</span>
                  <span class="md-badge-primary px-2 py-0.5 text-[10px]">+${net.combatMode.bonus}d6</span>
                </div>
                <select onchange="SR5PiTacNetwork.setConfigField('combatSkill', this.value)" class="md-select w-full text-xs">
                  ${COMBAT_MODE_SKILLS.map(sk => `<option value="${escAttr(sk)}" ${pn.combatSkill === sk ? "selected" : ""}>${esc(sk)} (+${net.combatMode.bonus})</option>`).join("")}
                </select>
              </div>

              <!-- Host Unit Enhancement -->
              <div class="space-y-1.5 pt-2 border-t md-divider">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-semibold">Host Unit Enhancement</span>
                  <span class="md-badge-secondary px-2 py-0.5 text-[10px]">+${net.hostBoost.firewall} FW / +${net.hostBoost.dataProcessing} DP</span>
                </div>
                ${net.level === 2 ? `
                  <div class="flex gap-2">
                    <button type="button" onclick="SR5PiTacNetwork.setConfigField('hostTarget', 'firewall')" class="md-chip flex-1 py-1 text-xs ${pn.hostTarget === "firewall" ? "selected" : ""}">+2 Firewall</button>
                    <button type="button" onclick="SR5PiTacNetwork.setConfigField('hostTarget', 'dataProcessing')" class="md-chip flex-1 py-1 text-xs ${pn.hostTarget === "dataProcessing" ? "selected" : ""}">+2 Data Proc</button>
                  </div>
                ` : `<div class="md-body-sm text-[11px]">Full DR (<b>+6</b>) applied simultaneously to <b>Firewall</b> and <b>Data Processing</b>.</div>`}
              </div>

              <!-- Team Leader Coordination -->
              <div class="space-y-1.5 pt-2 border-t md-divider">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-semibold">Team Leader Initiative Transfer</span>
                  <span class="md-badge-primary px-2 py-0.5 text-[10px]">&#9733; ${esc(leader?.name?.slice(0, 12) || "Leader")}</span>
                </div>
                <div class="md-body-sm text-[11px]">Combat maneuvers are a <b>Simple Action</b>. Transfer up to <b>${net.leaderInitTransfer.maxPoints} Init</b> (${net.level === 3 ? "10 to 1 or 5 to 2" : "5 to 1"} teammate).</div>
                <div class="flex items-center justify-between gap-2">
                  <span>Transferred: <b>${net.leaderInitTransfer.transferred}/${net.leaderInitTransfer.maxPoints} Init</b></span>
                  <div class="inline-flex gap-1.5">
                    <button type="button" onclick="SR5PiTacNetwork.setConfigField('initTransferred', ${Math.max(0, net.leaderInitTransfer.transferred - 5)})" class="md-icon-btn w-6 h-6 text-xs">-5</button>
                    <button type="button" onclick="SR5PiTacNetwork.setConfigField('initTransferred', ${Math.min(net.leaderInitTransfer.maxPoints, net.leaderInitTransfer.transferred + 5)})" class="md-btn-tonal py-0.5 px-2 text-xs">+5</button>
                  </div>
                </div>
              </div>

              ${net.level === 2 ? `
                <!-- Trauma Module inline inside Panel 2 on Level II (no empty 3rd column) -->
                <div class="space-y-1.5 pt-2 border-t md-divider">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-semibold">Trauma Module (Chest Plate)</span>
                    <span class="${net.traumaModule.fired ? "md-badge-error" : "md-badge-primary"} px-2 py-0.5 text-[10px]">${net.traumaModule.fired ? "FIRED" : (net.traumaModule.armed ? "ARMED" : "SAFE")}</span>
                  </div>
                  <input type="text" value="${esc(pn.traumaDrug)}" onchange="SR5PiTacNetwork.setConfigField('traumaDrug', this.value)"
                    placeholder="Loaded drug dose..." class="md-input w-full py-1 text-xs" />
                  <select onchange="SR5PiTacNetwork.setConfigField('traumaTrigger', this.value)" class="md-select w-full text-xs">
                    ${TRAUMA_TRIGGERS.map(tr => `<option value="${escAttr(tr)}" ${pn.traumaTrigger === tr ? "selected" : ""}>${esc(tr)}</option>`).join("")}
                  </select>
                  <div class="flex gap-2">
                    <button type="button" onclick="SR5PiTacNetwork.setConfigField('traumaArmed', ${!pn.traumaArmed})" class="md-btn-outlined flex-1 py-1 text-xs">${pn.traumaArmed ? "Disarm" : "Arm"}</button>
                    <button type="button" onclick="SR5PiTacNetwork.setConfigField('traumaFired', ${!pn.traumaFired})" class="${pn.traumaFired ? "md-btn-tonal" : "md-btn-filled"} flex-1 py-1 text-xs">${pn.traumaFired ? "Reload Dose" : "Fire Dose"}</button>
                  </div>
                </div>
              ` : ""}
            </div>
          ` : ""}

          ${net.level === 3 ? `
            <!-- PANEL 3 (L3 ONLY): TRAUMA MODULE & DRONE DOGBRAIN OVERRIDE (3 MARKS) -->
            <div class="md-card-inner p-4 space-y-3 min-w-0">
              <div class="flex items-center justify-between border-b md-divider pb-2">
                <span class="md-overline">Trauma &amp; Drone Override</span>
                <span class="${net.traumaModule.fired ? "md-badge-error" : "md-badge-primary"} px-2 py-0.5 text-[10px]">${net.traumaModule.fired ? "FIRED" : (net.traumaModule.armed ? "ARMED" : "SAFE")}</span>
              </div>

              <div class="space-y-1.5">
                <span class="font-semibold block">Trauma Module (Chest Plate)</span>
                <input type="text" value="${esc(pn.traumaDrug)}" onchange="SR5PiTacNetwork.setConfigField('traumaDrug', this.value)"
                  placeholder="Loaded drug dose..." class="md-input w-full py-1 text-xs" />
                <select onchange="SR5PiTacNetwork.setConfigField('traumaTrigger', this.value)" class="md-select w-full text-xs">
                  ${TRAUMA_TRIGGERS.map(tr => `<option value="${escAttr(tr)}" ${pn.traumaTrigger === tr ? "selected" : ""}>${esc(tr)}</option>`).join("")}
                </select>
                <div class="flex gap-2">
                  <button type="button" onclick="SR5PiTacNetwork.setConfigField('traumaArmed', ${!pn.traumaArmed})" class="md-btn-outlined flex-1 py-1 text-xs">${pn.traumaArmed ? "Disarm" : "Arm"}</button>
                  <button type="button" onclick="SR5PiTacNetwork.setConfigField('traumaFired', ${!pn.traumaFired})" class="${pn.traumaFired ? "md-btn-tonal" : "md-btn-filled"} flex-1 py-1 text-xs">${pn.traumaFired ? "Reload Dose" : "Fire Dose"}</button>
                </div>
              </div>

              <div class="space-y-2 pt-2 border-t md-divider">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-semibold">Drone Dogbrain Override</span>
                  <span class="md-badge-primary px-2 py-0.5 text-[10px]">3 MARKS</span>
                </div>
                ${drones.length ? `
                  <div class="space-y-1.5">
                    ${drones.map((/** @type {any} */ dr) => `
                      <div class="md-card p-2.5 space-y-1.5">
                        <div class="font-bold truncate">${esc(dr.name)}</div>
                        <div class="flex flex-wrap gap-1">
                          ${DRONE_COMMANDS.map(cmd => `
                            <button type="button" onclick="SR5PiTacNetwork.issueDroneCommand('${escAttr(dr.name)}', '${escAttr(cmd)}')" class="md-btn-outlined py-0.5 px-2 text-[10px]">${esc(cmd)}</button>
                          `).join("")}
                        </div>
                      </div>
                    `).join("")}
                    ${pn.lastDroneCmd ? `<div class="md-badge-tertiary px-2 py-1 rounded text-[11px]">${esc(pn.lastDroneCmd)}</div>` : ""}
                  </div>
                ` : `<div class="md-body-sm text-[11px]">No drones linked yet. Add a Drone node or click <b>+ Sync Party &amp; Drones</b>.</div>`}
              </div>
            </div>
          ` : ""}
            </div>
          </div>
          ` : ""}
        </div>
      </section>
    `;
  }

  return {
    LEVEL_REQ,
    LEVEL_SPECS,
    detectInstalledPiTac,
    setLevel,
    setConfigField,
    setSectionOpen,
    toggleSection,
    setDraftName,
    setDraftKind,
    addMember,
    syncPartyAndDrones,
    removeMember,
    setLeader,
    toggleMemberFlag,
    setMemberFieldSilent,
    modMemberSensors,
    issueDroneCommand,
    evaluateNetwork,
    renderNetworkSvg,
    renderPanel
  };
})();
