/**
 * Sixth World Nexus – Komplett engelsk meddelandekatalog för samtliga 217 koder i budget_validator.js.
 * Håller engine/core/budget_validator.js orörd (bevarar Guard 5 verifiedCommit-stämplar) samtidigt som
 * det engelskspråkiga UI:t garanterat aldrig visar svensk text.
 */

const titleCase = (v) =>
  String(v ?? "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

/**
 * Fullständig uppslagstabell för alla valideringskoder i budget_validator.js (217 koder + bakåtkompatibla alias).
 * Varje post är antingen en färdig engelsk sträng eller en funktion (d, raw) => string.
 */
export const LEGALITY_MESSAGES_EN = Object.freeze({
  ADEPT_MARTIAL_ART_OVERLAP: (d) =>
    `Adept power "${d.power ?? "power"}" overlaps and supersedes Martial Arts technique "${d.tech ?? "technique"}" while active (Run & Gun p. 146).`,
  AE_BACKGROUND_COUNT_RANGE:
    "Astral phenomenon rating is outside the valid range: Background Count (-24..24), Void (13..20), Maya Cloud (14..16), Foveae (7..12) (Aetherology p. 28-30).",
  AE_GREMLIN_ASTRAL_MANA_ONLY:
    "A Gremlin in astral form can only use mana-based powers and can only possess/inhabit mechanical objects (Aetherology p. 34).",
  AE_SHIFT_REJECTS_NON_DELTAWARE:
    "The Shift power retains only strictly internal deltaware implants; all other implants are automatically rejected (Aetherology p. 36).",
  AE_SKILL_POWER_FORBIDDEN_GROUPS:
    "The Skill spirit power cannot grant Matrix skills or the Conjuring, Enchanting, or Resonance skill groups (Aetherology p. 36).",
  AE_TRANSFER_ENERGY_INVALID_ATTRIBUTE: (d) =>
    `Transfer Energy can only boost the matching attribute (and metahumans cannot use Force energy); got drained="${d.drained ?? "?"}" -> target="${d.target ?? "?"}" (Aetherology p. 36).`,
  AI_ADVANCED_PROGRAM_RESTRICTION:
    "Advanced Programs are only available to A.I.s and e-ghosts and cannot run on commlinks (Data Trails p. 190).",
  AI_CHARGEN_DEPTH_CAP_EXCEEDED: (d) =>
    `An A.I. can have at most Depth 6 at character creation (got ${d.depth ?? d.aiDepth ?? "?"}) (Data Trails p. 178).`,
  AI_EDGE_EXCEEDS_DEPTH: (d) =>
    `An A.I.'s Edge (${d.edge ?? d.aiEdge ?? "?"}) cannot exceed its Depth (${d.depth ?? d.aiDepth ?? "?"}) (Data Trails p. 178).`,
  AI_FRAGMENTATION_CHARGEN_ESSENCE:
    "An A.I. with Fragmentation at character creation starts with Essence 5 and cannot raise it to 6 during chargen (Data Trails p. 183).",
  AI_LIFE_MODULES_FORBIDDEN:
    "A.I. characters cannot be created with the Life Modules system (Data Trails p. 177).",
  AI_MAGIC_RESONANCE_FORBIDDEN:
    "A.I. characters can never have the Magic or Resonance attributes (Data Trails p. 178).",
  AP_QUALITY_UNIQUE_INSTANCE: (d) =>
    `Assassin's Primer quality "${d.quality ?? d.key ?? "selected"}" can only be taken once (Assassin's Primer p. 22-23).`,
  AP_STRIVE_FOR_PERFECTION_REQUIRES_CALLED_SHOT:
    "Strive for Perfection requires the character to use Called Shots except when laying down Suppressive Fire (Assassin's Primer p. 23).",
  AP_WOUND_IGNORE_LOCKED_AFTER_FAIL:
    "After a failed Willpower test, all wound modifiers apply and Deus Vult! / My Country cannot be used again until the next combat (Assassin's Primer p. 22-23).",
  ATTRIBUTE_BELOW_METATYPE_MIN: (d) =>
    `Attribute "${d.attribute ?? d.attr ?? "?"}" (${d.natural ?? "?"}) is below the metatype minimum (${d.minNat ?? d.min ?? d.minNatural ?? "?"}).`,
  ATTRIBUTE_EXCEEDS_NATURAL_MAX: (d) =>
    `Attribute "${d.attribute ?? d.attr ?? "?"}" (${d.natural ?? "?"}) exceeds the natural maximum (${d.maxNat ?? d.max ?? d.maxNatural ?? "?"}).`,
  AUGMENTATION_BONUS_CAP_EXCEEDED: (d) =>
    `Augmentation bonus on "${d.attribute ?? d.attr ?? "?"}" (+${d.augBonus ?? "?"}) exceeds the SR5 +4 maximum.`,
  BB_AGED_CHARGEN_AND_MAX_DECADES:
    "Aged can only be taken at character creation for 1-3 decades (50-70+) (Bullets & Bandages p. 11).",
  BB_DIAGNOSIS_BIOMONITOR_MEDKIT_INCOMPATIBLE:
    "The Biomonitor (+1) bonus on Diagnosis Tests is not compatible with using a medkit (Bullets & Bandages p. 15).",
  BB_GIFTED_HEALER_ONCE_ONLY:
    "Gifted Healer can only be taken once (Bullets & Bandages p. 11).",
  BB_INFUSION_DRUG_REQUIRES_RAPID_INFUSER:
    "The infusion drugs Cryo and HemoSynth require a Vasotech Rapid Infuser (Bullets & Bandages p. 19, 22).",
  BB_MEDKIT_UPGRADE_MAX_RATING_4_NO_AUTODOC:
    "Only medkits with Rating <= 4 (not autodocs) can be upgraded with +2 Rating (Bullets & Bandages p. 19).",
  BB_PAG_REQUIRES_BIOMONITOR:
    "Pneumatic Anti-Shock Garment (PAG) requires an active Biomonitor connection/subscription (Bullets & Bandages p. 22).",
  BB_PREGNANT_CHARGEN_ONLY:
    "The Pregnant quality can only be selected at character creation for its Karma bonus (Bullets & Bandages p. 12).",
  BB_TRANSMIT_DAMAGE_REQUIRES_KILLING_HANDS:
    "The Adept Power Transmit Damage requires Killing Hands (Bullets & Bandages p. 22).",
  BLOOD_MAGIC_SACRIFICE_REQUIRED:
    "A Blood Magic Athame requires the Sacrifice metamagic (Street Grimoire p. 91).",
  BTB_ELEMENTAL_ATTUNEMENT_PREREQS:
    "Elemental Attunement requires the Adept Powers Killing Hands, Elemental Strike, and Elemental Body (Better Than Bad p. 172).",
  BTB_GREY_MANA_R4_REQUIRES_CHEM_SEAL:
    "Grey Mana Integration Rating 4-6 requires armor with Chemical Seal (Better Than Bad p. 167).",
  BTB_GREY_MANA_TATTOO_MAX_3:
    "Grey Mana Tattoos are only available at Rating 1-3 (Better Than Bad p. 167).",
  BTB_GREYWARE_FORBIDDEN_CATEGORIES:
    "GreyWare applies only to cyberware (Better Than Bad p. 169).",
  BTB_MUNDANE_ONLY_QUALITY:
    "Special Modifications requires a Mundane character and respects its maximum rank limit (Better Than Bad p. 171).",
  BTB_MYSTIC_APTITUDE_INCOMPATIBLE_OR_MAX:
    "Mystic Aptitude has a maximum of Rank 3 and does not stack with Attribute Boost or Supernatural Prowess (Better Than Bad p. 170).",
  BTB_STATE_OF_PURITY_REQUIRES_ESSENCE_6:
    "State of Purity requires full Essence 6.00 (Better Than Bad p. 170).",
  BTB_TECHNOMANCER_PREREQ_QUALITY:
    "Hair Trigger and Hi-Rez require a Technomancer (Resonance > 0) (Better Than Bad p. 171).",
  BURNOUTS_WAY_REQUIREMENT_NOT_MET:
    "The Burnout's Way cannot be selected at character creation and requires having lost at least 2 points of Magic (Street Grimoire p. 201).",
  CA_BUG_PEN_SENSOR_LIMIT_EXCEEDED:
    "Bug Promotional Pen holds at most [2] Capacity and max Rating 2 for sensors (Cutting Aces p. 178).",
  CA_DISHEVELED_FORBIDS_CLOTHING_SOCIAL_BONUS:
    "Disheveled forbids positive social dice or limit bonuses from clothing (Cutting Aces p. 196).",
  CA_FACTION_CONTACT_CONNECTION_ONCE_PER_MONTH:
    "A contact's Connection Rating may be raised via Faction Reputation at most once per month (Cutting Aces p. 208).",
  CA_FACTION_REP_EXPENDITURE_BELOW_ZERO:
    "Faction Reputation cannot be spent if it would reduce the total below 0 (Cutting Aces p. 208).",
  CA_MNEMONIC_VAULT_REQUIRES_MEMORY_PALACE:
    "Mnemonic Vault requires the prerequisite quality Memory Palace (Cutting Aces p. 195).",
  CA_OSMOSIS_LEVEL_EXCEEDED:
    "Adept power Osmosis cannot exceed Level 6 (Cutting Aces p. 198).",
  CA_OSMOSIS_LEVEL_EXCEEDS_MAX:
    "Adept power Osmosis cannot exceed Level 6 (Cutting Aces p. 198).",
  CA_OSMOSIS_REQUIRES_MIMIC:
    "Adept power Osmosis requires the prerequisite power Mimic (Cutting Aces p. 198).",
  CA_PEER_TUTORING_RANK_OUT_OF_RANGE:
    "Peer Tutoring requires a skill rating between 1 and 3 (Cutting Aces p. 201).",
  CA_SAA_RATING_OUT_OF_RANGE:
    "Social Appearance Anxiety cannot exceed Rating 3 (Cutting Aces p. 197).",
  CA_VOIDBLACK_EXTERNAL_MOD_CONFLICT:
    "Voidblack Coating is incompatible with other external armor coatings (Cutting Aces p. 175).",
  CAPACITY_EXCEEDED: (d) =>
    `Item exceeds its available Capacity (${d.used ?? "?"} / ${d.capacity ?? "?"}).`,
  CHARGEN_AVAILABILITY_EXCEEDED: (d, raw) => {
    const m = raw.match(/"([^"]+)"\s*har Availability\s*(\d+).*?(\d+)/i);
    if (m) return `"${m[1]}" has Availability ${m[2]}, which exceeds the chargen cap of ${m[3]}.`;
    return `Item Availability (${d.availability ?? "?"}) exceeds the character creation cap (${d.maxAvailability ?? 12}).`;
  },
  CHARGEN_CONTACT_CAP_EXCEEDED: (d) =>
    `Contact Connection + Loyalty (${d.total ?? "?"}) exceeds the character creation cap (${d.max ?? 7}).`,
  CHARGEN_CONTACT_RATING_OUT_OF_RANGE:
    "Contact Connection/Loyalty rating must be between 1 and 6 at character creation.",
  CHARGEN_DEVICE_RATING_EXCEEDED: (d) =>
    `Item Device Rating (${d.deviceRating ?? "?"}) exceeds the character creation cap (${d.maxDeviceRating ?? 6}).`,
  CHARGEN_KARMA_CARRYOVER_EXCEEDED:
    "Remaining unspent Karma exceeds the 7 Karma carryover limit into play.",
  CHARGEN_KARMA_TO_NUYEN_EXCEEDED:
    "Karma converted to Nuyen exceeds the character creation cap.",
  CHARGEN_MAGICAL_COMPOUND_FORBIDDEN:
    "Starting characters at chargen cannot learn formulas for Magical Compounds (Street Grimoire p. 247).",
  CHARGEN_MARTIAL_ART_STYLE_LIMIT:
    "At character creation, at most 1 Martial Arts style may be chosen (Run & Gun p. 136).",
  CHARGEN_MARTIAL_ART_TECHNIQUE_LIMIT:
    "At character creation, at most 5 Martial Arts techniques may be chosen in total (Run & Gun p. 136).",
  CHARGEN_MULTIPLE_MAX_ATTRIBUTES:
    "At character creation, at most one Physical or Mental attribute may be raised to its natural metatype maximum.",
  CHARGEN_NEGATIVE_QUALITIES_EXCEEDED:
    "Negative Qualities exceed the 25 Karma character creation limit.",
  CHARGEN_NUYEN_CARRYOVER_EXCEEDED:
    "Remaining unspent Nuyen exceeds the 5,000¥ carryover limit into play.",
  CHARGEN_POSITIVE_QUALITIES_EXCEEDED:
    "Positive Qualities exceed the 25 Karma character creation limit.",
  CHARGEN_SKILL_CAP_EXCEEDED:
    "Active skill rating exceeds the character creation cap (6, or 7 with Aptitude).",
  CT_ANTENNA_GRILL_REQUIRES_TUSKS_AND_IMPLANT:
    "Antenna Grill only works on tusks (Ork/Troll) and requires an implanted commlink or cyberdeck (Complete Trog p. 192).",
  CT_DELICATE_FINGERS_TROLL_ONLY:
    "The Delicate Fingers quality is only available to Trolls and Troll metavariants (Complete Trog p. 194).",
  CT_HUMAN_LIFESPAN_CHARGEN_AND_ORK_ONLY:
    "Human Lifespan can only be taken at character creation by Orks (Complete Trog p. 22, 194).",
  CT_ROCKBLOOD_SHIRT_TROLL_ONLY:
    "Rockblood Signature Armored Shirt grants +1 Etiquette/Intimidate only when worn by a Troll (Complete Trog p. 194).",
  CT_TROG_LEADER_NETWORKER_TROG_ONLY:
    "Trog Leader and Trog Networker are only available to Orks and Trolls (including metavariants) (Complete Trog p. 195).",
  CT_TROLL_ROARER_TROLL_ONLY_AND_RATING:
    "Troll Roarer is restricted to Trolls and has Rating 1-12 (Complete Trog p. 194).",
  DEALER_CONNECTION_CAP_EXCEEDED:
    "Dealer Connection can be taken at most 4 times (once per vehicle class) (Rigger 5.0 p. 28).",
  DECAYING_DISSONANCE_TECHNOMANCER_ONLY:
    "The Decaying Dissonance quality can only be selected by Technomancers (Data Trails p. 60).",
  DEVICE_DONGLE_OR_MOD_LIMIT_EXCEEDED:
    "A commlink can use at most 1 dongle at a time (Data Trails p. 78).",
  DRONE_ARMOR_IMMOBILIZED:
    "Drone armor is too heavy and immobilizes the drone (Rigger 5.0 p. 113).",
  DRONE_ATTR_CAP_EXCEEDED:
    "Drone attribute cannot exceed 2x its starting value (Rigger 5.0 p. 112).",
  DRONE_AUTOSOFT_EXCEEDS_PILOT:
    "Drone cannot run a local Autosoft with a Rating higher than its Pilot Rating (Rigger 5.0 p. 116).",
  DRONE_BODY_DOWNGRADE_LIMIT_EXCEEDED:
    "Drone Body cannot be downgraded below half its starting value (Rigger 5.0 p. 113).",
  DRONE_BODY_UPGRADE_FORBIDDEN:
    "Drone Body can never be upgraded (Rigger 5.0 p. 112).",
  DRONE_MOD_POINTS_EXCEEDED:
    "Drone has exceeded its maximum Modification Points (Rigger 5.0 p. 112).",
  DUPLICATE_PRIORITY: (d, raw) => {
    const m = raw.match(/"([A-E])"/);
    return `Priority level "${d.level ?? m?.[1] ?? ""}" is assigned more than once in the Priority system.`;
  },
  ERR_OFF_NO_INITIATE_SUBMERGE_STANDARD_CHARGEN:
    "Characters cannot spend Karma to Initiate or Submerge during standard character creation (allowed in Prime Runner; Official SR5 Errata p. 64, 98).",
  ERR_OFF_NO_USED_COMBINED_GRADE:
    "Used is a standalone augmentation grade and cannot be combined with other grades (Official SR5 Errata p. 451).",
  ERR14_INVALID_REMOVED_AGILITY_SKILLS: (d) =>
    `Skill "${d.skill ?? "unknown"}" was removed by official errata and is not a valid SR5 skill (SR5 Errata p. 90).`,
  ERR14_MAGICAL_SKILLS_AWAKENED_TYPE: (d) =>
    `${titleCase(d.skill ?? "Unknown")} is a Magic skill and requires Adept, Aspected Magician, Magician, or Mystic Adept (current: ${titleCase(d.awakenedType ?? "mundane")}; SR5 Errata p. 142).`,
  ERR14_MONOCLE_CAPACITY_1_TO_4: (d) =>
    `Monocle Capacity must be 1-4 per official errata (got ${d.capacity ?? "?"}; Official SR5 Errata p. 444).`,
  ERR14_MYSTIC_ADEPT_NO_FREE_PP_ON_MAGIC_INC:
    "Mystic Adepts do not receive a free Power Point when raising Magic (Adepts only; Official SR5 Errata p. 279).",
  ERR14_MYSTIC_ADEPT_PP_KARMA_5: (d) =>
    `Mystic Adepts must pay 5 Karma per full Power Point (requires ${d.requiredKarma ?? 0} Karma for ${d.purchasedPp ?? 0} PP, paid ${d.karmaPaid ?? 0}; Official SR5 Errata p. 71).`,
  ESSENCE_CHECK_UNKNOWN:
    "Cannot definitively validate Essence limit because remaining Essence is currently unknown.",
  ESSENCE_DEPLETED:
    "Remaining Essence is 0 or lower — character is not playable under standard SR5 rules.",
  EXCEEDS_NATURAL_MAX: (d) =>
    `Target rating (${d.targetNaturalRating ?? "?"}) exceeds the metatype natural maximum (${d.naturalMax ?? "?"}).`,
  FA_ASTRALNAUT_REQUIRES_IMPROVED_ASTRAL_FORM:
    "The Astralnaut metamagic requires Improved Astral Form (Forbidden Arcana p. 41).",
  FA_CHAIN_BREAKER_FORBIDS_BINDING:
    "Chain Breaker cannot have Binding as an active skill (Forbidden Arcana p. 31).",
  FA_CRYSTAL_BLADE_REQUIRES_ARM_AND_CLAWS:
    "Crystalline Blade requires both Crystal Limb (Arm) and Crystalline Claws (Forbidden Arcana p. 128).",
  FA_CRYSTAL_GRACE_REQUIRES_BOTH_LEGS:
    "Crystalline Grace requires Crystal Limb (Both Legs) (Forbidden Arcana p. 128).",
  FA_CRYSTAL_SPINE_INITIATIVE_NO_STACK:
    "Crystal Spine's +2 Initiative bonus does not stack with other magical, chemical, or mundane Initiative enhancements (Forbidden Arcana p. 128).",
  FA_DEDICATED_CONJURER_FORBIDS_SPELLCASTING:
    "Dedicated Conjurer cannot have Spellcasting as an active skill (Forbidden Arcana p. 33).",
  FA_DEDICATED_SPELLSLINGER_FORBIDS_CONJURING:
    "Dedicated Spellslinger cannot have Summoning or Binding as active skills (Forbidden Arcana p. 33).",
  FA_ELEMENTALIST_FORBIDS_ENCHANTING_OR_PROJECTION:
    "Focused Awakened (Elementalist) cannot take skills in the Enchanting group or Astrally Project (Forbidden Arcana p. 40).",
  FA_HEDGE_WIZARD_FORBIDS_CONJURING_OR_PROJECTION:
    "Focused Awakened (Hedge Witch/Wizard) cannot take the Conjuring group or Astrally Project (Forbidden Arcana p. 40).",
  FA_NULL_WIZARD_FORBIDS_CREATION_SKILLS:
    "Null Wizard cannot use Alchemy, Artificing, Binding, Ritual Spellcasting, or Spellcasting, and cannot Astrally Project (Forbidden Arcana p. 40).",
  FA_PREDATOR_FEAST_REQUIRES_CANNIBALIZE:
    "The Predator Feast metamagic requires Cannibalize (Forbidden Arcana p. 125).",
  FA_TAROT_SUMMONING_REQUIRES_TAROT_TRADITION:
    "The Tarot Summoning metamagic can only be used by magicians of the Tarot tradition (Forbidden Arcana p. 42).",
  FA_VAULT_OF_AGES_MAX_RATING:
    "Vault of Ages has a maximum Rating of 5 (Forbidden Arcana p. 190).",
  FETTERED_SPIRIT_LIMIT_EXCEEDED:
    "A magician may have at most 1 Fettered Spirit at a time, and an Ally Spirit counts as a Fettered Spirit (Street Grimoire p. 213).",
  FOUNDATION_AGENT_PILOT_FORBIDDEN:
    "Agents and Pilot programs cannot enter a Host's Foundation (Data Trails p. 137).",
  GH3_AGENT_SPECIAL_REQUIRES_HEAVY_PISTOL_AMMO:
    "Colt Agent Special uses Heavy Pistol ammunition (Gun H(e)aven 3 p. 9).",
  GH3_CAP_AND_BALL_NO_MODERN_AMMO_OR_LOADER:
    "Cap & Ball weapons are hand-loaded with powder/ball/cap and cannot use speedloaders, magazines, or caseless ammunition (Gun H(e)aven 3 p. 5).",
  GH3_FLAMETHROWER_FAN_LIMITS:
    "A sweeping flamethrower attack may hit at most 3 targets within 4m of each other and requires at least 2 units of ammo (Gun H(e)aven 3 p. 5).",
  GH3_FLAMETHROWER_REQUIRES_EXOTIC_SKILL:
    "Flamethrowers require the Exotic Ranged Weapons: Flamethrowers skill (Gun H(e)aven 3 p. 5).",
  GH3_MODEL_2067_REQUIRES_HEAVY_PISTOL_AMMO:
    "Winchester Model 2067 uses Heavy Pistol ammunition (Gun H(e)aven 3 p. 39).",
  GH3_VINTAGE_NO_MODERN_ELECTRONICS:
    "Vintage weapons are not compatible with modern electronics (Gun H(e)aven 3 p. 5).",
  HS_CHIMERIC_MAX_6_MODIFICATIONS:
    "A chimeric critter may have at most 6 chimeric modifications (Howling Shadows p. 210).",
  HS_CHIMERIC_THICKER_HIDE_NO_HARDENED_ARMOR:
    "Thicker Hide cannot be used to enhance creatures with Hardened Armor (Howling Shadows p. 213).",
  HS_DRAKE_MAGIC_ZERO_LOSS:
    "If a Drake's Magic drops to 0, the character permanently loses all Drake abilities (Howling Shadows p. 202).",
  HS_DRAKE_SPECIES_EXCLUSIVE_POWERS:
    "Selected Drake Optional Power is not allowed for this Drake species (Howling Shadows p. 204-205).",
  HS_GHOST_HOUND_NO_GENEMOD_OR_ESSENCE_LOSS:
    "Ghost Hounds can never receive chimeric or warform genetics, and any Essence loss destroys their magical senses (Howling Shadows p. 234).",
  HS_LATENT_DRACOMORPHOSIS_INCOMPATIBLE:
    "Latent Dracomorphosis cannot be combined with Infected, Changeling, or Drake qualities (Howling Shadows p. 203).",
  HS_PRECARIOUS_PHYSIOLOGY_NO_BIOWARE:
    "Creatures with Precarious Physiology reject all bioware (Howling Shadows p. 235).",
  HS_TECHNOCRITTER_NO_SUBMERSION_OR_SPRITES:
    "Technocritters cannot Submerge (Resonance can never exceed Essence) and cannot compile Sprites (Howling Shadows p. 151).",
  HT_ADEPT_SPELL_ONCE_ONLY:
    "Adept Spell can only be taken once (Hard Targets p. 192).",
  HT_CERAMIC_COMPONENTS_ELECTRONICS_CONFLICT:
    "Ceramic/Plasteel Components are incompatible with complex electronics such as Smartlink or Chameleon Coating (Hard Targets p. 180).",
  HT_DUG_A_HOLE_REQUIRES_BOLT_HOLE:
    "The Dug a Hole lifestyle quality can only be applied to a Bolt Hole lifestyle (Hard Targets p. 174).",
  HT_HOUSEHOLD_GREMLINS_EXCEEDS_CN:
    "Household Gremlins level cannot exceed the lifestyle's Comforts & Necessities rating (Hard Targets p. 174).",
  HT_NO_MASTERS_CORP_OWNED_CONFLICT:
    "No Masters cannot be combined with Corporate Owned (Hard Targets p. 174).",
  HT_NO_MASTERS_CORP_SIN_CONFLICT:
    "No Masters cannot be combined with Corporate SIN or Limited Corporate SIN (Hard Targets p. 174).",
  HT_RP_CLOAK_MODS_FORBIDDEN:
    "Ruthenium Polymer Cloak has no capacity for additional armor modifications (Hard Targets p. 185).",
  HT_SANTERIA_PETRO_LOA_FORBIDDEN:
    "Santeria magicians can only summon loa marked as 'both' or 'Rada', never Petro (Hard Targets p. 161).",
  HT_SAWED_OFF_BARREL_MOD_CONFLICT:
    "Sawed Off / Shortbarrel eliminates the ability to mount barrel modifications (Hard Targets p. 181).",
  HT_SAWED_OFF_INVALID_CLASS:
    "Sawed Off / Shortbarrel can only be applied to Heavy Pistols, Assault Rifles, and Longarms (Hard Targets p. 181).",
  HT_STOCK_REMOVAL_MOD_CONFLICT:
    "Stock Removal is incompatible with stock modifications such as Shock Pad (Hard Targets p. 181).",
  HT_TRADITIONAL_BOW_SMARTLINK_FORBIDDEN:
    "A Traditional Bow cannot mount a Smartlink (Hard Targets p. 200).",
  HT_TRIGGER_REMOVAL_REQUIRES_SMARTGUN:
    "Trigger Removal requires a Smartgun system (Hard Targets p. 181).",
  INCOMPATIBLE_ADEPT_MARTIAL_ART:
    "Selected Adept power cannot be combined with the conflicting Martial Arts technique (Street Grimoire).",
  INCOMPATIBLE_ADEPT_POWERS:
    "Adept powers Elemental Strike and Penetrating Strike cannot be used simultaneously (Street Grimoire p. 193).",
  INCOMPATIBLE_ADEPT_WAYS:
    "An Adept may follow at most 1 Adept Way at a time (Street Grimoire p. 199).",
  INCOMPATIBLE_AI_QUALITY:
    "A.I. characters cannot select Exceptional Attribute (use Exceptional Entity instead) (Data Trails p. 179).",
  INCOMPATIBLE_ARMOR_LAYERING:
    "Selected full-body armor cannot be worn layered with other armor.",
  INCOMPATIBLE_BONE_GENETECH:
    "Bone-related genetech has no effect when combined with bone augmentations (Chrome Flesh p. 197, 200).",
  INCOMPATIBLE_CONTROL_RIG_ENHANCERS:
    "Control Rig Booster (nanoware) cannot be combined with Control Rig Optimization (genetech) (Chrome Flesh p. 180, 202).",
  INCOMPATIBLE_DERMAL_ARMOR:
    "Smartskin is incompatible with all other dermal armor and orthoskin (Chrome Flesh p. 186).",
  INCOMPATIBLE_EYE_QUALITY_AUG:
    "Selected vision quality is incompatible with cybereyes or ocular augmentations (Run Faster p. 168, 169, 174).",
  INCOMPATIBLE_INFECTED_RESONANCE:
    "Infected (HMHVV) characters cannot be Technomancers or possess Resonance (Run Faster p. 160).",
  INCOMPATIBLE_INITIATIVE_AUGS:
    "Incompatible Initiative/Reaction augmentations cannot be combined.",
  INCOMPATIBLE_JOINT_AUGS:
    "Smart Articulation is incompatible with Enhanced Articulation and cyberlimbs (Chrome Flesh p. 105).",
  INCOMPATIBLE_METAGENIC_AUG:
    "Balance Receptor is incompatible with cyberears and Balance Augmenter (Run Faster p. 126).",
  INCOMPATIBLE_MICROADAPTATION_LIMIT:
    "A character may have at most 1 Environmental Microadaptation (Chrome Flesh p. 199).",
  INCOMPATIBLE_NATURAL_MAGIC_RESONANCE:
    "This metatype has natural Magic 1 and cannot select Resonance / Technomancer (Run Faster p. 117).",
  INCOMPATIBLE_QUALITIES:
    "Uncanny Healer cannot be combined with Quick Healer (Chrome Flesh p. 72).",
  INCOMPATIBLE_RECOIL_COMP_ACCESSORIES:
    "Incompatible recoil compensation accessories do not stack on the same weapon (Run & Gun p. 59).",
  INCOMPATIBLE_SKIN_GENETECH:
    "Solus genetech is incompatible with skin augmentations (Chrome Flesh p. 197).",
  INCOMPATIBLE_WAY_DISCOUNT_POWER:
    "The Magician's Way cannot apply a Way discount to the Improved Reflexes adept power (Street Grimoire p. 203).",
  INFECTED_REGENERATION_NON_DELTAWARE:
    "Infected characters with Regeneration can only accept deltaware augmentations (Run Faster p. 152).",
  INSUFFICIENT_KARMA: (d) =>
    `Requires ${d.karmaCost ?? "?"} Karma, but only ${d.availableKarma ?? 0} Karma is available.`,
  INVALID_PRIORITY_LEVEL: (d, raw) => {
    const m = raw.match(/"([^"]*)".*?"([^"]*)"/);
    return m ? `Invalid priority level "${m[1]}" for category "${m[2]}".` : "Invalid priority level assigned.";
  },
  INVALID_SUM_TO_TEN: (d) =>
    `Sum-to-Ten priorities total ${d.sum ?? "?"} points, but must equal exactly ${d.targetSum ?? 10}.`,
  INVALID_TARGET_RATING:
    "Target rating must be a whole number higher than the current natural rating.",
  KARMA_BUDGET_EXCEEDED:
    "Spent Karma exceeds the available Karma budget.",
  KC_COPILOT_MKI_MKII_INCOMPATIBLE:
    "Co-Pilot MK I and Co-Pilot MK II are mutually incompatible (Kill Code p. 70).",
  KC_ECHO_MAX_RANKS_EXCEEDED:
    "This Echo can be taken at most 3 times (Kill Code p. 100-101).",
  KC_ESCAPED_CUSTODY_REQUIRES_RECORDS_ON_FILE:
    "Escaped Custody requires Records on File (Kill Code p. 98).",
  KC_GEAR_MAX_RATING_EXCEEDED:
    "Gear rating exceeds the maximum allowed rating (Kill Code).",
  KC_LONE_WOLF_TEAM_PLAYER_INCOMPATIBLE:
    "Lone Wolf and Team Player are mutually incompatible (Kill Code p. 96-97).",
  KC_MULTIPLE_STREAMS_FORBIDDEN:
    "A Technomancer may only follow one Stream at a time (Kill Code p. 89, 132).",
  KC_ON_THE_WAGON_CONFLICT:
    "On the Wagon is incompatible with Addicted, Codeblock, and Wired User (Kill Code p. 99).",
  KC_PITAC_MAX_ONE_DONGLE:
    "A PI-Tac can accept at most 1 Tactical Program Dongle (Kill Code p. 72).",
  KC_REVERBERANT_FORBIDS_EMERGED:
    "Reverberant can only be taken by non-Emerged characters (Kill Code p. 96).",
  KC_TRUST_DATA_LORE_INCOMPATIBLE:
    "Trust Data, Not Lore and Trust Lore, Not Data are mutually incompatible (Kill Code p. 97).",
  KC_WIRED_USER_REQUIRES_ADDICTED:
    "Wired User requires the Addicted quality (Kill Code p. 99).",
  LIFE_MODULES_SKILL_CAP_EXCEEDED:
    "Life Modules: skill rating exceeds the allowed creation cap.",
  MARTIAL_ART_METATYPE_RESTRICTION:
    "The Carromeleg Martial Arts style is only taught to Elves (Run & Gun p. 138).",
  MARTIAL_ART_WEAPON_REACH_EXCEEDED:
    "Two-Weapon-Style Attack requires both weapons to have Reach 0 or 1 (Run & Gun p. 151).",
  MISSING_CREATION_FACT: (d) =>
    `Missing required creation fact (${d.factKey ?? "metatype/talent"}).`,
  MISSING_NATURAL_ATTRIBUTE_DATA:
    "Attribute is missing valid non-negative integer values for natural or naturalMax.",
  MISSING_PRIORITIES:
    "Priority assignment object is missing.",
  MYSTIC_CUFFS_INEFFECTIVE_CYBERARM:
    "Mystic Cuffs have no effect on characters with one or more cyberarms (Street Grimoire p. 242).",
  NEGATIVE_QUALITY_KARMA_EXCEEDED:
    "Negative Quality Karma exceeds the 25 Karma chargen limit.",
  NUYEN_BUDGET_EXCEEDED:
    "Spent Nuyen exceeds the available Nuyen budget.",
  POSITIVE_QUALITY_KARMA_EXCEEDED:
    "Positive Quality Karma exceeds the 25 Karma chargen limit.",
  PRIORITY_ATTRIBUTE_POINTS_EXCEEDED: (_d, raw) => {
    const m = raw.match(/\((\d+)\)\s*överskrider.*?\((\d+)\)/i);
    return m ? `Spent attribute points (${m[1]}) exceed the Priority budget (${m[2]}).` : "Spent attribute points exceed the Priority budget.";
  },
  PRIORITY_DUPLICATE_LEVEL: (d) =>
    `Priority level "${d.level ?? ""}" is assigned more than once in the Priority system.`,
  PRIORITY_MAGIC_DISALLOWED: (d, raw) => {
    const m = raw.match(/"([^"]+)"\s+är inte tillåten på Priority\s+([A-E])/i);
    return `Magic/Resonance type "${d.magicType ?? m?.[1] ?? ""}" is not allowed at Priority ${d.priority ?? m?.[2] ?? ""}.`;
  },
  PRIORITY_MAGIC_TYPE_DISALLOWED: (d, raw) => {
    const m = raw.match(/"([^"]+)"\s+är inte tillåten på Priority\s+([A-E])/i);
    return `Magic/Resonance type "${d.magicType ?? m?.[1] ?? ""}" is not allowed at Priority ${d.priority ?? m?.[2] ?? ""}.`;
  },
  PRIORITY_METATYPE_DISALLOWED: (d) =>
    `Metatype "${d.metatype ?? "selected"}" is not allowed at Priority ${d.priority ?? ""}.`,
  PRIORITY_SKILL_GROUP_POINTS_EXCEEDED: (_d, raw) => {
    const m = raw.match(/\((\d+)\)\s*överskrider.*?\((\d+)\)/i);
    return m ? `Spent skill group points (${m[1]}) exceed the Priority budget (${m[2]}).` : "Spent skill group points exceed the Priority budget.";
  },
  PRIORITY_SKILL_POINTS_EXCEEDED: (_d, raw) => {
    const m = raw.match(/\((\d+)\)\s*överskrider.*?\((\d+)\)/i);
    return m ? `Spent skill points (${m[1]}) exceed the Priority budget (${m[2]}).` : "Spent skill points exceed the Priority budget.";
  },
  PRIORITY_SPECIAL_POINTS_EXCEEDED: (_d, raw) => {
    const m = raw.match(/\((\d+)\)\s*överstiger.*?\((\d+)\)/i);
    return m ? `Spent Special Attribute points (${m[1]}) exceed the Priority budget (${m[2]}).` : "Spent Special Attribute points exceed the Priority budget.";
  },
  PROGRAM_SLOTS_EXCEEDED: (d) =>
    `Device is running ${d.activeCount ?? "?"} active programs, exceeding its ${d.programSlots ?? "?"} program slots.`,
  RG_ERR14_FOREGRIP_NO_PISTOLS_HOLDOUTS:
    "Foregrip cannot be mounted on Pistols or Hold-outs (Run & Gun Errata p. 52).",
  RG_ERR14_RIG_CAPACITY_4_2:
    "Responsive Interface Gear requires 4 Capacity on armor or 2 Capacity on a helmet (Run & Gun Errata p. 86).",
  RG_ERR14_SLING_NO_RC_ITEMS:
    "Recoil-compensating accessories cannot be used while a Sling is in use (Run & Gun Errata p. 53).",
  SG_ERR14_AUTHORITATIVE_TONE_MAX_3:
    "Authoritative Tone has a maximum Rating of 3 (Street Grimoire Errata p. 170).",
  SG_ERR14_LIVING_FOCUS_FORCE_CAP:
    "Living Focus cannot sustain a spell with Force higher than the Adept's Magic (Street Grimoire Errata p. 185).",
  SL_BUG_STOMPER_NO_OTHER_ARMOR:
    "Bug Stomper armor cannot be combined with other armor besides a helmet (Street Lethal p. 128).",
  SL_DAZZLER_MIN_CONCEAL_PLUS_4:
    "Top-mounted Narcoject Dazzler requires a weapon with Concealability >= +4 (Street Lethal p. 51).",
  SL_FAB_ARMOR_STANDALONE:
    "FAB-ulous Armor is a standalone system and cannot be integrated with other armor or mods (Street Lethal p. 71).",
  SL_MIXED_UNIT_TACTICS_PREREQ:
    "Mixed Unit Tactics requires at least Rank 1 in Small Unit Tactics (Knowledge) and Rank 1 in Leadership (Active) (Street Lethal p. 188).",
  SL_NO_MAN_EVERY_MAN_INCOMPATIBLE:
    "No Man Left Behind and Every Man For Himself are mutually exclusive and cannot be combined (Street Lethal p. 185).",
  SL_QUALITY_MAX_RANKS_EXCEEDED:
    "This quality can be taken at most 3 times (Street Lethal p. 185).",
  SL_RED_DOT_SIGHT_INCOMPATIBLE:
    "Red Dot Sight is incompatible with the conflicting optical accessory (Street Lethal p. 51).",
  SL_WEAPON_NO_MODS_OR_BARREL:
    "This weapon cannot accept any additional modifications or accessories (Street Lethal).",
  SPIRIT_CONJURING_SKILL_FORBIDDEN:
    "Ally Spirits and Free Spirits can never possess skills from the Conjuring group (Street Grimoire p. 225, 229).",
  SS_CHLOROFORM_DWARF_IMMUNITY:
    "Dwarfs have natural immunity to Chloroform and are unaffected by the drug (Stolen Souls p. 208, 215).",
  SS_COMMANDING_VOICE_NO_TECH_AMPLIFICATION:
    "Commanding Voice has no effect when the voice is amplified or transmitted electronically (Stolen Souls p. 218).",
  SS_HEAD_CASE_ADVANTAGES_CFD_ONLY:
    "Head Case Advantages are only available to the CFD personality, not the base subject (Stolen Souls p. 225).",
  SS_LIQUID_NUTRIENTS_NO_FIRST_AID_DEFAULT:
    "Liquid Nutrients require the Medicine skill; characters cannot default to First Aid (Stolen Souls p. 216).",
  SS_MIMIC_MAX_RATING_6:
    "The Adept Power Mimic has a maximum Rating of 6 (Stolen Souls p. 218-219).",
  SS_NERVE_STRIKE_IMMUNE_TARGET:
    "Targets without a functioning nervous system (spirits, drones) are immune to Nerve Strike (Stolen Souls p. 219).",
  SUM_TO_TEN_INVALID:
    "Sum-to-Ten priorities must total exactly 10 points.",
  SUM_TO_TEN_INVALID_TOTAL: (d) =>
    `Sum-to-Ten priorities total ${d.totalPoints ?? "?"} points, but must equal exactly ${d.required ?? 10}.`,
  SURGE_CLASS1_CAP_EXCEEDED:
    "SURGE Class I: positive metagenic qualities exceed the 30 Karma cap.",
  SURGE_METAGENIC_IMBALANCE:
    "SURGE metagenic balance violated: positive minus negative metagenic Karma must be 0 or +1 (Run Faster p. 117).",
  TOXIC_TRADITION_REQUIRED:
    "Toxic-exclusive spells, powers, or metamagics require a Toxic tradition (Street Grimoire p. 87).",
  UNKNOWN_GAMEPLAY_LEVEL:
    "Unknown gameplay level (must be standard, street, or prime).",
  UNKNOWN_INFECTED_FORM:
    "Unknown Infected (HMHVV) form specified.",
  UNKNOWN_METATYPE: (d) =>
    `Unknown metatype "${d.metatype ?? ""}".`,
  UNRESOLVED_BUDGET_DEPENDENCY: (d) =>
    `Cannot definitively validate budget dependency (${d.status ?? "unresolved"}).`,
  UNSUPPORTED_WEAPON_MOUNT: (d) =>
    `Weapon does not support the "${d.mount ?? "selected"}" accessory mount.`,
  VEHICLE_ARMOR_CAP_EXCEEDED:
    "Vehicle added armor exceeds the maximum limit of Body (Rigger 5.0 p. 152).",
  VEHICLE_ARMOR_MIXED_TYPES:
    "Vehicle cannot mix Standard and Concealed Armor modifications (Rigger 5.0 p. 152).",
  VEHICLE_EM_SHIELDING_OPEN_FORBIDDEN:
    "Electromagnetic Shielding requires an enclosed vehicle and cannot be installed on open vehicles (Rigger 5.0 p. 160).",
  VEHICLE_GECKO_TIPS_BODY_EXCEEDED:
    "Gecko Tips cannot be installed on a vehicle with Body above 6 (Rigger 5.0 p. 151).",
  VEHICLE_MDS_PREREQUISITE_NOT_MET:
    "Missile Defense System requires Sensor >= 5 and at least one Full-Auto or Laser weapon on a remote turret mount (Rigger 5.0 p. 154).",
  VEHICLE_MOD_POINTS_EXCEEDED: (d) =>
    `Vehicle exceeds Modification Points in category "${d.category ?? "general"}" (${d.used ?? "?"} / ${d.max ?? "?"}).`,
  VEHICLE_MOD_SLOTS_EXCEEDED:
    "Vehicle exceeds Modification Slots in this category (max = Body) (Rigger 5.0 p. 142).",
  WANTED_BY_GOD_REQUIREMENT_NOT_MET:
    "Wanted by GOD requires at least Hacking 3 and cannot be selected by Technomancers (Data Trails p. 62).",
  WEAPON_DUPLICATE_ACCESSORY:
    "Duplicate weapon accessory/modification is installed more than once and does not stack (Run & Gun p. 57, 59).",
  WEAPON_MOUNT_CONFLICT: (d) =>
    `Weapon mount "${d.mount ?? "selected"}" is over capacity (${d.used ?? "?"} / ${d.maxSlots ?? 1}).`
});

/**
 * Formaterar ett valideringsproblem från budget_validator.js till 100 % engelsk UI-text.
 */
export function formatLegalityIssueEn(issue) {
  const code = String(issue?.code || "");
  const raw = String(issue?.message || "");
  const d = issue?.details || {};
  const entry = Object.prototype.hasOwnProperty.call(LEGALITY_MESSAGES_EN, code)
    ? LEGALITY_MESSAGES_EN[code]
    : null;

  if (typeof entry === "function") return entry(d, raw);
  if (typeof entry === "string") return entry;

  return code
    ? `Rule validation issue (${code}).`
    : "Rule validation issue.";
}
