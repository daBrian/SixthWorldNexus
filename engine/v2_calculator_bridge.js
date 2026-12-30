/**
 * Sixth World Nexus - V2 Deterministic Calculator Bridge for V1 UI
 * Tar emot V1:s character-state, kör V2:s motor (anchor_resolver) och
 * returnerar det kompletta V1-sheetObj med deterministiska AnchorResult.
 */

import { createEngine } from "./core/anchor_resolver.js";
import { formatLegalityIssueEn } from "./legality_messages_en.js";
import {
  GAMEPLAY_LEVELS,
  METATYPE_ATTRIBUTES,
  PRIORITY_TABLE,
  SUM_TO_TEN_POINTS,
  calculateAttributeKarmaCost,
  calculateKarmaCost,
  resolvePriorityAllocations,
  validateCharacterBudgets
} from "./core/budget_validator.js";

const CORE_ATTR_KEYS = ["BOD", "AGI", "REA", "STR", "WIL", "LOG", "INT", "CHA"];

const ATTR_MAP = {
  BOD: "body",
  AGI: "agility",
  REA: "reaction",
  STR: "strength",
  WIL: "willpower",
  LOG: "logic",
  INT: "intuition",
  CHA: "charisma",
  EDG: "edge",
  MAG: "magic",
  RES: "resonance"
};

const TALENT_LABELS = {
  magician: "Magician",
  mystic_adept: "Mystic Adept",
  technomancer: "Technomancer",
  adept: "Adept",
  aspected_magician: "Aspected Magician",
  mundane: "Mundane"
};

const SKILL_GROUP_MEMBERS = {
  Acting: ["Con", "Impersonation", "Performance"],
  Athletics: ["Gymnastics", "Running", "Swimming"],
  Biotech: ["Cybertechnology", "First Aid", "Medicine"],
  "Close Combat": ["Blades", "Clubs", "Unarmed Combat"],
  Conjuring: ["Banishing", "Binding", "Summoning"],
  Cracking: ["Cybercombat", "Electronic Warfare", "Hacking"],
  Electronics: ["Computer", "Hardware", "Software"],
  Enchanting: ["Alchemy", "Artificing", "Disenchanting"],
  Engineering: ["Aeronautics Mechanic", "Automotive Mechanic", "Industrial Mechanic", "Nautical Mechanic"],
  Firearms: ["Automatics", "Longarms", "Pistols"],
  Influence: ["Etiquette", "Leadership", "Negotiation"],
  Outdoors: ["Navigation", "Survival", "Tracking"],
  Sorcery: ["Counterspelling", "Ritual Spellcasting", "Spellcasting"],
  Stealth: ["Disguise", "Palming", "Sneaking"],
  Tasking: ["Compiling", "Decompiling", "Registering"]
};

const SKILL_TO_GROUP_FALLBACK = {};
for (const [grp, members] of Object.entries(SKILL_GROUP_MEMBERS)) {
  for (const m of members) {
    SKILL_TO_GROUP_FALLBACK[m] = grp;
  }
}

const DEFAULT_GRADE_MULTS = {
  standard: 1,
  alpha: 0.8,
  alphaware: 0.8,
  beta: 0.7,
  betaware: 0.7,
  delta: 0.5,
  deltaware: 0.5,
  gamma: 0.4,
  gammaware: 0.4,
  grey: 0.9,
  greyware: 0.9,
  omega: 1,
  omegaware: 1,
  used: 1.25
};

const TRADITION_DRAIN_ATTR = {
  hermetic: "LOG",
  islamic: "LOG",
  qabbalistic: "LOG",
  psionic: "LOG",
  chaos: "INT",
  aztec: "CHA",
  black: "CHA",
  shamanic: "CHA",
  voodoo: "CHA",
  wuxing: "CHA",
  christian: "CHA",
  buddhist: "INT",
  druid: "INT",
  norse: "INT",
  shinto: "INT",
  sioux: "INT",
  wicca: "INT"
};

function lookupSkillRating(skillRatings, name) {
  if (!skillRatings || !name) return 0;
  if (typeof skillRatings[name] === "number") return skillRatings[name];
  const low = String(name).toLowerCase();
  for (const [k, v] of Object.entries(skillRatings)) {
    if (String(k).toLowerCase() === low) return Number(v || 0);
  }
  return 0;
}

function getLimitForAttr(attrKey, limits) {
  const k = String(attrKey || "").toUpperCase();
  if (k === "BOD" || k === "AGI" || k === "REA" || k === "STR") return limits.Physical;
  if (k === "LOG" || k === "INT" || k === "WIL") return limits.Mental;
  if (k === "CHA") return limits.Social;
  if (k === "MAG" || k === "RES") return limits.Astral;
  return "-";
}

const AMMO_UNIT_COSTS_PER_10 = {
  "Regular Ammo": 20,
  "Gel Rounds": 25,
  "Flechette Rounds": 65,
  "Hollow Points": 70,
  "Explosive Rounds": 80,
  "Stick-n-Shock": 80,
  "APDS": 120,
  "EX-Explosive": 120
};

const AMMO_MODIFIERS = {
  "Regular Ammo":     { dvMod: 0,  apMod: 0,  trackOverride: null, element: null },
  "APDS":             { dvMod: 0,  apMod: -4, trackOverride: null, element: null },
  "Explosive Rounds": { dvMod: 1,  apMod: -1, trackOverride: null, element: null },
  "EX-Explosive":     { dvMod: 2,  apMod: -1, trackOverride: null, element: null },
  "Flechette Rounds": { dvMod: 2,  apMod: 5,  trackOverride: null, element: null },
  "Gel Rounds":       { dvMod: 0,  apMod: 1,  trackOverride: "S",  element: null },
  "Hollow Points":    { dvMod: 1,  apMod: 2,  trackOverride: null, element: null },
  "Stick-n-Shock":    { dvMod: -2, apMod: -5, trackOverride: "S",  element: "e", fixedApOverride: -5 },
  "Tracker Rounds":   { dvMod: 0,  apMod: 0,  trackOverride: null, element: null },
  "Capsule Rounds":   { dvMod: -4, apMod: 4,  trackOverride: "S",  element: "chem" }
};

function applyAmmoToDamage(rawDamage, ammoMod) {
  const str = String(rawDamage || "8P").trim();
  const m = /^(\d+)\s*([PS])(?:\(([^)]+)\))?(.*)$/i.exec(str);
  if (m) {
    const baseDv = parseInt(m[1], 10) || 0;
    const finalDv = Math.max(0, baseDv + Number(ammoMod?.dvMod || 0));
    const finalTrack = ammoMod?.trackOverride || m[2].toUpperCase();
    const finalElem = ammoMod?.element || m[3] || "";
    const suffix = m[4] || "";
    return `${finalDv}${finalTrack}${finalElem ? `(${finalElem})` : ""}${suffix}`;
  }
  // Formel-DV för t.ex. bågar/kastvapen: (STR+2)P, (STR)P, {STR}+2P
  const fm = /^(?:\(\s*STR\s*([+-]\s*\d+)?\s*\)|\{STR\}\s*([+-]\s*\d+)?)\s*([PS])(?:\(([^)]+)\))?(.*)$/i.exec(str);
  if (fm) {
    const rawOff = (fm[1] || fm[2] || "").replace(/\s+/g, "");
    const baseOff = rawOff ? (parseInt(rawOff, 10) || 0) : 0;
    const finalOff = baseOff + Number(ammoMod?.dvMod || 0);
    const finalTrack = ammoMod?.trackOverride || fm[3].toUpperCase();
    const finalElem = ammoMod?.element || fm[4] || "";
    const suffix = fm[5] || "";
    const expr = finalOff === 0 ? "(STR)" : (finalOff > 0 ? `(STR+${finalOff})` : `(STR${finalOff})`);
    return `${expr}${finalTrack}${finalElem ? `(${finalElem})` : ""}${suffix}`;
  }
  return str;
}

function buildBoundInstances(c, v2Augs, v2Qualities, limbSummaries, swarmCount) {
  const instances = Array.isArray(c.boundInstances) ? [...c.boundInstances] : [];
  const pushInst = (instanceId, ruleId, params) => {
    instances.push({ instanceId, ruleId, params, liveState: { enabled: true } });
  };

  for (const aug of (v2Augs || [])) {
    if (!aug || typeof aug !== "object") continue;
    const nm = String(aug.name || aug.id || "");
    const rating = Math.max(1, Math.round(Number(aug.rating || 1)));
    const baseId = aug.id || nm;
    if (/muscle\s*replacement/i.test(nm)) {
      pushInst(`${baseId}__mr_str`, "RUL-CYB-CORE-MUSCLE-REPL-STR", { rating });
      pushInst(`${baseId}__mr_agi`, "RUL-CYB-CORE-MUSCLE-REPL-AGI", { rating });
    } else if (/muscle\s*augmentation/i.test(nm)) {
      pushInst(`${baseId}__ma_str`, "RUL-BIO-CORE-MUSCLE-AUG-STR", { rating });
    } else if (/muscle\s*toner/i.test(nm)) {
      pushInst(`${baseId}__mt_agi`, "RUL-BIO-CORE-MUSCLE-TONER-AGI", { rating });
    } else if (/cerebral\s*booster/i.test(nm)) {
      pushInst(`${baseId}__cb_log`, "RUL-BIO-CORE-CEREBRAL-BOOSTER-LOG", { rating });
    } else if (/cerebellum\s*booster/i.test(nm)) {
      pushInst(`${baseId}__cbb_int`, "RUL-CF-WIRE-CEREBELLUM-INT", { rating: Math.min(2, rating) });
    } else if (/move[- ]?by[- ]?wire/i.test(nm)) {
      pushInst(`${baseId}__mbw_rea`, "RUL-CF-WIRE-MBW-REA", { rating: Math.min(3, rating) });
    } else if (/damage\s*compensator/i.test(nm)) {
      pushInst(`${baseId}__dc`, "RUL-VIT-CORE-BIO-DAMAGE-COMPENSATOR", { rating });
    } else if (/bone\s*lacing\s*\(?\s*plastic/i.test(nm)) {
      pushInst(`${baseId}__bl_p_arm`, "RUL-CYB-CORE-BONE-LACING-PLASTIC-ARM", {});
      pushInst(`${baseId}__bl_p_dv`, "RUL-COM-CORE-CYB-BONE-LACING-PLASTIC-DV", {});
    } else if (/bone\s*lacing\s*\(?\s*alum/i.test(nm)) {
      pushInst(`${baseId}__bl_a_arm`, "RUL-CYB-CORE-BONE-LACING-ALUM-ARM", {});
      pushInst(`${baseId}__bl_a_dv`, "RUL-COM-CORE-CYB-BONE-LACING-ALUM-DV", {});
    } else if (/bone\s*lacing\s*\(?\s*titan/i.test(nm)) {
      pushInst(`${baseId}__bl_t_arm`, "RUL-CYB-CORE-BONE-LACING-TITAN-ARM", {});
      pushInst(`${baseId}__bl_t_dv`, "RUL-COM-CORE-CYB-BONE-LACING-TITAN-DV", {});
    } else if (/bone\s*density\s*augmentation/i.test(nm)) {
      pushInst(`${baseId}__bda_res`, "RUL-VIT-CORE-BIO-BONE-DENSITY-RES", { rating });
      pushInst(`${baseId}__bda_dv`, "RUL-COM-CORE-BIO-BONE-DENSITY-DV", { rating });
    } else if (/\breakt\b/i.test(nm)) {
      pushInst(`${baseId}__reakt_def`, "RUL-CF-WIRE-REAKT-DEFENSE", {});
    } else if (/synaptic\s*acceleration/i.test(nm)) {
      pushInst(`${baseId}__synacc_def`, "RUL-CF-WIRE-SYNAPTIC-ACCEL-DEFENSE", {});
      pushInst(`${baseId}__synacc_init`, "RUL-CF-WIRE-SYNAPTIC-ACCEL-INIT-BASE", {});
      pushInst(`${baseId}__synacc_dice`, "RUL-CF-WIRE-SYNAPTIC-ACCEL-INIT-DICE", {});
    }
  }

  const hasLightningReflexes = (v2Qualities || []).some((q) => /lightning\s*reflexes/i.test(String(q?.name || "")));
  if (hasLightningReflexes) {
    pushInst("qual_lightning_reflexes_def", "RUL-RF-S2-LIGHTNING-REFLEXES-DEFENSE", {});
    pushInst("qual_lightning_reflexes_init", "RUL-RF-S2-LIGHTNING-REFLEXES-INIT", {});
    pushInst("qual_lightning_reflexes_dice", "RUL-RF-S2-LIGHTNING-REFLEXES-DICE", {});
  }

  const hasRiggerCocoon = Boolean(c.inRiggerCocoon)
    || (Array.isArray(c.vehicles) && c.vehicles.some((v) =>
      v && typeof v === "object" && (
        Boolean(v.inRiggerCocoon)
        || (Array.isArray(v.installedMods) && v.installedMods.some((m) => /rigger\s*cocoon/i.test(String(m?.name || m || ""))))
      )
    ))
    || (Array.isArray(c.gear) && c.gear.some((g) => /rigger\s*cocoon/i.test(String(g?.name || g?.id || ""))));
  if (hasRiggerCocoon) {
    pushInst("r5_rigger_cocoon_res", "RUL-R5-MOD-RIGGER-COCOON-RESIST", {});
  }

  const activeMentor = c.mentorSpirit || c.mentor || null;
  const mentorName = typeof activeMentor === "string" ? activeMentor : String(activeMentor?.name || activeMentor?.id || "");
  if (/^oak$/i.test(mentorName.trim())) {
    pushInst("mentor_oak_dmg_res", "RUL-FA-MENTOR-OAK-DAMAGE-RESIST", {});
  }

  const hasRedliner = (v2Qualities || []).some((q) => /redliner/i.test(String(q?.name || "")));
  const fullLimbCount = (limbSummaries || []).filter((l) => l.isFullLimb).length;
  if (hasRedliner && fullLimbCount >= 2) {
    const clampedLimbs = Math.min(6, fullLimbCount);
    pushInst("qual_redliner_str", "RUL-CF-WIRE-REDLINER-STR", { fullLimbCount: clampedLimbs });
    pushInst("qual_redliner_agi", "RUL-CF-WIRE-REDLINER-AGI", { fullLimbCount: clampedLimbs });
  }

  if (swarmCount >= 1) {
    pushInst("r5_swarm_active", "RUL-R5-S4-SWARM-DICE-LIMIT-BONUS", { droneCount: Math.min(30, swarmCount) });
  }

  const rawBgc = parseInt(c.backgroundCount, 10) || 0;
  if (rawBgc !== 0) {
    const absBgc = Math.min(20, Math.abs(rawBgc));
    if (c.bgCountAspected && rawBgc > 0) {
      pushInst("sg_bgc_aligned", "RUL-SG-S1-BGC-ALIGNED-LIMIT-BONUS", { alignedDomainRating: absBgc });
    } else {
      pushInst("sg_bgc_penalty", "RUL-SG-S1-BGC-EFFECTIVE-PENALTY-STANDARD", {
        customaryBgc: 0,
        temporaryBgc: absBgc,
        hasHomeGround: c.bgCountAcclimated ? 1 : 0
      });
    }
  }

  return instances;
}

const DEFAULT_LIFESTYLE_BASE = {
  street: { cost: 0, lp: 2, comforts: [0, 1], neighborhood: [0, 1], security: [0, 1] },
  squatter: { cost: 500, lp: 2, comforts: [1, 2], neighborhood: [1, 2], security: [1, 2] },
  "bolt hole": { cost: 1000, lp: 4, comforts: [1, 2], neighborhood: [1, 4], security: [1, 4] },
  bolt: { cost: 1000, lp: 4, comforts: [1, 2], neighborhood: [1, 4], security: [1, 4] },
  low: { cost: 2000, lp: 3, comforts: [2, 3], neighborhood: [2, 3], security: [2, 3] },
  traveler: { cost: 3000, lp: 2, comforts: [1, 3], neighborhood: [1, 3], security: [1, 3] },
  medium: { cost: 5000, lp: 4, comforts: [3, 4], neighborhood: [3, 4], security: [3, 4] },
  middle: { cost: 5000, lp: 4, comforts: [3, 4], neighborhood: [3, 4], security: [3, 4] },
  commercial: { cost: 8000, lp: 4, comforts: [2, 4], neighborhood: [3, 5], security: [3, 5] },
  high: { cost: 10000, lp: 6, comforts: [4, 5], neighborhood: [4, 5], security: [4, 5] },
  luxury: { cost: 100000, lp: 12, comforts: [6, 10], neighborhood: [6, 10], security: [6, 10] },
  "hospitalized, basic": { cost: 500, lp: 0, comforts: [1, 1], neighborhood: [1, 1], security: [1, 1] },
  "hospitalized, intensive": { cost: 1000, lp: 0, comforts: [1, 1], neighborhood: [1, 1], security: [1, 1] }
};

function mapBuildMethod(v1Method) {
  const m = String(v1Method || "priority").toLowerCase();
  if (m === "sum10" || m === "sum_to_ten") return "sum_to_ten";
  if (m === "pointbuy" || m === "point_buy") return "point_buy";
  if (m === "lifemodules" || m === "life_modules") return "life_modules";
  return "priority";
}

function normalizeMetaKey(name) {
  return String(name || "human").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function normalizeGradeKey(gradeRaw) {
  return String(gradeRaw || "standard")
    .trim()
    .toLowerCase()
    .replace(/ware$/i, "");
}

function extractBonusArmorScalar(raw) {
  if (raw === null || raw === undefined) return 0;
  if (Array.isArray(raw)) {
    return raw.reduce((sum, item) => sum + extractBonusArmorScalar(item), 0);
  }
  if (typeof raw === "object") {
    const inner = raw._val ?? raw.val ?? raw["#text"] ?? 0;
    return extractBonusArmorScalar(inner);
  }
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

function getUnifiedAdeptPowers(c) {
  const primary = Array.isArray(c?.powers) ? c.powers : [];
  const legacy = Array.isArray(c?.adeptPowers) ? c.adeptPowers : [];
  if (primary.length === 0) return legacy;
  if (legacy.length === 0) return primary;
  const seen = new Set();
  const out = [];
  const keyOf = (p) => {
    if (typeof p === "string") return p.trim().toLowerCase();
    const nm = String(p?.name || p?.id || "").trim().toLowerCase();
    const tgt = String(p?.selectedTarget || p?.extra || p?.target || "").trim().toLowerCase();
    const rat = Number(p?.rating ?? p?.level ?? 1);
    return `${nm}|${tgt}|${rat}`;
  };
  for (const p of [...primary, ...legacy]) {
    if (!p) continue;
    const k = keyOf(p);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p);
  }
  return out;
}

function resolveMetatypeFromRegistry(metatypeName, registry) {
  const fallbackName = metatypeName || "Human";
  if (!registry || !registry.isReady || typeof registry.getCollection !== "function") {
    return {
      metatypeName: fallbackName,
      baseMetatypeName: fallbackName,
      metavariantOptions: [],
      racialQualities: [],
      armorBonus: /^troll\b/i.test(String(fallbackName).trim()) ? 1 : 0,
      lifestyleCostPct: /^troll\b/i.test(String(fallbackName).trim()) ? 100 : (/^dwarf\b/i.test(String(fallbackName).trim()) ? 20 : 0)
    };
  }

  const ensureArr = typeof registry.ensureArray === "function"
    ? registry.ensureArray
    : (v) => (Array.isArray(v) ? v : (v ? [v] : []));
  const allMetas = registry.getCollection("metatypes", "metatypes") || [];
  const targetLower = String(fallbackName).toLowerCase();

  let baseMeta = allMetas.find((m) => String(m.name || "").toLowerCase() === targetLower) || null;
  let activeVariant = null;

  if (!baseMeta) {
    for (const m of allMetas) {
      const mvs = ensureArr(m.metavariants?.metavariant);
      const hit = mvs.find((mv) => {
        const mvName = String(mv.name || "").toLowerCase();
        const composite = `${String(m.name || "").toLowerCase()} (${mvName})`;
        return mvName === targetLower || composite === targetLower;
      });
      if (hit) {
        baseMeta = m;
        activeVariant = hit;
        break;
      }
    }
  }

  const baseName = baseMeta?.name || fallbackName;
  const metavariantOptions = baseMeta ? ensureArr(baseMeta.metavariants?.metavariant) : [];
  const sourceObj = activeVariant || baseMeta;
  const rawQuals = ensureArr(sourceObj?.qualities?.positive?.quality)
    .concat(ensureArr(sourceObj?.qualities?.negative?.quality))
    .concat(ensureArr(sourceObj?.bonus?.qualities?.quality));
  const racialQualities = rawQuals
    .map((q) => (typeof q === "string" ? q : (q?.name || q?.["#text"] || "")))
    .filter(Boolean);

  const rawArmorBonus = sourceObj?.bonus?.armor !== undefined
    ? sourceObj.bonus.armor
    : baseMeta?.bonus?.armor;
  const armorBonus = extractBonusArmorScalar(rawArmorBonus);

  const rawLifestyleCostPct = sourceObj?.bonus?.lifestylecost !== undefined
    ? sourceObj.bonus.lifestylecost
    : baseMeta?.bonus?.lifestylecost;
  const lifestyleCostPct = extractBonusArmorScalar(rawLifestyleCostPct);

  return {
    metatypeName: fallbackName,
    baseMetatypeName: baseName,
    metavariantOptions,
    racialQualities,
    armorBonus,
    lifestyleCostPct
  };
}

function resolvePriorityTalents(priorityLetter, magicType) {
  const row = PRIORITY_TABLE.magicOrResonance[priorityLetter] || PRIORITY_TABLE.magicOrResonance.E;
  const availTalents = Object.entries(row).map(([key, spec]) => ({
    name: TALENT_LABELS[key] || key,
    magic: spec.magic || 0,
    resonance: spec.resonance || 0
  }));

  const selectedSpec = row[magicType] || null;
  let talentGrants = null;
  if (selectedSpec && selectedSpec.freeSkills) {
    const fs = selectedSpec.freeSkills;
    if (fs.kind === "magical_group") {
      talentGrants = {
        skillQty: 0,
        skillVal: 0,
        skillType: "",
        skillGroupQty: fs.count || 0,
        skillGroupVal: fs.rating || 0,
        skillGroupChoices: ["Conjuring", "Enchanting", "Sorcery"]
      };
    } else {
      const sType = fs.kind === "magical"
        ? "magic"
        : (String(fs.kind || "").includes("resonance") ? "resonance" : "active");
      talentGrants = {
        skillQty: fs.count || 0,
        skillVal: fs.rating || 0,
        skillType: sType,
        skillGroupQty: 0,
        skillGroupVal: 0,
        skillGroupChoices: []
      };
    }
  }

  return { availTalents, talentGrants, selectedSpec };
}

function ensureArraySafe(val, registry) {
  if (registry && typeof registry.ensureArray === "function") return registry.ensureArray(val);
  if (Array.isArray(val)) return val;
  return val !== undefined && val !== null ? [val] : [];
}

function resolveLifeModules(rawLifeModules, registry) {
  const attrBonuses = { BOD: 0, AGI: 0, REA: 0, STR: 0, WIL: 0, LOG: 0, INT: 0, CHA: 0, EDG: 0 };
  const skillBonuses = {};
  const skillGroupBonuses = {};
  const skillNames = [];
  const grantedKnowledgeSkills = [];
  const grantedQualities = [];
  const grantedContacts = [];
  const grantedSpecializations = [];
  let freeNegativeQualities = 0;
  let freePositiveQualities = 0;
  let nuyenBonus = 0;
  let totalKarmaCost = 0;
  const resolvedModules = [];

  for (const entry of (Array.isArray(rawLifeModules) ? rawLifeModules : [])) {
    if (!entry) continue;
    const modId = typeof entry === "object" ? entry.id : entry;
    const verName = typeof entry === "object" ? entry.versionName : null;
    const lm = (registry && typeof registry.getById === "function" ? registry.getById(modId) : null)
      || (registry && typeof registry.getByName === "function" ? registry.getByName("lifemodules", "modules", modId) : null);
    if (!lm) continue;

    totalKarmaCost += Number(lm.karma || 0);
    const versions = lm.versions?.version ? ensureArraySafe(lm.versions.version, registry) : [];
    const chosenVer = (verName && versions.find((v) => v.name === verName)) || versions[0] || null;
    const bonusNodes = [lm.bonus, chosenVer?.bonus].filter(Boolean);
    const summaryGrants = [];

    for (const bNode of bonusNodes) {
      if (bNode.attributelevel) {
        for (const al of ensureArraySafe(bNode.attributelevel, registry)) {
          const k = String(al?.name || "").toUpperCase();
          const v = Number(al?.val ?? 1);
          if (attrBonuses[k] !== undefined) {
            attrBonuses[k] += v;
            summaryGrants.push(`+${v} ${k}`);
          }
        }
      }
      if (bNode.skilllevel) {
        for (const sl of ensureArraySafe(bNode.skilllevel, registry)) {
          const origName = String(sl?.name || "").trim();
          const sk = origName.toLowerCase();
          const v = Number(sl?.val ?? 1);
          if (sk) {
            skillBonuses[sk] = (skillBonuses[sk] || 0) + v;
            skillNames.push(origName);
            summaryGrants.push(`+${v} ${origName}`);
          }
        }
      }
      if (bNode.skillgrouplevel) {
        for (const sg of ensureArraySafe(bNode.skillgrouplevel, registry)) {
          const grpName = String(sg?.name || "").trim();
          const v = Number(sg?.val ?? 1);
          if (grpName && v) {
            skillGroupBonuses[grpName] = (skillGroupBonuses[grpName] || 0) + v;
            summaryGrants.push(`+${v} ${grpName} (Group)`);
          }
        }
      }
      if (bNode.knowledgeskilllevel) {
        for (const kl of ensureArraySafe(bNode.knowledgeskilllevel, registry)) {
          const kName = kl?.name || (kl?.options ? "Language Choice" : "Knowledge");
          const kVal = Number(kl?.val ?? 1);
          const kCat = kl?.group || "Academic";
          grantedKnowledgeSkills.push({ name: kName, category: kCat, rating: kVal, fromLifeModule: lm.name });
          summaryGrants.push(`+${kVal} ${kName} (${kCat})`);
        }
      }
      if (bNode.qualitylevel) {
        for (const ql of ensureArraySafe(bNode.qualitylevel, registry)) {
          // Föredra kvalitetsnamn framför kategori/grupp (fixar 4D-bugg)
          const qName = typeof ql === "object" ? (ql.name || ql._val || ql.group || "Quality") : ql;
          const qRating = typeof ql === "object" ? Number(ql.val ?? ql.rating ?? 1) : 1;
          grantedQualities.push({ name: qName, rating: qRating, fromLifeModule: lm.name });
          summaryGrants.push(`Quality: ${qName}${qRating > 1 ? ` R${qRating}` : ""}`);
        }
      }
      if (bNode.addqualities) {
        const aqNodes = ensureArraySafe(bNode.addqualities, registry);
        for (const aq of aqNodes) {
          const rawList = aq?.addquality !== undefined ? ensureArraySafe(aq.addquality, registry) : [aq];
          for (const qItem of rawList) {
            const qName = typeof qItem === "string" ? qItem.trim() : String(qItem?.name || qItem?._val || "").trim();
            const qRating = typeof qItem === "object" ? Number(qItem?.rating ?? qItem?.val ?? 1) : 1;
            if (qName) {
              grantedQualities.push({ name: qName, rating: qRating, fromLifeModule: lm.name });
              summaryGrants.push(`Quality: ${qName}`);
            }
          }
        }
      }
      if (bNode.freenegativequalities !== undefined) {
        const v = Number(bNode.freenegativequalities || 0);
        if (Number.isFinite(v) && v !== 0) {
          freeNegativeQualities += v;
          summaryGrants.push(`Free Negative Qualities: ${v}`);
        }
      }
      if (bNode.freepositivequalities !== undefined) {
        const v = Number(bNode.freepositivequalities || 0);
        if (Number.isFinite(v) && v !== 0) {
          freePositiveQualities += v;
          summaryGrants.push(`Free Positive Qualities: ${v}`);
        }
      }
      if (bNode.nuyenamt !== undefined) {
        const v = Number(bNode.nuyenamt || 0);
        if (Number.isFinite(v) && v !== 0) {
          nuyenBonus += v;
          summaryGrants.push(`+${v}¥`);
        }
      }
      if (bNode.addcontact) {
        for (const ct of ensureArraySafe(bNode.addcontact, registry)) {
          if (!ct || typeof ct !== "object") continue;
          const conn = Number(ct.connection ?? 1);
          const loy = Number(ct.loyalty ?? 1);
          grantedContacts.push({
            name: ct.name || `Contact (${lm.name})`,
            connection: conn,
            loyalty: loy,
            fromLifeModule: lm.name
          });
          summaryGrants.push(`Contact (C${conn}/L${loy})`);
        }
      }
      if (bNode.addskillspecialization) {
        for (const sp of ensureArraySafe(bNode.addskillspecialization, registry)) {
          if (!sp || typeof sp !== "object") continue;
          const skillsArr = ensureArraySafe(sp.skill, registry).map((s) => String(s || "").trim()).filter(Boolean);
          const specsArr = ensureArraySafe(sp.spec, registry).map((s) => String(s || "").trim()).filter(Boolean);
          for (const sk of skillsArr) {
            for (const sc of specsArr) {
              grantedSpecializations.push({ skill: sk, spec: sc, fromLifeModule: lm.name });
              summaryGrants.push(`Spec: ${sk} (${sc})`);
            }
          }
        }
      }
    }

    resolvedModules.push({
      id: lm.id,
      name: lm.name,
      stage: lm.stage || "Module",
      karma: Number(lm.karma || 0),
      versionName: chosenVer?.name || null,
      versions: versions.map((v) => v.name),
      grants: summaryGrants,
      source: `${lm.source || "RF"} p.${lm.page || "?"}`
    });
  }

  return {
    attrBonuses,
    skillBonuses,
    skillGroupBonuses,
    skillNames,
    grantedKnowledgeSkills,
    grantedQualities,
    grantedContacts,
    grantedSpecializations,
    freeNegativeQualities,
    freePositiveQualities,
    nuyenBonus,
    totalKarmaCost,
    resolvedModules
  };
}

function normalizeQualityAttrKey(raw) {
  const s = String(raw || "").trim().toUpperCase();
  if (!s) return "";
  const map = {
    BOD: "BOD", BODY: "BOD",
    AGI: "AGI", AGILITY: "AGI",
    REA: "REA", REACTION: "REA",
    STR: "STR", STRENGTH: "STR",
    WIL: "WIL", WILLPOWER: "WIL",
    LOG: "LOG", LOGIC: "LOG",
    INT: "INT", INTUITION: "INT",
    CHA: "CHA", CHARISMA: "CHA",
    EDG: "EDG", EDGE: "EDG",
    MAG: "MAG", MAGIC: "MAG",
    RES: "RES", RESONANCE: "RES"
  };
  return map[s] || "";
}

function evalSimpleArithmetic(expr) {
  const s = String(expr || "").replace(/[^0-9.+\-*/()]/g, "");
  if (!s) return NaN;
  let pos = 0;
  const peek = () => s[pos];
  const consume = () => s[pos++];
  function parseExpr() {
    let val = parseTerm();
    while (pos < s.length && (peek() === "+" || peek() === "-")) {
      const op = consume();
      const rhs = parseTerm();
      val = op === "+" ? (val + rhs) : (val - rhs);
    }
    return val;
  }
  function parseTerm() {
    let val = parseFactor();
    while (pos < s.length && (peek() === "*" || peek() === "/")) {
      const op = consume();
      const rhs = parseFactor();
      val = op === "*" ? (val * rhs) : (rhs !== 0 ? (val / rhs) : 0);
    }
    return val;
  }
  function parseFactor() {
    if (peek() === "+") { consume(); return parseFactor(); }
    if (peek() === "-") { consume(); return -parseFactor(); }
    if (peek() === "(") {
      consume();
      const val = parseExpr();
      if (peek() === ")") consume();
      return val;
    }
    const start = pos;
    while (pos < s.length && /[0-9.]/.test(peek())) pos++;
    return parseFloat(s.slice(start, pos));
  }
  const out = parseExpr();
  return Number.isFinite(out) ? out : NaN;
}

function scaleQualityAttrNum(rawVal, rating) {
  if (rawVal === undefined || rawVal === null || rawVal === "") return 0;
  if (typeof rawVal === "number" && Number.isFinite(rawVal)) return rawVal * rating;
  const str = String(rawVal).trim();
  if (/rating/i.test(str)) {
    const substituted = str.replace(/\brating\b/gi, String(rating));
    const evaluated = evalSimpleArithmetic(substituted);
    if (Number.isFinite(evaluated)) return evaluated;
    const sign = str.startsWith("-") ? -1 : 1;
    return sign * rating;
  }
  const n = Number(str);
  return Number.isFinite(n) ? n * rating : 0;
}

function extractQualityBonusScalar(rawVal, rating) {
  if (rawVal === undefined || rawVal === null || rawVal === "") return 0;
  if (Array.isArray(rawVal)) {
    return rawVal.reduce((acc, item) => acc + extractQualityBonusScalar(item, rating), 0);
  }
  if (typeof rawVal === "object") {
    const inner = rawVal._val ?? rawVal.val ?? rawVal.value ?? rawVal.bonus;
    return extractQualityBonusScalar(inner, rating);
  }
  return scaleQualityAttrNum(rawVal, rating);
}

function resolveQualities(rawQualities, registry, extraFreeQualities = []) {
  let posQualityKarma = 0;
  let negQualityKarma = 0;
  const qualityAttrMods = {};
  const qualityMods = {
    skillBonuses: {},
    limits: { physical: 0, mental: 0, social: 0, astral: 0 },
    monitors: { physical: 0, stun: 0, overflow: 0 },
    armor: 0,
    initiative: 0,
    initiativeDice: 0,
    notoriety: 0,
    lifestyleCostPct: 0
  };
  const addAttrMod = (attrKey, minD, maxD, valD) => {
    const k = normalizeQualityAttrKey(attrKey);
    if (!k) return;
    if (!qualityAttrMods[k]) qualityAttrMods[k] = { min: 0, max: 0, val: 0 };
    qualityAttrMods[k].min += Number(minD || 0);
    qualityAttrMods[k].max += Number(maxD || 0);
    qualityAttrMods[k].val += Number(valD || 0);
  };
  const addSkillMod = (skillName, delta) => {
    const k = String(skillName || "").trim().toLowerCase();
    const d = Number(delta || 0);
    if (!k || !d) return;
    qualityMods.skillBonuses[k] = (qualityMods.skillBonuses[k] || 0) + d;
  };

  const applyBonusNode = (b, effRating, selectedTarget, opts = null) => {
    if (!b || typeof b !== "object") return false;
    let handledAttr = false;
    if (b.selectattribute && selectedTarget) {
      const sa = b.selectattribute;
      addAttrMod(
        selectedTarget,
        scaleQualityAttrNum(sa.min, effRating),
        scaleQualityAttrNum(sa.max, effRating),
        scaleQualityAttrNum(sa.val, effRating)
      );
      handledAttr = true;
    }
    if (b.specificattribute) {
      const list = Array.isArray(b.specificattribute) ? b.specificattribute : [b.specificattribute];
      for (const sa of list) {
        if (!sa || !sa.name) continue;
        addAttrMod(
          sa.name,
          scaleQualityAttrNum(sa.min, effRating),
          scaleQualityAttrNum(sa.max, effRating),
          scaleQualityAttrNum(sa.val, effRating)
        );
        handledAttr = true;
      }
    }
    if (b.specificskill) {
      const list = Array.isArray(b.specificskill) ? b.specificskill : [b.specificskill];
      for (const sk of list) {
        if (!sk || !sk.name) continue;
        const delta = extractQualityBonusScalar(sk.bonus ?? sk.val, effRating);
        addSkillMod(sk.name, delta);
      }
    }
    if (b.selectskill && selectedTarget) {
      const delta = extractQualityBonusScalar(b.selectskill.bonus ?? b.selectskill.val, effRating);
      addSkillMod(selectedTarget, delta);
    }
    if (b.conditionmonitor && typeof b.conditionmonitor === "object") {
      qualityMods.monitors.physical += extractQualityBonusScalar(b.conditionmonitor.physical, effRating);
      qualityMods.monitors.stun += extractQualityBonusScalar(b.conditionmonitor.stun, effRating);
      qualityMods.monitors.overflow += extractQualityBonusScalar(b.conditionmonitor.overflow, effRating);
    }
    if (b.armor !== undefined) {
      qualityMods.armor += extractQualityBonusScalar(b.armor, effRating);
    }
    if (b.physicallimit !== undefined) qualityMods.limits.physical += extractQualityBonusScalar(b.physicallimit, effRating);
    if (b.mentallimit !== undefined) qualityMods.limits.mental += extractQualityBonusScalar(b.mentallimit, effRating);
    if (b.sociallimit !== undefined) qualityMods.limits.social += extractQualityBonusScalar(b.sociallimit, effRating);
    if (b.astrallimit !== undefined) qualityMods.limits.astral += extractQualityBonusScalar(b.astrallimit, effRating);
    if (b.initiative !== undefined && !opts?.skipInit) qualityMods.initiative += extractQualityBonusScalar(b.initiative, effRating);
    if (b.initiativepass !== undefined && !opts?.skipInit) qualityMods.initiativeDice += extractQualityBonusScalar(b.initiativepass, effRating);
    if (b.notoriety !== undefined) qualityMods.notoriety += extractQualityBonusScalar(b.notoriety, effRating);
    if (b.lifestylecost !== undefined) qualityMods.lifestyleCostPct += extractQualityBonusScalar(b.lifestylecost, effRating);
    return handledAttr;
  };

  const applyQualityBonuses = (qDef, name, rating, selectedTarget) => {
    const skipInit = /lightning\s*reflexes/i.test(String(name || ""));
    const handledFirst = qDef?.firstlevelbonus ? applyBonusNode(qDef.firstlevelbonus, 1, selectedTarget, { skipInit }) : false;
    const handledMain = qDef?.bonus ? applyBonusNode(qDef.bonus, rating, selectedTarget, { skipInit }) : false;
    // Reservmönster om registry saknas i fristående enhetstester
    if (!handledFirst && !handledMain) {
      const nm = String(name || "");
      if (/^exceptional\s+attribute/i.test(nm) && selectedTarget) {
        addAttrMod(selectedTarget, 0, 1, 0);
      } else if (/^lucky$/i.test(nm)) {
        addAttrMod("EDG", 0, 1, 0);
      } else if (/^metagenic\s+improvement\s*\(([^)]+)\)/i.test(nm)) {
        const m = nm.match(/\(([^)]+)\)/);
        if (m) addAttrMod(m[1], 1, 1, 0);
      } else if (/^impaired(\s+attribute)?\s*\(([^)]+)\)/i.test(nm)) {
        const m = nm.match(/\(([^)]+)\)/);
        if (m) addAttrMod(m[1], 0, -2, 0);
      } else if (/^infirm$/i.test(nm) || /^aged$/i.test(nm)) {
        for (const pk of ["BOD", "AGI", "REA", "STR"]) addAttrMod(pk, 0, -1 * rating, 0);
      }
    }
  };

  const grantedFromBonus = [];
  const collectGrantedQualities = (qDef, parentName) => {
    const b = qDef?.bonus && typeof qDef.bonus === "object" ? qDef.bonus : null;
    if (!b) return;
    const resolveRef = (rawRef) => {
      if (!rawRef) return null;
      const refStr = typeof rawRef === "string" ? rawRef.trim() : String(rawRef._val || rawRef.name || "").trim();
      if (!refStr) return null;
      const sel = typeof rawRef === "object" ? String(rawRef.select || rawRef.extra || "").trim() : "";
      const r = typeof rawRef === "object" ? Math.max(1, Number(rawRef.rating || 1)) : 1;
      let def = null;
      if (registry && registry.isReady) {
        if (typeof registry.getById === "function") def = registry.getById(refStr);
        if (!def && typeof registry.getByName === "function") def = registry.getByName("qualities", "qualities", refStr);
      }
      return {
        id: def?.id || (/^[0-9a-f-]{32,}$/i.test(refStr) ? refStr : undefined),
        name: def?.name || refStr,
        def,
        selectedTarget: sel,
        rating: r,
        fromQuality: parentName
      };
    };
    if (b.freequality) {
      const list = Array.isArray(b.freequality) ? b.freequality : [b.freequality];
      for (const item of list) {
        const g = resolveRef(item);
        if (g) grantedFromBonus.push(g);
      }
    }
    if (b.addqualities?.addquality) {
      const list = Array.isArray(b.addqualities.addquality) ? b.addqualities.addquality : [b.addqualities.addquality];
      for (const item of list) {
        const g = resolveRef(item);
        if (g) grantedFromBonus.push(g);
      }
    }
  };

  const v2Qualities = (rawQualities || []).map((q) => {
    const qObj = typeof q === "string" ? { name: q } : (q || {});
    const qDef = (registry && registry.isReady && typeof registry.getByName === "function")
      ? registry.getByName("qualities", "qualities", qObj.name || qObj.id)
      : null;
    const rating = Math.max(1, Number(qObj.rating || 1));
    const selectedTarget = String(qObj.selectedTarget || qObj.extra || qObj.target || "").trim();
    const categoryRaw = String(qDef?.category || qObj.category || qObj.type || "Positive");
    const isNeg = /negative/i.test(categoryRaw);
    const unitKarma = Number(qDef?.karma ?? qObj.karma ?? 0);
    const totalKarma = Math.abs(unitKarma) * rating;

    if (isNeg) negQualityKarma += totalKarma;
    else posQualityKarma += totalKarma;

    const resolvedName = qObj.name || qDef?.name || "";
    applyQualityBonuses(qDef, resolvedName, rating, selectedTarget);
    collectGrantedQualities(qDef, resolvedName);

    return {
      id: qObj.id || qDef?.id || undefined,
      name: resolvedName,
      type: isNeg ? "negative" : "positive",
      karma: totalKarma,
      rating: rating,
      selectedTarget: selectedTarget || undefined
    };
  });

  const freeGrantedQualities = [];
  for (const gq of grantedFromBonus) {
    const matchNameLower = String(gq.name || "").trim().toLowerCase();
    const existing = v2Qualities.find((vq) =>
      vq.karma > 0 &&
      ((gq.id && vq.id === gq.id) || String(vq.name || "").trim().toLowerCase() === matchNameLower)
    );
    if (existing) {
      if (existing.type === "negative") negQualityKarma = Math.max(0, negQualityKarma - existing.karma);
      else posQualityKarma = Math.max(0, posQualityKarma - existing.karma);
      existing.karma = 0;
      existing.freeFrom = gq.fromQuality;
      freeGrantedQualities.push({
        id: existing.id,
        name: existing.name,
        type: existing.type,
        karma: 0,
        rating: existing.rating,
        selectedTarget: existing.selectedTarget || gq.selectedTarget || undefined,
        freeFrom: gq.fromQuality
      });
    } else {
      const qDef = gq.def || null;
      const categoryRaw = String(qDef?.category || "Positive");
      const isNeg = /negative/i.test(categoryRaw);
      applyQualityBonuses(qDef, gq.name, gq.rating, gq.selectedTarget);
      const entry = {
        id: gq.id || qDef?.id || undefined,
        name: gq.name,
        type: isNeg ? "negative" : "positive",
        karma: 0,
        rating: gq.rating,
        selectedTarget: gq.selectedTarget || undefined,
        freeFrom: gq.fromQuality
      };
      v2Qualities.push(entry);
      freeGrantedQualities.push(entry);
    }
  }

  for (const fq of (Array.isArray(extraFreeQualities) ? extraFreeQualities : [])) {
    if (!fq || !fq.name) continue;
    const qDef = (registry && registry.isReady && typeof registry.getByName === "function")
      ? registry.getByName("qualities", "qualities", fq.name)
      : null;
    const categoryRaw = String(qDef?.category || "Positive");
    const isNeg = /negative/i.test(categoryRaw);
    const rating = Math.max(1, Number(fq.rating || 1));
    const selectedTarget = String(fq.selectedTarget || fq.extra || "").trim();
    applyQualityBonuses(qDef, fq.name, rating, selectedTarget);
    v2Qualities.push({
      id: qDef?.id || undefined,
      name: fq.name,
      type: isNeg ? "negative" : "positive",
      karma: 0,
      rating,
      selectedTarget: selectedTarget || undefined,
      fromLifeModule: fq.fromLifeModule || undefined
    });
  }

  const hasLowPainTolerance = v2Qualities.some((q) => /low\s*pain\s*tolerance/i.test(String(q.name || q.id || "")));
  const highPainMatch = v2Qualities.find((q) => /high\s*pain\s*tolerance/i.test(String(q.name || q.id || "")));
  const highPainToleranceRating = highPainMatch ? Math.min(3, Math.max(1, Number(highPainMatch.rating || 1))) : 0;

  v2Qualities.lowPainTolerance = hasLowPainTolerance;
  v2Qualities.highPainToleranceRating = highPainToleranceRating;
  v2Qualities.exceptionalAttribute = v2Qualities.some((q) => /exceptional\s+attribute/i.test(String(q.name || q.id || "")));
  v2Qualities.lucky = v2Qualities.some((q) => /^lucky$/i.test(String(q.name || q.id || "")));

  return {
    v2Qualities,
    freeGrantedQualities,
    qualityAttrMods,
    qualityMods,
    posQualityKarma,
    negQualityKarma,
    effectiveNegGrant: Math.min(25, negQualityKarma)
  };
}

function resolveDomainBonuses(c, registry) {
  const mods = {
    attrAug: {},
    skillBonuses: {},
    skillCategoryBonuses: {},
    limits: { physical: 0, mental: 0, social: 0, astral: 0 },
    limitModifiers: [],
    monitors: { physical: 0, stun: 0, overflow: 0 },
    armor: 0,
    damageResistance: 0,
    dodge: 0,
    initiative: 0,
    initiativeDice: 0,
    matrixInitDice: 0,
    composure: 0,
    judgeIntentions: 0,
    livingPersona: { attack: 0, sleaze: 0, dataProc: 0, firewall: 0 },
    grantedQualities: [],
    specificPowers: [],
    spellCategory: {},
    spellDicePool: {},
    spellCategoryDrain: {},
    spellCategoryDamage: {},
    walkMultiplierPct: 0,
    runMultiplierPct: 0,
    sprintBonus: 0,
    movementReplace: [],
    unarmedDv: 0,
    unarmedDvPhysical: false,
    unarmedAp: 0,
    unarmedReach: 0,
    recovery: { physical: 0, stun: 0, fatigueResist: 0 },
    elementalArmor: { fire: 0, cold: 0, electricity: 0, toxin: 0, pathogen: 0 },
    resistances: { spellResistance: 0, drainResist: 0, fadingResist: 0 },
    essencePenaltyScaled: 0,
    essMultipliers: { bioware: null, cyberware: null, genetech: null },
    disabledQualities: [],
    disabledSkills: [],
    disabledSkillGroups: []
  };

  const addAttrAug = (attrKey, delta) => {
    const k = normalizeQualityAttrKey(attrKey);
    const d = Number(delta || 0);
    if (!k || !d) return;
    mods.attrAug[k] = (mods.attrAug[k] || 0) + d;
  };
  const addSkill = (name, delta) => {
    const k = String(name || "").trim().toLowerCase();
    const d = Number(delta || 0);
    if (!k || !d) return;
    mods.skillBonuses[k] = (mods.skillBonuses[k] || 0) + d;
  };

  const applyBonusObj = (b, rating, selectedTarget, opts = {}) => {
    if (!b || typeof b !== "object") return;
    if (opts.includeAttr) {
      if (b.selectattribute && selectedTarget) {
        addAttrAug(selectedTarget, extractQualityBonusScalar(b.selectattribute.val, rating));
      }
      if (b.specificattribute) {
        const list = Array.isArray(b.specificattribute) ? b.specificattribute : [b.specificattribute];
        for (const sa of list) {
          if (sa && sa.name && sa.val !== undefined) {
            addAttrAug(sa.name, extractQualityBonusScalar(sa.val, rating));
          }
        }
      }
    }
    if (b.specificskill) {
      const list = Array.isArray(b.specificskill) ? b.specificskill : [b.specificskill];
      for (const sk of list) {
        if (sk && sk.name) addSkill(sk.name, extractQualityBonusScalar(sk.bonus ?? sk.val, rating));
      }
    }
    if (b.selectskill && selectedTarget) {
      addSkill(selectedTarget, extractQualityBonusScalar(b.selectskill.bonus ?? b.selectskill.val, rating));
    }
    if (b.skillcategory) {
      const list = Array.isArray(b.skillcategory) ? b.skillcategory : [b.skillcategory];
      for (const sc of list) {
        if (sc && sc.name) {
          const ck = String(sc.name).trim().toLowerCase();
          mods.skillCategoryBonuses[ck] = (mods.skillCategoryBonuses[ck] || 0) + extractQualityBonusScalar(sc.bonus ?? sc.val, rating);
        }
      }
    }
    if (b.conditionmonitor && typeof b.conditionmonitor === "object") {
      mods.monitors.physical += extractQualityBonusScalar(b.conditionmonitor.physical, rating);
      mods.monitors.stun += extractQualityBonusScalar(b.conditionmonitor.stun, rating);
      mods.monitors.overflow += extractQualityBonusScalar(b.conditionmonitor.overflow, rating);
    }
    if (b.armor !== undefined && !opts.skipArmor) {
      mods.armor += extractQualityBonusScalar(b.armor, rating);
    }
    if (b.damageresistance !== undefined && !opts.skipDamageResist) {
      mods.damageResistance += extractQualityBonusScalar(b.damageresistance, rating);
    }
    if (b.dodge !== undefined && !opts.skipDodge) {
      mods.dodge += extractQualityBonusScalar(b.dodge, rating);
    }
    if (b.physicallimit !== undefined) mods.limits.physical += extractQualityBonusScalar(b.physicallimit, rating);
    if (b.mentallimit !== undefined) mods.limits.mental += extractQualityBonusScalar(b.mentallimit, rating);
    if (b.sociallimit !== undefined) mods.limits.social += extractQualityBonusScalar(b.sociallimit, rating);
    if (b.astrallimit !== undefined) mods.limits.astral += extractQualityBonusScalar(b.astrallimit, rating);
    if (b.limitmodifier) {
      const list = Array.isArray(b.limitmodifier) ? b.limitmodifier : [b.limitmodifier];
      for (const lm of list) {
        if (lm && lm.limit) {
          mods.limitModifiers.push({
            limit: String(lm.limit),
            value: extractQualityBonusScalar(lm.value ?? lm.val, rating),
            condition: String(lm.condition || "")
          });
        }
      }
    }
    if (b.composure !== undefined) mods.composure += extractQualityBonusScalar(b.composure, rating);
    if (b.judgeintentions !== undefined) mods.judgeIntentions += extractQualityBonusScalar(b.judgeintentions, rating);
    if (opts.includeInit) {
      if (b.initiative !== undefined) mods.initiative += extractQualityBonusScalar(b.initiative, rating);
      if (b.initiativepass !== undefined) mods.initiativeDice += extractQualityBonusScalar(b.initiativepass, rating);
    }
    if (b.matrixinitiativediceadd !== undefined) {
      mods.matrixInitDice += extractQualityBonusScalar(b.matrixinitiativediceadd, rating);
    }
    if (b.livingpersona && typeof b.livingpersona === "object") {
      mods.livingPersona.attack += extractQualityBonusScalar(b.livingpersona.attack, rating);
      mods.livingPersona.sleaze += extractQualityBonusScalar(b.livingpersona.sleaze, rating);
      mods.livingPersona.dataProc += extractQualityBonusScalar(b.livingpersona.dataprocessing, rating);
      mods.livingPersona.firewall += extractQualityBonusScalar(b.livingpersona.firewall, rating);
    }
    // Mentor Spirits & Foci: spellcategory, spelldicepool, spellcategorydrain, spellcategorydamage, specificpower
    if (b.spellcategory) {
      const list = Array.isArray(b.spellcategory) ? b.spellcategory : [b.spellcategory];
      for (const sc of list) {
        if (!sc) continue;
        const cat = String(sc.name || sc.category || selectedTarget || "").trim().toLowerCase();
        const val = extractQualityBonusScalar(sc.val ?? sc.bonus ?? rating, rating);
        if (cat && val) mods.spellCategory[cat] = (mods.spellCategory[cat] || 0) + val;
      }
    }
    if (b.spelldicepool) {
      const list = Array.isArray(b.spelldicepool) ? b.spelldicepool : [b.spelldicepool];
      for (const sd of list) {
        if (!sd) continue;
        const spName = String(sd.name || selectedTarget || "").trim().toLowerCase();
        const val = extractQualityBonusScalar(sd.val ?? sd.bonus, rating);
        if (spName && val) mods.spellDicePool[spName] = (mods.spellDicePool[spName] || 0) + val;
      }
    }
    if (b.spellcategorydrain) {
      const list = Array.isArray(b.spellcategorydrain) ? b.spellcategorydrain : [b.spellcategorydrain];
      for (const sc of list) {
        if (!sc) continue;
        const cat = String(sc.category || sc.name || selectedTarget || "").trim().toLowerCase();
        const val = extractQualityBonusScalar(sc.val ?? sc.bonus, rating);
        if (cat && val) mods.spellCategoryDrain[cat] = (mods.spellCategoryDrain[cat] || 0) + val;
      }
    }
    if (b.spellcategorydamage) {
      const list = Array.isArray(b.spellcategorydamage) ? b.spellcategorydamage : [b.spellcategorydamage];
      for (const sc of list) {
        if (!sc) continue;
        const cat = String(sc.category || sc.name || selectedTarget || "").trim().toLowerCase();
        const val = extractQualityBonusScalar(sc.val ?? sc.bonus, rating);
        if (cat && val) mods.spellCategoryDamage[cat] = (mods.spellCategoryDamage[cat] || 0) + val;
      }
    }
    if (b.specificpower) {
      const list = Array.isArray(b.specificpower) ? b.specificpower : [b.specificpower];
      for (const sp of list) {
        const pName = typeof sp === "string" ? sp : String(sp?.name || "").trim();
        if (pName) mods.specificPowers.push({ name: pName, val: Number(sp?.val || 1) });
      }
    }
    // Movement multipliers & replacement
    if (b.walkmultiplier) {
      const list = Array.isArray(b.walkmultiplier) ? b.walkmultiplier : [b.walkmultiplier];
      for (const wm of list) mods.walkMultiplierPct += Number(wm?.percent ?? wm?.val ?? wm ?? 0);
    }
    if (b.runmultiplier) {
      const list = Array.isArray(b.runmultiplier) ? b.runmultiplier : [b.runmultiplier];
      for (const rm of list) mods.runMultiplierPct += Number(rm?.percent ?? rm?.val ?? rm ?? 0);
    }
    if (b.sprintbonus) {
      const list = Array.isArray(b.sprintbonus) ? b.sprintbonus : [b.sprintbonus];
      for (const sb of list) mods.sprintBonus += Number(sb?.val ?? sb ?? 0);
    }
    if (b.movementreplace) {
      const list = Array.isArray(b.movementreplace) ? b.movementreplace : [b.movementreplace];
      for (const mr of list) if (mr && typeof mr === "object") mods.movementReplace.push(mr);
    }
    // Unarmed combat modifiers
    if (b.unarmeddv !== undefined && !opts.skipUnarmedDv) {
      mods.unarmedDv += extractQualityBonusScalar(b.unarmeddv, rating);
    }
    if (Object.prototype.hasOwnProperty.call(b, "unarmeddvphysical")) {
      mods.unarmedDvPhysical = true;
    }
    if (b.unarmedap !== undefined) mods.unarmedAp += extractQualityBonusScalar(b.unarmedap, rating);
    if (b.unarmedreach !== undefined) mods.unarmedReach += extractQualityBonusScalar(b.unarmedreach, rating);
    // Recovery & Fatigue
    if (b.physicalcmrecovery !== undefined) mods.recovery.physical += extractQualityBonusScalar(b.physicalcmrecovery, rating);
    if (b.stuncmrecovery !== undefined) mods.recovery.stun += extractQualityBonusScalar(b.stuncmrecovery, rating);
    if (b.fatigueresist !== undefined) mods.recovery.fatigueResist += extractQualityBonusScalar(b.fatigueresist, rating);
    // Elemental & Toxin/Pathogen Armor/Resist
    if (b.firearmor !== undefined) mods.elementalArmor.fire += extractQualityBonusScalar(b.firearmor, rating);
    if (b.coldarmor !== undefined) mods.elementalArmor.cold += extractQualityBonusScalar(b.coldarmor, rating);
    if (b.electricityarmor !== undefined) mods.elementalArmor.electricity += extractQualityBonusScalar(b.electricityarmor, rating);
    for (const tk of ["toxincontactresist", "toxiningestionresist", "toxininhalationresist", "toxininjectionresist"]) {
      if (b[tk] !== undefined) mods.elementalArmor.toxin = Math.max(mods.elementalArmor.toxin, extractQualityBonusScalar(b[tk], rating));
    }
    for (const pk of ["pathogencontactresist", "pathogeningestionresist", "pathogeninhalationresist", "pathogeninjectionresist"]) {
      if (b[pk] !== undefined) mods.elementalArmor.pathogen = Math.max(mods.elementalArmor.pathogen, extractQualityBonusScalar(b[pk], rating));
    }
    // Spell, Drain & Fading Resistance
    if (b.spellresistance !== undefined) mods.resistances.spellResistance += extractQualityBonusScalar(b.spellresistance, rating);
    if (b.drainresist !== undefined) mods.resistances.drainResist += extractQualityBonusScalar(b.drainresist, rating);
    if (b.fadingresist !== undefined) mods.resistances.fadingResist += extractQualityBonusScalar(b.fadingresist, rating);
    // Essence penalty & multipliers
    if (b.essencepenalty !== undefined) mods.essencePenaltyScaled += Math.round(extractQualityBonusScalar(b.essencepenalty, rating) * 10000);
    if (b.essencepenaltyt100 !== undefined) mods.essencePenaltyScaled += Math.round(extractQualityBonusScalar(b.essencepenaltyt100, rating) * 100);
    if (b.biowareessmultiplier !== undefined) mods.essMultipliers.bioware = Number(b.biowareessmultiplier);
    if (b.cyberwareessmultiplier !== undefined) mods.essMultipliers.cyberware = Number(b.cyberwareessmultiplier);
    if (b.genetechessmultiplier !== undefined) mods.essMultipliers.genetech = Number(b.genetechessmultiplier);
    // Disable constraints (validation)
    if (b.disablequality) {
      for (const dq of (Array.isArray(b.disablequality) ? b.disablequality : [b.disablequality])) {
        const s = String(dq || "").trim();
        if (s) mods.disabledQualities.push(s);
      }
    }
    if (b.skilldisable) {
      for (const ds of (Array.isArray(b.skilldisable) ? b.skilldisable : [b.skilldisable])) {
        const s = String(ds || "").trim();
        if (s) mods.disabledSkills.push(s);
      }
    }
    if (b.skillgroupdisable) {
      for (const dsg of (Array.isArray(b.skillgroupdisable) ? b.skillgroupdisable : [b.skillgroupdisable])) {
        const s = String(dsg || "").trim();
        if (s) mods.disabledSkillGroups.push(s);
      }
    }
  };

  const hasReg = Boolean(registry && registry.isReady && typeof registry.getByName === "function");

  // 1. Cyberware & Bioware (undvik dubbelräkning med V2-bundna regler för Bone Lacing/Density/Reakt/Synaptic Accel)
  for (const a of (Array.isArray(c.augmentations) ? c.augmentations : [])) {
    if (!a || typeof a !== "object") continue;
    const nm = String(a.name || a.id || "");
    if (!nm) continue;
    const isCyberlimb = /cyberarm|cyberleg|cyberhand|cyberfoot|cybertorso|cyberskull/i.test(nm);
    const isBoneLacing = /bone\s*lacing/i.test(nm);
    const isBoneDensity = /bone\s*density\s*augmentation/i.test(nm);
    const isV2Dodge = /\breakt\b|synaptic\s*acceleration/i.test(nm);
    const rating = Math.max(1, Number(a.rating || 1));
    const target = String(a.selectedTarget || a.extra || "").trim();
    const isBio = a.type === "bioware" || /bioware|cultured/i.test(String(a.category || ""));
    const aDef = hasReg
      ? (registry.getByName(isBio ? "bioware" : "cyberware", isBio ? "biowares" : "cyberwares", nm)
        || registry.getByName(isBio ? "cyberware" : "bioware", isBio ? "cyberwares" : "biowares", nm))
      : null;
    if (aDef?.bonus) {
      applyBonusObj(aDef.bonus, rating, target, {
        includeAttr: false,
        includeInit: false,
        skipArmor: isCyberlimb || isBoneLacing,
        skipDamageResist: isBoneDensity,
        skipDodge: isV2Dodge,
        skipUnarmedDv: isBoneLacing || isBoneDensity
      });
    }
  }

  // 2. Adept Powers (läser både c.powers och legacy c.adeptPowers deduperat — P0-1)
  for (const p of getUnifiedAdeptPowers(c)) {
    if (!p || typeof p !== "object") continue;
    const nm = String(p.name || p.id || "");
    if (!nm) continue;
    const rating = Math.max(1, Number(p.rating || p.level || 1));
    const target = String(p.selectedTarget || p.extra || p.target || "").trim();
    const pDef = hasReg ? registry.getByName("powers", "powers", nm) : null;
    if (pDef?.bonus) {
      applyBonusObj(pDef.bonus, rating, target, { includeAttr: true, includeInit: true });
    }
    // Aktiverbara Adept Powers (SR5 Core s. 308–309): Adrenaline Boost, Attribute Boost m.fl.
    if (p.active) {
      if (/adrenaline\s*boost/i.test(nm)) {
        mods.initiative += rating * 2;
      } else if (/attribute\s*boost/i.test(nm)) {
        const hits = Math.max(0, Math.min(4, parseInt(p.activeBoostHits, 10) || 0));
        const rawAttr = String(target || "STR").trim().toUpperCase().slice(0, 3);
        const aKey = ["BOD", "AGI", "REA", "STR"].includes(rawAttr) ? rawAttr : "";
        if (hits > 0 && aKey) {
          mods.attrAug[aKey] = (mods.attrAug[aKey] || 0) + hits;
        }
      } else if (/berserk/i.test(nm)) {
        mods.limits.physical = (mods.limits.physical || 0) + 1;
      }
    }
  }

  // 3. Mentor Spirit (UI sparar på c.mentorSpirit, legacy/test kan använda c.mentor)
  const activeMentor = c.mentorSpirit || c.mentor || null;
  if (activeMentor) {
    const mName = typeof activeMentor === "string" ? activeMentor : String(activeMentor.name || activeMentor.id || "");
    const mTarget = typeof activeMentor === "object" ? String(activeMentor.selectedTarget || activeMentor.extra || "").trim() : "";
    const mDef = (hasReg && mName) ? registry.getByName("mentors", "mentors", mName) : null;
    if (mDef?.bonus) {
      applyBonusObj(mDef.bonus, 1, mTarget, {
        includeAttr: false,
        includeInit: false,
        skipDamageResist: /^oak$/i.test(mName.trim())
      });
    }
  }

  // 4. Technomancer Echoes
  for (const e of (Array.isArray(c.echoes) ? c.echoes : [])) {
    const eName = typeof e === "string" ? e : String(e?.name || e?.id || "");
    if (!eName) continue;
    const eRating = Math.max(1, Number(e?.rating || 1));
    const eTarget = typeof e === "object" ? String(e?.selectedTarget || e?.extra || "").trim() : "";
    const eDef = hasReg ? registry.getByName("echoes", "echoes", eName) : null;
    if (eDef?.bonus) {
      applyBonusObj(eDef.bonus, eRating, eTarget, { includeAttr: true, includeInit: true });
    }
  }

  // 4b. Bonded Foci (spellcategory, spelldicepool, etc.)
  for (const f of (Array.isArray(c.foci) ? c.foci : [])) {
    if (!f || typeof f !== "object" || f.bonded === false) continue;
    const fName = String(f.name || f.id || "");
    if (!fName) continue;
    const fRating = Math.max(1, Number(f.rating || f.force || 1));
    const fTarget = String(f.selectedTarget || f.extra || f.category || "").trim();
    const fDef = hasReg ? registry.getByName("gear", "gears", fName) : null;
    if (fDef?.bonus) {
      applyBonusObj(fDef.bonus, fRating, fTarget, { includeAttr: false, includeInit: false });
    }
  }

  // 4c. Qualities (utökade domänbonusar: spelldicepool, spellcategorydrain/damage, disablequality/skilldisable, recovery, resist)
  for (const q of (Array.isArray(c.qualities) ? c.qualities : [])) {
    const qName = typeof q === "string" ? q : String(q?.name || q?.id || "");
    if (!qName) continue;
    const qRating = Math.max(1, Number(q?.rating || 1));
    const qTarget = typeof q === "object" ? String(q?.selectedTarget || q?.extra || "").trim() : "";
    const qDef = hasReg ? registry.getByName("qualities", "qualities", qName) : null;
    if (qDef?.bonus) {
      // Attribut, limits, init, armor och skills från qualities hanteras redan av resolveQualities();
      // här plockar vi upp domänspecifika nycklar (spell*, recovery, resist, disable*, dodge exkl. Lightning Reflexes)
      const qSubBonus = {};
      for (const k of [
        "spellcategory", "spelldicepool", "spellcategorydrain", "spellcategorydamage", "specificpower",
        "walkmultiplier", "runmultiplier", "sprintbonus", "movementreplace",
        "unarmeddv", "unarmeddvphysical", "unarmedap", "unarmedreach",
        "physicalcmrecovery", "stuncmrecovery", "fatigueresist",
        "firearmor", "coldarmor", "electricityarmor",
        "toxincontactresist", "toxiningestionresist", "toxininhalationresist", "toxininjectionresist",
        "pathogencontactresist", "pathogeningestionresist", "pathogeninhalationresist", "pathogeninjectionresist",
        "spellresistance", "drainresist", "fadingresist", "judgeintentions",
        "essencepenalty", "essencepenaltyt100", "biowareessmultiplier", "cyberwareessmultiplier", "genetechessmultiplier",
        "disablequality", "skilldisable", "skillgroupdisable", "limitmodifier", "skillcategory"
      ]) {
        if (qDef.bonus[k] !== undefined) qSubBonus[k] = qDef.bonus[k];
      }
      if (qDef.bonus.dodge !== undefined && !/lightning\s*reflexes/i.test(qName)) {
        qSubBonus.dodge = qDef.bonus.dodge;
      }
      if (Object.keys(qSubBonus).length > 0) {
        applyBonusObj(qSubBonus, qRating, qTarget, { includeAttr: false, includeInit: false, skipArmor: true });
      }
    }
  }

  // 4d. Equipped Armor & Armor Mods (firearmor, coldarmor, electricityarmor, toxin/pathogen resist, limitmodifier, fatigueresist)
  const rawArmors = Array.isArray(c.armors) ? c.armors : (Array.isArray(c.armor) ? c.armor : []);
  for (const ar of rawArmors) {
    if (!ar || typeof ar !== "object" || ar.equipped === false) continue;
    const arDef = hasReg ? registry.getByName("armor", "armors", ar.name || ar.id) : null;
    if (arDef?.bonus) {
      applyBonusObj(arDef.bonus, Number(ar.rating || 1), "", { includeAttr: false, includeInit: false, skipArmor: true });
    }
    const arMods = Array.isArray(ar.mods) ? ar.mods : (Array.isArray(ar.installedMods) ? ar.installedMods : []);
    for (const am of arMods) {
      const amName = typeof am === "string" ? am : String(am?.name || am?.id || "");
      if (!amName) continue;
      const amRating = Math.max(1, Number(am?.rating || 1));
      const amDef = hasReg ? registry.getByName("armor", "mods", amName) : null;
      if (amDef?.bonus) {
        applyBonusObj(amDef.bonus, amRating, "", { includeAttr: false, includeInit: false, skipArmor: true });
      }
    }
  }

  // 5. Active & Crashing Drugs (drugcomponents/drugs + custom drugs + SR5 s. 411-412 kraschavdrag)
  for (const d of (Array.isArray(c.drugs) ? c.drugs : [])) {
    if (!d) continue;
    const dName = String(d.name || d.id || "");
    const phase = d.phase === "CRASHING" ? "CRASHING" : ((d.active || d.phase === "ACTIVE") ? "ACTIVE" : "INACTIVE");
    if (phase === "CRASHING") {
      if (d.crashEffects && typeof d.crashEffects === "object" && d.crashEffects.attribute) {
        const cAttrs = Array.isArray(d.crashEffects.attribute) ? d.crashEffects.attribute : [d.crashEffects.attribute];
        for (const a of cAttrs) {
          if (a && a.name) addAttrAug(a.name, extractQualityBonusScalar(a.value ?? a.val, 1));
        }
      } else if (/kamikaze/i.test(dName)) {
        // SR5 Core s. 412: Kamikaze crash ger -1 AGI, -1 WIL (+ 6S Stun vid triggerCrash)
        addAttrAug("AGI", -1);
        addAttrAug("WIL", -1);
      }
      continue;
    }
    if (phase !== "ACTIVE") continue;
    const dDef = (hasReg && dName) ? registry.getByName("drugcomponents", "drugs", dName) : null;
    const eff = (d.effects && typeof d.effects === "object") ? d.effects : (dDef?.bonus || dDef?.effects);
    if (!eff || typeof eff !== "object") continue;

    if (eff.attribute) {
      const attrsList = Array.isArray(eff.attribute) ? eff.attribute : [eff.attribute];
      for (const a of attrsList) {
        if (a && a.name) addAttrAug(a.name, extractQualityBonusScalar(a.value ?? a.val, 1));
      }
    }
    if (eff.limit) {
      const limList = Array.isArray(eff.limit) ? eff.limit : [eff.limit];
      for (const lm of limList) {
        if (!lm || !lm.name) continue;
        const lk = String(lm.name).trim().toLowerCase();
        const lv = extractQualityBonusScalar(lm.value ?? lm.val, 1);
        if (lk === "physical") mods.limits.physical += lv;
        else if (lk === "mental") mods.limits.mental += lv;
        else if (lk === "social") mods.limits.social += lv;
        else if (lk === "astral") mods.limits.astral += lv;
      }
    }
    if (eff.initiativedice !== undefined) mods.initiativeDice += extractQualityBonusScalar(eff.initiativedice, 1);
    if (eff.initiative !== undefined) mods.initiative += extractQualityBonusScalar(eff.initiative, 1);
    if (eff.armor !== undefined) mods.armor += extractQualityBonusScalar(eff.armor, 1);
    if (eff.specificskill) {
      const skList = Array.isArray(eff.specificskill) ? eff.specificskill : [eff.specificskill];
      for (const sk of skList) {
        if (sk && sk.name) addSkill(sk.name, extractQualityBonusScalar(sk.bonus ?? sk.val, 1));
      }
    }
    if (eff.quality) {
      const qList = Array.isArray(eff.quality) ? eff.quality : [eff.quality];
      for (const qItem of qList) {
        const qName = typeof qItem === "string" ? qItem : String(qItem?._val || qItem?.name || "").trim();
        const qRating = Math.max(1, Number(qItem?.rating || 1));
        if (qName) mods.grantedQualities.push({ name: qName, rating: qRating, fromDrug: dName || "Drug" });
      }
    }
  }

  // 6. Bonded Active Foci
  const MAGIC_FOCUS_SKILLS = [
    "Spellcasting", "Summoning", "Counterspelling", "Binding", "Banishing",
    "Ritual Spellcasting", "Alchemy", "Artificing", "Disenchanting", "Assensing", "Astral Combat"
  ];
  for (const f of (Array.isArray(c.foci) ? c.foci : [])) {
    if (!f || typeof f !== "object") continue;
    if (f.bonded === false || f.active === false) continue;
    const force = Math.max(0, Number(f.force || f.rating || 0));
    if (force <= 0) continue;
    const label = `${f.name || ""} ${f.type || ""}`.toLowerCase();
    if (/power\s*focus/i.test(label)) {
      for (const skName of MAGIC_FOCUS_SKILLS) addSkill(skName, force);
    } else if (/ritual\s*spellcasting/i.test(label)) {
      addSkill("Ritual Spellcasting", force);
    } else if (/spellcasting/i.test(label)) {
      addSkill("Spellcasting", force);
    } else if (/summoning/i.test(label)) {
      addSkill("Summoning", force);
    } else if (/counterspelling/i.test(label)) {
      addSkill("Counterspelling", force);
    } else if (/binding/i.test(label)) {
      addSkill("Binding", force);
    } else if (/banishing/i.test(label)) {
      addSkill("Banishing", force);
    } else if (/alchem/i.test(label)) {
      addSkill("Alchemy", force);
    } else if (/disenchant/i.test(label)) {
      addSkill("Disenchanting", force);
    } else if (/artific|enchant/i.test(label)) {
      addSkill("Artificing", force);
    }
  }

  return mods;
}

function resolveMartialArts(rawMartialArts) {
  const list = Array.isArray(rawMartialArts) ? rawMartialArts : [];
  const styles = [];
  const techniques = [];
  let martialArtsKarma = 0;

  for (const ma of list) {
    if (!ma) continue;
    if (ma.name || ma.id) styles.push(ma.name || ma.id);
    const techs = Array.isArray(ma.techniques) ? ma.techniques : [];
    for (const t of techs) {
      techniques.push(typeof t === "string" ? t : (t?.name || t?.id || ""));
    }
    martialArtsKarma += 7 + Math.max(0, techs.length - 1) * 5;
  }

  return {
    v2MartialArts: list.length > 0 ? { styles, techniques: techniques.filter(Boolean) } : undefined,
    martialArtsKarma
  };
}

function resolveSkillsAndKnowledge(c, talentGrants, registry, lifeModData = null) {
  const regSkills = (registry && registry.isReady && typeof registry.getCollection === "function")
    ? (registry.getCollection("skills", "skills") || [])
    : [];
  const regSkillByName = new Map();
  for (const sk of regSkills) {
    if (sk && sk.name) regSkillByName.set(sk.name, sk);
  }

  const freeSkillNames = new Set(
    (Array.isArray(c.talentFreeSkills) ? c.talentFreeSkills : [])
      .slice(0, talentGrants?.skillQty || 0)
      .filter(Boolean)
  );
  const freeSkillVal = talentGrants?.skillQty > 0 ? Number(talentGrants.skillVal || 0) : 0;
  const freeGroupName = talentGrants?.skillGroupQty > 0 ? String(c.talentFreeSkillGroup || "") : "";
  const freeGroupVal = talentGrants?.skillGroupQty > 0 ? Number(talentGrants.skillGroupVal || 0) : 0;

  const skillGroupPointsSpent = Object.values(c.skillGroups || {}).reduce((s, v) => s + (Number(v) || 0), 0);
  let skillGroupKarmaCost = 0;

  const activeGroups = new Set([
    ...Object.keys(c.skillGroups || {}),
    ...Object.keys(c.skillGroupKarma || {})
  ]);
  if (freeGroupName) activeGroups.add(freeGroupName);

  for (const grp of activeGroups) {
    const pVal = Number(c.skillGroups?.[grp] || 0);
    const kVal = Number(c.skillGroupKarma?.[grp] || 0);
    const fVal = grp === freeGroupName ? freeGroupVal : 0;
    if (kVal > 0) {
      const before = pVal + fVal;
      skillGroupKarmaCost += calculateKarmaCost("skill_group", before, before + kVal);
    }
  }

  const candidateSkillNames = new Set([
    ...regSkillByName.keys(),
    ...Object.keys(c.skills || {}),
    ...Object.keys(c.skillKarma || {}),
    ...Object.keys(c.skillSpecs || {}),
    ...freeSkillNames,
    ...(lifeModData?.skillNames || [])
  ]);
  for (const grp of activeGroups) {
    const grpTotal = Number(c.skillGroups?.[grp] || 0)
      + Number(c.skillGroupKarma?.[grp] || 0)
      + (grp === freeGroupName ? freeGroupVal : 0);
    if (grpTotal > 0 && SKILL_GROUP_MEMBERS[grp]) {
      for (const m of SKILL_GROUP_MEMBERS[grp]) candidateSkillNames.add(m);
    }
  }

  let skillPointsSpent = 0;
  let skillKarmaCost = 0;
  let specKarmaCost = 0;
  const skillRatings = {};
  const computedSkills = [];
  const v2Skills = [];

  for (const name of candidateSkillNames) {
    const skDef = regSkillByName.get(name) || null;
    const rawGrp = skDef?.skillgroup;
    const grpName = (Array.isArray(rawGrp) ? rawGrp[0] : rawGrp) || SKILL_TO_GROUP_FALLBACK[name] || "";
    const rawAttr = skDef?.attribute;
    const attrKey = (Array.isArray(rawAttr) ? rawAttr[0] : rawAttr) || "AGI";
    const isExotic = Boolean(skDef?.exotic) || /^exotic /i.test(name);

    const indiv = Number(c.skills?.[name] || 0);
    const kRanks = Number(c.skillKarma?.[name] || 0);
    const grpPrio = grpName ? Number(c.skillGroups?.[grpName] || 0) : 0;
    const grpKarma = grpName ? Number(c.skillGroupKarma?.[grpName] || 0) : 0;
    const grpRank = grpPrio + grpKarma;
    const freeTal = (freeSkillNames.has(name) ? freeSkillVal : 0)
      + (grpName && grpName === freeGroupName ? freeGroupVal : 0);
    const lmBonus = Number(lifeModData?.skillBonuses?.[name.toLowerCase()] || 0);
    const total = indiv + kRanks + grpRank + freeTal + lmBonus;

    if (indiv > 0) skillPointsSpent += indiv;
    if (kRanks > 0) {
      const before = indiv + grpRank + freeTal + lmBonus;
      skillKarmaCost += calculateKarmaCost("active_skill", before, before + kRanks);
    }

    const specVal = String(c.skillSpecs?.[name] || "").trim();
    const specByKarma = Boolean(c.skillSpecKarma?.[name]);
    if (total > 0 && specVal && !isExotic) {
      if (specByKarma) specKarmaCost += calculateKarmaCost("specialization");
      else skillPointsSpent += 1;
    }

    if (total > 0 || freeTal > 0 || lmBonus > 0) {
      skillRatings[name] = total;
      computedSkills.push({
        name,
        attribute: attrKey,
        group: grpName || null,
        skillGroup: grpName || null,
        baseRating: indiv,
        indivSpent: indiv,
        karmaRanks: kRanks,
        groupRank: grpRank,
        grpRank: grpRank,
        freeLevel: freeTal + lmBonus,
        rating: total,
        spec: specVal || null,
        specByKarma: specByKarma,
        specPaidWithKarma: specByKarma,
        exotic: isExotic
      });
      if (total > 0) {
        v2Skills.push({
          name,
          rating: total,
          group: grpName || undefined,
          specialization: specVal || undefined,
          category: "active"
        });
      }
    }
  }

  let knowledgePointsSpent = 0;
  for (const ks of (Array.isArray(c.knowledgeSkills) ? c.knowledgeSkills : [])) {
    if (!ks || !ks.name) continue;
    const isNative = Boolean(ks.isNative);
    const rating = isNative ? 0 : Math.max(0, Number(ks.rating || 0));
    if (!isNative) knowledgePointsSpent += rating;
    v2Skills.push({
      name: ks.name,
      rating: rating,
      category: /language/i.test(ks.category || "") ? "language" : "knowledge",
      isNative: isNative
    });
  }
  for (const lks of (lifeModData?.grantedKnowledgeSkills || [])) {
    if (!lks || !lks.name) continue;
    v2Skills.push({
      name: lks.name,
      rating: Math.max(0, Number(lks.rating || 0)),
      category: /language/i.test(lks.category || "") ? "language" : "knowledge",
      isNative: false,
      fromLifeModule: lks.fromLifeModule || undefined
    });
  }

  return {
    v2Skills,
    skillRatings,
    computedSkills,
    skillPointsSpent,
    skillGroupPointsSpent,
    knowledgePointsSpent,
    skillKarmaCostTotal: skillKarmaCost + skillGroupKarmaCost + specKarmaCost
  };
}

function evalSimpleChummerExpr(expr) {
  const tokens = String(expr || "").match(/\d+(?:\.\d+)?|[+\-*/()]/g);
  if (!tokens || tokens.length === 0) return NaN;
  let pos = 0;
  function parseExpr() {
    let left = parseTerm();
    while (pos < tokens.length && (tokens[pos] === "+" || tokens[pos] === "-")) {
      const op = tokens[pos++];
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }
  function parseTerm() {
    let left = parseFactor();
    while (pos < tokens.length && (tokens[pos] === "*" || tokens[pos] === "/")) {
      const op = tokens[pos++];
      const right = parseFactor();
      left = op === "*" ? left * right : (right !== 0 ? left / right : NaN);
    }
    return left;
  }
  function parseFactor() {
    if (tokens[pos] === "+") { pos++; return parseFactor(); }
    if (tokens[pos] === "-") { pos++; return -parseFactor(); }
    if (tokens[pos] === "(") {
      pos++;
      const val = parseExpr();
      if (tokens[pos] === ")") pos++;
      return val;
    }
    const tok = tokens[pos++];
    return tok !== undefined ? Number(tok) : NaN;
  }
  const result = parseExpr();
  return Number.isFinite(result) ? result : NaN;
}

function evalChummerNumericFormula(raw, rating = 1, fallback = 0) {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : fallback;
  if (raw === null || raw === undefined) return fallback;
  const s = String(raw).trim();
  if (!s) return fallback;

  const r = Number.isFinite(Number(rating)) ? Math.max(1, Number(rating)) : 1;

  // FixedValues(a,b,c) (t.ex. "FixedValues(2,3,5)" eller "FixedValues(8R,12R,20R)")
  const fixedMatch = /^FixedValues\s*\(([\s\S]+)\)$/i.exec(s);
  if (fixedMatch) {
    const parts = fixedMatch[1].split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) {
      const idx = Math.max(0, Math.min(parts.length - 1, Math.round(r) - 1));
      return evalChummerNumericFormula(parts[idx], r, fallback);
    }
    return fallback;
  }

  // Ersätt Rating och rensa hakparenteser samt trailing R/F (availability-suffix)
  const cleaned = s
    .replace(/[\[\]]/g, "")
    .replace(/\bRating\b/gi, String(r))
    .replace(/\s*[RF]\s*$/i, "")
    .trim();

  const direct = Number(cleaned);
  if (Number.isFinite(direct)) return direct;

  const computed = evalSimpleChummerExpr(cleaned);
  return Number.isFinite(computed) ? computed : fallback;
}
function resolveAugmentationsAndLimbs(c, registry) {
  const list = Array.isArray(c.augmentations) ? c.augmentations : [];
  const v2Augs = [];
  const augSummaries = [];
  const v2Limbs = [];
  const limbSummaries = [];
  let augNuyenSpent = 0;

  list.forEach((aug, idx) => {
    if (!aug || typeof aug !== "object") return;
    const augType = String(aug.type || "cyberware").toLowerCase();
    const domain = augType === "bioware" ? "bioware" : "cyberware";
    const col = augType === "bioware" ? "biowares" : "cyberwares";
    const regItem = (registry && registry.isReady && typeof registry.getByName === "function")
      ? registry.getByName(domain, col, aug.name || aug.id)
      : null;

    const gradeKey = normalizeGradeKey(aug.grade);
    const gradeDef = (registry && registry.isReady && typeof registry.getGrade === "function")
      ? registry.getGrade(augType, aug.grade || "Standard")
      : null;
    const gradeMult = Number(gradeDef?.ess ?? DEFAULT_GRADE_MULTS[gradeKey] ?? 1);
    const gradeCostMult = Number(gradeDef?.cost ?? 1);

    const rating = Math.max(1, Number.isFinite(Number(aug.rating)) ? Number(aug.rating) : 1);

    let sc;
    if (typeof aug.baseEssenceCost === "number" && Number.isFinite(aug.baseEssenceCost)) {
      sc = aug.baseEssenceCost;
    } else if (typeof aug.ess === "number" && Number.isFinite(aug.ess)) {
      sc = Math.round(aug.ess * 10000);
    } else if (regItem && (regItem.ess !== undefined || regItem.essence !== undefined)) {
      const rawEssVal = regItem.ess ?? regItem.essence;
      const resolvedEss = evalChummerNumericFormula(rawEssVal, rating, NaN);
      sc = Number.isFinite(resolvedEss) ? Math.round(resolvedEss * 10000) : undefined;
    } else {
      sc = undefined;
    }

    const baseCost = evalChummerNumericFormula(aug.cost ?? regItem?.cost ?? 0, rating, 0);
    const children = Array.isArray(aug.children) ? aug.children : [];
    const childCost = children.reduce((sum, ch) => sum + evalChummerNumericFormula(ch?.cost ?? 0, ch?.rating || 1, 0), 0);
    const safeGradeCostMult = Number.isFinite(gradeCostMult) ? gradeCostMult : 1;
    augNuyenSpent += (baseCost * safeGradeCostMult) + childCost;

    const availRaw = aug.availability ?? regItem?.avail ?? regItem?.availability;
    const availNum = availRaw !== undefined && availRaw !== null && String(availRaw).trim() !== ""
      ? Math.round(evalChummerNumericFormula(availRaw, rating, NaN))
      : NaN;
    const devRatingRaw = aug.deviceRating ?? regItem?.devrating ?? regItem?.deviceRating;
    const devRating = devRatingRaw !== undefined && devRatingRaw !== null && String(devRatingRaw).trim() !== ""
      ? evalChummerNumericFormula(devRatingRaw, rating, NaN)
      : undefined;

    const hasExplicitOrder = aug.installOrder !== undefined && aug.installOrder !== null && aug.installOrder !== "";
    const parsedInstallOrder = hasExplicitOrder && Number.isFinite(Number(aug.installOrder))
      ? Number(aug.installOrder)
      : undefined;

    const baseEntry = {
      id: aug.id || ("aug-" + (idx + 1)),
      name: aug.name,
      type: augType,
      grade: gradeKey,
      rating: Math.max(1, Number(aug.rating || 1)),
      baseEssenceCost: sc,
      installOrder: parsedInstallOrder,
      wireless: Boolean(aug.wireless),
      availability: Number.isFinite(availNum) ? availNum : undefined,
      deviceRating: typeof devRating === "number" ? devRating : undefined
    };

    const essMult = Number.isFinite(gradeMult) ? gradeMult : (DEFAULT_GRADE_MULTS[gradeKey] ?? 1);
    const computedEssCost = typeof sc === "number"
      ? (sc < 0 ? Number((sc / 10000).toFixed(4)) : Number(((sc * essMult) / 10000).toFixed(4)))
      : null;
    augSummaries.push({
      id: baseEntry.id,
      name: baseEntry.name,
      type: baseEntry.type,
      grade: baseEntry.grade,
      essenceCost: computedEssCost,
      installOrder: parsedInstallOrder ?? null,
      hasExplicitInstallOrder: parsedInstallOrder !== undefined
    });

    const isLimb = regItem?.category === "Cyberlimb"
      || aug.isLimb === true
      || typeof aug.customAgi === "number"
      || typeof aug.customStr === "number";

    if (isLimb) {
      const capRaw = aug.capacity ?? regItem?.capacity ?? 0;
      const capNum = typeof capRaw === "number" ? capRaw : parseInt(String(capRaw), 10);
      const installedMods = children.map((ch, cIdx) => ({
        id: ch.id || ("limb-mod-" + cIdx),
        name: ch.name,
        capacityCost: Number(ch.capacityCost ?? ch.capacity ?? 0)
      }));
      v2Limbs.push({
        ...baseEntry,
        capacity: Number.isFinite(capNum) ? capNum : 0,
        installedMods
      });
      // Registrera även Essence-avdraget i v2Augs (utan availability/deviceRating för att undvika dubbelrapportering i budget_validator)
      v2Augs.push({
        ...baseEntry,
        id: `${baseEntry.id}__ess`,
        availability: undefined,
        deviceRating: undefined
      });
      limbSummaries.push({
        name: aug.name,
        isFullLimb: /full\s*(arm|leg)/i.test(String(aug.name || "")) || (!/lower|hand|foot|torso|skull/i.test(String(aug.name || ""))),
        agi: Number(aug.customAgi ?? 3) + Number(aug.enhancedAgi ?? 0),
        str: Number(aug.customStr ?? 3) + Number(aug.enhancedStr ?? 0),
        armorBonus: Number(aug.enhancedArmor ?? 0),
        capacity: Number.isFinite(capNum) ? capNum : 0
      });
    } else {
      v2Augs.push(baseEntry);
    }
  });

  return { v2Augs, v2Limbs, limbSummaries, augSummaries, augNuyenSpent };
}

function resolveArmoryAndGear(c, attrs, limbSummaries, skillRatings, woundPen, registry, opts = {}) {
  let gearNuyenSpent = 0;
  const qualitySkillBonuses = opts?.qualitySkillBonuses || {};
  const domainSkillBonuses = opts?.domainSkillBonuses || {};
  const limitsObj = opts?.limits || null;

  const rawWeapons = Array.isArray(c.weapons) ? c.weapons : [];
  const v2Weapons = [];
  const computedWeapons = rawWeapons.map((w, idx) => {
    const wObj = typeof w === "string" ? { name: w } : (w || {});
    const wDef = (registry && registry.isReady && typeof registry.getByName === "function")
      ? registry.getByName("weapons", "weapons", wObj.name || wObj.id)
      : null;

    const unitCost = evalChummerNumericFormula(wObj.cost ?? wDef?.cost ?? 0, wObj.rating || 1, 0);
    const qty = Math.max(1, Number(wObj.qty || 1));
    const accs = Array.isArray(wObj.accessories) ? wObj.accessories : [];
    const accCost = accs.reduce((sum, a) => sum + evalChummerNumericFormula(a?.cost ?? 0, a?.rating || 1, 0), 0);
    gearNuyenSpent += (unitCost + accCost) * qty;

    const availRaw = wObj.availability ?? wDef?.avail ?? wDef?.availability ?? 0;
    const availNum = typeof availRaw === "number" ? availRaw : parseInt(String(availRaw), 10);

    const catStr = String(wObj.category || wDef?.category || wDef?.type || "");
    const isMelee = /melee|blade|club|unarmed|exotic melee/i.test(catStr) || String(wObj.type || wDef?.type || "").toLowerCase() === "melee";
    const limbIdx = typeof wObj.useCyberlimbIndex === "number" && limbSummaries[wObj.useCyberlimbIndex]
      ? wObj.useCyberlimbIndex
      : null;
    const limb = limbIdx !== null ? limbSummaries[limbIdx] : null;
    const attrScore = limb
      ? (isMelee ? limb.str : limb.agi)
      : (isMelee ? (attrs.STR?.total || 0) : (attrs.AGI?.total || 0));
    const inferSkillFromCategory = (cat) => {
      if (/pistol|taser|hold-out/i.test(cat)) return "Pistols";
      if (/smg|submachine|assault|machine pistol/i.test(cat)) return "Automatics";
      if (/shotgun|sniper|sporting|rifle/i.test(cat)) return "Longarms";
      if (/machine gun|cannon|launcher|flamethrower/i.test(cat)) return "Heavy Weapons";
      if (/bow|crossbow/i.test(cat)) return "Archery";
      if (/blade|sword|knife/i.test(cat)) return "Blades";
      if (/club|staff|baton/i.test(cat)) return "Clubs";
      if (/throw/i.test(cat)) return "Throwing Weapons";
      return isMelee ? "Unarmed Combat" : "Automatics";
    };
    const allAccs = [
      ...(wDef?.accessories?.accessory ? ensureArraySafe(wDef.accessories.accessory, registry) : []),
      ...accs
    ];
    const accNames = allAccs.map((a) => (typeof a === "object" ? String(a?.name || a?.id || "") : String(a || ""))).filter(Boolean);
    const hasSmartgun = Boolean(wObj.hasSmartgun) || accNames.some((n) => /smartgun/i.test(n));
    const hasLaserSight = Boolean(wObj.hasLaserSight) || (!hasSmartgun && accNames.some((n) => /laser\s*sight/i.test(n)));
    const hasCyberSmartlink = (Array.isArray(c.augmentations) ? c.augmentations : []).some((a) => /smartlink/i.test(String(a?.name || a?.id || "")));
    const hasGearSmartlink = (Array.isArray(c.gear) ? c.gear : []).some((g) => {
      if (/smartlink/i.test(String(g?.name || g?.id || ""))) return true;
      return Array.isArray(g?.children) && g.children.some((ch) => /smartlink/i.test(String(ch?.name || ch?.id || "")));
    });
    const smartlinkDiceBonus = hasCyberSmartlink ? 2 : (hasGearSmartlink ? 1 : 0);
    const weaponWireless = wObj.wireless !== false;

    let accBonus = 0;
    let diceBonus = 0;
    let rcAccBonus = 0;
    for (const accName of accNames) {
      if (/gas[- ]?vent/i.test(accName)) {
        const gvMatch = /(\d+)/.exec(accName);
        rcAccBonus += gvMatch ? Number(gvMatch[1]) : 2;
      } else if (/shock\s*pad/i.test(accName)) {
        rcAccBonus += 1;
      }
    }
    if (hasSmartgun && smartlinkDiceBonus > 0) {
      accBonus += 2;
      if (weaponWireless) diceBonus += smartlinkDiceBonus;
    } else if (hasLaserSight) {
      accBonus += 1;
      if (weaponWireless) diceBonus += 1;
    }

    const ammoType = wObj.ammoType || "Regular Ammo";
    const ammoMod = AMMO_MODIFIERS[ammoType] || AMMO_MODIFIERS["Regular Ammo"];
    const baseDamageStr = wObj.damage || wDef?.damage || "8P";
    const finalDamageStr = isMelee ? baseDamageStr : applyAmmoToDamage(baseDamageStr, ammoMod);
    const baseApNum = parseInt(String(wObj.ap ?? wDef?.ap ?? 0), 10) || 0;
    const finalApNum = isMelee
      ? baseApNum
      : (ammoMod.fixedApOverride !== undefined ? ammoMod.fixedApOverride : (baseApNum + ammoMod.apMod));
    const rawAccStr = String(wObj.accuracy ?? wDef?.accuracy ?? 5).trim();
    let baseAccNum;
    if (/^physical$/i.test(rawAccStr)) baseAccNum = limitsObj?.Physical ?? 5;
    else if (/^mental$/i.test(rawAccStr)) baseAccNum = limitsObj?.Mental ?? 5;
    else if (/^social$/i.test(rawAccStr)) baseAccNum = limitsObj?.Social ?? 5;
    else if (/^astral$/i.test(rawAccStr)) baseAccNum = limitsObj?.Astral ?? 5;
    else baseAccNum = parseInt(rawAccStr, 10) || 5;
    const finalAccNum = baseAccNum + accBonus;
    const baseRcNum = parseInt(String(wObj.rc ?? wDef?.rc ?? 0), 10) || 0;
    const finalRcNum = baseRcNum + rcAccBonus;

    const skillName = wObj.skill || wDef?.skill || inferSkillFromCategory(catStr);
    const skillRating = lookupSkillRating(skillRatings, skillName);
    const skLower = String(skillName || "").trim().toLowerCase();
    const skillBonus = Number(qualitySkillBonuses[skLower] || 0) + Number(domainSkillBonuses[skLower] || 0);
    const dicePool = Math.max(0, attrScore + skillRating + skillBonus + diceBonus + woundPen);

    const rawAmmoStr = String(wObj.ammo || wDef?.ammo || (isMelee ? "—" : "15(c)"));
    const capParsed = parseInt(rawAmmoStr, 10);
    const ammoCapacity = isMelee ? "—" : (Number.isFinite(capParsed) && capParsed > 0 ? capParsed : 15);
    const ammoLoaded = isMelee ? 0 : (typeof wObj.currentAmmo === "number" ? Math.max(0, wObj.currentAmmo) : (typeof ammoCapacity === "number" ? ammoCapacity : 0));
    const modeStr = isMelee ? "" : String(wObj.mode || wDef?.mode || "SA");

    const gasVentEntry = accNames.find((n) => /gas[- ]?vent/i.test(n));
    const gasVentRating = gasVentEntry ? (Number((/(\d+)/.exec(gasVentEntry) || [])[1]) || 2) : 0;

    v2Weapons.push({
      id: wObj.id || ("wep-" + (idx + 1)),
      name: wObj.name || wDef?.name || "Weapon",
      category: wObj.category || wDef?.category || "Weapon",
      weaponClass: wObj.weaponClass || wDef?.category || "Weapon",
      availability: Number.isFinite(availNum) ? availNum : undefined,
      accessories: accs,
      mods: accNames,
      availableMounts: Array.isArray(wObj.availableMounts) ? wObj.availableMounts : undefined,
      hasSmartgun,
      smartgunWireless: hasSmartgun && weaponWireless,
      hasLaserSight,
      laserSightWireless: hasLaserSight && weaponWireless,
      ammoType,
      gasVentRating,
      hasShockPad: accNames.some((n) => /shock\s*pad/i.test(n)),
      bipodDeployed: Boolean(wObj.bipodDeployed),
      tripodDeployed: Boolean(wObj.tripodDeployed),
      bowType: wObj.bowType,
      traits: Array.isArray(wObj.traits) ? wObj.traits : undefined,
      concealability: wObj.concealability ?? wDef?.conceal
    });

    return {
      name: wObj.name || wDef?.name || "Weapon",
      type: isMelee ? "Melee" : "Ranged",
      category: wObj.category || wDef?.category || "Weapon",
      skillUsed: skillName,
      source: wObj.source || wDef?.source || "SR5",
      damage: finalDamageStr,
      ap: finalApNum,
      accuracy: finalAccNum,
      mode: modeStr,
      rc: finalRcNum,
      reach: wObj.reach ?? wDef?.reach ?? 0,
      ammoCapacity,
      ammoLoaded,
      rangeDisplay: wObj.rangeDisplay || "",
      dicePool: dicePool,
      ammoType,
      useCyberlimbIndex: limbIdx,
      underbarrel: wObj.underbarrel || null
    };
  });

  // Beslut #3: Auto-populera naturalweapon (qualities/metatypes/critterpowers) och addweapon (cyberware/bioware/qualities)
  // som skrivskyddade vapen i computedWeapons utan att duplicera manuellt tillagda vapen.
  if (registry && registry.isReady && typeof registry.getByName === "function") {
    const existingWepNames = new Set(computedWeapons.map((w) => String(w?.name || "").trim().toLowerCase()));
    const pushAutoWeapon = (nwSpec, grantedBy) => {
      if (!nwSpec || typeof nwSpec !== "object") return;
      const wName = String(nwSpec.name || "").trim();
      if (!wName) return;
      const lowName = wName.toLowerCase();
      if (existingWepNames.has(lowName)) return;
      existingWepNames.add(lowName);

      const catStr = String(nwSpec.category || nwSpec.type || "Natural Weapon");
      const isMelee = !nwSpec.ammo || /melee|blade|club|unarmed|natural|cyberweapon|exotic melee/i.test(catStr) || String(nwSpec.type || "").toLowerCase() === "melee";
      const skillName = String(nwSpec.useskill || nwSpec.skill || (isMelee ? "Unarmed Combat" : "Automatics")).trim();
      const attrScore = isMelee ? (attrs.STR?.total || 0) : (attrs.AGI?.total || 0);
      const skillRating = lookupSkillRating(skillRatings, skillName);
      const skLower = skillName.toLowerCase();
      const skillBonus = Number(qualitySkillBonuses[skLower] || 0) + Number(domainSkillBonuses[skLower] || 0);
      const dicePool = Math.max(0, attrScore + skillRating + skillBonus + woundPen);

      const rawAccStr = String(nwSpec.accuracy ?? "Physical").trim();
      let accNum;
      if (/^physical$/i.test(rawAccStr)) accNum = limitsObj?.Physical ?? 5;
      else if (/^mental$/i.test(rawAccStr)) accNum = limitsObj?.Mental ?? 5;
      else if (/^social$/i.test(rawAccStr)) accNum = limitsObj?.Social ?? 5;
      else if (/^astral$/i.test(rawAccStr)) accNum = limitsObj?.Astral ?? 5;
      else accNum = parseInt(rawAccStr, 10) || (limitsObj?.Physical ?? 5);

      const apNum = parseInt(String(nwSpec.ap ?? 0), 10) || 0;
      const reachNum = parseInt(String(nwSpec.reach ?? 0), 10) || 0;
      const rawAmmo = String(nwSpec.ammo || (isMelee ? "—" : "10(c)"));
      const capParsed = parseInt(rawAmmo, 10);
      const ammoCap = isMelee ? "—" : (Number.isFinite(capParsed) && capParsed > 0 ? capParsed : 10);

      computedWeapons.push({
        name: wName,
        type: isMelee ? "Melee" : "Ranged",
        category: catStr,
        skillUsed: skillName,
        source: String(nwSpec.source || "SR5"),
        damage: String(nwSpec.damage || "({STR})P"),
        ap: apNum,
        accuracy: accNum,
        mode: isMelee ? "" : String(nwSpec.mode || "SA"),
        rc: parseInt(String(nwSpec.rc ?? 0), 10) || 0,
        reach: reachNum,
        ammoCapacity: ammoCap,
        ammoLoaded: isMelee ? 0 : (typeof ammoCap === "number" ? ammoCap : 0),
        rangeDisplay: "",
        dicePool,
        ammoType: "Regular Ammo",
        useCyberlimbIndex: null,
        underbarrel: null,
        readOnly: true,
        autoPopulated: true,
        grantedBy: String(grantedBy || "")
      });
    };

    const collectFromDef = (def, sourceLabel) => {
      if (!def || typeof def !== "object") return;
      const nwList = [
        ...ensureArraySafe(def.naturalweapons?.naturalweapon, registry),
        ...ensureArraySafe(def.naturalweapon, registry),
        ...ensureArraySafe(def.bonus?.naturalweapon, registry)
      ];
      for (const nw of nwList) pushAutoWeapon(nw, sourceLabel || def.name);

      const awList = [
        ...ensureArraySafe(def.addweapon, registry),
        ...ensureArraySafe(def.bonus?.addweapon, registry)
      ];
      for (const aw of awList) {
        const awName = typeof aw === "string" ? aw : String(aw?.name || aw?._val || "");
        if (!awName) continue;
        const awLow = awName.toLowerCase();
        let wDef = registry.getByName("weapons", "weapons", awName);
        if (!wDef && typeof registry.getCollection === "function") {
          // Cyberweapons (t.ex. Spurs, Hand Razors) har hide: null i katalogen så de måste slås upp med includeHidden=true
          const allWeps = registry.getCollection("weapons", "weapons", true) || [];
          wDef = allWeps.find((x) => String(x?.name || "").trim().toLowerCase() === awLow) || null;
        }
        if (wDef) pushAutoWeapon(wDef, sourceLabel || def.name);
      }
    };

    if (c.metatype) {
      collectFromDef(registry.getByName("metatypes", "metatypes", c.metatype), c.metatype);
    }
    for (const q of (Array.isArray(c.qualities) ? c.qualities : [])) {
      const qName = typeof q === "string" ? q : String(q?.name || q?.id || "");
      if (qName) collectFromDef(registry.getByName("qualities", "qualities", qName), qName);
    }
    for (const aug of (Array.isArray(c.augmentations) ? c.augmentations : [])) {
      const aName = typeof aug === "string" ? aug : String(aug?.name || aug?.id || "");
      if (!aName) continue;
      const def = registry.getByName("cyberware", "cyberwares", aName) || registry.getByName("bioware", "biowares", aName);
      if (def) collectFromDef(def, aName);
    }
    const powerList = [
      ...(Array.isArray(c.critterPowers) ? c.critterPowers : []),
      ...(Array.isArray(c.powers) ? c.powers : []),
      ...(Array.isArray(c.adeptPowers) ? c.adeptPowers : [])
    ];
    for (const pw of powerList) {
      const pName = typeof pw === "string" ? pw : String(pw?.name || pw?.id || "");
      if (!pName) continue;
      const def = registry.getByName("critterpowers", "powers", pName) || registry.getByName("powers", "powers", pName);
      if (def) collectFromDef(def, pName);
    }
  }

  for (const [rawKey, rawVal] of Object.entries(c.ammoStockpile || {})) {
    const qty = Math.max(0, Number(rawVal || 0));
    if (qty <= 0) continue;
    const ammoLabel = rawKey.includes(":") ? rawKey.split(":").slice(1).join(":").trim() : rawKey.trim();
    const p10 = AMMO_UNIT_COSTS_PER_10[ammoLabel] ?? 20;
    gearNuyenSpent += Math.ceil(qty / 10) * p10;
  }

  const rawArmors = Array.isArray(c.armors) ? c.armors : (Array.isArray(c.armor) ? c.armor : []);
  const v2Armors = rawArmors.map((ar, idx) => {
    const arObj = typeof ar === "string" ? { name: ar } : (ar || {});
    const arDef = (registry && registry.isReady && typeof registry.getByName === "function")
      ? registry.getByName("armor", "armors", arObj.name || arObj.id)
      : null;
    const unitCost = evalChummerNumericFormula(arObj.cost ?? arDef?.cost ?? 0, arObj.rating || 1, 0);
    const mods = Array.isArray(arObj.mods) ? arObj.mods : [];
    const modCost = mods.reduce((sum, m) => sum + evalChummerNumericFormula(m?.cost ?? 0, m?.rating || 1, 0), 0);
    gearNuyenSpent += unitCost + modCost;

    const availRaw = arObj.availability ?? arDef?.avail ?? arDef?.availability ?? 0;
    const availNum = typeof availRaw === "number" ? availRaw : parseInt(String(availRaw), 10);
    const capRaw = arObj.capacity ?? arDef?.capacity;
    const capNum = typeof capRaw === "number" ? capRaw : parseInt(String(capRaw), 10);

    return {
      id: arObj.id || ("arm-" + (idx + 1)),
      name: arObj.name || arDef?.name || "Armor",
      equipped: arObj.equipped !== false,
      armorRating: Number(arObj.armorRating ?? arDef?.armor ?? 0),
      availability: Number.isFinite(availNum) ? availNum : undefined,
      capacity: Number.isFinite(capNum) ? capNum : undefined,
      mods: mods.map((m) => (typeof m === "string" ? m : (m?.name || m?.id || ""))).filter(Boolean),
      installedMods: mods.map((m, mIdx) => ({
        id: m.id || ("arm-mod-" + mIdx),
        name: typeof m === "string" ? m : m.name,
        capacityCost: Number(m?.capacityCost ?? m?.capacity ?? 0)
      })),
      traits: Array.isArray(arObj.traits) ? arObj.traits : undefined,
      concealability: arObj.concealability ?? arDef?.conceal
    };
  });

  const rawGear = Array.isArray(c.gear) ? c.gear : [];
  for (const g of rawGear) {
    if (!g || typeof g !== "object") continue;
    const gDef = (registry && registry.isReady && typeof registry.getByName === "function")
      ? registry.getByName("gear", "gears", g.name || g.id)
      : null;
    const unitCost = evalChummerNumericFormula(g.cost ?? gDef?.cost ?? 0, g.rating || 1, 0);
    const qty = Math.max(1, Number(g.qty || 1));
    const plugins = Array.isArray(g.children) ? g.children : [];
    const pluginCost = plugins.reduce((sum, p) => sum + evalChummerNumericFormula(p?.cost ?? 0, p?.rating || 1, 0), 0);
    const lics = Array.isArray(g.licenses) ? g.licenses : [];
    const sinRating = Number(g.rating || 1);
    const licCost = lics.reduce((sum, lic) => sum + evalChummerNumericFormula(lic?.cost ?? (Number(lic?.rating || sinRating) * 200), lic?.rating || sinRating, 0), 0);
    gearNuyenSpent += ((unitCost + pluginCost) * qty) + licCost;
  }

  for (const dr of (Array.isArray(c.drugs) ? c.drugs : [])) {
    if (!dr || typeof dr !== "object") continue;
    const drDef = (!dr.isCustom && registry && registry.isReady && typeof registry.getByName === "function")
      ? registry.getByName("drugcomponents", "drugs", dr.name || dr.id)
      : null;
    const unitCost = dr.isCustom ? evalChummerNumericFormula(dr.customCost ?? 0, dr.rating || 1, 0) : evalChummerNumericFormula(dr.cost ?? drDef?.cost ?? 0, dr.rating || 1, 0);
    const qty = Math.max(1, Number(dr.qty || 1));
    gearNuyenSpent += unitCost * qty;
  }

  const rawLifestyles = Array.isArray(c.lifestyles) && c.lifestyles.length > 0
    ? c.lifestyles
    : (c.lifestyle ? [c.lifestyle] : []);
  const lifestylesDetails = rawLifestyles.map((lf) => {
    const lfObj = typeof lf === "string" ? { name: lf } : (lf || {});
    const nameStr = lfObj.name || "Low";
    const fullNorm = nameStr.trim().toLowerCase();
    const keyNorm = fullNorm.split(/\s+/)[0];
    const baseSpec = DEFAULT_LIFESTYLE_BASE[fullNorm] || DEFAULT_LIFESTYLE_BASE[keyNorm] || DEFAULT_LIFESTYLE_BASE.low;
    const months = Math.max(1, Number(lfObj.months || 1));
    const lpAvailable = Number(lfObj.lpAvailable ?? baseSpec.lp);
    const quals = Array.isArray(lfObj.qualities) ? lfObj.qualities : [];
    const lpSpent = quals.reduce((sum, q) => sum + Number(q?.lp || 0), 0);
    const lpRemaining = lpAvailable - lpSpent;
    const extraLp = Math.max(0, -lpRemaining);
    const baseMonthly = evalChummerNumericFormula(lfObj.monthlyCost ?? lfObj.cost ?? baseSpec.cost, 1, baseSpec.cost || 0);
    const monthlyCost = Math.round(baseMonthly * (1 + extraLp * 0.1));

    gearNuyenSpent += monthlyCost * months;

    return {
      name: nameStr,
      monthlyCost,
      months,
      lpAvailable,
      lpRemaining,
      tiers: lfObj.tiers || {
        comforts: { val: baseSpec.comforts[0], min: baseSpec.comforts[0], max: baseSpec.comforts[1] },
        neighborhood: { val: baseSpec.neighborhood[0], min: baseSpec.neighborhood[0], max: baseSpec.neighborhood[1] },
        security: { val: baseSpec.security[0], min: baseSpec.security[0], max: baseSpec.security[1] }
      },
      qualities: quals
    };
  });

  const contacts = Array.isArray(c.contacts) ? c.contacts : [];
  const contactPointsSpent = contacts.reduce(
    (sum, ct) => sum + Math.max(0, Number(ct?.connection || 0)) + Math.max(0, Number(ct?.loyalty || 0)),
    0
  );

  return {
    v2Weapons,
    v2Armors,
    computedWeapons,
    gearNuyenSpent,
    contactPointsSpent,
    lifestylesDetails
  };
}

function resolveMagicMatrixVehicles(c, magicType, selectedSpec, magEff, resEff, wilVal, logVal, intVal, skillRatings, woundPen, registry, v2Anchors = null, extraMods = null) {
  let magicKarmaCost = 0;
  let extraNuyenSpent = 0;

  const initGrade = Math.max(0, Number(c.initiateGrade || 0));
  if (initGrade > 0) {
    for (let g = 1; g <= initGrade; g += 1) {
      magicKarmaCost += calculateKarmaCost("initiation", g - 1, g);
    }
  }

  const sustainedSpells = Math.max(0, Number(c.sustainedSpellsCount || 0));
  const sustainedComplexForms = Math.max(0, Number(c.sustainedComplexFormsCount || 0));
  const sustainedCount = sustainedSpells + sustainedComplexForms;
  const psycheActive = (Array.isArray(c.drugs) ? c.drugs : []).some(
    (d) => d && (d.active || d.phase === "ACTIVE") && d.phase !== "CRASHING" && /psyche/i.test(String(d.name || d.id || ""))
  );
  const susAnchor = v2Anchors?.["ANC.MAGIC.SUSTAINING.PENALTY"];
  const rawSpellSustainPen = susAnchor?.status === "ok" && typeof susAnchor.value === "number"
    ? susAnchor.value
    : -(sustainedSpells * 2);
  // SR5 Core s. 412: Psyche halverar sustaining-avdraget för besvärjelser från -2 till -1 per besvärjelse
  const effectiveSpellSustainPen = psycheActive
    ? Math.min(0, rawSpellSustainPen + sustainedSpells)
    : rawSpellSustainPen;
  const sustainPenalty = effectiveSpellSustainPen - (sustainedComplexForms * 2);

  const rawBgc = Math.max(-24, Math.min(24, parseInt(c.backgroundCount, 10) || 0));
  const bgcAbs = Math.abs(rawBgc);
  const bgcAspected = Boolean(c.bgCountAspected);
  const bgcAcclimated = Boolean(c.bgCountAcclimated);
  const bgcPenAnchor = v2Anchors?.["ANC.SG.BGC.EFFECTIVE_PENALTY"];
  const bgcLimAnchor = v2Anchors?.["ANC.SG.BGC.ALIGNED_LIMIT_BONUS"];
  const effBgcMag = bgcAcclimated ? Math.max(0, bgcAbs - Math.max(1, initGrade)) : bgcAbs;
  const bgCountModifier = (rawBgc === 0 || bgcAspected)
    ? 0
    : (bgcPenAnchor?.status === "ok" && typeof bgcPenAnchor.value === "number" ? -Math.abs(bgcPenAnchor.value) : -effBgcMag);
  const bgCountLimitBonus = (rawBgc > 0 && bgcAspected)
    ? (bgcLimAnchor?.status === "ok" && typeof bgcLimAnchor.value === "number" ? bgcLimAnchor.value : rawBgc)
    : 0;

  const maxForce = Math.max(12, magEff * 2);
  const selForce = Math.max(1, Math.min(maxForce, parseInt(c.selectedForce, 10) || 6));
  // SR5 Core s. 317: Reagents kan sätta ny Limit i stället för Force (1 dram per Limit-nivå) utan att höja Drain-Force
  const reagentLimitOverride = Math.max(0, Math.min(20, parseInt(c.reagentLimitOverride, 10) || 0));
  const evalDeterministicDrain = (formula, force, fetish) => {
    const raw = String(formula || "F").trim().toUpperCase().replace(/\s+/g, "");
    let dv = force;
    const m = /^F([+-])(\d+)$/.exec(raw);
    if (m) {
      const delta = parseInt(m[2], 10);
      dv = m[1] === "+" ? (force + delta) : (force - delta);
    } else if (/^\d+$/.test(raw)) {
      dv = parseInt(raw, 10);
    }
    if (fetish) dv -= 2;
    return Math.max(2, dv);
  };
  const rawSpells = Array.isArray(c.spells) ? c.spells : [];
  const freeSpellsBudget = Number(selectedSpec?.spells || 0);
  let extraSpellsCount = 0;
  let extraPrepsRitualsCount = 0;

  const spells = rawSpells.map((sp, idx) => {
    const spObj = typeof sp === "string" ? { name: sp } : (sp || {});
    const spDef = (registry && registry.isReady && typeof registry.getByName === "function")
      ? registry.getByName("spells", "spells", spObj.name || spObj.id)
      : null;
    const castForm = spObj.castForm || "Spell";
    const isRitual = /ritual/i.test(castForm);
    const isPrep = /prep|alchem/i.test(castForm);
    const isPrepOrRit = isPrep || isRitual;
    if (isPrepOrRit) extraPrepsRitualsCount += 1;
    else extraSpellsCount += 1;

    const castSkillName = isRitual ? "Ritual Spellcasting" : (isPrep ? "Alchemy" : "Spellcasting");
    const castSkillKey = castSkillName.toLowerCase();
    const spCat = spObj.category || spDef?.category || "Combat";
    const spCatKey = String(spCat).trim().toLowerCase();
    const spNameKey = String(spObj.name || spDef?.name || "").trim().toLowerCase();
    const castSkillBonus = Number(extraMods?.qualitySkillBonuses?.[castSkillKey] || 0)
      + Number(extraMods?.domainSkillBonuses?.[castSkillKey] || 0)
      + Number(extraMods?.spellCategory?.[spCatKey] || 0)
      + Number(extraMods?.spellDicePool?.[spNameKey] || 0);
    const skillPool = lookupSkillRating(skillRatings, castSkillName);
    const pool = Math.max(0, magEff + skillPool + castSkillBonus + woundPen + sustainPenalty + bgCountModifier);

    const dvFormula = spObj.dvFormula || spDef?.dv || "F - 2";
    const isFetish = Boolean(spObj.fetish);
    const drainMod = Number(extraMods?.spellCategoryDrain?.[spCatKey] || 0);
    const damageMod = Number(extraMods?.spellCategoryDamage?.[spCatKey] || 0);
    const drainValue = Math.max(2, evalDeterministicDrain(dvFormula, selForce, isFetish) + drainMod);
    const drainTrack = selForce > magEff ? "P" : "S";

    return {
      id: spObj.id || spDef?.id || ("sp-" + (idx + 1)),
      name: spObj.name || spDef?.name || "Spell",
      category: spCat,
      dvFormula,
      drainValue,
      drainMod,
      damageMod,
      drainTrack,
      forceLimit: (reagentLimitOverride > 0 ? reagentLimitOverride : selForce) + bgCountLimitBonus,
      limitSource: reagentLimitOverride > 0 ? "reagents" : "force",
      dicePool: pool,
      castForm: castForm,
      fetish: isFetish
    };
  });

  if (extraSpellsCount > freeSpellsBudget) {
    magicKarmaCost += (extraSpellsCount - freeSpellsBudget) * calculateKarmaCost("spell");
  }
  if (extraPrepsRitualsCount > 0) {
    magicKarmaCost += extraPrepsRitualsCount * calculateKarmaCost("ritual");
  }

  const isMystic = magicType === "mystic_adept";
  const mysticPpBought = isMystic ? Math.max(0, Math.min(magEff, Number(c.mysticPowerPointsBought || 0))) : 0;
  if (isMystic && mysticPpBought > 0) {
    magicKarmaCost += mysticPpBought * 5;
  }

  const ppAvailable = isMystic ? mysticPpBought : (magicType === "adept" ? magEff : 0);
  const rawPowers = getUnifiedAdeptPowers(c);
  let ppSpent = 0;
  const v2AdeptPowers = [];

  const powerList = rawPowers.map((pw, idx) => {
    const pwObj = typeof pw === "string" ? { name: pw } : (pw || {});
    const pwDef = (registry && registry.isReady && typeof registry.getByName === "function")
      ? registry.getByName("powers", "powers", pwObj.name || pwObj.id)
      : null;
    const hasLevels = Boolean(pwObj.hasLevels ?? pwDef?.levels ?? (Number(pwObj.rating || 0) > 1));
    const rating = hasLevels ? Math.max(1, Number(pwObj.rating || 1)) : 1;
    const baseUnitPp = Number(pwObj.pointsCost ?? pwObj.pp ?? pwDef?.points ?? 0.5);
    const rawPts = hasLevels ? baseUnitPp * rating : baseUnitPp;
    const canWayDiscount = Boolean(pwObj.canWayDiscount ?? pwDef?.wayDiscount ?? false);
    const wayDiscounted = Boolean(canWayDiscount && pwObj.wayDiscounted);
    const pointsCost = Number((wayDiscounted ? rawPts * 0.5 : rawPts).toFixed(2));
    ppSpent += pointsCost;

    v2AdeptPowers.push({
      id: pwObj.id || pwDef?.id || ("pw-" + (idx + 1)),
      name: pwObj.name || pwDef?.name || "Adept Power",
      rating: rating,
      pointsCost: pointsCost,
      selectedTarget: pwObj.selectedTarget
    });

    const pName = pwObj.name || pwDef?.name || "Adept Power";
    const pAction = pwObj.action || pwDef?.action || "Auto";
    const isAdrenalineBoost = /adrenaline\s*boost/i.test(pName);
    const isAttributeBoost = /attribute\s*boost/i.test(pName);
    const isActionToggle = !isAdrenalineBoost && !isAttributeBoost && (/^(free|simple|complex|interrupt)/i.test(String(pAction)) || /berserk/i.test(pName));
    const activatableKind = isAdrenalineBoost
      ? "adrenaline_boost"
      : (isAttributeBoost ? "attribute_boost" : (isActionToggle ? "toggle" : "passive"));
    const activeBoostHits = Math.max(0, Math.min(4, parseInt(pwObj.activeBoostHits, 10) || 0));

    return {
      idx,
      name: pName,
      pointsCost: pointsCost,
      action: pAction,
      hasLevels: hasLevels,
      rating: rating,
      canWayDiscount: canWayDiscount,
      wayDiscounted: wayDiscounted,
      selectedTarget: pwObj.selectedTarget || "",
      active: Boolean(pwObj.active),
      activeBoostHits,
      activatableKind,
      boostPool: isAttributeBoost ? (magEff + rating) : 0,
      drainValue: (isAdrenalineBoost || isAttributeBoost) ? rating : 0
    };
  });

  // SR5 Core s. 318 — Focus Bonding Karma-multiplikator per fokustyp
  const resolveFocusBondMult = (fObj) => {
    if (typeof fObj.karmaMultiplier === "number" && Number.isFinite(fObj.karmaMultiplier)) return fObj.karmaMultiplier;
    if (typeof fObj.bondMult === "number" && Number.isFinite(fObj.bondMult)) return fObj.bondMult;
    const label = `${String(fObj.type || "")} ${String(fObj.name || "")}`.toLowerCase();
    if (/\bpower\b/.test(label)) return 6;
    if (/\bweapon\b/.test(label)) return 3;
    if (/enchant|alchem|artific|disenchant|ritual|metamagic|center|flexible|masking|shielding|spell\s*shaping/.test(label)) return 3;
    return 2;
  };

  const rawFoci = Array.isArray(c.foci) ? c.foci : [];
  let totalBondedForce = 0;
  let fociKarmaCost = 0;
  const v2Foci = rawFoci.map((f, idx) => {
    const fObj = typeof f === "string" ? { name: f } : (f || {});
    const force = Math.max(1, Number(fObj.force || fObj.rating || 1));
    const bonded = fObj.bonded !== false;
    const bondMult = resolveFocusBondMult(fObj);
    const karmaCost = bonded ? Math.round(force * bondMult) : 0;
    const cost = evalChummerNumericFormula(fObj.cost ?? 0, force, 0);
    const avail = typeof fObj.availability === "number" ? fObj.availability : force * 3;
    if (bonded) {
      totalBondedForce += force;
      fociKarmaCost += karmaCost;
    }
    extraNuyenSpent += cost;

    return {
      id: fObj.id || ("focus-" + (idx + 1)),
      name: fObj.name || "Focus",
      type: fObj.type || "Sustaining",
      force: force,
      bonded: bonded,
      karmaCost: karmaCost,
      availability: avail
    };
  });

  const addictionThreshold = magEff * 2;
  const overAddictionRisk = totalBondedForce > addictionThreshold;
  magicKarmaCost += fociKarmaCost;

  const subGrade = Math.max(0, Number(c.submersionGrade || 0));
  if (subGrade > 0) {
    for (let g = 1; g <= subGrade; g += 1) {
      magicKarmaCost += calculateKarmaCost("submersion", g - 1, g);
    }
  }

  const rawComplexForms = Array.isArray(c.complexForms) ? c.complexForms : [];
  const freeCfBudget = Number(selectedSpec?.complexForms || 0);
  if (rawComplexForms.length > freeCfBudget) {
    magicKarmaCost += (rawComplexForms.length - freeCfBudget) * calculateKarmaCost("complex_form");
  }

  const cfSustainedCount = Math.max(0, Number(c.sustainedComplexFormsCount || 0));
  const cfSustainPenalty = cfSustainedCount * -2;
  const softwareSkillBonus = Number(extraMods?.qualitySkillBonuses?.software || 0)
    + Number(extraMods?.domainSkillBonuses?.software || 0);
  const complexForms = rawComplexForms.map((cf, idx) => {
    const cfObj = typeof cf === "string" ? { name: cf } : (cf || {});
    const cfDef = (registry && registry.isReady && typeof registry.getByName === "function")
      ? registry.getByName("complexforms", "complexforms", cfObj.name || cfObj.id)
      : null;
    // SR5 Core s. 251: Threading Complex Forms rullar Software + Resonance (+ färdighetsbonusar + sustain + sår)
    const pool = Math.max(0, resEff + lookupSkillRating(skillRatings, "Software") + softwareSkillBonus + cfSustainPenalty + woundPen);
    return {
      name: cfObj.name || cfDef?.name || "Complex Form",
      target: cfObj.target || cfDef?.target || "Device",
      fvFormula: cfObj.fvFormula || cfDef?.fv || "L - 1",
      dicePool: pool
    };
  });

  const rawPrograms = Array.isArray(c.programs) ? c.programs : [];
  const programs = rawPrograms.map((pr) => {
    const prObj = typeof pr === "string" ? { name: pr } : (pr || {});
    extraNuyenSpent += evalChummerNumericFormula(prObj.cost ?? 0, prObj.rating || 1, 0);
    return {
      name: prObj.name || "Program",
      category: prObj.category || "Common",
      running: Boolean(prObj.running)
    };
  });

  const deckObj = c.cyberdeck && typeof c.cyberdeck === "object" && c.cyberdeck.name ? c.cyberdeck : null;
  if (deckObj) {
    extraNuyenSpent += evalChummerNumericFormula(deckObj.cost ?? 0, deckObj.rating || 1, 0);
  }
  const maxProgramSlots = Number(deckObj?.maxProgramSlots ?? deckObj?.programs ?? (deckObj ? 4 : 3));
  const runningProgramsCount = programs.filter((p) => p.running).length;
  const v2MatrixDevices = deckObj ? [{
    id: deckObj.id || "cyberdeck-1",
    name: deckObj.name,
    deviceRating: Number(deckObj.deviceRating ?? deckObj.devicerating ?? deckObj.rating ?? 1),
    availability: typeof deckObj.availability === "number" ? deckObj.availability : undefined
  }] : [];

  const rawVehicles = Array.isArray(c.vehicles) ? c.vehicles : [];
  const controlRigAug = (Array.isArray(c.augmentations) ? c.augmentations : [])
    .find((a) => /control\s*rig/i.test(String(a?.name || a?.id || "")));
  const rawControlRigRating = controlRigAug ? Math.max(1, Number(controlRigAug.rating || 1)) : 0;
  const riggerMode = c.riggerMode || (rawControlRigRating > 0 ? "jumped_in" : "autonomous");
  const crAnchor = v2Anchors?.["ANC.RIGGING.CONTROL_RIG.DICE_BONUS"];
  const controlRigRating = crAnchor?.status === "ok" && typeof crAnchor.value === "number"
    ? crAnchor.value
    : (riggerMode === "jumped_in" ? rawControlRigRating : 0);
  const swarmCount = rawVehicles.filter((v) => v && typeof v === "object" && v.inSwarm).length;
  const swarmAnchor = v2Anchors?.["ANC.R5.SWARM.ACTION_DICE_AND_LIMIT_BONUS"];
  const swarmBonus = swarmAnchor?.status === "ok" && typeof swarmAnchor.value === "number"
    ? swarmAnchor.value
    : (swarmCount > 1 ? (swarmCount - 1) : 0);

  const v2Vehicles = [];
  const computedVehicles = rawVehicles.map((v, idx) => {
    const vObj = typeof v === "string" ? { name: v } : (v || {});
    const vDef = (registry && registry.isReady && typeof registry.getByName === "function")
      ? registry.getByName("vehicles", "vehicles", vObj.name || vObj.id)
      : null;
    const mods = Array.isArray(vObj.installedMods) ? vObj.installedMods : [];
    const modCost = mods.reduce((sum, m) => sum + evalChummerNumericFormula(m?.cost ?? 0, m?.rating || 1, 0), 0);
    const unitCost = evalChummerNumericFormula(vObj.cost ?? vDef?.cost ?? 0, vObj.rating || 1, 0);
    extraNuyenSpent += unitCost + modCost;

    const availRaw = vObj.availability ?? vDef?.avail ?? vDef?.availability ?? 0;
    const availNum = typeof availRaw === "number" ? availRaw : parseInt(String(availRaw), 10);

    const isDrone = Boolean(vObj.isDrone || /drone/i.test(String(vObj.category || vDef?.category || "")));
    const inSwarm = isDrone && Boolean(vObj.inSwarm);
    const bodyNum = Number(vObj.stats?.body ?? vDef?.body ?? 4);
    const pilotNum = Number(vObj.stats?.pilot ?? vDef?.pilot ?? 3);

    const stats = {
      handling: vObj.stats?.handling ?? vDef?.handling ?? 4,
      speed: vObj.stats?.speed ?? vDef?.speed ?? 3,
      accel: vObj.stats?.accel ?? vDef?.accel ?? 2,
      body: bodyNum,
      armor: vObj.stats?.armor ?? vDef?.armor ?? 0,
      pilot: pilotNum,
      sensor: vObj.stats?.sensor ?? vDef?.sensor ?? 2,
      offroadHandlingBonus: 0,
      offroadSpeedBonus: 0,
      offroadAccelBonus: 0
    };
    if (registry && registry.isReady && typeof registry.getByName === "function") {
      for (const vm of mods) {
        const vmName = typeof vm === "string" ? vm : String(vm?.name || vm?.id || "");
        if (!vmName) continue;
        const vmRating = Math.max(1, Number(vm?.rating || 1));
        const vmDef = registry.getByName("vehicles", "mods", vmName);
        if (vmDef?.bonus) {
          if (vmDef.bonus.offroadhandling !== undefined) stats.offroadHandlingBonus += extractQualityBonusScalar(vmDef.bonus.offroadhandling, vmRating);
          if (vmDef.bonus.offroadspeed !== undefined) stats.offroadSpeedBonus += extractQualityBonusScalar(vmDef.bonus.offroadspeed, vmRating);
          if (vmDef.bonus.offroadaccel !== undefined) stats.offroadAccelBonus += extractQualityBonusScalar(vmDef.bonus.offroadaccel, vmRating);
        }
      }
    }

    const catText = `${String(vObj.category || vDef?.category || "")} ${String(vObj.name || vDef?.name || "")}`;
    let pilotSkillName = "Pilot Ground Craft";
    if (/aerospace|orbital|suborbital/i.test(catText)) pilotSkillName = "Pilot Aerospace";
    else if (/water|boat|ship|sub|yacht|hover|aquatic|jet\s*ski/i.test(catText)) pilotSkillName = "Pilot Watercraft";
    else if (/walker|anthro/i.test(catText)) pilotSkillName = "Pilot Walker";
    else if (/air|rotor|vtol|heli|plane|t-bird|microdrone|minidrone|fly-spy|hornet|wasp|dalmatian|condor|noizquito/i.test(catText)) pilotSkillName = "Pilot Aircraft";

    const pilotSkill = lookupSkillRating(skillRatings, pilotSkillName);
    const gunnerySkill = lookupSkillRating(skillRatings, "Gunnery");
    const activeSwarmBonus = inSwarm ? swarmBonus : 0;
    const conflictSelections = extraMods?.conflictSelections || {};
    const reaVal = Number(extraMods?.reaVal ?? pilotNum);
    const agiVal = Number(extraMods?.agiVal ?? logVal);
    const pilotAttr = riggerMode === "jumped_in" ? reaVal : pilotNum;
    const gunneryChoice = conflictSelections["CFL-RIG-GUNNERY-ATTRIBUTE"];
    const gunneryAttr = gunneryChoice === "r5_rigged_log"
      ? logVal
      : (gunneryChoice === "raw_core_agi" ? agiVal : (riggerMode === "jumped_in" ? logVal : agiVal));
    const droneCmChoice = conflictSelections["CFL-CROSS-DRONE-CM-CORE-VS-R5"];
    const droneBaseCm = droneCmChoice === "r5_8_plus_half_body" ? 8 : 6;

    const pilotPool = Math.max(0, pilotAttr + pilotSkill + controlRigRating + activeSwarmBonus + woundPen);
    const gunneryPool = Math.max(0, gunneryAttr + gunnerySkill + controlRigRating + activeSwarmBonus + woundPen);
    const physicalMax = (isDrone ? droneBaseCm : 12) + Math.ceil(bodyNum / 2);
    const physicalCurrent = Math.max(0, Number(vObj.damage || 0));

    v2Vehicles.push({
      id: vObj.id || ("veh-" + (idx + 1)),
      name: vObj.name || vDef?.name || "Vehicle",
      availability: Number.isFinite(availNum) ? availNum : undefined,
      installedMods: mods
    });

    return {
      name: vObj.name || vDef?.name || "Vehicle",
      isDrone,
      inSwarm,
      swarmBonus: activeSwarmBonus,
      stats,
      activePools: { pilotPool, gunneryPool },
      monitors: { physicalCurrent, physicalMax },
      mountedWeaponInfo: vObj.mountedWeaponInfo || null,
      installedMods: mods
    };
  });

  const magicObj = {
    initiateGrade: initGrade,
    selectedForce: selForce,
    isOvercast: selForce > magEff,
    sustainedCount,
    sustainPenalty,
    backgroundCount: rawBgc,
    bgCountAspected: bgcAspected,
    bgCountModifier,
    bgCountLimitBonus,
    mentor: c.mentorSpirit || c.mentor || null,
    spells: spells,
    adeptPowers: {
      available: ppAvailable,
      spent: Number(ppSpent.toFixed(2)),
      remaining: Number((ppAvailable - ppSpent).toFixed(2)),
      list: powerList
    },
    foci: {
      list: v2Foci,
      totalBondedForce,
      addictionThreshold,
      overAddictionRisk
    },
    spirits: Array.isArray(c.spirits) ? c.spirits : [],
    arts: Array.isArray(c.arts) ? c.arts : [],
    metamagics: Array.isArray(c.metamagics) ? c.metamagics : [],
    traditionSpirits: c.traditionSpirits || {}
  };

  const isTechno = magicType === "technomancer";
  const useLivingPersona = (resEff > 0 || isTechno) && !c.cyberdeck?.active;
  const rawAssign = c.cyberdeck?.assignment || null;

  // Commlink + Attack/Sleaze Dongles fallback when neither deck nor Living Persona is active
  let commlinkPersona = null;
  const commlinkDongles = [];
  if (!c.cyberdeck?.active && !useLivingPersona) {
    const comm = (Array.isArray(c.gear) ? c.gear : []).find((g) => {
      if (!g || typeof g !== "object") return false;
      const gDef = (registry && registry.isReady && typeof registry.getByName === "function")
        ? registry.getByName("gear", "gears", g.name || g.id)
        : null;
      return /commlink|cyberterminal/i.test(String(gDef?.category || g.category || g.name || ""));
    });
    if (comm) {
      const commDR = Number(comm.deviceRating ?? comm.rating ?? 2);
      let dAtk = 0;
      let dSlz = 0;
      for (const ch of (Array.isArray(comm.children) ? comm.children : [])) {
        if (/attack\s*dongle/i.test(String(ch?.name || ""))) {
          const r = Number(ch.rating || 1);
          dAtk = Math.max(dAtk, r);
          commlinkDongles.push({ type: "attack", rating: r });
        }
        if (/sleaze\s*dongle/i.test(String(ch?.name || ""))) {
          const r = Number(ch.rating || 1);
          dSlz = Math.max(dSlz, r);
          commlinkDongles.push({ type: "sleaze", rating: r });
        }
      }
      commlinkPersona = { deviceRating: commDR, attack: dAtk, sleaze: dSlz, dataProc: commDR, firewall: commDR };
    }
  }

  const lpAtk = v2Anchors?.["ANC.MATRIX.LIVING_PERSONA.ATTACK"]?.status === "ok" ? v2Anchors["ANC.MATRIX.LIVING_PERSONA.ATTACK"].value : null;
  const lpSlz = v2Anchors?.["ANC.MATRIX.LIVING_PERSONA.SLEAZE"]?.status === "ok" ? v2Anchors["ANC.MATRIX.LIVING_PERSONA.SLEAZE"].value : null;
  const lpDp = v2Anchors?.["ANC.MATRIX.LIVING_PERSONA.DATA_PROCESSING"]?.status === "ok" ? v2Anchors["ANC.MATRIX.LIVING_PERSONA.DATA_PROCESSING"].value : null;
  const lpFw = v2Anchors?.["ANC.MATRIX.LIVING_PERSONA.FIREWALL"]?.status === "ok" ? v2Anchors["ANC.MATRIX.LIVING_PERSONA.FIREWALL"].value : null;
  const lpDr = v2Anchors?.["ANC.MATRIX.LIVING_PERSONA.DEVICE_RATING"]?.status === "ok" ? v2Anchors["ANC.MATRIX.LIVING_PERSONA.DEVICE_RATING"].value : null;

  const deckDR = useLivingPersona
    ? Number(lpDr ?? resEff)
    : Number(rawAssign?.deviceRating ?? deckObj?.deviceRating ?? deckObj?.devicerating ?? deckObj?.rating ?? commlinkPersona?.deviceRating ?? 0);

  const asdf = useLivingPersona
    ? {
      attack: Number(lpAtk ?? resEff) + Number(extraMods?.livingPersona?.attack || 0),
      sleaze: Number(lpSlz ?? intVal) + Number(extraMods?.livingPersona?.sleaze || 0),
      dataProc: Number(lpDp ?? logVal) + Number(extraMods?.livingPersona?.dataProc || 0),
      firewall: Number(lpFw ?? wilVal) + Number(extraMods?.livingPersona?.firewall || 0)
    }
    : (c.cyberdeck?.active || rawAssign
      ? {
        attack: Number(rawAssign?.attack ?? 6),
        sleaze: Number(rawAssign?.sleaze ?? 5),
        dataProc: Number(rawAssign?.dataProc ?? 4),
        firewall: Number(rawAssign?.firewall ?? 3)
      }
      : (commlinkPersona
        ? { attack: commlinkPersona.attack, sleaze: commlinkPersona.sleaze, dataProc: commlinkPersona.dataProc, firewall: commlinkPersona.firewall }
        : { attack: 0, sleaze: 0, dataProc: 0, firewall: 0 }));

  const hasOverclocker = (Array.isArray(c.qualities) ? c.qualities : []).some((q) => /overclocker/i.test(String(q?.name || q || "")));
  if (hasOverclocker && !useLivingPersona) {
    const ocSlot = c.overclockerSlot || "attack";
    if (asdf[ocSlot] !== undefined) asdf[ocSlot] += 1;
  }

  // Aktiva Matrix-program (Hammer, Armor, Shell, Exploit, Toolbox, Encryption)
  let hammerDV = 0;
  let armorProgBonus = 0;
  let shellDefBonus = 0;
  let exploitBonus = 0;
  const seenProgs = new Set();
  for (const pr of programs) {
    if (!pr.running) continue;
    const pn = String(pr.name || "").toLowerCase();
    if (!pn || seenProgs.has(pn)) continue;
    seenProgs.add(pn);
    if (pn.includes("hammer")) hammerDV = 2;
    if (pn === "armor") armorProgBonus = 2;
    if (pn === "shell") shellDefBonus = 1;
    if (pn.includes("exploit")) exploitBonus = 2;
    if (pn.includes("toolbox")) asdf.dataProc += 1;
    if (pn.includes("encryption")) asdf.firewall += 1;
  }

  const vrMode = c.vrMode || "ar";
  const hotSimBonus = vrMode === "hotsim" ? 2 : 0;
  const matrixNoise = Math.max(0, Number(c.matrixNoise || 0));
  const silentPen = c.panState?.silentRunning ? -2 : 0;
  const mxMod = hotSimBonus + woundPen - matrixNoise + silentPen;
  const csQual = (Array.isArray(c.qualities) ? c.qualities : []).find((q) => /codeslinger/i.test(String(q?.name || q || "")));
  const csTarget = String(csQual?.selectedTarget || "").toLowerCase();
  const csBonus = (actName) => (csQual && csTarget && csTarget.includes(actName.toLowerCase())) ? 2 : 0;
  const skHack = lookupSkillRating(skillRatings, "Hacking");
  const skCyber = lookupSkillRating(skillRatings, "Cybercombat");
  const skComp = lookupSkillRating(skillRatings, "Computer");
  const skEW = lookupSkillRating(skillRatings, "Electronic Warfare");
  const skHW = lookupSkillRating(skillRatings, "Hardware");
  const spikeDV = asdf.attack + hammerDV;

  const matrixActions = {
    hackOnTheFly: { pool: Math.max(0, skHack + logVal + mxMod + exploitBonus + csBonus("hack on the fly")), limit: asdf.sleaze },
    dataSpike: {
      pool: Math.max(0, skCyber + logVal + mxMod + csBonus("data spike")),
      limit: asdf.attack,
      baseDV: hammerDV > 0
        ? `${spikeDV} Matrix (${asdf.attack} Atk +${hammerDV} Hammer)`
        : `Attack (${asdf.attack})`
    },
    matrixPerception: { pool: Math.max(0, skComp + intVal + mxMod + csBonus("matrix perception")), limit: asdf.dataProc },
    matrixDefense: { pool: Math.max(0, intVal + asdf.firewall + shellDefBonus) },
    matrixDamageSoak: { pool: Math.max(0, deckDR + asdf.firewall + armorProgBonus) },
    biofeedbackSoak: { pool: Math.max(0, wilVal + asdf.firewall + shellDefBonus) },
    bruteForce: { pool: Math.max(0, skCyber + logVal + mxMod + csBonus("brute force")), limit: asdf.attack },
    spoofCommand: { pool: Math.max(0, skHack + intVal + mxMod + csBonus("spoof")), limit: asdf.sleaze },
    editFile: { pool: Math.max(0, skComp + logVal + mxMod + csBonus("edit file")), limit: asdf.dataProc },
    hideOrSnoop: { pool: Math.max(0, skEW + intVal + mxMod + csBonus("snoop")), limit: asdf.sleaze },
    jackOut: { pool: Math.max(0, skHW + wilVal + hotSimBonus + woundPen + silentPen + csBonus("jack out")), limit: asdf.firewall }
  };

  const fadingAnchor = v2Anchors?.["ANC.MATRIX.FADING.RESIST_POOL"];
  const fadingBonus = Number(extraMods?.fadingResist || 0);
  const fadingResistPool = (fadingAnchor?.status === "ok" && typeof fadingAnchor.value === "number"
    ? fadingAnchor.value
    : Math.max(0, wilVal + resEff + woundPen)) + fadingBonus;

  const matrixObj = {
    isTechnomancer: isTechno,
    deckModel: deckObj ? deckObj.name : (isTechno ? "Living Persona" : null),
    deviceRating: deckDR,
    asdf,
    vrMode,
    overwatchScore: Math.max(0, Number(c.cyberdeck?.overwatchScore || 0)),
    convergenceThreshold: 40,
    matrixCMMax: 8 + Math.ceil(deckDR / 2),
    matrixActions,
    runningProgramsCount,
    maxProgramSlots,
    programs,
    fadingResistancePool: fadingResistPool,
    submersionGrade: subGrade,
    selectedComplexFormLevel: Math.max(1, Math.min(12, parseInt(c.selectedCFLevel, 10) || 6)),
    paragon: c.paragon || null,
    stream: c.stream || null,
    complexForms,
    sprites: Array.isArray(c.sprites) ? c.sprites : [],
    echoes: Array.isArray(c.echoes) ? c.echoes : []
  };

  const v2Drones = computedVehicles
    .filter((v) => v.isDrone)
    .map((v, idx) => ({
      id: v.name || ("drone-" + (idx + 1)),
      name: v.name,
      body: v.stats.body,
      armor: v.stats.armor,
      pilot: v.stats.pilot,
      inSwarm: v.inSwarm,
      installedMods: v.installedMods
    }));

  return {
    magicObj,
    matrixObj,
    computedVehicles,
    v2AdeptPowers,
    v2Foci,
    v2MatrixDevices,
    v2Vehicles,
    v2Drones,
    commlinkDongles,
    swarmCount,
    rawControlRigRating,
    magicKarmaCost,
    extraNuyenSpent,
    controlRigRating
  };
}

function resolveCareerAndReputation(c) {
  const ledger = Array.isArray(c.careerLedger) ? c.careerLedger : [];
  let totalEarnedKarma = 0;
  let totalEarnedNuyen = 0;
  let ledgerNetNuyen = 0;

  for (const entry of ledger) {
    if (!entry || typeof entry !== "object") continue;
    const kVal = entry.autoLogged ? Number(entry.displayKarma || 0) : Number(entry.karma || 0);
    const nVal = entry.autoLogged ? Number(entry.displayNuyen || 0) : Number(entry.nuyen || 0);
    if (kVal > 0) totalEarnedKarma += kVal;
    if (nVal > 0) totalEarnedNuyen += nVal;
    ledgerNetNuyen += nVal;
  }

  const autoStreetCred = Math.floor(totalEarnedKarma / 10);
  const streetCred = Math.max(0, autoStreetCred + Number(c.bonusStreetCred || 0));
  const notoriety = Math.max(0, Number(c.notoriety || 0));
  const publicAwareness = Math.max(0, Number(c.publicAwareness || 0));

  return {
    reputation: {
      streetCred,
      notoriety,
      publicAwareness,
      totalEarnedKarma,
      totalEarnedNuyen
    },
    totalEarnedKarma,
    ledgerNetNuyen
  };
}

export function createV2CalculatorBridge(engine, catalogs, database, activeProfile = null) {
  const conflictSelections = activeProfile?.conflictSelections || {};
  function compute(character, registry = null) {
    const t0 = performance.now();
    const missingMetatype = !character || typeof character !== "object" || !String(character.metatype || "").trim();
    const c = (character && typeof character === "object") ? character : {};

    const metaInfo = resolveMetatypeFromRegistry(c.metatype || "Human", registry);
    const metaLower = String(metaInfo.baseMetatypeName || "human").toLowerCase();
    const metaKeyExact = normalizeMetaKey(metaInfo.metatypeName);
    const metaKeyBase = normalizeMetaKey(metaInfo.baseMetatypeName);
    const metaTable = METATYPE_ATTRIBUTES[metaKeyExact] || METATYPE_ATTRIBUTES[metaKeyBase] || METATYPE_ATTRIBUTES.human;

    const talentLower = String(c.selectedTalent || "mundane").toLowerCase();
    const isAI = /a\.i\.|^ai$/i.test(metaInfo.metatypeName) || /a\.i\./i.test(talentLower);

    let magicType = "mundane";
    if (/technomancer/i.test(talentLower)) magicType = "technomancer";
    else if (/mystic/i.test(talentLower)) magicType = "mystic_adept";
    else if (/aspected/i.test(talentLower)) magicType = "aspected_magician";
    else if (/adept/i.test(talentLower)) magicType = "adept";
    else if (/magician/i.test(talentLower)) magicType = "magician";

    const v2Priorities = {
      metatype: c.priorities?.heritage || c.priorities?.metatype || "C",
      attributes: c.priorities?.attributes || "B",
      magicOrResonance: c.priorities?.talent || c.priorities?.magicOrResonance || "E",
      skills: c.priorities?.skills || "D",
      resources: c.priorities?.resources || "A"
    };

    const sumToTenTotal = Object.values(v2Priorities).reduce(
      (acc, lvl) => acc + (SUM_TO_TEN_POINTS[lvl] ?? 0),
      0
    );

    const rawLevel = String(c.gameplayLevel || "standard").trim().toLowerCase();
    const levelKey = rawLevel.startsWith("prime")
      ? "prime"
      : (rawLevel.startsWith("street") ? "street" : "standard");
    const gameplayCaps = GAMEPLAY_LEVELS[levelKey] || GAMEPLAY_LEVELS.standard;
    const creationMethod = mapBuildMethod(c.buildMethod);
    const karmaToNuyenSpent = Number(c.karmaToNuyen || 0);

    const { availTalents, talentGrants, selectedSpec } = resolvePriorityTalents(v2Priorities.magicOrResonance, magicType);
    const prioBaseMag = selectedSpec?.magic || 0;
    const prioBaseRes = selectedSpec?.resonance || 0;

    const attrPointsSpent = CORE_ATTR_KEYS.reduce((s, k) => s + (Number(c.attrSpent?.[k]) || 0), 0);
    const specialAttrPointsSpent = ["EDG", "MAG", "RES", "DEP"].reduce((s, k) => s + (Number(c.specSpent?.[k]) || 0), 0);

    const lifeModData = resolveLifeModules(c.lifeModules, registry);
    const skillsData = resolveSkillsAndKnowledge(c, talentGrants, registry, lifeModData);
    const { v2Qualities, freeGrantedQualities, qualityAttrMods, qualityMods, posQualityKarma, negQualityKarma, effectiveNegGrant } = resolveQualities(c.qualities, registry, lifeModData.grantedQualities);
    const domainMods = resolveDomainBonuses(c, registry);
    for (const dq of domainMods.grantedQualities) {
      v2Qualities.push({ name: dq.name, type: "positive", karma: 0, rating: dq.rating, fromDrug: dq.fromDrug });
      if (/high\s*pain\s*tolerance/i.test(dq.name)) {
        v2Qualities.highPainToleranceRating = Math.max(
          Number(v2Qualities.highPainToleranceRating || 0),
          Math.min(3, Math.max(1, Number(dq.rating || 1)))
        );
      } else if (/low\s*pain\s*tolerance/i.test(dq.name)) {
        v2Qualities.lowPainTolerance = true;
      }
    }

    // Biomonitor, Pain Editor (+1 WIL, -1 INT) & Adrenaline Pump (+R STR/AGI/REA/WIL) matas in FÖRE engine.compute() (P0-4)
    const rawAugList = Array.isArray(c.augmentations) ? c.augmentations : [];
    const allAugAndGearNames = [
      ...rawAugList.map((a) => ({ name: String(a?.name || a?.id || ""), rating: Number(a?.rating || 1) })),
      ...(Array.isArray(c.gear) ? c.gear : []).map((g) => ({ name: String(g?.name || g?.id || ""), rating: Number(g?.rating || 1) }))
    ];
    const hasBiomonitor = allAugAndGearNames.some((x) => /biomonitor/i.test(x.name));
    const hasPainEditor = allAugAndGearNames.some((x) => /pain\s*editor/i.test(x.name));
    const adrenalineEntry = allAugAndGearNames.find((x) => /adrenaline\s*pump/i.test(x.name));
    const hasAdrenalinePump = Boolean(adrenalineEntry);
    const adrenalinePumpRating = adrenalineEntry ? Math.max(1, Math.min(3, Number(adrenalineEntry.rating || 1))) : 0;
    const hasWoundMasker = allAugAndGearNames.some((x) => /wound\s*masker|damage\s*compensator/i.test(x.name));
    const traumaEntry = allAugAndGearNames.find((x) => /trauma\s*damper/i.test(x.name));
    const painOverride = c.painEditorOverride !== undefined ? c.painEditorOverride : null;
    const painEditorActivePre = painOverride !== null
      ? Boolean(painOverride && hasPainEditor)
      : hasPainEditor;
    const adrenalinePumpActive = hasAdrenalinePump && (painOverride !== null ? Boolean(painOverride) : true);

    if (painEditorActivePre && hasPainEditor) {
      domainMods.attrAug.WIL = Number(domainMods.attrAug.WIL || 0) + 1;
      domainMods.attrAug.INT = Number(domainMods.attrAug.INT || 0) - 1;
    }
    if (adrenalinePumpActive && adrenalinePumpRating > 0) {
      domainMods.attrAug.STR = Number(domainMods.attrAug.STR || 0) + adrenalinePumpRating;
      domainMods.attrAug.AGI = Number(domainMods.attrAug.AGI || 0) + adrenalinePumpRating;
      domainMods.attrAug.REA = Number(domainMods.attrAug.REA || 0) + adrenalinePumpRating;
      domainMods.attrAug.WIL = Number(domainMods.attrAug.WIL || 0) + adrenalinePumpRating;
    }

    const v2Attributes = {};
    let attrKarmaCostTotal = 0;

    for (const [k, v2Key] of Object.entries(ATTR_MAP)) {
      const isSpec = k === "EDG" || k === "MAG" || k === "RES";
      const prioSpent = isSpec ? Number(c.specSpent?.[k] || 0) : Number(c.attrSpent?.[k] || 0);
      const karmaRanks = isSpec ? Number(c.specKarmaSpent?.[k] || 0) : Number(c.attrKarmaSpent?.[k] || 0);
      const qMod = qualityAttrMods[k] || { min: 0, max: 0, val: 0 };

      if (k === "MAG") {
        const purchased = prioBaseMag > 0 ? prioBaseMag + prioSpent + karmaRanks : 0;
        if (karmaRanks > 0 && prioBaseMag > 0) {
          const beforeKarma = prioBaseMag + prioSpent;
          attrKarmaCostTotal += calculateAttributeKarmaCost(beforeKarma, beforeKarma + karmaRanks, 5);
        }
        v2Attributes.magic = {
          base: prioBaseMag,
          spent: prioSpent + karmaRanks,
          karmaRanks,
          purchased,
          effective: purchased,
          naturalMax: 6 + Math.max(0, Number(c.initiateGrade || 0)) + qMod.max
        };
      } else if (k === "RES") {
        const purchased = prioBaseRes > 0 ? prioBaseRes + prioSpent + karmaRanks : 0;
        if (karmaRanks > 0 && prioBaseRes > 0) {
          const beforeKarma = prioBaseRes + prioSpent;
          attrKarmaCostTotal += calculateAttributeKarmaCost(beforeKarma, beforeKarma + karmaRanks, 5);
        }
        v2Attributes.resonance = {
          base: prioBaseRes,
          spent: prioSpent + karmaRanks,
          karmaRanks,
          purchased,
          effective: purchased
        };
      } else {
        const range = metaTable[v2Key] || [1, 6];
        const minVal = Math.max(1, range[0] + qMod.min);
        const lmBonus = Number(lifeModData.attrBonuses[k] || 0);
        const beforeKarma = minVal + lmBonus + prioSpent;
        const naturalVal = beforeKarma + karmaRanks;
        if (karmaRanks > 0) {
          attrKarmaCostTotal += calculateAttributeKarmaCost(beforeKarma, naturalVal, 5);
        }
        const engineSpent = (minVal - 1) + lmBonus + prioSpent + karmaRanks;
        const externalAugBonus = k === "EDG" ? 0 : (qMod.val + Number(domainMods.attrAug[k] || 0));
        v2Attributes[v2Key] = {
          base: minVal,
          spent: engineSpent,
          karmaRanks,
          natural: naturalVal,
          effective: naturalVal,
          augBonus: externalAugBonus
        };
      }
    }

    const { v2MartialArts, martialArtsKarma } = resolveMartialArts(c.martialArts);
    const { v2Augs, v2Limbs, limbSummaries, augSummaries, augNuyenSpent } = resolveAugmentationsAndLimbs(c, registry);
    const essenceHoleScaled = Math.max(0, Math.round(Number(c.essenceHole || 0) * 10000));

    const preChaVal = Number(metaTable.charisma?.[0] ?? 1) + Number(lifeModData.attrBonuses.CHA || 0) + Number(c.attrSpent?.CHA || 0) + Number(c.attrKarmaSpent?.CHA || 0);
    const preWilVal = Number(metaTable.willpower?.[0] ?? 1) + Number(lifeModData.attrBonuses.WIL || 0) + Number(c.attrSpent?.WIL || 0) + Number(c.attrKarmaSpent?.WIL || 0);
    const preLogVal = Number(metaTable.logic?.[0] ?? 1) + Number(lifeModData.attrBonuses.LOG || 0) + Number(c.attrSpent?.LOG || 0) + Number(c.attrKarmaSpent?.LOG || 0);
    const preIntVal = Number(metaTable.intuition?.[0] ?? 1) + Number(lifeModData.attrBonuses.INT || 0) + Number(c.attrSpent?.INT || 0) + Number(c.attrKarmaSpent?.INT || 0);
    const preAgiVal = Number(metaTable.agility?.[0] ?? 1) + Number(lifeModData.attrBonuses.AGI || 0) + Number(c.attrSpent?.AGI || 0) + Number(c.attrKarmaSpent?.AGI || 0);
    const preStrVal = Number(metaTable.strength?.[0] ?? 1) + Number(lifeModData.attrBonuses.STR || 0) + Number(c.attrSpent?.STR || 0) + Number(c.attrKarmaSpent?.STR || 0);
    const preArmoryData = resolveArmoryAndGear(
      c,
      { AGI: { total: preAgiVal }, STR: { total: preStrVal }, CHA: { total: preChaVal } },
      limbSummaries,
      skillsData.skillRatings,
      0,
      registry
    );
    const preMmvData = resolveMagicMatrixVehicles(
      c,
      magicType,
      selectedSpec,
      v2Attributes.magic.purchased,
      v2Attributes.resonance.purchased,
      preWilVal,
      preLogVal,
      preIntVal,
      skillsData.skillRatings,
      0,
      registry
    );
    const careerData = resolveCareerAndReputation(c);
    const isCareer = Boolean(c.careerMode);

    const findAug = (re) => v2Augs.find((a) => re.test(String(a?.name || a?.id || ""))) || null;
    const rawAdapsin = rawAugList.find((a) => /adapsin/i.test(String(a?.name || a?.id || ""))) || null;
    const adapsinOrder = rawAdapsin && rawAdapsin.installOrder !== undefined && rawAdapsin.installOrder !== null && rawAdapsin.installOrder !== ""
      ? Number(rawAdapsin.installOrder)
      : undefined;

    const wiredAug = findAug(/wired\s*reflexes/i);
    const reactAug = findAug(/reaction\s*enhancers?/i);
    const synapAug = findAug(/synaptic\s*booster/i);
    const mbwAug = findAug(/move[- ]?by[- ]?wire/i);
    const boostedAug = findAug(/boosted\s*reflexes/i);
    const synAccelAug = findAug(/synaptic\s*acceleration/i);
    const nanohiveAug = findAug(/nanohive/i);
    const hasRedlinerQual = v2Qualities.some((q) => /redliner/i.test(String(q.name || "")));
    const fullCyberArmLegCount = limbSummaries.filter((l) => l.isFullLimb).length;
    const hasCyberSmartlink = rawAugList.some((a) => /smartlink/i.test(String(a?.name || a?.id || "")));
    const hasGearSmartlink = (Array.isArray(c.gear) ? c.gear : []).some((g) => {
      if (/smartlink/i.test(String(g?.name || g?.id || ""))) return true;
      return Array.isArray(g?.children) && g.children.some((ch) => /smartlink/i.test(String(ch?.name || ch?.id || "")));
    });
    const boundInstances = buildBoundInstances(c, v2Augs, v2Qualities, limbSummaries, preMmvData.swarmCount);

    const prePrioAlloc = resolvePriorityAllocations(v2Priorities, metaLower, magicType, levelKey);
    const preBaseNuyen = prePrioAlloc.allocations?.resourcesNuyen ?? (PRIORITY_TABLE.resources[levelKey]?.[v2Priorities.resources] || 0);
    const preNuyenBudget = preBaseNuyen + (karmaToNuyenSpent * 2000);
    const totalLifestyleCostPct = Number(qualityMods.lifestyleCostPct || 0) + Number(metaInfo.lifestyleCostPct || 0);
    let preExtraLifestyleNuyen = 0;
    if (totalLifestyleCostPct !== 0 && Array.isArray(preArmoryData.lifestylesDetails)) {
      const mult = Math.max(0, 1 + totalLifestyleCostPct / 100);
      for (const lf of preArmoryData.lifestylesDetails) {
        const oldMonthly = Number(lf.monthlyCost || 0);
        const newMonthly = Math.round(oldMonthly * mult);
        const months = Math.max(1, Number(lf.months || 1));
        preExtraLifestyleNuyen += (newMonthly - oldMonthly) * months;
      }
    }
    const preNuyenSpent = augNuyenSpent + preArmoryData.gearNuyenSpent + preExtraLifestyleNuyen + preMmvData.extraNuyenSpent;
    const preContactAvail = preChaVal * (gameplayCaps.contactMultiplier || 3);
    const preContactOverflowKarma = Math.max(0, preArmoryData.contactPointsSpent - preContactAvail);
    const preKarmaBudget = creationMethod === "life_modules"
      ? 750
      : ((creationMethod === "point_buy" || creationMethod === "karma_buy") ? 800 : (gameplayCaps.startingKarma ?? 25));
    const preKarmaSpent = karmaToNuyenSpent
      + attrKarmaCostTotal
      + posQualityKarma
      + martialArtsKarma
      + skillsData.skillKarmaCostTotal
      + preContactOverflowKarma
      + preMmvData.magicKarmaCost
      + lifeModData.totalKarmaCost
      - effectiveNegGrant;

    // Restricted Gear (Run Faster s. 149): varje rang tillåter 1 föremål upp till Availability 24 vid chargen (max 3 ranger)
    const rgQualities = v2Qualities.filter((q) => /restricted\s*gear/i.test(String(q.name || "")));
    const restrictedGearSlots = Math.min(3, rgQualities.reduce((sum, q) => sum + Math.max(1, Number(q.rating || 1)), 0));
    const chargenAvailCap = Number(gameplayCaps.maxAvailability ?? 12);
    const restrictedGearItemIds = [];
    if (!isCareer && restrictedGearSlots > 0) {
      const seenRgIds = new Set();
      const rgCandidates = [
        ...v2Augs,
        ...v2Limbs,
        ...preArmoryData.v2Weapons,
        ...preArmoryData.v2Armors,
        ...(Array.isArray(c.gear) ? c.gear : []),
        ...preMmvData.v2Vehicles
      ];
      for (const it of rgCandidates) {
        if (!it || typeof it !== "object") continue;
        const av = Number(it.availability);
        const itemId = it.id ?? it.name;
        if (!itemId || seenRgIds.has(itemId)) continue;
        if (Number.isFinite(av) && av > chargenAvailCap && av <= 24) {
          seenRgIds.add(itemId);
          restrictedGearItemIds.push(itemId);
          if (restrictedGearItemIds.length >= restrictedGearSlots) break;
        }
      }
    }

    const hasDni = magicType === "technomancer"
      || rawAugList.some((a) => /datajack|control\s*rig|cyberjack|simrig/i.test(String(a?.name || a?.id || "")))
      || (Array.isArray(c.gear) && c.gear.some((g) => /trodes|datajack/i.test(String(g?.name || g?.id || ""))))
      || Boolean(c.cyberdeck?.name);
    const hasOrthoskin = v2Augs.some((a) => /orthoskin/i.test(String(a?.name || a?.id || "")));
    const parsedHeightCm = typeof c.heightCm === "number" && Number.isFinite(c.heightCm) && c.heightCm > 0
      ? c.heightCm
      : undefined;
    const partialLimbCount = limbSummaries.filter((l) => !l.isFullLimb).length;
    const cyberlimbSummary = {
      fullLimbCount: fullCyberArmLegCount,
      partialLimbCount
    };
    const buildCyberlimbBody = () => {
      if (limbSummaries.length === 0) return { hasCyberlimb: false };
      const slots = {
        hasCyberlimb: true,
        armLeftAgi: preAgiVal,
        armRightAgi: preAgiVal,
        legLeftAgi: preAgiVal,
        legRightAgi: preAgiVal,
        torsoAgi: preAgiVal,
        skullAgi: preAgiVal
      };
      const unassignedArms = [];
      const unassignedLegs = [];
      for (const l of limbSummaries) {
        const loc = String(l.location || l.name || "").toLowerCase();
        const agi = Number(l.agi || preAgiVal);
        if (/left.*arm|arm.*left/.test(loc)) slots.armLeftAgi = agi;
        else if (/right.*arm|arm.*right/.test(loc)) slots.armRightAgi = agi;
        else if (/left.*leg|leg.*left/.test(loc)) slots.legLeftAgi = agi;
        else if (/right.*leg|leg.*right/.test(loc)) slots.legRightAgi = agi;
        else if (/torso/.test(loc)) slots.torsoAgi = agi;
        else if (/skull|head/.test(loc)) slots.skullAgi = agi;
        else if (/arm|hand/.test(loc)) unassignedArms.push(agi);
        else if (/leg|foot/.test(loc)) unassignedLegs.push(agi);
      }
      if (unassignedArms.length >= 1) slots.armLeftAgi = unassignedArms[0];
      if (unassignedArms.length >= 2) slots.armRightAgi = unassignedArms[1];
      if (unassignedLegs.length >= 1) slots.legLeftAgi = unassignedLegs[0];
      if (unassignedLegs.length >= 2) slots.legRightAgi = unassignedLegs[1];
      return slots;
    };
    const cyberlimbBody = buildCyberlimbBody();

    const preEquippedArmors = (Array.isArray(c.armors) ? c.armors : (Array.isArray(c.armor) ? c.armor : []))
      .filter((ar) => ar && typeof ar === "object" && ar.equipped !== false);
    let preBaseArmor = 0;
    let preAccArmor = 0;
    for (const ar of preEquippedArmors) {
      const arDef = (registry && registry.isReady && typeof registry.getByName === "function")
        ? registry.getByName("armor", "armors", ar.name || ar.id)
        : null;
      const rawRating = String(ar.armorRating ?? arDef?.armor ?? "0").trim();
      const isAcc = rawRating.startsWith("+") || /helmet|shield|forearm|ppp|gel pack/i.test(String(ar.name || ""));
      const num = Math.max(0, parseInt(rawRating.replace(/^\+/, ""), 10) || 0);
      if (isAcc) preAccArmor += num;
      else preBaseArmor = Math.max(preBaseArmor, num);
    }
    const preLimbArmor = limbSummaries.reduce((sum, l) => sum + Number(l.armorBonus || 0), 0);
    const v2ArmorWithFacts = [...preArmoryData.v2Armors];
    v2ArmorWithFacts.wornRating = preBaseArmor;
    v2ArmorWithFacts.accessoryBonus = preAccArmor;
    v2ArmorWithFacts.cyberlimbArmorBonus = preLimbArmor;

    const runnerState = {
      activeMode: c.activeMode || "physical",
      character: {
        name: c.name || "Runner",
        metatype: metaLower,
        isAi: isAI,
        entityType: isAI ? "ai" : undefined,
        magicType: magicType,
        mode: isCareer ? "career" : "chargen",
        lifecycleMode: isCareer ? "career" : "chargen",
        chargen: { active: !isCareer },
        awakened: /magician|adept|mystic|aspected/i.test(talentLower),
        emerged: magicType === "technomancer",
        hasSmartlink: hasCyberSmartlink || hasGearSmartlink,
        smartlinkType: hasCyberSmartlink ? "cyberware" : (hasGearSmartlink ? "gear" : "none"),
        hasDni,
        hasOrthoskin,
        heightCm: parsedHeightCm,
        reputation: {
          totalKarmaEarned: Number(careerData.totalEarnedKarma || c.careerKarmaEarned || 0),
          streetCred: Number(careerData.reputation?.streetCred || 0),
          notoriety: Number(careerData.reputation?.notoriety || 0),
          publicAwareness: Number(careerData.reputation?.publicAwareness || 0)
        },
        cyberlimbSummary,
        cyberlimbBody,
        cfSlice4: c.cfSlice4 || undefined,
        essence: { baseScaled: isAI ? 0 : (typeof c.essenceBase === "number" && Number.isFinite(c.essenceBase) ? Math.round(c.essenceBase * 10000) : 60000) },
        essenceHole: essenceHoleScaled,
        priorities: v2Priorities,
        creation: {
          method: creationMethod,
          gameplayLevel: levelKey,
          magicType: magicType,
          priorities: v2Priorities,
          karmaToNuyenSpent: karmaToNuyenSpent,
          positiveQualitiesKarma: posQualityKarma,
          negativeQualitiesKarma: negQualityKarma,
          attributePointsSpent: attrPointsSpent,
          specialAttributePointsSpent: specialAttrPointsSpent,
          skillPointsSpent: skillsData.skillPointsSpent,
          skillGroupPointsSpent: skillsData.skillGroupPointsSpent,
          karmaSpent: preKarmaSpent,
          karmaBudget: preKarmaBudget,
          nuyenSpent: preNuyenSpent,
          nuyenBudget: preNuyenBudget,
          karmaCarryover: typeof c.karmaCarryover === "number"
            ? c.karmaCarryover
            : (c.finalizingChargen ? Math.max(0, preKarmaBudget - preKarmaSpent) : undefined),
          nuyenCarryover: typeof c.nuyenCarryover === "number"
            ? c.nuyenCarryover
            : (c.finalizingChargen ? Math.max(0, preNuyenBudget - preNuyenSpent) : undefined),
          restrictedGearItemIds: restrictedGearItemIds.length > 0 ? restrictedGearItemIds : undefined
        },
        qualities: v2Qualities,
        martialArts: v2MartialArts,
        attributes: v2Attributes,
        augmentations: v2Augs,
        cyberlimbs: v2Limbs,
        weapons: preArmoryData.v2Weapons,
        armor: v2ArmorWithFacts,
        gear: Array.isArray(c.gear) ? c.gear : [],
        contacts: Array.isArray(c.contacts) ? c.contacts : [],
        drones: preMmvData.v2Drones,
        lifestyle: preArmoryData.lifestylesDetails[0] || c.lifestyle || null,
        activeDrugs: (Array.isArray(c.drugs) ? c.drugs : []).filter((d) => d && d.active),
        infectedForm: c.infectedForm || null,
        surge: c.surge || null,
        critter: c.critter || null,
        drake: c.drake || null,
        cfd: c.cfd || null,
        biotech: c.biotech || null,
        combat: c.combat || null,
        extractionContext: c.extractionContext || null,
        factionReputation: c.factionReputation || null,
        socialManeuvers: c.socialManeuvers || null,
        skills: skillsData.v2Skills,
        adeptPowers: preMmvData.v2AdeptPowers,
        foci: preMmvData.v2Foci,
        matrixDevices: preMmvData.v2MatrixDevices,
        vehicles: preMmvData.v2Vehicles,
        boundInstances: boundInstances,
        rigging: {
          controlRigRating: preMmvData.rawControlRigRating
        },
        magic: {
          initiateGrade: preMmvData.magicObj.initiateGrade,
          tradition: String(c.tradition || "Hermetic").trim().toLowerCase(),
          sustainedSpellsCount: Math.max(0, Number(c.sustainedSpellsCount || 0)),
          adeptPowers: preMmvData.v2AdeptPowers,
          metamagics: preMmvData.magicObj.metamagics
        },
        matrix: {
          submersionGrade: preMmvData.matrixObj.submersionGrade,
          dataProcessing: preMmvData.matrixObj.asdf.dataProc,
          deviceRating: preMmvData.matrixObj.deviceRating,
          streams: c.stream ? [c.stream] : [],
          echoes: preMmvData.matrixObj.echoes,
          tacApps: Array.isArray(c.tacApps) ? c.tacApps : [],
          commlinkDongles: preMmvData.commlinkDongles
        },
        condition: {
          physicalDamage: Number(c.damage?.physical || 0),
          stunDamage: Number(c.damage?.stun || 0)
        },
        vitality: {
          physicalDamage: Number(c.damage?.physical || 0),
          stunDamage: Number(c.damage?.stun || 0),
          overflowBonus: Number(c.overflowBonus || 0) + qualityMods.monitors.overflow + domainMods.monitors.overflow
        },
        genetech: {
          adapsin: {
            present: Boolean(rawAdapsin),
            installOrder: adapsinOrder
          }
        },
        initiativeAugs: {
          wiredReflexes: {
            rating: wiredAug?.rating || 0,
            wireless: Boolean(wiredAug?.wireless)
          },
          reactionEnhancers: {
            rating: reactAug?.rating || 0,
            wireless: Boolean(reactAug?.wireless)
          },
          synapticBooster: {
            rating: synapAug?.rating || 0,
            wireless: Boolean(synapAug?.wireless)
          },
          externalDiceBonus: Number(c.initiativeExternalDiceBonus || 0) + qualityMods.initiativeDice + domainMods.initiativeDice
        },
        chromeFlesh: {
          moveByWireRating: mbwAug?.rating || 0,
          hasBoostedReflexes: Boolean(boostedAug),
          gammaGradeActive: v2Augs.some((a) => /gamma/i.test(String(a.grade || ""))),
          smartArticulationMode: c.smartArticulationMode || "none"
        },
        cfSlice2: {
          hasSynapticAcceleration: Boolean(synAccelAug),
          nanohiveRating: nanohiveAug?.rating || 0
        },
        cfSlice3: {
          hasRedliner: hasRedlinerQual,
          fullCyberArmLegCount: fullCyberArmLegCount,
          streetCred: careerData.reputation.streetCred,
          hasQuasimodo: v2Qualities.some((q) => /quasimodo/i.test(String(q.name || ""))),
          hasBetterFeared: v2Qualities.some((q) => /better to be feared/i.test(String(q.name || ""))),
          hasSuperhumanPsychosis: v2Qualities.some((q) => /superhuman psychosis/i.test(String(q.name || "")))
        }
      }
    };

    const v2Sheet = engine.compute(runnerState);
    const anchors = v2Sheet.anchors || {};
    const prioAlloc = resolvePriorityAllocations(v2Priorities, metaLower, magicType, levelKey);
    const budgetCheck = validateCharacterBudgets(runnerState, v2Sheet);

    const wholeEssLost = anchors["ANC.ESS.WHOLE_POINTS_LOST"]?.status === "ok"
      ? Number(anchors["ANC.ESS.WHOLE_POINTS_LOST"].value || 0)
      : 0;

    const initGrade = Math.max(0, Number(c.initiateGrade || 0));
    const subGrade = Math.max(0, Number(c.submersionGrade || 0));

    const tdAnchor = anchors["ANC.CF.BIO.TRAUMA_DAMPER.WOUND_MOD_REDUCTION"];
    const traumaDamperRating = tdAnchor?.status === "ok" && typeof tdAnchor.value === "number"
      ? tdAnchor.value
      : (traumaEntry ? Math.max(1, traumaEntry.rating || 1) : 0);
    const ignoreInjAnchor = anchors["ANC.VITALITY.IGNORE_ALL_INJURY_MODIFIERS"];
    const painEditorActive = painOverride !== null
      ? Boolean(painOverride && hasPainEditor)
      : (hasPainEditor || (ignoreInjAnchor?.status === "ok" && Boolean(ignoreInjAnchor.value)));
    const hasAnyBio = hasBiomonitor || hasPainEditor || hasAdrenalinePump || hasWoundMasker || traumaDamperRating > 0;

    const attrs = {};
    let maxedNaturalCount = 0;

    for (const [k, v2Key] of Object.entries(ATTR_MAP)) {
      const qMod = qualityAttrMods[k] || { min: 0, max: 0, val: 0 };
      if (k === "EDG") {
        const range = metaTable.edge || [1, 6];
        const env = anchors["ANC.ATTR.EDG.CURRENT"];
        const val = env?.status === "ok" && typeof env.value === "number"
          ? env.value
          : v2Attributes.edge.natural;
        const edgMin = Math.max(1, range[0] + qMod.min);
        const edgMax = Math.max(edgMin, range[1] + qMod.max);
        attrs.EDG = {
          min: edgMin,
          max: edgMax,
          spent: Number(c.specSpent?.EDG || 0),
          karmaSpentRanks: Number(c.specKarmaSpent?.EDG || 0),
          lifeModFree: Number(lifeModData.attrBonuses.EDG || 0),
          nat: val,
          aug: qMod.val,
          total: Math.max(0, val + qMod.val)
        };
      } else if (k === "MAG") {
        const env = anchors["ANC.MAGIC.CURRENT"];
        const initMaxEnv = anchors["ANC.MAGIC.INITIATION.MAGIC_NATURAL_MAX"];
        const purchased = v2Attributes.magic.purchased;
        const val = env?.status === "ok" && typeof env.value === "number"
          ? Math.max(0, env.value)
          : Math.max(0, purchased - wholeEssLost);
        const natMagMax = (initMaxEnv?.status === "ok" && typeof initMaxEnv.value === "number"
          ? initMaxEnv.value
          : (6 + initGrade)) + qMod.max;
        const magMax = prioBaseMag > 0 ? Math.max(0, natMagMax - wholeEssLost) : 0;
        attrs.MAG = {
          min: 0,
          max: magMax,
          spent: Number(c.specSpent?.MAG || 0),
          karmaSpentRanks: Number(c.specKarmaSpent?.MAG || 0),
          lifeModFree: 0,
          nat: val,
          aug: qMod.val,
          total: Math.max(0, val + qMod.val)
        };
      } else if (k === "RES") {
        const env = anchors["ANC.MATRIX.RESONANCE.CURRENT"];
        const subMaxEnv = anchors["ANC.MATRIX.SUBMERSION.RESONANCE_NATURAL_MAX"];
        const err14MaxEnv = anchors["ANC.ERR14.MATRIX.RESONANCE_MAX_AFTER_ESS_LOSS"];
        const purchased = v2Attributes.resonance.purchased;
        const val = env?.status === "ok" && typeof env.value === "number"
          ? Math.max(0, env.value)
          : (purchased > 0 ? Math.max(0, purchased - wholeEssLost) : 0);
        const natResMax = (subMaxEnv?.status === "ok" && typeof subMaxEnv.value === "number"
          ? subMaxEnv.value
          : (6 + subGrade)) + qMod.max;
        const resMax = prioBaseRes > 0
          ? (err14MaxEnv?.status === "ok" && typeof err14MaxEnv.value === "number" && err14MaxEnv.value > 0
            ? Math.max(0, err14MaxEnv.value + qMod.max)
            : Math.max(0, natResMax - wholeEssLost))
          : 0;
        attrs.RES = {
          min: 0,
          max: resMax,
          spent: Number(c.specSpent?.RES || 0),
          karmaSpentRanks: Number(c.specKarmaSpent?.RES || 0),
          lifeModFree: 0,
          nat: val,
          aug: qMod.val,
          total: Math.max(0, val + qMod.val)
        };
      } else {
        const range = metaTable[v2Key] || [1, 6];
        const natEnv = anchors[`ANC.ATTR.${k}.NATURAL`];
        const maxEnv = anchors[`ANC.ATTR.${k}.NATURAL_MAX`];
        const augEnv = anchors[`ANC.ATTR.AUG_BONUS.${k}`];
        const effEnv = anchors[`ANC.ATTR.${k}.EFFECTIVE`];

        const attrMin = Math.max(1, range[0] + qMod.min);
        const natVal = natEnv?.status === "ok" && typeof natEnv.value === "number"
          ? natEnv.value
          : v2Attributes[v2Key].natural;
        const baseMaxVal = maxEnv?.status === "ok" && typeof maxEnv.value === "number"
          ? maxEnv.value
          : range[1];
        const maxVal = Math.max(attrMin, baseMaxVal + qMod.max);
        const baseAugVal = augEnv?.status === "ok" && typeof augEnv.value === "number"
          ? augEnv.value
          : (k === "REA" ? 0 : (qMod.val + Number(domainMods.attrAug[k] || 0)));
        // rule_graph/rules/attributes.json läser attributes.<k>.augBonus för alla utom REA;
        // för REA kombineras externa bonusar (Improved Reflexes, Adrenaline Pump, droger) med +4-tak här.
        const extraReaAug = k === "REA" ? (qMod.val + Number(domainMods.attrAug.REA || 0)) : 0;
        const augVal = Math.min(4, baseAugVal + extraReaAug);
        const reaDeltaApplied = k === "REA" ? (augVal - baseAugVal) : 0;
        const totalVal = Math.max(1, effEnv?.status === "ok" && typeof effEnv.value === "number"
          ? effEnv.value + reaDeltaApplied
          : natVal + augVal);

        if (natVal >= maxVal) maxedNaturalCount += 1;

        attrs[k] = {
          min: attrMin,
          max: maxVal,
          spent: Number(c.attrSpent?.[k] || 0),
          karmaSpentRanks: Number(c.attrKarmaSpent?.[k] || 0),
          lifeModFree: Number(lifeModData.attrBonuses[k] || 0),
          nat: natVal,
          aug: augVal,
          total: totalVal
        };
      }
    }

    const depSpent = Number(c.specSpent?.DEP || 0);
    const depKarma = Number(c.specKarmaSpent?.DEP || 0);
    const depTotal = isAI ? 1 + depSpent + depKarma : 0;
    attrs.DEP = {
      min: isAI ? 1 : 0,
      max: isAI ? 6 : 0,
      spent: depSpent,
      karmaSpentRanks: depKarma,
      lifeModFree: 0,
      nat: depTotal,
      aug: 0,
      total: depTotal
    };

    const physEnv = anchors["ANC.VITALITY.PHYSICAL.MAX"];
    const stunEnv = anchors["ANC.VITALITY.STUN.MAX"];
    const overEnv = anchors["ANC.VITALITY.OVERFLOW.MAX"];
    const physMax = isAI ? 0 : (physEnv?.status === "ok" && typeof physEnv.value === "number" ? physEnv.value + qualityMods.monitors.physical + domainMods.monitors.physical : null);
    const stunMax = isAI ? 0 : (stunEnv?.status === "ok" && typeof stunEnv.value === "number" ? stunEnv.value + qualityMods.monitors.stun + domainMods.monitors.stun : null);
    const overMax = isAI ? 0 : (overEnv?.status === "ok" && typeof overEnv.value === "number" ? overEnv.value : null);

    const rawWoundPen = anchors["ANC.VITALITY.WOUND.PENALTY"]?.status === "ok" && typeof anchors["ANC.VITALITY.WOUND.PENALTY"].value === "number"
      ? anchors["ANC.VITALITY.WOUND.PENALTY"].value
      : 0;
    const woundPen = (painEditorActive || adrenalinePumpActive) ? 0 : rawWoundPen;

    // Armor & Encumbrance (SR5 Core s. 169: -1 på AGI och REA per 2 hela poäng över STR)
    const equippedArmors = (Array.isArray(c.armors) ? c.armors : (Array.isArray(c.armor) ? c.armor : []))
      .filter((ar) => ar && typeof ar === "object" && ar.equipped !== false);
    let calcBaseArmor = 0;
    let calcAccArmor = 0;
    for (const ar of equippedArmors) {
      const arDef = (registry && registry.isReady && typeof registry.getByName === "function")
        ? registry.getByName("armor", "armors", ar.name || ar.id)
        : null;
      const rawRating = String(ar.armorRating ?? arDef?.armor ?? "0").trim();
      const isAcc = rawRating.startsWith("+") || /helmet|shield|forearm|ppp|gel pack/i.test(String(ar.name || ""));
      const num = Math.max(0, parseInt(rawRating.replace(/^\+/, ""), 10) || 0);
      if (isAcc) calcAccArmor += num;
      else calcBaseArmor = Math.max(calcBaseArmor, num);
    }
    const totalLimbArmor = limbSummaries.reduce((sum, l) => sum + Number(l.armorBonus || 0), 0);
    const metatypeArmorBonus = Number(metaInfo.armorBonus || 0);
    const accArmorEnv = anchors["ANC.GEAR.ARMOR.ACCESSORY_ARMOR_BONUS"];
    const accArmor = accArmorEnv?.status === "ok" && typeof accArmorEnv.value === "number" && accArmorEnv.value > 0
      ? accArmorEnv.value
      : calcAccArmor;
    const stackedArmorVal = anchors["ANC.ARMOR.STACKED_EFFECTIVE"]?.status === "ok" && typeof anchors["ANC.ARMOR.STACKED_EFFECTIVE"].value === "number"
      ? anchors["ANC.ARMOR.STACKED_EFFECTIVE"].value
      : null;
    const effArmorVal = anchors["ANC.ARMOR.EFFECTIVE"]?.status === "ok" && typeof anchors["ANC.ARMOR.EFFECTIVE"].value === "number"
      ? anchors["ANC.ARMOR.EFFECTIVE"].value
      : null;
    const v2ArmorBase = (stackedArmorVal !== null || effArmorVal !== null)
      ? Math.max(stackedArmorVal ?? 0, effArmorVal ?? 0)
      : (calcBaseArmor + accArmor);
    // ANC.ARMOR.STACKED_EFFECTIVE inkluderar redan cyberlimbArmorBonus — undvik dubbelräkning
    const limbArmorAdd = stackedArmorVal !== null ? 0 : totalLimbArmor;
    const extraArmorBonus = qualityMods.armor + domainMods.armor + limbArmorAdd + metatypeArmorBonus;
    const armorTot = v2ArmorBase + extraArmorBonus;
    const encEnv = anchors["ANC.ARMOR.ENCUMBRANCE.PENALTY"];
    const calcEncPenalty = accArmor > attrs.STR.total ? -Math.floor((accArmor - attrs.STR.total) / 2) : 0;
    const armorEncPenalty = encEnv?.status === "ok" && typeof encEnv.value === "number" && encEnv.value < 0
      ? encEnv.value
      : calcEncPenalty;

    if (armorEncPenalty < 0) {
      attrs.AGI.total = Math.max(1, attrs.AGI.total + armorEncPenalty);
      attrs.REA.total = Math.max(1, attrs.REA.total + armorEncPenalty);
      attrs.AGI.encumbrancePenalty = armorEncPenalty;
      attrs.REA.encumbrancePenalty = armorEncPenalty;
    }

    const reaPostDelta = (anchors["ANC.ATTR.REA.EFFECTIVE"]?.status === "ok" && typeof anchors["ANC.ATTR.REA.EFFECTIVE"].value === "number")
      ? (attrs.REA.total - anchors["ANC.ATTR.REA.EFFECTIVE"].value)
      : 0;
    const physLim = (reaPostDelta === 0 && anchors["ANC.DERIVED.LIMIT.PHYSICAL"]?.status === "ok"
      ? anchors["ANC.DERIVED.LIMIT.PHYSICAL"].value
      : Math.ceil((attrs.STR.total * 2 + attrs.BOD.total + attrs.REA.total) / 3)) + qualityMods.limits.physical + domainMods.limits.physical;
    const mentLim = (anchors["ANC.DERIVED.LIMIT.MENTAL"]?.status === "ok" ? anchors["ANC.DERIVED.LIMIT.MENTAL"].value : Math.ceil((attrs.LOG.total * 2 + attrs.INT.total + attrs.WIL.total) / 3)) + qualityMods.limits.mental + domainMods.limits.mental;
    const socLim = (anchors["ANC.DERIVED.LIMIT.SOCIAL"]?.status === "ok" ? anchors["ANC.DERIVED.LIMIT.SOCIAL"].value : Math.ceil((attrs.CHA.total * 2 + attrs.WIL.total + Math.ceil(isAI ? 0 : 6)) / 3)) + qualityMods.limits.social + domainMods.limits.social;
    const astLim = (anchors["ANC.MAGIC.ASTRAL.LIMIT"]?.status === "ok" ? anchors["ANC.MAGIC.ASTRAL.LIMIT"].value : Math.max(mentLim, socLim)) + qualityMods.limits.astral + domainMods.limits.astral;
    const limitsObj = { Physical: physLim, Mental: mentLim, Social: socLim, Astral: astLim };

    // Domänpooler beräknas efter engine.compute() med slutliga attrs, limits, skillRatings och V2 woundPen (BUG-P1-03 & BUG-P1-04)
    const armoryData = resolveArmoryAndGear(c, attrs, limbSummaries, skillsData.skillRatings, woundPen, registry, {
      qualitySkillBonuses: qualityMods.skillBonuses,
      domainSkillBonuses: domainMods.skillBonuses,
      limits: limitsObj
    });
    const mmvData = resolveMagicMatrixVehicles(
      c,
      magicType,
      selectedSpec,
      attrs.MAG.total,
      attrs.RES.total,
      attrs.WIL.total,
      attrs.LOG.total,
      attrs.INT.total,
      skillsData.skillRatings,
      woundPen,
      registry,
      anchors,
      {
        qualitySkillBonuses: qualityMods.skillBonuses,
        domainSkillBonuses: domainMods.skillBonuses,
        livingPersona: domainMods.livingPersona,
        spellCategory: domainMods.spellCategory,
        spellDicePool: domainMods.spellDicePool,
        spellCategoryDrain: domainMods.spellCategoryDrain,
        spellCategoryDamage: domainMods.spellCategoryDamage,
        fadingResist: domainMods.resistances.fadingResist,
        reaVal: attrs.REA.total,
        agiVal: attrs.AGI.total,
        conflictSelections
      }
    );

    const initBase = (anchors["ANC.DERIVED.INIT.PHYSICAL.BASE"]?.status === "ok" ? anchors["ANC.DERIVED.INIT.PHYSICAL.BASE"].value + reaPostDelta : (attrs.REA.total + attrs.INT.total)) + qualityMods.initiative + domainMods.initiative;
    const rawInitDice = anchors["ANC.DERIVED.INIT.PHYSICAL.DICE"]?.status === "ok" ? anchors["ANC.DERIVED.INIT.PHYSICAL.DICE"].value : (1 + qualityMods.initiativeDice + domainMods.initiativeDice);
    const initDice = c.edgeBlitzActive ? 5 : rawInitDice;
    const astralInitBase = anchors["ANC.DERIVED.INIT.ASTRAL.BASE"]?.status === "ok" ? anchors["ANC.DERIVED.INIT.ASTRAL.BASE"].value : (attrs.INT.total * 2);
    const astralInitDice = anchors["ANC.DERIVED.INIT.ASTRAL.DICE"]?.status === "ok" ? anchors["ANC.DERIVED.INIT.ASTRAL.DICE"].value : 2;
    const arInitBase = anchors["ANC.DERIVED.INIT.MATRIX_AR.BASE"]?.status === "ok" ? anchors["ANC.DERIVED.INIT.MATRIX_AR.BASE"].value + reaPostDelta : initBase;
    const arInitDice = anchors["ANC.DERIVED.INIT.MATRIX_AR.DICE"]?.status === "ok" ? anchors["ANC.DERIVED.INIT.MATRIX_AR.DICE"].value : initDice;
    const coldInitBase = anchors["ANC.DERIVED.INIT.MATRIX_VR_COLD.BASE"]?.status === "ok" ? anchors["ANC.DERIVED.INIT.MATRIX_VR_COLD.BASE"].value : (mmvData.matrixObj.asdf.dataProc + attrs.INT.total);
    const coldInitDice = Math.min(5, (anchors["ANC.DERIVED.INIT.MATRIX_VR_COLD.DICE"]?.status === "ok" ? anchors["ANC.DERIVED.INIT.MATRIX_VR_COLD.DICE"].value : 3) + domainMods.matrixInitDice);
    const hotInitBase = anchors["ANC.DERIVED.INIT.MATRIX_VR_HOT.BASE"]?.status === "ok" ? anchors["ANC.DERIVED.INIT.MATRIX_VR_HOT.BASE"].value : (mmvData.matrixObj.asdf.dataProc + attrs.INT.total);
    const hotInitDice = Math.min(5, (anchors["ANC.DERIVED.INIT.MATRIX_VR_HOT.DICE"]?.status === "ok" ? anchors["ANC.DERIVED.INIT.MATRIX_VR_HOT.DICE"].value : 4) + domainMods.matrixInitDice);

    const liftCarryPool = anchors["ANC.DERIVED.LIFT_CARRY"]?.status === "ok" ? anchors["ANC.DERIVED.LIFT_CARRY"].value : (attrs.BOD.total + attrs.STR.total);
    const liftKg = anchors["ANC.DERIVED.LIFT_WEIGHT_KG"]?.status === "ok" ? anchors["ANC.DERIVED.LIFT_WEIGHT_KG"].value : (attrs.STR.total * 15);
    const carryKg = anchors["ANC.DERIVED.CARRY_WEIGHT_KG"]?.status === "ok" ? anchors["ANC.DERIVED.CARRY_WEIGHT_KG"].value : (attrs.STR.total * 10);
    const liftCarryObj = { pool: liftCarryPool, liftKg, carryKg, display: `${carryKg}kg / ${liftKg}kg` };

    const baseWalkM = anchors["ANC.DERIVED.MOVEMENT.WALK"]?.status === "ok" ? anchors["ANC.DERIVED.MOVEMENT.WALK"].value : (attrs.AGI.total * 2);
    const baseRunM = anchors["ANC.DERIVED.MOVEMENT.RUN"]?.status === "ok" ? anchors["ANC.DERIVED.MOVEMENT.RUN"].value : (attrs.AGI.total * 4);
    const walkM = Math.max(1, Math.round(baseWalkM * (1 + Number(domainMods.walkMultiplierPct || 0) / 100)));
    const runM = Math.max(1, Math.round(baseRunM * (1 + Number(domainMods.runMultiplierPct || 0) / 100)));
    const sprintBonusM = Math.max(1, 2 + Math.round(2 * Number(domainMods.sprintBonus || 0) / 100));

    // Synka augSummaries[].essenceCost mot V2 scoped item-ankare (Conflict #1, Biocompatibility, Adapsin, floor 0.01)
    const scopedEss = v2Sheet?.scoped?.["ANC.ESS.AUGMENTATION.ITEM_COST"] || {};
    for (const aSum of augSummaries) {
      const scopedEntry = scopedEss[aSum.id] || scopedEss[`${aSum.id}__ess`];
      if (scopedEntry?.status === "ok" && typeof scopedEntry.value === "number" && (aSum.essenceCost === null || aSum.essenceCost >= 0)) {
        aSum.essenceCost = Number((scopedEntry.value / 10000).toFixed(4));
      } else if (scopedEntry && scopedEntry.status !== "ok" && (aSum.essenceCost === null || aSum.essenceCost >= 0)) {
        aSum.essenceCost = null;
        aSum.essenceStatus = scopedEntry.status;
      }
    }

    const essEnv = anchors["ANC.ESS.REMAINING"];
    const essenceStatus = isAI ? "ok" : (essEnv?.status || "unknown");
    const essenceRange = (!isAI && essEnv?.provisionalRange)
      ? {
        min: Number((essEnv.provisionalRange.min / 10000).toFixed(4)),
        max: Number((essEnv.provisionalRange.max / 10000).toFixed(4))
      }
      : null;
    const essenceBlockers = !isAI && Array.isArray(essEnv?.blockers) ? essEnv.blockers : [];
    const essNum = isAI
      ? 0
      : (essEnv?.status === "ok" && typeof essEnv.value === "number"
        ? Number((essEnv.value / 10000).toFixed(4))
        : null);
    const essLossEnv = anchors["ANC.ESS.TOTAL_LOSS"];
    const essLostNum = isAI
      ? 0
      : (essLossEnv?.status === "ok" && typeof essLossEnv.value === "number"
        ? Number((essLossEnv.value / 10000).toFixed(4))
        : (typeof essNum === "number" ? Number((6.0 - essNum).toFixed(4)) : null));

    const defBase = anchors["ANC.COMBAT.DEFENSE.BASE"]?.status === "ok"
      ? anchors["ANC.COMBAT.DEFENSE.BASE"].value + reaPostDelta
      : (attrs.REA.total + attrs.INT.total);
    // armorEncPenalty är redan avdragen på attrs.REA.total (och därmed i reaPostDelta)
    const defPool = Math.max(0, defBase + domainMods.dodge + woundPen);
    const dmgResEnv = anchors["ANC.TEST.DAMAGE_RESIST"];
    const v2DmgResBonus = dmgResEnv?.status === "ok" && typeof dmgResEnv.value === "number" ? dmgResEnv.value : 0;
    const soakPool = attrs.BOD.total + armorTot + v2DmgResBonus + domainMods.damageResistance;

    // Derived social/mental & combat contracts (BUG-P1-02)
    const composurePool = (anchors["ANC.DERIVED.COMPOSURE"]?.status === "ok"
      ? anchors["ANC.DERIVED.COMPOSURE"].value
      : (attrs.CHA.total + attrs.WIL.total)) + domainMods.composure;
    const judgeIntentionsPool = (anchors["ANC.DERIVED.JUDGE_INTENTIONS"]?.status === "ok"
      ? anchors["ANC.DERIVED.JUDGE_INTENTIONS"].value
      : (attrs.CHA.total + attrs.INT.total)) + domainMods.judgeIntentions;
    const memoryPool = anchors["ANC.DERIVED.MEMORY"]?.status === "ok"
      ? anchors["ANC.DERIVED.MEMORY"].value
      : (attrs.LOG.total + attrs.WIL.total);
    const surpriseMod = anchors["ANC.COMBAT.SURPRISE.MODIFIER"]?.status === "ok"
      ? anchors["ANC.COMBAT.SURPRISE.MODIFIER"].value
      : 0;
    const hasStrivePerfection = v2Qualities.some((q) => /strive for perfection/i.test(String(q.name || "")));
    const calledShotBasePenalty = anchors["ANC.COMBAT.ATTACK.CALLED_SHOT_PENALTY"]?.status === "ok"
      ? anchors["ANC.COMBAT.ATTACK.CALLED_SHOT_PENALTY"].value
      : (hasStrivePerfection ? -2 : -4);
    const noOffHandPenalty = (anchors["ANC.QUALITIES.OFF_HAND_PENALTY"]?.status === "ok" && anchors["ANC.QUALITIES.OFF_HAND_PENALTY"].value === 0)
      || v2Qualities.some((q) => /ambidextrous/i.test(String(q.name || "")));

    const visionNames = [
      ...metaInfo.racialQualities,
      ...allAugAndGearNames.map((x) => x.name)
    ].join(" | ");
    const visionObj = {
      lowLight: /low[- ]?light/i.test(visionNames),
      thermographic: /thermographic/i.test(visionNames),
      flareComp: /flare\s*comp/i.test(visionNames),
      ultrasound: /ultrasound/i.test(visionNames)
    };

    // Magic & Matrix contract fields (BUG-P1-02)
    const traditionName = c.tradition || "Hermetic";
    const tradKey = String(traditionName).trim().toLowerCase().split(/\s+/)[0];
    const drainAttrKey = TRADITION_DRAIN_ATTR[tradKey] || "LOG";
    const drainResistPool = (anchors["ANC.MAGIC.DRAIN.RESIST_POOL"]?.status === "ok"
      ? anchors["ANC.MAGIC.DRAIN.RESIST_POOL"].value
      : (attrs.WIL.total + (attrs[drainAttrKey]?.total || attrs.LOG.total))) + domainMods.resistances.drainResist;
    mmvData.magicObj.tradition = traditionName;
    mmvData.magicObj.drainResistancePool = Math.max(0, drainResistPool);

    const useLivingPersona = (attrs.RES.total > 0 || isAI) && !c.cyberdeck?.active;
    const deckNrAnchor = anchors["ANC.MATRIX.PROGRAM.NOISE_REDUCTION"];
    const hasSignalScrub = mmvData.matrixObj.programs.some((p) => p.running && /signal\s*scrub/i.test(p.name || ""));
    const deckNoiseReductionBonus = deckNrAnchor?.status === "ok" && typeof deckNrAnchor.value === "number"
      ? deckNrAnchor.value
      : (hasSignalScrub ? 2 : 0);
    mmvData.matrixObj.useLivingPersona = useLivingPersona;
    mmvData.matrixObj.deckNoiseReductionBonus = deckNoiseReductionBonus;

    // Cyberlimbs full summary (SR5 Core s. 456: snitta cyberlemmar ihop med kvarvarande köttlemmar upp till 4)
    const hasCyberlimbs = limbSummaries.length > 0;
    const meatLimbCount = Math.max(0, 4 - limbSummaries.length);
    const totalLimbSlots = limbSummaries.length + meatLimbCount;
    const avgLimbAgi = hasCyberlimbs
      ? Math.round((limbSummaries.reduce((sum, l) => sum + Number(l.agi || 0), 0) + meatLimbCount * attrs.AGI.total) / totalLimbSlots)
      : attrs.AGI.total;
    const avgLimbStr = hasCyberlimbs
      ? Math.round((limbSummaries.reduce((sum, l) => sum + Number(l.str || 0), 0) + meatLimbCount * attrs.STR.total) / totalLimbSlots)
      : attrs.STR.total;
    const redlinerBoxAnchor = anchors["ANC.CF.QUAL.REDLINER.PHYSICAL_BOXES_MOD"];
    const redlinerBoxesPenalty = redlinerBoxAnchor?.status === "ok" && typeof redlinerBoxAnchor.value === "number"
      ? redlinerBoxAnchor.value
      : (hasRedlinerQual ? -Math.floor(fullCyberArmLegCount / 2) : 0);

    // Shapeshifter, Burned Out & Heritage Allowed (BUG-P1-02)
    const isShapeshifter = /shapeshifter|shifter/i.test(String(metaInfo.baseMetatypeName || metaInfo.metatypeName || ""));
    const shapeshifterInfo = {
      isShapeshifter,
      activeForm: (isShapeshifter && c.shapeshifterForm === "animal") ? "animal" : "metahuman",
      animalName: metaInfo.baseMetatypeName || "Animal",
      metahumanName: metaInfo.metatypeName || "Human"
    };
    const burnedOut = (prioBaseMag > 0 && attrs.MAG.total <= 0) || (prioBaseRes > 0 && attrs.RES.total <= 0);
    // Slå upp Run Faster-metatyper (Metasapients som Pixie, Metavariants, Shapeshifters) i database/clean/priorities.json
    const dbHeritage = (() => {
      const reg = typeof globalThis !== "undefined" ? globalThis.SR5Registry : null;
      const rawDbPrios = typeof globalThis !== "undefined" ? globalThis.SR5_MASTER_DB?.domains?.priorities?.priorities : null;
      const prioRows = (Array.isArray(rawDbPrios) && rawDbPrios.length > 0)
        ? rawDbPrios
        : reg?.getCollection?.("priorities", "priorities", true);
      if (!Array.isArray(prioRows) || prioRows.length === 0) return { foundInDb: false, allowed: false, specialAttributePoints: null, karmaCost: 0 };
      const pLetter = String(v2Priorities.metatype || "").trim().toUpperCase();
      const row = prioRows.find((r) => String(r?.category || "").toLowerCase() === "heritage" && String(r?.value || "").toUpperCase() === pLetter);
      if (!row) return { foundInDb: false, allowed: false, specialAttributePoints: null, karmaCost: 0 };
      const rawMetas = row.metatypes?.metatype;
      const metaList = Array.isArray(rawMetas) ? rawMetas : (rawMetas ? [rawMetas] : []);
      const baseLow = String(metaInfo.baseMetatypeName || "").trim().toLowerCase();
      const fullLow = String(metaInfo.metatypeName || "").trim().toLowerCase();
      for (const m of metaList) {
        const mNameLow = String(m?.name || "").trim().toLowerCase();
        if (mNameLow === fullLow) {
          return { foundInDb: true, allowed: true, specialAttributePoints: Number(m.value ?? 0), karmaCost: Number(m.karma ?? 0) };
        }
        if (mNameLow === baseLow) {
          const rawVars = m.metavariants?.metavariant;
          const varList = Array.isArray(rawVars) ? rawVars : (rawVars ? [rawVars] : []);
          if (fullLow && fullLow !== baseLow) {
            const vm = varList.find((v) => String(v?.name || "").trim().toLowerCase() === fullLow);
            if (vm) {
              return { foundInDb: true, allowed: true, specialAttributePoints: Number(vm.value ?? 0), karmaCost: Number(vm.karma ?? 0) };
            }
          }
          return { foundInDb: true, allowed: true, specialAttributePoints: Number(m.value ?? 0), karmaCost: Number(m.karma ?? 0) };
        }
      }
      return { foundInDb: true, allowed: false, specialAttributePoints: null, karmaCost: 0 };
    })();
    const heritageMetatypeAllowed = isAI
      ? true
      : (dbHeritage.foundInDb ? dbHeritage.allowed : !prioAlloc.issues.some((i) => i.code === "PRIORITY_METATYPE_DISALLOWED"));

    const edgePushBonus = c.edgePushActive ? Number(attrs.EDG?.total || 0) : 0;
    if (edgePushBonus > 0) {
      if (Array.isArray(armoryData.computedWeapons)) {
        for (const w of armoryData.computedWeapons) {
          if (typeof w.dicePool === "number") w.dicePool += edgePushBonus;
          if (typeof w.attackPool === "number") w.attackPool += edgePushBonus;
        }
      }
      if (Array.isArray(mmvData.magicObj?.spells)) {
        for (const sp of mmvData.magicObj.spells) {
          if (typeof sp.dicePool === "number") sp.dicePool += edgePushBonus;
        }
      }
      if (Array.isArray(mmvData.matrixObj?.complexForms)) {
        for (const cf of mmvData.matrixObj.complexForms) {
          if (typeof cf.dicePool === "number") cf.dicePool += edgePushBonus;
        }
      }
      if (mmvData.matrixObj?.matrixActions && typeof mmvData.matrixObj.matrixActions === "object") {
        const actionList = Array.isArray(mmvData.matrixObj.matrixActions)
          ? mmvData.matrixObj.matrixActions
          : Object.values(mmvData.matrixObj.matrixActions);
        for (const act of actionList) {
          if (act && typeof act.pool === "number") act.pool += edgePushBonus;
          if (act && typeof act.dicePool === "number") act.dicePool += edgePushBonus;
        }
      }
      if (Array.isArray(mmvData.computedVehicles)) {
        for (const v of mmvData.computedVehicles) {
          if (typeof v.pilotPool === "number") v.pilotPool += edgePushBonus;
          if (typeof v.gunneryPool === "number") v.gunneryPool += edgePushBonus;
          if (typeof v.sensorPool === "number") v.sensorPool += edgePushBonus;
          if (v.activePools && typeof v.activePools === "object") {
            if (typeof v.activePools.pilotPool === "number") v.activePools.pilotPool += edgePushBonus;
            if (typeof v.activePools.gunneryPool === "number") v.activePools.gunneryPool += edgePushBonus;
          }
        }
      }
    }

    const computedSkillsWithPools = skillsData.computedSkills.map((sk) => {
      const attrVal = attrs[sk.attribute]?.total || 0;
      const skLower = String(sk.name || "").trim().toLowerCase();
      const qualSkillBonus = Number(qualityMods.skillBonuses[skLower] || 0) + Number(domainMods.skillBonuses[skLower] || 0);
      const pool = Math.max(0, attrVal + sk.rating + qualSkillBonus + woundPen + edgePushBonus);
      return {
        ...sk,
        qualityBonus: qualSkillBonus,
        pool,
        dicePool: pool,
        limit: c.edgePushActive ? "Ignored" : getLimitForAttr(sk.attribute, limitsObj),
        specPool: sk.spec ? pool + 2 : pool
      };
    });

    if (qualityMods.notoriety !== 0 && careerData.reputation) {
      careerData.reputation.notoriety = Math.max(0, Number(careerData.reputation.notoriety || 0) + qualityMods.notoriety);
    }
    if (totalLifestyleCostPct !== 0 && Array.isArray(armoryData.lifestylesDetails)) {
      const mult = Math.max(0, 1 + totalLifestyleCostPct / 100);
      let extraLifestyleNuyen = 0;
      for (const lf of armoryData.lifestylesDetails) {
        const oldMonthly = Number(lf.monthlyCost || 0);
        const newMonthly = Math.round(oldMonthly * mult);
        const months = Math.max(1, Number(lf.months || 1));
        extraLifestyleNuyen += (newMonthly - oldMonthly) * months;
        lf.monthlyCost = newMonthly;
        lf.totalCost = newMonthly * months;
      }
      armoryData.gearNuyenSpent = Math.max(0, Number(armoryData.gearNuyenSpent || 0) + extraLifestyleNuyen);
    } else if (Array.isArray(armoryData.lifestylesDetails)) {
      for (const lf of armoryData.lifestylesDetails) {
        lf.totalCost = Number(lf.monthlyCost || 0) * Math.max(1, Number(lf.months || 1));
      }
    }

    const defaultSkillPools = {};
    for (const attrKey of Object.keys(attrs)) {
      defaultSkillPools[attrKey] = Math.max(0, (attrs[attrKey]?.total || 0) - 1 + woundPen + edgePushBonus);
    }

    const alloc = prioAlloc.allocations || {};
    const attrAvail = alloc.attributePoints ?? (PRIORITY_TABLE.attributes[v2Priorities.attributes] || 0);
    const specAvail = (dbHeritage.foundInDb && dbHeritage.allowed && dbHeritage.specialAttributePoints !== null)
      ? dbHeritage.specialAttributePoints
      : (alloc.specialAttributePoints ?? 0);
    const skillAvail = alloc.skillPoints ?? (PRIORITY_TABLE.skills[v2Priorities.skills]?.skillPoints || 0);
    const skillGrpAvail = alloc.skillGroupPoints ?? (PRIORITY_TABLE.skills[v2Priorities.skills]?.skillGroupPoints || 0);
    const hasExtraKnowledgeHr = Array.isArray(activeProfile?.houseRules) && activeProfile.houseRules.some(
      (hr) => hr && (hr.houseRuleId === "HR-CAMPAIGN-EXTRA-KNOWLEDGE-MULT" || hr.id === "extraKnowledgeMult")
    );
    const knowledgeAvail = (attrs.LOG.nat + attrs.INT.nat) * (hasExtraKnowledgeHr ? 3 : 2);
    const contactAvail = attrs.CHA.nat * (gameplayCaps.contactMultiplier || 3);
    const contactOverflowKarma = Math.max(0, armoryData.contactPointsSpent - contactAvail);
    const baseNuyen = alloc.resourcesNuyen ?? (PRIORITY_TABLE.resources[levelKey]?.[v2Priorities.resources] || 0);
    const startingNuyen = baseNuyen + (karmaToNuyenSpent * 2000) + (isCareer ? careerData.ledgerNetNuyen : 0);
    const nuyenSpentTotal = augNuyenSpent + armoryData.gearNuyenSpent + mmvData.extraNuyenSpent;
    const baseStartingKarma = creationMethod === "life_modules"
      ? 750
      : ((creationMethod === "point_buy" || creationMethod === "karma_buy") ? 800 : (gameplayCaps.startingKarma ?? 25));
    const startingKarma = Number(c.startingKarma ?? baseStartingKarma) + (isCareer ? careerData.totalEarnedKarma : 0);
    const totalKarmaSpent = karmaToNuyenSpent
      + attrKarmaCostTotal
      + posQualityKarma
      + martialArtsKarma
      + skillsData.skillKarmaCostTotal
      + contactOverflowKarma
      + mmvData.magicKarmaCost
      + lifeModData.totalKarmaCost
      - effectiveNegGrant;

    const sheetObj = {
      meta: {
        computeTimeMs: Number((performance.now() - t0).toFixed(2)),
        buildMethod: c.buildMethod || "priority",
        gameplayLevel: c.gameplayLevel || "Standard",
        careerMode: isCareer
      },
      rawState: c,
      isAI: isAI,
      metatypeName: metaInfo.metatypeName,
      baseMetatypeName: metaInfo.baseMetatypeName,
      metavariantOptions: metaInfo.metavariantOptions,
      racialQualities: metaInfo.racialQualities,
      shapeshifterInfo: shapeshifterInfo,
      heritageMetatypeAllowed: heritageMetatypeAllowed,
      burnedOut: burnedOut,
      expandedSubsystems: [],
      controlRigRating: mmvData.controlRigRating,
      talentName: c.selectedTalent || "Mundane",
      availTalents: availTalents,
      talentGrants: talentGrants,
      sumToTenTotal: sumToTenTotal,
      essence: essNum,
      essenceLost: essLostNum,
      attrs,
      derived: {
        initiative: { score: initBase, dice: initDice, display: `${initBase} + ${initDice}d6` },
        initiatives: {
          physical: `${initBase} + ${initDice}d6`,
          astral: `${astralInitBase} + ${astralInitDice}d6`,
          matrixAR: `${arInitBase} + ${arInitDice}d6`,
          matrixCold: `${coldInitBase} + ${coldInitDice}d6`,
          matrixHot: `${hotInitBase} + ${hotInitDice}d6`
        },
        liftCarry: liftCarryObj,
        movement: { walk: walkM, run: runM, sprintBonus: sprintBonusM, replacements: domainMods.movementReplace, display: `${walkM}m / ${runM}m (+${sprintBonusM}m/hit)` },
        edge: {
          current: typeof c.edgeCurrent === "number" ? Math.max(0, Math.min(attrs.EDG.total, c.edgeCurrent)) : attrs.EDG.total,
          max: attrs.EDG.total,
          pushActive: Boolean(c.edgePushActive),
          pushBonus: attrs.EDG.total,
          blitzActive: Boolean(c.edgeBlitzActive)
        },
        limits: limitsObj,
        conditionalLimits: domainMods.limitModifiers,
        recovery: { ...domainMods.recovery },
        elementalArmor: { ...domainMods.elementalArmor },
        resistances: { ...domainMods.resistances },
        unarmed: {
          dvBonus: (anchors["ANC.COMBAT.MELEE.UNARMED_DV"]?.status === "ok" && typeof anchors["ANC.COMBAT.MELEE.UNARMED_DV"].value === "number"
            ? anchors["ANC.COMBAT.MELEE.UNARMED_DV"].value
            : 0) + domainMods.unarmedDv,
          isPhysical: domainMods.unarmedDvPhysical || (anchors["ANC.COMBAT.MELEE.UNARMED_DV"]?.status === "ok" && Number(anchors["ANC.COMBAT.MELEE.UNARMED_DV"].value || 0) > 0),
          apBonus: domainMods.unarmedAp,
          reachBonus: domainMods.unarmedReach
        },
        monitors: { maxPhysical: physMax, maxStun: stunMax, overflow: overMax, unresolved: !isAI && (physMax === null || stunMax === null || overMax === null) },
        essenceStatus,
        essenceRange,
        essenceBlockers,
        woundPenalty: woundPen,
        biomonitor: {
          hasAny: hasAnyBio,
          hasBiomonitor,
          hasPainEditor,
          hasAdrenalinePump,
          hasWoundMasker,
          painEditorActive,
          override: painOverride,
          traumaDamperRating,
          cmThresholdOffset: (
            (anchors["ANC.VITALITY.WOUND.IGNORED_BOXES"]?.status === "ok"
              ? Number(anchors["ANC.VITALITY.WOUND.IGNORED_BOXES"].value || 0)
              : 0) -
            (anchors["ANC.VITALITY.WOUND.STEP"]?.status === "ok" && Number(anchors["ANC.VITALITY.WOUND.STEP"].value || 3) < 3
              ? (3 - Number(anchors["ANC.VITALITY.WOUND.STEP"].value || 3))
              : 0)
          ),
          rawWoundPenalty: rawWoundPen
        },
        armor: { total: armorTot, base: calcBaseArmor, accessory: accArmor, encumbrancePenalty: armorEncPenalty },
        defensePool: Math.max(0, defPool),
        fullDefensePool: Math.max(0, defPool + attrs.WIL.total),
        soakPool: Math.max(0, soakPool),
        composure: Math.max(0, composurePool),
        judgeIntentions: Math.max(0, judgeIntentionsPool),
        memory: Math.max(0, memoryPool),
        vision: visionObj,
        calledShotBasePenalty,
        noOffHandPenalty,
        surpriseMod
      },
      budgets: {
        attrPoints: { available: attrAvail, spent: attrPointsSpent, remaining: attrAvail - attrPointsSpent },
        specialPoints: { available: specAvail, spent: specialAttrPointsSpent, remaining: specAvail - specialAttrPointsSpent },
        skillPoints: { available: skillAvail, spent: skillsData.skillPointsSpent, remaining: skillAvail - skillsData.skillPointsSpent },
        skillGroupPoints: { available: skillGrpAvail, spent: skillsData.skillGroupPointsSpent, remaining: skillGrpAvail - skillsData.skillGroupPointsSpent },
        knowledgePoints: { available: knowledgeAvail, spent: skillsData.knowledgePointsSpent, remaining: knowledgeAvail - skillsData.knowledgePointsSpent },
        contactPoints: { available: contactAvail, spent: armoryData.contactPointsSpent, remaining: contactAvail - armoryData.contactPointsSpent },
        nuyen: { starting: startingNuyen, spent: nuyenSpentTotal, remaining: startingNuyen - nuyenSpentTotal },
        karma: {
          startingKarma: startingKarma,
          remainingKarma: startingKarma - totalKarmaSpent,
          spent: totalKarmaSpent,
          totalSpent: totalKarmaSpent,
          lifeModulesKarma: lifeModData.totalKarmaCost,
          posQualityKarma: posQualityKarma,
          negQualityKarma: negQualityKarma,
          effectiveNegGrant: effectiveNegGrant,
          contactOverflowKarma: contactOverflowKarma
        },
        maxedNaturalCount: maxedNaturalCount
      },
      skillRatings: skillsData.skillRatings,
      computedWeapons: armoryData.computedWeapons,
      computedSkills: computedSkillsWithPools,
      defaultSkillPools: defaultSkillPools,
      computedAugmentations: augSummaries,
      computedVehicles: mmvData.computedVehicles,
      lifestylesDetails: armoryData.lifestylesDetails,
      lifestyleDetails: armoryData.lifestylesDetails[0] || null,
      lifeModulesResolved: lifeModData.resolvedModules,
      lifeModules: {
        resolvedModules: lifeModData.resolvedModules,
        nuyenBonus: lifeModData.nuyenBonus,
        skillGroupBonuses: lifeModData.skillGroupBonuses,
        grantedQualities: lifeModData.grantedQualities,
        grantedContacts: lifeModData.grantedContacts,
        grantedSpecializations: lifeModData.grantedSpecializations,
        freeNegativeQualities: lifeModData.freeNegativeQualities,
        freePositiveQualities: lifeModData.freePositiveQualities
      },
      freeGrantedQualities: freeGrantedQualities,
      magic: mmvData.magicObj,
      matrix: mmvData.matrixObj,
      cyberlimbs: {
        limbs: limbSummaries,
        hasCyberlimbs,
        averagedAgi: avgLimbAgi,
        averagedStr: avgLimbStr,
        totalLimbArmor,
        redlinerBoxesPenalty
      },
      reputation: careerData.reputation,
      legality: (() => {
        const errors = budgetCheck.issues
          .filter((i) => i.severity === "error")
          .filter((i) => !(i.code === "PRIORITY_METATYPE_DISALLOWED" && heritageMetatypeAllowed))
          .map((i) => `[${i.code}] ${formatLegalityIssueEn(i)}`);
        if (missingMetatype) {
          errors.unshift("[MISSING_CREATION_FACT] Missing required character fact: metatype.");
        }
        // Validera disablequality / skilldisable / skillgroupdisable (4D)
        if (domainMods.disabledQualities.length > 0) {
          const disabledSet = new Set(domainMods.disabledQualities.map((s) => s.toLowerCase()));
          for (const q of v2Qualities) {
            const qn = String(q?.name || "").trim();
            const qid = String(q?.id || "").trim();
            if (disabledSet.has(qn.toLowerCase()) || (qid && disabledSet.has(qid.toLowerCase()))) {
              errors.push(`[DISABLED_QUALITY] Quality "${qn}" is disabled by another augmentation or quality.`);
            }
          }
        }
        if (domainMods.disabledSkills.length > 0) {
          const disabledSk = new Set(domainMods.disabledSkills.map((s) => s.toLowerCase()));
          for (const [skName, skRating] of Object.entries(skillsData.skillRatings || {})) {
            if (Number(skRating || 0) > 0 && disabledSk.has(skName.toLowerCase())) {
              errors.push(`[DISABLED_SKILL] Skill "${skName}" is disabled by an active quality or augmentation.`);
            }
          }
        }
        if (domainMods.disabledSkillGroups.length > 0) {
          const disabledSg = new Set(domainMods.disabledSkillGroups.map((s) => s.toLowerCase()));
          const grpObj = c.skillGroups && typeof c.skillGroups === "object" ? c.skillGroups : {};
          for (const [gName, gVal] of Object.entries(grpObj)) {
            if (Number(gVal || 0) > 0 && disabledSg.has(gName.toLowerCase())) {
              errors.push(`[DISABLED_SKILL_GROUP] Skill group "${gName}" is disabled by an active quality.`);
            }
          }
        }
        return {
          isLegal: errors.length === 0,
          errors,
          warnings: budgetCheck.issues.filter((i) => i.severity === "warning").map((i) => `[${i.code}] ${formatLegalityIssueEn(i)}`)
        };
      })(),
      anchors: anchors,
      v2Sheet: v2Sheet,
      v2RunnerState: runnerState,
      v2Engine: engine
    };
    return sheetObj;
  }

  function resolveAction(computedSheet, characterState, actionContext, runOptions = {}) {
    const v2Sheet = computedSheet?.v2Sheet || computedSheet || { anchors: {}, scoped: {} };
    const runnerState = (characterState && characterState.character)
      ? characterState
      : (computedSheet?.v2RunnerState || { activeMode: "physical", character: characterState || {} });
    return engine.resolveAction(v2Sheet, runnerState, actionContext || {}, runOptions);
  }

  return { compute, resolveAction };
}