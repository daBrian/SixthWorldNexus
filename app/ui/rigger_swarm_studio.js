/**
 * SIXTH WORLD NEXUS UI - FAS 3 (3.8): RIGGER 5.0 RCC SWARM SVG DASHBOARD
 * - 4 monokroma fordonsklass-wireframes (Bike, Car/Van, Rotor Drone, Anthro-Drone)
 * - 6 Rigger 5.0 mod-slot-staplar (Power Train, Protection, Weapons, Body, Electromagnetic, Cosmetic)
 * - 3-vägs kontrolläge: AUTONOMOUS <-> REMOTE AR <-> JUMPED-IN VR
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5RiggerSwarmStudio = (function() {
  const VEHICLE_CLASSES = {
    bike:        { id: "bike",        label: "Bike / Cycle" },
    car_van:     { id: "car_van",     label: "Car / Van" },
    rotor_drone: { id: "rotor_drone", label: "Rotor Drone" },
    anthro_drone:{ id: "anthro_drone",label: "Anthro-Drone" }
  };

  const MOD_CATEGORIES = [
    { key: "powertrain", label: "Power Train" },
    { key: "protection", label: "Protection" },
    { key: "weapons", label: "Weapons" },
    { key: "body", label: "Body" },
    { key: "electromagnetic", label: "Electromagnetic" },
    { key: "cosmetic", label: "Cosmetic" }
  ];

  let controlMode = "autonomous"; // autonomous | remote_ar | jumped_in_vr
  let selectedClass = "rotor_drone";
  let manualClassOverride = false;
  let selectedVehicleIdx = 0;

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function detectVehicleClass(v) {
    const blob = `${v?.category || ""} ${v?.name || ""}`.toLowerCase();
    if (/anthro|biped|duelist|mannequin|humanoid|krieger|direktions/i.test(blob)) return "anthro_drone";
    if (/bike|cycle|scooter|mirage|scorpion|dodge\s*scoot|yamaha\s*growler|harley/i.test(blob)) return "bike";
    if (v?.isDrone || /drone|roto|fly-spy|doberman|steel\s*lynx|dalmatian|pelican|kestrel|hornet|vtol|rotor/i.test(blob)) return "rotor_drone";
    return "car_van";
  }

  function setControlMode(mode) {
    if (mode === "autonomous" || mode === "remote_ar" || mode === "jumped_in_vr") {
      controlMode = mode;
      window.AppStore?.update(() => {});
    }
  }

  function setSelectedClass(cls) {
    if (VEHICLE_CLASSES[cls]) {
      selectedClass = cls;
      manualClassOverride = true;
      window.AppStore?.update(() => {});
    }
  }

  function selectVehicle(idx) {
    selectedVehicleIdx = Math.max(0, parseInt(String(idx), 10) || 0);
    manualClassOverride = false;
    window.AppStore?.update(() => {});
  }

  function computeModSlotBars(vehicle) {
    if (vehicle?.modSlots && typeof vehicle.modSlots === "object" && Object.keys(vehicle.modSlots).length > 0) {
      return Object.entries(vehicle.modSlots).map(([label, slot]) => ({
        key: label.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
        label,
        used: Math.max(0, Number(slot?.used ?? 0)),
        max: Math.max(1, Number(slot?.max ?? 1))
      }));
    }
    const maxSlots = Math.max(1, Number(vehicle?.stats?.body ?? vehicle?.body ?? 4));
    const mods = (vehicle?.mods && !Array.isArray(vehicle.mods)) ? vehicle.mods : {};
    return MOD_CATEGORIES.map(c => ({
      key: c.key,
      label: c.label,
      used: Math.max(0, Number(mods[c.key] || 0)),
      max: maxSlots
    }));
  }

  function renderVehicleWireframe(classId, vehicle) {
    const cls = VEHICLE_CLASSES[classId] ? classId : "car_van";
    const v = vehicle || {};
    const modeLabel = controlMode === "jumped_in_vr" ? "VR JUMPED-IN" : (controlMode === "remote_ar" ? "REMOTE AR" : "AUTONOMOUS");
    const accent = controlMode === "jumped_in_vr" ? "#F0C06E" : "#7AD4E6";
    const installed = Array.isArray(v.installedMods) ? v.installedMods : [];
    const hasWeapons = Boolean(v.mountedWeaponInfo)
      || Number(v.modSlots?.Weapons?.used || 0) > 0
      || Number(v.mods?.weapons || 0) > 0
      || (Array.isArray(v.weapons) && v.weapons.length > 0)
      || installed.some(m => m.category === "Weapons" || /weapon|mount|turret/i.test(m.name || ""));
    const gridId = `swn-rig-grid-${cls}`;
    const glowId = `swn-rig-glow-${cls}`;

    let shape = "";
    if (cls === "bike") {
      // Cyberpunk Street Racing Bike (Suzuki Mirage / Akira-profil)
      shape = `
        <!-- Forward LIDAR / Headlight Cone -->
        <polygon points="242,74 304,50 304,96" fill="${accent}" fill-opacity="0.09" />
        <line x1="242" y1="74" x2="300" y2="54" stroke="${accent}" stroke-width="0.8" stroke-dasharray="3 2" opacity="0.65" />
        <line x1="242" y1="74" x2="300" y2="92" stroke="${accent}" stroke-width="0.8" stroke-dasharray="3 2" opacity="0.65" />
        <!-- Rear Armored Wheel -->
        <circle cx="84" cy="102" r="24" fill="#111722" stroke="#8FA7B8" stroke-width="2.2" />
        <circle cx="84" cy="102" r="16" fill="none" stroke="${accent}" stroke-width="1.2" stroke-dasharray="6 3" opacity="0.85" />
        <circle cx="84" cy="102" r="6" fill="#1C2636" stroke="#8FA7B8" stroke-width="1.2" />
        <!-- Front Armored Wheel -->
        <circle cx="234" cy="102" r="24" fill="#111722" stroke="#8FA7B8" stroke-width="2.2" />
        <circle cx="234" cy="102" r="16" fill="none" stroke="${accent}" stroke-width="1.2" stroke-dasharray="6 3" opacity="0.85" />
        <circle cx="234" cy="102" r="6" fill="#1C2636" stroke="#8FA7B8" stroke-width="1.2" />
        <!-- Rear Swingarm & Twin Exhaust -->
        <path d="M 84 102 L 136 96 L 144 82 L 96 86 Z" fill="#18202E" stroke="#64788E" stroke-width="1.1" />
        <path d="M 64 90 L 116 92 L 118 98 L 62 96 Z" fill="#232D3F" stroke="${accent}" stroke-width="0.9" opacity="0.85" />
        <!-- Low-Slung Angular Aero Chassis & Fairing -->
        <path d="M 78 72 L 114 70 L 138 78 L 166 76 L 194 56 L 234 62 L 248 76 L 236 86 L 214 96 L 136 98 L 112 84 L 74 78 Z" fill="#151D2B" stroke="#C4D4E4" stroke-width="1.5" stroke-linejoin="round" />
        <!-- Swept Aero Windscreen & Visor -->
        <path d="M 188 57 L 214 42 L 236 58 L 228 62 L 194 58 Z" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="1.2" />
        <!-- Engine Block & Intake Vents -->
        <path d="M 138 80 L 186 78 L 194 94 L 142 95 Z" fill="#0E131D" stroke="#4D6075" stroke-width="1" />
        <line x1="150" y1="84" x2="182" y2="83" stroke="${accent}" stroke-width="0.9" opacity="0.7" />
        <line x1="152" y1="89" x2="180" y2="88" stroke="${accent}" stroke-width="0.9" opacity="0.7" />
        <!-- Front Hydraulic Fork & Headlight Node -->
        <line x1="204" y1="54" x2="234" y2="102" stroke="#9FB5C9" stroke-width="2.2" />
        <line x1="210" y1="56" x2="238" y2="100" stroke="#4D6075" stroke-width="1.1" />
        <circle cx="242" cy="74" r="2.8" fill="${accent}" />
        ${hasWeapons ? `<circle cx="164" cy="76" r="3" fill="none" stroke="#F0C06E" stroke-width="1.1" /><line x1="164" y1="73" x2="152" y2="42" stroke="#F0C06E" stroke-width="0.75" opacity="0.7" /><text x="98" y="39" fill="#F0C06E" font-size="7.5" font-family="monospace">WEAPON MOUNT</text>` : ""}
      `;
    } else if (cls === "car_van") {
      // Armored Tactical Van / Interceptor (Ares Roadmaster / Bulldog)
      shape = `
        <!-- Forward LIDAR Fan -->
        <polygon points="274,88 310,66 310,108" fill="${accent}" fill-opacity="0.09" />
        <line x1="274" y1="88" x2="308" y2="70" stroke="${accent}" stroke-width="0.8" stroke-dasharray="3 2" opacity="0.65" />
        <line x1="274" y1="88" x2="308" y2="104" stroke="${accent}" stroke-width="0.8" stroke-dasharray="3 2" opacity="0.65" />
        <!-- Armored Chassis Body -->
        <path d="M 46 106 L 46 56 L 62 44 L 194 44 L 234 64 L 272 72 L 278 96 L 268 108 L 246 108 L 238 92 L 204 92 L 196 108 L 116 108 L 108 92 L 74 92 L 66 108 Z" fill="#151D2B" stroke="#C4D4E4" stroke-width="1.5" stroke-linejoin="round" />
        <!-- Roof Turret / Sensor Pod (endast om vapen installerade) -->
        ${hasWeapons ? `
          <path d="M 122 44 L 130 34 L 166 34 L 174 44 Z" fill="#1B2536" stroke="${accent}" stroke-width="1.1" />
          <line x1="166" y1="38" x2="196" y2="38" stroke="#F0C06E" stroke-width="1.8" />
          <circle cx="148" cy="39" r="2.2" fill="${accent}" />
          <line x1="158" y1="34" x2="174" y2="20" stroke="#F0C06E" stroke-width="0.75" opacity="0.75" />
          <text x="178" y="22" fill="#F0C06E" font-size="7.5" font-family="monospace">WEAPON MOUNT</text>
        ` : ""}
        <!-- Armored Windshield & Slit Windows -->
        <polygon points="192,49 228,66 196,67 186,49" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="1.1" />
        <rect x="64" y="51" width="114" height="15" rx="2" fill="#0D131D" stroke="#4F6378" stroke-width="1" />
        <line x1="102" y1="51" x2="102" y2="66" stroke="#4F6378" stroke-width="1" />
        <line x1="142" y1="51" x2="142" y2="66" stroke="#4F6378" stroke-width="1" />
        <!-- Side Armor Seam & Skirts -->
        <line x1="48" y1="78" x2="274" y2="78" stroke="#4F6378" stroke-width="0.9" stroke-dasharray="6 3" />
        <rect x="122" y="84" width="66" height="14" fill="#101622" stroke="#3D4F63" stroke-width="0.9" />
        <!-- Heavy Armored Wheels -->
        <circle cx="91" cy="108" r="17" fill="#101520" stroke="#8FA7B8" stroke-width="2.2" />
        <circle cx="91" cy="108" r="10" fill="none" stroke="${accent}" stroke-width="1.1" stroke-dasharray="4 2" />
        <circle cx="91" cy="108" r="4" fill="#232F42" stroke="#8FA7B8" stroke-width="1" />
        <circle cx="221" cy="108" r="17" fill="#101520" stroke="#8FA7B8" stroke-width="2.2" />
        <circle cx="221" cy="108" r="10" fill="none" stroke="${accent}" stroke-width="1.1" stroke-dasharray="4 2" />
        <circle cx="221" cy="108" r="4" fill="#232F42" stroke="#8FA7B8" stroke-width="1" />
      `;
    } else if (cls === "rotor_drone") {
      // Military Coaxial / Twin-Duct Tactical Rotor Drone (MCT-Nissan Roto-Drone)
      shape = `
        <!-- Downward & Forward Sensor Cone -->
        <polygon points="160,92 108,134 212,134" fill="${accent}" fill-opacity="0.08" />
        <line x1="160" y1="92" x2="112" y2="132" stroke="${accent}" stroke-width="0.8" stroke-dasharray="3 2" opacity="0.6" />
        <line x1="160" y1="92" x2="208" y2="132" stroke="${accent}" stroke-width="0.8" stroke-dasharray="3 2" opacity="0.6" />
        <!-- High-RPM Rotor Disc Blur & Mast -->
        <ellipse cx="160" cy="38" rx="92" ry="7" fill="${accent}" fill-opacity="0.14" stroke="${accent}" stroke-width="1.1" stroke-dasharray="10 4" />
        <line x1="68" y1="38" x2="252" y2="38" stroke="${accent}" stroke-width="1.6" />
        <rect x="155" y="38" width="10" height="14" fill="#202B3D" stroke="#8FA7B8" stroke-width="1" />
        <!-- Swept Winglet / Duct Arms -->
        <path d="M 118 66 L 74 58 L 68 68 L 116 74 Z" fill="#182130" stroke="#7A92A8" stroke-width="1.1" />
        <path d="M 202 66 L 246 58 L 252 68 L 204 74 Z" fill="#182130" stroke="#7A92A8" stroke-width="1.1" />
        <!-- Angular Stealth Fuselage -->
        <path d="M 112 66 L 136 52 L 184 52 L 208 66 L 194 84 L 126 84 Z" fill="#151D2B" stroke="#C4D4E4" stroke-width="1.5" stroke-linejoin="round" />
        <!-- Fuselage Core Sensor Strip -->
        <rect x="136" y="62" width="48" height="10" rx="2" fill="#0D131D" stroke="${accent}" stroke-width="1" />
        <circle cx="160" cy="67" r="3" fill="${accent}" />
        <!-- Chin Optical Turret & Optional Weapon Mount -->
        <path d="M 144 84 L 176 84 L 170 96 L 150 96 Z" fill="#1C2638" stroke="${hasWeapons ? '#F0C06E' : '#8FA7B8'}" stroke-width="1.1" />
        ${hasWeapons ? `<line x1="172" y1="90" x2="206" y2="90" stroke="#F0C06E" stroke-width="2" /><line x1="194" y1="90" x2="226" y2="98" stroke="#F0C06E" stroke-width="0.75" opacity="0.75" /><text x="228" y="101" fill="#F0C06E" font-size="7.5" font-family="monospace">WEAPON MOUNT</text>` : ""}
        <!-- Tactical Landing Skids -->
        <path d="M 130 84 L 114 114 L 98 114 M 190 84 L 206 114 L 222 114" fill="none" stroke="#8FA7B8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
        <line x1="104" y1="114" x2="216" y2="114" stroke="#4D6075" stroke-width="1" stroke-dasharray="4 3" />
      `;
    } else {
      // Articulated Bipedal Tactical Anthro-Drone (Ares Duelist / Anthrodroid)
      shape = `
        <!-- Optical Targeting Cone -->
        <polygon points="160,30 122,12 198,12" fill="${accent}" fill-opacity="0.10" />
        <line x1="160" y1="30" x2="124" y2="14" stroke="${accent}" stroke-width="0.8" stroke-dasharray="3 2" opacity="0.65" />
        <line x1="160" y1="30" x2="196" y2="14" stroke="${accent}" stroke-width="0.8" stroke-dasharray="3 2" opacity="0.65" />
        <!-- Sensor Head & Twin Antennae -->
        <line x1="150" y1="22" x2="146" y2="12" stroke="${accent}" stroke-width="1" />
        <line x1="170" y1="22" x2="174" y2="14" stroke="#8FA7B8" stroke-width="1" />
        <polygon points="148,22 172,22 176,32 168,39 152,39 144,32" fill="#151D2B" stroke="#C4D4E4" stroke-width="1.4" />
        <rect x="150" y="28" width="20" height="4" rx="1" fill="${accent}" opacity="0.9" />
        <!-- Armored Shoulder Pauldrons -->
        <polygon points="116,44 138,42 136,58 112,56" fill="#1A2434" stroke="#8FA7B8" stroke-width="1.3" />
        <polygon points="204,44 182,42 184,58 208,56" fill="#1A2434" stroke="#8FA7B8" stroke-width="1.3" />
        <!-- Heavy Sloped Torso Carapace -->
        <polygon points="138,42 182,42 176,78 144,78" fill="#151D2B" stroke="#C4D4E4" stroke-width="1.5" />
        <polygon points="150,50 170,50 166,64 154,64" fill="#0E1420" stroke="${accent}" stroke-width="1" />
        <circle cx="160" cy="57" r="2.6" fill="${accent}" />
        <!-- Articulated Arms + Forearm Weapon Hardpoint -->
        <path d="M 118 56 L 106 82 L 114 86 L 126 60 Z" fill="#182130" stroke="#8FA7B8" stroke-width="1.2" />
        <path d="M 202 56 L 214 82 L 206 86 L 194 60 Z" fill="#182130" stroke="#8FA7B8" stroke-width="1.2" />
        <rect x="98" y="80" width="12" height="16" rx="2" fill="#1C2638" stroke="#F0C06E" stroke-width="1.1" />
        <rect x="210" y="80" width="12" height="16" rx="2" fill="#1C2638" stroke="#F0C06E" stroke-width="1.1" />
        <!-- Pelvis & Hydraulic Bipedal Legs -->
        <polygon points="145,78 175,78 170,90 150,90" fill="#1A2434" stroke="#8FA7B8" stroke-width="1.2" />
        <path d="M 150 90 L 138 114 L 146 116 L 156 90 Z" fill="#151D2B" stroke="#C4D4E4" stroke-width="1.3" />
        <path d="M 170 90 L 182 114 L 174 116 L 164 90 Z" fill="#151D2B" stroke="#C4D4E4" stroke-width="1.3" />
        <path d="M 138 114 L 134 134 L 148 134 L 148 116 Z" fill="#1A2434" stroke="#8FA7B8" stroke-width="1.2" />
        <path d="M 182 114 L 186 134 L 172 134 L 172 116 Z" fill="#1A2434" stroke="#8FA7B8" stroke-width="1.2" />
        <circle cx="142" cy="115" r="2.2" fill="${accent}" />
        <circle cx="178" cy="115" r="2.2" fill="${accent}" />
        ${hasWeapons ? `<line x1="222" y1="88" x2="244" y2="82" stroke="#F0C06E" stroke-width="0.75" opacity="0.75" /><text x="246" y="85" fill="#F0C06E" font-size="7.5" font-family="monospace">WEAPON MOUNT</text>` : ""}
      `;
    }

    const rawArmor = v.stats?.armor ?? v.armor;
    const rawBody = v.stats?.body ?? v.body;
    const armorLabel = rawArmor !== undefined && rawArmor !== null ? `ARM ${Number(rawArmor)}` : "ARM --";
    const nameLabel = v.name || VEHICLE_CLASSES[cls].label;

    return `
      <svg viewBox="0 0 320 155" class="w-full max-w-[360px] h-auto select-none" role="img" aria-label="${esc(VEHICLE_CLASSES[cls].label)} Tactical Wireframe">
        <defs>
          <pattern id="${gridId}" width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#1E2736" stroke-width="0.6" />
          </pattern>
          <radialGradient id="${glowId}" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stop-color="${accent}" stop-opacity="0.12" />
            <stop offset="100%" stop-color="#080B10" stop-opacity="0" />
          </radialGradient>
        </defs>
        <!-- Tactical HUD Frame -->
        <rect x="2" y="2" width="316" height="151" rx="3" fill="#080B10" stroke="#283447" stroke-width="0.9" />
        <rect x="2" y="2" width="316" height="151" rx="3" fill="url(#${gridId})" opacity="0.7" />
        <rect x="2" y="2" width="316" height="151" rx="3" fill="url(#${glowId})" />
        <!-- Corner Brackets -->
        <path d="M 8 18 L 8 8 L 18 8 M 302 8 L 312 8 L 312 18 M 8 137 L 8 147 L 18 147 M 302 147 L 312 147 L 312 137" fill="none" stroke="${accent}" stroke-width="1.1" opacity="0.8" />
        <!-- Top HUD Telemetry -->
        <text x="14" y="19" fill="${accent}" font-size="7.5" font-family="monospace" font-weight="bold">RIG-HUD // ${esc(VEHICLE_CLASSES[cls].label.toUpperCase())}</text>
        <text x="306" y="19" text-anchor="end" fill="#8FA7B8" font-size="7.5" font-family="monospace">${modeLabel}</text>
        ${shape}
        <!-- Bottom Telemetry Bar -->
        <line x1="12" y1="138" x2="308" y2="138" stroke="#223044" stroke-width="0.8" />
        <text x="14" y="148" fill="#B5C4D4" font-size="8" font-family="monospace">${esc(nameLabel)} | ${armorLabel}</text>
        <text x="306" y="148" text-anchor="end" fill="#687B90" font-size="7.5" font-family="monospace">BODY ${rawBody ? rawBody : '--'}</text>
      </svg>
    `;
  }

  function renderPanel(state, sheet) {
    const computed = Array.isArray(sheet?.computedVehicles) ? sheet.computedVehicles : [];
    const fallbackRaw = Array.isArray(state?.vehicles) ? state.vehicles : [];
    const vehicles = computed.length > 0 ? computed : fallbackRaw;
    const safeIdx = vehicles.length > 0 ? Math.min(selectedVehicleIdx, vehicles.length - 1) : 0;
    const activeV = vehicles[safeIdx] || { name: "No Vehicle Linked", body: 0, armor: null, mods: {} };
    const effectiveClass = (vehicles.length > 0 && !manualClassOverride) ? detectVehicleClass(activeV) : selectedClass;
    const bars = computeModSlotBars(activeV);
    const bodyVal = activeV.stats?.body ?? activeV.body ?? 0;
    const installedMods = Array.isArray(activeV.installedMods) ? activeV.installedMods : [];

    return `
      <section class="md-card p-4 space-y-3 text-xs mono">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <div>
              <span class="md-overline block leading-tight">RCC Swarm Tactical HUD</span>
              <div class="text-sm font-bold">${esc(activeV.name || "No Vehicle Linked")}</div>
            </div>
            ${vehicles.length > 1 ? `
              <select onchange="SR5RiggerSwarmStudio.selectVehicle(this.value)" class="md-select py-0.5 px-2 text-xs">
                ${vehicles.map((v, i) => `<option value="${i}" ${i === safeIdx ? "selected" : ""}>${esc(v.name || `Vehicle ${i + 1}`)}</option>`).join("")}
              </select>
            ` : ""}
          </div>
          <div class="flex flex-wrap gap-1">
            ${[
              { id: "autonomous", label: "AUTONOMOUS" },
              { id: "remote_ar", label: "REMOTE AR" },
              { id: "jumped_in_vr", label: "JUMPED-IN VR" }
            ].map(m => `
              <button type="button" onclick="SR5RiggerSwarmStudio.setControlMode('${m.id}')" class="md-chip py-0 px-2 text-[10px] ${controlMode === m.id ? "selected" : ""}" style="height:24px;">${m.label}</button>
            `).join("")}
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
          <div class="md-card-inner p-2.5 flex flex-col items-center gap-2">
            <div class="flex flex-wrap gap-1">
              ${Object.values(VEHICLE_CLASSES).map(c => `
                <button type="button" onclick="SR5RiggerSwarmStudio.setSelectedClass('${c.id}')" class="md-chip py-0 px-1.5 text-[10px] ${effectiveClass === c.id ? "selected" : ""}" style="height:22px;">${c.label}</button>
              `).join("")}
            </div>
            ${renderVehicleWireframe(effectiveClass, activeV)}
          </div>
          <div class="md-card-inner p-3 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <div class="md-overline">${activeV.isDrone ? "Drone Mod Points" : `Vehicle Mod Slots (Max = Body ${bodyVal || '--'})`}</div>
              ${vehicles.length > 0 ? `<button type="button" onclick="SR5Workbench.open('vehicle', ${safeIdx})" class="md-btn-tonal py-0.5 px-2 text-[10px]">Mod Workbench &rarr;</button>` : ""}
            </div>
            <div class="space-y-1">
              ${bars.map(b => `
                <div class="flex items-center justify-between gap-2">
                  <span>${esc(b.label)}</span>
                  <b style="color:${b.used > b.max ? 'var(--md-error)' : (b.used > 0 ? 'var(--md-primary)' : 'inherit')};">${b.used}/${b.max}</b>
                </div>
              `).join("")}
            </div>
            ${(installedMods.length > 0 || activeV.mountedWeaponInfo) ? `
              <div class="pt-2 border-t md-divider space-y-1">
                <div class="md-overline text-[10px]">Installed Mods &amp; Mounts</div>
                <div class="flex flex-wrap gap-1">
                  ${activeV.mountedWeaponInfo ? `<span class="md-badge-primary px-1.5 py-0.5 text-[10px] font-bold">Mount: ${esc(activeV.mountedWeaponInfo.name || "Weapon")}</span>` : ""}
                  ${installedMods.map(m => `<span class="md-badge-secondary px-1.5 py-0.5 text-[10px]">${esc(m.name)} (${m.slots}s)</span>`).join("")}
                </div>
              </div>
            ` : `<div class="pt-2 border-t md-divider md-body-sm">${vehicles.length > 0 ? "No mods installed yet." : "Add a vehicle or drone in Builder Tab 6 to link telemetry."}</div>`}
          </div>
        </div>
      </section>
    `;
  }

  return {
    VEHICLE_CLASSES,
    MOD_CATEGORIES,
    setControlMode,
    getControlMode: () => controlMode,
    setSelectedClass,
    selectVehicle,
    computeModSlotBars,
    renderVehicleWireframe,
    renderPanel
  };
})();
