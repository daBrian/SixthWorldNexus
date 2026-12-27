/**
 * SIXTH WORLD NEXUS ENGINE - MODULE 2: FORMULA & EXPRESSION EVALUATOR (v2)
 * Evaluates AOT structures and dynamic Rating/Attribute expressions 100% free of eval/Function.
 */
window.SR5Formula = (function() {

  function safeEvalMath(exprStr) {
    const s = String(exprStr || "").replace(/[^0-9.+\-*/()]/g, "");
    if (!s) return 0;
    let pos = 0;
    const peek = () => s[pos];
    const consume = () => s[pos++];

    function parseExpression() {
      let val = parseTerm();
      while (pos < s.length && (peek() === "+" || peek() === "-")) {
        const op = consume();
        const right = parseTerm();
        val = op === "+" ? (val + right) : (val - right);
      }
      return val;
    }
    function parseTerm() {
      let val = parseFactor();
      while (pos < s.length && (peek() === "*" || peek() === "/")) {
        const op = consume();
        const right = parseFactor();
        val = op === "*" ? (val * right) : (right !== 0 ? (val / right) : 0);
      }
      return val;
    }
    function parseFactor() {
      if (peek() === "+") { consume(); return parseFactor(); }
      if (peek() === "-") { consume(); return -parseFactor(); }
      if (peek() === "(") {
        consume();
        const val = parseExpression();
        if (peek() === ")") consume();
        return val;
      }
      const start = pos;
      while (pos < s.length && /[0-9.]/.test(peek())) pos++;
      const num = parseFloat(s.slice(start, pos));
      return isNaN(num) ? 0 : num;
    }
    const res = parseExpression();
    return (typeof res === "number" && !isNaN(res) && isFinite(res)) ? res : 0;
  }

  function resolveDynamicNumber(expr, ctx = {}) {
    if (typeof expr === "number") return expr;
    if (expr === null || expr === undefined || expr === "") return 0;

    const rating = Number(ctx.rating ?? 1);
    const force = Number(ctx.force ?? rating);
    const attrs = ctx.attrs || {};

    let s = String(expr).trim();
    if (s === "Rating" || s === "[Rating]") return rating;
    if (s === "Rating-1" || s === "Rating - 1") return rating - 1;
    if (s === "F" || s === "Force") return force;

    if (s.startsWith("FixedValues(") && s.endsWith(")")) {
      // Dela bara på toppnivå-kommatecken så kapslade funktioner som number(...) bevaras
      const inner = s.slice(12, -1);
      const parts = [];
      let depth = 0, start = 0;
      for (let i = 0; i < inner.length; i++) {
        if (inner[i] === "(") depth++;
        else if (inner[i] === ")") depth = Math.max(0, depth - 1);
        else if (inner[i] === "," && depth === 0) {
          parts.push(inner.slice(start, i).trim().replace(/^\[|\]$/g, ""));
          start = i + 1;
        }
      }
      parts.push(inner.slice(start).trim().replace(/^\[|\]$/g, ""));
      const idx = Math.max(0, Math.min(parts.length - 1, rating - 1));
      return resolveDynamicNumber(parts[idx] || "0", ctx);
    }

    s = s.replace(/\{([A-Z]+)\}/g, (_, statKey) => {
      const a = attrs[statKey];
      if (a && typeof a === "object") return String(a.total ?? a.nat ?? 1);
      return String(Number(a || 1));
    });

    // Substituera fordons-/utrustningsvariabler före number(...)-jämförelser
    const varMap = [
      [/\bParent\s+Gear\s+Cost\b/gi, ctx.parentGearCost ?? ctx.gearCost ?? ctx.parentCost ?? 0],
      [/\bChildren\s+Cost\b/gi, ctx.childrenCost ?? 0],
      [/\bVehicle\s+Cost\b/gi, ctx.vehicleCost ?? ctx.parentCost ?? 0],
      [/\bWeapon\s+Cost\b/gi, ctx.weaponCost ?? ctx.parentCost ?? 0],
      [/\bArmor\s+Cost\b/gi, ctx.armorCost ?? ctx.parentCost ?? 0],
      [/\bGear\s+Cost\b/gi, ctx.gearCost ?? ctx.parentCost ?? 0],
      [/\bParent\s+Cost\b/gi, ctx.parentCost ?? 0],
      [/\bMinRating\b/gi, ctx.minRating ?? 1],
      [/\bAcceleration\b/gi, ctx.acceleration ?? 0],
      [/\bHandling\b/gi, ctx.handling ?? 0],
      [/\bSpeed\b/gi, ctx.speed ?? 0],
      [/\bBody\b/gi, ctx.body ?? 0],
      [/\bArmor\b/gi, ctx.armor ?? 0],
      [/\bPilot\b/gi, ctx.pilot ?? 0],
      [/\bSensor\b/gi, ctx.sensor ?? 0],
      [/\bSeats\b/gi, ctx.seats ?? 0],
      [/\bSlots\b/gi, ctx.slots ?? 1],
      [/\bRating\b/gi, rating],
      [/\bF\b/g, force]
    ];
    for (const [re, val] of varMap) {
      s = s.replace(re, String(Number(val ?? 0)));
    }
    // Stöd XPath-operatorn "div" (t.ex. "5000 div 12" för månadskostnad)
    s = s.replace(/\bdiv\b/gi, "/");

    // Evaluera number(A op B) -> 1 eller 0
    s = s.replace(/number\s*\(\s*([^()]+?)\s*(>=|<=|!=|==|=|>|<)\s*([^()]+?)\s*\)/gi, (_, lhs, op, rhs) => {
      const l = safeEvalMath(lhs);
      const r = safeEvalMath(rhs);
      let ok = false;
      if (op === "=" || op === "==") ok = (l === r);
      else if (op === "!=") ok = (l !== r);
      else if (op === ">=") ok = (l >= r);
      else if (op === "<=") ok = (l <= r);
      else if (op === ">") ok = (l > r);
      else if (op === "<") ok = (l < r);
      return ok ? "1" : "0";
    });

    return safeEvalMath(s);
  }

  function evalCost(item, ctx = {}) {
    if (!item) return 0;
    const rating = Number(ctx.rating ?? 1);
    const rawStr = String(item._cost?.raw ?? item.cost ?? "0").trim();
    const c = item._cost;

    if (c && c.type === "variable") return Number(ctx.customCost ?? c.min ?? 0);
    if (rawStr.startsWith("Variable(") && rawStr.endsWith(")")) {
      const minV = parseInt(rawStr.slice(9, -1).split("-")[0], 10) || 0;
      return Number(ctx.customCost ?? minV);
    }
    if (rawStr && /Rating|FixedValues|[+\-*/()]|\bdiv\b|Cost|Body|Handling|Speed|Acceleration|Armor|Pilot|Sensor|Seats|Slots/i.test(rawStr)) {
      return resolveDynamicNumber(rawStr, { ...ctx, rating });
    }
    if (c && c.type === "flat") return c.value;
    if (c && c.type === "per_rating") return c.factor * rating;
    return resolveDynamicNumber(rawStr, { ...ctx, rating });
  }

  function evalEssence(item, ctx = {}) {
    if (!item) return 0;
    const rating = Number(ctx.rating ?? 1);
    const isPreDiscountedSuite = item.category === "Cybersuite" || item.forcegrade === "Standard";
    const gradeMult = isPreDiscountedSuite ? 1.0 : Number(ctx.gradeEssMult ?? 1.0);
    const discountMult = Number(ctx.discountEssMult ?? 1.0);
    const rawStr = String(item._ess?.raw ?? item.ess ?? "0").trim();
    const e = item._ess;

    let baseEss = 0;
    if (rawStr && /Rating|FixedValues|[+\-*/()]/i.test(rawStr)) {
      baseEss = resolveDynamicNumber(rawStr, { ...ctx, rating });
    } else if (e && e.type === "flat") {
      baseEss = e.value;
    } else if (e && e.type === "per_rating") {
      baseEss = e.factor * rating;
    } else {
      baseEss = resolveDynamicNumber(rawStr, { ...ctx, rating });
    }
    if (baseEss <= 0) return Number((Math.round(baseEss * 10000) / 10000).toFixed(4));

    // Synka med V2 Conflict #1 (CFL-ESS-USED-BIOCOMP-ADAPSIN) + SR5 minimum 0.01 Essence
    const policy = ctx.conflictPolicy
      || (typeof window !== "undefined" && window.SR5CampaignRules && typeof window.SR5CampaignRules.getRules === "function"
        ? window.SR5CampaignRules.getRules()?.conflictSelections?.["CFL-ESS-USED-BIOCOMP-ADAPSIN"]
        : null)
      || "opt_multiplicative";

    const sumDiscount = typeof ctx.discountSum === "number"
      ? ctx.discountSum
      : ((ctx.biocomp ? 0.1 : 0) + (ctx.adapsin ? 0.1 : 0)) || Math.max(0, 1 - discountMult);

    let effectiveMult;
    if (policy === "opt_additive_discounts_on_grade") {
      effectiveMult = Math.max(0, gradeMult - sumDiscount);
    } else if (policy === "opt_grade_times_summed_discounts") {
      effectiveMult = gradeMult * Math.max(0, 1 - sumDiscount);
    } else {
      const mFactor = (ctx.biocomp || ctx.adapsin)
        ? (ctx.biocomp ? 0.9 : 1) * (ctx.adapsin ? 0.9 : 1)
        : discountMult;
      effectiveMult = gradeMult * mFactor;
    }

    const scaled = Math.round(baseEss * effectiveMult * 10000);
    const floored = Math.max(100, scaled); // Minst 0.01 Essence (100 i precisionScale 10000)
    return Number((floored / 10000).toFixed(4));
  }

  function evalAvailability(item, ctx = {}) {
    if (!item) return { value: 0, legality: "L", isAdditive: false, display: "0" };
    const rating = Number(ctx.rating ?? 1);
    const gradeMod = Number(ctx.gradeAvailMod ?? 0);
    let raw = String(item._avail?.raw ?? item.avail ?? item.availability ?? "0").trim();

    if (raw.startsWith("FixedValues(") && raw.endsWith(")")) {
      const parts = raw.slice(12, -1).split(",").map(x => x.trim().replace(/^\[|\]$/g, ""));
      const idx = Math.max(0, Math.min(parts.length - 1, rating - 1));
      raw = parts[idx] || "0";
    }

    const isAdditive = raw.startsWith("+");
    let legality = "L";
    let clean = raw;
    if (clean.endsWith("F")) { legality = "F"; clean = clean.slice(0, -1).trim(); }
    else if (clean.endsWith("R")) { legality = "R"; clean = clean.slice(0, -1).trim(); }

    const baseVal = resolveDynamicNumber(clean.replace(/^\+/, ""), { ...ctx, rating });
    const finalVal = Math.max(0, Math.round(baseVal + gradeMod));
    const prefix = isAdditive ? "+" : "";
    const suffix = legality === "L" ? "" : legality;
    return { value: finalVal, legality, isAdditive, display: `${prefix}${finalVal}${suffix}` };
  }

  function evalWeaponDamage(item, ctx = {}) {
    if (!item) return { dv: 0, track: "P", element: null, display: "0P" };
    const raw = String(item._damage?.raw ?? item.damage ?? "0P").trim();
    const dvBonus = Number(ctx.dvBonus ?? 0);

    // Strip parenthetical descriptors like (Special), (Splash), (f), (e) before checking Stun vs Physical track
    let element = null;
    const parenMatches = raw.match(/\(([^)]+)\)/g) || [];
    for (const pm of parenMatches) {
      const inner = pm.slice(1, -1).trim();
      if (/^(e|f|c|chem|acid|sonic)$/i.test(inner)) element = inner.toLowerCase();
    }
    const withoutParens = raw.replace(/\(\s*[a-zA-Z\s-]+\s*\)/g, "").trim();
    const track = /S\b/i.test(withoutParens.replace(/\{STR\}/gi, "")) ? "S" : "P";

    // Extract math formula portion by removing trailing P/S track designator
    const mathPart = withoutParens.replace(/[PS]\b/gi, "").trim();
    const baseDv = Math.max(0, Math.ceil(resolveDynamicNumber(mathPart, ctx)) + dvBonus);
    return {
      dv: baseDv,
      track,
      element,
      display: `${baseDv}${track}${element ? `(${element})` : ""}`
    };
  }

  function evalSpellDrain(dvFormula, force = 6) {
    if (!dvFormula) return 2;
    let s = String(dvFormula).toUpperCase().replace(/\bF\b/g, String(force)).replace(/\bL\b/g, String(force));
    s = s.replace(/÷/g, "/");
    return Math.max(2, Math.floor(safeEvalMath(s)));
  }

  return {
    safeEvalMath,
    resolveDynamicNumber,
    evalCost,
    evalEssence,
    evalAvailability,
    evalWeaponDamage,
    evalSpellDrain
  };
})();
