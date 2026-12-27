/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: MARTIAL ARTS, WEAPON SYNERGY & CALLED SHOTS (SR5 + RUN & GUN)
 * 100% Offline (file:///), zero external dependencies.
 * - Maps each Martial Arts style strictly to its allowed SR5 skills/weapons (ranged & melee).
 * - Links styles & learned techniques bidirectionally between Martial Arts cards and standard weapon cards.
 * - Separates general SR5/R&G Called Shots (no MA required) from MA-technique-gated Called Shots.
 * - Upgrades Martial Arts cards with full weapon-card controls (Melee Positioning / Ranged Firing & Recoil / Grouped Called Shots / M3 tooltips).
 */
window.SR5MartialCalledShots = (function() {
  let isExpanded = false;
  const weaponShotMap = {};
  const weaponGroupMap = {};
  const martialShotMap = {};
  const martialGroupMap = {};
  const martialActiveWeaponMap = {};
  const collapsedWeapons = new Set();
  const collapsedMartial = new Set();
  const weaponHitZoneMap = {};
  const openHitMapWeapons = new Set();

  // --------------------------------------------------------------------------
  // FAS 2B (2.7): INTERAKTIV CALLED SHOTS HIT-ZONE MAP (RUN & GUN pp. 110-118)
  // --------------------------------------------------------------------------
  const HIT_ZONES = {
    head: { id: "head", label: "Head / Jaw", poolMod: -4, dvShift: "Base DV (Trauma)", apShift: "Base AP", effects: ["Nauseated", "Stunned"], ref: "R&G p. 114" },
    neck: { id: "neck", label: "Neck / Throat", poolMod: -8, dvShift: "+2 DV (Artery)", apShift: "Bypass Torso", effects: ["Stunned", "Silence"], ref: "R&G p. 114" },
    vitals: { id: "vitals", label: "Torso / Vitals", poolMod: -4, dvShift: "+2 DV", apShift: "Base AP", effects: ["High Trauma"], ref: "SR5 p. 195" },
    arm: { id: "arm", label: "Shoulder / Arm", poolMod: -4, dvShift: "Base DV", apShift: "Base AP", effects: ["-2 Arm Actions"], ref: "R&G p. 114" },
    hand: { id: "hand", label: "Hand / Wrist", poolMod: -4, dvShift: "Base DV", apShift: "Base AP", effects: ["Disarmed", "-2 Hand"], ref: "R&G p. 115" },
    blast_out_of_hands: { id: "blast_out_of_hands", label: "Blast Out of Hands", poolMod: -4, dvShift: "No DV (Drop Test)", apShift: "N/A", effects: ["Disarmed"], ref: "R&G p. 111" },
    knee: { id: "knee", label: "Knee / Leg", poolMod: -4, dvShift: "Base DV", apShift: "Base AP", effects: ["Reduced Move", "Knockdown Risk"], ref: "R&G p. 117" }
  };

  function resolveHitZone(zoneId, weapon, ammoType) {
    const z = HIT_ZONES[zoneId] || HIT_ZONES.vitals;
    const ammo = String(ammoType || weapon?.ammoType || "Regular");
    const ammoLow = ammo.toLowerCase();
    const effects = z.effects.slice();
    let dvShift = z.dvShift;
    let apShift = z.apShift;

    if (ammoLow.includes("apds")) {
      apShift = `${z.apShift} (-4 AP APDS)`;
    } else if (ammoLow.includes("stick") || ammoLow.includes("shock")) {
      dvShift = `${z.dvShift} (Stun Elec)`;
      apShift = "-5 AP (Stick-n-Shock)";
      if (!effects.includes("Electricity")) effects.push("Electricity");
    } else if (ammoLow.includes("flechette")) {
      dvShift = `${z.dvShift} (+2 DV Flechette)`;
      apShift = "+5 AP (Flechette)";
    } else if (ammoLow.includes("gel")) {
      dvShift = `${z.dvShift} (Stun)`;
      apShift = "+1 AP (Gel)";
      if (!effects.includes("Knockdown Risk")) effects.push("Knockdown Risk");
    } else if (ammoLow.includes("explosive")) {
      dvShift = `${z.dvShift} (+1 DV Explosive)`;
      apShift = "-1 AP (Explosive)";
    }

    const basePool = Number(weapon?.dicePool || 0);
    return {
      id: z.id,
      label: z.label,
      poolMod: z.poolMod,
      effectivePool: Math.max(0, basePool + z.poolMod),
      dvShift,
      apShift,
      effects,
      ammoType: ammo,
      ref: z.ref
    };
  }

  function selectHitZone(weaponIdx, zoneId) {
    weaponHitZoneMap[ck(`w_${weaponIdx}`)] = zoneId;
    rerender();
  }

  function toggleHitMap(weaponIdx) {
    const k = ck(`w_${weaponIdx}`);
    if (openHitMapWeapons.has(k)) openHitMapWeapons.delete(k);
    else openHitMapWeapons.add(k);
    rerender();
  }

  function renderHitZoneMap(weapon, ammoType, selectedZoneId, weaponIdx) {
    const activeId = selectedZoneId || weaponHitZoneMap[ck(`w_${weaponIdx ?? 0}`)] || "vitals";
    const resolved = resolveHitZone(activeId, weapon, ammoType);
    const wIdx = Number.isInteger(weaponIdx) ? weaponIdx : 0;
    const zoneStyle = (id) => activeId === id
      ? 'fill="var(--md-primary-container, #2e3440)" stroke="var(--md-primary, #90caf9)" stroke-width="2"'
      : 'fill="transparent" stroke="currentColor" stroke-width="1.4"';

    return `
      <div class="md-card-high p-3 rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-3 items-center text-xs mono">
        <div class="flex justify-center">
          <svg viewBox="0 0 180 230" width="150" height="192" role="img" aria-label="Called Shot Tactical Hit Map" style="color: var(--md-on-surface-variant);">
            <circle data-hit-zone="head" cx="90" cy="28" r="16" ${zoneStyle("head")} style="cursor:pointer" onclick="SR5MartialCalledShots.selectHitZone(${wIdx}, 'head')"><title>Head / Jaw (-4)</title></circle>
            <rect data-hit-zone="neck" x="81" y="45" width="18" height="10" rx="3" ${zoneStyle("neck")} style="cursor:pointer" onclick="SR5MartialCalledShots.selectHitZone(${wIdx}, 'neck')"><title>Neck / Throat (-8)</title></rect>
            <rect data-hit-zone="vitals" x="64" y="57" width="52" height="62" rx="8" ${zoneStyle("vitals")} style="cursor:pointer" onclick="SR5MartialCalledShots.selectHitZone(${wIdx}, 'vitals')"><title>Torso / Vitals (-4, +2 DV)</title></rect>
            <rect data-hit-zone="arm" x="38" y="60" width="22" height="52" rx="6" ${zoneStyle("arm")} style="cursor:pointer" onclick="SR5MartialCalledShots.selectHitZone(${wIdx}, 'arm')"><title>Shoulder / Arm (-4)</title></rect>
            <rect data-hit-zone="hand" x="34" y="114" width="22" height="22" rx="5" ${zoneStyle("hand")} style="cursor:pointer" onclick="SR5MartialCalledShots.selectHitZone(${wIdx}, 'hand')"><title>Hand / Wrist (-4)</title></rect>
            <rect data-hit-zone="blast_out_of_hands" x="122" y="102" width="38" height="24" rx="5" ${zoneStyle("blast_out_of_hands")} style="cursor:pointer" onclick="SR5MartialCalledShots.selectHitZone(${wIdx}, 'blast_out_of_hands')"><title>Blast Out of Hands (-4)</title></rect>
            <rect data-hit-zone="knee" x="66" y="124" width="21" height="84" rx="6" ${zoneStyle("knee")} style="cursor:pointer" onclick="SR5MartialCalledShots.selectHitZone(${wIdx}, 'knee')"><title>Knee / Leg (-4)</title></rect>
            <rect x="93" y="124" width="21" height="84" rx="6" fill="transparent" stroke="currentColor" stroke-width="1.2" opacity="0.6" style="cursor:pointer" onclick="SR5MartialCalledShots.selectHitZone(${wIdx}, 'knee')"/>
          </svg>
        </div>
        <div class="space-y-2">
          <div class="flex flex-wrap gap-1">
            ${Object.values(HIT_ZONES).map(z => `
              <button type="button" onclick="SR5MartialCalledShots.selectHitZone(${wIdx}, '${z.id}')" class="md-chip py-0 px-2 text-[10px] ${activeId === z.id ? "selected" : ""}" style="height:22px;">
                ${esc(z.label)} (${z.poolMod})
              </button>
            `).join("")}
          </div>
          <div class="md-card-inner p-2.5 space-y-1">
            <div class="font-bold" style="color: var(--md-primary);">${esc(resolved.label)} (${resolved.poolMod}d6) &middot; ${esc(resolved.ref)}</div>
            <div>Effective Pool: <b>${resolved.effectivePool}d6</b> | Ammo: <b>${esc(resolved.ammoType)}</b></div>
            <div>DV: <b>${esc(resolved.dvShift)}</b> | AP: <b>${esc(resolved.apShift)}</b></div>
            <div class="flex flex-wrap gap-1 pt-1">
              ${resolved.effects.map(ef => `<span class="md-badge-tertiary px-1.5 py-0.5 text-[10px] font-bold">${esc(ef)}</span>`).join("")}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function ck(key) {
    return `${window.AppStore?.state?.uid || "default"}:${key}`;
  }

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escJs(s) { return window.escJs ? window.escJs(s) : esc(String(s ?? "").replace(/\\\\/g, "\\\\\\\\").replace(/'/g, "\\\\'")); }

  function cleanText(raw) {
    if (!raw) return "";
    if (typeof raw === "string") return raw.trim();
    if (typeof raw === "object") {
      if (typeof raw._val === "string") return raw._val.trim();
      if (typeof raw["#text"] === "string") return raw["#text"].trim();
    }
    return String(raw).trim();
  }

  function rerender() {
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  // --------------------------------------------------------------------------
  // SR5 RUN & GUN STYLE -> ALLOWED SKILLS / WEAPONS MATRIX
  // --------------------------------------------------------------------------
  function getStyleRules() {
    const rows = window.SR5Registry?.getCollection?.("reference_tables", "martialStyleRules", true) || [];
    return rows.map(r => ({
      match: new RegExp(r.pattern, "i"),
      skills: Array.isArray(r.skills) ? r.skills : [],
      allowUnarmed: Boolean(r.allowUnarmed),
      weaponFilter: r.weaponFilterPattern ? new RegExp(r.weaponFilterPattern, "i") : undefined,
      label: r.label || r.name
    }));
  }

  function getStyleRule(maName, maDef) {
    const nm = String(maName || "").trim();
    for (const r of getStyleRules()) {
      if (r.match.test(nm)) return r;
    }
    // Fallback: inspect style name/description if custom/unlisted
    const desc = cleanText(maDef?.description || maDef?.desc || "");
    const blob = `${nm} ${desc}`.toLowerCase();
    const skills = [];
    if (/\bpistol|firearm|gun|rifle|shotgun|shoot/i.test(blob)) skills.push("Pistols", "Automatics", "Longarms");
    if (/\bsword|blade|knife|katana|rapier/i.test(blob)) skills.push("Blades");
    if (/\bclub|staff|baton|stick/i.test(blob)) skills.push("Clubs");
    if (/\bbow|archery/i.test(blob)) skills.push("Archery");
    if (/\bthrow|shuriken|chakram/i.test(blob)) skills.push("Throwing Weapons");
    if (skills.length === 0 || /\bunarmed|punch|kick|grapple|martial/i.test(blob)) {
      skills.push("Unarmed Combat");
    }
    const uniq = [...new Set(skills)];
    return {
      skills: uniq,
      allowUnarmed: uniq.includes("Unarmed Combat"),
      label: uniq.join(" / ")
    };
  }

  function isMeleeWeapon(w) {
    if (!w) return true;
    const t = String(w.type || "").toLowerCase();
    const c = String(w.category || "").toLowerCase();
    const sk = String(w.skillUsed || "").toLowerCase();
    if (t === "melee") return true;
    if (/blades|clubs|unarmed|exotic melee/i.test(sk + " " + c)) return true;
    if (!w.mode && Number(w.ammoLoaded || 0) === 0 && String(w.ammoCapacity || "—") === "—") return true;
    return false;
  }

  function weaponKind(w) {
    if (!w) return "unarmed";
    const sk = String(w.skillUsed || "").toLowerCase();
    const c = String(w.category || "").toLowerCase();
    if (sk.includes("unarmed") || c.includes("unarmed")) return "unarmed";
    return isMeleeWeapon(w) ? "melee" : "ranged";
  }

  function weaponMatchesStyle(w, rule) {
    if (!w || !rule) return false;
    const sk = String(w.skillUsed || "").toLowerCase().trim();
    const cat = String(w.category || "").toLowerCase().trim();
    const nm = String(w.name || "").toLowerCase().trim();

    if (rule.weaponFilter && !rule.weaponFilter.test(nm + " " + cat + " " + sk)) {
      return false;
    }

    const allowed = rule.skills.map(s => s.toLowerCase());
    if (allowed.some(a => sk === a || sk.startsWith(a))) return true;

    // Fallback category match if skillUsed is missing or generic
    if (allowed.includes("blades") && /\bblade|sword|knife|katana|dagger|axe\b/i.test(cat)) return true;
    if (allowed.includes("clubs") && /\bclub|staff|baton|hammer|mace|sap|tonfa\b/i.test(cat)) return true;
    if (allowed.includes("unarmed combat") && /\bunarmed|knuck|glove|claw|spur|cyber.?implant/i.test(cat + " " + nm)) return true;
    if (allowed.includes("pistols") && /pistol|taser|holdout|revolver/i.test(cat)) return true;
    if (allowed.includes("automatics") && /submachine|smg|assault\s*rifle|machine\s*pistol/i.test(cat)) return true;
    if (allowed.includes("longarms") && /shotgun|sniper|sporting\s*rifle|rifle/i.test(cat) && !/assault\s*rifle/i.test(cat)) return true;
    if (allowed.includes("archery") && /bow|crossbow/i.test(cat)) return true;
    if (allowed.includes("throwing weapons") && /throw|grenade|shuriken/i.test(cat)) return true;
    return false;
  }

  function getMatchingStylesForWeapon(w, state) {
    const styles = Array.isArray(state?.martialArts) ? state.martialArts : [];
    const matched = [];
    styles.forEach((ma, mIdx) => {
      if (!ma || !ma.name) return;
      const def = getStyleDef(ma);
      const rule = getStyleRule(ma.name, def);
      if (weaponMatchesStyle(w, rule)) {
        matched.push({
          idx: mIdx,
          name: ma.name,
          rule,
          techniques: Array.isArray(ma.techniques) ? ma.techniques : []
        });
      }
    });
    return matched;
  }

  // --------------------------------------------------------------------------
  // TECHNIQUE DESCRIPTIONS & CALLED SHOT DEFINITIONS (LOADED FROM SR5Registry)
  // --------------------------------------------------------------------------
  function getTechGuidesMap() {
    const rows = window.SR5Registry?.getCollection?.("reference_tables", "martialTechGuides", true) || [];
    const map = {};
    for (const r of rows) map[r.key || String(r.name || "").toLowerCase()] = r.guide || "";
    return map;
  }

  function getCalledShotsList() {
    const rows = window.SR5Registry?.getCollection?.("reference_tables", "calledShots", true) || [];
    return rows.map(r => ({
      ...r,
      id: r.code || r.id,
      requiresMode: r.requiresModePattern ? new RegExp(r.requiresModePattern, "i") : undefined,
      requiresTech: r.requiresTechPattern ? new RegExp(r.requiresTechPattern, "i") : null
    }));
  }

  function getStyleDef(ma) {
    const reg = window.SR5Registry;
    if (!reg || typeof reg.getByName !== "function") return null;
    return (typeof reg.getById === "function" && ma.id ? reg.getById(ma.id) : null) ||
      reg.getByName("martialarts", "martialarts", ma.name || ma.id);
  }

  function getStyleInfo(ma) {
    const def = getStyleDef(ma);
    if (!def) return { def: null, desc: "", src: "Run & Gun" };
    return {
      def,
      desc: cleanText(def.description || def.desc || def.text || ""),
      src: [cleanText(def.source), def.page ? "p." + def.page : ""].filter(Boolean).join(" ") || "Run & Gun"
    };
  }

  function getTechInfo(tName) {
    const reg = window.SR5Registry;
    const def = reg && typeof reg.getByName === "function"
      ? (reg.getByName("martialarts", "techniques", tName) || reg.getByName("martialarts", "technique", tName))
      : null;
    const key = String(tName || "").toLowerCase().trim();
    const regDesc = def ? cleanText(def.description || def.desc || def.text || def.effect || "") : "";
    const guideDesc = getTechGuidesMap()[key] || "";
    const src = def
      ? ([cleanText(def.source), def.page ? "p." + def.page : ""].filter(Boolean).join(" ") || "Run & Gun")
      : "Run & Gun";
    return {
      desc: regDesc || guideDesc || "Martial arts technique (Run & Gun).",
      src
    };
  }

  function getAvailableCalledShots(w, learnedTechs) {
    const kind = weaponKind(w);
    const modeStr = String(w?.mode || "").toUpperCase();
    const techs = Array.isArray(learnedTechs) ? learnedTechs : [];

    return getCalledShotsList().filter(cs => {
      if (!cs.categories.includes(kind)) return false;
      if (cs.requiresMode && !cs.requiresMode.test(modeStr)) return false;
      if (cs.requiresTech) {
        return techs.some(t => cs.requiresTech.test(String(t || "")));
      }
      return true;
    });
  }

  // --------------------------------------------------------------------------
  // ACTIONS / TOGGLES
  // --------------------------------------------------------------------------
  function togglePanel() { isExpanded = !isExpanded; rerender(); }
  function setWeaponShot(idx, shotId) { weaponShotMap[ck(idx)] = String(shotId || "none"); rerender(); }
  function setWeaponShotGroup(idx, grp) {
    weaponGroupMap[ck(idx)] = ["all", "tactical", "body"].includes(grp) ? grp : "all";
    rerender();
  }
  function setMartialShot(mIdx, shotId) { martialShotMap[ck(mIdx)] = String(shotId || "none"); rerender(); }
  function setMartialShotGroup(mIdx, grp) {
    martialGroupMap[ck(mIdx)] = ["all", "tactical", "body"].includes(grp) ? grp : "all";
    rerender();
  }
  function setMartialWeaponChoice(mIdx, choice) {
    martialActiveWeaponMap[ck(mIdx)] = String(choice || "unarmed");
    rerender();
  }
  function toggleWeaponCard(idx) {
    const k = ck(idx);
    if (collapsedWeapons.has(k)) collapsedWeapons.delete(k);
    else collapsedWeapons.add(k);
    rerender();
  }
  function isWeaponCardExpanded(idx) { return !collapsedWeapons.has(ck(idx)); }
  function toggleMartialCard(mIdx) {
    const k = ck(mIdx);
    if (collapsedMartial.has(k)) collapsedMartial.delete(k);
    else collapsedMartial.add(k);
    rerender();
  }

  // --------------------------------------------------------------------------
  // UNARMED VIRTUAL WEAPON CALCULATION FOR MARTIAL ARTS STYLES
  // --------------------------------------------------------------------------
  function buildUnarmedVirtualWeapon(state, sheet, ma) {
    const agi = Number(sheet?.attrs?.AGI?.total ?? 1);
    const str = Number(sheet?.attrs?.STR?.total ?? 1);
    const d = sheet?.derived || {};
    const physLimit = Number(d.limits?.Physical ?? Math.max(1, Math.ceil((str * 2 + agi + 1) / 3)));
    const wound = Number(d.woundPenalty ?? 0);
    const enc = Number(d.armor?.encumbrancePenalty ?? 0);
    const edgeBonus = Number(d.edge?.pushBonus ?? 0);

    const unarmedRating = Number(
      sheet?.skillRatings?.["unarmed combat"] ??
      state?.skills?.["Unarmed Combat"] ??
      state?.skills?.["unarmed combat"] ??
      0
    );

    // Check if character took Unarmed Combat specialization matching this style
    const specText = String(state?.skillSpecs?.["Unarmed Combat"] || "").toLowerCase();
    const styleSpecBonus = (specText && ma?.name && specText.includes(String(ma.name).toLowerCase())) ? 2 : 0;

    const techs = Array.isArray(ma?.techniques) ? ma.techniques : [];
    const hasKick = techs.some(t => /kick/i.test(String(t || "")));
    const dvBonus = hasKick ? 1 : 0;
    const reach = hasKick ? 1 : 0;

    const rawPool = unarmedRating > 0
      ? (agi + unarmedRating + styleSpecBonus + wound + enc + edgeBonus)
      : (agi - 1 + wound + enc + edgeBonus);

    return {
      name: `${ma?.name || "Martial Arts"} (Unarmed${hasKick ? " / Kick" : ""})`,
      type: "Melee",
      category: "Unarmed / Martial Arts",
      skillUsed: "Unarmed Combat",
      damage: `${Math.max(1, str + dvBonus)}S`,
      ap: 0,
      reach,
      accuracy: physLimit,
      dicePool: Math.max(0, rawPool),
      isVirtualUnarmed: true,
      hasKick,
      styleSpecBonus
    };
  }

  // --------------------------------------------------------------------------
  // 1. BADGE / TECHNIQUES SHOWN ON STANDARD WEAPON CARDS
  // --------------------------------------------------------------------------
  function renderWeaponMartialBadge(w, state) {
    const st = state || window.AppStore?.state;
    const matched = getMatchingStylesForWeapon(w, st);
    if (!matched.length) return "";

    return `
      <div class="flex flex-wrap items-center gap-1.5 text-xs mono pt-1">
        <span class="md-overline text-[10px]" data-tip="Learned Martial Arts styles &amp; techniques applicable to this weapon.">Martial Arts</span>
        ${matched.map(m => {
          const tipLines = m.techniques.length
            ? m.techniques.map(tn => `${tn}: ${getTechInfo(tn).desc}`).join(" | ")
            : `Style applies to ${m.rule.label}.`;
          return `
            <span tabindex="0" class="md-badge-tertiary px-2 py-0.5 text-[11px] font-bold" data-tip="${esc(m.name)} (${esc(m.rule.label)}) - ${esc(tipLines)}">
              MA: ${esc(m.name)}
            </span>
            ${m.techniques.map(tn => {
              const info = getTechInfo(tn);
              return `<span tabindex="0" class="md-badge-secondary px-1.5 py-0.5 text-[10px]" data-tip="${esc(tn)}: ${esc(info.desc)}">${esc(tn)}</span>`;
            }).join("")}
          `;
        }).join("")}
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 2. SHARED GROUPED CALLED SHOT BAR (FOR BOTH WEAPON CARDS & MARTIAL ARTS CARDS)
  // --------------------------------------------------------------------------
  function renderShotBarInternal(w, scopeKey, grp, curId, learnedTechs, onGroupFn, onShotFn) {
    const basePool = Number(w?.dicePool || 0);
    const hasSfp = Number(window.AppStore?.sheet?.derived?.calledShotBasePenalty ?? -4) === -2;
    const effMod = (m) => hasSfp ? Math.trunc(Number(m || 0) / 2) : Number(m || 0);
    const allAvail = getAvailableCalledShots(w, learnedTechs);
    const shot = allAvail.find(s => s.id === curId) || null;
    const netPool = shot ? Math.max(0, basePool + effMod(shot.poolMod)) : basePool;

    const showTactical = grp === "all" || grp === "tactical";
    const showBody = grp === "all" || grp === "body";

    const tacticalStd = showTactical ? allAvail.filter(s => s.group === "tactical" && !s.requiresTech) : [];
    const tacticalMA = showTactical ? allAvail.filter(s => s.group === "tactical" && Boolean(s.requiresTech)) : [];
    const bodyShots = showBody ? allAvail.filter(s => s.group === "body") : [];

    const renderOpts = (list) => list.map(cs => {
      const p = Math.max(0, basePool + cs.poolMod);
      return `<option value="${cs.id}" ${shot && shot.id === cs.id ? "selected" : ""}>${esc(cs.name)} (${cs.poolMod} &rarr; ${p}d6)</option>`;
    }).join("");

    return `
      <div class="w-full pt-2 mt-1 border-t md-divider space-y-1.5 text-xs mono">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="ps-shot-row">
            <span class="md-overline" data-tip="SR5 Core &amp; Run &amp; Gun Called Shots (Free Action). Includes general shots plus unlocked Martial Arts techniques.">Called Shot</span> ${hasSfp ? `<span tabindex="0" class="md-badge-tertiary px-1.5 py-0.5 text-[10px] font-semibold" data-tip="Strive For Perfection (Assassin's Primer): Halves Called Shot dice pool penalties.">&frac12; Pen</span>` : ""}
            <select onchange="${onGroupFn}(${scopeKey}, this.value)" data-tip="Filter Called Shots by category" class="md-select py-1 text-xs mono">
              <option value="all" ${grp === "all" ? "selected" : ""}>All Groups</option>
              <option value="tactical" ${grp === "tactical" ? "selected" : ""}>Tactical</option>
              <option value="body" ${grp === "body" ? "selected" : ""}>Body Parts</option>
            </select>
            <select onchange="${onShotFn}(${scopeKey}, this.value)" data-tip="Select a Called Shot to calculate modified dice pool and combat effect" class="md-select ps-shot-select py-1 text-xs mono">
              <option value="none" ${!shot ? "selected" : ""}>Standard Attack (${basePool}d6)</option>
              ${tacticalMA.length ? `<optgroup label="Martial Arts Techniques">${renderOpts(tacticalMA)}</optgroup>` : ""}
              ${tacticalStd.length ? `<optgroup label="Tactical &amp; Effects (No MA Req.)">${renderOpts(tacticalStd)}</optgroup>` : ""}
              ${bodyShots.length ? `<optgroup label="Body Locations (Run &amp; Gun)">${renderOpts(bodyShots)}</optgroup>` : ""}
            </select>
            ${shot ? `<span tabindex="0" class="md-body-sm" data-tip="${esc(shot.summary)}">${esc(shot.dvMod)} | ${esc(shot.armorMod)}</span>` : ""}
          </div>
          ${shot ? `
            <span tabindex="0" class="md-badge-primary px-2.5 py-0.5 font-bold shrink-0" data-tip="${esc(shot.summary)}">${esc(shot.name)}: ${netPool} DICE</span>
          ` : ""}
        </div>
        ${shot ? `<div class="md-body-sm">${esc(shot.summary)}</div>` : ""}
      </div>
    `;
  }

  function renderWeaponCardShotBar(w, idx, state) {
    const st = state || window.AppStore?.state;
    const k = ck(idx);
    const grp = weaponGroupMap[k] || "all";
    const curId = weaponShotMap[k] || "none";
    const matchedStyles = getMatchingStylesForWeapon(w, st);
    const learnedTechs = matchedStyles.flatMap(m => m.techniques || []);
    return renderShotBarInternal(
      w,
      idx,
      grp,
      curId,
      learnedTechs,
      "SR5MartialCalledShots.setWeaponShotGroup",
      "SR5MartialCalledShots.setWeaponShot"
    ) + `
      <div class="pt-1.5">
        <button type="button" onclick="SR5MartialCalledShots.toggleHitMap(${idx})" class="md-chip py-0 px-2.5 text-[11px] ${openHitMapWeapons.has(ck(`w_${idx}`)) ? "selected" : ""}" style="height:24px;">
          ${openHitMapWeapons.has(ck(`w_${idx}`)) ? "Hide Hit-Zone Map" : "Tactical Hit-Zone Map (SVG)"}
        </button>
        ${openHitMapWeapons.has(ck(`w_${idx}`)) ? `<div class="mt-2">${renderHitZoneMap(w, w.ammoType, weaponHitZoneMap[ck(`w_${idx}`)], idx)}</div>` : ""}
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 3. UPGRADED MARTIAL ARTS CARDS (FULL WEAPON-CARD PARITY FOR MELEE & RANGED)
  // --------------------------------------------------------------------------
  function renderMartialWeaponCards(state, sheet) {
    const styles = Array.isArray(state?.martialArts) ? state.martialArts : [];
    if (!styles.length) return "";

    const ownedWeapons = Array.isArray(sheet?.computedWeapons) ? sheet.computedWeapons : [];
    const ammoTypes = Object.keys(window.SR5EquipmentMechanics?.AMMO_MODIFIERS || {});

    return `
      <div class="space-y-3">
        ${styles.map((ma, mIdx) => {
          const isCardOpen = !collapsedMartial.has(ck(mIdx));
          const stInfo = getStyleInfo(ma);
          const rule = getStyleRule(ma.name, stInfo.def);
          const techs = Array.isArray(ma.techniques) ? ma.techniques : [];

          // Find owned weapons that genuinely match this style's SR5 rules
          const matchingWeapons = ownedWeapons
            .map((w, wIdx) => ({ w, wIdx }))
            .filter(({ w }) => weaponMatchesStyle(w, rule));

          // Build selectable weapon options for this style card
          const options = [];
          if (rule.allowUnarmed || matchingWeapons.length === 0) {
            options.push({ key: "unarmed", label: "Unarmed Strike", weapon: buildUnarmedVirtualWeapon(state, sheet, ma), weaponIdx: null });
          }
          matchingWeapons.forEach(({ w, wIdx }) => {
            options.push({ key: `wpn_${wIdx}`, label: `${w.name} [${w.skillUsed || w.category || w.type}]`, weapon: w, weaponIdx: wIdx });
          });

          const savedChoice = martialActiveWeaponMap[ck(mIdx)];
          const chosen = options.find(o => o.key === savedChoice) || (matchingWeapons.length > 0 && !rule.allowUnarmed ? options[0] : options[0]);
          const activeW = chosen.weapon;
          const isActiveMelee = isMeleeWeapon(activeW);
          const catLabel = String(activeW.category || activeW.type || rule.label);
          const safeCat = escJs(catLabel);

          const mGrp = martialGroupMap[ck(mIdx)] || "all";
          const mShotId = martialShotMap[ck(mIdx)] || "none";
          const mCardKey = `ma_${mIdx}`;

          return `
            <div class="md-card-inner p-4 space-y-3">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <div class="text-sm font-semibold flex flex-wrap items-center gap-2">
                    <button type="button" onclick="SR5MartialCalledShots.toggleMartialCard(${mIdx})" class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isCardOpen ? "v" : ">"}</button>
                    <span>${esc(ma.name)}</span>
                    <span class="md-badge-secondary px-2 py-0.5 text-xs" data-tip="Active combat skill used by the selected weapon/form">${esc(activeW.skillUsed)}</span>
                    ${rule.skills.filter(sk => sk.toLowerCase() !== String(activeW.skillUsed || "").toLowerCase()).map(sk => `<span class="md-badge-tertiary px-2 py-0.5 text-xs mono" data-tip="Allowed skill for ${esc(ma.name)}">${esc(sk)}</span>`).join("")}
                  </div>
                  <div tabindex="0" class="text-xs mono mt-1.5" style="color: var(--md-on-surface-variant);" data-tip="DV = Base Damage Value | AP = Armor Penetration${isActiveMelee ? ' | Reach = Melee reach advantage' : ' | Mode = Firing modes | RC = Recoil Compensation'}">
                    DV <b style="color: var(--md-error);">${esc(activeW.damage)}</b> | AP <b style="color: var(--md-tertiary);">${esc(activeW.ap)}</b>${isActiveMelee ? ` | Reach <b>${activeW.reach ?? 0}</b>` : ` | Mode <b>${esc(activeW.mode || "SA")}</b> | RC <b>${activeW.rc ?? 0}</b>`} | <span class="md-body-sm">${esc(stInfo.src)}</span>
                  </div>
                </div>
                <div tabindex="0" class="md-badge-primary px-3.5 py-2 text-right mono shrink-0" data-tip="Attack Dice Pool (${esc(activeW.skillUsed)}): Roll ${activeW.dicePool}d6. Max kept hits capped at Limit ${activeW.accuracy} unless spending Edge.">
                  <div class="text-[11px] uppercase font-semibold opacity-90">Pick Up</div>
                  <div class="text-base font-bold">${activeW.dicePool} DICE</div>
                  <div class="text-xs opacity-90">Limit ${activeW.accuracy}</div>
                </div>
              </div>

              ${isCardOpen ? `
                ${options.length > 1 ? `
                  <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t md-divider text-xs mono">
                    <span class="md-overline" data-tip="Switch between compatible owned weapons (melee or ranged) for this Martial Arts style">Active Style Weapon</span>
                    <select onchange="SR5MartialCalledShots.setMartialWeaponChoice(${mIdx}, this.value)" class="md-select py-1 text-xs mono flex-1 min-w-[180px]">
                      ${options.map(o => `<option value="${esc(o.key)}" ${o.key === chosen.key ? "selected" : ""}>${esc(o.label)} (${o.weapon.dicePool}d6)</option>`).join("")}
                    </select>
                  </div>
                ` : (!rule.allowUnarmed && matchingWeapons.length === 0 ? `
                  <div class="md-body-sm mono">No owned ${esc(rule.label)} weapon equipped - showing base unarmed fallback.</div>
                ` : "")}

                ${stInfo.desc ? `<div class="md-body-sm leading-relaxed">${esc(stInfo.desc)}</div>` : ""}

                ${techs.length ? `
                  <div class="space-y-1.5 pt-2 border-t md-divider text-xs">
                    ${techs.map(tName => {
                      const tInfo = getTechInfo(tName);
                      return `
                        <div>
                          <span class="font-semibold mono" style="color: var(--md-primary);" data-tip="${esc(tInfo.src)}">${esc(tName)}</span>
                          <span class="md-body-sm ml-1.5">${esc(tInfo.desc)}</span>
                        </div>
                      `;
                    }).join("")}
                  </div>
                ` : ""}

                ${matchingWeapons.length ? `
                  <div class="text-xs mono" style="color: var(--md-primary);">
                    &rarr; Compatible Owned Weapons: ${esc(matchingWeapons.map(({ w }) => `${w.name} [${w.skillUsed || w.category || w.type}]`).join(", "))}
                  </div>
                ` : ""}

                ${!isActiveMelee && chosen.weaponIdx !== null ? `
                  ${activeW.rangeDisplay ? `<div class="md-body-sm mono">${esc(activeW.rangeDisplay)}</div>` : ""}
                  <div class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t md-divider">
                    <select onchange="if (window.SR5AmmoRecoil) { SR5AmmoRecoil.bindCategoryAmmo(${chosen.weaponIdx}, '${safeCat}', this.value); } else { SR5OmniBuilder.setWeaponAmmo(${chosen.weaponIdx}, this.value); }" class="md-select py-1 text-xs">
                      ${ammoTypes.map(a => `<option value="${esc(a)}" ${activeW.ammoType === a ? "selected" : ""}>${esc(a)} [${esc(catLabel)}]</option>`).join("")}
                    </select>
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="md-body-sm mono mr-1"><b>${activeW.ammoLoaded}</b>/${activeW.ammoCapacity}</span>
                      ${window.SR5PlayPanels?.renderFiringButtons ? window.SR5PlayPanels.renderFiringButtons(activeW, chosen.weaponIdx) : ""}
                    </div>
                  </div>
                  ${window.SR5AmmoRecoil ? window.SR5AmmoRecoil.renderRecoilBar(state, activeW.rc, activeW, chosen.weaponIdx) : ""}
                ` : `
                  ${window.SR5MeleePositioning ? window.SR5MeleePositioning.renderMeleeCardBar(activeW, mCardKey, sheet) : `<div class="pt-2 border-t md-divider"><span class="md-body-sm mono">Reach ${activeW.reach ?? 0}</span></div>`}
                `}

                ${renderShotBarInternal(
                  activeW,
                  mIdx,
                  mGrp,
                  mShotId,
                  techs,
                  "SR5MartialCalledShots.setMartialShotGroup",
                  "SR5MartialCalledShots.setMartialShot"
                )}
              ` : ""}
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderPanel(state, sheet) {
    const styles = Array.isArray(state?.martialArts) ? state.martialArts : [];
    if (!styles.length) return "";
    const totalTechs = styles.reduce((sum, ma) => sum + (Array.isArray(ma.techniques) ? ma.techniques.length : 0), 0);

    return `
      <div class="pt-3 mt-3 border-t md-divider space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onclick="SR5MartialCalledShots.togglePanel()" data-tip="Expand or collapse learned Martial Arts styles, weapon links &amp; techniques" class="flex items-center gap-2.5 text-left bg-transparent border-0 cursor-pointer py-0.5 px-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0 self-center">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Martial Arts &amp; Techniques</span>
              <div class="text-sm font-bold leading-snug">Styles, Linked Weapons &amp; Called Shots</div>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-2 mono text-xs shrink-0">
            <span class="md-badge-secondary px-2.5 py-1 font-semibold">${styles.length} Style${styles.length === 1 ? "" : "s"}</span>
            <span class="md-badge-primary px-2.5 py-1 font-bold">${totalTechs} Tech${totalTechs === 1 ? "" : "s"}</span>
          </div>
        </div>

        ${isExpanded ? renderMartialWeaponCards(state, sheet) : ""}
      </div>
    `;
  }

  return {
    HIT_ZONES,
    resolveHitZone,
    renderHitZoneMap,
    selectHitZone,
    toggleHitMap,
    renderPanel,
    renderWeaponCardShotBar,
    renderWeaponMartialBadge,
    getMatchingStylesForWeapon,
    togglePanel,
    setWeaponShot,
    setWeaponShotGroup,
    setMartialShot,
    setMartialShotGroup,
    setMartialWeaponChoice,
    toggleWeaponCard,
    isWeaponCardExpanded,
    toggleMartialCard
  };
})();
