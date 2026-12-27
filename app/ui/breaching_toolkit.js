// @ts-check
/**
 * SIXTH WORLD NEXUS UI - PHYSICAL B&E, MAGLOCK BREACHING & LOCKPICKING GUIDE (SR5 Core pp. 359-366)
 * Interaktiv steg-för-steg-guide + horisontell flödes-SVG som ersätter klassiska Maglock-flödesschemat:
 * - 7 låstyper: Keypad, Cardreader, Print Scanner, Voice Recognition, Facial Recognition, DNA Scanner, Keyed Mechanical
 * - Dynamiska vägval (känd kod, stulet/kortvarigt kort + Keycard Copier, spoof vs höljesbrytning, Anti-Tamper, Sequencer)
 * - Auto-hämtning av aktiv runners verkliga tärningspölar (Locksmith+AGI, Hardware+LOG, Chemistry+LOG, Disguise+INT)
 * - Hoppfällbar perimetersensortabell (SR5 s. 361-363)
 * Bakåtkompatibel med befintliga tester för evaluateMaglock() & getPerimeterSensors().
 * 100% offline (file:///), noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5BreachingToolkit = (function() {
  const LOCK_TYPES = [
    "Keypad",
    "Cardreader",
    "Print Scanner",
    "Voice Recognition",
    "Facial Recognition",
    "DNA Scanner",
    "Keyed Mechanical"
  ];

  const PERIMETER_SENSORS = [
    { id: "camera_opt", name: "Optical / Low-Light / Thermal Camera", opposition: "Sensor Rating x2 (or Rigged Pilot/Guard)", runnerTest: "Sneaking + AGI [Physical] (Chameleon Suit / Ruthenium applies)", alarm: "Spotted -> Security Alert or Drone dispatch (SR5 p. 361)" },
    { id: "laser_tripwire", name: "Laser Tripwire", opposition: "Threshold = Sensor Rating (Perception to spot)", runnerTest: "Gymnastics + AGI [Physical] to clear or Hardware + LOG to splice", alarm: "Beam broken -> Instant Silent/Loud Alarm (SR5 p. 362)" },
    { id: "pressure_pad", name: "Pressure Pad Floor", opposition: "Threshold = Pressure Pad Rating", runnerTest: "Gymnastics / Sneaking + AGI or Hardware bypass", alarm: "Weight > calibrated threshold -> Instant Lockdown (SR5 p. 362)" },
    { id: "motion_sensor", name: "Motion Sensor (Ultrasound / IR)", opposition: "Sensor Rating x2", runnerTest: "Sneaking + AGI [Physical] (slow movement -2m/turn)", alarm: "Movement inside cone -> Instant Alert (SR5 p. 362)" },
    { id: "olfactory_perim", name: "Perimeter Olfactory / Chemical Sensor", opposition: "Sensor Rating x2 vs Threshold 2", runnerTest: "Sealed armor / Chemical Seal", alarm: "Foreign scent or propellant -> Guard dispatch (SR5 p. 363)" }
  ];

  let draft = {
    lockType: "Keypad",
    maglockRating: 4,
    antiTamperRating: 3,
    // Beslutsval längs flödet
    keypadCodeKnown: false,
    cardAccess: "none", // none | brief | stolen
    biometricApproach: "spoof", // spoof | case
    crowdBonus: false,
    hasSequencer: true,
    useLoudCaseFallback: false,
    // Verktyg & pölar (kan auto-synkas från aktiv runner)
    method: "hardware", // bakåtkompatibilitet
    hardwarePool: 11,
    locksmithPool: 10,
    chemistryPool: 8,
    disguisePool: 8,
    sequencerRating: 4,
    passkeyRating: 4,
    copierRating: 4,
    duplicateRating: 4,
    autopickerRating: 4
  };

  let sensorsOpen = false;

  /** @param {any} s */
  function esc(s) {
    const fn = /** @type {any} */ (window).escHtml;
    return fn ? fn(s) : String(s ?? "");
  }

  /** @param {any} s */
  function escAttr(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;");
  }

  function rerender() {
    const store = /** @type {any} */ (window).AppStore;
    if (store && typeof store.update === "function") {
      store.update(() => {});
    }
    const calcs = /** @type {any} */ (window).SR5Calculators;
    const modal = document.getElementById("sr5-calcs-modal");
    if (calcs && modal && !modal.classList.contains("hidden") && typeof calcs.render === "function") {
      calcs.render();
    }
  }

  /** Hämtar aktiv runners faktiska färdighetspölar för B&E. */
  function syncFromActiveRunner() {
    const store = /** @type {any} */ (window).AppStore;
    const calc = /** @type {any} */ (window).SR5Calculator;
    if (!store?.state) return;
    const st = store.state;
    const sh = calc ? calc.compute(st) : {};
    const readSk = (/** @type {string} */ nm) => {
      const sk = st.skills;
      if (Array.isArray(sk)) {
        const hit = sk.find((/** @type {any} */ s) => String(s?.name || "").toLowerCase() === nm.toLowerCase());
        return Number(hit?.rating ?? 0);
      }
      return Number(sk?.[nm] ?? 0);
    };
    const agi = Number(sh?.attrs?.AGI?.total ?? st.attributes?.AGI ?? 3);
    const log = Number(sh?.attrs?.LOG?.total ?? st.attributes?.LOG ?? 3);
    const intu = Number(sh?.attrs?.INT?.total ?? st.attributes?.INT ?? 3);
    draft.locksmithPool = Math.max(0, agi + readSk("Locksmith"));
    draft.hardwarePool = Math.max(0, log + readSk("Hardware"));
    draft.chemistryPool = Math.max(0, log + readSk("Chemistry"));
    draft.disguisePool = Math.max(0, intu + readSk("Disguise"));

    // Auto-detektera B&E-verktyg i utrustningen
    const gear = Array.isArray(st.gear) ? st.gear : [];
    for (const g of gear) {
      const nm = String(g?.name || "");
      const rt = Math.max(1, Math.min(6, Number(g?.rating ?? 4)));
      if (/sequencer/i.test(nm)) { draft.sequencerRating = rt; draft.hasSequencer = true; }
      else if (/keycard copier/i.test(nm)) draft.copierRating = rt;
      else if (/passkey/i.test(nm)) draft.passkeyRating = rt;
      else if (/autopicker/i.test(nm)) draft.autopickerRating = rt;
    }
    rerender();
  }

  /**
   * Bakåtkompatibel beräkning för tester och API.
   * @param {any} input
   */
  function evaluateMaglock(input) {
    const cfg = { ...draft, ...(input || {}) };
    const r = Math.max(1, Math.min(6, Number(cfg.maglockRating ?? 1)));
    const at = Math.max(0, Math.min(6, Number(cfg.antiTamperRating ?? 0)));
    const maglockPool = r * 2;
    const antiTamperPool = at * 2;

    let runnerPool = Number(cfg.hardwarePool ?? 0);
    let actionSummary = "Hardware + LOG [Mental] Extended (1 Combat Turn) vs Maglock Rating x2";
    if (cfg.method === "sequencer") {
      runnerPool = Math.max(1, Number(cfg.sequencerRating ?? 1)) * 2;
      actionSummary = "Sequencer Rating x2 vs Maglock Rating x2 (Keypad / Cardreader only)";
    } else if (cfg.method === "passkey") {
      runnerPool = Math.max(1, Number(cfg.passkeyRating ?? 1)) * 2;
      actionSummary = "Maglock Passkey Rating x2 vs Maglock Rating x2 (Cardreader)";
    } else if (cfg.method === "autopicker") {
      runnerPool = Number(cfg.locksmithPool ?? 0) + Math.max(1, Number(cfg.autopickerRating ?? 1));
      actionSummary = "Locksmith + AGI + Autopicker Rating (Keyed Mechanical / Case Opening)";
    }

    const caseStep = at > 0
      ? `Step 1 (Anti-Tamper R${at}): Locksmith + AGI (${Number(cfg.locksmithPool ?? 0)}d6) vs ${antiTamperPool}d6 before casing removal. Failure triggers immediate alarm.`
      : "No Anti-Tamper circuit installed; casing opens on Locksmith + AGI vs Threshold = Maglock Rating.";

    const bioNote = (cfg.lockType === "Biometric" || cfg.lockType === "Voiceprint" || cfg.lockType === "DNA Scanner" || cfg.lockType === "Voice Recognition" || cfg.lockType === "Print Scanner" || cfg.lockType === "Facial Recognition")
      ? `Note: ${cfg.lockType} locks require spoofed sample or direct case & wiring bypass.`
      : "";

    return {
      lockType: cfg.lockType,
      maglockRating: r,
      antiTamperRating: at,
      maglockPool,
      antiTamperPool,
      runnerPool,
      alarmOnFail: at > 0,
      caseStep,
      actionSummary,
      bioNote
    };
  }

  /**
   * Bygger exakt aktiv steg-för-steg-kedja enligt SR5 Maglock-flödesschemat.
   * @param {any} cfg
   */
  function buildBreachPath(cfg) {
    const r = Math.max(1, Math.min(6, Number(cfg.maglockRating ?? 4)));
    const at = Math.max(0, Math.min(6, Number(cfg.antiTamperRating ?? 0)));
    const lockPool = Number(cfg.locksmithPool ?? 10);
    const hwPool = Number(cfg.hardwarePool ?? 11);
    const chemPool = Number(cfg.chemistryPool ?? 8);
    const disgPool = Number(cfg.disguisePool ?? 8);
    const seqR = Math.max(1, Math.min(6, Number(cfg.sequencerRating ?? 4)));
    const copR = Math.max(1, Math.min(6, Number(cfg.copierRating ?? 4)));
    const dupR = Math.max(1, Math.min(6, Number(cfg.duplicateRating ?? 4)));
    const autoR = Math.max(1, Math.min(6, Number(cfg.autopickerRating ?? 4)));

    /** @type {Array<{ title: string, test: string, pool: string, fail: string, tone: string }>} */
    const steps = [];

    const appendCaseBypassSteps = (/** @type {boolean} */ isKeypad) => {
      if (cfg.useLoudCaseFallback) {
        steps.push({
          title: "Shoot Case Off",
          test: `Barrier Rating ${r} (Loud Fallback)`,
          pool: `Attack vs Structure/Arm ${r}`,
          fail: "Case intact — Alarm likely triggered",
          tone: "warn"
        });
      } else {
        steps.push({
          title: "Open Lock Case",
          test: `Locksmith + AGI [Phys] (${r * 2}, 1 CT)`,
          pool: `${lockPool}d6 vs Thresh ${r * 2}`,
          fail: `Fail → Shoot case off (Barrier R${r}) or abort`,
          tone: "step"
        });
      }

      if (at > 0) {
        steps.push({
          title: `Anti-Tamper (R${at})`,
          test: `Locksmith + AGI [Phys] (${at})`,
          pool: `${lockPool}d6 vs Thresh ${at}`,
          fail: "Fail → Maglock stays locked & ALARM triggers!",
          tone: "danger"
        });
      }

      if (isKeypad && cfg.hasSequencer) {
        steps.push({
          title: `Sequencer (R${seqR})`,
          test: `Opposed: Sequencer R${seqR} vs Maglock R${r}`,
          pool: `${seqR * 2}d6 vs ${r * 2}d6`,
          fail: "Fail → Locked & ALARM may trigger",
          tone: "tool"
        });
      } else {
        steps.push({
          title: "Rewire Maglock",
          test: `Locksmith + AGI [Phys] (${r * 2}, 1 CT)`,
          pool: `${lockPool}d6 vs Thresh ${r * 2}`,
          fail: "Fail → Locked & ALARM may trigger",
          tone: "step"
        });
      }

      steps.push({
        title: "OPEN!",
        test: "Maglock disengages cleanly",
        pool: "Access Granted",
        fail: "",
        tone: "ok"
      });
    };

    if (cfg.lockType === "Keyed Mechanical") {
      steps.push({
        title: "Pick Mechanical Lock",
        test: `Locksmith + AGI + Autopicker R${autoR}`,
        pool: `${lockPool + autoR}d6 vs Thresh ${r}`,
        fail: "Fail → Lock stays shut (retry or break)",
        tone: "tool"
      });
      steps.push({ title: "OPEN!", test: "Tumblers clear", pool: "Access Granted", fail: "", tone: "ok" });
      return steps;
    }

    if (cfg.lockType === "Keypad") {
      if (cfg.keypadCodeKnown) {
        steps.push({ title: "Enter Code", test: "Valid keypad code", pool: "No Test Needed", fail: "", tone: "ok" });
        steps.push({ title: "OPEN!", test: "Why are you breaking in?", pool: "Access Granted", fail: "", tone: "ok" });
        return steps;
      }
      appendCaseBypassSteps(true);
      return steps;
    }

    if (cfg.lockType === "Cardreader") {
      if (cfg.cardAccess === "stolen") {
        steps.push({ title: "Swipe Stolen Card", test: "Valid keycard", pool: "No Test Needed", fail: "", tone: "ok" });
        steps.push({ title: "OPEN!", test: "Why are you breaking in?", pool: "Access Granted", fail: "", tone: "ok" });
        return steps;
      }
      if (cfg.cardAccess === "brief") {
        steps.push({
          title: `Keycard Copier (R${copR})`,
          test: "Hardware + LOG [Mental] (2), ~10 min",
          pool: `${hwPool}d6 vs Thresh 2`,
          fail: "Fail → Fall back to Case Bypass",
          tone: "tool"
        });
        steps.push({
          title: "Swipe Forged Card",
          test: `Opposed: Copier R${copR}×2 vs Maglock R${r}×2`,
          pool: `${copR * 2}d6 vs ${r * 2}d6`,
          fail: "Fail → Locked & ALARM may trigger",
          tone: "danger"
        });
        steps.push({ title: "OPEN!", test: "Forged keycard accepted", pool: "Access Granted", fail: "", tone: "ok" });
        return steps;
      }
      appendCaseBypassSteps(false);
      return steps;
    }

    // Biometric / Scanner locks: Spoof vs Case Bypass
    if (cfg.biometricApproach === "case") {
      appendCaseBypassSteps(false);
      return steps;
    }

    if (cfg.lockType === "DNA Scanner") {
      steps.push({
        title: "Enzyme Sample Bath",
        test: "Chemistry + LOG (5, 1 Hour) + Chem Shop",
        pool: `${chemPool}d6 vs Thresh 5`,
        fail: "Fail → Sample ruined; retry or crack case",
        tone: "tool"
      });
      steps.push({ title: "OPEN!", test: "DNA sample accepted", pool: "Access Granted", fail: "", tone: "ok" });
      return steps;
    }

    if (cfg.lockType === "Facial Recognition") {
      const crowdMod = cfg.crowdBonus ? 2 : 0;
      steps.push({
        title: "Facial Spoof",
        test: `Opposed: Disguise + INT [Mental]${crowdMod ? " (+2 Crowd)" : ""} vs DR ${r}`,
        pool: `${disgPool + crowdMod}d6 vs ${r * 2}d6`,
        fail: "Fail → Rejected & ALARM may trigger",
        tone: "tool"
      });
      steps.push({ title: "OPEN!", test: "Face match accepted", pool: "Access Granted", fail: "", tone: "ok" });
      return steps;
    }

    if (cfg.lockType === "Voice Recognition") {
      steps.push({
        title: "Voice Spoof",
        test: `Opposed: Recording / Voice Modulator R${dupR} vs R${r}`,
        pool: `${dupR * 2}d6 vs ${r * 2}d6`,
        fail: "Fail → Rejected & ALARM may trigger",
        tone: "tool"
      });
      steps.push({ title: "OPEN!", test: "Voiceprint accepted", pool: "Access Granted", fail: "", tone: "ok" });
      return steps;
    }

    // Print Scanner
    steps.push({
      title: "Fake Print Spoof",
      test: `Opposed: Duplicate R${dupR} vs Maglock R${r}`,
      pool: `${dupR * 2}d6 vs ${r * 2}d6`,
      fail: "Fail → Rejected & ALARM may trigger",
      tone: "tool"
    });
    steps.push({ title: "OPEN!", test: "Print duplicate accepted", pool: "Access Granted", fail: "", tone: "ok" });
    return steps;
  }

  /**
   * Renderar ortogonal SVG-flödesgraf i samma Matrix Host-format (docs/SVG_DIAGRAM_STANDARD.md):
   * - Oktagon (#0B5C6E / #7AD4E6): Mållås (Target Lock)
   * - Hexagon (#292D36 / #7AD4E6): Aktivt färdighetstest (Crack Case / Bypass)
   * - Vikt kort (#1F2229 / #F0C06E): Verktyg / Spoof / Copier / Sequencer
   * - Röd spetsig hexagon (#292D36 / #FFB4AB): Anti-Tamper / Larmrisk
   * - Parallellogram (#004E5C / #F0C06E, streckad länk): Högljudd reservväg (Shoot Case Off)
   * - Rundad rektangel (#0D3B2E / #5EEAD4): Öppnat lås (OPEN!)
   * @param {Array<{ title: string, test: string, pool: string, fail: string, tone: string }>} steps
   */
  function renderPathSvg(steps) {
    const W = 1120;
    const hasAlarmRisk = steps.some((s) => Boolean(s.fail) && /alarm/i.test(s.fail));
    const H = hasAlarmRisk ? 196 : 136;
    const count = Math.max(1, steps.length);
    const gap = 36;
    const nodeW = Math.min(204, Math.floor((W - 64 - (count - 1) * gap) / count));
    const nodeH = 58;
    const totalW = count * nodeW + (count - 1) * gap;
    const startX = Math.round((W - totalW) / 2);
    const y = 32;
    const cy = y + nodeH / 2;

    /** Mörk taktisk wiremap-palett synkad med Host Mindmap & Evidence Board. */
    const classifyNode = (/** @type {{ title: string, test: string, pool: string, fail: string, tone: string }} */ s, /** @type {number} */ idx) => {
      if (idx === 0) return { kind: "target", fill: "#131922", stroke: "#7AD4E6", text: "#E6FAFF", sub: "#7AD4E6", dash: "" };
      if (s.tone === "ok") return { kind: "open", fill: "#111C1A", stroke: "#5EEAD4", text: "#CCFBF1", sub: "#5EEAD4", dash: "" };
      if (/shoot case/i.test(s.title)) return { kind: "loud", fill: "#1C1812", stroke: "#F0C06E", text: "#FEF3C7", sub: "#F0C06E", dash: "6 3" };
      if (s.tone === "danger") return { kind: "danger", fill: "#1C1417", stroke: "#FFB4AB", text: "#FFEAE8", sub: "#FFB4AB", dash: "" };
      if (s.tone === "tool" || s.tone === "warn") return { kind: "tool", fill: "#191714", stroke: "#F0C06E", text: "#F4EFE6", sub: "#F0C06E", dash: "" };
      return { kind: "skill", fill: "#151922", stroke: "#7AD4E6", text: "#E2E8F0", sub: "#7AD4E6", dash: "" };
    };

    /** @type {string[]} */
    const cablesSvg = [];
    /** @type {number[]} */
    const alarmXPoints = [];

    const nodesSvg = steps.map((s, i) => {
      const x = startX + i * (nodeW + gap);
      const cx = x + nodeW / 2;
      const meta = classifyNode(s, i);
      const titleTrim = s.title.length > 20 ? `${s.title.slice(0, 18)}…` : s.title;
      const poolTrim = s.pool.length > 24 ? `${s.pool.slice(0, 22)}…` : s.pool;

      if (i < count - 1) {
        const nextMeta = classifyNode(steps[i + 1], i + 1);
        const dashAttr = nextMeta.dash ? `stroke-dasharray="${nextMeta.dash}"` : "";
        const x1 = x + nodeW;
        const x2 = x + nodeW + gap;
        cablesSvg.push(
          `<path d="M ${x1} ${cy} H ${x2}" fill="none" stroke="${nextMeta.stroke}" stroke-width="1.5" ${dashAttr} opacity="0.82" stroke-linecap="round" stroke-linejoin="round" />`
        );
        cablesSvg.push(`<circle cx="${x1}" cy="${cy}" r="2.6" fill="${meta.stroke}" />`);
        cablesSvg.push(`<circle cx="${x2}" cy="${cy}" r="2.6" fill="${nextMeta.stroke}" />`);
      }

      if (s.fail && /alarm/i.test(s.fail)) {
        alarmXPoints.push(cx);
      }

      let shape = "";
      if (meta.kind === "target") {
        const ch = 10;
        const pts = `${x + ch},${y} ${x + nodeW - ch},${y} ${x + nodeW},${y + ch} ${x + nodeW},${y + nodeH - ch} ${x + nodeW - ch},${y + nodeH} ${x + ch},${y + nodeH} ${x},${y + nodeH - ch} ${x},${y + ch}`;
        shape = `<polygon points="${pts}" fill="${meta.fill}" stroke="${meta.stroke}" stroke-width="1.5" />`;
      } else if (meta.kind === "skill" || meta.kind === "danger") {
        const hx = 10;
        const pts = `${x + hx},${y} ${x + nodeW - hx},${y} ${x + nodeW},${cy} ${x + nodeW - hx},${y + nodeH} ${x + hx},${y + nodeH} ${x},${cy}`;
        shape = `<polygon points="${pts}" fill="${meta.fill}" stroke="${meta.stroke}" stroke-width="1.4" />`;
      } else if (meta.kind === "tool") {
        const pts = `${x},${y} ${x + nodeW - 11},${y} ${x + nodeW},${y + 11} ${x + nodeW},${y + nodeH} ${x},${y + nodeH}`;
        const fold = `M ${x + nodeW - 11} ${y} V ${y + 11} H ${x + nodeW}`;
        shape = `<polygon points="${pts}" fill="${meta.fill}" stroke="${meta.stroke}" stroke-width="1.4" /><path d="${fold}" fill="none" stroke="${meta.stroke}" stroke-width="1.1" />`;
      } else if (meta.kind === "loud") {
        const sl = 10;
        const pts = `${x + sl},${y} ${x + nodeW},${y} ${x + nodeW - sl},${y + nodeH} ${x},${y + nodeH}`;
        shape = `<polygon points="${pts}" fill="${meta.fill}" stroke="${meta.stroke}" stroke-width="1.4" stroke-dasharray="6 3" />`;
      } else {
        shape = `<rect x="${x}" y="${y}" width="${nodeW}" height="${nodeH}" rx="6" fill="${meta.fill}" stroke="${meta.stroke}" stroke-width="1.5" />`;
      }

      return `
        <g>
          ${shape}
          <text x="${cx}" y="${y + 16}" text-anchor="middle" fill="${meta.sub}" font-size="8.5" font-family="JetBrains Mono, monospace" font-weight="700" letter-spacing="0.06em">STEP ${i + 1}</text>
          <text x="${cx}" y="${y + 33}" text-anchor="middle" fill="${meta.text}" font-size="11" font-family="JetBrains Mono, monospace" font-weight="700">${esc(titleTrim)}</text>
          <text x="${cx}" y="${y + 48}" text-anchor="middle" fill="${meta.sub}" font-size="9" font-family="JetBrains Mono, monospace" opacity="0.9">${esc(poolTrim)}</text>
        </g>
      `;
    }).join("");

    // Ortogonal röd larmgren längst ned när minst ett steg kan utlösa larm
    let alarmBranchSvg = "";
    if (hasAlarmRisk && alarmXPoints.length > 0) {
      const busY = y + nodeH + 24;
      const alarmW = 310;
      const alarmH = 28;
      const alarmX = Math.round((W - alarmW) / 2);
      const alarmY = busY + 18;
      const alarmCx = alarmX + alarmW / 2;
      const minX = Math.min(...alarmXPoints, alarmCx);
      const maxX = Math.max(...alarmXPoints, alarmCx);

      alarmXPoints.forEach((ax) => {
        cablesSvg.push(`<path d="M ${ax} ${y + nodeH} V ${busY}" fill="none" stroke="#FFB4AB" stroke-width="1.3" stroke-dasharray="5 3" opacity="0.75" stroke-linecap="round" />`);
        cablesSvg.push(`<circle cx="${ax}" cy="${y + nodeH}" r="2.2" fill="#FFB4AB" />`);
      });
      cablesSvg.push(`<path d="M ${minX} ${busY} H ${maxX}" fill="none" stroke="#FFB4AB" stroke-width="1.3" stroke-dasharray="5 3" opacity="0.75" />`);
      cablesSvg.push(`<path d="M ${alarmCx} ${busY} V ${alarmY}" fill="none" stroke="#FFB4AB" stroke-width="1.5" stroke-dasharray="5 3" opacity="0.88" />`);
      cablesSvg.push(`<circle cx="${alarmCx}" cy="${alarmY}" r="2.5" fill="#FFB4AB" />`);

      const ahx = 11;
      const acy = alarmY + alarmH / 2;
      const aPts = `${alarmX + ahx},${alarmY} ${alarmX + alarmW - ahx},${alarmY} ${alarmX + alarmW},${acy} ${alarmX + alarmW - ahx},${alarmY + alarmH} ${alarmX + ahx},${alarmY + alarmH} ${alarmX},${acy}`;
      alarmBranchSvg = `
        <g>
          <polygon points="${aPts}" fill="#1C1417" stroke="#FFB4AB" stroke-width="1.4" />
          <text x="${alarmCx}" y="${acy + 3.5}" text-anchor="middle" fill="#FFEAE8" font-size="9.5" font-family="JetBrains Mono, monospace" font-weight="700">ON FAIL → LOCK STAYS SHUT / ALARM MAY TRIGGER</text>
        </g>
      `;
    }

    const legendHtml = `
      <div class="swn-map-legend mono px-3 py-1.5 border-t md-divider" style="background: rgba(10,13,20,0.92);">
        <span class="swn-map-legend-title">Legend:</span>
        <span class="swn-map-legend-item"><svg width="15" height="15" viewBox="0 0 16 16"><polygon points="5,1 11,1 15,5 15,11 11,15 5,15 1,11 1,5" fill="#131922" stroke="#7AD4E6" stroke-width="1.4"/></svg><span>Target Lock</span></span>
        <span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><polygon points="4,1 14,1 17,7 14,13 4,13 1,7" fill="#151922" stroke="#7AD4E6" stroke-width="1.4"/></svg><span>Skill Test</span></span>
        <span class="swn-map-legend-item"><svg width="15" height="15" viewBox="0 0 16 16"><polygon points="2,1 11,1 14,4 14,15 2,15" fill="#191714" stroke="#F0C06E" stroke-width="1.4"/></svg><span>Tool / Spoof</span></span>
        <span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><polygon points="4,1 14,1 17,7 14,13 4,13 1,7" fill="#1C1417" stroke="#FFB4AB" stroke-width="1.4"/></svg><span>Anti-Tamper / Alarm</span></span>
        <span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><polygon points="4,2 17,2 14,12 1,12" fill="#1C1812" stroke="#F0C06E" stroke-width="1.4"/></svg><span>Loud Fallback</span></span>
        <span class="swn-map-legend-item"><svg width="17" height="14" viewBox="0 0 18 14"><rect x="1" y="2" width="16" height="10" rx="3" fill="#111C1A" stroke="#5EEAD4" stroke-width="1.4"/></svg><span>Open</span></span>
      </div>
    `;

    return `
      <div class="w-full rounded-lg overflow-hidden" style="background: #0A0D14; border: 1px solid var(--md-outline-variant);">
        <div class="flex items-center justify-between gap-2 px-3 py-1.5 border-b md-divider mono text-[10px]" style="background: rgba(16,20,29,0.92);">
          <span class="font-bold tracking-wider" style="color:#7AD4E6;">ACTIVE BREACH PATHWAY // ${esc(draft.lockType.toUpperCase())} (R${draft.maglockRating}${draft.antiTamperRating > 0 ? ` | ANTI-TAMPER R${draft.antiTamperRating}` : ""})</span>
          <span class="opacity-65">${steps.length} Steps</span>
        </div>
        <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" class="w-full block select-none" style="max-height: 240px;" role="img" aria-label="Maglock Breaching Pathway">
          <defs>
            <pattern id="swn-breach-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(122,212,230,0.06)" stroke-width="1" />
            </pattern>
          </defs>
          <rect width="${W}" height="${H}" fill="url(#swn-breach-grid)" />
          ${cablesSvg.join("")}
          ${nodesSvg}
          ${alarmBranchSvg}
        </svg>
        ${legendHtml}
      </div>
    `;
  }

  function getPerimeterSensors() {
    return PERIMETER_SENSORS.slice();
  }

  /** @param {string} k @param {any} v */
  function setDraft(k, v) {
    if (k === "lockType" || k === "method" || k === "cardAccess" || k === "biometricApproach") {
      /** @type {any} */ (draft)[k] = String(v);
    } else if (k === "keypadCodeKnown" || k === "crowdBonus" || k === "hasSequencer" || k === "useLoudCaseFallback") {
      /** @type {any} */ (draft)[k] = Boolean(v);
    } else {
      const parsed = parseInt(String(v), 10);
      /** @type {any} */ (draft)[k] = Number.isFinite(parsed) ? parsed : 0;
    }
    rerender();
  }

  function toggleSensors() {
    sensorsOpen = !sensorsOpen;
    rerender();
  }

  function renderPanel() {
    const steps = buildBreachPath(draft);
    const isBiometric = ["DNA Scanner", "Facial Recognition", "Voice Recognition", "Print Scanner"].includes(draft.lockType);
    const usesCasePath =
      (draft.lockType === "Keypad" && !draft.keypadCodeKnown) ||
      (draft.lockType === "Cardreader" && draft.cardAccess === "none") ||
      (isBiometric && draft.biometricApproach === "case");

    return `
      <div class="md-card p-5 space-y-4 text-xs mono">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b md-divider">
          <div>
            <span class="md-overline">Security &amp; Intrusion // SR5 Maglock Guide</span>
            <h2 class="md-headline">Maglock Breaching &amp; Lockpicking Toolkit</h2>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" onclick="SR5BreachingToolkit.syncFromActiveRunner()" class="md-btn-tonal py-1 px-2.5 text-xs">Sync Runner Pools</button>
            <span class="md-badge-secondary px-2.5 py-1">Maglock R${draft.maglockRating} (${draft.maglockRating * 2}d6)</span>
          </div>
        </div>

        <!-- 1. LOCK TYPE CHIPS -->
        <div class="flex flex-wrap items-center gap-1.5">
          ${LOCK_TYPES.map(t => `
            <button type="button" onclick="SR5BreachingToolkit.setDraft('lockType', '${escAttr(t)}')" class="md-chip py-1 px-2.5 text-xs ${draft.lockType === t ? "selected" : ""}">
              ${esc(t)}
            </button>
          `).join("")}
        </div>

        <!-- 2. HORIZONTAL VISUAL FLOWCHART SVG -->
        ${renderPathSvg(steps)}

        <!-- 3. DYNAMIC CONTEXT CONTROLS + STEP BREAKDOWN -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <!-- LEFT: CONTEXT OPTIONS & RATINGS -->
          <div class="md-card-inner p-3.5 space-y-3">
            <span class="md-overline block border-b md-divider pb-1.5">1. Lock Specs &amp; Approach</span>

            <div class="grid grid-cols-2 gap-2">
              <div class="flex items-center justify-between px-2.5 py-1.5 rounded" style="background: var(--md-surface-container-low);">
                <span>Maglock R:</span>
                <div class="inline-flex items-center gap-1">
                  <button aria-label="Decrease" type="button" ${draft.maglockRating <= 1 ? "disabled" : ""} onclick="SR5BreachingToolkit.setDraft('maglockRating', ${draft.maglockRating - 1})" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-30">-</button>
                  <span class="px-1 font-bold">R${draft.maglockRating}</span>
                  <button type="button" ${draft.maglockRating >= 6 ? "disabled" : ""} onclick="SR5BreachingToolkit.setDraft('maglockRating', ${draft.maglockRating + 1})" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-30">+</button>
                </div>
              </div>
              <div class="flex items-center justify-between px-2.5 py-1.5 rounded" style="background: var(--md-surface-container-low);">
                <span>Anti-Tamper:</span>
                <div class="inline-flex items-center gap-1">
                  <button aria-label="Decrease" type="button" ${draft.antiTamperRating <= 0 ? "disabled" : ""} onclick="SR5BreachingToolkit.setDraft('antiTamperRating', ${draft.antiTamperRating - 1})" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-30">-</button>
                  <span class="px-1 font-bold">${draft.antiTamperRating > 0 ? `R${draft.antiTamperRating}` : "None"}</span>
                  <button type="button" ${draft.antiTamperRating >= 6 ? "disabled" : ""} onclick="SR5BreachingToolkit.setDraft('antiTamperRating', ${draft.antiTamperRating + 1})" class="md-icon-btn w-5 h-5 text-[11px] font-bold disabled:opacity-30">+</button>
                </div>
              </div>
            </div>

            ${draft.lockType === "Keypad" ? `
              <div class="flex flex-wrap gap-2">
                <button type="button" onclick="SR5BreachingToolkit.setDraft('keypadCodeKnown', false)" class="md-chip flex-1 py-1 text-xs ${!draft.keypadCodeKnown ? "selected" : ""}">No Code (Crack Case)</button>
                <button type="button" onclick="SR5BreachingToolkit.setDraft('keypadCodeKnown', true)" class="md-chip flex-1 py-1 text-xs ${draft.keypadCodeKnown ? "selected" : ""}">Code Known</button>
              </div>
              ${!draft.keypadCodeKnown ? `
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <label class="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" ${draft.hasSequencer ? "checked" : ""} onchange="SR5BreachingToolkit.setDraft('hasSequencer', this.checked)" />
                    <span>Have Maglock Sequencer</span>
                  </label>
                  ${draft.hasSequencer ? `
                    <label class="inline-flex items-center gap-1"><span>Seq R:</span><input type="number" min="1" max="6" value="${draft.sequencerRating}" onchange="SR5BreachingToolkit.setDraft('sequencerRating', this.value)" class="md-input w-12 py-0.5 text-center font-bold text-xs" /></label>
                  ` : ""}
                </div>
              ` : ""}
            ` : ""}

            ${draft.lockType === "Cardreader" ? `
              <div class="flex flex-wrap gap-1.5">
                <button type="button" onclick="SR5BreachingToolkit.setDraft('cardAccess', 'none')" class="md-chip flex-1 py-1 text-[11px] ${draft.cardAccess === "none" ? "selected" : ""}">No Card (Crack Case)</button>
                <button type="button" onclick="SR5BreachingToolkit.setDraft('cardAccess', 'brief')" class="md-chip flex-1 py-1 text-[11px] ${draft.cardAccess === "brief" ? "selected" : ""}">Brief Access (Copier)</button>
                <button type="button" onclick="SR5BreachingToolkit.setDraft('cardAccess', 'stolen')" class="md-chip flex-1 py-1 text-[11px] ${draft.cardAccess === "stolen" ? "selected" : ""}">Stolen Card</button>
              </div>
              ${draft.cardAccess === "brief" ? `
                <div class="flex items-center justify-between gap-2">
                  <span>Keycard Copier Rating:</span>
                  <input type="number" min="1" max="6" value="${draft.copierRating}" onchange="SR5BreachingToolkit.setDraft('copierRating', this.value)" class="md-input w-14 py-0.5 text-center font-bold text-xs" />
                </div>
              ` : ""}
            ` : ""}

            ${isBiometric ? `
              <div class="flex flex-wrap gap-2">
                <button type="button" onclick="SR5BreachingToolkit.setDraft('biometricApproach', 'spoof')" class="md-chip flex-1 py-1 text-xs ${draft.biometricApproach === "spoof" ? "selected" : ""}">Spoof / Duplicate</button>
                <button type="button" onclick="SR5BreachingToolkit.setDraft('biometricApproach', 'case')" class="md-chip flex-1 py-1 text-xs ${draft.biometricApproach === "case" ? "selected" : ""}">Crack Case &amp; Rewire</button>
              </div>
              ${draft.biometricApproach === "spoof" && draft.lockType === "Facial Recognition" ? `
                <label class="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" ${draft.crowdBonus ? "checked" : ""} onchange="SR5BreachingToolkit.setDraft('crowdBonus', this.checked)" />
                  <span>Picking out of a crowd (+2 dice pool)</span>
                </label>
              ` : ""}
              ${draft.biometricApproach === "spoof" && (draft.lockType === "Print Scanner" || draft.lockType === "Voice Recognition") ? `
                <div class="flex items-center justify-between gap-2">
                  <span>${draft.lockType === "Print Scanner" ? "Duplicate Print Rating:" : "Recording / Voice Mod Rating:"}</span>
                  <input type="number" min="1" max="6" value="${draft.duplicateRating}" onchange="SR5BreachingToolkit.setDraft('duplicateRating', this.value)" class="md-input w-14 py-0.5 text-center font-bold text-xs" />
                </div>
              ` : ""}
            ` : ""}

            ${usesCasePath ? `
              <label class="flex items-center gap-1.5 cursor-pointer pt-1 border-t md-divider">
                <input type="checkbox" ${draft.useLoudCaseFallback ? "checked" : ""} onchange="SR5BreachingToolkit.setDraft('useLoudCaseFallback', this.checked)" />
                <span>Case test failed &rarr; Shoot case off (Barrier R${draft.maglockRating})</span>
              </label>
            ` : ""}

            <!-- Runner Dice Pool Overrides -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t md-divider">
              <label class="space-y-0.5">
                <span class="md-overline block text-[9px]">Locksmith+AGI</span>
                <input type="number" min="0" max="30" value="${draft.locksmithPool}" onchange="SR5BreachingToolkit.setDraft('locksmithPool', this.value)" class="md-input w-full py-0.5 text-center font-bold text-xs" />
              </label>
              <label class="space-y-0.5">
                <span class="md-overline block text-[9px]">Hardware+LOG</span>
                <input type="number" min="0" max="30" value="${draft.hardwarePool}" onchange="SR5BreachingToolkit.setDraft('hardwarePool', this.value)" class="md-input w-full py-0.5 text-center font-bold text-xs" />
              </label>
              <label class="space-y-0.5">
                <span class="md-overline block text-[9px]">Chem+LOG</span>
                <input type="number" min="0" max="30" value="${draft.chemistryPool}" onchange="SR5BreachingToolkit.setDraft('chemistryPool', this.value)" class="md-input w-full py-0.5 text-center font-bold text-xs" />
              </label>
              <label class="space-y-0.5">
                <span class="md-overline block text-[9px]">Disguise+INT</span>
                <input type="number" min="0" max="30" value="${draft.disguisePool}" onchange="SR5BreachingToolkit.setDraft('disguisePool', this.value)" class="md-input w-full py-0.5 text-center font-bold text-xs" />
              </label>
            </div>
          </div>

          <!-- RIGHT: STEP-BY-STEP ROLL BREAKDOWN -->
          <div class="md-card-inner p-3.5 space-y-2">
            <span class="md-overline block border-b md-divider pb-1.5">2. Step-by-Step Resolution</span>
            ${steps.map((s, i) => `
              <div class="md-card p-2.5 space-y-0.5" style="border-left: 3px solid ${s.tone === "ok" ? "#5EEAD4" : (s.tone === "danger" ? "var(--md-error)" : (s.tone === "tool" || s.tone === "warn" ? "#F0C06E" : "var(--md-primary)"))};">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="font-bold">${i + 1}. ${esc(s.title)}</span>
                  <span class="${s.tone === "ok" ? "md-badge-primary" : (s.tone === "danger" ? "md-badge-error" : "md-badge-secondary")} px-1.5 py-0 text-[10px] font-bold">${esc(s.pool)}</span>
                </div>
                <div class="md-body-sm text-[11px]">${esc(s.test)}</div>
                ${s.fail ? `<div class="text-[10px]" style="color: var(--md-error);">${esc(s.fail)}</div>` : ""}
              </div>
            `).join("")}
          </div>
        </div>

        <!-- COLLAPSIBLE PERIMETER SENSOR REFERENCE -->
        <div class="rounded overflow-hidden" style="border: 1px solid var(--md-outline-variant); background: var(--md-surface-container-low);">
          <button type="button" onclick="SR5BreachingToolkit.toggleSensors()" class="w-full flex items-center justify-between gap-2 px-3 py-2 text-left bg-transparent border-0 cursor-pointer text-inherit">
            <span class="inline-flex items-center gap-2 font-bold uppercase tracking-wider text-xs">
              <span class="inline-block w-4 text-center" style="color: var(--cp-focus, var(--md-primary));">${sensorsOpen ? "v" : "&gt;"}</span>
              <span>Perimeter Sensor Reference (${PERIMETER_SENSORS.length})</span>
            </span>
            <span class="md-body-sm text-[10px]">Cameras, Lasers, Pressure Pads, Motion &amp; Olfactory</span>
          </button>
          ${sensorsOpen ? `
            <div class="p-3 overflow-x-auto border-t md-divider">
              <table class="md-table w-full text-left text-xs">
                <thead><tr><th>Sensor</th><th>Opposition / Threshold</th><th>Runner Counter</th><th>Alarm Condition</th></tr></thead>
                <tbody>
                  ${PERIMETER_SENSORS.map(s => `
                    <tr>
                      <td class="font-semibold">${esc(s.name)}</td>
                      <td class="mono">${esc(s.opposition)}</td>
                      <td>${esc(s.runnerTest)}</td>
                      <td>${esc(s.alarm)}</td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          ` : ""}
        </div>
      </div>
    `;
  }

  return {
    LOCK_TYPES,
    evaluateMaglock,
    buildBreachPath,
    getPerimeterSensors,
    syncFromActiveRunner,
    setDraft,
    toggleSensors,
    renderPanel
  };
})();
