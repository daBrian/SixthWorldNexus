/**
 * SIXTH WORLD NEXUS UI - FAS 2B (2.8): BIOMONITOR, COMBAT IMPLANTS & LIVE ELEMENTAL STATUSES (SR5 pp. 170-171)
 * - Biomonitor, Pain Editor, Adrenaline Pump & Trauma Damper
 * - Live statusbrytare för Electricity, Acid (-1 Armor/turn), On Fire, Nauseated, Stunned, Blinded & Prone
 * - Auto-tickar Acid/Fire-påminnelser när GM stegar till Next Turn
 * 100% Offline (file:///), zero external dependencies.
 */
window.SR5BiomonitorStatus = (function() {
  let isExpanded = true;

  const STATUS_DEFS = {
    electricity: { id: "electricity", label: "Electricity", actionPen: -1, initPen: -5, note: "-1 all actions, -5 Initiative (SR5 p. 170)" },
    acid:        { id: "acid",        label: "Acid",        actionPen: 0,  initPen: 0,  note: "-1 Armor per Combat Turn until washed off (SR5 p. 170)" },
    onFire:      { id: "onFire",      label: "On Fire",     actionPen: 0,  initPen: 0,  note: "Ongoing Fire DV + catch-fire check each Combat Turn (SR5 p. 171)" },
    nauseated:   { id: "nauseated",   label: "Nauseated",   actionPen: -2, initPen: 0,  note: "-2 all actions; must spend Complex Action if vomiting" },
    stunned:     { id: "stunned",     label: "Stunned",     actionPen: -2, initPen: 0,  note: "-2 all actions; disoriented" },
    blinded:     { id: "blinded",     label: "Blinded",     actionPen: 0,  initPen: 0,  visualPen: -6, note: "-6 visual perception / blind fire penalty" },
    prone:       { id: "prone",       label: "Prone",       actionPen: 0,  initPen: 0,  meleePen: -2, rangedDefPen: -1, note: "-2 melee attacks; -1 ranged defense (+2 ranged defense at >20m)" }
  };

  function togglePanel() {
    isExpanded = !isExpanded;
    window.AppStore?.update(() => {});
  }

  function togglePainEditorOverride() {
    window.AppStore?.update(st => {
      const cur = st.painEditorOverride === true ? true : (st.painEditorOverride === false ? false : null);
      if (cur === null) st.painEditorOverride = true;
      else if (cur === true) st.painEditorOverride = false;
      else st.painEditorOverride = null;
    });
  }

  function toggleActivePainDamping() {
    window.AppStore?.update(st => {
      st.activePainDamping = !st.activePainDamping;
    });
  }

  function toggleToxinAlert() {
    window.AppStore?.update(st => {
      st.toxinAlert = !st.toxinAlert;
    });
  }

  function toggleStatus(statusId) {
    if (!STATUS_DEFS[statusId]) return;
    window.AppStore?.update(st => {
      st.combatStatuses = st.combatStatuses || {};
      const next = !st.combatStatuses[statusId];
      st.combatStatuses[statusId] = next;
      if (statusId === "acid") {
        st.combatStatuses.acidTurns = next ? Math.max(1, Number(st.combatStatuses.acidTurns || 0)) : 0;
      }
      if (statusId === "onFire") {
        st.combatStatuses.fireTurns = next ? Math.max(1, Number(st.combatStatuses.fireTurns || 0)) : 0;
      }
    });
  }

  function washOffAcid() {
    window.AppStore?.update(st => {
      st.combatStatuses = st.combatStatuses || {};
      st.combatStatuses.acid = false;
      st.combatStatuses.acidTurns = 0;
    });
  }

  function extinguishFire() {
    window.AppStore?.update(st => {
      st.combatStatuses = st.combatStatuses || {};
      st.combatStatuses.onFire = false;
      st.combatStatuses.fireTurns = 0;
    });
  }

  /**
   * Beräknar sammanlagda live-modifierare från aktiva elementära och taktiska statusar.
   */
  function evaluateStatusModifiers(state) {
    const cs = state?.combatStatuses || {};
    let allActionPenalty = 0;
    let initPenalty = 0;
    let visualPenalty = 0;
    let meleePenalty = 0;
    let rangedDefPenalty = 0;
    const activeStatuses = [];

    for (const def of Object.values(STATUS_DEFS)) {
      if (!cs[def.id]) continue;
      activeStatuses.push(def.id);
      allActionPenalty += Number(def.actionPen || 0);
      initPenalty += Number(def.initPen || 0);
      visualPenalty += Number(def.visualPen || 0);
      meleePenalty += Number(def.meleePen || 0);
      rangedDefPenalty += Number(def.rangedDefPen || 0);
    }

    const armorLoss = cs.acid ? Math.max(1, Number(cs.acidTurns || 1)) : 0;
    return {
      allActionPenalty,
      initPenalty,
      armorLoss,
      visualPenalty,
      meleePenalty,
      rangedDefPenalty,
      activeStatuses
    };
  }

  /**
   * Tickar Acid (-1 Armor/runda) och Fire-påminnelser på GM Next Turn.
   */
  function onCombatTurnAdvance(targetState) {
    const alerts = [];
    const applyTick = (st) => {
      if (!st || !st.combatStatuses) return;
      if (st.combatStatuses.acid) {
        st.combatStatuses.acidTurns = Math.max(1, Number(st.combatStatuses.acidTurns || 1)) + 1;
        alerts.push(`Acid burn active: Armor degraded by -${st.combatStatuses.acidTurns} total (wash off to stop).`);
      }
      if (st.combatStatuses.onFire) {
        st.combatStatuses.fireTurns = Math.max(1, Number(st.combatStatuses.fireTurns || 1)) + 1;
        alerts.push(`On Fire (Turn ${st.combatStatuses.fireTurns}): Apply ongoing Fire DV & Armor + Fire Resistance check.`);
      }
    };

    if (targetState) {
      applyTick(targetState);
    } else if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(applyTick);
    }
    return alerts;
  }

  function renderPanel(state, sheet) {
    const st = state || {};
    const d = (sheet && sheet.derived) || {};
    const bio = d.biomonitor || {};
    const mods = evaluateStatusModifiers(st);
    const hasBio = Boolean(
      bio.hasAny ||
      bio.hasBiomonitor ||
      bio.hasPainEditor ||
      bio.hasAdrenalinePump ||
      Number(bio.traumaDamperRating || 0) > 0
    );

    const physDmg = Number(st.damage?.physical ?? 0) || 0;
    const stunDmg = Number(st.damage?.stun ?? 0) || 0;
    const maxPhys = Number(d.monitors?.maxPhysical ?? 10);
    const maxStun = Number(d.monitors?.maxStun ?? 10);
    const rawWound = Number(bio.rawWoundPenalty ?? d.woundPenalty ?? 0) || 0;
    const effectiveWound = Number(d.woundPenalty ?? 0) || 0;
    const toxinAlert = Boolean(bio.hasBiomonitor && st.toxinAlert);
    const criticalVital = Boolean(bio.hasBiomonitor && (physDmg >= maxPhys || stunDmg >= maxStun || toxinAlert));
    const maskerName = bio.hasPainEditor ? "Pain Editor" : "Adrenaline Pump";
    const cs = st.combatStatuses || {};
    const baseArmor = Number(d.armor?.total ?? 0);
    const effArmor = Math.max(0, baseArmor - mods.armorLoss);

    const cards = [];
    if (bio.hasBiomonitor) {
      cards.push(`
        <div class="md-card-high p-2.5 rounded-xl" title="Biomonitor broadcasts vital signs and toxin/damage alerts">
          <div class="md-overline text-[10px]">Biomonitor</div>
          <div class="text-sm font-bold mt-0.5">${criticalVital ? "ALERT" : "Installed"}</div>
          <div class="md-body-sm mt-0.5">Phys ${physDmg}/${maxPhys} | Stun ${stunDmg}/${maxStun}</div>
        </div>
      `);
    }
    if (bio.hasPainEditor || bio.hasAdrenalinePump) {
      cards.push(`
        <div class="md-card-high p-2.5 rounded-xl" title="${maskerName} suppresses wound modifiers across all Play Sheet dice pools while active">
          <div class="md-overline text-[10px]">${maskerName}</div>
          <div class="text-sm font-bold mt-0.5" style="color: var(--md-primary);">${bio.painEditorActive ? "ACTIVE (0 Wound)" : "Standby"}</div>
          <div class="md-body-sm mt-0.5">Raw Wound: ${rawWound}d6${bio.override !== null ? " (Manual)" : ""}</div>
        </div>
      `);
    }
    if (Number(bio.traumaDamperRating || 0) > 0) {
      const tdOn = Boolean(bio.activePainDamping);
      const tdAmt = Number(bio.traumaDampedAmount || 0);
      cards.push(`
        <div class="md-card-high p-2.5 rounded-xl" title="Trauma Damper (SR5 p.460 / Chrome Flesh p.117): Passive -1S, or toggle Active Damping to reduce Wound Modifier by up to Rating at the cost of -Limits &amp; -REA.">
          <div class="flex items-center justify-between gap-1.5">
            <div class="md-overline text-[10px]">Trauma Damper</div>
            <button type="button" onclick="SR5BiomonitorStatus.toggleActivePainDamping()" class="md-chip py-0 px-2 text-[10px] ${tdOn ? 'selected' : ''}" style="height:20px;">
              ${tdOn ? `Damping (-${tdAmt} Lim/REA)` : 'Damp Pain'}
            </button>
          </div>
          <div class="text-sm font-bold mt-0.5" style="color: var(--md-tertiary);">Rating ${bio.traumaDamperRating} (-${bio.traumaDamperRating}S)</div>
          <div class="md-body-sm mt-0.5">${tdOn ? `Active: +${tdAmt} Wound / -${tdAmt} Limits &amp; REA` : 'Passive (-1S) | Click to damp pain'}</div>
        </div>
      `);
    }

    const gridCols = cards.length === 1 ? "grid-cols-1" : (cards.length === 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-3");

    return `
      <div class="pt-3 mt-3 border-t md-divider space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onclick="SR5BiomonitorStatus.togglePanel()" title="Expand or collapse vitals and elemental combat statuses" class="flex items-center gap-2.5 text-left bg-transparent border-0 cursor-pointer py-0.5 px-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0 self-center">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">${hasBio ? "Biomonitor, Implants &amp; Elemental Statuses" : "Elemental &amp; Combat Statuses"}</span>
              <div class="text-sm font-bold leading-snug">Active Vitals, Armor Degradation &amp; Conditions</div>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-1.5 mono text-xs shrink-0">
            ${mods.allActionPenalty < 0 ? `<span class="md-badge-error px-2 py-0.5 font-semibold">Status ${mods.allActionPenalty}d6</span>` : ""}
            ${mods.armorLoss > 0 ? `<span class="md-badge-error px-2 py-0.5 font-semibold">Armor -${mods.armorLoss} (${effArmor})</span>` : ""}
            ${(bio.hasPainEditor || bio.hasAdrenalinePump) ? `<span class="${bio.painEditorActive ? "md-badge-tertiary" : "md-badge-secondary"} px-2 py-0.5 font-semibold">Wound: ${effectiveWound}d6</span>` : ""}
            ${bio.hasBiomonitor ? `<span class="${criticalVital ? "md-badge-error" : "md-badge-primary"} px-2.5 py-0.5 font-bold">${criticalVital ? "ALERT" : "STABLE"}</span>` : ""}
          </div>
        </div>

        ${isExpanded ? `
          <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
            ${cards.length ? `<div class="grid ${gridCols} gap-2">${cards.join("")}</div>` : ""}

            <div class="space-y-2 ${cards.length ? "pt-2 border-t md-divider" : ""}">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="md-overline">Live Elemental &amp; Condition Toggles</span>
                <div class="flex items-center gap-1.5">
                  ${cs.acid ? `<button type="button" onclick="SR5BiomonitorStatus.washOffAcid()" class="md-btn-outlined py-0.5 px-2 text-[11px]">Wash Off Acid</button>` : ""}
                  ${cs.onFire ? `<button type="button" onclick="SR5BiomonitorStatus.extinguishFire()" class="md-btn-outlined py-0.5 px-2 text-[11px]">Extinguish Fire</button>` : ""}
                </div>
              </div>
              <div class="flex flex-wrap gap-1.5">
                ${Object.values(STATUS_DEFS).map(def => `
                  <button type="button"
                          onclick="SR5BiomonitorStatus.toggleStatus('${def.id}')"
                          title="${def.note}"
                          class="md-chip py-1 px-2.5 text-xs ${cs[def.id] ? "selected" : ""}">
                    ${cs[def.id] ? "&#10003; " : ""}${def.label}${def.id === "acid" && cs.acid ? ` (-${mods.armorLoss} Arm)` : ""}
                  </button>
                `).join("")}
              </div>
              ${mods.activeStatuses.length > 0 ? `
                <div class="md-card-high p-2.5 rounded-xl flex flex-wrap items-center justify-between gap-2">
                  <span>Live Penalties: <b>Actions ${mods.allActionPenalty}d6</b> | <b>Init ${mods.initPenalty}</b> | <b>Armor ${effArmor}</b> (${mods.armorLoss > 0 ? `-${mods.armorLoss} Acid` : "Intact"})</span>
                  ${mods.visualPenalty < 0 ? `<span class="md-badge-error px-1.5 py-0.5 text-[10px]">Visual ${mods.visualPenalty}d6</span>` : ""}
                </div>
              ` : ""}
            </div>

            ${(bio.hasPainEditor || bio.hasAdrenalinePump || bio.hasBiomonitor) ? `
              <div class="flex flex-wrap items-center gap-2 pt-2 border-t md-divider">
                ${(bio.hasPainEditor || bio.hasAdrenalinePump) ? `
                  <button type="button"
                          onclick="SR5BiomonitorStatus.togglePainEditorOverride()"
                          title="Cycle ${maskerName} state (Auto -> ON -> OFF) - recalculates all pools live"
                          class="md-chip py-1 px-2.5 text-xs ${bio.painEditorActive ? "selected" : ""}">
                    ${maskerName}: ${bio.override === null ? (bio.painEditorActive ? "Auto (ON)" : "Auto (OFF)") : (bio.override ? "ON" : "OFF")}
                  </button>
                ` : ""}
                ${bio.hasBiomonitor ? `
                  <button type="button"
                          onclick="SR5BiomonitorStatus.toggleToxinAlert()"
                          title="Toggle a live biomonitor toxin or vital alert flag"
                          class="md-chip py-1 px-2.5 text-xs ${toxinAlert ? "selected" : ""}">
                    Toxin / Vital Alert: ${toxinAlert ? "TRIGGERED" : "Clear"}
                  </button>
                ` : ""}
              </div>
            ` : ""}

            ${criticalVital ? `
              <div class="md-badge-error px-3 py-2 rounded-xl font-semibold">
                Biomonitor Warning: ${toxinAlert ? "Toxin/vital alert active. " : ""}${physDmg >= maxPhys ? "Physical track full/overflow. " : ""}${stunDmg >= maxStun ? "Stun track full (overflow to Physical). " : ""}
              </div>
            ` : ""}
          </div>
        ` : ""}
      </div>
    `;
  }

  // Koppla Acid, Electricity, Nauseated, Stunned, Prone & Blinded direkt på SR5Calculator.compute (utan att röra engine/core/)
  if (window.SR5Calculator && typeof window.SR5Calculator.compute === "function" && !window.SR5Calculator.__swnAcidWrapped) {
    const origCompute = window.SR5Calculator.compute.bind(window.SR5Calculator);
    window.SR5Calculator.compute = function(st, ...rest) {
      const sheet = origCompute(st, ...rest);
      const mods = evaluateStatusModifiers(st);
      if (!sheet || !sheet.derived) return sheet;

      // 1. Acid: -1 Armor per Combat Turn på både Armor och Soak
      if (mods.armorLoss > 0) {
        if (sheet.derived.armor && typeof sheet.derived.armor.total === "number") {
          const appliedLoss = Math.min(sheet.derived.armor.total, mods.armorLoss);
          sheet.derived.armor.total = Math.max(0, sheet.derived.armor.total - appliedLoss);
          if (typeof sheet.derived.soakPool === "number") {
            sheet.derived.soakPool = Math.max(0, sheet.derived.soakPool - appliedLoss);
          }
        } else if (typeof sheet.derived.soakPool === "number") {
          sheet.derived.soakPool = Math.max(0, sheet.derived.soakPool - mods.armorLoss);
        }
      }

      // 2. Electricity / Nauseated / Stunned / Prone: Defense & Full Defense
      const defDelta = Number(mods.allActionPenalty || 0) + Number(mods.rangedDefPenalty || 0);
      if (defDelta !== 0) {
        if (typeof sheet.derived.defensePool === "number") {
          sheet.derived.defensePool = Math.max(0, sheet.derived.defensePool + defDelta);
        }
        if (typeof sheet.derived.fullDefensePool === "number") {
          sheet.derived.fullDefensePool = Math.max(0, sheet.derived.fullDefensePool + defDelta);
        }
      }

      // 3. Electricity (-5 Initiative)
      if (mods.initPenalty !== 0 && sheet.derived.initiative && typeof sheet.derived.initiative.score === "number") {
        const nextScore = Math.max(1, sheet.derived.initiative.score + mods.initPenalty);
        const dice = Number(sheet.derived.initiative.dice || 1);
        sheet.derived.initiative.score = nextScore;
        sheet.derived.initiative.display = `${nextScore} + ${dice}d6`;
        if (sheet.derived.initiatives && typeof sheet.derived.initiatives.physical === "string") {
          sheet.derived.initiatives.physical = `${nextScore} + ${dice}d6`;
        }
      }

      // 4. Vapenpooler (allActionPenalty + Prone -2 på närstrid)
      if ((mods.allActionPenalty !== 0 || mods.meleePenalty !== 0) && Array.isArray(sheet.computedWeapons)) {
        for (const w of sheet.computedWeapons) {
          if (!w || typeof w.dicePool !== "number") continue;
          const isMelee = String(w.type || "").toLowerCase() === "melee" || (!w.mode && Number(w.ammoLoaded || 0) === 0 && String(w.ammoCapacity || "—") === "—");
          const wDelta = mods.allActionPenalty + (isMelee ? mods.meleePenalty : 0);
          if (wDelta !== 0) w.dicePool = Math.max(0, w.dicePool + wDelta);
        }
      }

      // 5. Färdighetspooler (allActionPenalty + Blinded -6 på Perception)
      if ((mods.allActionPenalty !== 0 || mods.visualPenalty !== 0) && Array.isArray(sheet.computedSkills)) {
        for (const sk of sheet.computedSkills) {
          if (!sk || typeof sk.pool !== "number") continue;
          const isPerc = /^perception$/i.test(String(sk.name || sk.skill || "").trim());
          const sDelta = mods.allActionPenalty + (isPerc ? mods.visualPenalty : 0);
          if (sDelta !== 0) sk.pool = Math.max(0, sk.pool + sDelta);
        }
      }

      // 6. Besvärjelser (allActionPenalty)
      if (mods.allActionPenalty !== 0 && Array.isArray(sheet.magic?.spells)) {
        for (const sp of sheet.magic.spells) {
          if (sp && typeof sp.dicePool === "number") {
            sp.dicePool = Math.max(0, sp.dicePool + mods.allActionPenalty);
          }
        }
      }

      sheet.derived.activeStatusMods = mods;
      return sheet;
    };
    window.SR5Calculator.__swnAcidWrapped = true;
  }

  return {
    STATUS_DEFS,
    renderPanel,
    togglePanel,
    togglePainEditorOverride,
    toggleActivePainDamping,
    toggleToxinAlert,
    toggleStatus,
    washOffAcid,
    extinguishFire,
    evaluateStatusModifiers,
    onCombatTurnAdvance
  };
})();
