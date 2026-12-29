/**
 * SIXTH WORLD NEXUS UI - MODULE 6: M3 MODDING WORKBENCH DIALOG (v3)
 */
window.SR5Workbench = (function() {
  let activeCtx = null, searchQuery = "", modRating = 1, showLocked = true;

  function ensureModalDOM() {
    if (document.getElementById("sr5-workbench-modal")) return;
    const modal = document.createElement("div");
    modal.id = "sr5-workbench-modal";
    modal.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-6";
    modal.style.backgroundColor = "rgba(12, 14, 19, 0.82)";
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    modal.innerHTML = `
      <div class="md-dialog max-w-6xl w-full max-h-[90vh] flex flex-col">
        <div class="px-6 py-4 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span id="wb-subtitle" class="md-overline block">MODDING WORKBENCH</span>
            <h3 id="wb-title" class="md-headline">Customize Item</h3>
          </div>
          <button onclick="SR5Workbench.close()" class="md-btn-outlined">Close</button>
        </div>
        <div id="wb-body" class="flex-1 overflow-y-auto p-6 space-y-5" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  function open(type, index) {
    ensureModalDOM();
    activeCtx = { type, index }; searchQuery = ""; modRating = 1;
    document.getElementById("sr5-workbench-modal").classList.remove("hidden");
    renderWorkbench();
  }
  function close() { const m = document.getElementById("sr5-workbench-modal"); if (m) m.classList.add("hidden"); activeCtx = null; }
  function onSearch(q) { searchQuery = String(q || "").trim().toLowerCase(); if (activeCtx) renderWorkbench(); }
  function onToggleLocked(checked) { showLocked = Boolean(checked); if (activeCtx) renderWorkbench(); }

  function getCapacityCost(item, rating) {
    const c = item._capacity || item._armorcapacity;
    if (!c) {
      const parsed = parseInt(String(item.capacity ?? item.armorcapacity ?? "0").replace(/[\[\]]/g, ""), 10);
      return isNaN(parsed) ? 0 : parsed;
    }
    return c.per_rating ? (c.value * rating) : c.value;
  }

  function parseMountOptions(mountStr) {
    if (!mountStr) return [];
    const rawList = Array.isArray(mountStr) ? mountStr : [mountStr];
    const out = [];
    for (const part of rawList) {
      if (!part) continue;
      const s = String(part).trim();
      if (!s || s.toLowerCase() === "none" || s.toLowerCase() === "internal") continue;
      for (const tok of s.split("/")) {
        const clean = tok.trim();
        if (clean && clean.toLowerCase() !== "none" && clean.toLowerCase() !== "internal") out.push(clean);
      }
    }
    return [...new Set(out)];
  }

  function acceptsInternalMount(mountStr) {
    if (!mountStr) return true;
    const rawList = Array.isArray(mountStr) ? mountStr : [mountStr];
    for (const part of rawList) {
      if (part == null) return true;
      const s = String(part).trim();
      if (!s || s.toLowerCase() === "none" || s.toLowerCase() === "internal") return true;
      for (const tok of s.split("/")) {
        const clean = tok.trim().toLowerCase();
        if (!clean || clean === "none" || clean === "internal") return true;
      }
    }
    return false;
  }

  /**
   * Utvärderar ett enskilt fält i weapondetails (stöder strängar, arrayer,
   * operationer: contains/exists/greaterthan/greaterthanequals/lessthanequals/lessthan/notequals,
   * NOT-negation och accessorymounts).
   */
  function matchWeaponField(wDef, field, matcher, availMounts) {
    if (matcher == null) return true;
    const fLower = String(field || "").toLowerCase();

    if (fLower === "or") return evalWeaponDetails(matcher, wDef, availMounts, "OR");
    if (fLower === "and") return evalWeaponDetails(matcher, wDef, availMounts, "AND");
    if (fLower === "not") return !evalWeaponDetails(matcher, wDef, availMounts, "AND");

    if (Array.isArray(matcher)) {
      return matcher.some(m => matchWeaponField(wDef, field, m, availMounts));
    }

    if (fLower === "accessorymounts") {
      const mountsLower = (availMounts || []).map(m => String(m || "").toLowerCase());
      if (typeof matcher === "object" && matcher.mount != null) {
        const reqList = Array.isArray(matcher.mount) ? matcher.mount : [matcher.mount];
        return reqList.some(rm => mountsLower.includes(String(rm || "").toLowerCase()));
      }
      return mountsLower.includes(String(matcher).toLowerCase());
    }

    const actual = wDef ? wDef[field] : undefined;
    if (typeof matcher === "object") {
      if ("NOT" in matcher && matcher.operation === "exists") {
        const exists = actual !== undefined && actual !== null && String(actual).trim() !== "";
        return !exists;
      }
      if ("NOT" in matcher && !matcher.operation) {
        return !matchWeaponField(wDef, field, matcher.NOT, availMounts);
      }
      const op = String(matcher.operation || "").toLowerCase();
      const target = matcher._val;
      if (op === "exists") {
        return actual !== undefined && actual !== null && String(actual).trim() !== "";
      }
      if (op === "contains") {
        if (actual == null) return false;
        return String(actual).toLowerCase().includes(String(target ?? "").toLowerCase());
      }
      if (op === "greaterthan") return Number(actual ?? 0) > Number(target ?? 0);
      if (op === "greaterthanequals") return Number(actual ?? 0) >= Number(target ?? 0);
      if (op === "lessthanequals") return Number(actual ?? 0) <= Number(target ?? 0);
      if (op === "lessthan") return Number(actual ?? 0) < Number(target ?? 0);
      if (op === "notequals") return String(actual ?? "").toLowerCase() !== String(target ?? "").toLowerCase();
      if ("_val" in matcher) {
        return String(actual ?? "").toLowerCase() === String(target ?? "").toLowerCase();
      }
      return evalWeaponDetails(matcher, wDef, availMounts, "AND");
    }

    if (actual == null) return false;
    return String(actual).toLowerCase() === String(matcher).toLowerCase();
  }

  /**
   * Utvärderar ett weapondetails-träd rekursivt (AND/OR/NOT).
   */
  function evalWeaponDetails(node, wDef, availMounts, mode = "AND") {
    if (!node || typeof node !== "object") return true;
    if (Array.isArray(node)) {
      return mode === "OR"
        ? node.some(item => evalWeaponDetails(item, wDef, availMounts, "AND"))
        : node.every(item => evalWeaponDetails(item, wDef, availMounts, "AND"));
    }
    const negate = Boolean(node._attrs && typeof node._attrs === "object" && "NOT" in node._attrs);
    const entries = Object.entries(node).filter(([k]) => k !== "_attrs");
    if (entries.length === 0) return !negate;
    const rawResult = mode === "OR"
      ? entries.some(([k, v]) => matchWeaponField(wDef, k, v, availMounts))
      : entries.every(([k, v]) => matchWeaponField(wDef, k, v, availMounts));
    return negate ? !rawResult : rawResult;
  }

  /**
   * Utvärderar en required- eller forbidden-nod på en vapenmodifikation mot wDef + installerade moddar.
   */
  function evalWeaponRuleNode(node, wDef, installedNamesSet, availMounts, isForbidden = false) {
    if (!node || typeof node !== "object") return !isForbidden;
    const ensureArray = (v) => (Array.isArray(v) ? v : (v == null ? [] : [v]));
    const checks = [];

    if (node.weapondetails !== undefined) {
      const wdList = ensureArray(node.weapondetails);
      const wdRes = isForbidden
        ? wdList.some(wd => evalWeaponDetails(wd, wDef, availMounts, "AND"))
        : wdList.every(wd => evalWeaponDetails(wd, wDef, availMounts, "AND"));
      checks.push(wdRes);
    }

    if (node.accessory !== undefined) {
      const accList = ensureArray(node.accessory).map(a => String(typeof a === "object" ? (a.name || a._val || "") : a).toLowerCase()).filter(Boolean);
      const accRes = accList.some(an => installedNamesSet.has(an));
      checks.push(accRes);
    }

    if (node.specialmodificationlimit !== undefined) {
      const limit = Number(node.specialmodificationlimit) || 2;
      let specCount = 0;
      for (const n of installedNamesSet) {
        if (n.startsWith("special modification")) specCount++;
      }
      checks.push(isForbidden ? specCount >= limit : specCount < limit);
    }

    if (node.oneof !== undefined) {
      const branches = ensureArray(node.oneof);
      const anyMatch = branches.some(br => evalWeaponRuleNode(br, wDef, installedNamesSet, availMounts, false));
      checks.push(anyMatch);
    }

    if (node.allof !== undefined) {
      const branches = ensureArray(node.allof);
      const allMatch = branches.every(br => evalWeaponRuleNode(br, wDef, installedNamesSet, availMounts, false));
      checks.push(allMatch);
    }

    if (checks.length === 0) return !isForbidden;
    return isForbidden ? checks.some(Boolean) : checks.every(Boolean);
  }

  /**
   * Kör fullständig SR5-kompatibilitetskontroll (required + forbidden) för en vapenmodifikation.
   */
  function evaluateWeaponAccessoryRules(item, wDef, allInstalled, availMounts) {
    const reasons = [];
    const installedNamesSet = new Set((allInstalled || []).map(a => String(typeof a === "object" ? (a.name || a.label || "") : a).toLowerCase()).filter(Boolean));

    if (item.required && typeof item.required === "object") {
      const hasWeaponRules = "weapondetails" in item.required || "oneof" in item.required || "allof" in item.required || "accessory" in item.required || "specialmodificationlimit" in item.required;
      if (hasWeaponRules && !evalWeaponRuleNode(item.required, wDef, installedNamesSet, availMounts, false)) {
        reasons.push(`Incompatible with ${wDef.name} (${wDef.category || wDef.type || "weapon"}): does not meet required weapon/accessory rules`);
      }
    }

    if (item.forbidden && typeof item.forbidden === "object") {
      const hasWeaponRules = "weapondetails" in item.forbidden || "oneof" in item.forbidden || "allof" in item.forbidden || "accessory" in item.forbidden;
      if (hasWeaponRules && evalWeaponRuleNode(item.forbidden, wDef, installedNamesSet, availMounts, true)) {
        reasons.push(`Forbidden on ${wDef.name} (${wDef.category || wDef.type || "weapon"})`);
      }
    }

    return { allowed: reasons.length === 0, reasons };
  }

  function validateModCandidate(item, state, sheet, ctxOverride, ratingOverride) {
    const ctx = ctxOverride || activeCtx;
    const useRating = ratingOverride != null ? ratingOverride : modRating;
    if (!ctx) return { allowed: false, reasons: ["No item selected"], chosenMount: null };
    const reasons = []; let chosenMount = null;
    const ensureArray = window.SR5Registry.ensureArray;
    const itemNameLower = String(item.name || "").toLowerCase();

    if (ctx.type === "weapon") {
      const wEntry = state.weapons?.[ctx.index];
      const wDef = window.SR5Registry.getByName("weapons", "weapons", wEntry?.name || wEntry?.id);
      if (!wDef) return { allowed: false, reasons: ["Weapon not found"], chosenMount: null };
      if (wDef.allowaccessory === false) reasons.push("This weapon does not accept accessories");

      const builtIn = wDef.accessories?.accessory ? ensureArray(wDef.accessories.accessory) : [];
      const allInstalled = [
        ...builtIn.map(a => ({ name: typeof a === "object" ? a.name : a, mount: a.mount || null, builtIn: true })),
        ...(wEntry.accessories || []).map(a => ({ name: a.name, mount: a.mount || null, builtIn: false }))
      ];
      const dup = allInstalled.find(a => String(a.name || "").toLowerCase() === itemNameLower);
      if (dup) reasons.push(`Duplicate: Already installed (${dup.builtIn ? 'built-in' : 'aftermarket'})`);

      const availMounts = wDef.accessorymounts?.mount ? ensureArray(wDef.accessorymounts.mount) : [];
      const occupiedMounts = new Map();
      for (const inst of allInstalled) {
        let mSlot = inst.mount;
        if (!mSlot) {
          const defA = window.SR5Registry.getByName("weapons", "accessories", inst.name);
          const opts = parseMountOptions(defA?.mount);
          if (opts.length === 1) mSlot = opts[0];
        }
        if (mSlot && mSlot !== "Internal") occupiedMounts.set(mSlot.toLowerCase(), inst.name);
      }

      const reqMounts = parseMountOptions(item.mount);
      const canInternal = acceptsInternalMount(item.mount);
      if (reqMounts.length > 0) {
        if (wDef.type === "Melee") {
          if (canInternal) chosenMount = "Internal";
          else reasons.push(`Melee weapon cannot mount firearm accessory (${reqMounts.join("/")})`);
        } else {
          const matching = reqMounts.filter(rm => availMounts.some(am => am.toLowerCase() === rm.toLowerCase()));
          const freeM = matching.find(m => !occupiedMounts.has(m.toLowerCase()));
          if (freeM) chosenMount = freeM;
          else if (canInternal) chosenMount = "Internal";
          else if (matching.length === 0) reasons.push(`Missing mount '${reqMounts.join("/")}' (Weapon has: ${availMounts.join(", ") || "None"})`);
          else reasons.push(`Mount occupied: ${matching.map(m => `${m} (${occupiedMounts.get(m.toLowerCase())})`).join(", ")}`);
        }
      } else chosenMount = "Internal";

      // Fullständig SR5 required/forbidden-kontroll mot vapnets egenskaper och redan installerade moddar
      const ruleRes = evaluateWeaponAccessoryRules(item, wDef, allInstalled, availMounts);
      if (!ruleRes.allowed) reasons.push(...ruleRes.reasons);
    } else if (ctx.type === "armor") {
      const arEntry = state.armors?.[ctx.index], arDef = window.SR5Registry.getByName("armor", "armors", arEntry?.name || arEntry?.id);
      const maxCap = parseInt(String(arDef?.armorcapacity || 12), 10) || 12;
      const installed = arEntry?.mods || [], usedCap = installed.reduce((s, m) => s + Number(m.capacityCost ?? 0), 0);
      const capCost = getCapacityCost(item, useRating);
      if (installed.some(m => String(m.name || "").toLowerCase() === itemNameLower)) reasons.push("Duplicate: Already installed on armor");
      if (item.maxrating && useRating > Number(item.maxrating)) reasons.push(`Max rating for this mod is ${item.maxrating}`);
      if (usedCap + capCost > maxCap) reasons.push(`Exceeds Capacity: Needs [${capCost}], [${Math.max(0, maxCap - usedCap)}] left`);
      const gv = window.SR5Requirements.validateItem(item, sheet, window.SR5Registry, { hasParent: true, parentName: arEntry?.name });
      if (!gv.allowed) reasons.push(...gv.reasons);
    } else if (ctx.type === "aug") {
      const aug = state.augmentations?.[ctx.index];
      const augDef = window.SR5Registry.getByName(aug?.type === "bioware" ? "bioware" : "cyberware", aug?.type === "bioware" ? "biowares" : "cyberwares", aug?.name || aug?.id);
      const isLimb = augDef?.category === "Cyberlimb";
      const baseCap = augDef?._capacity ? (augDef._capacity.per_rating ? augDef._capacity.value * (aug.rating || 1) : augDef._capacity.value) : (parseInt(String(augDef?.capacity || 0), 10) || 0);
      const installed = aug?.children || [];
      const usedCap = (isLimb ? (Number(aug.enhancedAgi || 0) + Number(aug.enhancedStr || 0) + Number(aug.enhancedArmor || 0)) : 0) + installed.reduce((s, c) => s + Number(c.capacityCost ?? 0), 0);
      const capCost = getCapacityCost(item, useRating);
      if (installed.some(c => String(c.name || "").toLowerCase() === itemNameLower)) reasons.push("Duplicate: Already installed in implant");
      const allowedCats = augDef?.allowsubsystems?.category ? ensureArray(augDef.allowsubsystems.category) : [];
      if (allowedCats.length > 0 && item.category && !allowedCats.some(c => String(c).toLowerCase() === String(item.category).toLowerCase())) {
        reasons.push(`Incompatible: ${aug.name} accepts [${allowedCats.join(", ")}] only`);
      }
      if (usedCap + capCost > baseCap) reasons.push(`Exceeds Capacity: Needs [${capCost}], [${Math.max(0, baseCap - usedCap)}] left`);
      const gv = window.SR5Requirements.validateItem(item, sheet, window.SR5Registry, { hasParent: true, parentName: aug?.name });
      if (!gv.allowed) reasons.push(...gv.reasons);

    } else if (ctx.type === "vehicle") {
      const vEntry = state.vehicles?.[ctx.index], compV = sheet.computedVehicles?.[ctx.index];
      const installed = vEntry?.mods || [], cat = item.category || "Weapons";
      const slotCost = evalWorkbenchSlots(item, useRating, ctx, state, sheet);
      if (installed.some(m => String(m.name || "").toLowerCase() === itemNameLower)) reasons.push("Duplicate: Already installed on vehicle");
      // BLOCK1B_WB_DRONE_MOD_POINTS
      const slotBucket = compV?.isDrone ? compV?.modSlots?.["Drone Mod Points"] : compV?.modSlots?.[cat];
      const slotLabel = compV?.isDrone ? "Drone Mod Points" : `${cat} slots`;
      if (slotBucket && slotCost > (slotBucket.max - slotBucket.used)) {
        reasons.push(`Exceeds ${slotLabel}: Needs ${slotCost}, ${Math.max(0, slotBucket.max - slotBucket.used)} left`);
      }
      const gv = window.SR5Requirements.validateItem(item, sheet, window.SR5Registry, { hasParent: true, parentName: vEntry?.name });
      if (!gv.allowed) reasons.push(...gv.reasons);
    }

    // NIVA2C_WB_VALIDATE_GEAR: Validate Gear [Capacity] container plugins (Goggles, Glasses, Contacts, Earbuds)
    if (ctx.type === "gear") {
      const gEntry = state.gear?.[ctx.index];
      const gDef = window.SR5Registry.getByName("gear", "gears", gEntry?.name || gEntry?.id);
      const maxCap = gDef?._capacity ? (gDef._capacity.per_rating ? gDef._capacity.value * Number(gEntry?.rating || 1) : gDef._capacity.value) : (parseInt(String(gDef?.capacity || gDef?.armorcapacity || gEntry?.rating || 4).replace(/[\[\]]/g, ""), 10) || Number(gEntry?.rating || 4));
      const installed = gEntry?.children || [];
      const usedCap = installed.reduce((s, c) => s + Number(c.capacityCost ?? 0), 0);
      const capCost = getCapacityCost(item, useRating);

      if (installed.some(c => String(c.name || "").toLowerCase() === itemNameLower)) {
        reasons.push("Duplicate: Already installed in this gear container");
      }
      if (capCost > 0 && usedCap + capCost > maxCap) {
        reasons.push(`Exceeds Capacity: Needs [${capCost}], [${Math.max(0, maxCap - usedCap)}] left`);
      }
    }

    const avCheck = window.SR5ChargenSystems.checkItemAvailability(item, state, { rating: useRating });
    if (!avCheck.allowed) reasons.push(...avCheck.reasons);
    return { allowed: reasons.length === 0, reasons, chosenMount, avInfo: avCheck };
  }

  function buildParentFormulaCtx(ctx, state, sheet, useRating, item) {
    const r = useRating != null ? useRating : modRating;
    const base = { rating: r, slots: 1 };
    if (!ctx || !state) return base;
    if (ctx.type === "vehicle") {
      const vEntry = state.vehicles?.[ctx.index];
      const vDef = window.SR5Registry.getByName("vehicles", "vehicles", vEntry?.name || vEntry?.id);
      const compV = sheet?.computedVehicles?.[ctx.index] || {};
      const parseFirstNum = (val) => {
        if (typeof val === "number") return val;
        const m = String(val ?? "").match(/-?\d+(?:\.\d+)?/);
        return m ? Number(m[0]) : 0;
      };
      base.body = parseFirstNum(compV.stats?.body ?? vDef?.body ?? 0);
      base.armor = parseFirstNum(compV.stats?.armor ?? vDef?.armor ?? 0);
      base.handling = parseFirstNum(compV.stats?.handling ?? vDef?.handling ?? 0);
      base.speed = parseFirstNum(compV.stats?.speed ?? vDef?.speed ?? 0);
      base.acceleration = parseFirstNum(compV.stats?.accel ?? compV.stats?.acceleration ?? vDef?.accel ?? 0);
      base.pilot = parseFirstNum(compV.stats?.pilot ?? vDef?.pilot ?? 0);
      base.sensor = parseFirstNum(compV.stats?.sensor ?? vDef?.sensor ?? 0);
      base.seats = parseFirstNum(vDef?.seats ?? 0);
      base.vehicleCost = vDef ? window.SR5Formula.evalCost(vDef, { rating: 1 }) : 0;
      base.parentCost = base.vehicleCost;
    } else if (ctx.type === "weapon") {
      const wEntry = state.weapons?.[ctx.index];
      const wDef = window.SR5Registry.getByName("weapons", "weapons", wEntry?.name || wEntry?.id);
      base.weaponCost = wDef ? window.SR5Formula.evalCost(wDef, { rating: 1 }) : 0;
      base.parentCost = base.weaponCost;
    } else if (ctx.type === "armor") {
      const arEntry = state.armors?.[ctx.index];
      const arDef = window.SR5Registry.getByName("armor", "armors", arEntry?.name || arEntry?.id);
      base.armor = Number(arDef?.armor || 0);
      base.armorCost = arDef ? window.SR5Formula.evalCost(arDef, { rating: 1 }) : 0;
      base.parentCost = base.armorCost;
    } else if (ctx.type === "gear") {
      const gEntry = state.gear?.[ctx.index];
      const gDef = window.SR5Registry.getByName("gear", "gears", gEntry?.name || gEntry?.id);
      base.gearCost = gDef ? window.SR5Formula.evalCost(gDef, { rating: Number(gEntry?.rating || 1) }) : 0;
      base.parentCost = base.gearCost;
      base.childrenCost = (gEntry?.children || []).reduce((s, ch) => s + Number(ch.cost ?? 0), 0);
    }
    if (item && item.slots != null) {
      const resolvedSlots = window.SR5Formula.resolveDynamicNumber(item.slots, base);
      base.slots = Math.max(0, Math.round(resolvedSlots || 0));
    }
    return base;
  }

  function evalWorkbenchCost(it, useRating, ctx, state, sheet) {
    const fCtx = buildParentFormulaCtx(ctx || activeCtx, state || window.AppStore?.state, sheet, useRating, it);
    return Math.max(0, Math.round(window.SR5Formula.evalCost(it, fCtx)));
  }

  function evalWorkbenchSlots(it, useRating, ctx, state, sheet) {
    if (!it || it.slots == null) return 1;
    const fCtx = buildParentFormulaCtx(ctx || activeCtx, state || window.AppStore?.state, sheet, useRating);
    return Math.max(0, Math.round(window.SR5Formula.resolveDynamicNumber(it.slots, fCtx)));
  }

  function isHiddenZeroBuiltIn(item) {
    if (!item || typeof item !== "object") return false;
    if (!Object.prototype.hasOwnProperty.call(item, "hide")) return false;
    const raw = String(item._cost?.raw ?? item.cost ?? "0").trim();
    return raw === "" || raw === "0";
  }

  function getCandidatesForType(ctx, state) {
    const hasHide = (it) => Boolean(it && typeof it === "object" && Object.prototype.hasOwnProperty.call(it, "hide"));
    if (ctx.type === "weapon") {
      return window.SR5Registry.getCollection("weapons", "accessories").filter(a => !isHiddenZeroBuiltIn(a));
    }
    if (ctx.type === "armor") {
      const arEntry = state.armors?.[ctx.index];
      const arDef = window.SR5Registry.getByName("armor", "armors", arEntry?.name || arEntry?.id);
      const allowedModCats = new Set(["General", ""]);
      if (arDef?.addmodcategory) {
        for (const c of window.SR5Registry.ensureArray(arDef.addmodcategory)) {
          if (c) allowedModCats.add(String(c));
        }
      }
      return window.SR5Registry.getCollection("armor", "mods").filter(m => {
        if (hasHide(m)) return false;
        const mCat = String(m.category || "");
        return allowedModCats.has(mCat);
      });
    }
    if (ctx.type === "aug") {
      return window.SR5Registry.getCollection("cyberware", "cyberwares").filter(c => !hasHide(c) && String(c.capacity || "").includes("["));
    }
    if (ctx.type === "vehicle") return [
      ...window.SR5Registry.getCollection("vehicles", "weaponmounts").filter(m => !isHiddenZeroBuiltIn(m)),
      ...window.SR5Registry.getCollection("vehicles", "weaponmountmods").filter(m => !isHiddenZeroBuiltIn(m)),
      ...window.SR5Registry.getCollection("vehicles", "mods").filter(m => m.category !== "Model-Specific" && !isHiddenZeroBuiltIn(m))
    ];
    if (ctx.type === "gear") {
      // NIVA2C_WB_CANDIDATES_GEAR: Läs addoncategory direkt från rena databasen (gear.json)
      const gEntry = state.gear?.[ctx.index];
      const gDef = window.SR5Registry.getByName("gear", "gears", gEntry?.name || gEntry?.id);
      const allGears = window.SR5Registry.getCollection("gear", "gears").filter(g => !hasHide(g));
      const allowedCats = new Set();

      if (gDef?.addoncategory) {
        for (const ac of window.SR5Registry.ensureArray(gDef.addoncategory)) {
          if (!ac || ac === "Custom") continue;
          allowedCats.add(ac);
          if (ac === "Sensors") allowedCats.add("Sensor Functions");
        }
      }
      const pCat = String(gDef?.category || "");
      if (pCat === "Commlinks") {
        ["Commlink Accessories", "Commlink Apps", "Commlink/Cyberdeck Form Factors", "Electronic Modification", "Matrix Accessories"].forEach(c => allowedCats.add(c));
      } else if (pCat === "Cyberdecks") {
        ["Cyberdeck Modules", "Commlink/Cyberdeck Form Factors", "Electronic Modification", "Matrix Accessories"].forEach(c => allowedCats.add(c));
      } else if (pCat === "Rigger Command Consoles") {
        ["Electronic Modification", "Matrix Accessories", "Autosofts"].forEach(c => allowedCats.add(c));
      }

      if (allowedCats.size === 0) {
        if (pCat === "Vision Devices") allowedCats.add("Vision Enhancements");
        else if (pCat === "Audio Devices") { allowedCats.add("Audio Enhancements"); allowedCats.add("Sensor Functions"); }
        else if (pCat === "Sensor Housings") allowedCats.add("Sensor Functions");
      }

      if (allowedCats.size > 0) {
        return allGears.filter(g => allowedCats.has(g.category));
      }
      return allGears.filter(g => ["Vision Enhancements", "Audio Enhancements", "Sensor Functions", "Electronics Accessories", "Electronic Modification"].includes(g.category));
    }
    return [];
  }

  function mapVehicleCategoryToZone(cat) {
    const c = String(cat || "Weapons").toLowerCase();
    if (c === "powertrain" || c === "handling" || c === "speed" || c === "acceleration") return "Powertrain";
    if (c === "protection" || c === "armor") return "Protection";
    if (c === "weapons" || c === "size" || c === "visibility" || c === "flexibility" || c === "control") return "Weapons";
    if (c === "electromagnetic" || c === "sensor") return "Electromagnetic";
    if (c === "cosmetic") return "Cosmetic";
    return "Body";
  }

  function detectArmorCoverage(name, category) {
    const t = `${name || ""} ${category || ""}`.toLowerCase();
    if (/\b(helmet|ballistic mask|mask|helm|hat|cap|visor|hood)\b/i.test(t) && !/full body|jumpsuit|suit/i.test(t)) {
      return ["Head"];
    }
    if (/\b(forearm|bracer|glove|gauntlet|ppp arms|arm guard|shield)\b/i.test(t)) {
      return ["Arms"];
    }
    if (/\b(boot|greave|pant|trouser|ppp legs|shin|leg guard)\b/i.test(t)) {
      return ["Legs"];
    }
    if (/\b(vest|corset|bustier|chest|ppp vitals|cuirass)\b/i.test(t)) {
      return ["Torso"];
    }
    if (/\b(jacket|coat|greatcoat|trench|shirt|cloak|poncho|cape|parka|duster)\b/i.test(t)) {
      return ["Torso", "Arms"];
    }
    if (/\b(full body|jumpsuit|chameleon|mil-spec|riot control|swat|hardened|security armor|space|diving)\b/i.test(t)) {
      return ["Head", "Torso", "Arms", "Legs"];
    }
    // Suits, dresses, standard armor clothing -> Torso, Arms, Legs
    return ["Torso", "Arms", "Legs"];
  }

  function mapArmorModToBodyZone(item, coveredZones) {
    const t = `${item?.name || ""} ${item?.category || ""}`.toLowerCase();
    const has = (z) => !coveredZones || coveredZones.includes(z);

    // Huvud-specifika moddar (Helmet, Ballistic Mask, Optics, Audio, Air Tank)
    if (/helmet|mask|nightshade|visor|air tank|contact|vision|audio|sensor/i.test(t)) {
      return has("Head") ? "Head" : null;
    }
    // Arm-/fick-/verktygsmoddar
    if (/gear access|pocket|auto-injector|micro-hardpoint|shock frill|shock weave|pulse weave|conceal/i.test(t)) {
      if (has("Arms")) return "Arms";
      if (has("Torso")) return "Torso";
      return coveredZones?.[0] || "Torso";
    }
    // Ytbehandling / ben / mobilitet / camo
    if (/ruthenium|voidblack|fresnel|mirror|electrochromic|feedback|ar fashion|illuminat|restrictive|rapid transit|leather|newest|responsive interface/i.test(t)) {
      if (has("Legs")) return "Legs";
      if (has("Torso")) return "Torso";
      return coveredZones?.[0] || "Torso";
    }
    // Torso / motstånd / foder / kärnskydd
    if (has("Torso")) return "Torso";
    return coveredZones?.[0] || "Torso";
  }

  // Helkropps-porträttskiss (SVG-mockup) för rustning med kroppsdels-markering (Paper Doll-princip)
  function renderArmorPortraitSvg(ctx, meta, zones) {
    const W = 380, H = 490;
    const covered = meta.coveredZones || ["Torso", "Arms", "Legs"];
    const isCovered = (zId) => covered.includes(zId);
    const isModded = (zId) => {
      const z = zones.find(x => x.id === zId);
      return Boolean(z && z.installed.length > 0);
    };
    const partStroke = (zId) => !isCovered(zId) ? "#5a6270" : (isModded(zId) ? "#FF9442" : "#7ad4e6");
    const partFill = (zId) => !isCovered(zId) ? "rgba(90,98,112,0.04)" : (isModded(zId) ? "rgba(255,148,66,0.16)" : "rgba(122,212,230,0.12)");
    const partOpacity = (zId) => isCovered(zId) ? "1" : "0.24";

    return `
      <div class="w-full rounded overflow-hidden" style="background: radial-gradient(circle at 50% 42%, rgba(30,36,46,0.95), rgba(14,17,23,0.98)); border: 1px solid var(--md-outline-variant);">
        <svg viewBox="0 0 ${W} ${H}" class="w-full h-auto block select-none" role="img" aria-label="${escHtml(meta.name)} Full-Profile Armor Schematic">
          <defs>
            <pattern id="wb-armor-grid-${ctx.index}" width="22" height="22" patternUnits="userSpaceOnUse">
              <path d="M 22 0 L 0 0 0 22" fill="none" stroke="rgba(122,212,230,0.06)" stroke-width="1" />
            </pattern>
          </defs>
          <rect width="${W}" height="${H}" fill="url(#wb-armor-grid-${ctx.index})" />
          <!-- HUD corner brackets -->
          <path d="M 12 30 L 12 12 L 30 12 M 350 12 L 368 12 L 368 30 M 12 460 L 12 478 L 30 478 M 350 478 L 368 478 L 368 460" fill="none" stroke="#656d7a" stroke-width="1.6" />
          <text x="22" y="30" fill="#8b95a5" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700">COVERAGE: ${escHtml(covered.join(" / ").toUpperCase())}</text>

          <!-- HEAD ZONE -->
          <g opacity="${partOpacity("Head")}">
            <path d="M 164 62 Q 190 42 216 62 L 214 96 Q 190 106 166 96 Z" fill="${partFill("Head")}" stroke="${partStroke("Head")}" stroke-width="2" />
            <path d="M 171 74 L 209 74 L 205 85 L 175 85 Z" fill="rgba(122,212,230,0.22)" stroke="${partStroke("Head")}" stroke-width="1.2" />
            <rect x="176" y="102" width="28" height="14" rx="2" fill="${partFill("Head")}" stroke="${partStroke("Head")}" stroke-width="1.4" />
          </g>

          <!-- TORSO ZONE -->
          <g opacity="${partOpacity("Torso")}">
            <polygon points="146,120 234,120 228,236 190,250 152,236" fill="${partFill("Torso")}" stroke="${partStroke("Torso")}" stroke-width="2.2" />
            <polygon points="158,136 222,136 216,188 190,198 164,188" fill="rgba(255,148,66,0.08)" stroke="${partStroke("Torso")}" stroke-width="1.2" stroke-dasharray="5 3" />
            <line x1="190" y1="120" x2="190" y2="250" stroke="${partStroke("Torso")}" stroke-opacity="0.4" stroke-width="1.2" stroke-dasharray="4 4" />
            <rect x="150" y="238" width="80" height="18" rx="2" fill="${partFill("Torso")}" stroke="${partStroke("Torso")}" stroke-width="1.6" />
          </g>

          <!-- ARMS ZONE -->
          <g opacity="${partOpacity("Arms")}">
            <polygon points="122,126 166,114 176,136 132,152" fill="${partFill("Arms")}" stroke="${partStroke("Arms")}" stroke-width="2" />
            <polygon points="258,126 214,114 204,136 248,152" fill="${partFill("Arms")}" stroke="${partStroke("Arms")}" stroke-width="2" />
            <polygon points="126,148 148,150 134,254 114,250" fill="${partFill("Arms")}" stroke="${partStroke("Arms")}" stroke-width="1.8" />
            <polygon points="254,148 232,150 246,254 266,250" fill="${partFill("Arms")}" stroke="${partStroke("Arms")}" stroke-width="1.8" />
          </g>

          <!-- LEGS ZONE -->
          <g opacity="${partOpacity("Legs")}">
            <polygon points="152,256 186,256 180,368 144,368" fill="${partFill("Legs")}" stroke="${partStroke("Legs")}" stroke-width="2" />
            <polygon points="194,256 228,256 236,368 200,368" fill="${partFill("Legs")}" stroke="${partStroke("Legs")}" stroke-width="2" />
            <rect x="150" y="328" width="28" height="22" rx="3" fill="${partFill("Legs")}" stroke="${partStroke("Legs")}" stroke-width="1.2" />
            <rect x="202" y="328" width="28" height="22" rx="3" fill="${partFill("Legs")}" stroke="${partStroke("Legs")}" stroke-width="1.2" />
            <polygon points="144,368 180,368 178,434 134,434 138,414" fill="${partFill("Legs")}" stroke="${partStroke("Legs")}" stroke-width="2" />
            <polygon points="200,368 236,368 242,414 246,434 202,434" fill="${partFill("Legs")}" stroke="${partStroke("Legs")}" stroke-width="2" />
          </g>

          <text x="22" y="468" fill="#8b95a5" font-family="JetBrains Mono, monospace" font-size="10">${escHtml(meta.hudFooter || "")}</text>
          <text x="358" y="468" text-anchor="end" fill="#656d7a" font-family="JetBrains Mono, monospace" font-size="9">MOCKUP</text>
        </svg>
      </div>
    `;
  }

  // Landskapsskiss (SVG-platshållare per DB-kategori) med interaktiva zonmarkeringar
  function renderLandscapeBlueprintSvg(ctx, meta, zones) {
    const W = 920, H = 220;
    const isModded = (zId) => {
      const z = zones.find(x => x.id === zId);
      return Boolean(z && (z.installed.length > 0 || (z.builtIn && z.builtIn.length > 0)));
    };
    const zoneColor = (zId) => isModded(zId) ? "#FF9442" : "#7ad4e6";
    const zoneLabel = (zId, fallback) => {
      const z = zones.find(x => x.id === zId);
      if (!z) return fallback;
      const cnt = z.installed.length + (z.builtIn ? z.builtIn.length : 0);
      return cnt > 0 ? `${z.shortLabel || z.label} [${cnt}]` : (z.shortLabel || z.label);
    };

    const allInstalledMods = [];
    for (const z of (zones || [])) {
      for (const bi of (z.builtIn || [])) {
        const biName = typeof bi === "string" ? bi : (bi?.name || bi?.label || "");
        if (biName) allInstalledMods.push({ name: biName, mount: z.id });
      }
      for (const inst of (z.installed || [])) {
        const instName = typeof inst === "string" ? inst : (inst?.name || inst?.label || "");
        if (instName) allInstalledMods.push({ name: instName, mount: inst?.mount || z.id });
      }
    }

    if (window.SR5Schematics && typeof window.SR5Schematics.renderCompositeSvg === "function") {
      const styleCfg = meta.schematicStyle || {};
      const curFinish = styleCfg.finish || "default";
      const curCallsign = styleCfg.callsign || "";
      const curGrid = styleCfg.showGrid !== false;
      const curCallouts = styleCfg.showCallouts !== false;
      const comp = window.SR5Schematics.renderCompositeSvg(ctx.type, meta, {
        installedMods: allInstalledMods,
        zones,
        showCallouts: curCallouts,
        showGrid: curGrid,
        schematicStyle: styleCfg,
        compact: false,
        printMode: false,
        uid: `wb_${ctx.type}_${ctx.index}`
      });
      const mfrBrand = comp.mfr?.displayBrand || comp.mfr?.name || "";
      const mfrBtn = (comp.mfr && comp.mfr.dossierQuery)
        ? `<button type="button" onclick="SR5SchematicManufacturers.openManufacturerDossier('${comp.mfr.key}')" class="md-btn-outlined py-0.5 px-2 text-[10px] mono" title="Open ${escHtml(mfrBrand)} in World Overview Faction Dossiers">${escHtml(mfrBrand)} Dossier &rarr;</button>`
        : "";
      const modCountBadge = comp.renderedMods.length > 0
        ? `<span class="md-badge-tertiary px-2 py-0.5 text-[10px] mono font-bold">${comp.renderedMods.length} Live Mod Layer${comp.renderedMods.length === 1 ? "" : "s"}</span>`
        : "";
      const finishOpts = [
        ["default", "Finish: Default HUD"],
        ["stealth", "Finish: Stealth Matte"],
        ["chrome", "Finish: Chrome Alloy"],
        ["desert", "Finish: Desert Tan"],
        ["crimson", "Finish: Crimson Ops"],
        ["corp", "Finish: Corp Emerald"]
      ];
      return `
        <div class="w-full rounded overflow-hidden" style="${comp.backgroundStyle}">
          <div class="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b" style="border-color: rgba(122,212,230,0.18); background: rgba(10,13,20,0.68);">
            <div class="flex flex-wrap items-center gap-1.5">
              ${comp.hero ? `<span class="md-badge-primary px-2 py-0.5 text-[10px] mono font-bold">HERO CLASSIC</span>` : ""}
              ${modCountBadge}
              <select aria-label="CAD Finish" onchange="SR5Workbench.setSchematicStyle('${ctx.type}', ${ctx.index}, 'finish', this.value)" class="md-select text-[10px] mono py-0.5 px-1.5" style="min-height: 24px;">
                ${finishOpts.map(([val, lbl]) => `<option value="${val}" ${curFinish === val ? "selected" : ""}>${lbl}</option>`).join("")}
              </select>
              <input type="text" maxlength="18" value="${escAttr(curCallsign)}" placeholder="Callsign..."
                onchange="SR5Workbench.setSchematicStyle('${ctx.type}', ${ctx.index}, 'callsign', this.value)"
                class="md-input text-[10px] mono py-0.5 px-2 w-32" style="min-height: 24px;" title="Custom CAD stencil callsign (max 18 chars)" />
              <button type="button" onclick="SR5Workbench.setSchematicStyle('${ctx.type}', ${ctx.index}, 'showGrid', ${!curGrid})"
                class="px-1.5 py-0.5 rounded text-[10px] mono border ${curGrid ? "md-badge-secondary" : "opacity-50"}" style="border-color: rgba(122,212,230,0.28);" title="Toggle CAD Grid">GRID</button>
              <button type="button" onclick="SR5Workbench.setSchematicStyle('${ctx.type}', ${ctx.index}, 'showCallouts', ${!curCallouts})"
                class="px-1.5 py-0.5 rounded text-[10px] mono border ${curCallouts ? "md-badge-secondary" : "opacity-50"}" style="border-color: rgba(122,212,230,0.28);" title="Toggle Mod Callouts">LABELS</button>
            </div>
            <div>${mfrBtn}</div>
          </div>
          ${comp.svg}
        </div>
      `;
    }

    const ph = window.SR5Schematics
      ? window.SR5Schematics.getPlaceholder(ctx.type, meta)
      : { key: ctx.type, label: String(ctx.type || "ITEM").toUpperCase(), silhouette: "", anchors: [] };

    const silhouette = ph.silhouette || "";
    let callouts = "";

    if (Array.isArray(ph.anchors) && ph.anchors.length > 0) {
      callouts = ph.anchors.filter(p => zones.some(z => z.id === p.id)).map(p => `
        <g>
          <circle cx="${p.cx}" cy="${p.cy}" r="4.2" fill="${zoneColor(p.id)}" />
          <polyline points="${p.cx},${p.cy} ${p.x2},${p.y2} ${p.x3},${p.y2}" fill="none" stroke="${zoneColor(p.id)}" stroke-width="1.2" opacity="0.9" />
          <text x="${p.tx}" y="${p.ty}" fill="${zoneColor(p.id)}" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">${escHtml(zoneLabel(p.id, p.id.toUpperCase()))}</text>
        </g>
      `).join("");
    } else {
      const gPts = zones.slice(0, 4).map((z, i) => {
        const left = i % 2 === 0;
        const rowY = i < 2 ? 52 : 168;
        return {
          id: z.id,
          cx: left ? 380 : 540,
          cy: i < 2 ? 84 : 140,
          x2: left ? 255 : 665,
          y2: rowY,
          x3: left ? 30 : 890,
          tx: left ? 34 : 672,
          ty: rowY - 6
        };
      });
      callouts = gPts.map(p => `
        <g>
          <circle cx="${p.cx}" cy="${p.cy}" r="4.2" fill="${zoneColor(p.id)}" />
          <polyline points="${p.cx},${p.cy} ${p.x2},${p.y2} ${p.x3},${p.y2}" fill="none" stroke="${zoneColor(p.id)}" stroke-width="1.2" />
          <text x="${p.tx}" y="${p.ty}" fill="${zoneColor(p.id)}" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">${escHtml(zoneLabel(p.id, p.id.toUpperCase()))}</text>
        </g>
      `).join("");
    }

    return `
      <div class="w-full rounded overflow-hidden" style="background: radial-gradient(circle at 50% 45%, rgba(30,36,46,0.95), rgba(14,17,23,0.98)); border: 1px solid var(--md-outline-variant);">
        <svg viewBox="0 0 ${W} ${H}" class="w-full h-auto block select-none" role="img" aria-label="${escHtml(meta.name)} Tactical Blueprint">
          <defs>
            <pattern id="wb-grid-${ctx.type}-${ctx.index}" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(122,212,230,0.06)" stroke-width="1" />
            </pattern>
          </defs>
          <rect width="${W}" height="${H}" fill="url(#wb-grid-${ctx.type}-${ctx.index})" />
          <!-- HUD corner brackets -->
          <path d="M 12 28 L 12 12 L 28 12 M 892 12 L 908 12 L 908 28 M 12 192 L 12 208 L 28 208 M 892 208 L 908 208 L 908 192" fill="none" stroke="#656d7a" stroke-width="1.5" />
          <text x="24" y="200" fill="#8b95a5" font-family="JetBrains Mono, monospace" font-size="10">${escHtml(meta.hudFooter || "")}</text>
          <text x="896" y="200" text-anchor="end" fill="#656d7a" font-family="JetBrains Mono, monospace" font-size="10">PLACEHOLDER // ${escHtml(ph.label)}</text>
          ${silhouette}
          ${callouts}
        </svg>
      </div>
    `;
  }

  function buildZonesForItem(ctx, state, sheet) {
    const candidates = getCandidatesForType(ctx, state);
    const legalAll = [];
    for (const item of candidates) {
      const val = validateModCandidate(item, state, sheet, ctx, modRating);
      if (val.allowed) legalAll.push({ item, val });
    }
    legalAll.sort((a, b) => String(a.item.name || "").localeCompare(String(b.item.name || "")));

    if (ctx.type === "weapon") {
      const wEntry = state.weapons?.[ctx.index];
      const wDef = window.SR5Registry.getByName("weapons", "weapons", wEntry?.name || wEntry?.id);
      const builtIn = wDef?.accessories?.accessory ? window.SR5Registry.ensureArray(wDef.accessories.accessory) : [];
      const availMounts = wDef?.accessorymounts?.mount ? window.SR5Registry.ensureArray(wDef.accessorymounts.mount) : [];
      const installed = (wEntry?.accessories || []).map((a, idx) => ({ ...a, _idx: idx }));
      const zoneNames = wDef?.type === "Melee" ? ["Internal"] : [...availMounts, "Internal"];
      const uniqueZones = [...new Set(zoneNames)];

      return uniqueZones.map(zName => {
        const zLower = zName.toLowerCase();
        const zInstalled = installed.filter(a => String(a.mount || "Internal").toLowerCase() === zLower);
        const zBuiltIn = builtIn.filter(b => {
          const bName = typeof b === "object" ? b.name : b;
          let bMount = typeof b === "object" ? b.mount : null;
          if (!bMount) {
            const defA = window.SR5Registry.getByName("weapons", "accessories", bName);
            const opts = parseMountOptions(defA?.mount);
            bMount = opts.length === 1 ? opts[0] : "Internal";
          }
          return String(bMount || "Internal").toLowerCase() === zLower;
        }).map(b => (typeof b === "object" ? b.name : b));

        const zLegal = collapseNamedTiers(
          legalAll.filter(({ item }) => {
            const req = parseMountOptions(item.mount);
            if (zLower === "internal") return req.length === 0 || acceptsInternalMount(item.mount);
            return req.some(r => r.toLowerCase() === zLower);
          }),
          installed
        );

        const occupied = zLower !== "internal" && (zInstalled.length > 0 || zBuiltIn.length > 0);
        return {
          id: zName,
          label: zName === "Internal" ? "Internal / General" : `${zName} Mount`,
          shortLabel: zName.toUpperCase(),
          badge: zLower === "internal" ? `${zInstalled.length} installed` : (occupied ? "OCCUPIED" : "OPEN"),
          badgeTone: occupied ? "md-badge-tertiary" : "md-badge-secondary",
          builtIn: zBuiltIn,
          installed: zInstalled.map(a => {
            const rInfo = getModRatingInfo("weapon", a);
            const cleanLabel = rInfo.namedTier ? rInfo.namedTier.displayBase : a.name;
            return { idx: a._idx, label: cleanLabel, sub: "", ratingInfo: rInfo };
          }),
          legal: occupied ? [] : zLegal,
          forcedMount: zName
        };
      });
    }

    if (ctx.type === "vehicle") {
      const vEntry = state.vehicles?.[ctx.index];
      const compV = sheet.computedVehicles?.[ctx.index] || {};
      const installed = (vEntry?.mods || []).map((m, idx) => ({ ...m, _idx: idx }));
      const zoneDefs = [
        { id: "Powertrain",      label: "Powertrain",               shortLabel: "POWERTRAIN" },
        { id: "Protection",      label: "Protection & Armor",       shortLabel: "PROTECTION" },
        { id: "Weapons",         label: "Weapons & Mounts",         shortLabel: "WEAPONS" },
        { id: "Body",            label: "Body & Chassis",           shortLabel: "BODY" },
        { id: "Electromagnetic", label: "Electromagnetic & Sensors",shortLabel: "ELECTRO / SENSORS" },
        { id: "Cosmetic",        label: "Cosmetic & Interior",      shortLabel: "COSMETIC" }
      ];
      return zoneDefs.map(zd => {
        const zInstalled = installed.filter(m => mapVehicleCategoryToZone(m.category) === zd.id);
        const zLegal = legalAll.filter(({ item }) => mapVehicleCategoryToZone(item.category) === zd.id);
        const slotBucket = compV?.isDrone ? compV?.modSlots?.["Drone Mod Points"] : compV?.modSlots?.[zd.id];
        const badge = slotBucket ? `${slotBucket.used}/${slotBucket.max} slots` : `${zInstalled.length} installed`;
        return {
          id: zd.id,
          label: zd.label,
          shortLabel: zd.shortLabel,
          badge,
          badgeTone: zInstalled.length > 0 ? "md-badge-primary" : "md-badge-secondary",
          builtIn: [],
          installed: zInstalled.map(m => ({ idx: m._idx, label: m.name, sub: `${m.slots || 1}s`, ratingInfo: getModRatingInfo("vehicle", m) })),
          legal: zLegal,
          forcedMount: null
        };
      });
    }

    if (ctx.type === "armor") {
      const arEntry = state.armors?.[ctx.index];
      const arDef = window.SR5Registry.getByName("armor", "armors", arEntry?.name || arEntry?.id);
      const covered = detectArmorCoverage(arEntry?.name || arDef?.name, arDef?.category);
      const installed = (arEntry?.mods || []).map((m, idx) => ({ ...m, _idx: idx }));
      const allBodyZones = [
        { id: "Head",  label: "Head / Helmet & Optics",     shortLabel: "HEAD" },
        { id: "Torso", label: "Torso / Core & Resistance",  shortLabel: "TORSO" },
        { id: "Arms",  label: "Arms / Utility & Pockets",   shortLabel: "ARMS" },
        { id: "Legs",  label: "Legs / Coating & Mobility",  shortLabel: "LEGS" }
      ];
      const activeZones = allBodyZones.filter(z => covered.includes(z.id));
      return activeZones.map(zd => {
        const zInstalled = installed.filter(m => mapArmorModToBodyZone(m, covered) === zd.id);
        const zLegal = collapseNamedTiers(
          legalAll.filter(({ item }) => mapArmorModToBodyZone(item, covered) === zd.id),
          installed
        );
        return {
          id: zd.id,
          label: zd.label,
          shortLabel: zd.shortLabel,
          badge: `${zInstalled.length} installed`,
          badgeTone: zInstalled.length > 0 ? "md-badge-primary" : "md-badge-secondary",
          builtIn: [],
          installed: zInstalled.map(m => {
            const rInfo = getModRatingInfo("armor", m);
            const cleanLabel = rInfo.namedTier ? rInfo.namedTier.displayBase : m.name;
            return { idx: m._idx, label: cleanLabel, sub: `Cap [${m.capacityCost ?? 0}]`, ratingInfo: rInfo };
          }),
          legal: zLegal,
          forcedMount: null
        };
      });
    }

    // Gear & Augmentations: group cleanly by DB category
    const parentEntry = ctx.type === "aug" ? state.augmentations?.[ctx.index] : state.gear?.[ctx.index];
    const installed = (parentEntry?.children || []).map((c, idx) => {
      const cDef = ctx.type === "gear" ? window.SR5Registry.getByName("gear", "gears", c.name || c.id) : null;
      return { ...c, _idx: idx, _cat: cDef?.category || "Capacity Plugins" };
    });
    const catSet = new Set();
    legalAll.forEach(({ item }) => catSet.add(item.category || "Capacity Plugins"));
    installed.forEach(c => { if (c._cat) catSet.add(c._cat); });
    if (catSet.size === 0) catSet.add("Capacity Plugins");
    const cats = [...catSet];

    return cats.map((catName, cIdx) => {
      const zLegal = legalAll.filter(({ item }) => (item.category || "Capacity Plugins") === catName);
      const zInstalled = ctx.type === "gear"
        ? installed.filter(c => c._cat === catName)
        : (cIdx === 0 ? installed : []);
      return {
        id: catName,
        label: catName,
        shortLabel: catName.toUpperCase().slice(0, 18),
        badge: `${zInstalled.length} installed`,
        badgeTone: zInstalled.length > 0 ? "md-badge-primary" : "md-badge-secondary",
        builtIn: [],
        installed: zInstalled.map(c => ({ idx: c._idx, label: c.name, sub: `Cap [${c.capacityCost ?? 0}]`, ratingInfo: getModRatingInfo(ctx.type, c) })),
        legal: zLegal,
        forcedMount: null
      };
    });
  }

  function lookupModDef(type, modObjOrName) {
    const idOrName = typeof modObjOrName === "object" ? (modObjOrName.id || modObjOrName.name) : modObjOrName;
    const nameOnly = typeof modObjOrName === "object" ? modObjOrName.name : modObjOrName;
    let def = idOrName ? (window.SR5Registry.getById(idOrName) || null) : null;
    if (!def && type === "weapon") def = window.SR5Registry.getByName("weapons", "accessories", nameOnly);
    else if (!def && type === "armor") def = window.SR5Registry.getByName("armor", "mods", nameOnly);
    else if (!def && type === "aug") def = window.SR5Registry.getByName("cyberware", "cyberwares", nameOnly);
    else if (!def && type === "vehicle") def = window.SR5Registry.getByName("vehicles", "mods", nameOnly) || window.SR5Registry.getByName("vehicles", "weaponmounts", nameOnly) || window.SR5Registry.getByName("vehicles", "weaponmountmods", nameOnly);
    else if (!def && type === "gear") def = window.SR5Registry.getByName("gear", "gears", nameOnly);
    return def;
  }

  // Identifierar namngivna rating-serier i DB (t.ex. "Liner - Fire Resistance (1)..(6)" och "Gas-Vent 1..3 System")
  function parseNamedTier(name) {
    const nm = String(name || "");
    const liner = nm.match(/^(Liner\s*-\s*.+?)\s*\((\d+)\)$/i);
    if (liner) {
      return {
        key: liner[1].toLowerCase(),
        displayBase: liner[1],
        rating: Number(liner[2]),
        min: 1,
        max: 6,
        buildName: (r) => `${liner[1]} (${r})`
      };
    }
    const gasVent = nm.match(/^(Gas-Vent)\s+([1-3])\s+(System(?:\s*\(2050\))?)$/i);
    if (gasVent) {
      const is2050 = /2050/.test(gasVent[3]);
      return {
        key: `${gasVent[1]} ${gasVent[3]}`.toLowerCase(),
        displayBase: `${gasVent[1]} ${gasVent[3]}`,
        rating: Number(gasVent[2]),
        min: is2050 ? 2 : 1,
        max: 3,
        buildName: (r) => `${gasVent[1]} ${r} ${gasVent[3]}`
      };
    }
    return null;
  }

  function getModRatingInfo(type, modObj) {
    const tier = parseNamedTier(modObj?.name);
    if (tier) {
      return { rated: true, current: tier.rating, min: tier.min, max: tier.max, namedTier: tier };
    }
    const def = lookupModDef(type, modObj);
    if (!def) return { rated: false, current: Number(modObj?.rating || 1), min: 1, max: 1 };
    const rawMax = Number(def.maxrating || def.rating || 0);
    if (rawMax > 1) return { rated: true, current: Number(modObj?.rating || 1), min: 1, max: rawMax };
    const costStr = String(def._cost?.raw ?? def.cost ?? "");
    if (costStr.startsWith("FixedValues(")) {
      const vals = def._cost?.values;
      const cnt = Array.isArray(vals) ? vals.length : costStr.slice(12, -1).split(",").length;
      if (cnt > 1) return { rated: true, current: Number(modObj?.rating || 1), min: 1, max: cnt };
    }
    if (/\bRating\b/i.test(`${costStr} ${def.capacity || ""} ${def.armorcapacity || ""} ${def.slots || ""}`)) {
      return { rated: true, current: Number(modObj?.rating || 1), min: 1, max: 6 };
    }
    return { rated: false, current: Number(modObj?.rating || 1), min: 1, max: 1 };
  }

  function collapseNamedTiers(legalList, installedList) {
    const installedTierKeys = new Set(
      (installedList || []).map(m => parseNamedTier(m?.name)?.key).filter(Boolean)
    );
    const seenTierKeys = new Set();
    return legalList.filter(({ item }) => {
      const tier = parseNamedTier(item?.name);
      if (!tier) return true;
      if (installedTierKeys.has(tier.key)) return false;
      if (tier.rating !== tier.min) return false;
      if (seenTierKeys.has(tier.key)) return false;
      seenTierKeys.add(tier.key);
      return true;
    });
  }

  function formatModOptionLabel(type, item) {
    const tier = parseNamedTier(item?.name);
    if (tier) return `${tier.displayBase} (R${tier.min}-${tier.max})`;
    const rInfo = getModRatingInfo(type, item);
    if (rInfo.rated) return `${item.name} (R1-${rInfo.max})`;
    return item.name;
  }

  function formatModCostLabel(item, cost, ctx) {
    const raw = String(item?._cost?.raw ?? item?.cost ?? "").trim();
    if (/^Variable\(/i.test(raw)) {
      const m = raw.match(/^Variable\(\s*([0-9]+)\s*-\s*([0-9]+)\s*\)$/i);
      if (m) {
        const lo = Number(m[1]), hi = Number(m[2]);
        if (hi <= 10000) return `Var ${lo.toLocaleString()}-${hi.toLocaleString()}&yen;`;
      }
      return cost > 0 ? `Var ${cost.toLocaleString()}&yen;+` : "Var";
    }
    if (cost > 0) return `${cost.toLocaleString()}&yen;`;
    if (item?.category === "Electronic Modification") return "DIY";
    if (item?.category === "Sensor Functions") return "Included";
    if (ctx?.type === "vehicle") {
      const rawSlots = String(item?.slots ?? "").trim();
      if (rawSlots.startsWith("-") || Number(item?.slots) < 0) return "Refund";
    }
    return "Free";
  }

  function renderInstalledModRow(ctx, inst) {
    const rInfo = inst.ratingInfo || { rated: false, current: 1, min: 1, max: 1 };
    const minR = rInfo.min || 1;
    const stepperHtml = rInfo.rated ? `
      <div class="inline-flex items-center gap-0.5 shrink-0">
        <button type="button" ${rInfo.current <= minR ? "disabled" : ""}
          onclick="SR5Workbench.setInstalledModRating('${ctx.type}', ${ctx.index}, ${inst.idx}, ${rInfo.current - 1})"
          class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-35" title="Decrease Rating">-</button>
        <span class="px-1 text-[11px] font-bold">R${rInfo.current}</span>
        <button type="button" ${rInfo.current >= rInfo.max ? "disabled" : ""}
          onclick="SR5Workbench.setInstalledModRating('${ctx.type}', ${ctx.index}, ${inst.idx}, ${rInfo.current + 1})"
          class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-35" title="Increase Rating (max ${rInfo.max})">+</button>
      </div>
    ` : "";
    return `
      <div class="flex items-center justify-between gap-2 px-2 py-1 rounded text-xs mono" style="background: rgba(255,148,66,0.12); border-left: 2px solid var(--cp-focus, #FF9442);">
        <span class="truncate font-semibold">${escHtml(inst.label)} ${inst.sub ? `<span class="opacity-70 font-normal">(${escHtml(inst.sub)})</span>` : ""}</span>
        <div class="inline-flex items-center gap-1 shrink-0">
          ${stepperHtml}
          <button type="button" onclick="SR5Workbench.removeFromSlot('${ctx.type}', ${ctx.index}, ${inst.idx})" class="md-icon-btn w-6 h-6 text-xs shrink-0" title="Remove mod">&times;</button>
        </div>
      </div>
    `;
  }

  function renderWorkbenchContent(ctx, state, sheet, options) {
    const opts = options || {};
    const zones = buildZonesForItem(ctx, state, sheet);
    let subtitle = "", title = "", hudFooter = "", topExtraHtml = "", meta = { name: "", category: "", isMelee: false, hudFooter: "" };

    if (ctx.type === "weapon") {
      const wEntry = state.weapons?.[ctx.index]; if (!wEntry) return "";
      const wDef = window.SR5Registry.getByName("weapons", "weapons", wEntry.name || wEntry.id);
      const compW = sheet.computedWeapons?.[ctx.index] || {};
      subtitle = "WEAPON MODS // SLOT CUSTOMIZATION";
      title = `${wEntry.name} (Acc ${compW.accuracy ?? "-"} | RC ${compW.rc ?? 0} | Pool ${compW.dicePool ?? "-"}d6)`;
      hudFooter = `${(wDef?.category || "Weapon").toUpperCase()} | DV ${compW.dv || wDef?.damage || "-"} | AP ${compW.ap ?? wDef?.ap ?? 0}`;
      meta = { name: wEntry.name, category: wDef?.category || "", ammo: wDef?.ammo || "", isMelee: wDef?.type === "Melee", hudFooter, schematicStyle: wEntry.schematicStyle || {} };
    } else if (ctx.type === "armor") {
      const arEntry = state.armors?.[ctx.index]; if (!arEntry) return "";
      const arDef = window.SR5Registry.getByName("armor", "armors", arEntry.name || arEntry.id);
      const maxCap = parseInt(String(arDef?.armorcapacity || 12), 10) || 12;
      const installed = arEntry.mods || [], usedCap = installed.reduce((s, m) => s + Number(m.capacityCost ?? 0), 0);
      const coveredZones = detectArmorCoverage(arEntry.name || arDef?.name, arDef?.category);
      subtitle = "ARMOR MODS // BODY-PART & CAPACITY CUSTOMIZATION";
      title = `${arEntry.name} — Capacity [${usedCap} / ${maxCap}]`;
      hudFooter = `ARMOR ${arDef?.armor || 0} | CAPACITY REMAINING [${Math.max(0, maxCap - usedCap)}/${maxCap}]`;
      meta = { name: arEntry.name, category: arDef?.category || "", isMelee: false, hudFooter, coveredZones, schematicStyle: arEntry.schematicStyle || {} };
    } else if (ctx.type === "vehicle") {
      const vEntry = state.vehicles?.[ctx.index]; if (!vEntry) return "";
      const vDef = window.SR5Registry.getByName("vehicles", "vehicles", vEntry.name || vEntry.id);
      const compV = sheet.computedVehicles?.[ctx.index] || {};
      subtitle = "VEHICLE & DRONE MODS // SLOT CUSTOMIZATION";
      title = `${vEntry.name} (Body ${compV.stats?.body ?? "-"} | Armor ${compV.stats?.armor ?? "-"} | Pilot ${compV.stats?.pilot ?? "-"})`;
      hudFooter = `${compV.isDrone ? "DRONE CHASSIS" : "VEHICLE CHASSIS"} | HANDLING ${compV.stats?.handling ?? "-"} | SPEED ${compV.stats?.speed ?? "-"} | SENSOR ${compV.stats?.sensor ?? "-"}`;
      meta = { name: vEntry.name, category: vDef?.category || compV.category || "", isMelee: false, hudFooter, schematicStyle: vEntry.schematicStyle || {} };
      topExtraHtml = `
        <!-- NIVA2D_WB_DRONE_WEAPON_PICKER -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs mono">
          <div class="md-card-inner px-3 py-2 flex justify-between items-center">
            <span class="font-medium">Targeting Autosoft (0-6)</span>
            <input type="number" min="0" max="6" value="${vEntry.targetingAutosoft || 0}" onchange="SR5Workbench.setVehicleAutosoft('targetingAutosoft', this.value, ${ctx.index})" class="md-input w-14 py-0.5 text-center font-bold" />
          </div>
          <div class="md-card-inner px-3 py-2 flex justify-between items-center">
            <span class="font-medium">Maneuvering Autosoft (0-6)</span>
            <input type="number" min="0" max="6" value="${vEntry.maneuverAutosoft || 0}" onchange="SR5Workbench.setVehicleAutosoft('maneuverAutosoft', this.value, ${ctx.index})" class="md-input w-14 py-0.5 text-center font-bold" />
          </div>
          <div class="md-card-inner px-3 py-2 flex items-center gap-2">
            <span class="font-medium shrink-0">Mounted Weapon:</span>
            <select onchange="SR5Workbench.setVehicleWeapon(this.value, ${ctx.index})" class="md-select text-xs flex-1 min-w-0">
              <option value="">-- None Mounted --</option>
              ${window.SR5Registry.getCollection("weapons", "weapons").filter(w => w.type === "Ranged").map(w => `<option value="${escAttr(w.name)}" ${vEntry.mountedWeapon === w.name ? 'selected' : ''}>${escHtml(w.name)} (${escHtml(w.damage)} | AP ${w.ap || 0})</option>`).join("")}
            </select>
          </div>
        </div>
      `;
    } else if (ctx.type === "gear") {
      // NIVA2C_WB_RENDER_GEAR
      const gEntry = state.gear?.[ctx.index]; if (!gEntry) return "";
      const gDef = window.SR5Registry.getByName("gear", "gears", gEntry.name || gEntry.id);
      const maxGearRating = Math.max(1, Number(gDef?.rating) || Number(gDef?.maxrating) || 1);
      const curGearRating = Math.max(1, Math.min(maxGearRating, Number(gEntry.rating || 1)));
      const maxCap = gDef?._capacity ? (gDef._capacity.per_rating ? gDef._capacity.value * curGearRating : gDef._capacity.value) : (parseInt(String(gDef?.capacity || gDef?.armorcapacity || curGearRating || 4).replace(/[\[\]]/g, ""), 10) || Number(curGearRating || 4));
      const installed = gEntry.children || [];
      const usedCap = installed.reduce((s, c) => s + Number(c.capacityCost ?? 0), 0);
      subtitle = "GEAR MODS // CAPACITY PLUGINS";
      title = `${gEntry.name} (R${curGearRating}) — Capacity [${usedCap} / ${maxCap}]`;
      hudFooter = `${(gDef?.category || "Gear").toUpperCase()} | CAPACITY REMAINING [${Math.max(0, maxCap - usedCap)}/${maxCap}]`;
      meta = { name: gEntry.name, category: gDef?.category || "", isMelee: false, hudFooter, schematicStyle: gEntry.schematicStyle || {} };
      if (maxGearRating > 1) {
        topExtraHtml = `
          <div class="md-card-inner px-3 py-2 flex items-center justify-between text-xs mono">
            <span class="font-medium">Base Item Rating (1-${maxGearRating})</span>
            <input type="number" min="1" max="${maxGearRating}" value="${curGearRating}" onchange="SR5Workbench.setGearRating(this.value, ${ctx.index})" class="md-input w-16 py-0.5 text-center font-bold" />
          </div>
        `;
      }
    } else if (ctx.type === "aug") {
      const aug = state.augmentations?.[ctx.index]; if (!aug) return "";
      const augDef = window.SR5Registry.getByName(aug.type === "bioware" ? "bioware" : "cyberware", aug.type === "bioware" ? "biowares" : "cyberwares", aug.name || aug.id);
      const isLimb = augDef?.category === "Cyberlimb";
      const baseCap = augDef?._capacity ? (augDef._capacity.per_rating ? augDef._capacity.value * (aug.rating || 1) : augDef._capacity.value) : (parseInt(String(augDef?.capacity || 0), 10) || 0);
      const metaRace = window.SR5Registry.getMetatype(state.metatype || "Human");
      const maxA = Number(metaRace?.agimax || 6), maxS = Number(metaRace?.strmax || 6);
      const cA = Number(aug.customAgi || 3), cS = Number(aug.customStr || 3), eA = Number(aug.enhancedAgi || 0), eS = Number(aug.enhancedStr || 0), eArm = Number(aug.enhancedArmor || 0);
      const installed = aug.children || [], usedCap = (isLimb ? (eA + eS + eArm) : 0) + installed.reduce((s, c) => s + Number(c.capacityCost ?? 0), 0);
      subtitle = "AUGMENTATION MODS // CAPACITY PLUGINS";
      title = `${aug.name} [${aug.grade || "Standard"}] — Capacity [${usedCap} / ${baseCap}]`;
      hudFooter = `CAPACITY REMAINING [${Math.max(0, baseCap - usedCap)}/${baseCap}] | 0.00 ESSENCE COST`;
      meta = { name: aug.name, category: augDef?.category || "", isMelee: false, hudFooter, schematicStyle: aug.schematicStyle || {} };
      if (isLimb) {
        topExtraHtml = `
          <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs mono">
            <div class="md-card-inner p-3 space-y-1.5">
              <div class="font-semibold">Agility (Max ${maxA}) &rarr; ${cA + eA}</div>
              <div class="flex justify-between items-center"><span class="md-body-sm">Custom (0 Cap):</span><input type="number" min="3" max="${maxA}" value="${cA}" onchange="SR5Workbench.setLimbStat('customAgi', this.value, ${ctx.index})" class="md-input w-14 py-0.5 text-center font-bold" /></div>
              <div class="flex justify-between items-center"><span class="md-body-sm">Enhanced ([1]/pt):</span><input type="number" min="0" max="3" value="${eA}" onchange="SR5Workbench.setLimbStat('enhancedAgi', this.value, ${ctx.index})" class="md-input w-14 py-0.5 text-center font-bold" /></div>
            </div>
            <div class="md-card-inner p-3 space-y-1.5">
              <div class="font-semibold">Strength (Max ${maxS}) &rarr; ${cS + eS}</div>
              <div class="flex justify-between items-center"><span class="md-body-sm">Custom (0 Cap):</span><input type="number" min="3" max="${maxS}" value="${cS}" onchange="SR5Workbench.setLimbStat('customStr', this.value, ${ctx.index})" class="md-input w-14 py-0.5 text-center font-bold" /></div>
              <div class="flex justify-between items-center"><span class="md-body-sm">Enhanced ([1]/pt):</span><input type="number" min="0" max="3" value="${eS}" onchange="SR5Workbench.setLimbStat('enhancedStr', this.value, ${ctx.index})" class="md-input w-14 py-0.5 text-center font-bold" /></div>
            </div>
            <div class="md-card-inner p-3 space-y-1.5">
              <div class="font-semibold">Cyberlimb Armor (+${eArm})</div>
              <div class="flex justify-between items-center"><span class="md-body-sm">Bonus (+0..3):</span><input type="number" min="0" max="3" value="${eArm}" onchange="SR5Workbench.setLimbStat('enhancedArmor', this.value, ${ctx.index})" class="md-input w-14 py-0.5 text-center font-bold" /></div>
              <div class="md-body-sm">3,000&yen; &amp; [1] Cap per point</div>
            </div>
          </div>
        `;
      }
    }

    const prefix = opts.inline ? "wb-inline" : "wb-modal";

    const getModSkillPool = () => {
      const logVal = Number(sheet?.attrs?.LOG?.total ?? 0);
      const brBonus = (window.SR5GeneralCrafting && typeof window.SR5GeneralCrafting.getBuildRepairMod === "function")
        ? Number(window.SR5GeneralCrafting.getBuildRepairMod(sheet)?.total ?? 0)
        : 0;
      const readSk = (nm) => {
        const sk = state?.skills;
        if (Array.isArray(sk)) {
          const hit = sk.find(s => String(s?.name || "").toLowerCase() === nm.toLowerCase());
          return Number(hit?.rating ?? 0);
        }
        return Number(sk?.[nm] ?? 0);
      };
      if (ctx.type === "weapon" || ctx.type === "armor") return { label: "Armorer + LOG", pool: Math.max(0, logVal + readSk("Armorer") + brBonus) };
      if (ctx.type === "vehicle") {
        const autoS = readSk("Automotive Mechanic");
        const aeroS = readSk("Aeronautics Mechanic");
        const nautS = readSk("Nautical Mechanic");
        const best = Math.max(autoS, aeroS, nautS);
        const bestNm = best === aeroS && aeroS > autoS ? "Aeronautics Mech" : (best === nautS && nautS > autoS ? "Nautical Mech" : "Automotive Mech");
        return { label: `${bestNm} + LOG`, pool: Math.max(0, logVal + best + brBonus) };
      }
      if (ctx.type === "aug") return { label: "Cybertechnology + LOG", pool: Math.max(0, logVal + readSk("Cybertechnology") + brBonus) };
      return { label: "Hardware + LOG", pool: Math.max(0, logVal + readSk("Hardware") + brBonus) };
    };
    const modPoolInfo = getModSkillPool();

    return `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs mono">
          <span class="md-badge-primary px-2.5 py-0.5 font-bold">Mod / Install Pool: ${modPoolInfo.pool}d6 (${escHtml(modPoolInfo.label)})</span>
          <div class="flex flex-wrap items-center gap-2">
            <span class="md-body-sm">${escHtml(hudFooter)}</span>
            <button type="button"
              onclick="if(window.SR5CampaignDowntime) SR5CampaignDowntime.startBranchTest('mods', 'Modify ${escAttr(meta.name || "Item").replace(/'/g, "\\'")}', ${Math.max(1, modPoolInfo.pool)}, 8, '1 Hour', '${escAttr(modPoolInfo.label)}')"
              class="md-btn-outlined py-0.5 px-2 text-[11px]">+ Send to Downtime</button>
          </div>
        </div>
        ${opts.inline ? `
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b md-divider">
            <div>
              <span class="md-overline block">${escHtml(subtitle)}</span>
              <h3 class="md-headline">${escHtml(title)}</h3>
            </div>
            <div class="flex flex-wrap items-center gap-2 text-xs mono">
              ${opts.onCloseExpr ? `<button type="button" onclick="${opts.onCloseExpr}" class="md-btn-outlined py-1 px-3 text-xs">Close Mod</button>` : ""}
            </div>
          </div>
        ` : ``}

        ${ctx.type === "armor" ? `
          <div class="space-y-4">
            ${renderLandscapeBlueprintSvg(ctx, meta, zones)}
            ${topExtraHtml}
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              ${zones.map((z, zIdx) => {
                const selId = `${prefix}-sel-${ctx.type}-${ctx.index}-${zIdx}`;
                const safeMount = z.forcedMount ? escAttr(z.forcedMount) : "";
                return `
                  <div class="md-card-inner p-3.5 space-y-2.5 flex flex-col justify-between">
                    <div class="space-y-2">
                      <div class="flex items-center justify-between gap-2 pb-1.5 border-b md-divider">
                        <span class="md-overline">${escHtml(z.label)}</span>
                        <span class="${z.badgeTone} px-2 py-0.5 text-[10px] mono font-bold">${escHtml(z.badge)}</span>
                      </div>

                      ${(z.builtIn.length > 0 || z.installed.length > 0) ? `
                        <div class="space-y-1">
                          ${z.installed.map(inst => renderInstalledModRow(ctx, inst)).join("")}
                        </div>
                      ` : `<div class="md-body-sm text-[11px]">No mods installed in this area.</div>`}
                    </div>

                    <div class="flex items-center gap-1.5 pt-1">
                      <select id="${selId}" class="md-select text-xs flex-1 min-w-0" ${z.legal.length === 0 ? "disabled" : ""}>
                        ${z.legal.length > 0 ? `
                          <option value="">-- Select mod (${z.legal.length}) --</option>
                          ${z.legal.map(({ item, val }) => {
                            const cost = evalWorkbenchCost(item, 1, ctx, state, sheet);
                            const costLabel = formatModCostLabel(item, cost, ctx);
                            const avStr = val.avInfo?.avail?.display ? ` | Av ${val.avInfo.avail.display}` : "";
                            const dispName = formatModOptionLabel("armor", item);
                            return `<option value="${escAttr(item.id || item.name)}">${escHtml(dispName)} (${costLabel} | Cap ${getCapacityCost(item, 1)}${avStr})</option>`;
                          }).join("")}
                        ` : `<option value="">-- Slot Full / No Compatible Mods --</option>`}
                      </select>
                      <button type="button"
                        onclick="SR5Workbench.installFromSlot('${ctx.type}', ${ctx.index}, '${selId}', '${safeMount}')"
                        ${z.legal.length === 0 ? "disabled" : ""}
                        class="md-btn-filled py-1.5 px-2.5 text-xs shrink-0 disabled:opacity-35">
                        + Add
                      </button>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        ` : `
        ${renderLandscapeBlueprintSvg(ctx, meta, zones)}

        ${topExtraHtml}

        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          ${zones.map((z, zIdx) => {
            const selId = `${prefix}-sel-${ctx.type}-${ctx.index}-${zIdx}`;
            const safeMount = z.forcedMount ? escAttr(z.forcedMount) : "";
            return `
              <div class="md-card-inner p-3.5 space-y-2.5 flex flex-col justify-between">
                <div class="space-y-2">
                  <div class="flex items-center justify-between gap-2 pb-1.5 border-b md-divider">
                    <span class="md-overline">${escHtml(z.label)}</span>
                    <span class="${z.badgeTone} px-2 py-0.5 text-[10px] mono font-bold">${escHtml(z.badge)}</span>
                  </div>

                  ${(z.builtIn.length > 0 || z.installed.length > 0) ? `
                    <div class="space-y-1">
                      ${z.builtIn.map(bn => `
                        <div class="flex items-center justify-between gap-2 px-2 py-1 rounded text-xs mono" style="background: rgba(122,212,230,0.08);">
                          <span class="truncate">${escHtml(bn)}</span>
                          <span class="md-badge-secondary px-1.5 py-0.5 text-[10px] shrink-0">BUILT-IN</span>
                        </div>
                      `).join("")}
                      ${z.installed.map(inst => renderInstalledModRow(ctx, inst)).join("")}
                    </div>
                  ` : `<div class="md-body-sm text-[11px]">No mods installed in this area.</div>`}
                </div>

                <div class="flex items-center gap-1.5 pt-1">
                  <select id="${selId}" class="md-select text-xs flex-1 min-w-0" ${z.legal.length === 0 ? "disabled" : ""}>
                    ${z.legal.length > 0 ? `
                      <option value="">-- Select mod (${z.legal.length}) --</option>
                      ${z.legal.map(({ item, val }) => {
                        const cost = evalWorkbenchCost(item, 1, ctx, state, sheet);
                        const costLabel = formatModCostLabel(item, cost, ctx);
                        const avStr = val.avInfo?.avail?.display ? ` | Av ${val.avInfo.avail.display}` : "";
                        const slotVal = ctx.type === "vehicle" ? evalWorkbenchSlots(item, 1, ctx, state, sheet) : 0;
                        const slotStr = ctx.type === "vehicle" ? ` | ${slotVal}s` : (ctx.type === "armor" || ctx.type === "gear" || ctx.type === "aug" ? ` | Cap ${getCapacityCost(item, 1)}` : "");
                        const dispName = formatModOptionLabel(ctx.type, item);
                        return `<option value="${escAttr(item.id || item.name)}">${escHtml(dispName)} (${costLabel}${slotStr}${avStr})</option>`;
                      }).join("")}
                    ` : `<option value="">-- Slot Full / No Compatible Mods --</option>`}
                  </select>
                  <button type="button"
                    onclick="SR5Workbench.installFromSlot('${ctx.type}', ${ctx.index}, '${selId}', '${safeMount}')"
                    ${z.legal.length === 0 ? "disabled" : ""}
                    class="md-btn-filled py-1.5 px-2.5 text-xs shrink-0 disabled:opacity-35">
                    + Add
                  </button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
        `}
      </div>
    `;
  }

  function renderInline(type, index, state, sheet, onCloseExpr) {
    return renderWorkbenchContent({ type, index }, state, sheet, { inline: true, onCloseExpr });
  }

  function renderWorkbench() {
    if (!activeCtx) return;
    const state = window.AppStore.state, sheet = window.SR5Calculator.compute(state);
    const bodyEl = document.getElementById("wb-body");
    if (!bodyEl) return;

    const subMap = {
      weapon: "WEAPON MODS // SLOT CUSTOMIZATION",
      armor: "ARMOR MODS // CAPACITY CUSTOMIZATION",
      aug: "AUGMENTATION MODS // CAPACITY PLUGINS",
      gear: "GEAR MODS // CAPACITY PLUGINS",
      vehicle: "VEHICLE & DRONE MODS // SLOT CUSTOMIZATION"
    };
    const subEl = document.getElementById("wb-subtitle");
    const titleEl = document.getElementById("wb-title");
    if (subEl) subEl.textContent = subMap[activeCtx.type] || "MODDING WORKBENCH";
    const entry = activeCtx.type === "weapon" ? state.weapons?.[activeCtx.index]
      : activeCtx.type === "armor" ? state.armors?.[activeCtx.index]
      : activeCtx.type === "aug" ? state.augmentations?.[activeCtx.index]
      : activeCtx.type === "vehicle" ? state.vehicles?.[activeCtx.index]
      : state.gear?.[activeCtx.index];
    if (!entry) return close();
    if (titleEl) titleEl.textContent = entry.name || "Customize Item";

    bodyEl.innerHTML = renderWorkbenchContent(activeCtx, state, sheet, { inline: false });
  }

  function onRating(r) {
    modRating = Math.max(1, Math.min(12, parseInt(r, 10) || 1));
    if (activeCtx) renderWorkbench();
    else if (window.AppStore) window.AppStore.update(() => {});
  }

  function installFromSlot(type, index, selectId, forcedMount) {
    const sel = document.getElementById(selectId);
    if (!sel || !sel.value) return;
    const prevCtx = activeCtx;
    const prevRating = modRating;
    activeCtx = { type, index };
    modRating = 1;
    installMod(sel.value, false, forcedMount || null);
    modRating = prevRating;
    if (!prevCtx) activeCtx = null;
  }

  function removeFromSlot(type, index, childIdx) {
    const prevCtx = activeCtx;
    activeCtx = { type, index };
    removeChild(childIdx);
    if (!prevCtx) activeCtx = null;
  }

  function installMod(name, isForced, forcedMount) {
    if (!activeCtx) return;
    const state = window.AppStore.state, sheet = window.SR5Calculator.compute(state);
    let itemDef = window.SR5Registry.getById(name) || null;
    if (!itemDef && activeCtx.type === "weapon") itemDef = window.SR5Registry.getByName("weapons", "accessories", name);
    else if (!itemDef && activeCtx.type === "armor") itemDef = window.SR5Registry.getByName("armor", "mods", name);
    else if (!itemDef && activeCtx.type === "aug") itemDef = window.SR5Registry.getByName("cyberware", "cyberwares", name);
    else if (!itemDef && activeCtx.type === "vehicle") itemDef = window.SR5Registry.getByName("vehicles", "mods", name) || window.SR5Registry.getByName("vehicles", "weaponmounts", name) || window.SR5Registry.getByName("vehicles", "weaponmountmods", name);
    else if (!itemDef && activeCtx.type === "gear") itemDef = window.SR5Registry.getByName("gear", "gears", name);
    if (!itemDef) return;

    const val = validateModCandidate(itemDef, state, sheet, activeCtx, modRating);
    if (!val.allowed && !isForced) return;

    const ctxCopy = { ...activeCtx };
    const resolvedCost = evalWorkbenchCost(itemDef, modRating, ctxCopy, state, sheet);
    const resolvedSlots = ctxCopy.type === "vehicle" ? evalWorkbenchSlots(itemDef, modRating, ctxCopy, state, sheet) : 1;
    window.AppStore.update(c => {
      if (ctxCopy.type === "weapon") (c.weapons[ctxCopy.index].accessories = c.weapons[ctxCopy.index].accessories || []).push({ id: itemDef.id, name: itemDef.name, mount: forcedMount || val.chosenMount || itemDef.mount || "Internal", rating: modRating, cost: resolvedCost });
      else if (ctxCopy.type === "armor") (c.armors[ctxCopy.index].mods = c.armors[ctxCopy.index].mods || []).push({ id: itemDef.id, name: itemDef.name, rating: modRating, capacityCost: getCapacityCost(itemDef, modRating), cost: resolvedCost });
      else if (ctxCopy.type === "aug") (c.augmentations[ctxCopy.index].children = c.augmentations[ctxCopy.index].children || []).push({ id: itemDef.id, name: itemDef.name, rating: modRating, capacityCost: getCapacityCost(itemDef, modRating), cost: resolvedCost });
      else if (ctxCopy.type === "vehicle") (c.vehicles[ctxCopy.index].mods = c.vehicles[ctxCopy.index].mods || []).push({ id: itemDef.id, name: itemDef.name, category: itemDef.category || "Weapons", slots: resolvedSlots, rating: modRating, cost: resolvedCost });
      else if (ctxCopy.type === "gear") (c.gear[ctxCopy.index].children = c.gear[ctxCopy.index].children || []).push({ id: itemDef.id, name: itemDef.name, rating: modRating, capacityCost: getCapacityCost(itemDef, modRating), cost: resolvedCost });
    });
    const modalEl = document.getElementById("sr5-workbench-modal");
    const isModalOpen = modalEl && (typeof modalEl.classList?.contains === "function" ? !modalEl.classList.contains("hidden") : true);
    if (document.getElementById("wb-body") && isModalOpen) {
      renderWorkbench();
    }
  }

  function removeChild(childIdx) {
    if (!activeCtx) return;
    const ctxCopy = { ...activeCtx };
    window.AppStore.update(c => {
      if (ctxCopy.type === "weapon") c.weapons?.[ctxCopy.index]?.accessories?.splice(childIdx, 1);
      else if (ctxCopy.type === "armor") c.armors?.[ctxCopy.index]?.mods?.splice(childIdx, 1);
      else if (ctxCopy.type === "aug") c.augmentations?.[ctxCopy.index]?.children?.splice(childIdx, 1);
      else if (ctxCopy.type === "vehicle") c.vehicles?.[ctxCopy.index]?.mods?.splice(childIdx, 1);
      else if (ctxCopy.type === "gear") c.gear?.[ctxCopy.index]?.children?.splice(childIdx, 1);
    });
    const modalEl = document.getElementById("sr5-workbench-modal");
    const isModalOpen = modalEl && (typeof modalEl.classList?.contains === "function" ? !modalEl.classList.contains("hidden") : true);
    if (document.getElementById("wb-body") && isModalOpen) {
      renderWorkbench();
    }
  }

  function setLimbStat(field, val, idxOverride) {
    const idx = idxOverride != null ? idxOverride : activeCtx?.index;
    if (idx == null) return;
    window.AppStore.update(c => {
      const aug = c.augmentations?.[idx];
      if (!aug) return;
      const raw = parseInt(String(val), 10);
      const num = Number.isFinite(raw) ? raw : 0;
      const sheet = window.SR5Calculator?.compute ? window.SR5Calculator.compute(c) : null;

      if (field === "customAgi" || field === "customStr") {
        const attrKey = field === "customAgi" ? "AGI" : "STR";
        const natMax = Math.max(3, Number(sheet?.attrs?.[attrKey]?.max || 6));
        aug[field] = Math.max(3, Math.min(natMax, num));
      } else if (field === "enhancedAgi" || field === "enhancedStr" || field === "enhancedArmor") {
        const augDef = window.SR5Registry?.getByName
          ? window.SR5Registry.getByName(aug.type === "bioware" ? "bioware" : "cyberware", aug.type === "bioware" ? "biowares" : "cyberwares", aug.name || aug.id)
          : null;
        const maxCap = augDef?._capacity
          ? (augDef._capacity.per_rating ? augDef._capacity.value * (aug.rating || 1) : augDef._capacity.value)
          : (parseInt(String(augDef?.capacity || 15), 10) || 15);
        const childCap = (Array.isArray(aug.children) ? aug.children : []).reduce((s, ch) => s + Number(ch?.capacityCost ?? 0), 0);
        const otherEnh = (field === "enhancedAgi" ? 0 : Number(aug.enhancedAgi || 0))
          + (field === "enhancedStr" ? 0 : Number(aug.enhancedStr || 0))
          + (field === "enhancedArmor" ? 0 : Number(aug.enhancedArmor || 0));
        const remCap = Math.max(0, maxCap - childCap - otherEnh);
        const clamped = Math.max(0, Math.min(3, remCap, num));
        if (clamped < Math.min(3, Math.max(0, num)) && window.SR5Toast) {
          window.SR5Toast.warn(`Capped ${field} to ${clamped} (Cyberlimb capacity [${maxCap - remCap + clamped}/${maxCap}]).`);
        }
        aug[field] = clamped;
      } else {
        aug[field] = num;
      }
    });
    if (activeCtx) renderWorkbench();
  }
  function setGearRating(val, idxOverride) {
    const idx = idxOverride != null ? idxOverride : activeCtx?.index;
    if (idx == null) return;
    window.AppStore.update(c => {
      const gEntry = c.gear?.[idx];
      if (!gEntry) return;
      const gDef = window.SR5Registry.getByName("gear", "gears", gEntry.name || gEntry.id);
      const maxR = Math.max(1, Number(gDef?.rating) || Number(gDef?.maxrating) || 12);
      gEntry.rating = Math.max(1, Math.min(maxR, parseInt(val, 10) || 1));
    });
    if (activeCtx) renderWorkbench();
  }
  function setVehicleAutosoft(field, val, idxOverride) {
    const idx = idxOverride != null ? idxOverride : activeCtx?.index;
    if (idx == null) return;
    window.AppStore.update(c => { if (c.vehicles?.[idx]) c.vehicles[idx][field] = Math.max(0, Math.min(6, parseInt(val, 10) || 0)); });
    if (activeCtx) renderWorkbench();
  }
  function setVehicleWeapon(wName, idxOverride) {
    const idx = idxOverride != null ? idxOverride : activeCtx?.index;
    if (idx == null) return;
    window.AppStore.update(c => { if (c.vehicles?.[idx]) c.vehicles[idx].mountedWeapon = wName || null; });
    if (activeCtx) renderWorkbench();
  }

  function setInstalledModRating(type, itemIdx, childIdx, nextRating) {
    const state = window.AppStore.state, sheet = window.SR5Calculator.compute(state);
    const ctx = { type, index: itemIdx };
    const list = type === "weapon" ? state.weapons?.[itemIdx]?.accessories
      : type === "armor" ? state.armors?.[itemIdx]?.mods
      : type === "aug" ? state.augmentations?.[itemIdx]?.children
      : type === "vehicle" ? state.vehicles?.[itemIdx]?.mods
      : state.gear?.[itemIdx]?.children;
    const mod = list?.[childIdx];
    if (!mod) return;

    const rInfo = getModRatingInfo(type, mod);
    const minR = rInfo.min || 1;
    const targetR = Math.max(minR, Math.min(rInfo.max || 1, parseInt(nextRating, 10) || minR));
    if (targetR === rInfo.current) return;

    // Byt ut namngivna nivå-moddar (t.ex. Liner (1)-(6) eller Gas-Vent 1-3 System) mot motsvarande DB-post
    let targetDef = null;
    if (rInfo.namedTier) {
      targetDef = lookupModDef(type, rInfo.namedTier.buildName(targetR));
    } else {
      targetDef = lookupModDef(type, mod);
    }
    if (!targetDef) return;

    const newCost = evalWorkbenchCost(targetDef, targetR, ctx, state, sheet);
    const newCap = getCapacityCost(targetDef, targetR);
    const newSlots = type === "vehicle" ? evalWorkbenchSlots(targetDef, targetR, ctx, state, sheet) : 1;

    // Kontrollera kapacitet / slots innan höjning
    if (type === "armor") {
      const arEntry = state.armors?.[itemIdx];
      const arDef = window.SR5Registry.getByName("armor", "armors", arEntry?.name || arEntry?.id);
      const maxCap = parseInt(String(arDef?.armorcapacity || 12), 10) || 12;
      const otherUsed = (arEntry?.mods || []).reduce((s, m, i) => i === childIdx ? s : s + Number(m.capacityCost ?? 1), 0);
      if (otherUsed + newCap > maxCap) {
        window.SR5Toast?.warn?.(`Exceeds armor capacity: needs [${newCap}], [${Math.max(0, maxCap - otherUsed)}] left.`);
        return;
      }
    } else if (type === "gear") {
      const gEntry = state.gear?.[itemIdx];
      const gDef = window.SR5Registry.getByName("gear", "gears", gEntry?.name || gEntry?.id);
      const curR = Number(gEntry?.rating || 1);
      const maxCap = gDef?._capacity ? (gDef._capacity.per_rating ? gDef._capacity.value * curR : gDef._capacity.value) : (parseInt(String(gDef?.capacity || gDef?.armorcapacity || curR || 4).replace(/[\[\]]/g, ""), 10) || curR);
      const otherUsed = (gEntry?.children || []).reduce((s, c, i) => i === childIdx ? s : s + Number(c.capacityCost ?? 0), 0);
      if (newCap > 0 && otherUsed + newCap > maxCap) {
        window.SR5Toast?.warn?.(`Exceeds gear capacity: needs [${newCap}], [${Math.max(0, maxCap - otherUsed)}] left.`);
        return;
      }
    } else if (type === "aug") {
      const aug = state.augmentations?.[itemIdx];
      const augDef = window.SR5Registry.getByName(aug?.type === "bioware" ? "bioware" : "cyberware", aug?.type === "bioware" ? "biowares" : "cyberwares", aug?.name || aug?.id);
      const isLimb = augDef?.category === "Cyberlimb";
      const baseCap = augDef?._capacity ? (augDef._capacity.per_rating ? augDef._capacity.value * (aug.rating || 1) : augDef._capacity.value) : (parseInt(String(augDef?.capacity || 0), 10) || 0);
      const limbUsed = isLimb ? (Number(aug.enhancedAgi || 0) + Number(aug.enhancedStr || 0) + Number(aug.enhancedArmor || 0)) : 0;
      const otherUsed = limbUsed + (aug?.children || []).reduce((s, c, i) => i === childIdx ? s : s + Number(c.capacityCost ?? 1), 0);
      if (otherUsed + newCap > baseCap) {
        window.SR5Toast?.warn?.(`Exceeds implant capacity: needs [${newCap}], [${Math.max(0, baseCap - otherUsed)}] left.`);
        return;
      }
    } else if (type === "vehicle") {
      const compV = sheet.computedVehicles?.[itemIdx];
      const cat = mod.category || targetDef.category || "Weapons";
      const slotBucket = compV?.isDrone ? compV?.modSlots?.["Drone Mod Points"] : compV?.modSlots?.[cat];
      if (slotBucket) {
        const delta = newSlots - Number(mod.slots || 1);
        if (delta > (slotBucket.max - slotBucket.used)) {
          window.SR5Toast?.warn?.(`Not enough vehicle slots for Rating ${targetR}.`);
          return;
        }
      }
    }

    window.AppStore.update(c => {
      const arr = type === "weapon" ? c.weapons?.[itemIdx]?.accessories
        : type === "armor" ? c.armors?.[itemIdx]?.mods
        : type === "aug" ? c.augmentations?.[itemIdx]?.children
        : type === "vehicle" ? c.vehicles?.[itemIdx]?.mods
        : c.gear?.[itemIdx]?.children;
      if (!arr || !arr[childIdx]) return;
      arr[childIdx].id = targetDef.id;
      arr[childIdx].name = targetDef.name;
      arr[childIdx].rating = targetR;
      arr[childIdx].cost = newCost;
      if (type === "armor" || type === "gear" || type === "aug") arr[childIdx].capacityCost = newCap;
      if (type === "vehicle") arr[childIdx].slots = newSlots;
    });

    const modalEl = document.getElementById("sr5-workbench-modal");
    const isModalOpen = modalEl && (typeof modalEl.classList?.contains === "function" ? !modalEl.classList.contains("hidden") : true);
    if (document.getElementById("wb-body") && isModalOpen) {
      renderWorkbench();
    }
  }

  function setSchematicStyle(type, index, key, value) {
    if (!window.AppStore) return;
    window.AppStore.update(c => {
      const target = type === "weapon" ? c.weapons?.[index]
        : type === "armor" ? c.armors?.[index]
        : type === "aug" ? c.augmentations?.[index]
        : type === "vehicle" ? c.vehicles?.[index]
        : c.gear?.[index];
      if (!target) return;
      target.schematicStyle = Object.assign({}, target.schematicStyle || {}, { [key]: value });
    });
    const modalEl = document.getElementById("sr5-workbench-modal");
    const isModalOpen = modalEl && (typeof modalEl.classList?.contains === "function" ? !modalEl.classList.contains("hidden") : true);
    if (document.getElementById("wb-body") && isModalOpen) {
      renderWorkbench();
    }
  }

  return {
    open, close, onSearch, onRating, onToggleLocked,
    installMod, removeChild, installFromSlot, removeFromSlot, setInstalledModRating,
    renderInline, setLimbStat, setGearRating, setVehicleAutosoft, setVehicleWeapon,
    setSchematicStyle, evaluateWeaponAccessoryRules, validateModCandidate
  };
})();
