/**
 * SIXTH WORLD NEXUS UI - NIVÅ 4A.7: BIDIRECTIONAL AUGMENTATION LINKS
 * Connects Cyberware / Bioware / Geneware (Builder Tab 4) <-> Play Sheet domains:
 *  1) Gear / Loadouts / Encumbrance / Movement
 *  2) Visibility / Senses / Environment
 *  3) Social / Reputation / Lifestyle
 * Exposed on window.SR5AugLinks. 100% Offline (file:///), M3 Design System v2.
 */
window.SR5AugLinks = (function() {
  let highlightedAugIdx = null;
  let highlightTimer = null;

  const DOMAIN_META = {
    encumbrance: {
      id: "encumbrance",
      shortLabel: "Carry & Move",
      title: "Gear, Loadouts & Encumbrance",
      badgeCls: "md-badge-tertiary",
      tip: "Jump to Play Sheet -> Gear / Stash & Movement"
    },
    senses: {
      id: "senses",
      shortLabel: "Senses / Env",
      title: "Visibility, Senses & Environment",
      badgeCls: "md-badge-primary",
      tip: "Jump to Play Sheet -> Environmental Modifier Matrix"
    },
    social: {
      id: "social",
      shortLabel: "Social & Limit",
      title: "Social, Reputation & Lifestyle",
      badgeCls: "md-badge-secondary",
      tip: "Jump to Play Sheet -> Social, Disguise & Con"
    }
  };

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")))(s);
  }

  function getAugKindLabel(aug) {
    const raw = `${aug?.name || ""} ${aug?.category || ""} ${aug?.type || ""}`.toLowerCase();
    if (/geneware|genetic|transgenic|phenotypic|exotic metagenetics/i.test(raw)) return "Geneware";
    if (/nanoware|nanohive|nanite/i.test(raw)) return "Nanoware";
    if (aug?.type === "bioware" || /bioware|cultured/i.test(raw)) return "Bioware";
    return "Cyberware";
  }

  function isLimbAug(aug) {
    if (!aug) return false;
    const n = String(aug.name || "").toLowerCase();
    const c = String(aug.category || "").toLowerCase();
    return c.includes("cyberlimb")
      || /cyberarm|cyberleg|cybertorso|cyberskull|cyberhand|cyberfoot|obvious full|synthetic full|obvious lower|synthetic lower/i.test(n)
      || Number(aug.customStr || 0) > 0
      || Number(aug.customAgi || 0) > 0
      || Number(aug.enhancedStr || 0) > 0
      || Number(aug.enhancedAgi || 0) > 0
      || Number(aug.enhancedArmor || 0) > 0;
  }

  function classifyAug(aug, idx) {
    if (!aug) return { idx, domains: [], tagsByDomain: { encumbrance: [], senses: [], social: [] } };
    const childNames = Array.isArray(aug.children) ? aug.children.map(ch => String(ch?.name || "")).join(" ") : "";
    const text = `${aug.name || ""} ${aug.category || ""} ${aug.location || ""} ${childNames}`.toLowerCase();
    const tagsByDomain = { encumbrance: [], senses: [], social: [] };
    const rating = Math.max(1, Number(aug.rating || 1));
    const limb = isLimbAug(aug);

    // --- DOMAIN 1: GEAR / LOADOUTS / ENCUMBRANCE / MOVEMENT ---
    if (limb) {
      const parts = [];
      if (Number(aug.customStr || 0) || Number(aug.enhancedStr || 0)) parts.push(`STR ${Number(aug.customStr || 3) + Number(aug.enhancedStr || 0)}`);
      if (Number(aug.customAgi || 0) || Number(aug.enhancedAgi || 0)) parts.push(`AGI ${Number(aug.customAgi || 3) + Number(aug.enhancedAgi || 0)}`);
      if (Number(aug.enhancedArmor || 0) > 0) parts.push(`Arm +${Number(aug.enhancedArmor)}`);
      tagsByDomain.encumbrance.push(parts.length ? `Cyberlimb (${parts.join(" / ")})` : "Cyberlimb Chassis");
    }
    if (/muscle replacement|muscle augmentation|suprathyroid|adrenaline pump|bulk modification/i.test(text)) {
      tagsByDomain.encumbrance.push(`STR / Carry +${rating * 10}kg`);
    }
    if (/muscle toner|skimmer|hydraulic jack|move-by-wire|synaptic booster|wired reflexes|reaction enhancer|metabolic/i.test(text)) {
      tagsByDomain.encumbrance.push("Movement / Agility / Speed");
    }
    if (/bone lacing|bone density|dermal plating|orthoskin|platelet/i.test(text)) {
      tagsByDomain.encumbrance.push("Armor / Soak & Physical");
    }
    if (/smartlink|gyromount|smuggling compartment|holster|cyber weapon|spur|cybergun|hand blade|hand razor/i.test(text)) {
      tagsByDomain.encumbrance.push("Weapon / Loadout Sync");
    }

    // --- DOMAIN 2: VISIBILITY / SENSES / ENVIRONMENT ---
    if (/low-light|cat'?s eyes/i.test(text)) tagsByDomain.senses.push("Low-Light (Light Mod)");
    if (/thermographic/i.test(text)) tagsByDomain.senses.push("Thermographic (Dark/Smoke)");
    if (/flare comp/i.test(text)) tagsByDomain.senses.push("Flare Comp (-2 Glare)");
    if (/ultrasound|sonar/i.test(text)) tagsByDomain.senses.push("Ultrasound (50m)");
    if (/vision magnification|vision enhancement|cybereye|image link|microscopic|tetrachromatic|eyelight|camera/i.test(text) && !tagsByDomain.senses.length) {
      tagsByDomain.senses.push("Optics / Visual Perception");
    }
    if (/cyberear|audio enhancement|spatial recognizer|select sound|damper|sound link|bat ears/i.test(text)) {
      tagsByDomain.senses.push("Audio / Sound Filtering");
    }
    if (/radar sensor|olfactory|orientation|balance augmenter|tactile|smartlink/i.test(text)) {
      tagsByDomain.senses.push("Env / Tactical Sensors");
    }

    // --- DOMAIN 3: SOCIAL / REPUTATION / LIFESTYLE ---
    if (/tailored pheromone/i.test(text)) {
      tagsByDomain.social.push(`+${rating} Social Pool & Limit`);
    }
    if (/voice modulator|vocal range/i.test(text)) {
      tagsByDomain.social.push(`+${rating} Impersonation / Voice`);
    }
    if (/false face|synthskin|cosmetic|dynamic handprint|retinal duplication|breast implant/i.test(text)) {
      tagsByDomain.social.push("Disguise / Cover ID");
    }
    if (/sleep regulator|clean metabolism|gastric|nephritic|toxin extractor|tracheal|diet|symbiont/i.test(text)) {
      tagsByDomain.social.push("Lifestyle / Downtime Upkeep");
    }
    if (/mnemonic|attention coprocessor|cerebral|cerebellum|datajack|skilljack|skillwire/i.test(text)) {
      tagsByDomain.social.push("Mental / Knowledge Support");
    }
    if (limb && /obvious/i.test(text)) {
      tagsByDomain.social.push("Obvious Chrome (Street/Corp Vis.)");
    }

    const domains = Object.keys(tagsByDomain).filter(k => tagsByDomain[k].length > 0);
    return {
      idx,
      name: aug.name || aug.label || "Augmentation",
      rating,
      kind: getAugKindLabel(aug),
      wireless: Boolean(aug.wireless),
      plugins: Array.isArray(aug.children) ? aug.children.map(c => c?.name).filter(Boolean) : [],
      domains,
      tagsByDomain
    };
  }

  function analyzeCharacter(state) {
    const list = Array.isArray(state?.augmentations) ? state.augmentations : [];
    const byDomain = { encumbrance: [], senses: [], social: [] };
    const perAug = list.map((aug, idx) => {
      const info = classifyAug(aug, idx);
      info.domains.forEach(d => byDomain[d].push(info));
      return info;
    });
    return { perAug, byDomain, totalAugs: list.length };
  }

  function detectVisionFlags(state) {
    const flags = { lowLight: false, thermographic: false, flareComp: false, ultrasound: false };
    const list = Array.isArray(state?.augmentations) ? state.augmentations : [];
    list.forEach(aug => {
      if (!aug) return;
      const childNames = Array.isArray(aug.children) ? aug.children.map(ch => String(ch?.name || "")).join(" ") : "";
      const txt = `${aug.name || ""} ${childNames}`.toLowerCase();
      if (/low-light|cat'?s eyes/i.test(txt)) flags.lowLight = true;
      if (/thermographic/i.test(txt)) flags.thermographic = true;
      if (/flare comp/i.test(txt)) flags.flareComp = true;
      if (/ultrasound|sonar/i.test(txt)) flags.ultrasound = true;
    });
    return flags;
  }

  function isHighlighted(idx) {
    return highlightedAugIdx !== null && Number(highlightedAugIdx) === Number(idx);
  }

  function jumpToBuilderAugs(augIdx) {
    if (highlightTimer) { clearTimeout(highlightTimer); highlightTimer = null; }
    highlightedAugIdx = (augIdx !== undefined && augIdx !== null && augIdx !== "") ? Number(augIdx) : null;

    if (window.AppStore) {
      if (typeof window.AppStore.setView === "function") window.AppStore.setView("builder");
      if (typeof window.AppStore.setBuilderTab === "function") window.AppStore.setBuilderTab("augs");
    }

    if (highlightedAugIdx !== null) {
      const targetId = `swn-aug-card-${highlightedAugIdx}`;
      setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el && typeof el.scrollIntoView === "function") {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 60);
      highlightTimer = setTimeout(() => {
        highlightedAugIdx = null;
        if (window.AppStore && typeof window.AppStore.update === "function") {
          window.AppStore.update(() => {});
        }
      }, 4500);
    }
  }

  function jumpToPlayDomain(domain) {
    const modMap = {
      encumbrance: "gear",
      body: "gear",
      senses: "combat",
      social: "social"
    };
    const targetMod = modMap[domain] || "gear";

    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(st => {
        st.activeModules = { combat: true, matrix: false, magic: false, rigger: false, social: true, gear: false, ...(st.activeModules || {}) };
        st.activeModules[targetMod] = true;
        if (st.mobilePlayTab && st.mobilePlayTab !== "all") {
          st.mobilePlayTab = targetMod;
        }
      });
    }

    if (window.AppStore && typeof window.AppStore.setView === "function") {
      window.AppStore.setView("play");
    }

    let anchorId = "";
    if (domain === "encumbrance") {
      if (window.SR5PlayPanels?.setGearSubTab) window.SR5PlayPanels.setGearSubTab("stash");
      if (window.SR5EncumbranceMovement?.ensureExpanded) window.SR5EncumbranceMovement.ensureExpanded();
      anchorId = "swn-encumbrance-anchor";
    } else if (domain === "body") {
      if (window.SR5PlayPanels?.setGearSubTab) window.SR5PlayPanels.setGearSubTab("body");
      anchorId = "swn-gear-dashboard-anchor";
    } else if (domain === "senses") {
      if (window.SR5EnvModifierMatrix?.ensureExpanded) window.SR5EnvModifierMatrix.ensureExpanded();
      anchorId = "swn-env-matrix-anchor";
    } else if (domain === "social") {
      if (window.SR5SocialDisguiseCon?.ensureExpanded) window.SR5SocialDisguiseCon.ensureExpanded();
      anchorId = "swn-social-aug-anchor";
    }

    if (anchorId) {
      setTimeout(() => {
        const el = document.getElementById(anchorId);
        if (el && typeof el.scrollIntoView === "function") {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 100);
    }
  }

  function toggleWireless(idx) {
    if (window.SR5OmniBuilder && typeof window.SR5OmniBuilder.toggleAugWireless === "function") {
      window.SR5OmniBuilder.toggleAugWireless(idx);
      return;
    }
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(st => {
        if (st.augmentations && st.augmentations[idx]) {
          st.augmentations[idx].wireless = !st.augmentations[idx].wireless;
        }
      });
    }
  }

  // --- BUILDER TAB 4: OVERVIEW BAR ---
  function renderBuilderOverviewBar(state, sheet) {
    const analysis = analyzeCharacter(state);
    const ess = Number(sheet?.essence ?? 6);
    const essContrib = Math.ceil(ess);
    return `
      <div class="md-card-inner p-3.5 flex flex-wrap items-center justify-between gap-2.5 text-xs mono">
        <div class="space-y-0.5">
          <span class="md-overline block text-[10px]">Linked Augmentations</span>
          <div class="md-body-sm">Open domain in Play Sheet &bull; ESS <b>${ess.toFixed(2)}</b> (+${essContrib} Social Limit)</div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          ${["encumbrance", "senses", "social"].map(dKey => {
            const meta = DOMAIN_META[dKey];
            const cnt = analysis.byDomain[dKey].length;
            return `
              <button type="button" onclick="SR5AugLinks.jumpToPlayDomain('${dKey}')" title="${esc(meta.tip)}"
                class="md-chip ${cnt > 0 ? 'selected' : ''}" style="height:28px;">
                <span>${esc(meta.shortLabel)} (${cnt}) &rarr;</span>
              </button>
            `;
          }).join("")}
          <button type="button" onclick="SR5AugLinks.jumpToPlayDomain('body')" title="Inspect Cyberware &amp; Armor on the 3D Character Rig (Play -> Body)"
            class="md-btn-outlined py-1 px-2.5 text-xs">3D Rig / Body &rarr;</button>
        </div>
      </div>
    `;
  }

  // --- BUILDER TAB 4: PER-AUGMENTATION DOMAIN CHIPS ---
  function renderBuilderCardLinks(aug, idx) {
    const info = classifyAug(aug, idx);
    if (!info.domains.length) return "";
    return `
      <div class="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] mono">
        ${info.domains.map(dKey => {
          const meta = DOMAIN_META[dKey];
          const tags = info.tagsByDomain[dKey].join(" · ");
          return `
            <button type="button"
              onclick="SR5AugLinks.jumpToPlayDomain('${dKey}')"
              title="${esc(meta.title)}: ${esc(tags)} (Open in Play Sheet)"
              class="${meta.badgeCls} px-2 py-0.5 border-0 cursor-pointer font-semibold hover:brightness-110">
              &rarr; ${esc(meta.shortLabel)}: ${esc(tags)}
            </button>
          `;
        }).join("")}
      </div>
    `;
  }

  // --- PLAY SHEET: INLINE LINKED AUGMENTATIONS STRIP FOR EACH DOMAIN ---
  function renderDomainStrip(domain, state, sheet) {
    const meta = DOMAIN_META[domain];
    if (!meta) return "";
    const analysis = analyzeCharacter(state);
    const items = analysis.byDomain[domain] || [];
    const ess = Number(sheet?.essence ?? 6);
    const essContrib = Math.ceil(ess);

    const socialExtra = (domain === "social") ? `
      <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span class="${ess < 3 ? 'md-badge-error' : 'md-badge-secondary'} px-2 py-0.5 font-semibold" title="SR5 Social Limit formula includes ceil(Essence)">
          ESS ${ess.toFixed(2)} &rarr; +${essContrib} Social Limit${ess < 3 ? ' (Heavy Chrome)' : ''}
        </span>
      </div>
    ` : "";

    return `
      <div class="pt-2.5 mt-2 border-t md-divider space-y-2 text-xs mono">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="md-overline text-[10px]">Linked Augmentations (${items.length})</span>
            ${socialExtra}
          </div>
          <button type="button" onclick="SR5AugLinks.jumpToBuilderAugs()" class="md-btn-tonal py-0.5 px-2.5 text-[11px]" title="Open Builder Tab 4: Cyberware &amp; Bioware">
            Edit Augs in Builder &rarr;
          </button>
        </div>

        ${items.length > 0 ? `
          <div class="flex flex-wrap gap-1.5">
            ${items.map(it => {
              const tagStr = (it.tagsByDomain[domain] || []).join(" · ");
              return `
                <div class="md-card-high px-2.5 py-1 rounded-lg flex flex-wrap items-center gap-1.5 max-w-full">
                  <button type="button" onclick="SR5AugLinks.jumpToBuilderAugs(${it.idx})"
                    title="Jump to ${esc(it.name)} in Builder Tab 4"
                    class="bg-transparent border-0 p-0 text-left cursor-pointer text-inherit font-semibold hover:underline">
                    ${esc(it.name)}${it.rating > 1 ? ` R${it.rating}` : ''}
                  </button>
                  <span class="md-body-sm text-[10px]">(${esc(tagStr)})</span>
                  <button type="button" onclick="SR5AugLinks.toggleWireless(${it.idx})"
                    title="Toggle Wireless Bonus for ${esc(it.name)}"
                    class="${it.wireless ? 'md-badge-primary' : 'md-badge-secondary'} px-1.5 py-0 border-0 cursor-pointer text-[10px] font-bold">
                    ${it.wireless ? 'WL ON' : 'WL OFF'}
                  </button>
                </div>
              `;
            }).join("")}
          </div>
        ` : `
          <div class="md-body-sm">No ${esc(meta.shortLabel.toLowerCase())} augmentations installed yet. Click <b>Edit Augs in Builder</b> to add cyberware, bioware or geneware.</div>
        `}
      </div>
    `;
  }

  // =========================================================================
  // SR5 CYBER IMPLANT & CYBERLIMB AUDIT (3.1.1 PHASE 2 COMPLETION)
  // Kontrollerar lemkonflikter per sida (Full vs Lower vs Hand/Foot), kapacitet [used/max],
  // Chargen-grad/Avail-tak samt Essence Hole & Magic/Resonance-förlust (SR5 p. 94, 278, 456).
  // =========================================================================
  function getPairedLimbInfo(aug) {
    const nm = String(aug?.name || "");
    const isArm = /cyberarm|full arm|lower arm|upper arm|partial arm/i.test(nm);
    const isHand = !isArm && /cyberhand|obvious hand|synthetic hand|modular.*hand/i.test(nm);
    const isLeg = /cyberleg|full leg|lower leg|partial leg/i.test(nm);
    const isFoot = !isLeg && /cyberfoot|obvious foot|synthetic foot/i.test(nm);
    if (!isArm && !isHand && !isLeg && !isFoot) return null;

    const group = (isArm || isHand) ? "arm" : "leg";
    let tier = "full";
    if (isHand) tier = "hand";
    else if (isFoot) tier = "foot";
    else if (/lower|partial/i.test(nm)) tier = "lower";
    const explicitSide = String(aug?.side || "").toLowerCase();
    const side = (explicitSide === "left" || explicitSide === "right")
      ? explicitSide
      : (/left/i.test(nm) ? "left" : (/right/i.test(nm) ? "right" : ""));
    return { group, tier, side };
  }

  function resolveChargenAvailCap(state) {
    const lvl = String(state?.gameplayLevel || "standard").toLowerCase();
    if (lvl.includes("street")) return 10;
    if (lvl.includes("prime")) return 15;
    return 12;
  }

  function auditAugmentations(state, sheet) {
    const augs = Array.isArray(state?.augmentations) ? state.augmentations : [];
    const reg = window.SR5Registry || null;
    const ess = typeof sheet?.essence === "number" ? sheet.essence : 6.0;
    const essenceHole = Math.max(0, Number(state?.essenceHole || 0));
    const magicResLoss = Math.ceil(Math.max(0, 6 - ess));
    const isChargen = !state?.careerMode;
    const availCap = resolveChargenAvailCap(state);

    const conflicts = [];
    const capacityIssues = [];
    const chargenWarnings = [];
    const byIdx = {};

    const sideSlots = {
      arm_right: [], arm_left: [],
      leg_right: [], leg_left: [],
      torso: [], skull: []
    };
    let autoArmIdx = 0;
    let autoLegIdx = 0;

    augs.forEach((aug, idx) => {
      if (!aug || typeof aug !== "object") return;
      const domain = aug.type === "bioware" ? "bioware" : "cyberware";
      const col = aug.type === "bioware" ? "biowares" : "cyberwares";
      const def = reg?.getByName ? reg.getByName(domain, col, aug.name || aug.id) : null;
      const gradeName = String(aug.grade || "Standard");
      const gradeObj = reg?.getGrade ? reg.getGrade(aug.type || "cyberware", gradeName) : { avail: 0 };
      const isLimb = def?.category === "Cyberlimb" || isLimbAug(aug);

      // Kapacitetskontroll [used/max]
      const rawCapStr = String(def?.capacity || "");
      const hasContainerCap = isLimb || (parseInt(rawCapStr, 10) > 0 && !rawCapStr.includes("["));
      let maxCap = 0;
      let usedCap = 0;
      if (hasContainerCap) {
        maxCap = def?._capacity
          ? (def._capacity.per_rating ? def._capacity.value * (Number(aug.rating || 1)) : def._capacity.value)
          : (parseInt(rawCapStr, 10) || 0);
        const childCap = (Array.isArray(aug.children) ? aug.children : []).reduce((s, ch) => s + Number(ch?.capacityCost ?? 0), 0);
        const limbEnhCap = isLimb
          ? (Number(aug.enhancedAgi || 0) + Number(aug.enhancedStr || 0) + Number(aug.enhancedArmor || 0))
          : 0;
        usedCap = limbEnhCap + childCap;
        if (maxCap > 0 && usedCap > maxCap) {
          const msg = `${aug.name}: Capacity exceeded [${usedCap}/${maxCap}]`;
          capacityIssues.push({ idx, name: aug.name, usedCap, maxCap, message: msg });
        }
      }

      // Chargen-kontroll (SR5 Core p. 94: ingen Betaware/Deltaware, Avail <= cap)
      if (isChargen) {
        if (/betaware|deltaware/i.test(gradeName)) {
          chargenWarnings.push({ idx, name: aug.name, message: `${aug.name}: ${gradeName} is not allowed at standard Chargen (SR5 p. 94)` });
        }
        const baseAvailNum = parseInt(String(def?.avail || "0"), 10) || 0;
        const adjAvail = Math.max(0, baseAvailNum + Number(gradeObj?.avail || 0));
        if (adjAvail > availCap) {
          chargenWarnings.push({ idx, name: aug.name, message: `${aug.name}: Avail ${adjAvail} exceeds Chargen cap (${availCap})` });
        }
      }

      // Lem-konfliktinsamling
      const paired = getPairedLimbInfo(aug);
      if (paired) {
        let side = paired.side;
        if (!side) {
          if (paired.group === "arm") side = (autoArmIdx++ % 2 === 0) ? "right" : "left";
          else side = (autoLegIdx++ % 2 === 0) ? "right" : "left";
        }
        sideSlots[`${paired.group}_${side}`].push({ idx, name: aug.name, tier: paired.tier, side });
      } else if (/cybertorso|obvious torso|synthetic torso/i.test(String(aug.name || ""))) {
        sideSlots.torso.push({ idx, name: aug.name, tier: "torso", side: "center" });
      } else if (/cyberskull|obvious skull|synthetic skull/i.test(String(aug.name || ""))) {
        sideSlots.skull.push({ idx, name: aug.name, tier: "skull", side: "center" });
      }

      byIdx[idx] = { usedCap, maxCap, hasContainerCap, paired, flags: [] };
    });

    // --- SR5 ÖMSESIDIG UTESLUTNING ("IF THIS THEN NOT THIS") ---
    const matchAugs = (re) => augs
      .map((a, idx) => ({ idx, name: String(a?.name || ""), wireless: a?.wireless !== false }))
      .filter((x) => re.test(x.name));

    const addExclusivityConflict = (list, msg) => {
      if (list.length < 2) return;
      conflicts.push({
        indices: list.map(x => x.idx),
        message: `${msg} (${list.map(x => x.name).join(" + ")})`
      });
    };

    // 1. Initiativ-förstärkare (SR5 p. 455, 460): Wired Reflexes / Synaptic Booster / Move-by-Wire / Boosted Reflexes
    const initBoosters = matchAugs(/wired reflexes|synaptic booster|synaptic accelerator|move-by-wire|boosted reflexes/i);
    addExclusivityConflict(initBoosters, "Initiative boosters are mutually exclusive (SR5 p. 455, 460)");

    // 2. Benförstärkning (SR5 p. 454, 459): Bone Lacing (Plastic/Aluminum/Titanium) <-> Bone Density Augmentation
    const boneAugs = matchAugs(/bone lacing|bone density/i);
    addExclusivityConflict(boneAugs, "Bone Lacing and Bone Density Augmentation are mutually exclusive (SR5 p. 454, 459)");

    // 3. Muskelförstärkning (SR5 p. 455, 460): Muscle Replacement (Cyber) <-> Muscle Augmentation / Muscle Toner (Bio)
    const muscleRepl = matchAugs(/muscle replacement/i);
    const muscleBio = matchAugs(/muscle augmentation|muscle toner/i);
    if (muscleRepl.length > 0 && muscleBio.length > 0) {
      addExclusivityConflict([...muscleRepl, ...muscleBio], "Muscle Replacement cannot be combined with Muscle Augmentation or Muscle Toner (SR5 p. 455, 460)");
    }
    if (muscleRepl.length > 1) addExclusivityConflict(muscleRepl, "Duplicate Muscle Replacement installed");

    // 4. Hudpansar (SR5 p. 454, 460): Dermal Plating <-> Orthoskin
    const dermalAugs = matchAugs(/dermal plating|orthoskin/i);
    addExclusivityConflict(dermalAugs, "Dermal Plating and Orthoskin are mutually exclusive (SR5 p. 454, 460)");

    // 5. Cyberögon <-> Naturliga ögon-bioware/geneware (SR5 p. 453, 459)
    const cyberEyes = matchAugs(/cybereye/i);
    const bioEyes = matchAugs(/cat's eyes|troll eyes|nictitating membranes|tetrachromacy/i);
    if (cyberEyes.length > 0 && bioEyes.length > 0) {
      addExclusivityConflict([...cyberEyes, ...bioEyes], "Cybereyes replace natural eyes and conflict with natural-eye bioware/geneware (SR5 p. 453)");
    }

    // 6. Cyberöron <-> Naturliga öron-bioware/geneware (SR5 p. 453)
    const cyberEars = matchAugs(/cyberear/i);
    const bioEars = matchAugs(/hearing enhancement|hearing expansion|selective hearing/i);
    if (cyberEars.length > 0 && bioEars.length > 0) {
      addExclusivityConflict([...cyberEars, ...bioEars], "Cyberears replace natural ears and conflict with natural-ear bioware/geneware (SR5 p. 453)");
    }

    // 7. Liminal Body <-> Cyberlegs / Cyberfeet (Chrome Flesh)
    const liminals = matchAugs(/liminal body/i);
    const legItems = [...sideSlots.leg_right, ...sideSlots.leg_left];
    if (liminals.length > 0 && legItems.length > 0) {
      addExclusivityConflict([...liminals, ...legItems], "Liminal Body replaces lower body and conflicts with Cyberlegs/Cyberfeet");
    }

    // 8. Reaction Enhancers + Wired Reflexes trådlöst krav (SR5 p. 455)
    const reacEnh = matchAugs(/reaction enhancers/i);
    const wiredRef = matchAugs(/wired reflexes/i);
    if (reacEnh.length > 0 && wiredRef.length > 0) {
      const anyOff = [...reacEnh, ...wiredRef].some(x => !x.wireless);
      if (anyOff) {
        chargenWarnings.push({
          idx: reacEnh[0].idx,
          name: reacEnh[0].name,
          message: "Reaction Enhancers + Wired Reflexes only stack while both have Wireless ON (SR5 p. 455)"
        });
      }
    }

    // 9. Unika enkel-organ & system (får ej dupliceras)
    const UNIQUE_SYSTEMS = [
      { label: "Synthacardium", re: /synthacardium/i },
      { label: "Adrenaline Pump", re: /adrenaline pump/i },
      { label: "Suprathyroid Gland", re: /suprathyroid gland/i },
      { label: "Cerebral Booster", re: /cerebral booster/i },
      { label: "Cerebellum Booster", re: /cerebellum booster/i },
      { label: "Pain Editor", re: /pain editor/i },
      { label: "Trauma Damper", re: /trauma damper/i },
      { label: "Sleep Regulator", re: /sleep regulator/i },
      { label: "Toxin Extractor", re: /toxin extractor/i },
      { label: "Tracheal Filter", re: /tracheal filter/i },
      { label: "Platelet Factories", re: /platelet factories/i },
      { label: "Nephritic Screen", re: /nephritic screen/i },
      { label: "Control Rig", re: /\bcontrol rig\b(?!.*(booster|optimization))/i },
      { label: "Skillwires", re: /skillwires/i },
      { label: "Reaction Enhancers", re: /reaction enhancers/i },
      { label: "Tailored Pheromones", re: /tailored pheromones/i },
      { label: "Damage Compensators", re: /damage compensators/i },
      { label: "Mnemonic Enhancer", re: /mnemonic enhancer/i },
      { label: "Muscle Augmentation", re: /muscle augmentation/i },
      { label: "Muscle Toner", re: /muscle toner/i }
    ];
    for (const u of UNIQUE_SYSTEMS) {
      const hits = matchAugs(u.re);
      if (hits.length > 1) {
        addExclusivityConflict(hits, `Duplicate ${u.label} installed (cannot stack)`);
      }
    }

    const checkPairConflicts = (list, label) => {
      if (list.length < 2) return;
      const tiers = list.map(x => x.tier);
      const hasFull = tiers.includes("full");
      const hasLower = tiers.includes("lower");
      const hasEnd = tiers.includes("hand") || tiers.includes("foot");
      if (hasFull && (hasLower || hasEnd)) {
        conflicts.push({
          indices: list.map(x => x.idx),
          message: `${label}: Full cyberlimb already replaces Lower/Hand/Foot on the same side (SR5 p. 456)`
        });
      } else if (hasLower && hasEnd) {
        conflicts.push({
          indices: list.map(x => x.idx),
          message: `${label}: Lower cyberlimb already includes Hand/Foot on the same side (SR5 p. 456)`
        });
      } else {
        conflicts.push({
          indices: list.map(x => x.idx),
          message: `${label}: Duplicate cyberlimb installed on the same side (${list.map(x => x.name).join(" + ")})`
        });
      }
    };

    checkPairConflicts(sideSlots.arm_right, "Right Arm");
    checkPairConflicts(sideSlots.arm_left, "Left Arm");
    checkPairConflicts(sideSlots.leg_right, "Right Leg");
    checkPairConflicts(sideSlots.leg_left, "Left Leg");
    if (sideSlots.torso.length > 1) conflicts.push({ indices: sideSlots.torso.map(x => x.idx), message: "Duplicate Cybertorso installed" });
    if (sideSlots.skull.length > 1) conflicts.push({ indices: sideSlots.skull.map(x => x.idx), message: "Duplicate Cyberskull installed" });

    for (const c of conflicts) {
      for (const i of c.indices) { if (byIdx[i]) byIdx[i].flags.push(c.message); }
    }
    for (const cap of capacityIssues) {
      if (byIdx[cap.idx]) byIdx[cap.idx].flags.push(cap.message);
    }
    for (const cw of chargenWarnings) {
      if (byIdx[cw.idx]) byIdx[cw.idx].flags.push(cw.message);
    }

    return {
      essenceTotal: ess,
      essenceHole,
      magicResLoss,
      availCap,
      conflicts,
      capacityIssues,
      chargenWarnings,
      byIdx,
      issueCount: conflicts.length + capacityIssues.length + chargenWarnings.length
    };
  }

  function renderAuditBanner(state, sheet) {
    const rep = auditAugmentations(state, sheet);
    const isAwakenedOrEmerged = !/mundane/i.test(String(sheet?.talentName || state?.selectedTalent || "Mundane"));
    const allIssues = [
      ...rep.conflicts.map(c => ({ cls: "md-badge-error", text: c.message })),
      ...rep.capacityIssues.map(c => ({ cls: "md-badge-error", text: c.message })),
      ...rep.chargenWarnings.map(w => ({ cls: "md-badge-tertiary", text: w.message }))
    ];

    return `
      <div class="md-card-inner p-3 space-y-2 text-xs mono" data-swn-aug-audit="1">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="md-overline text-[10px]">SR5 AUGMENTATION AUDIT</span>
            <span class="${rep.essenceTotal <= 1 ? 'md-badge-error' : 'md-badge-primary'} px-2 py-0.5 font-bold">ESS ${rep.essenceTotal.toFixed(2)} / 6.00</span>
            ${rep.essenceHole > 0 ? `<span class="md-badge-secondary px-2 py-0.5">Hole: ${rep.essenceHole.toFixed(2)}</span>` : ""}
            ${isAwakenedOrEmerged && rep.magicResLoss > 0 ? `<span class="md-badge-error px-2 py-0.5 font-bold">MAG/RES Loss: -${rep.magicResLoss} (SR5 p. 278)</span>` : ""}
            ${allIssues.length === 0 ? `<span class="md-badge-secondary px-2 py-0.5" style="color: #6EE7B7;">All Slots &amp; Caps OK</span>` : `<span class="md-badge-error px-2 py-0.5 font-bold">${allIssues.length} Issue(s)</span>`}
          </div>
          <button type="button" onclick="AppStore.setView('rig')" class="md-btn-tonal py-0.5 px-2.5 text-[11px]">Inspect in 3D Rig &rarr;</button>
        </div>
        ${allIssues.length > 0 ? `
          <div class="flex flex-wrap gap-1.5 pt-1 border-t md-divider">
            ${allIssues.map(i => `<span class="${i.cls} px-2 py-0.5 text-[11px]">${esc(i.text)}</span>`).join("")}
          </div>
        ` : ""}
      </div>
    `;
  }

  return {
    analyzeCharacter,
    auditAugmentations,
    getPairedLimbInfo,
    renderAuditBanner,
    detectVisionFlags,
    isHighlighted,
    jumpToBuilderAugs,
    jumpToPlayDomain,
    toggleWireless,
    renderBuilderOverviewBar,
    renderBuilderCardLinks,
    renderDomainStrip
  };
})();
