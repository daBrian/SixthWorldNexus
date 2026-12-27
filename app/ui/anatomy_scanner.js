/**
 * SIXTH WORLD NEXUS UI - FAS 3 (3.1 & 3.2): ANATOMICAL BASE FRAMES, LAYERED SVG PAPER DOLL & CYBERWARE SCANNER
 * - 3.1: Sex/Gender-väljare (M / F / X) & 10 monokroma metatypsiluetter (Human/Elf/Dwarf/Ork/Troll x M/F) med identiska ledankare
 * - 3.2: Hierarkiskt lemsystem (shoulder -> upper_arm -> forearm -> hand), 3 visuella lager (CYBER / BIO / NANO),
 *        SVG clipPath-maskning och förstorat Cranial HUD-inlägg
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5AnatomyScanner = (function() {
  let layerMode = "cyber"; // cyber | bio | nano

  // Delade ledankare i viewBox 0 0 200 280 så alla 10 siluetter matchar samma augmenteringslager
  const JOINT_ANCHORS = {
    head: { cx: 100, cy: 30, r: 17 },
    torso: { x: 74, y: 54, w: 52, h: 82 },
    left_shoulder: { x: 54, y: 56, w: 18, h: 18 },
    left_upper_arm: { x: 46, y: 74, w: 18, h: 36 },
    left_forearm: { x: 42, y: 112, w: 17, h: 34 },
    left_hand: { x: 40, y: 148, w: 16, h: 16 },
    right_shoulder: { x: 128, y: 56, w: 18, h: 18 },
    right_upper_arm: { x: 136, y: 74, w: 18, h: 36 },
    right_forearm: { x: 141, y: 112, w: 17, h: 34 },
    right_hand: { x: 144, y: 148, w: 16, h: 16 },
    left_leg: { x: 74, y: 140, w: 22, h: 118 },
    right_leg: { x: 104, y: 140, w: 22, h: 118 }
  };

  // 10 metatypsiluetter (Human, Elf, Dwarf, Ork, Troll x Male/Female) med enhetliga proportioner & SVG-banor
  const SILHOUETTES = {
    human_m: { label: "Human (M)", scaleX: 1.0, scaleY: 1.0, shoulderW: 56, waistW: 44, horn: false },
    human_f: { label: "Human (F)", scaleX: 0.94, scaleY: 0.98, shoulderW: 48, waistW: 38, horn: false },
    elf_m:   { label: "Elf (M)",   scaleX: 0.94, scaleY: 1.04, shoulderW: 52, waistW: 40, horn: false },
    elf_f:   { label: "Elf (F)",   scaleX: 0.9,  scaleY: 1.02, shoulderW: 46, waistW: 36, horn: false },
    dwarf_m: { label: "Dwarf (M)", scaleX: 1.12, scaleY: 0.84, shoulderW: 60, waistW: 52, horn: false },
    dwarf_f: { label: "Dwarf (F)", scaleX: 1.06, scaleY: 0.82, shoulderW: 54, waistW: 46, horn: false },
    ork_m:   { label: "Ork (M)",   scaleX: 1.12, scaleY: 1.04, shoulderW: 64, waistW: 50, horn: false },
    ork_f:   { label: "Ork (F)",   scaleX: 1.06, scaleY: 1.01, shoulderW: 56, waistW: 44, horn: false },
    troll_m: { label: "Troll (M)", scaleX: 1.22, scaleY: 1.1,  shoulderW: 72, waistW: 56, horn: true },
    troll_f: { label: "Troll (F)", scaleX: 1.16, scaleY: 1.06, shoulderW: 64, waistW: 50, horn: true }
  };

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function normalizeBaseMeta(metatype) {
    const m = String(metatype || "human").toLowerCase();
    if (m.includes("troll") || m.includes("fomori") || m.includes("giant") || m.includes("minotaur")) return "troll";
    if (m.includes("ork") || m.includes("oni") || m.includes("satyr") || m.includes("hobgoblin")) return "ork";
    if (m.includes("dwarf") || m.includes("gnome") || m.includes("hanuman") || m.includes("koborokuru")) return "dwarf";
    if (m.includes("elf") || m.includes("dryad") || m.includes("nocturna") || m.includes("wakyambi")) return "elf";
    return "human";
  }

  function resolveBaseFrame(metatype, sex) {
    const base = normalizeBaseMeta(metatype);
    const sx = String(sex || "M").toUpperCase() === "F" ? "f" : "m";
    const key = `${base}_${sx}`;
    const def = SILHOUETTES[key] || SILHOUETTES.human_m;
    return {
      key,
      clipId: `swn-clip-${key}`,
      ...def
    };
  }

  function setSex(val) {
    const clean = ["M", "F", "X"].includes(String(val || "").toUpperCase()) ? String(val).toUpperCase() : "X";
    window.AppStore?.update(st => {
      st.sex = clean;
    });
  }

  function setLayerMode(mode) {
    if (mode === "cyber" || mode === "bio" || mode === "nano") {
      layerMode = mode;
      window.AppStore?.update(() => {});
    }
  }

  /**
   * Mappar installerade augmenteringar till hierarkiska lemsegment + kranial HUD.
   */
  function mapInstalledSockets(augs) {
    const list = Array.isArray(augs) ? augs : [];
    const sockets = {
      left_shoulder: { cyber: false, bio: false, nano: false },
      left_upper_arm: { cyber: false, bio: false, nano: false },
      left_forearm: { cyber: false, bio: false, nano: false },
      left_hand: { cyber: false, bio: false, nano: false },
      right_shoulder: { cyber: false, bio: false, nano: false },
      right_upper_arm: { cyber: false, bio: false, nano: false },
      right_forearm: { cyber: false, bio: false, nano: false },
      right_hand: { cyber: false, bio: false, nano: false },
      torso: { cyber: false, bio: false, nano: false },
      left_leg: { cyber: false, bio: false, nano: false },
      right_leg: { cyber: false, bio: false, nano: false },
      cranial: []
    };

    for (const a of list) {
      if (!a || !a.name) continue;
      const nm = String(a.name).toLowerCase();
      const cat = String(a.category || "").toLowerCase();
      const isBio = cat.includes("bio") || /muscle|synaptic|orthoskin|platelet|adrenaline|sleep regulator/i.test(nm);
      const isNano = cat.includes("nano") || cat.includes("gene") || /nanohive|nanite|genetic|puSHeD|biocompat/i.test(nm);
      const isCyber = !isBio && !isNano;

      const side = nm.includes("left") ? "left" : "right";
      if (/cybereye|cyberear|datajack|commlink|headware|eyeware|earware|pain editor|smartlink|math spu|cerebral|mnemonic/i.test(nm + " " + cat)) {
        sockets.cranial.push({ name: a.name, kind: isBio ? "bio" : (isNano ? "nano" : "cyber") });
      }
      if (/lower\s*arm/i.test(nm)) {
        sockets[`${side}_forearm`].cyber = true;
        sockets[`${side}_hand`].cyber = true;
      } else if (/full\s*arm|cyberarm/i.test(nm)) {
        sockets[`${side}_shoulder`].cyber = true;
        sockets[`${side}_upper_arm`].cyber = true;
        sockets[`${side}_forearm`].cyber = true;
        sockets[`${side}_hand`].cyber = true;
      } else if (/hand/i.test(nm) && isCyber) {
        sockets[`${side}_hand`].cyber = true;
      } else if (/leg|foot/i.test(nm) && isCyber) {
        sockets[`${side}_leg`].cyber = true;
      } else if (isBio) {
        sockets.torso.bio = true;
      } else if (isNano) {
        sockets.torso.nano = true;
      } else if (/torso|wired|bone|dermal|cyber/i.test(nm)) {
        sockets.torso.cyber = true;
      }
    }
    return sockets;
  }

  function renderSexSelector(state) {
    const cur = String(state?.sex || "M").toUpperCase();
    return `
      <div class="flex items-center gap-1.5">
        <span class="md-overline text-[10px]">Sex / Frame:</span>
        ${["M", "F", "X"].map(code => `
          <button type="button" onclick="SR5AnatomyScanner.setSex('${code}')" class="md-chip py-0 px-2.5 text-xs ${cur === code ? "selected" : ""}" style="height:26px;">
            ${code}
          </button>
        `).join("")}
      </div>
    `;
  }

  function renderScanner(state) {
    const st = state || {};
    const frame = resolveBaseFrame(st.metatype, st.sex);
    const sockets = mapInstalledSockets(st.augmentations);
    const segFill = (seg) => {
      if (layerMode === "cyber" && seg.cyber) return 'fill="var(--md-primary-container, #283548)" stroke="var(--md-primary, #90caf9)" stroke-width="2"';
      if (layerMode === "bio" && seg.bio) return 'fill="var(--md-tertiary-container, #2e3b32)" stroke="var(--md-tertiary, #a5d6a7)" stroke-width="2"';
      if (layerMode === "nano" && seg.nano) return 'fill="var(--md-secondary-container, #3a2e45)" stroke="var(--md-secondary, #ce93d8)" stroke-width="2"';
      return 'fill="transparent" stroke="currentColor" stroke-width="1.2" opacity="0.65"';
    };

    const halfW = frame.shoulderW / 2;
    const torsoPath = `M ${100 - halfW} 56 L ${100 + halfW} 56 L ${100 + frame.waistW / 2} 136 L ${100 - frame.waistW / 2} 136 Z`;

    return `
      <section class="md-card p-4 space-y-3 text-xs mono">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="md-overline block leading-tight">Layered SVG Paper Doll &amp; Cyberware Scanner</span>
            <div class="text-sm font-bold">${esc(frame.label)} &middot; Layer: ${layerMode.toUpperCase()}</div>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            ${[
              { id: "cyber", label: "CYBER" },
              { id: "bio", label: "BIO" },
              { id: "nano", label: "NANO / GENE" }
            ].map(m => `
              <button type="button" onclick="SR5AnatomyScanner.setLayerMode('${m.id}')" class="md-chip py-0 px-2.5 text-[11px] ${layerMode === m.id ? "selected" : ""}" style="height:24px;">
                ${m.label}
              </button>
            `).join("")}
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
          <div class="md-card-inner p-3 flex justify-center">
            <svg viewBox="0 0 200 270" width="190" height="256" role="img" aria-label="Anatomical Cyberware Scanner" style="color: var(--md-on-surface-variant);">
              <defs>
                <clipPath id="${frame.clipId}">
                  <circle cx="100" cy="30" r="17" />
                  <path d="${torsoPath}" />
                  <rect x="40" y="56" width="32" height="108" rx="6" />
                  <rect x="128" y="56" width="32" height="108" rx="6" />
                  <rect x="74" y="138" width="22" height="120" rx="6" />
                  <rect x="104" y="138" width="22" height="120" rx="6" />
                </clipPath>
              </defs>
              ${frame.horn ? '<path d="M 85 18 Q 74 6 80 4 M 115 18 Q 126 6 120 4" fill="none" stroke="currentColor" stroke-width="1.6"/>' : ""}
              <g clip-path="url(#${frame.clipId})">
                <circle cx="100" cy="30" r="17" fill="transparent" stroke="currentColor" stroke-width="1.4" />
                <path d="${torsoPath}" ${segFill(sockets.torso)} />
                <rect x="${JOINT_ANCHORS.left_shoulder.x}" y="${JOINT_ANCHORS.left_shoulder.y}" width="${JOINT_ANCHORS.left_shoulder.w}" height="${JOINT_ANCHORS.left_shoulder.h}" rx="4" ${segFill(sockets.left_shoulder)} />
                <rect x="${JOINT_ANCHORS.left_upper_arm.x}" y="${JOINT_ANCHORS.left_upper_arm.y}" width="${JOINT_ANCHORS.left_upper_arm.w}" height="${JOINT_ANCHORS.left_upper_arm.h}" rx="4" ${segFill(sockets.left_upper_arm)} />
                <rect x="${JOINT_ANCHORS.left_forearm.x}" y="${JOINT_ANCHORS.left_forearm.y}" width="${JOINT_ANCHORS.left_forearm.w}" height="${JOINT_ANCHORS.left_forearm.h}" rx="4" ${segFill(sockets.left_forearm)} />
                <rect x="${JOINT_ANCHORS.left_hand.x}" y="${JOINT_ANCHORS.left_hand.y}" width="${JOINT_ANCHORS.left_hand.w}" height="${JOINT_ANCHORS.left_hand.h}" rx="4" ${segFill(sockets.left_hand)} />
                <rect x="${JOINT_ANCHORS.right_shoulder.x}" y="${JOINT_ANCHORS.right_shoulder.y}" width="${JOINT_ANCHORS.right_shoulder.w}" height="${JOINT_ANCHORS.right_shoulder.h}" rx="4" ${segFill(sockets.right_shoulder)} />
                <rect x="${JOINT_ANCHORS.right_upper_arm.x}" y="${JOINT_ANCHORS.right_upper_arm.y}" width="${JOINT_ANCHORS.right_upper_arm.w}" height="${JOINT_ANCHORS.right_upper_arm.h}" rx="4" ${segFill(sockets.right_upper_arm)} />
                <rect x="${JOINT_ANCHORS.right_forearm.x}" y="${JOINT_ANCHORS.right_forearm.y}" width="${JOINT_ANCHORS.right_forearm.w}" height="${JOINT_ANCHORS.right_forearm.h}" rx="4" ${segFill(sockets.right_forearm)} />
                <rect x="${JOINT_ANCHORS.right_hand.x}" y="${JOINT_ANCHORS.right_hand.y}" width="${JOINT_ANCHORS.right_hand.w}" height="${JOINT_ANCHORS.right_hand.h}" rx="4" ${segFill(sockets.right_hand)} />
                <rect x="${JOINT_ANCHORS.left_leg.x}" y="${JOINT_ANCHORS.left_leg.y}" width="${JOINT_ANCHORS.left_leg.w}" height="${JOINT_ANCHORS.left_leg.h}" rx="5" ${segFill(sockets.left_leg)} />
                <rect x="${JOINT_ANCHORS.right_leg.x}" y="${JOINT_ANCHORS.right_leg.y}" width="${JOINT_ANCHORS.right_leg.w}" height="${JOINT_ANCHORS.right_leg.h}" rx="5" ${segFill(sockets.right_leg)} />
                ${layerMode === "cyber" ? '<line x1="100" y1="54" x2="100" y2="132" stroke="var(--md-primary, #90caf9)" stroke-dasharray="3 2" stroke-width="1.5"/>' : ""}
                ${layerMode === "nano" ? '<polygon points="100,74 112,81 112,95 100,102 88,95 88,81" fill="none" stroke="var(--md-secondary, #ce93d8)" stroke-width="1.5"/>' : ""}
              </g>
            </svg>
          </div>

          <div class="md-card-inner p-3 space-y-2" data-cranial-inset="true">
            <div class="md-overline">Cranial HUD Inset (Headware / Eye / Ear)</div>
            <div class="flex justify-center">
              <svg viewBox="0 0 120 80" width="120" height="80" aria-label="Cranial HUD Zoom" style="color: var(--md-on-surface-variant);">
                <circle cx="60" cy="40" r="28" fill="transparent" stroke="currentColor" stroke-width="1.5" />
                <rect x="44" y="30" width="12" height="7" rx="2" fill="none" stroke="var(--md-primary, #90caf9)" stroke-width="1.4" />
                <rect x="64" y="30" width="12" height="7" rx="2" fill="none" stroke="var(--md-primary, #90caf9)" stroke-width="1.4" />
                <circle cx="88" cy="42" r="4" fill="none" stroke="var(--md-tertiary, #a5d6a7)" stroke-width="1.4" />
              </svg>
            </div>
            ${sockets.cranial.length ? `
              <div class="flex flex-wrap gap-1">
                ${sockets.cranial.map(c => `<span class="md-badge-secondary px-1.5 py-0.5 text-[10px]">${esc(c.name)}</span>`).join("")}
              </div>
            ` : '<div class="md-body-sm">No cranial, eye, or ear implants installed.</div>'}
          </div>
        </div>
      </section>
    `;
  }

  return {
    SILHOUETTES,
    JOINT_ANCHORS,
    resolveBaseFrame,
    mapInstalledSockets,
    setSex,
    setLayerMode,
    renderSexSelector,
    renderScanner
  };
})();
