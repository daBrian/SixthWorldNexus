/**
 * SIXTH WORLD NEXUS UI - PHASE 2 GM OVERWATCH PRO (window.SR5GMPro)
 * Tri-Plane Overwatch (Meatspace / Matrix / Astral), Team Power Level Audit,
 * and PR 1-6 NPC Library with .json export/import (100% offline, no dice rollers).
 */
window.SR5GMPro = (function() {
  const NPC_LIB_KEY = "chummernext_gm_npcs_v1";

  function slugNpc(s) {
    return String(s || "npc").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "npc";
  }

  function makeCustomNpcId(name) {
    return "swn_npc_" + slugNpc(name) + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5);
  }

  function getBuiltinNpcs() {
    const raw = window.SR5Registry?.getCollection?.("reference_tables", "gmNpcPresets", true) || [];
    return raw.map((npc, i) => ({
      ...npc,
      id: npc.id || ("swn_builtin_npc_" + slugNpc(npc.name || ("pr" + i))),
      status: npc.status || "alive"
    }));
  }

  let customNpcs = [];
  let draftNpc = { name: "", pr: 3, plane: "meatspace", initScore: 14, pool: 12, armor: 12, maxPhys: 10, isGrunt: true, notes: "" };

  function ensureCustomNpcMeta() {
    let changed = false;
    for (const n of customNpcs) {
      if (!n || typeof n !== "object") continue;
      if (!n.id || typeof n.id !== "string") {
        n.id = makeCustomNpcId(n.name);
        changed = true;
      }
      if (!n.status) {
        n.status = "alive";
        changed = true;
      }
    }
    if (changed) saveNpcs();
  }

  function loadNpcs() {
    try {
      const raw = localStorage.getItem(NPC_LIB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) customNpcs = parsed;
      }
    } catch (_) {}
    ensureCustomNpcMeta();
  }

  function saveNpcs() {
    try { localStorage.setItem(NPC_LIB_KEY, JSON.stringify(customNpcs)); } catch (_) {}
  }

  loadNpcs();

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function inferPlane(c) {
    if (c && (c.plane === "meatspace" || c.plane === "matrix" || c.plane === "astral")) return c.plane;
    const nm = String(c?.name || "");
    if (/\b(vr|ic|sprite|host|decker|techno|spider)\b/i.test(nm)) return "matrix";
    if (/\b(spirit|astral|watcher|mage|shaman)\b/i.test(nm)) return "astral";
    return "meatspace";
  }


  // --------------------------------------------------------------------------
  // 2. TRI-PLANE OVERWATCH (UNIFIED INIT + MEATSPACE / MATRIX / ASTRAL)
  // --------------------------------------------------------------------------
  function renderTriPlane(gmState) {
    const sorted = [...(gmState.combatants || [])].sort((a, b) => b.initScore - a.initScore);
    const planes = [
      { id: "meatspace", title: "Meatspace (Physical)", badge: "md-badge-primary", envNote: "Physical Combat, Cover & Armor" },
      { id: "matrix", title: "Matrix (AR / VR / Host)", badge: "md-badge-secondary", envNote: `Noise -${gmState.env?.noise || 0} | Host R${gmState.hostRating || 6}` },
      { id: "astral", title: "Astral Space (Magic / Spirits)", badge: "md-badge-tertiary", envNote: `Background Count -${gmState.env?.bgCount || 0}` }
    ];

    return `
      <div class="space-y-4">
        <!-- UNIFIED INITIATIVE TRACK AT TOP -->
        <section class="md-card p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span class="md-overline">Initiative (Meat / Astral / Matrix)</span>
              <h2 class="md-title">Turn ${gmState.combatTurn} // Pass ${gmState.currentPass}</h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="inline-flex items-center gap-1 mr-1" role="group" aria-label="Combat Tracker Layout">
                <button type="button" onclick="SR5GMOverwatch.setTrackerView('list')" class="md-chip py-0 px-2.5 text-xs" style="height:28px;">List</button>
                <button type="button" onclick="SR5GMOverwatch.setTrackerView('triplane')" class="md-chip py-0 px-2.5 text-xs selected" style="height:28px;">Tri-Plane</button>
              </div>
              <button type="button" onclick="SR5GMOverwatch.syncAllRosterPCs()" class="md-btn-tonal py-1.5 px-3">+ Sync All PCs</button>
              <button type="button" onclick="SR5GMOverwatch.nextPass()" class="md-btn-filled py-1.5 px-3">Next Pass (-10)</button>
              <button type="button" onclick="SR5GMOverwatch.newCombatTurn()" class="md-btn-tonal py-1.5 px-3">Next Turn</button>
              <button type="button" onclick="SR5GMOverwatch.resetCombat()" class="md-btn-outlined py-1.5 px-3">Reset</button>
            </div>
          </div>

          <div class="flex flex-wrap gap-2 mono text-xs">
            ${sorted.map(c => {
              const pl = inferPlane(c);
              const plTag = pl === "matrix" ? "MTX" : (pl === "astral" ? "AST" : "PHY");
              const bCls = c.initScore <= 0 ? "md-badge-secondary" : (c.type === "PC" ? "md-badge-primary" : "md-badge-error");
              return `
                <div class="${bCls} px-3 py-1.5 flex items-center gap-2" style="${c.acted || c.initScore <= 0 ? 'opacity:0.45;' : ''}">
                  <b class="text-sm">${c.initScore}</b>
                  <span class="font-semibold">${esc(c.name)}</span>
                  <span class="opacity-80 text-[10px]">[${plTag}]</span>
                </div>
              `;
            }).join("") || '<span class="md-body-sm">No combatants yet. Sync PCs or spawn from NPC Library.</span>'}
          </div>
        </section>

        <!-- 3 PARALLEL PLANE COLUMNS -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          ${planes.map(pl => {
            const list = sorted.filter(c => inferPlane(c) === pl.id);
            return `
              <section class="md-card p-4 space-y-3">
                <div class="flex items-start justify-between gap-2 pb-2.5 border-b md-divider">
                  <div>
                    <span class="md-overline block">${esc(pl.envNote)}</span>
                    <h3 class="md-title">${esc(pl.title)}</h3>
                  </div>
                  <span class="${pl.badge} px-2.5 py-1 mono text-xs font-bold">${list.length}</span>
                </div>

                <div class="space-y-2.5">
                  ${list.map(c => {
                    const noPass = c.initScore <= 0;
                    const wOff = Number(c.woundOffset || 0);
                    const wound = c.ignoreWounds ? 0 : -(Math.floor(Math.max(0, c.physDmg - wOff) / 3) + Math.floor(Math.max(0, c.stunDmg - wOff) / 3));
                    const effPool = Math.max(0, c.pool + wound);
                    return `
                      <div class="${c.acted || noPass ? 'md-card-inner' : 'md-card-high'} p-3 space-y-2.5 text-xs" style="${noPass ? 'opacity:0.45;' : ''}">
                        <div class="flex items-start justify-between gap-2">
                          <div class="flex items-center gap-2 min-w-0">
                            <input type="number" value="${c.initScore}" onchange="SR5GMOverwatch.setInit(${c.id}, this.value)"
                              class="md-input w-12 py-1 px-1 text-center mono font-bold text-sm shrink-0" />
                            <div class="min-w-0">
                              <div class="font-bold truncate">${esc(c.name)}</div>
                              <div class="md-body-sm mono">Pool <b>${effPool}d6</b> | Arm <b>${c.armor || 0}</b>${wound < 0 ? ` | W ${wound}` : ''}</div>
                            </div>
                          </div>
                          <button aria-label="Remove" type="button" onclick="SR5GMOverwatch.removeCombatant(${c.id})" class="md-icon-btn w-7 h-7 text-xs shrink-0">X</button>
                        </div>

                        <div class="flex flex-wrap items-center justify-between gap-1.5 mono">
                          <div class="flex items-center gap-1">
                            <span style="color: var(--md-error);">P:${c.physDmg}/${c.maxPhys}</span>
                            <button type="button" onclick="SR5GMOverwatch.modDmg(${c.id}, 'physDmg', 1)" class="md-btn-error py-0.5 px-2 text-[11px]">+1</button>
                            <button type="button" onclick="SR5GMOverwatch.modDmg(${c.id}, 'physDmg', -1)" class="md-btn-outlined py-0.5 px-2 text-[11px]">-1</button>
                          </div>
                          ${!c.isGrunt ? `
                            <div class="flex items-center gap-1">
                              <span style="color: var(--md-tertiary);">S:${c.stunDmg}/${c.maxStun}</span>
                              <button type="button" onclick="SR5GMOverwatch.modDmg(${c.id}, 'stunDmg', 1)" class="md-btn-tonal py-0.5 px-2 text-[11px]">+1</button>
                              <button type="button" onclick="SR5GMOverwatch.modDmg(${c.id}, 'stunDmg', -1)" class="md-btn-outlined py-0.5 px-2 text-[11px]">-1</button>
                            </div>
                          ` : ''}
                        </div>

                        <div class="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t md-divider">
                          <div class="flex items-center gap-1">
                            <button type="button" onclick="SR5GMOverwatch.interrupt(${c.id}, -5, false)" ${c.initScore < 5 ? 'disabled' : ''} class="md-btn-outlined py-0.5 px-2 text-[11px] mono disabled:opacity-30">-5</button>
                            <button type="button" onclick="SR5GMOverwatch.interrupt(${c.id}, -10, true)" ${c.initScore < 10 ? 'disabled' : ''} class="md-btn-tonal py-0.5 px-2 text-[11px] mono disabled:opacity-30">-10 FD</button>
                            <button type="button" onclick="SR5GMOverwatch.toggleActed(${c.id})" class="${c.acted ? 'md-btn-outlined' : 'md-btn-filled'} py-0.5 px-2 text-[11px]">${c.acted ? 'Undo' : 'Acted'}</button>
                          </div>
                          <select onchange="SR5GMOverwatch.setPlane(${c.id}, this.value)" class="md-select py-0.5 px-1.5 text-[11px] mono" title="Move combatant plane">
                            <option value="meatspace" ${pl.id === 'meatspace' ? 'selected' : ''}>Meatspace</option>
                            <option value="matrix" ${pl.id === 'matrix' ? 'selected' : ''}>Matrix</option>
                            <option value="astral" ${pl.id === 'astral' ? 'selected' : ''}>Astral</option>
                          </select>
                        </div>
                      </div>
                    `;
                  }).join("") || `<div class="md-body-sm p-2">No combatants currently in ${esc(pl.title)}.</div>`}
                </div>
              </section>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 3. TEAM POWER LEVEL AUDIT (ROSTER PARTY COMPARISON)
  // --------------------------------------------------------------------------
  function getSkillPool(sheet, nameList, defaultAttrKey) {
    const skills = sheet.computedSkills || [];
    let best = -1;
    let bestName = "";
    for (const nm of nameList) {
      const found = skills.find(s => String(s.name || "").toLowerCase() === nm.toLowerCase());
      if (found && Number(found.dicePool || 0) > best) {
        best = Number(found.dicePool || 0);
        bestName = found.name;
      }
    }
    if (best >= 0) return { pool: best, label: bestName };
    const attrVal = Number(sheet.attrs?.[defaultAttrKey]?.total || 1);
    return { pool: Math.max(0, attrVal - 1), label: `${defaultAttrKey}-1` };
  }

  function modRosterVital(uid, track, delta) {
    const rChar = window.AppStore?.roster?.[uid];
    if (!rChar) return;
    const sh = window.SR5Calculator ? window.SR5Calculator.compute(rChar) : {};
    const maxP = Number(sh.derived?.monitors?.maxPhysical ?? 10) + Number(sh.attrs?.BOD?.total ?? 3);
    const maxS = Number(sh.derived?.monitors?.maxStun ?? 10);
    rChar.damage = rChar.damage || { physical: 0, stun: 0, matrix: 0 };
    if (track === "heal") {
      rChar.damage.physical = 0;
      rChar.damage.stun = 0;
    } else if (track === "physical") {
      rChar.damage.physical = Math.max(0, Math.min(maxP, Number(rChar.damage.physical || 0) + Number(delta || 0)));
    } else if (track === "stun") {
      rChar.damage.stun = Math.max(0, Math.min(maxS, Number(rChar.damage.stun || 0) + Number(delta || 0)));
    }
    if (window.AppStore?.state?.uid === uid) {
      window.AppStore.state.damage = { ...rChar.damage };
    }
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function modRosterEdge(uid, delta) {
    const rChar = window.AppStore?.roster?.[uid];
    if (!rChar) return;
    const sh = window.SR5Calculator ? window.SR5Calculator.compute(rChar) : {};
    const maxE = Number(sh.attrs?.EDG?.total || 2);
    const cur = rChar.edgeCurrent !== undefined ? Number(rChar.edgeCurrent) : maxE;
    rChar.edgeCurrent = Math.max(0, Math.min(maxE, cur + Number(delta || 0)));
    if (window.AppStore?.state?.uid === uid) {
      window.AppStore.state.edgeCurrent = rChar.edgeCurrent;
    }
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function openRosterRunner(uid) {
    if (!uid || !window.AppStore?.loadFromRoster) return;
    window.AppStore.loadFromRoster(uid);
    if (window.AppStore?.setView) window.AppStore.setView("play");
  }

  function cloneNpc(isCustom, idx) {
    const src = isCustom ? customNpcs[idx] : getBuiltinNpcs()[idx];
    if (!src) return;
    const copy = { ...JSON.parse(JSON.stringify(src)), id: "cnpc_" + Date.now(), name: `${src.name} (Copy)` };
    customNpcs.unshift(copy);
    saveNpcs();
    if (window.SR5Toast) window.SR5Toast.success(`Cloned NPC '${src.name}' to Custom NPCs.`);
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  // --------------------------------------------------------------------------
  // 3b. OPPOSED ROLLS, PLANNED BUILD & RUN PLANNER SYNC STATE (TODO_SUNDAY C)
  // --------------------------------------------------------------------------
  const OPP_TIERS = {
    pr1: { label: "PR 1 — Street Gangers",        atk: 7,  def: 6,  perc: 5,  soc: 5,  matrix: 4,  magic: 4 },
    pr2: { label: "PR 2 — Corp Security",         atk: 9,  def: 7,  perc: 7,  soc: 6,  matrix: 6,  magic: 6 },
    pr3: { label: "PR 3 — Lone Star / KE Patrol", atk: 11, def: 9,  perc: 9,  soc: 8,  matrix: 8,  magic: 8 },
    pr4: { label: "PR 4 — KE SWAT / SecOps",      atk: 13, def: 11, perc: 11, soc: 9,  matrix: 10, magic: 10 },
    pr5: { label: "PR 5 — HTR Strike Team",       atk: 16, def: 13, perc: 13, soc: 11, matrix: 12, magic: 12 },
    pr6: { label: "PR 6 — Red Samurai Elite",     atk: 19, def: 15, perc: 15, soc: 12, matrix: 14, magic: 14 }
  };

  let auditOppTier = "pr3";
  let auditPlannedBonus = { atk: 2, def: 1, sneak: 2, soc: 1, spec: 2 };
  let auditSyncedMissionTitle = "";
  let auditRequiredDomains = [];

  function setAuditOppTier(tier) {
    if (OPP_TIERS[tier]) auditOppTier = tier;
    auditSyncedMissionTitle = "";
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function setAuditPlannedBonus(key, val) {
    if (Object.prototype.hasOwnProperty.call(auditPlannedBonus, key)) {
      auditPlannedBonus[key] = Math.max(-6, Math.min(12, parseInt(val, 10) || 0));
      if (window.AppStore?.update) window.AppStore.update(() => {});
    }
  }

  function syncAuditFromRunPlanner() {
    const missions = window.SR5GMMissionBriefing?.getMissions?.() || [];
    const active = missions[0] || null;
    if (!active) {
      if (window.SR5Toast) window.SR5Toast.info("No active mission found in Run Planner.");
      return false;
    }
    auditSyncedMissionTitle = String(active.title || active.name || "Active Run");
    const hay = `${active.title || ""} ${active.summary || ""} ${(active.objectives || []).map(o => o.text || o.title || "").join(" ")}`.toLowerCase();
    // Härled rekommenderad PR-nivå från uppdragets säkerhetsklass / nyckelord
    if (/aaa|red samurai|zero-zone|htr|dragon/i.test(hay)) auditOppTier = "pr5";
    else if (/aa\b|swat|renraku|aztechnology|corp/i.test(hay)) auditOppTier = "pr4";
    else if (/gang|barrens|redmond|puyallup/i.test(hay)) auditOppTier = "pr2";
    else auditOppTier = "pr3";

    const domains = [];
    if (/hack|host|data|matrix|paydata|vault|file/i.test(hay)) domains.push("Matrix");
    if (/ward|spirit|astral|magic|ritual|mage/i.test(hay)) domains.push("Magic");
    if (/sneak|infiltrat|stealth|camera|alarm|extract/i.test(hay)) domains.push("Stealth");
    if (/johnson|social|con|impersonat|meet|negotiat/i.test(hay)) domains.push("Social");
    if (/combat|ambush|guard|htr|breach|kill/i.test(hay)) domains.push("Combat");
    auditRequiredDomains = domains.length ? domains : ["Combat", "Stealth", "Social"];

    if (window.SR5Toast) window.SR5Toast.success(`Synced Team Audit with Run Planner: "${auditSyncedMissionTitle}" (${OPP_TIERS[auditOppTier].label}).`);
    if (window.AppStore?.update) window.AppStore.update(() => {});
    return true;
  }

  // Enkel normalapproximering för P(Attacker Hits >= Defender Hits) i SR5-motsatta slag (p = 1/3)
  function estimateOpposedWinPct(atkPool, defPool) {
    const a = Math.max(0, Number(atkPool || 0));
    const d = Math.max(0, Number(defPool || 0));
    if (a === 0 && d === 0) return 50;
    const meanDiff = (a - d) / 3;
    const sd = Math.sqrt(((a + d) * (2 / 9)) || 0.0001);
    const z = (meanDiff + 0.15) / sd;
    const pct = Math.round(100 / (1 + Math.exp(-1.702 * z)));
    return Math.max(1, Math.min(99, pct));
  }

  /**
   * GM-only Threat Guideline (v2.3): jämför aktivt motstånd mot gruppen och anger uttryckligen
   * vad heuristiken INTE tar hänsyn till (skydd, magi, Matrix, taktik).
   */
  function computeThreatGuideline(opts) {
    const o = opts || {};
    const partyAtk = Number(o.partyAvgAtk || 10);
    const partyDef = Number(o.partyAvgDef || 8);
    const partyCount = Math.max(1, Number(o.partyCount || 1));
    const oppPool = Number(o.oppPool || 10);
    const oppCount = Math.max(1, Number(o.oppCount || partyCount));

    const poolDelta = oppPool - partyAtk;
    const defPressure = oppPool - partyDef;
    const ratio = oppCount / partyCount;
    const score = poolDelta * 1.4 + defPressure * 0.6 + (ratio - 1) * 4;

    let rating = "Even";
    let badgeCls = "md-badge-primary";
    if (score <= -4) { rating = "Easy"; badgeCls = "md-badge-secondary"; }
    else if (score >= 7) { rating = "Deadly"; badgeCls = "md-badge-error"; }
    else if (score >= 2.5) { rating = "Hard"; badgeCls = "md-badge-tertiary"; }

    const reasons = [
      `Opposition avg pool (${oppPool}d6) vs Party avg attack (${partyAtk}d6): ${poolDelta >= 0 ? "+" : ""}${poolDelta}d6`,
      `Opposition attack (${oppPool}d6) vs Party avg defense (${partyDef}d6): ${defPressure >= 0 ? "+" : ""}${defPressure}d6`,
      `Headcount ratio: ${oppCount} hostile(s) vs ${partyCount} runner(s) (${ratio.toFixed(2)}x)`
    ];
    const ignores = [
      "Cover, visibility & environmental modifiers",
      "Magic, spirits, wards & astral overwatch",
      "Matrix hacking, bricked gear & noise",
      "Surprise, ambushes, grenades & tactics"
    ];
    return { rating, badgeCls, score: Number(score.toFixed(1)), reasons, ignores };
  }

  function renderTeamAudit() {
    const rosterList = Object.values(window.AppStore?.roster || {}).filter(c => c && c.metatype);
    const rows = rosterList.map(c => {
      const sh = window.SR5Calculator.compute(c);
      let topAtk = 0, topAtkLabel = "Unarmed";
      for (const w of (sh.computedWeapons || [])) {
        if (Number(w.dicePool || 0) > topAtk) {
          topAtk = Number(w.dicePool || 0);
          topAtkLabel = w.name;
        }
      }
      if (topAtk === 0) {
        const fb = getSkillPool(sh, ["Unarmed Combat", "Pistols", "Automatics", "Spellcasting"], "AGI");
        topAtk = fb.pool;
        topAtkLabel = fb.label;
      }
      const def = Number(sh.derived?.defensePool || 0);
      const fullDef = Number(sh.derived?.fullDefensePool || 0);
      const soak = Number(sh.derived?.soakPool || 0);
      const armor = Number(sh.derived?.armor?.total ?? 0);
      const sneak = getSkillPool(sh, ["Sneaking"], "AGI");
      const perc = getSkillPool(sh, ["Perception"], "INT");
      const social = getSkillPool(sh, ["Negotiation", "Con", "Etiquette", "Intimidation", "Leadership"], "CHA");
      const specPool = getSkillPool(sh, ["Spellcasting", "Summoning", "Hacking", "Cybercombat", "Gunnery"], "LOG");

      const maxPhys = Number(sh.derived?.monitors?.maxPhysical ?? 10);
      const maxStun = Number(sh.derived?.monitors?.maxStun ?? 10);
      const physDmg = Number(c.damage?.physical || 0);
      const stunDmg = Number(c.damage?.stun || 0);
      const edgMax = Number(sh.attrs?.EDG?.total || 1);
      const edgCur = c.edgeCurrent !== undefined ? Number(c.edgeCurrent) : edgMax;
      const ess = Number(sh.essence ?? 6);
      const wound = Number(sh.derived?.woundPenalty || 0);
      return {
        uid: c.uid,
        name: c.name || "Unnamed Runner",
        meta: sh.metatypeName || c.metatype,
        talent: sh.talentName || "Mundane",
        init: sh.derived?.initiative?.display || "--",
        topAtk, topAtkLabel, def, fullDef, soak, armor, sneak, perc, social, specPool,
        physDmg, maxPhys, stunDmg, maxStun, edgCur, edgMax, ess, wound
      };
    });

    const statRange = (getter) => {
      if (!rows.length) return { min: 0, avg: 0, max: 0 };
      const vals = rows.map(getter);
      const sum = vals.reduce((a, b) => a + b, 0);
      return { min: Math.min(...vals), avg: Math.round(sum / vals.length), max: Math.max(...vals) };
    };

    const rAtk = statRange(r => r.topAtk);
    const rDef = statRange(r => r.def);
    const rSoak = statRange(r => r.soak);
    const rSneak = statRange(r => r.sneak.pool);
    const rSoc = statRange(r => r.social.pool);

    const summaryCard = (title, r, suffix = "d6") => `
      <div class="md-card-inner p-3.5 space-y-1 mono text-xs">
        <div class="md-overline">${esc(title)}</div>
        <div class="flex items-baseline justify-between gap-2 pt-1">
          <span class="md-body-sm">Low <b>${r.min}${suffix}</b></span>
          <span class="text-base font-bold" style="color: var(--md-primary);">Avg ${r.avg}${suffix}</span>
          <span style="color: var(--md-tertiary);">Peak <b>${r.max}${suffix}</b></span>
        </div>
      </div>
    `;

    return `
      <div class="space-y-4">
        <section class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="md-headline">Party Dice Pools (${rows.length} Runners)</h2>
            </div>
            <button type="button" onclick="SR5GMOverwatch.syncAllRosterPCs()" class="md-btn-filled">+ Sync All Roster PCs to Combat</button>
          </div>

          <div class="gm-range-5">
            ${summaryCard("Peak Attack", rAtk)}
            ${summaryCard("Base Defense", rDef)}
            ${summaryCard("Damage Soak", rSoak)}
            ${summaryCard("Sneaking", rSneak)}
            ${summaryCard("Social Face", rSoc)}
          </div>

          <div class="md-card-high p-3.5 text-xs mono flex flex-wrap items-center justify-between gap-3">
            <div>
              <span class="md-overline block">GM Opposition Calibration (No Dice Roller)</span>
              <div class="mt-1">
                Routine Grunts: <b style="color: var(--md-primary);">${Math.max(6, rAtk.avg - 3)}–${Math.max(8, rAtk.avg - 1)}d6</b> |
                Matched Squad: <b style="color: var(--md-tertiary);">${Math.max(9, rAtk.avg)}–${Math.max(11, rAtk.avg + 2)}d6</b> |
                Boss / HTR Threat: <b style="color: var(--md-error);">${Math.max(12, rAtk.max)}–${Math.max(14, rAtk.max + 2)}d6</b>
              </div>
            </div>
            <span class="md-badge-secondary px-2.5 py-1">Target Perception vs Party Low Sneak (${rSneak.min}d6) / Peak (${rSneak.max}d6)</span>
          </div>

          <!-- GM-ONLY THREAT GUIDELINE (v2.3) -->
          ${(() => {
            const gmCombatants = window.SR5GMOverwatch?.getState?.()?.combatants || [];
            const activeNpcs = gmCombatants.filter((c) => c && c.type !== "PC");
            const oppCount = activeNpcs.length || Math.max(1, rows.length);
            const oppPool = activeNpcs.length
              ? Math.round(activeNpcs.reduce((s, n) => s + Number(n.pool || 10), 0) / activeNpcs.length)
              : Math.max(9, rAtk.avg);
            const guide = computeThreatGuideline({
              partyAvgAtk: rAtk.avg,
              partyAvgDef: rDef.avg,
              partyCount: Math.max(1, rows.length),
              oppPool,
              oppCount
            });
            return `
              <div class="md-card-inner p-4 space-y-3 text-sm" data-swn-threat-guideline="true">
                <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b md-divider">
                  <div class="flex items-center gap-2.5">
                    <span class="text-sm font-bold uppercase tracking-wider">Threat Guideline (GM Only)</span>
                    <span class="${guide.badgeCls} px-3 py-1 mono text-sm font-bold uppercase">${esc(guide.rating)}</span>
                  </div>
                  <span class="mono text-xs opacity-80">${activeNpcs.length ? `Based on ${activeNpcs.length} active Combat Tracker NPC(s)` : "Baseline matched-squad estimate (add NPCs to Combat Tracker for live comparison)"}</span>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <div class="text-xs font-bold uppercase tracking-wider opacity-80 mb-1.5">Why ${esc(guide.rating)}</div>
                    <ul class="list-disc pl-5 space-y-1 mono text-xs leading-relaxed">${guide.reasons.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
                  </div>
                  <div>
                    <div class="text-xs font-bold uppercase tracking-wider opacity-80 mb-1.5">Explicitly Ignored by Heuristic</div>
                    <ul class="list-disc pl-5 space-y-1 text-xs leading-relaxed opacity-85">${guide.ignores.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
                  </div>
                </div>
              </div>
            `;
          })()}

          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            ${rows.map(r => `
              <div class="md-card-inner p-4 space-y-2.5 text-xs mono">
                <div class="flex items-start justify-between gap-2 pb-2 border-b md-divider">
                  <div class="min-w-0">
                    <div class="text-sm font-bold truncate">${esc(r.name)}</div>
                    <div class="md-body-sm truncate">${esc(r.meta)} | ${esc(r.talent)}</div>
                  </div>
                  <span class="md-badge-primary px-2 py-0.5 font-bold shrink-0">${esc(r.init)}</span>
                </div>
                <div class="grid grid-cols-2 gap-1.5">
                  <div class="md-card-high p-2 rounded-lg">
                    <div class="md-overline text-[10px]">Top Attack</div>
                    <div class="text-sm font-bold" style="color: var(--md-error);">${r.topAtk}d6</div>
                    <div class="md-body-sm truncate">${esc(r.topAtkLabel)}</div>
                  </div>
                  <div class="md-card-high p-2 rounded-lg">
                    <div class="md-overline text-[10px]">Defense / Soak</div>
                    <div class="text-sm font-bold" style="color: var(--md-primary);">${r.def} (FD ${r.fullDef})</div>
                    <div class="md-body-sm">Soak <b>${r.soak}d6</b> (Arm ${r.armor})</div>
                  </div>
                  <div class="md-card-high p-2 rounded-lg">
                    <div class="md-overline text-[10px]">Sneak / Perc</div>
                    <div class="font-bold">Snk ${r.sneak.pool}d6 | Prc ${r.perc.pool}d6</div>
                  </div>
                  <div class="md-card-high p-2 rounded-lg">
                    <div class="md-overline text-[10px]">Social / Role</div>
                    <div class="font-bold">Soc ${r.social.pool}d6 (${esc(r.social.label)})</div>
                  </div>
                </div>
                <!-- PARTY LIVE VITALS -->
                <div class="pt-2 border-t md-divider space-y-1.5">
                  <div class="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                    <span class="md-overline text-[10px]">Live Vitals</span>
                    <div class="flex items-center gap-1">
                      <span class="md-badge-secondary px-1.5 py-0">ESS ${r.ess.toFixed(2)}</span>
                      ${r.wound < 0 ? `<span class="md-badge-error px-1.5 py-0 font-bold">W ${r.wound}</span>` : ''}
                    </div>
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-1.5">
                    <div class="flex items-center gap-1">
                      <span style="color: var(--md-error); font-weight: 700;">P:${r.physDmg}/${r.maxPhys}</span>
                      <button aria-label="Increase" type="button" onclick="SR5GMPro.modRosterVital('${esc(r.uid)}','physical',1)" class="md-btn-error py-0 px-1.5 text-[10px]">+</button>
                      <button aria-label="Decrease" type="button" onclick="SR5GMPro.modRosterVital('${esc(r.uid)}','physical',-1)" class="md-btn-outlined py-0 px-1.5 text-[10px]">-</button>
                    </div>
                    <div class="flex items-center gap-1">
                      <span style="color: var(--md-tertiary); font-weight: 700;">S:${r.stunDmg}/${r.maxStun}</span>
                      <button aria-label="Increase" type="button" onclick="SR5GMPro.modRosterVital('${esc(r.uid)}','stun',1)" class="md-btn-tonal py-0 px-1.5 text-[10px]">+</button>
                      <button aria-label="Decrease" type="button" onclick="SR5GMPro.modRosterVital('${esc(r.uid)}','stun',-1)" class="md-btn-outlined py-0 px-1.5 text-[10px]">-</button>
                    </div>
                    <div class="flex items-center gap-1">
                      <span style="color: var(--md-primary); font-weight: 700;">E:${r.edgCur}/${r.edgMax}</span>
                      <button aria-label="Decrease" type="button" onclick="SR5GMPro.modRosterEdge('${esc(r.uid)}',-1)" class="md-btn-outlined py-0 px-1.5 text-[10px]">-</button>
                      <button aria-label="Increase" type="button" onclick="SR5GMPro.modRosterEdge('${esc(r.uid)}',1)" class="md-btn-outlined py-0 px-1.5 text-[10px]">+</button>
                    </div>
                  </div>
                  <div class="flex items-center justify-between gap-1.5 pt-1">
                    <button type="button" onclick="SR5GMPro.modRosterVital('${esc(r.uid)}','heal',0)" class="md-btn-outlined py-0.5 px-2 text-[10px]">Heal All</button>
                    <button type="button" onclick="SR5GMPro.openRosterRunner('${esc(r.uid)}')" class="md-btn-tonal py-0.5 px-2.5 text-[10px]">Open Play Sheet &rarr;</button>
                  </div>
                </div>
              </div>
            `).join("") || '<div class="md-body-sm">No runners in roster yet.</div>'}
          </div>
        </section>

        <!-- SECTION C: OPPOSED ROLLS (OFFENCE VS DEFENCE), PLANNED BUILD & RUN PLANNER SYNC -->
        ${(() => {
          const opp = OPP_TIERS[auditOppTier] || OPP_TIERS.pr3;
          const rSpec = statRange(r => r.specPool.pool);
          const matchups = [
            { key: "atk",   label: "Offence: Party Attack vs Enemy Defense",       cur: rAtk.avg,  peak: rAtk.max,  plan: rAtk.avg + auditPlannedBonus.atk,   oppVal: opp.def,    domain: "Combat" },
            { key: "def",   label: "Defence: Party Dodge vs Enemy Attack",         cur: rDef.avg,  peak: rDef.max,  plan: rDef.avg + auditPlannedBonus.def,   oppVal: opp.atk,    domain: "Combat" },
            { key: "sneak", label: "Stealth: Party Sneaking vs Sec Perception",    cur: rSneak.avg,peak: rSneak.max,plan: rSneak.avg + auditPlannedBonus.sneak,oppVal: opp.perc,  domain: "Stealth" },
            { key: "soc",   label: "Social: Party Face vs Hostile Composure",      cur: rSoc.avg,  peak: rSoc.max,  plan: rSoc.avg + auditPlannedBonus.soc,   oppVal: opp.soc,    domain: "Social" },
            { key: "spec",  label: "Specialist: Matrix/Magic vs Host/Ward",        cur: rSpec.avg, peak: rSpec.max, plan: rSpec.avg + auditPlannedBonus.spec, oppVal: opp.matrix, domain: "Matrix" }
          ];
          return `
            <section class="md-card p-5 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
                <div>
                  <span class="md-overline">Opposed Roll &amp; Threat Matchup Audit (Auto-Updates with Roster)</span>
                  <h3 class="md-title">Offence vs Defence &mdash; Current vs Planned Build</h3>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <select onchange="SR5GMPro.setAuditOppTier(this.value)" class="md-select py-1 px-2.5 text-xs mono" aria-label="Opposition Threat Tier">
                    ${Object.entries(OPP_TIERS).map(([k, v]) => `<option value="${k}" ${auditOppTier === k ? "selected" : ""}>${esc(v.label)}</option>`).join("")}
                  </select>
                  <button type="button" onclick="SR5GMPro.syncAuditFromRunPlanner()" class="md-btn-tonal py-1 px-3 text-xs">Sync from Run Planner</button>
                </div>
              </div>

              ${auditSyncedMissionTitle ? `
                <div class="md-badge-primary px-3 py-1.5 text-xs mono flex flex-wrap items-center justify-between gap-2">
                  <span>Run Planner Synced: <b>${esc(auditSyncedMissionTitle)}</b> (${esc(opp.label)})</span>
                  <span>Key Run Domains: <b>${esc(auditRequiredDomains.join(", "))}</b></span>
                </div>
              ` : ""}

              <div class="overflow-x-auto">
                <table class="w-full text-left text-xs mono border-collapse">
                  <thead>
                    <tr class="border-b md-divider opacity-80">
                      <th class="py-2 pr-2">Opposed Axis</th>
                      <th class="py-2 px-2 text-right">Current Avg / Peak</th>
                      <th class="py-2 px-2 text-right">Planned (&Delta;)</th>
                      <th class="py-2 px-2 text-right">Opposition</th>
                      <th class="py-2 px-2 text-right">Net &Delta; (Cur &rarr; Plan)</th>
                      <th class="py-2 pl-2 text-right">Est. Win %</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${matchups.map(m => {
                      const curDelta = m.cur - m.oppVal;
                      const planDelta = m.plan - m.oppVal;
                      const curWin = estimateOpposedWinPct(m.cur, m.oppVal);
                      const planWin = estimateOpposedWinPct(m.plan, m.oppVal);
                      const isReq = auditRequiredDomains.includes(m.domain);
                      return `
                        <tr class="border-b md-divider">
                          <td class="py-2 pr-2 font-semibold">${esc(m.label)} ${isReq ? '<span class="md-badge-tertiary px-1.5 py-0 text-[9px]">RUN</span>' : ''}</td>
                          <td class="py-2 px-2 text-right"><b>${m.cur}d6</b> <span class="opacity-70">/ ${m.peak}d6</span></td>
                          <td class="py-2 px-2 text-right">
                            <input type="number" min="-6" max="12" value="${auditPlannedBonus[m.key]}" onchange="SR5GMPro.setAuditPlannedBonus('${m.key}', this.value)" class="md-input py-0 px-1.5 text-xs w-14 text-right" aria-label="Planned bonus for ${esc(m.key)}" />
                            <span class="opacity-80">(${m.plan}d6)</span>
                          </td>
                          <td class="py-2 px-2 text-right">${m.oppVal}d6</td>
                          <td class="py-2 px-2 text-right">
                            <span style="color: ${curDelta >= 0 ? 'var(--md-primary)' : 'var(--md-error)'};">${curDelta >= 0 ? '+' : ''}${curDelta}</span>
                            &rarr;
                            <b style="color: ${planDelta >= 0 ? 'var(--md-primary)' : 'var(--md-error)'};">${planDelta >= 0 ? '+' : ''}${planDelta}</b>
                          </td>
                          <td class="py-2 pl-2 text-right">
                            <span>${curWin}%</span> &rarr; <b style="color: ${planWin >= 55 ? 'var(--md-primary)' : (planWin < 45 ? 'var(--md-error)' : 'var(--md-tertiary)')};">${planWin}%</b>
                          </td>
                        </tr>
                      `;
                    }).join("")}
                  </tbody>
                </table>
              </div>
            </section>
          `;
        })()}
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 4. NPC LIBRARY (PR 1-6 + CUSTOM NPC CREATOR + JSON IMPORT/EXPORT)
  // --------------------------------------------------------------------------
  function setDraft(field, val) {
    if (field === "isGrunt") draftNpc.isGrunt = Boolean(val);
    else if (["pr", "initScore", "pool", "armor", "maxPhys"].includes(field)) draftNpc[field] = parseInt(val, 10) || 1;
    else draftNpc[field] = String(val || "");
  }

  // NPC Library filters & grouping (TODO_SUNDAY D)
  const GROUPS_STORAGE_KEY = "swn_npc_groups_v1";
  const DEFAULT_NPC_GROUPS = ["CorpSec", "Syndicate", "Gangs", "Fixers", "Contacts", "Bosses"];
  let customNpcGroups = (() => {
    try {
      const raw = localStorage.getItem(GROUPS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch (_) { return []; }
  })();
  let npcSearchQuery = "";
  let npcGroupFilter = "ALL";
  let npcCategoryFilter = "ALL";
  let npcSortBy = "default"; // "default" | "pr_asc" | "pr_desc" | "name_asc" | "pool_desc" | "init_desc"

  function saveNpcGroups() {
    try { localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(customNpcGroups)); } catch (_) {}
  }

  function getAllNpcGroups() {
    return Array.from(new Set([
      ...DEFAULT_NPC_GROUPS,
      ...customNpcGroups,
      ...customNpcs.map(n => String(n?.group || "").trim()).filter(Boolean)
    ]));
  }

  function addNpcGroup(name) {
    const clean = String(name || "").trim();
    if (!clean) return false;
    if (!getAllNpcGroups().some(g => g.toLowerCase() === clean.toLowerCase())) {
      customNpcGroups.push(clean);
      saveNpcGroups();
    }
    draftNpc.group = clean;
    if (window.SR5Toast) window.SR5Toast.success(`NPC Group "${clean}" ready.`);
    if (window.AppStore?.update) window.AppStore.update(() => {});
    return true;
  }

  function addNpcGroupFromInput() {
    const inp = document.getElementById("swn-npc-new-group-input");
    const val = String(inp?.value || "").trim();
    if (!val) return;
    addNpcGroup(val);
    if (inp) inp.value = "";
  }

  function assignNpcGroup(idx, groupName) {
    if (!customNpcs[idx]) return;
    const clean = String(groupName || "").trim() || "Ungrouped";
    customNpcs[idx].group = clean;
    if (!getAllNpcGroups().includes(clean) && clean !== "Ungrouped") {
      customNpcGroups.push(clean);
      saveNpcGroups();
    }
    saveNpcs();
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function inferNpcGroup(npc) {
    const explicit = String(npc?.group || "").trim();
    if (explicit) return explicit;
    const hay = `${npc?.code || ""} ${npc?.name || ""}`.toLowerCase();
    if (/\b(ganger|gang|thug)\b/.test(hay)) return "Gangs";
    if (/\b(syndicate|yakuza|mafia|triad|vory|enforcer)\b/.test(hay)) return "Syndicate";
    if (/\b(fixer|johnson)\b/.test(hay)) return "Fixers";
    if (/\b(contact|informant|bartender)\b/.test(hay)) return "Contacts";
    if (/\b(red\s*samurai|elite|boss|prime)\b/.test(hay) || Number(npc?.pr || 0) >= 6) return "Bosses";
    if (/\b(corp|sec|swat|knight\s*errant|htr|spider|wageslave|guard)\b/.test(hay)) return "CorpSec";
    return "Ungrouped";
  }

  function inferNpcCategory(npc) {
    const explicit = String(npc?.category || "").trim();
    if (explicit) return explicit;
    const plane = inferPlane(npc);
    if (plane === "matrix") return "Matrix";
    if (plane === "astral") return "Magic";
    const hay = `${npc?.name || ""} ${npc?.notes || ""}`.toLowerCase();
    if (/\b(rigger|drone|vehicle)\b/.test(hay)) return "Rigger";
    if (/\b(face|fixer|johnson|negotiator|social)\b/.test(hay)) return "Social";
    return "Combat";
  }

  function restoreNpcSearchFocus(caretPos) {
    if (typeof document === "undefined" || typeof requestAnimationFrame !== "function") return;
    requestAnimationFrame(() => {
      const inp = document.getElementById("swn-npc-search-input");
      if (inp && typeof inp.focus === "function") {
        inp.focus();
        const pos = typeof caretPos === "number" ? caretPos : String(inp.value || "").length;
        try { inp.setSelectionRange?.(pos, pos); } catch (_) {}
      }
    });
  }

  function setNpcFilter(kind, val) {
    let caretPos = null;
    if (kind === "q") {
      if (typeof document !== "undefined") {
        const inp = document.getElementById("swn-npc-search-input");
        if (inp && typeof inp.selectionStart === "number") caretPos = inp.selectionStart;
      }
      npcSearchQuery = String(val || "");
    } else if (kind === "group") {
      npcGroupFilter = String(val || "ALL");
    } else if (kind === "category") {
      npcCategoryFilter = String(val || "ALL");
    } else if (kind === "sort") {
      npcSortBy = String(val || "default");
    }
    if (window.AppStore?.update) window.AppStore.update(() => {});
    if (kind === "q") restoreNpcSearchFocus(caretPos);
  }

  function setNpcSort(mode) {
    const allowed = ["default", "pr_asc", "pr_desc", "name_asc", "pool_desc", "init_desc"];
    npcSortBy = allowed.includes(mode) ? mode : "default";
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function resetNpcFilters() {
    npcSearchQuery = "";
    npcGroupFilter = "ALL";
    npcCategoryFilter = "ALL";
    npcSortBy = "default";
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function getAllNpcLinkOptions() {
    const out = [];
    customNpcs.forEach((npc, idx) => {
      if (!npc || !npc.name) return;
      out.push({ id: npc.id, name: npc.name, pr: Number(npc.pr || 3), group: npc.group || "Ungrouped", status: npc.status || "alive", isCustom: true, idx });
    });
    getBuiltinNpcs().forEach((npc, idx) => {
      if (!npc || !npc.name) return;
      out.push({ id: npc.id, name: npc.name, pr: Number(npc.pr || 3), group: "SR5 Core", status: npc.status || "alive", isCustom: false, idx });
    });
    return out;
  }

  function findNpcByIdOrName(idOrName) {
    const q = String(idOrName || "").trim();
    if (!q) return null;
    const all = getAllNpcLinkOptions();
    const byId = all.find(x => x.id === q);
    if (byId) return byId;
    const cleanName = q.replace(/\s*\(PR\s*\d+\)\s*$/i, "").trim().toLowerCase();
    return all.find(x => x.name.toLowerCase() === cleanName) || null;
  }

  function spawnNpcById(npcId) {
    const match = findNpcByIdOrName(npcId);
    if (!match) return false;
    if (match.isCustom) spawnCustom(match.idx);
    else spawnBuiltin(match.idx);
    return true;
  }

  function renameCustomNpc(idx, newName) {
    const npc = customNpcs[idx];
    const clean = String(newName || "").trim();
    if (!npc || !clean || clean === npc.name) return;
    const oldName = npc.name;
    npc.name = clean;
    saveNpcs();
    window.SR5EvidenceBoard?.onNpcLibraryChange?.({ type: "rename", id: npc.id, oldName, newName: clean, status: npc.status || "alive" });
    AppStore.update(() => {});
  }

  function setCustomNpcStatus(idx, status) {
    const npc = customNpcs[idx];
    if (!npc) return;
    const clean = ["alive", "kia", "missing"].includes(String(status)) ? String(status) : "alive";
    npc.status = clean;
    saveNpcs();
    window.SR5EvidenceBoard?.onNpcLibraryChange?.({ type: "status", id: npc.id, oldName: npc.name, newName: npc.name, status: clean });
    AppStore.update(() => {});
  }

  function sendNpcToEvidencePoi(isCustom, idx) {
    const npc = isCustom ? customNpcs[idx] : getBuiltinNpcs()[idx];
    if (!npc || !window.SR5EvidenceBoard?.addNode) return;
    window.SR5EvidenceBoard.addNode({
      type: "poi",
      title: npc.name,
      affiliation: npc.group || "Unaligned",
      threatTrust: Number(npc.pr || 3) >= 4 ? "Hostile Threat" : "Suspicious",
      lastSeen: npc.locationName || "Unknown",
      linkedNpc: `${npc.name} (PR ${npc.pr || 3})`,
      linkedNpcId: npc.id,
      linkedNpcSnapshotName: npc.name,
      linkedNpcStatus: npc.status || "alive",
      notes: npc.notes || `Pool ${npc.pool}d6 | Armor ${npc.armor}`,
      revealed: true,
      addedBy: "gm"
    });
    if (window.SR5Toast) window.SR5Toast.success(`Added "${npc.name}" as Person of Interest on Evidence Board.`);
  }

  function spawnAllFilteredCustomNpcs() {
    const list = getFilteredCustomNpcs();
    list.forEach(({ idx }) => spawnCustom(idx));
    if (window.SR5Toast) window.SR5Toast.success(`Spawned ${list.length} filtered NPC(s) into Combat Tracker.`);
  }

  function matchesNpcFilter(npc) {
    const q = npcSearchQuery.trim().toLowerCase();
    const grp = inferNpcGroup(npc);
    const cat = inferNpcCategory(npc);
    if (npcGroupFilter !== "ALL" && grp !== npcGroupFilter) return false;
    if (npcCategoryFilter !== "ALL" && cat !== npcCategoryFilter) return false;
    if (q) {
      const hay = `${npc.name || ""} ${grp} ${cat} ${npc.plane || ""} pr${npc.pr || ""} ${(npc.tags || []).join(" ")} ${npc.notes || ""} ${npc.locationName || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }

  function sortNpcEntries(list) {
    if (npcSortBy === "default") return list;
    const copy = list.slice();
    copy.sort((a, b) => {
      if (npcSortBy === "pr_asc") return (Number(a.npc.pr || 0) - Number(b.npc.pr || 0)) || String(a.npc.name || "").localeCompare(String(b.npc.name || ""));
      if (npcSortBy === "pr_desc") return (Number(b.npc.pr || 0) - Number(a.npc.pr || 0)) || String(a.npc.name || "").localeCompare(String(b.npc.name || ""));
      if (npcSortBy === "name_asc") return String(a.npc.name || "").localeCompare(String(b.npc.name || ""));
      if (npcSortBy === "pool_desc") return (Number(b.npc.pool || 0) - Number(a.npc.pool || 0)) || (Number(b.npc.pr || 0) - Number(a.npc.pr || 0));
      if (npcSortBy === "init_desc") return (Number(b.npc.initScore || 0) - Number(a.npc.initScore || 0)) || (Number(b.npc.pr || 0) - Number(a.npc.pr || 0));
      return 0;
    });
    return copy;
  }

  function getFilteredCustomNpcs() {
    return sortNpcEntries(
      customNpcs
        .map((npc, idx) => ({ npc, idx }))
        .filter(({ npc }) => matchesNpcFilter(npc))
    );
  }

  function getFilteredBuiltinNpcs() {
    return sortNpcEntries(
      getBuiltinNpcs()
        .map((npc, idx) => ({ npc, idx }))
        .filter(({ npc }) => matchesNpcFilter(npc))
    );
  }

  function resolveDbWeaponEntry(rawName, defaultPool) {
    const clean = String(rawName || "").trim();
    if (!clean) return null;
    const reg = window.SR5Registry;
    const allWeps = reg?.getCollection?.("weapons", "weapons") || [];
    const low = clean.toLowerCase();
    const exact = reg?.getByName?.("weapons", "weapons", clean)
      || allWeps.find(w => String(w?.name || "").toLowerCase() === low)
      || allWeps.find(w => String(w?.name || "").toLowerCase().includes(low));
    const p = Number(defaultPool || 10);
    if (!exact) {
      return { name: clean, pool: p, dv: "8P", ap: -1, mode: "SA", ammoMax: 15, ammoCur: 15 };
    }
    const isMelee = String(exact.type || "").toLowerCase() === "melee" || (!exact.mode && !exact.ammo);
    const ammoRaw = String(exact.ammo || "");
    const ammoNum = isMelee ? 0 : (parseInt(ammoRaw, 10) || 15);
    const dvFmt = window.fmtXmlText ? window.fmtXmlText(exact.damage || "8P") : String(exact.damage || "8P");
    return {
      name: exact.name,
      pool: p,
      dv: dvFmt,
      ap: exact.ap ?? 0,
      mode: isMelee ? (exact.reach ? `Reach ${exact.reach}` : "Melee") : String(exact.mode || "SA"),
      ammoMax: ammoNum,
      ammoCur: ammoNum
    };
  }

  function resolveNpcWeapons(npc) {
    if (Array.isArray(npc?.weapons) && npc.weapons.length > 0) return npc.weapons;
    const notes = String(npc?.notes || "");
    const pool = Number(npc?.pool || 10);
    const knownTokens = [
      "Ares Alpha", "Ingram Smartgun X", "FN HAR", "Ares Predator V", "Ares Predator",
      "Browning Ultra-Power", "Defiance T-250", "Stun Baton", "Katana", "Combat Knife", "Knife"
    ];
    const found = [];
    for (const tok of knownTokens) {
      if (new RegExp(tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(notes)) {
        const lookupName = tok === "Ares Predator" ? "Ares Predator V" : (tok === "Knife" ? "Combat Knife" : tok);
        if (!found.some(w => w.name.toLowerCase() === lookupName.toLowerCase())) {
          const resolved = resolveDbWeaponEntry(lookupName, found.length === 0 ? pool : Math.max(6, pool - 1));
          if (resolved) found.push(resolved);
        }
      }
    }
    if (found.length > 0) return found;
    if (/smartlinked assault rifle/i.test(notes)) {
      return [
        resolveDbWeaponEntry("Ares Alpha", pool),
        resolveDbWeaponEntry("Katana", Math.max(8, pool - 1))
      ].filter(Boolean);
    }
    return [];
  }

  function addDraftWeaponFromInput() {
    const inp = document.getElementById("swn-npc-draft-wep-input");
    const name = String(inp?.value || "").trim();
    if (!name) return;
    draftNpc.weapons = Array.isArray(draftNpc.weapons) ? draftNpc.weapons : [];
    const entry = resolveDbWeaponEntry(name, draftNpc.pool || 10);
    if (entry) draftNpc.weapons.push(entry);
    if (inp) inp.value = "";
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function removeDraftWeapon(wIdx) {
    if (!Array.isArray(draftNpc.weapons)) return;
    draftNpc.weapons.splice(wIdx, 1);
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function addWeaponToCustomNpc(npcIdx) {
    const npc = customNpcs[npcIdx];
    if (!npc) return;
    const inp = document.getElementById(`swn-cnpc-wep-inp-${npcIdx}`);
    const name = String(inp?.value || "").trim();
    if (!name) return;
    npc.weapons = Array.isArray(npc.weapons) ? npc.weapons : [];
    const entry = resolveDbWeaponEntry(name, npc.pool || 10);
    if (entry) npc.weapons.push(entry);
    saveNpcs();
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function removeWeaponFromCustomNpc(npcIdx, wIdx) {
    const npc = customNpcs[npcIdx];
    if (!npc || !Array.isArray(npc.weapons)) return;
    npc.weapons.splice(wIdx, 1);
    saveNpcs();
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function addDraftGearFromInput() {
    const inp = document.getElementById("swn-npc-draft-gear-input");
    const name = String(inp?.value || "").trim();
    if (!name) return;
    draftNpc.gear = Array.isArray(draftNpc.gear) ? draftNpc.gear : [];
    if (!draftNpc.gear.includes(name)) draftNpc.gear.push(name);
    if (inp) inp.value = "";
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function removeDraftGear(gIdx) {
    if (!Array.isArray(draftNpc.gear)) return;
    draftNpc.gear.splice(gIdx, 1);
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function addGearToCustomNpc(npcIdx) {
    const npc = customNpcs[npcIdx];
    if (!npc) return;
    const inp = document.getElementById(`swn-cnpc-gear-inp-${npcIdx}`);
    const name = String(inp?.value || "").trim();
    if (!name) return;
    npc.gear = Array.isArray(npc.gear) ? npc.gear : [];
    if (!npc.gear.includes(name)) npc.gear.push(name);
    saveNpcs();
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function removeGearFromCustomNpc(npcIdx, gIdx) {
    const npc = customNpcs[npcIdx];
    if (!npc || !Array.isArray(npc.gear)) return;
    npc.gear.splice(gIdx, 1);
    saveNpcs();
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function addCustomNpc() {
    const nm = (draftNpc.name || "").trim() || `Custom NPC (PR ${draftNpc.pr})`;
    const tags = String(draftNpc.tagsStr || "").split(",").map(t => t.trim().replace(/^#/, "")).filter(Boolean);
    const locs = window.SR5GMLocationBuilder?.getLocations?.() || [];
    const linkedLoc = locs.find(l => l.id === draftNpc.locationId) || null;
    customNpcs.unshift({
      id: "cnpc_" + Date.now(),
      pr: Math.max(1, Math.min(6, draftNpc.pr || 3)),
      name: nm,
      group: String(draftNpc.group || "CorpSec").trim() || "Ungrouped",
      category: String(draftNpc.category || "Combat").trim() || "Combat",
      tags,
      locationId: linkedLoc ? linkedLoc.id : "",
      locationName: linkedLoc ? linkedLoc.name : "",
      plane: draftNpc.plane || "meatspace",
      initScore: Math.max(1, draftNpc.initScore || 12),
      baseInit: `Avg ${draftNpc.initScore || 12}`,
      pool: Math.max(1, draftNpc.pool || 10),
      armor: Math.max(0, draftNpc.armor ?? 12),
      maxPhys: Math.max(0, draftNpc.maxPhys ?? 10),
      maxStun: 10,
      isGrunt: Boolean(draftNpc.isGrunt),
      weapons: Array.isArray(draftNpc.weapons) ? JSON.parse(JSON.stringify(draftNpc.weapons)) : [],
      gear: Array.isArray(draftNpc.gear) ? draftNpc.gear.slice() : [],
      notes: (draftNpc.notes || "").trim()
    });
    draftNpc.name = "";
    draftNpc.notes = "";
    draftNpc.tagsStr = "";
    draftNpc.weapons = [];
    draftNpc.gear = [];
    saveNpcs();
    AppStore.update(() => {});
  }

  function deleteCustomNpc(idx) {
    if (idx >= 0 && idx < customNpcs.length) {
      const removed = customNpcs[idx];
      customNpcs.splice(idx, 1);
      saveNpcs();
      if (removed) {
        window.SR5EvidenceBoard?.onNpcLibraryChange?.({ type: "delete", id: removed.id, oldName: removed.name, newName: removed.name, status: "deleted" });
      }
      AppStore.update(() => {});
    }
  }

  function spawnBuiltin(idx) {
    const npc = getBuiltinNpcs()[idx];
    if (npc && window.SR5GMOverwatch?.spawnNpcEntry) {
      window.SR5GMOverwatch.spawnNpcEntry({ ...npc, weapons: resolveNpcWeapons(npc) });
      if (window.SR5Toast) window.SR5Toast.success(`Spawned "${npc.name}" into GM Combat Tracker.`);
    }
  }

  function spawnCustom(idx) {
    const npc = customNpcs[idx];
    if (npc && window.SR5GMOverwatch?.spawnNpcEntry) {
      const gearSuffix = Array.isArray(npc.gear) && npc.gear.length > 0 ? `Gear: ${npc.gear.join(", ")}` : "";
      const mergedNotes = [npc.notes || "", gearSuffix].filter(Boolean).join(" | ");
      window.SR5GMOverwatch.spawnNpcEntry({ ...npc, notes: mergedNotes, weapons: resolveNpcWeapons(npc) });
      if (window.SR5Toast) window.SR5Toast.success(`Spawned "${npc.name}" into GM Combat Tracker.`);
    }
  }

  function exportNpcJson() {
    const payload = { format: "SixthWorldNexus.NpcLibrary.v1", exportedAt: new Date().toISOString(), npcs: customNpcs };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_npc_library.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importNpcJson(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(String(ev.target.result || "{}"));
        if (Array.isArray(data.npcs)) {
          data.npcs.forEach(n => { if (n && n.name) customNpcs.unshift({ ...n, id: "cnpc_" + Date.now() + Math.random() }); });
        } else if (data.character && data.character.metatype) {
          const c = window.SR5Schema ? window.SR5Schema.migrateCharacterState(data.character) : data.character;
          const sh = window.SR5Calculator.compute(c);
          const ini = sh.derived.initiative.score + (sh.derived.initiative.dice * 3);
          customNpcs.unshift({
            id: "cnpc_" + Date.now(),
            pr: 4,
            name: c.name || "Imported Character NPC",
            plane: "meatspace",
            initScore: ini,
            baseInit: sh.derived.initiative.display,
            pool: sh.computedWeapons[0]?.dicePool || 12,
            armor: sh.derived.armor.total ?? 12,
            maxPhys: sh.derived.monitors.maxPhysical ?? 10,
            maxStun: sh.derived.monitors.maxStun ?? 10,
            isGrunt: false,
            notes: `Imported ${sh.metatypeName} | ${sh.talentName}`
          });
        }
        saveNpcs();
        AppStore.update(() => {});
      } catch (err) {
        alert("Could not import NPC JSON: " + err.message);
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  function renderNpcLibrary() {
    const allDbWeps = window.SR5Registry?.getCollection?.("weapons", "weapons") || [];
    const allDbGear = [
      ...(window.SR5Registry?.getCollection?.("armor", "armors") || []),
      ...(window.SR5Registry?.getCollection?.("gear", "gears") || [])
    ];
    const cardHtml = (npc, idx, isCustom) => {
      const weps = resolveNpcWeapons(npc);
      return `
      <div class="md-card-inner p-3.5 flex flex-col justify-between gap-2.5 text-xs">
        <div class="space-y-1">
          <div class="flex items-start justify-between gap-2">
            <div class="font-bold text-sm">${esc(npc.name)}</div>
            <span class="md-badge-secondary px-2 py-0.5 mono font-bold shrink-0">PR ${npc.pr || 3} | ${esc(npc.plane || 'meatspace')}</span>
          </div>
          <div class="mono" style="color: var(--md-primary);">
            Init <b>${npc.initScore}</b> (${esc(npc.baseInit || '--')}) | Pool <b>${npc.pool}d6</b> | Armor <b style="color: var(--md-tertiary);">${npc.armor}</b> | CM ${npc.maxPhys}
          </div>
          ${(npc.group || npc.category || npc.locationName || (npc.tags && npc.tags.length)) ? `
            <div class="flex flex-wrap gap-1 mono text-[10px]">
              ${npc.group ? `<span class="md-badge-primary px-1.5 py-0">${esc(npc.group)}</span>` : ""}
              ${npc.category ? `<span class="md-badge-secondary px-1.5 py-0">${esc(npc.category)}</span>` : ""}
              ${npc.locationName ? `<span class="md-badge-tertiary px-1.5 py-0">@ ${esc(npc.locationName)}</span>` : ""}
              ${(npc.tags || []).map(t => `<span class="opacity-80">#${esc(t)}</span>`).join(" ")}
            </div>
          ` : ""}
          ${weps.length ? `
            <div class="flex flex-wrap gap-1 mono text-[10px] pt-0.5">
              ${weps.map((w, wIdx) => `
                <span class="md-card px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                  <b>${esc(w.name)}</b> <span style="color:var(--md-error);">${esc(w.dv)}</span> AP${esc(w.ap)}${w.ammoMax ? ` (${w.ammoMax})` : ""}
                  ${isCustom ? `<button type="button" onclick="SR5GMPro.removeWeaponFromCustomNpc(${idx}, ${wIdx})" class="opacity-70 hover:opacity-100 font-bold" aria-label="Remove weapon">&times;</button>` : ""}
                </span>
              `).join("")}
            </div>
          ` : ""}
          ${Array.isArray(npc.gear) && npc.gear.length > 0 ? `
            <div class="flex flex-wrap gap-1 mono text-[10px] pt-0.5">
              ${npc.gear.map((g, gIdx) => `
                <span class="md-badge-secondary px-1.5 py-0 rounded inline-flex items-center gap-1">
                  <span>${esc(g)}</span>
                  ${isCustom ? `<button type="button" onclick="SR5GMPro.removeGearFromCustomNpc(${idx}, ${gIdx})" class="opacity-70 hover:opacity-100 font-bold" aria-label="Remove gear">&times;</button>` : ""}
                </span>
              `).join("")}
            </div>
          ` : ""}
          ${isCustom ? `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-0.5">
              <div class="flex gap-1">
                <input id="swn-cnpc-wep-inp-${idx}" list="swn-npc-weapons-datalist" type="text" placeholder="+ SR5 weapon..." class="md-input flex-1 min-w-0 py-0.5 px-1.5 text-[10px]" />
                <button type="button" onclick="SR5GMPro.addWeaponToCustomNpc(${idx})" class="md-btn-outlined py-0 px-1.5 text-[10px] shrink-0">+Wep</button>
              </div>
              <div class="flex gap-1">
                <input id="swn-cnpc-gear-inp-${idx}" list="swn-npc-gear-datalist" type="text" placeholder="+ SR5 gear/armor..." class="md-input flex-1 min-w-0 py-0.5 px-1.5 text-[10px]" />
                <button type="button" onclick="SR5GMPro.addGearToCustomNpc(${idx})" class="md-btn-outlined py-0 px-1.5 text-[10px] shrink-0">+Gear</button>
              </div>
            </div>
          ` : ""}
          ${npc.notes ? `<div class="md-body-sm">${esc(npc.notes)}</div>` : ''}
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t md-divider">
          ${isCustom ? `
            <div class="flex flex-wrap items-center gap-1">
              <select onchange="SR5GMPro.assignNpcGroup(${idx}, this.value)" class="md-select py-0.5 px-1.5 text-[10px] mono" aria-label="NPC Group">
                ${getAllNpcGroups().map(g => `<option value="${esc(g)}" ${(npc.group || "Ungrouped") === g ? "selected" : ""}>${esc(g)}</option>`).join("")}
              </select>
              <select onchange="SR5GMPro.setCustomNpcStatus(${idx}, this.value)" class="md-select py-0.5 px-1.5 text-[10px] mono" aria-label="NPC Status">
                <option value="alive" ${(npc.status || "alive") === "alive" ? "selected" : ""}>Alive</option>
                <option value="kia" ${npc.status === "kia" ? "selected" : ""}>KIA / Dead</option>
                <option value="missing" ${npc.status === "missing" ? "selected" : ""}>Missing</option>
              </select>
            </div>
          ` : `<span class="md-body-sm mono">${npc.isGrunt ? 'Grunt (1 Track)' : 'Prime / Lieutenant (2 Tracks)'}</span>`}
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="SR5GMPro.sendNpcToEvidencePoi(${isCustom ? 'true' : 'false'}, ${idx})" class="md-btn-outlined py-1 px-2 text-[11px]" title="Add as Person of Interest on Evidence Board">+ POI</button>
            <button type="button" onclick="SR5GMPro.cloneNpc(${isCustom ? 'true' : 'false'}, ${idx})" class="md-btn-outlined py-1 px-2 text-[11px]">Clone</button>
            ${isCustom ? `<button aria-label="Remove" type="button" onclick="SR5GMPro.deleteCustomNpc(${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>` : ''}
            <button type="button" onclick="SR5GMPro.${isCustom ? 'spawnCustom' : 'spawnBuiltin'}(${idx})" class="md-btn-filled py-1 px-3">+ Spawn</button>
          </div>
        </div>
      </div>
    `;
    };

    return `
      <div class="space-y-5">
        <section class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span class="md-overline">SR5 Opposition Statblocks (PR 1-6)</span>
              <h2 class="md-headline">NPC Library &amp; Character-to-NPC Import</h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <label class="md-btn-tonal py-1.5 px-3 cursor-pointer">
                <span>Import NPC / Runner (.json)</span>
                <input type="file" accept=".json" onchange="SR5GMPro.importNpcJson(this)" class="hidden" />
              </label>
              <button type="button" onclick="SR5GMPro.exportNpcJson()" class="md-btn-outlined py-1.5 px-3">Export Custom NPCs (.json)</button>
            </div>
          </div>

          <!-- ADD CUSTOM NPC FORM -->
          <div class="md-card-inner p-4 space-y-3 text-xs">
            <div class="gm-npc-form">
              <div class="min-w-0">
                <label class="md-overline block mb-1">NPC Name</label>
                <input type="text" value="${esc(draftNpc.name)}" oninput="SR5GMPro.setDraft('name', this.value)" placeholder="e.g. Lone Star Detective" class="md-input w-full py-1.5" />
              </div>
              <div>
                <label class="md-overline block mb-1">PR (1-6)</label>
                <input type="number" min="1" max="6" value="${draftNpc.pr}" oninput="SR5GMPro.setDraft('pr', this.value)" class="md-input w-full py-1.5 text-center mono font-bold" />
              </div>
              <div>
                <label class="md-overline block mb-1">Plane</label>
                <select onchange="SR5GMPro.setDraft('plane', this.value)" class="md-select w-full py-1.5 text-xs">
                  <option value="meatspace" ${draftNpc.plane === 'meatspace' ? 'selected' : ''}>Meatspace</option>
                  <option value="matrix" ${draftNpc.plane === 'matrix' ? 'selected' : ''}>Matrix</option>
                  <option value="astral" ${draftNpc.plane === 'astral' ? 'selected' : ''}>Astral</option>
                </select>
              </div>
              <div class="min-w-0">
                <label class="md-overline block mb-1">Init / Pool</label>
                <div class="flex gap-1 min-w-0">
                  <input type="number" value="${draftNpc.initScore}" oninput="SR5GMPro.setDraft('initScore', this.value)" class="md-input flex-1 min-w-0 py-1.5 px-1 text-center mono font-bold" title="Init" />
                  <input type="number" value="${draftNpc.pool}" oninput="SR5GMPro.setDraft('pool', this.value)" class="md-input flex-1 min-w-0 py-1.5 px-1 text-center mono font-bold" title="Dice Pool" />
                </div>
              </div>
              <div class="min-w-0">
                <label class="md-overline block mb-1">Armor / CM</label>
                <div class="flex gap-1 min-w-0">
                  <input type="number" value="${draftNpc.armor}" oninput="SR5GMPro.setDraft('armor', this.value)" class="md-input flex-1 min-w-0 py-1.5 px-1 text-center mono font-bold" title="Armor" />
                  <input type="number" value="${draftNpc.maxPhys}" oninput="SR5GMPro.setDraft('maxPhys', this.value)" class="md-input flex-1 min-w-0 py-1.5 px-1 text-center mono font-bold" title="Condition Monitor" />
                </div>
              </div>
              <div class="flex gap-1.5 min-w-0 items-end">
                <div class="flex-1 min-w-0">
                  <label class="md-overline block mb-1">Notes</label>
                  <input type="text" value="${esc(draftNpc.notes)}" oninput="SR5GMPro.setDraft('notes', this.value)" placeholder="Weapons / Gear notes..." class="md-input w-full py-1.5" />
                </div>
                <button type="button" onclick="SR5GMPro.addCustomNpc()" class="md-btn-filled py-1.5 px-3 shrink-0">+ Save</button>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t md-divider">
              <div>
                <label class="md-overline block mb-1">Group (pick or type new)</label>
                <input list="swn-npc-group-list" type="text" value="${esc(draftNpc.group || 'CorpSec')}" oninput="SR5GMPro.setDraft('group', this.value)" placeholder="e.g. Renraku Strike Team" class="md-input w-full py-1 text-xs" />
                <datalist id="swn-npc-group-list">
                  ${getAllNpcGroups().map(g => `<option value="${esc(g)}"></option>`).join("")}
                </datalist>
              </div>
              <div>
                <label class="md-overline block mb-1">Category</label>
                <select onchange="SR5GMPro.setDraft('category', this.value)" class="md-select w-full py-1 text-xs">
                  ${["Combat", "Matrix", "Magic", "Social", "Rigger"].map(cat => `<option value="${cat}" ${(draftNpc.category || "Combat") === cat ? "selected" : ""}>${cat}</option>`).join("")}
                </select>
              </div>
              <div>
                <label class="md-overline block mb-1">Tags (comma-separated)</label>
                <input type="text" value="${esc(draftNpc.tagsStr || "")}" oninput="SR5GMPro.setDraft('tagsStr', this.value)" placeholder="e.g. htr, sniper, ke" class="md-input w-full py-1 text-xs" />
              </div>
              <div>
                <label class="md-overline block mb-1">Linked Location</label>
                <select onchange="SR5GMPro.setDraft('locationId', this.value)" class="md-select w-full py-1 text-xs">
                  <option value="">None</option>
                  ${(window.SR5GMLocationBuilder?.getLocations?.() || []).map(l => `<option value="${esc(l.id)}" ${draftNpc.locationId === l.id ? "selected" : ""}>${esc(l.name)}</option>`).join("")}
                </select>
              </div>
            </div>

            <!-- SR5 DB WEAPONS & GEAR PICKER FOR NEW NPC -->
            <div class="pt-2 border-t md-divider grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div class="space-y-1.5">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="md-overline text-[10px]">Weapons (SR5 DB):</span>
                  <input id="swn-npc-draft-wep-input" list="swn-npc-weapons-datalist" type="text" placeholder="Search SR5 weapons (e.g. Ares Alpha, Katana)..." class="md-input flex-1 min-w-[160px] py-1 px-2 text-xs" />
                  <button type="button" onclick="SR5GMPro.addDraftWeaponFromInput()" class="md-btn-tonal py-1 px-2.5 text-xs">+ Weapon</button>
                </div>
                <datalist id="swn-npc-weapons-datalist">
                  ${allDbWeps.map(w => `<option value="${esc(w.name)}"></option>`).join("")}
                </datalist>
                ${Array.isArray(draftNpc.weapons) && draftNpc.weapons.length > 0 ? `
                  <div class="flex flex-wrap gap-1.5 mono text-[11px]">
                    ${draftNpc.weapons.map((w, wi) => `
                      <span class="md-card px-2 py-0.5 rounded inline-flex items-center gap-1.5">
                        <b>${esc(w.name)}</b> <span style="color:var(--md-error);">${esc(w.dv)}</span> AP ${esc(w.ap)}${w.ammoMax ? ` (${w.ammoMax})` : ""}
                        <button type="button" onclick="SR5GMPro.removeDraftWeapon(${wi})" class="opacity-70 hover:opacity-100 font-bold" aria-label="Remove weapon">&times;</button>
                      </span>
                    `).join("")}
                  </div>
                ` : ""}
              </div>

              <div class="space-y-1.5">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="md-overline text-[10px]">Gear &amp; Armor (SR5 DB):</span>
                  <input id="swn-npc-draft-gear-input" list="swn-npc-gear-datalist" type="text" placeholder="Search SR5 gear/armor (e.g. Armor Jacket, Medkit)..." class="md-input flex-1 min-w-[160px] py-1 px-2 text-xs" />
                  <button type="button" onclick="SR5GMPro.addDraftGearFromInput()" class="md-btn-tonal py-1 px-2.5 text-xs">+ Gear</button>
                </div>
                <datalist id="swn-npc-gear-datalist">
                  ${allDbGear.map(g => `<option value="${esc(g.name)}"></option>`).join("")}
                </datalist>
                ${Array.isArray(draftNpc.gear) && draftNpc.gear.length > 0 ? `
                  <div class="flex flex-wrap gap-1.5 mono text-[11px]">
                    ${draftNpc.gear.map((g, gi) => `
                      <span class="md-badge-secondary px-2 py-0.5 rounded inline-flex items-center gap-1.5">
                        <span>${esc(g)}</span>
                        <button type="button" onclick="SR5GMPro.removeDraftGear(${gi})" class="opacity-70 hover:opacity-100 font-bold" aria-label="Remove gear">&times;</button>
                      </span>
                    `).join("")}
                  </div>
                ` : ""}
              </div>
            </div>
          </div>

          <!-- NPC GROUP / CATEGORY / TAG FILTER, SORT, + NEW GROUP & BULK ACTIONS -->
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap items-center gap-1.5">
              <input id="swn-npc-search-input" type="text" value="${esc(npcSearchQuery)}" oninput="SR5GMPro.setNpcFilter('q', this.value)" placeholder="Filter NPCs by name, #tag, location..." class="md-input py-1 px-2.5 text-xs w-52" />
              <select onchange="SR5GMPro.setNpcFilter('group', this.value)" class="md-select py-1 px-2 text-xs" aria-label="Filter NPC Group">
                <option value="ALL" ${npcGroupFilter === "ALL" ? "selected" : ""}>All Groups</option>
                ${getAllNpcGroups().map(g => `<option value="${esc(g)}" ${npcGroupFilter === g ? "selected" : ""}>${esc(g)}</option>`).join("")}
              </select>
              <select onchange="SR5GMPro.setNpcFilter('category', this.value)" class="md-select py-1 px-2 text-xs" aria-label="Filter NPC Category">
                <option value="ALL" ${npcCategoryFilter === "ALL" ? "selected" : ""}>All Categories</option>
                ${["Combat", "Matrix", "Magic", "Social", "Rigger"].map(cat => `<option value="${cat}" ${npcCategoryFilter === cat ? "selected" : ""}>${cat}</option>`).join("")}
              </select>
              <select onchange="SR5GMPro.setNpcSort(this.value)" class="md-select py-1 px-2 text-xs" aria-label="Sort NPCs">
                <option value="default" ${npcSortBy === "default" ? "selected" : ""}>Sort: Default</option>
                <option value="pr_asc" ${npcSortBy === "pr_asc" ? "selected" : ""}>PR (Low &rarr; High)</option>
                <option value="pr_desc" ${npcSortBy === "pr_desc" ? "selected" : ""}>PR (High &rarr; Low)</option>
                <option value="name_asc" ${npcSortBy === "name_asc" ? "selected" : ""}>Name (A &rarr; Z)</option>
                <option value="pool_desc" ${npcSortBy === "pool_desc" ? "selected" : ""}>Dice Pool (High &rarr; Low)</option>
                <option value="init_desc" ${npcSortBy === "init_desc" ? "selected" : ""}>Initiative (High &rarr; Low)</option>
              </select>
              ${(npcSearchQuery || npcGroupFilter !== "ALL" || npcCategoryFilter !== "ALL" || npcSortBy !== "default") ? `<button type="button" onclick="SR5GMPro.resetNpcFilters()" class="md-btn-outlined py-1 px-2 text-xs">Reset</button>` : ""}
              <div class="inline-flex items-center gap-1">
                <input id="swn-npc-new-group-input" type="text" placeholder="New group name..." class="md-input py-1 px-2 text-xs w-36" />
                <button type="button" onclick="SR5GMPro.addNpcGroupFromInput()" class="md-btn-outlined py-1 px-2 text-xs">+ New Group</button>
              </div>
            </div>
            ${customNpcs.length > 0 ? `<button type="button" onclick="SR5GMPro.spawnAllFilteredCustomNpcs()" class="md-btn-tonal py-1 px-3 text-xs">Bulk Spawn Filtered</button>` : ""}
          </div>

          ${customNpcs.length > 0 ? (() => {
            const filtered = getFilteredCustomNpcs();
            return `
            <div class="space-y-2">
              <span class="md-overline block">Saved Custom &amp; Imported NPCs (${filtered.length} / ${customNpcs.length})</span>
              ${filtered.length > 0 ? `
                <div class="gm-grid-4">
                  ${filtered.map(({ npc, idx }) => cardHtml(npc, idx, true)).join("")}
                </div>
              ` : '<div class="md-body-sm py-2">No saved custom NPCs match the active filter.</div>'}
            </div>
          `;
          })() : ''}

          ${(() => {
            const allBuiltins = getBuiltinNpcs();
            const filteredBuiltins = getFilteredBuiltinNpcs();
            return `
            <div class="space-y-2">
              <span class="md-overline block">SR5 Core Professional Rating Templates (PR 1–6) (${filteredBuiltins.length} / ${allBuiltins.length})</span>
              ${filteredBuiltins.length > 0 ? `
                <div class="gm-grid-4">
                  ${filteredBuiltins.map(({ npc, idx }) => cardHtml(npc, idx, false)).join("")}
                </div>
              ` : '<div class="md-body-sm py-2">No SR5 core templates match the active filter.</div>'}
            </div>
          `;
          })()}
        </section>
      </div>
    `;
  }

  return {
    inferPlane,
    computeThreatGuideline,
    renderTriPlane,
    renderTeamAudit,
    renderNpcLibrary,
    setDraft,
    addCustomNpc,
    deleteCustomNpc,
    spawnBuiltin,
    spawnCustom,
    spawnNpcById,
    getAllNpcLinkOptions,
    findNpcByIdOrName,
    renameCustomNpc,
    setCustomNpcStatus,
    exportNpcJson,
    importNpcJson,
    modRosterVital,
    modRosterEdge,
    openRosterRunner,
    cloneNpc,
    setAuditOppTier,
    setAuditPlannedBonus,
    syncAuditFromRunPlanner,
    estimateOpposedWinPct,
    setNpcFilter,
    setNpcSort,
    resetNpcFilters,
    addNpcGroup,
    addNpcGroupFromInput,
    assignNpcGroup,
    getAllNpcGroups,
    addDraftWeaponFromInput,
    removeDraftWeapon,
    addWeaponToCustomNpc,
    removeWeaponFromCustomNpc,
    addDraftGearFromInput,
    removeDraftGear,
    addGearToCustomNpc,
    removeGearFromCustomNpc,
    resolveNpcWeapons,
    sendNpcToEvidencePoi,
    spawnAllFilteredCustomNpcs
  };
})();
