// @ts-check
/**
 * SIXTH WORLD NEXUS UI - v3.1.3 (Wave 6): DYNAMISKA VISUELLA MOD-LAGER (SVG)
 * 65+ återanvändbara taktiska CAD-modlager (#F0C06E amber / #5EEAD4 teal) som snäpper direkt
 * mot standardiserade [x, y]-ankarpunkter på skjutvapen, närstrid/bågar/kastare, fordon/drönare,
 * rustning, cyberware samt elektronik & Matrix-enheter.
 * 100 % offline, noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5SchematicModLayers = (function () {
  /**
   * @typedef {{ layerKey: string, anchorKey: string, label: string, replacesStock?: boolean, shortensBarrel?: boolean }} ModClassification
   */

  /**
   * Klassificerar en installerad SR5-mod/tillbehör till rätt visuellt mod-lager + ankare.
   * @param {string} modName
   * @param {string} [mountSlot]
   * @param {string} [domain]
   * @returns {ModClassification | null}
   */
  function classifyModLayer(modName, mountSlot, domain) {
    const nm = String(modName || "").toLowerCase();
    const slot = String(mountSlot || "").toLowerCase();
    const dom = String(domain || "weapon").toLowerCase();
    if (!nm) return null;

    if (dom === "weapon") {
      // Stock / Grip (kolla Shock Pad innan shock_edge så "Shock Pad" aldrig tolkas som el-blad!)
      if (/shock pad|recoil pad/i.test(nm)) return { layerKey: "shock_pad", anchorKey: "stockButt", label: "Shock Pad", replacesStock: false };

      // Närstrid, Bågar & Kastare
      if (/shock\s+(edge|blade|baton|frill)|electric\s+edge|stun\s+edge|taser\s+edge/i.test(nm)) return { layerKey: "shock_edge", anchorKey: "barrel", label: "Shock Edge" };
      if (/dikote|monofilament\s+edge|serrated|enhanced\s+edge/i.test(nm)) return { layerKey: "dikote_edge", anchorKey: "barrel", label: "Enhanced Edge" };
      if (/personalized\s+grip|custom\s+grip|ergonomic/i.test(nm)) return { layerKey: "personalized_grip", anchorKey: "grip", label: "Custom Grip" };
      if (/airburst/i.test(nm)) return { layerKey: "airburst_link", anchorKey: "top", label: "Airburst Link" };
      if (/smart\s+firing\s+platform/i.test(nm)) return { layerKey: "smart_firing_platform", anchorKey: "under", label: "Firing Platform" };
      if (/extended\s+clip|drum\s+mag|high[- ]?cap/i.test(nm)) return { layerKey: "extended_clip", anchorKey: "under", label: "Extended Clip" };
      if (/sling/i.test(nm)) return { layerKey: "sling", anchorKey: "stock", label: "Tactical Sling" };
      if (/trigger\s+removal|wireless\s+trigger/i.test(nm)) return { layerKey: "trigger_removal", anchorKey: "internal", label: "Wireless Trigger" };

      // Barrel
      if (/sawed[- ]?off|shortbarrel/i.test(nm)) {
        const alsoStock = /stock removal/i.test(nm);
        return { layerKey: "stock_removal", anchorKey: alsoStock ? "stockMount" : "barrel", label: alsoStock ? "Sawed-Off + No Stock" : "Sawed-Off Barrel", replacesStock: alsoStock, shortensBarrel: true };
      }
      if (/silencer|suppressor|sound suppress/i.test(nm)) return { layerKey: "silencer", anchorKey: "barrel", label: "Suppressor" };
      if (/loudener/i.test(nm)) return { layerKey: "krime_loudener", anchorKey: "barrel", label: "Krime Loudener" };
      if (/guncam|gun\s*cam|camera/i.test(nm)) return { layerKey: "guncam", anchorKey: slot === "side" ? "side" : "barrel", label: "Guncam" };
      if (/electronic firing/i.test(nm)) return { layerKey: "electronic_firing", anchorKey: slot || "barrel", label: "Electronic Firing" };
      if (/gas[- ]?vent|compensator|flash hider|muzzle/i.test(nm)) return { layerKey: "gas_vent", anchorKey: "barrel", label: "Gas-Vent" };
      if (/barrel extension|extended barrel|long barrel|choke/i.test(nm)) return { layerKey: "extended_barrel", anchorKey: "barrel", label: "Ext. Barrel" };

      // Top mount
      if (/slide mount/i.test(nm)) return { layerKey: "slide_mount", anchorKey: "top", label: "Slide Mount" };
      if (/periscope/i.test(nm)) return { layerKey: "periscope", anchorKey: "top", label: "Periscope" };
      if (/scope|magnif|telescop|imaging/i.test(nm)) return { layerKey: "scope", anchorKey: "top", label: "Scope" };
      if (/red[- ]?dot|holo|reflex|iron sight|sight/i.test(nm)) return { layerKey: "red_dot", anchorKey: "top", label: "Optic" };
      if (/smartgun|smartlink/i.test(nm)) {
        return slot === "internal" || /internal/i.test(nm)
          ? { layerKey: "internal_smartgun", anchorKey: "internal", label: "Smartgun (Int)" }
          : { layerKey: "smartgun", anchorKey: "top", label: "Smartgun" };
      }

      // Underbarrel / Side
      if (/chameleon coating/i.test(nm)) return { layerKey: "chameleon_coating", anchorKey: "side", label: "Chameleon Coating" };
      if (/bayonet/i.test(nm)) return { layerKey: "bayonet", anchorKey: slot === "under" ? "under" : "barrel", label: "Bayonet" };
      if (/grenade launcher|underbarrel|ubgl|shotgun|flamethrower|chainsaw|bola/i.test(nm)) return { layerKey: "ubgl", anchorKey: slot === "side" ? "side" : "under", label: "Underbarrel" };
      if (/bipod|tripod|foregrip|gyro/i.test(nm)) return { layerKey: "bipod", anchorKey: "under", label: "Bipod / Grip" };
      if (/laser/i.test(nm)) return { layerKey: "laser", anchorKey: slot === "side" ? "side" : "under", label: "Laser Sight" };
      if (/flashlight|tac[- ]?light|torch/i.test(nm)) return { layerKey: "flashlight", anchorKey: slot === "side" ? "side" : "under", label: "Tac-Light" };

      // Stock / Grip
      if (/gecko grip/i.test(nm)) return { layerKey: "gecko_grip", anchorKey: "grip", label: "Gecko Grip", replacesStock: false };
      if (/stock removal/i.test(nm)) return { layerKey: "stock_removal", anchorKey: "stockMount", label: "Stock Removed", replacesStock: true };
      if (/shock pad|recoil pad/i.test(nm)) return { layerKey: "shock_pad", anchorKey: "stockButt", label: "Shock Pad", replacesStock: false };
      if (/folding\s+frame|telescop/i.test(nm)) return { layerKey: "folding_frame", anchorKey: "stockMount", label: "Folding Frame", replacesStock: false };
      if (/folding|collapsible|retractable|skeleton|custom stock|stock/i.test(nm)) return { layerKey: "folding_stock", anchorKey: "stockMount", label: "Folding Stock", replacesStock: true };

      // Icke-fysiska / elektroniska moddar ritas ej som falska lådor — de visas rent via callout-pinnen
      return null;
    }

    if (dom === "vehicle") {
      if (/heavy\s+weapon\s+mount|heavy\s+mount|artillery/i.test(nm)) return { layerKey: "heavy_turret", anchorKey: "turret", label: "Heavy Mount" };
      if (/concealed.*mount|pop[- ]?up|internal\s+mount/i.test(nm)) return { layerKey: "concealed_mount", anchorKey: "turret", label: "Concealed Mount" };
      if (/weapon mount|turret|standard mount|flexible|remote/i.test(nm)) return { layerKey: "weapon_mount", anchorKey: "turret", label: "Weapon Mount" };
      if (/ram\s+plate|bullbar|plow/i.test(nm)) return { layerKey: "ram_plate", anchorKey: "armor", label: "Ram Plate" };
      if (/chameleon|ruthenium|signature\s+mask/i.test(nm)) return { layerKey: "chameleon_veh", anchorKey: "armor", label: "Chameleon Hull" };
      if (/armor|armour|concealed armor|personal armor|reinforced/i.test(nm)) return { layerKey: "armor_plating", anchorKey: "armor", label: "Armor Plating" };
      if (/spoof\s+chip|gridlink\s+override/i.test(nm)) return { layerKey: "spoof_chip", anchorKey: "sensor", label: "Spoof Chip" };
      if (/morphing\s+license|license\s+plate/i.test(nm)) return { layerKey: "morphing_plate", anchorKey: "powertrain", label: "Morphing Plate" };
      if (/drone\s+rack|landing\s+bay|launch\s+bay/i.test(nm)) return { layerKey: "drone_rack", anchorKey: "turret", label: "Drone Rack" };
      if (/rigger\s+cocoon|cocoon/i.test(nm)) return { layerKey: "rigger_cocoon", anchorKey: "armor", label: "Rigger Cocoon" };
      if (/ecm|eccm|jammer|anti[- ]?missile|chaff|flare/i.test(nm)) return { layerKey: "ecm_jammer", anchorKey: "sensor", label: "ECM / Counter" };
      if (/smuggling/i.test(nm)) return { layerKey: "smuggling_bay", anchorKey: "powertrain", label: "Smuggling Bay" };
      if (/amphib|watercraft|thruster|vectored/i.test(nm)) return { layerKey: "amphibious_kit", anchorKey: "powertrain", label: "Amphibious Kit" };
      if (/suncell|solar/i.test(nm)) return { layerKey: "sun_cell", anchorKey: "turret", label: "SunCell Array" };
      if (/run[- ]?flat|off[- ]?road|tire|suspension/i.test(nm)) return { layerKey: "run_flat_tires", anchorKey: "powertrain", label: "Run-Flat / Off-Road" };
      if (/nitro|turbo|supercharg|speed|acceleration|engine|handling/i.test(nm)) return { layerKey: "nitro_turbo", anchorKey: "powertrain", label: "Turbo / Engine" };
      if (/sensor|radar|gridlink|rigger/i.test(nm)) return { layerKey: "sensor_array", anchorKey: "sensor", label: "Sensor Array" };
      return { layerKey: "sensor_array", anchorKey: "sensor", label: "Vehicle Mod" };
    }

    if (dom === "armor") {
      if (/electrochrom/i.test(nm)) return { layerKey: "electrochromic", anchorKey: "coating", label: "Electrochromic" };
      if (/thermal\s+damp/i.test(nm)) return { layerKey: "thermal_damping", anchorKey: "coating", label: "Thermal Damping" };
      if (/ruthenium|chameleon|stealth/i.test(nm)) return { layerKey: "ruthenium", anchorKey: "coating", label: "Ruthenium Grid" };
      if (/chemical\s+seal|seal/i.test(nm)) return { layerKey: "chemical_seal", anchorKey: "lining", label: "Chemical Seal" };
      if (/shock\s+frill/i.test(nm)) return { layerKey: "shock_frills", anchorKey: "coating", label: "Shock Frills" };
      if (/gel\s+pack/i.test(nm)) return { layerKey: "gel_packs", anchorKey: "tactical", label: "Gel Packs" };
      if (/nonconduct/i.test(nm)) return { layerKey: "nonconductivity", anchorKey: "lining", label: "Nonconductivity" };
      if (/fire/i.test(nm)) return { layerKey: "fire_lining", anchorKey: "lining", label: "Fire Resistance" };
      if (/insulat|cold/i.test(nm)) return { layerKey: "insulation_lining", anchorKey: "lining", label: "Insulation" };
      if (/holster|quick[- ]?draw|pocket/i.test(nm)) return { layerKey: "concealed_holster", anchorKey: "tactical", label: "Concealed Holster" };
      if (/mask|helmet|hud|visor|gas\s+mask|respirator/i.test(nm)) return { layerKey: "ballistic_hud", anchorKey: "sensor", label: "Tactical HUD" };
      if (/chemical|radiation/i.test(nm)) return { layerKey: "env_lining", anchorKey: "lining", label: "Env. Lining" };
      return { layerKey: "tactical_rig", anchorKey: "tactical", label: "Tactical Mod" };
    }

    if (dom === "aug" || dom === "cyberware") {
      if (/holster/i.test(nm)) return { layerKey: "cyber_holster", anchorKey: "servo", label: "Cyberholster" };
      if (/smuggling/i.test(nm)) return { layerKey: "smuggling_limb", anchorKey: "servo", label: "Smuggling Bay" };
      if (/hydraulic\s+jack/i.test(nm)) return { layerKey: "hydraulic_jacks", anchorKey: "servo", label: "Hydraulic Jacks" };
      if (/gyro/i.test(nm)) return { layerKey: "gyro_mount", anchorKey: "servo", label: "Gyro Mount" };
      if (/blade|spur|razor|gun|smg|shotgun|grenade|grapple|skimmer/i.test(nm)) return { layerKey: "cyber_weapon_bay", anchorKey: "servo", label: "Weapon Bay" };
      if (/armor|armour|plating|bulk/i.test(nm)) return { layerKey: "cyber_armor", anchorKey: "plating", label: "Cyber Armor" };
      if (/smartlink/i.test(nm)) return { layerKey: "smartlink_lens", anchorKey: "lens", label: "Smartlink" };
      if (/thermographic|infrared/i.test(nm)) return { layerKey: "thermo_lens", anchorKey: "lens", label: "Thermographic" };
      if (/low[- ]?light|magnif|flare|vision|camera/i.test(nm)) return { layerKey: "lowlight_lens", anchorKey: "lens", label: "Optic Suite" };
      if (/damper|select\s+sound/i.test(nm)) return { layerKey: "audio_damper", anchorKey: "audio", label: "Audio Damper" };
      if (/spatial|balance|audio/i.test(nm)) return { layerKey: "spatial_rec", anchorKey: "audio", label: "Spatial Array" };
      if (/strength|agility|compartment/i.test(nm)) return { layerKey: "cyber_servo", anchorKey: "servo", label: "Servo / Bay" };
      return { layerKey: "cyber_servo", anchorKey: "servo", label: "Aug Mod" };
    }

    // Electronics / Gear
    if (/program\s+carrier|chip/i.test(nm)) return { layerKey: "program_carrier", anchorKey: "internal", label: "Program Carrier" };
    if (/harden|rugged|armor\s+case/i.test(nm)) return { layerKey: "hardened_case", anchorKey: "internal", label: "Hardened Case" };
    if (/sim\s+module|hot[- ]?sim|cold[- ]?sim/i.test(nm)) return { layerKey: "sim_module", anchorKey: "internal", label: "Sim Module" };
    if (/dongle/i.test(nm)) return { layerKey: "matrix_dongle", anchorKey: "sensor", label: "Matrix Dongle" };
    if (/signal\s+scrub|antenna|booster|noise/i.test(nm)) return { layerKey: "signal_scrub", anchorKey: "sensor", label: "Signal Booster" };
    if (/trode/i.test(nm)) return { layerKey: "trode_net", anchorKey: "audio", label: "Trode Net" };
    if (/biometric|dna|lock/i.test(nm)) return { layerKey: "biometric_lock", anchorKey: "internal", label: "Biometric Lock" };
    if (/satellite|sat[- ]?link/i.test(nm)) return { layerKey: "sat_link", anchorKey: "sensor", label: "Sat-Link" };
    if (/smartlink/i.test(nm)) return { layerKey: "smartlink_lens", anchorKey: "lens", label: "Smartlink" };
    if (/thermographic/i.test(nm)) return { layerKey: "thermo_lens", anchorKey: "lens", label: "Thermographic" };
    if (/vision|low[- ]?light|flare|magnif|camera/i.test(nm)) return { layerKey: "optic_node", anchorKey: "lens", label: "Optic Node" };
    if (/damper|select\s+sound/i.test(nm)) return { layerKey: "audio_damper", anchorKey: "audio", label: "Audio Damper" };
    if (/audio|mic|sound|spatial/i.test(nm)) return { layerKey: "audio_node", anchorKey: "audio", label: "Audio Node" };
    return { layerKey: "sensor_node", anchorKey: "sensor", label: "Sensor Node" };
  }

  /**
   * Renderar ett enskilt mod-lager centrerat vid sin ankarpunkt [x, y].
   * @param {string} layerKey
   * @param {number} x
   * @param {number} y
   * @param {{ modStroke?: string, modFill?: string, activeStroke?: string }} [palette]
   */
  function renderModSvg(layerKey, x, y, palette) {
    const stroke = palette?.modStroke || "#F0C06E";
    const fill = palette?.modFill || "rgba(240,192,110,0.18)";
    const teal = palette?.activeStroke || "#5EEAD4";
    const tealFill = "rgba(94,234,212,0.16)";

    /** @type {Record<string, string>} */
    const LAYERS = {
      // === VAPEN (SKJUTVAPEN + NÄRSTRID + BÅGAR + KASTARE) ===
      silencer: `<g transform="translate(${x}, ${y})">
        <rect x="0" y="-7" width="66" height="14" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <line x1="16" y1="-7" x2="16" y2="7" stroke="${stroke}" stroke-width="0.9" />
        <line x1="34" y1="-7" x2="34" y2="7" stroke="${stroke}" stroke-width="0.9" />
        <line x1="52" y1="-7" x2="52" y2="7" stroke="${stroke}" stroke-width="0.9" />
      </g>`,
      krime_loudener: `<g transform="translate(${x}, ${y})">
        <polygon points="0,-6 14,-6 40,-15 40,15 14,6 0,6" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round" />
        <line x1="16" y1="-6" x2="16" y2="6" stroke="${teal}" stroke-width="1.2" />
        <path d="M 46 -10 Q 56 0 46 10 M 54 -14 Q 66 0 54 14" fill="none" stroke="${stroke}" stroke-width="1.3" stroke-dasharray="3 2" />
      </g>`,
      gas_vent: `<g transform="translate(${x}, ${y})">
        <polygon points="0,-6 30,-6 34,-3 34,3 30,6 0,6" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <line x1="8" y1="-6" x2="12" y2="-11" stroke="${stroke}" stroke-width="1.1" />
        <line x1="16" y1="-6" x2="20" y2="-11" stroke="${stroke}" stroke-width="1.1" />
        <line x1="24" y1="-6" x2="28" y2="-11" stroke="${stroke}" stroke-width="1.1" />
      </g>`,
      extended_barrel: `<g transform="translate(${x}, ${y})">
        <rect x="0" y="-4" width="54" height="8" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <line x1="46" y1="-6" x2="46" y2="6" stroke="${stroke}" stroke-width="1.2" />
      </g>`,
      electronic_firing: `<g transform="translate(${x}, ${y})">
        <polygon points="-38,-5 -4,-5 -2,0 -4,5 -38,5" fill="${tealFill}" stroke="${teal}" stroke-width="1.3" />
        <polyline points="-33,0 -26,-3 -18,3 -10,0" fill="none" stroke="${stroke}" stroke-width="1.1" />
      </g>`,
      guncam: `<g transform="translate(${x}, ${y})">
        <rect x="-18" y="4" width="22" height="9" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />
        <circle cx="-1" cy="8.5" r="2.6" fill="${tealFill}" stroke="${teal}" stroke-width="1.2" />
      </g>`,
      slide_mount: `<g transform="translate(${x}, ${y})">
        <rect x="-24" y="-4" width="48" height="4" rx="1" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />
        <line x1="-20" y1="-4" x2="20" y2="-4" stroke="${teal}" stroke-width="1.2" stroke-dasharray="4 3" />
      </g>`,
      periscope: `<g transform="translate(${x}, ${y})">
        <path d="M -12 0 L -12 -10 L -22 -20 L 18 -20 L 24 -14 L 8 -14 L 8 0 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.3" stroke-linejoin="round" />
        <line x1="-18" y1="-17" x2="-10" y2="-9" stroke="${teal}" stroke-width="1.2" />
        <circle cx="18" cy="-17" r="2.2" fill="${teal}" />
      </g>`,
      chameleon_coating: `<g transform="translate(${x}, ${y})">
        <line x1="-34" y1="0" x2="34" y2="0" stroke="${teal}" stroke-width="1.8" stroke-dasharray="6 4" opacity="0.85" />
        <line x1="-26" y1="-4" x2="26" y2="-4" stroke="${stroke}" stroke-width="0.9" stroke-dasharray="3 4" opacity="0.7" />
      </g>`,
      bayonet: `<g transform="translate(${x}, ${y})">
        <polygon points="0,0 44,0 52,5 38,9 0,9" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />
        <line x1="8" y1="4" x2="42" y2="4" stroke="${teal}" stroke-width="0.9" />
      </g>`,
      gecko_grip: `<g transform="translate(${x}, ${y})">
        <polygon points="-11,-18 11,-18 3,18 -19,18" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />
        <line x1="-10" y1="-8" x2="8" y2="-8" stroke="${stroke}" stroke-width="1" stroke-dasharray="3 2" />
        <line x1="-13" y1="2" x2="5" y2="2" stroke="${stroke}" stroke-width="1" stroke-dasharray="3 2" />
        <line x1="-16" y1="12" x2="2" y2="12" stroke="${stroke}" stroke-width="1" stroke-dasharray="3 2" />
      </g>`,
      scope: `<g transform="translate(${x}, ${y})">
        <rect x="-36" y="-21" width="76" height="13" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <polygon points="-44,-23 -36,-21 -36,-8 -44,-6" fill="${fill}" stroke="${stroke}" stroke-width="1.2" />
        <polygon points="40,-23 52,-24 52,-5 40,-8" fill="${fill}" stroke="${stroke}" stroke-width="1.2" />
        <line x1="-18" y1="-8" x2="-18" y2="0" stroke="${stroke}" stroke-width="1.6" />
        <line x1="20" y1="-8" x2="20" y2="0" stroke="${stroke}" stroke-width="1.6" />
        <line x1="-24" y1="0" x2="26" y2="0" stroke="${stroke}" stroke-width="1.4" />
      </g>`,
      red_dot: `<g transform="translate(${x}, ${y})">
        <polygon points="-15,-13 15,-13 19,0 -19,0" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <circle cx="0" cy="-7" r="2.2" fill="${teal}" />
        <line x1="-18" y1="0" x2="18" y2="0" stroke="${stroke}" stroke-width="1.6" />
      </g>`,
      smartgun: `<g transform="translate(${x}, ${y})">
        <polygon points="-17,-12 17,-12 22,0 -22,0" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
        <circle cx="13" cy="-6" r="2.4" fill="${teal}" />
        <line x1="-10" y1="-6" x2="6" y2="-6" stroke="${teal}" stroke-width="1" stroke-dasharray="3 2" />
      </g>`,
      laser: `<g transform="translate(${x}, ${y})">
        <rect x="-14" y="0" width="32" height="10" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />
        <line x1="18" y1="5" x2="88" y2="5" stroke="#FFB4AB" stroke-width="1" stroke-dasharray="5 3" />
        <circle cx="18" cy="5" r="2" fill="#FFB4AB" />
      </g>`,
      flashlight: `<g transform="translate(${x}, ${y})">
        <rect x="-14" y="-3" width="32" height="10" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />
        <line x1="12" y1="-3" x2="12" y2="7" stroke="${stroke}" stroke-width="1" />
        <circle cx="15" cy="2" r="2" fill="${teal}" />
      </g>`,
      bipod: `<g transform="translate(${x}, ${y})">
        <rect x="-10" y="0" width="20" height="7" fill="${fill}" stroke="${stroke}" stroke-width="1.2" />
        <line x1="-4" y1="7" x2="-22" y2="44" stroke="${stroke}" stroke-width="2" />
        <line x1="4" y1="7" x2="20" y2="44" stroke="${stroke}" stroke-width="2" />
        <line x1="-26" y1="44" x2="-18" y2="44" stroke="${stroke}" stroke-width="2" />
        <line x1="16" y1="44" x2="24" y2="44" stroke="${stroke}" stroke-width="2" />
      </g>`,
      ubgl: `<g transform="translate(${x}, ${y})">
        <rect x="-34" y="0" width="84" height="19" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
        <line x1="-18" y1="0" x2="-18" y2="19" stroke="${stroke}" stroke-width="1" />
        <line x1="28" y1="0" x2="28" y2="19" stroke="${stroke}" stroke-width="1" />
        <polygon points="-24,19 -14,19 -18,32 -28,32" fill="${fill}" stroke="${stroke}" stroke-width="1.2" />
      </g>`,
      side_module: `<g transform="translate(${x}, ${y})">
        <rect x="-14" y="-8" width="28" height="16" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />
        <circle cx="8" cy="0" r="3" fill="${teal}" />
      </g>`,
      stock_removal: `<g transform="translate(${x}, ${y})">
        <rect x="-8" y="-12" width="8" height="24" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <circle cx="-4" cy="0" r="2.2" fill="${teal}" />
      </g>`,
      folding_stock: `<g transform="translate(${x}, ${y})">
        <polygon points="0,-10 -92,-6 -102,26 -88,26 -80,4 0,10" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round" />
        <line x1="-14" y1="-6" x2="-82" y2="6" stroke="${stroke}" stroke-width="1.1" />
        <circle cx="-6" cy="0" r="3" fill="${teal}" />
      </g>`,
      shock_pad: `<g transform="translate(${x}, ${y})">
        <rect x="-12" y="-16" width="12" height="36" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
        <line x1="-6" y1="-12" x2="-6" y2="16" stroke="${stroke}" stroke-width="1" stroke-dasharray="3 2" />
      </g>`,
      internal_smartgun: `<g transform="translate(${x}, ${y})">
        <polygon points="-10,0 0,-10 10,0 0,10" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
        <circle cx="0" cy="0" r="3.5" fill="${teal}" />
        <line x1="-22" y1="0" x2="-10" y2="0" stroke="${teal}" stroke-width="1" stroke-dasharray="3 2" />
        <line x1="10" y1="0" x2="22" y2="0" stroke="${teal}" stroke-width="1" stroke-dasharray="3 2" />
      </g>`,
      shock_edge: `<g transform="translate(${x}, ${y})">
        <polyline points="-72,-4 -54,-12 -40,2 -22,-10 -8,4 10,-6" fill="none" stroke="${teal}" stroke-width="1.6" />
        <circle cx="-54" cy="-12" r="2.2" fill="${stroke}" />
        <circle cx="-22" cy="-10" r="2.2" fill="${stroke}" />
      </g>`,
      dikote_edge: `<g transform="translate(${x}, ${y})">
        <line x1="-88" y1="-6" x2="10" y2="-6" stroke="${teal}" stroke-width="1.8" />
        <line x1="-84" y1="-3" x2="6" y2="-3" stroke="${stroke}" stroke-width="1" stroke-dasharray="8 4" />
      </g>`,
      personalized_grip: `<g transform="translate(${x}, ${y})">
        <rect x="-12" y="-14" width="24" height="28" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <line x1="-8" y1="-6" x2="8" y2="-6" stroke="${teal}" stroke-width="1.1" />
        <line x1="-8" y1="0" x2="8" y2="0" stroke="${teal}" stroke-width="1.1" />
        <line x1="-8" y1="6" x2="8" y2="6" stroke="${teal}" stroke-width="1.1" />
      </g>`,
      folding_frame: `<g transform="translate(${x}, ${y})">
        <circle cx="0" cy="0" r="8" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
        <circle cx="0" cy="0" r="3" fill="${teal}" />
        <path d="M -14 -8 A 16 16 0 0 1 14 -8" fill="none" stroke="${teal}" stroke-width="1.1" stroke-dasharray="3 2" />
      </g>`,
      extended_clip: `<g transform="translate(${x}, ${y})">
        <polygon points="-14,0 14,0 8,36 -20,36" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <line x1="-12" y1="12" x2="10" y2="12" stroke="${stroke}" stroke-width="1" />
        <line x1="-15" y1="24" x2="8" y2="24" stroke="${stroke}" stroke-width="1" />
      </g>`,
      sling: `<g transform="translate(${x}, ${y})">
        <path d="M 0 10 Q 54 46 116 14" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-dasharray="7 3" />
        <circle cx="0" cy="10" r="3" fill="${teal}" />
      </g>`,
      airburst_link: `<g transform="translate(${x}, ${y})">
        <rect x="-18" y="-16" width="36" height="12" rx="2" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
        <path d="M 18 -10 Q 32 -18 42 -10" fill="none" stroke="${stroke}" stroke-width="1.2" stroke-dasharray="3 2" />
      </g>`,
      smart_firing_platform: `<g transform="translate(${x}, ${y})">
        <polygon points="-16,0 16,0 24,14 -24,14" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <line x1="-14" y1="14" x2="-34" y2="48" stroke="${stroke}" stroke-width="2" />
        <line x1="0" y1="14" x2="0" y2="48" stroke="${teal}" stroke-width="1.6" />
        <line x1="14" y1="14" x2="34" y2="48" stroke="${stroke}" stroke-width="2" />
      </g>`,
      trigger_removal: `<g transform="translate(${x}, ${y})">
        <circle cx="0" cy="0" r="9" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
        <path d="M -16 -6 Q -10 0 -16 6 M 16 -6 Q 10 0 16 6" fill="none" stroke="${stroke}" stroke-width="1.2" />
      </g>`,

      // === FORDON & DRÖNARE ===
      weapon_mount: `<g transform="translate(${x}, ${y})">
        <polygon points="-22,0 -16,-16 18,-16 24,0" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
        <rect x="18" y="-13" width="44" height="5" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />
        <rect x="18" y="-6" width="36" height="4" fill="${fill}" stroke="${stroke}" stroke-width="1.2" />
      </g>`,
      heavy_turret: `<g transform="translate(${x}, ${y})">
        <polygon points="-30,0 -22,-22 24,-22 32,0" fill="${fill}" stroke="${stroke}" stroke-width="1.6" />
        <rect x="24" y="-18" width="60" height="7" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
        <rect x="24" y="-8" width="52" height="5" fill="${tealFill}" stroke="${teal}" stroke-width="1.2" />
        <circle cx="0" cy="-11" r="4" fill="${teal}" />
      </g>`,
      concealed_mount: `<g transform="translate(${x}, ${y})">
        <rect x="-20" y="-10" width="40" height="10" rx="2" fill="${tealFill}" stroke="${teal}" stroke-width="1.3" stroke-dasharray="4 2" />
        <line x1="-14" y1="-5" x2="28" y2="-5" stroke="${stroke}" stroke-width="1.5" />
      </g>`,
      armor_plating: `<g transform="translate(${x}, ${y})">
        <polygon points="-76,-14 76,-14 86,14 -86,14" fill="${fill}" stroke="${stroke}" stroke-width="1.4" stroke-dasharray="8 3" />
        <line x1="-40" y1="-14" x2="-46" y2="14" stroke="${stroke}" stroke-width="1" />
        <line x1="0" y1="-14" x2="0" y2="14" stroke="${stroke}" stroke-width="1" />
        <line x1="40" y1="-14" x2="46" y2="14" stroke="${stroke}" stroke-width="1" />
      </g>`,
      ram_plate: `<g transform="translate(${x}, ${y})">
        <polygon points="88,-16 112,-10 118,12 88,18" fill="${fill}" stroke="${stroke}" stroke-width="1.8" />
        <line x1="94" y1="-8" x2="110" y2="-4" stroke="${teal}" stroke-width="1.2" />
        <line x1="94" y1="6" x2="112" y2="8" stroke="${teal}" stroke-width="1.2" />
      </g>`,
      chameleon_veh: `<g transform="translate(${x}, ${y})">
        <polygon points="-82,-16 82,-16 90,16 -90,16" fill="${tealFill}" stroke="${teal}" stroke-width="1.3" stroke-dasharray="5 3" />
        <polygon points="-24,-8 0,-18 24,-8 24,8 0,18 -24,8" fill="none" stroke="${teal}" stroke-width="1.1" />
      </g>`,
      turbo_offroad: `<g transform="translate(${x}, ${y})">
        <circle cx="-54" cy="0" r="18" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-dasharray="5 3" />
        <circle cx="54" cy="0" r="18" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-dasharray="5 3" />
        <line x1="-34" y1="-8" x2="34" y2="-8" stroke="${stroke}" stroke-width="1.2" />
      </g>`,
      run_flat_tires: `<g transform="translate(${x}, ${y})">
        <circle cx="-60" cy="4" r="20" fill="none" stroke="${stroke}" stroke-width="2" stroke-dasharray="6 3" />
        <circle cx="-60" cy="4" r="11" fill="none" stroke="${teal}" stroke-width="1.2" />
        <circle cx="60" cy="4" r="20" fill="none" stroke="${stroke}" stroke-width="2" stroke-dasharray="6 3" />
        <circle cx="60" cy="4" r="11" fill="none" stroke="${teal}" stroke-width="1.2" />
      </g>`,
      nitro_turbo: `<g transform="translate(${x}, ${y})">
        <rect x="-32" y="-9" width="44" height="18" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
        <path d="M -32 0 L -54 -6 L -48 0 L -54 6 Z" fill="${tealFill}" stroke="${teal}" stroke-width="1.3" />
        <line x1="-18" y1="-9" x2="-18" y2="9" stroke="${stroke}" stroke-width="1" />
      </g>`,
      spoof_chip: `<g transform="translate(${x}, ${y})">
        <rect x="-14" y="-14" width="28" height="28" rx="3" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
        <line x1="-20" y1="-6" x2="-14" y2="-6" stroke="${stroke}" stroke-width="1.4" />
        <line x1="-20" y1="6" x2="-14" y2="6" stroke="${stroke}" stroke-width="1.4" />
        <line x1="14" y1="-6" x2="20" y2="-6" stroke="${stroke}" stroke-width="1.4" />
        <line x1="14" y1="6" x2="20" y2="6" stroke="${stroke}" stroke-width="1.4" />
        <circle cx="0" cy="0" r="5" fill="${stroke}" />
      </g>`,
      morphing_plate: `<g transform="translate(${x}, ${y})">
        <rect x="-26" y="-8" width="52" height="16" rx="2" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
        <line x1="-18" y1="0" x2="18" y2="0" stroke="${stroke}" stroke-width="1.4" stroke-dasharray="6 3" />
      </g>`,
      drone_rack: `<g transform="translate(${x}, ${y})">
        <rect x="-36" y="-14" width="72" height="14" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <line x1="-24" y1="-14" x2="-24" y2="-22" stroke="${teal}" stroke-width="1.5" />
        <line x1="24" y1="-14" x2="24" y2="-22" stroke="${teal}" stroke-width="1.5" />
        <line x1="-34" y1="-22" x2="-14" y2="-22" stroke="${teal}" stroke-width="1.6" />
        <line x1="14" y1="-22" x2="34" y2="-22" stroke="${teal}" stroke-width="1.6" />
      </g>`,
      rigger_cocoon: `<g transform="translate(${x}, ${y})">
        <ellipse cx="0" cy="0" rx="34" ry="18" fill="${tealFill}" stroke="${teal}" stroke-width="1.6" />
        <ellipse cx="0" cy="0" rx="20" ry="10" fill="${fill}" stroke="${stroke}" stroke-width="1.2" stroke-dasharray="5 3" />
      </g>`,
      ecm_jammer: `<g transform="translate(${x}, ${y})">
        <polygon points="-14,0 0,-18 14,0" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <path d="M -22 -14 Q 0 -30 22 -14 M -14 -8 Q 0 -20 14 -8" fill="none" stroke="${teal}" stroke-width="1.2" stroke-dasharray="4 2" />
      </g>`,
      smuggling_bay: `<g transform="translate(${x}, ${y})">
        <rect x="-36" y="-10" width="72" height="20" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4" stroke-dasharray="5 3" />
        <line x1="-24" y1="0" x2="24" y2="0" stroke="${teal}" stroke-width="1.2" />
      </g>`,
      amphibious_kit: `<g transform="translate(${x}, ${y})">
        <polygon points="-64,8 64,8 52,22 -52,22" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
        <path d="M -46 26 Q -22 20 0 26 Q 22 32 46 26" fill="none" stroke="${teal}" stroke-width="1.2" />
      </g>`,
      sun_cell: `<g transform="translate(${x}, ${y})">
        <rect x="-44" y="-12" width="88" height="10" rx="1" fill="${tealFill}" stroke="${teal}" stroke-width="1.3" />
        <line x1="-22" y1="-12" x2="-22" y2="-2" stroke="${teal}" stroke-width="1" />
        <line x1="0" y1="-12" x2="0" y2="-2" stroke="${teal}" stroke-width="1" />
        <line x1="22" y1="-12" x2="22" y2="-2" stroke="${teal}" stroke-width="1" />
      </g>`,
      sensor_array: `<g transform="translate(${x}, ${y})">
        <line x1="0" y1="0" x2="0" y2="-20" stroke="${teal}" stroke-width="1.6" />
        <ellipse cx="0" cy="-22" rx="16" ry="6" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
        <path d="M -24 -28 Q 0 -38 24 -28" fill="none" stroke="${teal}" stroke-width="1" stroke-dasharray="3 2" />
      </g>`,

      // === RUSTNING ===
      ruthenium: `<g transform="translate(${x}, ${y})">
        <polygon points="-36,-34 36,-34 44,34 -44,34" fill="${tealFill}" stroke="${teal}" stroke-width="1.2" stroke-dasharray="4 3" />
        <polygon points="-14,-12 0,-20 14,-12 14,4 0,12 -14,4" fill="none" stroke="${teal}" stroke-width="1" />
      </g>`,
      electrochromic: `<g transform="translate(${x}, ${y})">
        <rect x="-34" y="-26" width="68" height="52" rx="4" fill="${tealFill}" stroke="${teal}" stroke-width="1.3" stroke-dasharray="6 3" />
        <line x1="-26" y1="-14" x2="26" y2="14" stroke="${stroke}" stroke-width="1.2" />
        <line x1="-26" y1="14" x2="26" y2="-14" stroke="${teal}" stroke-width="1.2" />
      </g>`,
      thermal_damping: `<g transform="translate(${x}, ${y})">
        <polygon points="-32,-24 32,-24 38,24 -38,24" fill="${tealFill}" stroke="${teal}" stroke-width="1.3" />
        <path d="M -22 -8 Q 0 -18 22 -8 M -22 8 Q 0 -2 22 8" fill="none" stroke="${stroke}" stroke-width="1.2" stroke-dasharray="4 2" />
      </g>`,
      chemical_seal: `<g transform="translate(${x}, ${y})">
        <rect x="-34" y="-32" width="68" height="64" rx="10" fill="none" stroke="${teal}" stroke-width="1.8" stroke-dasharray="8 3" />
        <circle cx="0" cy="-22" r="5" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />
      </g>`,
      shock_frills: `<g transform="translate(${x}, ${y})">
        <polyline points="-38,-18 -26,-26 -14,-14 -2,-26 10,-14 22,-26 34,-18" fill="none" stroke="${teal}" stroke-width="1.6" />
        <polyline points="-38,18 -26,26 -14,14 -2,26 10,14 22,26 34,18" fill="none" stroke="${stroke}" stroke-width="1.4" />
      </g>`,
      gel_packs: `<g transform="translate(${x}, ${y})">
        <rect x="-28" y="-14" width="24" height="28" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <rect x="4" y="-14" width="24" height="28" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
      </g>`,
      nonconductivity: `<g transform="translate(${x}, ${y})">
        <rect x="-30" y="-26" width="60" height="52" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />
        <line x1="-30" y1="0" x2="30" y2="0" stroke="${teal}" stroke-width="1" stroke-dasharray="4 3" />
        <line x1="0" y1="-26" x2="0" y2="26" stroke="${teal}" stroke-width="1" stroke-dasharray="4 3" />
      </g>`,
      fire_lining: `<g transform="translate(${x}, ${y})">
        <polygon points="-28,-24 28,-24 34,24 -34,24" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
        <path d="M 0 -14 C 10 -4 10 8 0 14 C -10 8 -10 -4 0 -14 Z" fill="none" stroke="${stroke}" stroke-width="1.3" />
      </g>`,
      insulation_lining: `<g transform="translate(${x}, ${y})">
        <rect x="-30" y="-26" width="60" height="52" rx="6" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
        <line x1="-18" y1="-12" x2="18" y2="12" stroke="${teal}" stroke-width="1.2" />
        <line x1="18" y1="-12" x2="-18" y2="12" stroke="${teal}" stroke-width="1.2" />
      </g>`,
      concealed_holster: `<g transform="translate(${x}, ${y})">
        <polygon points="-16,-14 14,-14 20,16 -8,16" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <line x1="-8" y1="-6" x2="10" y2="-6" stroke="${teal}" stroke-width="1.2" />
      </g>`,
      ballistic_hud: `<g transform="translate(${x}, ${y})">
        <polygon points="-24,-10 24,-10 20,10 -20,10" fill="${tealFill}" stroke="${teal}" stroke-width="1.5" />
        <circle cx="10" cy="0" r="3" fill="${stroke}" />
      </g>`,
      env_lining: `<g transform="translate(${x}, ${y})">
        <rect x="-32" y="-30" width="64" height="60" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="1.3" stroke-dasharray="6 3" />
        <line x1="-24" y1="-10" x2="24" y2="-10" stroke="${stroke}" stroke-width="1" />
        <line x1="-24" y1="10" x2="24" y2="10" stroke="${stroke}" stroke-width="1" />
      </g>`,
      tactical_rig: `<g transform="translate(${x}, ${y})">
        <rect x="-26" y="-8" width="16" height="22" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />
        <rect x="-4" y="-8" width="16" height="22" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />
        <rect x="18" y="-8" width="16" height="22" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />
      </g>`,

      // === CYBERWARE & IMPLANTAT ===
      cyber_armor: `<g transform="translate(${x}, ${y})">
        <polygon points="-48,-16 48,-16 54,16 -54,16" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
        <line x1="-18" y1="-16" x2="-18" y2="16" stroke="${stroke}" stroke-width="1" />
        <line x1="18" y1="-16" x2="18" y2="16" stroke="${stroke}" stroke-width="1" />
      </g>`,
      cyber_servo: `<g transform="translate(${x}, ${y})">
        <rect x="-34" y="-8" width="68" height="16" rx="3" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
        <circle cx="-22" cy="0" r="4" fill="${teal}" />
        <circle cx="22" cy="0" r="4" fill="${teal}" />
      </g>`,
      cyber_holster: `<g transform="translate(${x}, ${y})">
        <rect x="-26" y="-12" width="52" height="24" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="1.4" stroke-dasharray="6 3" />
        <polygon points="-14,-4 12,-4 16,4 -14,4" fill="${tealFill}" stroke="${teal}" stroke-width="1.2" />
      </g>`,
      smuggling_limb: `<g transform="translate(${x}, ${y})">
        <rect x="-28" y="-10" width="56" height="20" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.3" stroke-dasharray="4 3" />
        <circle cx="0" cy="0" r="4" fill="${teal}" />
      </g>`,
      hydraulic_jacks: `<g transform="translate(${x}, ${y})">
        <rect x="-18" y="-22" width="12" height="44" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <rect x="6" y="-22" width="12" height="44" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <line x1="-18" y1="0" x2="18" y2="0" stroke="${teal}" stroke-width="1.5" />
      </g>`,
      gyro_mount: `<g transform="translate(${x}, ${y})">
        <circle cx="0" cy="0" r="18" fill="none" stroke="${stroke}" stroke-width="1.5" />
        <ellipse cx="0" cy="0" rx="18" ry="7" fill="none" stroke="${teal}" stroke-width="1.3" />
        <circle cx="0" cy="0" r="4" fill="${teal}" />
      </g>`,
      cyber_weapon_bay: `<g transform="translate(${x}, ${y})">
        <polygon points="-18,-7 32,-7 46,0 32,7 -18,7" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
        <line x1="-8" y1="0" x2="36" y2="0" stroke="${teal}" stroke-width="1.2" />
      </g>`,
      smartlink_lens: `<g transform="translate(${x}, ${y})">
        <circle cx="0" cy="0" r="18" fill="none" stroke="${teal}" stroke-width="1.5" stroke-dasharray="5 3" />
        <line x1="-24" y1="0" x2="-8" y2="0" stroke="${stroke}" stroke-width="1.3" />
        <line x1="8" y1="0" x2="24" y2="0" stroke="${stroke}" stroke-width="1.3" />
        <circle cx="0" cy="0" r="4" fill="${stroke}" />
      </g>`,
      thermo_lens: `<g transform="translate(${x}, ${y})">
        <circle cx="0" cy="0" r="16" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
        <circle cx="0" cy="0" r="8" fill="${tealFill}" stroke="${teal}" stroke-width="1.2" />
      </g>`,
      lowlight_lens: `<g transform="translate(${x}, ${y})">
        <circle cx="0" cy="0" r="16" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
        <path d="M -6 -8 A 10 10 0 1 0 8 6 A 7 7 0 1 1 -6 -8 Z" fill="${stroke}" opacity="0.85" />
      </g>`,
      audio_damper: `<g transform="translate(${x}, ${y})">
        <rect x="-18" y="-12" width="36" height="24" rx="4" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
        <line x1="-10" y1="0" x2="10" y2="0" stroke="${stroke}" stroke-width="1.8" />
      </g>`,
      spatial_rec: `<g transform="translate(${x}, ${y})">
        <circle cx="0" cy="0" r="18" fill="none" stroke="${stroke}" stroke-width="1.2" stroke-dasharray="4 3" />
        <circle cx="0" cy="0" r="9" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
        <circle cx="12" cy="-10" r="2.5" fill="${stroke}" />
      </g>`,

      // === ELEKTRONIK, OPTIK & MATRIX ===
      program_carrier: `<g transform="translate(${x}, ${y})">
        <rect x="-22" y="-12" width="44" height="24" rx="2" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
        <line x1="-14" y1="-12" x2="-14" y2="12" stroke="${stroke}" stroke-width="1.2" />
        <line x1="0" y1="-12" x2="0" y2="12" stroke="${stroke}" stroke-width="1.2" />
        <line x1="14" y1="-12" x2="14" y2="12" stroke="${stroke}" stroke-width="1.2" />
      </g>`,
      hardened_case: `<g transform="translate(${x}, ${y})">
        <rect x="-46" y="-26" width="92" height="52" rx="4" fill="none" stroke="${stroke}" stroke-width="2" stroke-dasharray="10 4" />
        <circle cx="-40" cy="-20" r="2.5" fill="${stroke}" />
        <circle cx="40" cy="-20" r="2.5" fill="${stroke}" />
        <circle cx="-40" cy="20" r="2.5" fill="${stroke}" />
        <circle cx="40" cy="20" r="2.5" fill="${stroke}" />
      </g>`,
      sim_module: `<g transform="translate(${x}, ${y})">
        <polygon points="-20,-10 20,-10 26,0 20,10 -20,10 -26,0" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
        <polyline points="-14,0 -6,-6 4,6 14,0" fill="none" stroke="${stroke}" stroke-width="1.4" />
      </g>`,
      matrix_dongle: `<g transform="translate(${x}, ${y})">
        <rect x="0" y="-7" width="32" height="14" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <rect x="-8" y="-4" width="8" height="8" fill="${tealFill}" stroke="${teal}" stroke-width="1.2" />
        <circle cx="24" cy="0" r="2.5" fill="${teal}" />
      </g>`,
      signal_scrub: `<g transform="translate(${x}, ${y})">
        <line x1="0" y1="8" x2="0" y2="-22" stroke="${teal}" stroke-width="1.8" />
        <path d="M -16 -14 Q 0 -28 16 -14 M -10 -8 Q 0 -18 10 -8" fill="none" stroke="${stroke}" stroke-width="1.2" />
      </g>`,
      trode_net: `<g transform="translate(${x}, ${y})">
        <ellipse cx="0" cy="0" rx="24" ry="14" fill="none" stroke="${teal}" stroke-width="1.4" stroke-dasharray="5 3" />
        <circle cx="-24" cy="0" r="3" fill="${stroke}" />
        <circle cx="24" cy="0" r="3" fill="${stroke}" />
        <circle cx="0" cy="-14" r="3" fill="${stroke}" />
      </g>`,
      biometric_lock: `<g transform="translate(${x}, ${y})">
        <circle cx="0" cy="0" r="14" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <circle cx="0" cy="0" r="8" fill="none" stroke="${teal}" stroke-width="1.2" stroke-dasharray="3 2" />
        <circle cx="0" cy="0" r="3" fill="${teal}" />
      </g>`,
      sat_link: `<g transform="translate(${x}, ${y})">
        <path d="M -18 -14 Q 0 6 18 -14" fill="${tealFill}" stroke="${teal}" stroke-width="1.6" />
        <line x1="0" y1="-4" x2="0" y2="-22" stroke="${stroke}" stroke-width="1.5" />
        <circle cx="0" cy="-22" r="3" fill="${stroke}" />
      </g>`,
      optic_node: `<g transform="translate(${x}, ${y})">
        <circle cx="0" cy="0" r="14" fill="${tealFill}" stroke="${teal}" stroke-width="1.5" />
        <circle cx="0" cy="0" r="5" fill="${teal}" />
        <line x1="-20" y1="0" x2="20" y2="0" stroke="${teal}" stroke-width="0.9" />
      </g>`,
      audio_node: `<g transform="translate(${x}, ${y})">
        <path d="M -18 -12 Q -8 0 -18 12 M 18 -12 Q 8 0 18 12" fill="none" stroke="${stroke}" stroke-width="1.6" />
        <circle cx="0" cy="0" r="6" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />
      </g>`,
      sensor_node: `<g transform="translate(${x}, ${y})">
        <circle cx="0" cy="0" r="16" fill="none" stroke="${teal}" stroke-width="1.3" stroke-dasharray="4 3" />
        <circle cx="0" cy="0" r="7" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
      </g>`
    };

    return LAYERS[layerKey] || "";
  }

  /**
   * Renderar samtliga installerade mod-lager på en ritning mot dess ankarpunkter.
   * @param {string} domain
   * @param {Record<string, [number, number]>} anchors
   * @param {Array<{ name?: string, mount?: string } | string>} installedMods
   * @param {{ modStroke?: string, modFill?: string, activeStroke?: string }} [palette]
   */
  function renderInstalledModLayers(domain, anchors, installedMods, palette) {
    if (!Array.isArray(installedMods) || !installedMods.length) return { svg: "", rendered: [], replacesStock: false, shortensBarrel: false };
    const map = anchors && typeof anchors === "object" ? anchors : {};
    const seen = new Set();
    const parts = [];
    const rendered = [];
    let replacesStock = false;
    let shortensBarrel = false;

    for (const m of installedMods) {
      const name = typeof m === "string" ? m : String(m?.name || "");
      const mount = typeof m === "object" && m ? String(m.mount || "") : "";
      const cls = classifyModLayer(name, mount, domain);
      if (!cls) continue;
      if (cls.replacesStock) replacesStock = true;
      if (cls.shortensBarrel) shortensBarrel = true;
      const dedupKey = `${cls.anchorKey}:${cls.layerKey}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      const pt = map[cls.anchorKey] || map.stock || map.internal || map.sensor || map.lining || [460, 110];
      const svg = renderModSvg(cls.layerKey, pt[0], pt[1], palette);
      if (svg) {
        parts.push(`<g data-swn-mod-layer="${cls.layerKey}" data-swn-mod-anchor="${cls.anchorKey}">${svg}</g>`);
        rendered.push({ ...cls, x: pt[0], y: pt[1], sourceName: name });
      }
    }
    return { svg: parts.join("\n"), rendered, replacesStock, shortensBarrel };
  }

  return {
    classifyModLayer,
    renderModSvg,
    renderInstalledModLayers
  };
})();
