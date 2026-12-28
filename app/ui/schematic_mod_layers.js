// @ts-check
/**
 * SIXTH WORLD NEXUS UI - v3.0 (3.1): DYNAMISKA VISUELLA MOD-LAGER (SVG)
 * ~26 återanvändbara taktiska CAD-modlager (#F0C06E amber / #5EEAD4 teal) som snäpper direkt
 * mot standardiserade [x, y]-ankarpunkter på vapen, fordon/drönare, rustning, optik & cyberlimbs.
 * 100 % offline, noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5SchematicModLayers = (function () {
  /**
   * @typedef {{ layerKey: string, anchorKey: string, label: string }} ModClassification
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
      // Barrel
      if (/sawed[- ]?off|shortbarrel/i.test(nm)) {
        const alsoStock = /stock removal/i.test(nm);
        return { layerKey: "stock_removal", anchorKey: alsoStock ? "stockMount" : "barrel", label: alsoStock ? "Sawed-Off + No Stock" : "Sawed-Off Barrel", replacesStock: alsoStock, shortensBarrel: true };
      }
      if (/silencer|suppressor|sound suppress/i.test(nm)) return { layerKey: "silencer", anchorKey: "barrel", label: "Suppressor" };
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
      if (/folding|collapsible|retractable|skeleton|custom stock|stock/i.test(nm)) return { layerKey: "folding_stock", anchorKey: "stockMount", label: "Folding Stock", replacesStock: true };

      // Icke-fysiska / elektroniska moddar (Weapon Commlink, Safe Target, Special Mod, etc.) ritas ej som falska lådor — de visas rent via callout-pinnen!
      return null;
    }

    if (dom === "vehicle") {
      if (/weapon mount|turret|heavy mount|standard mount|flexible|remote/i.test(nm)) return { layerKey: "weapon_mount", anchorKey: "turret", label: "Weapon Mount" };
      if (/armor|armour|ram plate|concealed armor|personal armor|reinforced/i.test(nm)) return { layerKey: "armor_plating", anchorKey: "armor", label: "Armor Plating" };
      if (/chameleon|ruthenium|signature|spoof|ecm|eccm|sensor|radar|gridlink|rigger/i.test(nm)) return { layerKey: "sensor_array", anchorKey: "sensor", label: "Sensor / EW" };
      if (/turbo|engine|speed|off[- ]?road|handling|tire|run[- ]?flat|acceleration|nitro|smuggling/i.test(nm)) return { layerKey: "turbo_offroad", anchorKey: "powertrain", label: "Powertrain" };
      return { layerKey: "sensor_array", anchorKey: "sensor", label: "Vehicle Mod" };
    }

    if (dom === "armor") {
      if (/ruthenium|chameleon|thermal damp|stealth/i.test(nm)) return { layerKey: "ruthenium", anchorKey: "coating", label: "Ruthenium Grid" };
      if (/fire|chemical|nonconduct|insulat|radiation|seal/i.test(nm)) return { layerKey: "env_lining", anchorKey: "lining", label: "Env. Lining" };
      return { layerKey: "tactical_rig", anchorKey: "tactical", label: "Tactical Mod" };
    }

    if (dom === "aug" || dom === "cyberware") {
      if (/armor|armour|plating|bulk/i.test(nm)) return { layerKey: "cyber_armor", anchorKey: "plating", label: "Cyber Armor" };
      if (/strength|agility|hydraulic|skimmer|blade|spur|gun|smuggling|compartment|grapple/i.test(nm)) return { layerKey: "cyber_servo", anchorKey: "servo", label: "Servo / Bay" };
      if (/vision|thermographic|low[- ]?light|smartlink|flare|magnif|camera/i.test(nm)) return { layerKey: "optic_node", anchorKey: "lens", label: "Optic Node" };
      if (/audio|damper|select sound|spatial|balance/i.test(nm)) return { layerKey: "audio_node", anchorKey: "audio", label: "Audio Node" };
      return { layerKey: "cyber_servo", anchorKey: "servo", label: "Aug Mod" };
    }

    // Electronics / Gear
    if (/vision|thermographic|low[- ]?light|flare|magnif|smartlink|camera/i.test(nm)) return { layerKey: "optic_node", anchorKey: "lens", label: "Optic Node" };
    if (/audio|mic|sound|damper|spatial/i.test(nm)) return { layerKey: "audio_node", anchorKey: "audio", label: "Audio Node" };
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
      // === VAPEN ===
      silencer: `<g transform="translate(${x}, ${y})">
        <rect x="0" y="-7" width="66" height="14" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />
        <line x1="16" y1="-7" x2="16" y2="7" stroke="${stroke}" stroke-width="0.9" />
        <line x1="34" y1="-7" x2="34" y2="7" stroke="${stroke}" stroke-width="0.9" />
        <line x1="52" y1="-7" x2="52" y2="7" stroke="${stroke}" stroke-width="0.9" />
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

      // === FORDON & DRÖNARE ===
      weapon_mount: `<g transform="translate(${x}, ${y})">
        <polygon points="-22,0 -16,-16 18,-16 24,0" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
        <rect x="18" y="-13" width="44" height="5" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />
        <rect x="18" y="-6" width="36" height="4" fill="${fill}" stroke="${stroke}" stroke-width="1.2" />
      </g>`,
      armor_plating: `<g transform="translate(${x}, ${y})">
        <polygon points="-76,-14 76,-14 86,14 -86,14" fill="${fill}" stroke="${stroke}" stroke-width="1.4" stroke-dasharray="8 3" />
        <line x1="-40" y1="-14" x2="-46" y2="14" stroke="${stroke}" stroke-width="1" />
        <line x1="0" y1="-14" x2="0" y2="14" stroke="${stroke}" stroke-width="1" />
        <line x1="40" y1="-14" x2="46" y2="14" stroke="${stroke}" stroke-width="1" />
      </g>`,
      turbo_offroad: `<g transform="translate(${x}, ${y})">
        <circle cx="-54" cy="0" r="18" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-dasharray="5 3" />
        <circle cx="54" cy="0" r="18" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-dasharray="5 3" />
        <line x1="-34" y1="-8" x2="34" y2="-8" stroke="${stroke}" stroke-width="1.2" />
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

      // === OPTIK, ELEKTRONIK & CYBERLIMBS ===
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
      </g>`,
      cyber_armor: `<g transform="translate(${x}, ${y})">
        <polygon points="-48,-16 48,-16 54,16 -54,16" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
        <line x1="-18" y1="-16" x2="-18" y2="16" stroke="${stroke}" stroke-width="1" />
        <line x1="18" y1="-16" x2="18" y2="16" stroke="${stroke}" stroke-width="1" />
      </g>`,
      cyber_servo: `<g transform="translate(${x}, ${y})">
        <rect x="-34" y="-8" width="68" height="16" rx="3" fill="${tealFill}" stroke="${teal}" stroke-width="1.4" />
        <circle cx="-22" cy="0" r="4" fill="${teal}" />
        <circle cx="22" cy="0" r="4" fill="${teal}" />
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
