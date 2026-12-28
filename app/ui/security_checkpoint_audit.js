/**
 * SIXTH WORLD NEXUS UI - SKIVA 4.3: SECURITY AUDIT & GATEKEEPER CHECKPOINT (SR5 pp. 359-366)
 * Evaluerar en runners utrustning, Fake SIN, cyberware och aktiva foci mot en konfigurerbar
 * säkerhetskontroll (CHK) och ger exakta trösklar och tärningspölar för spelbordet.
 */
window.SR5SecurityCheckpointAudit = (function() {
  const STORAGE_KEY = "swn_security_checkpoints_v1";
  const DEFAULT_CHECKPOINTS = [
    { id: "chk_corp_lobby", name: "Corporate Lobby Checkpoint (CHK)", sinScannerRating: 4, madScannerRating: 4, cyberwareScannerRating: 3, olfactoryRating: 2, astralWardForce: 4, guardPerceptionPool: 10 },
    { id: "chk_zero_vault", name: "Zero-Zone Vault Airlock", sinScannerRating: 6, madScannerRating: 6, cyberwareScannerRating: 5, olfactoryRating: 4, astralWardForce: 6, guardPerceptionPool: 14 },
    { id: "chk_customs", name: "Border / Airport Customs", sinScannerRating: 5, madScannerRating: 5, cyberwareScannerRating: 4, olfactoryRating: 4, astralWardForce: 3, guardPerceptionPool: 12 },
    { id: "chk_vip_club", name: "Nightclub / VIP Door", sinScannerRating: 2, madScannerRating: 3, cyberwareScannerRating: 0, olfactoryRating: 1, astralWardForce: 0, guardPerceptionPool: 8 }
  ];

  function loadCheckpoints() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_) {}
    return DEFAULT_CHECKPOINTS.map(c => ({ ...c }));
  }

  let savedCheckpoints = loadCheckpoints();
  let activeId = savedCheckpoints[0]?.id || null;
  let config = { ...(savedCheckpoints[0] || DEFAULT_CHECKPOINTS[0]) };

  function persistCheckpoints() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(savedCheckpoints)); } catch (_) {}
  }

  function getCheckpoints() {
    return savedCheckpoints.map(c => ({ ...c }));
  }

  function selectCheckpoint(id) {
    const found = savedCheckpoints.find(c => c.id === id);
    if (!found) return;
    activeId = found.id;
    config = { ...found };
    rerender();
  }

  function newCheckpoint() {
    activeId = null;
    config = {
      name: "New Security Checkpoint",
      sinScannerRating: 3,
      madScannerRating: 3,
      cyberwareScannerRating: 2,
      olfactoryRating: 0,
      astralWardForce: 0,
      guardPerceptionPool: 8
    };
    rerender();
  }

  function saveCheckpoint() {
    const cleanName = String(config.name || "").trim() || "Security Checkpoint";
    const entry = {
      id: activeId || ("chk_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5)),
      name: cleanName,
      sinScannerRating: clamp(config.sinScannerRating, 0, 6),
      madScannerRating: clamp(config.madScannerRating, 0, 6),
      cyberwareScannerRating: clamp(config.cyberwareScannerRating, 0, 6),
      olfactoryRating: clamp(config.olfactoryRating, 0, 6),
      astralWardForce: clamp(config.astralWardForce, 0, 12),
      guardPerceptionPool: clamp(config.guardPerceptionPool, 0, 30)
    };
    const idx = savedCheckpoints.findIndex(c => c.id === entry.id);
    if (idx >= 0) savedCheckpoints[idx] = entry;
    else savedCheckpoints.push(entry);
    activeId = entry.id;
    config = { ...entry };
    persistCheckpoints();
    if (window.SR5Toast) window.SR5Toast.success(`Saved checkpoint "${entry.name}".`);
    rerender();
    return entry;
  }

  function deleteCheckpoint(id) {
    if (savedCheckpoints.length <= 1) return;
    savedCheckpoints = savedCheckpoints.filter(c => c.id !== id);
    if (activeId === id) {
      activeId = savedCheckpoints[0]?.id || null;
      config = { ...(savedCheckpoints[0] || DEFAULT_CHECKPOINTS[0]) };
    }
    persistCheckpoints();
    rerender();
  }

  function pushToSiteMap() {
    const active = window.SR5GMMissionBriefing?.getActiveMission?.();
    if (!active) {
      if (window.SR5Toast) window.SR5Toast.info("Open Run Planner to initialize a Site Map first.");
      return;
    }
    const details = `SIN R${config.sinScannerRating} | MAD R${config.madScannerRating} | CW R${config.cyberwareScannerRating} | Olf R${config.olfactoryRating} | Ward F${config.astralWardForce} | Guard ${config.guardPerceptionPool}d6`;
    active.mapPins = Array.isArray(active.mapPins) ? active.mapPins : [];
    active.mapPins.push({
      type: "chk",
      layer: "physical",
      label: String(config.name || "Checkpoint").slice(0, 22),
      details,
      x: 340,
      y: 140
    });
    if (typeof window.SR5GMMissionBriefing?.save === "function") window.SR5GMMissionBriefing.save();
    if (window.SR5Toast) window.SR5Toast.success(`Added "${config.name}" checkpoint pin to Site Map.`);
  }

  function esc(s) {
    return (window.escHtml || ((v) => String(v ?? "")))(s);
  }

  function rerender() {
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function clamp(v, lo, hi) {
    const n = Number(v);
    if (!Number.isFinite(n)) return lo;
    return Math.max(lo, Math.min(hi, Math.floor(n)));
  }

  function evaluateRunner(checkpoint, state, sheet) {
    const chk = { ...config, ...(checkpoint || {}) };
    const st = state || {};
    const sh = sheet || {};
    const checks = [];
    const heatCtx = window.SR5CampaignHeat?.getEffectiveConsequences
      ? window.SR5CampaignHeat.getEffectiveConsequences(chk.district !== undefined ? chk.district : undefined, chk.factionId !== undefined ? chk.factionId : undefined)
      : { heat: 0, tier: "COLD", scannerMod: 0, guardPoolMod: 0, district: "", summary: "" };
    const scannerBonus = Number(heatCtx.scannerMod || 0);
    const guardBonus = Number(heatCtx.guardPoolMod || 0);

    // 1. SIN Verification Scanner (SR5 p. 367): Scanner rolls Rating x2 vs Threshold = Fake SIN Rating
    const baseSinR = clamp(chk.sinScannerRating, 0, 6);
    const sinR = baseSinR > 0 ? clamp(baseSinR + scannerBonus, 0, 6) : 0;
    if (sinR > 0) {
      const sins = Array.isArray(st.sins) ? st.sins : [];
      const activeSin = sins.find((s) => s && s.active) || sins[0] || null;
      const fakeRating = activeSin ? clamp(activeSin.rating ?? 1, 1, 6) : 0;
      const gmPool = sinR * 2;
      const severity = !activeSin ? "AUTO_FLAG" : (sinR > fakeRating ? "HIGH_RISK" : "CONTESTED");
      checks.push({
        scanner: "SIN Verification",
        gmPool,
        threshold: fakeRating,
        severity,
        flaggedItems: activeSin ? [`${activeSin.name || "Fake SIN"} (R${fakeRating})`] : ["No Active SIN"],
        prompt: activeSin
          ? `GM rolls ${gmPool}d6 SIN Scanner R${sinR} vs Threshold ${fakeRating} (${activeSin.name || "Fake SIN"} R${fakeRating})`
          : `AUTO-FLAG: Runner has no active SIN at SIN Scanner R${sinR} gate.`
      });
    }

    // 2. MAD Scanner (SR5 p. 362): detects ferrous/metallic firearms, blades, grenades, cyberware
    const baseMadR = clamp(chk.madScannerRating, 0, 6);
    const madR = baseMadR > 0 ? clamp(baseMadR + scannerBonus, 0, 6) : 0;
    if (madR > 0) {
      const flagged = [];
      (st.weapons || []).forEach((w) => {
        if (w && w.name) flagged.push(w.name);
      });
      (st.augmentations || []).forEach((a) => {
        if (a && a.name && !/bioware/i.test(String(a.category || ""))) flagged.push(a.name);
      });
      const gmPool = madR * 2;
      checks.push({
        scanner: "MAD Scanner",
        gmPool,
        threshold: 1,
        severity: flagged.length > 0 ? "HIGH_RISK" : "CLEAR",
        flaggedItems: flagged,
        prompt: flagged.length > 0
          ? `GM rolls ${gmPool}d6 MAD R${madR} vs Threshold 1 (Flags: ${flagged.slice(0, 4).join(", ")}${flagged.length > 4 ? " ..." : ""})`
          : `CLEAR: No metallic weapons or cyberware detected by MAD R${madR}.`
      });
    }

    // 3. Cyberware Scanner (SR5 p. 363): Rating x2 vs Threshold based on grade (Std 1, Alpha 2, Beta 3, Delta 4)
    const cwR = clamp(chk.cyberwareScannerRating, 0, 6);
    if (cwR > 0) {
      const augs = Array.isArray(st.augmentations) ? st.augmentations : [];
      const flagged = augs.map((a) => `${a.name || "Ware"} (${a.grade || "Standard"})`);
      const gmPool = cwR * 2;
      checks.push({
        scanner: "Cyberware Scanner",
        gmPool,
        threshold: augs.length ? 2 : 0,
        severity: augs.length > 0 ? "CONTESTED" : "CLEAR",
        flaggedItems: flagged,
        prompt: augs.length > 0
          ? `GM rolls ${gmPool}d6 Cyberware Scanner R${cwR} (Hits reveal ware grade; ${augs.length} implant(s) installed)`
          : `CLEAR: No augmentations installed.`
      });
    }

    // 4. Olfactory Scanner (SR5 p. 363): detects explosives, firearms propellant, drugs/chems
    const olfR = clamp(chk.olfactoryRating, 0, 6);
    if (olfR > 0) {
      const flagged = [];
      (st.gear || []).forEach((g) => {
        const hay = `${g?.name || ""} ${g?.category || ""}`.toLowerCase();
        if (/drug|chem|explosive|grenade|toxin|jazz|kamikaze|novacoke|c4|c12/.test(hay)) flagged.push(g.name);
      });
      (st.weapons || []).forEach((w) => {
        if (w && w.name) flagged.push(`${w.name} (propellant residue)`);
      });
      checks.push({
        scanner: "Olfactory Sniffer",
        gmPool: olfR * 2,
        threshold: 2,
        severity: flagged.length > 0 ? "CONTESTED" : "CLEAR",
        flaggedItems: flagged,
        prompt: flagged.length > 0
          ? `GM rolls ${olfR * 2}d6 Olfactory R${olfR} vs Threshold 2 (Traces: ${flagged.slice(0, 3).join(", ")})`
          : `CLEAR: No propellant, drug, or explosive traces detected.`
      });
    }

    // 5. Astral Ward (SR5 p. 316): Force x2 vs active foci / sustained spells / dual-natured
    const wardF = clamp(chk.astralWardForce, 0, 12);
    if (wardF > 0) {
      const activeFoci = (st.foci || []).filter((f) => f && f.active !== false);
      const isAwakened = Number(sh.attrs?.MAG?.total || 0) > 0;
      const flagged = activeFoci.map((f) => `${f.name || "Focus"} (F${f.force ?? f.rating ?? 1})`);
      checks.push({
        scanner: "Astral Ward",
        gmPool: wardF * 2,
        threshold: 1,
        severity: flagged.length > 0 ? "HIGH_RISK" : (isAwakened ? "CONTESTED" : "CLEAR"),
        flaggedItems: flagged,
        prompt: flagged.length > 0
          ? `GM rolls ${wardF * 2}d6 Astral Ward (F${wardF}) vs Active Focus Force x2 (${flagged.join(", ")})`
          : (isAwakened
              ? `Astral Ward F${wardF}: Mundane passage OK if no active foci/sustained spells.`
              : `CLEAR: Mundane runner passes Astral Ward F${wardF} unhindered.`)
      });
    }

    // 6. Guard Physical Pat-Down / Perception (SR5 p. 420)
    const baseGuardPool = clamp(chk.guardPerceptionPool, 0, 30);
    const guardPool = baseGuardPool > 0 ? clamp(baseGuardPool + guardBonus, 0, 34) : 0;
    if (guardPool > 0) {
      const restricted = (st.gear || []).filter((g) => /[RF]/i.test(String(g?.availability || g?.legal || "")));
      const concealItems = [...(st.weapons || []).map((w) => w.name), ...restricted.map((g) => g.name)].filter(Boolean);
      checks.push({
        scanner: "Guard Perception",
        gmPool: guardPool,
        threshold: 1,
        severity: concealItems.length > 0 ? "CONTESTED" : "CLEAR",
        flaggedItems: concealItems,
        prompt: concealItems.length > 0
          ? `GM rolls ${guardPool}d6 Guard Perception vs Runner Palming + AGI [Physical] +/- Concealability (${concealItems.length} item(s))`
          : `CLEAR: No restricted or concealed weapons on sheet.`
      });
    }

    return {
      checkpointName: chk.name,
      runnerName: st.name || "Active Runner",
      heatContext: heatCtx,
      checks
    };
  }

  function setConfig(k, v) {
    if (k === "name" || k === "district" || k === "factionId") config[k] = String(v || "");
    else config[k] = Number(v || 0);
    rerender();
  }

  function renderPanel() {
    const st = window.AppStore?.state || {};
    const sh = window.AppStore?.sheet || {};
    const report = evaluateRunner(config, st, sh);

    return `
      <div class="md-card p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="md-overline">Checkpoint &amp; SIN Audit</span>
            <h2 class="md-headline">Security Audit &amp; Gatekeeper Checkpoint (CHK)</h2>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            ${report.heatContext && (report.heatContext.scannerMod > 0 || report.heatContext.guardPoolMod > 0)
              ? `<span class="md-badge-error px-2.5 py-1 mono text-xs font-bold">HEAT ${report.heatContext.heat}/10 (${esc(report.heatContext.district || "Active")}): +${report.heatContext.scannerMod} Scanner | +${report.heatContext.guardPoolMod}d6 Guard</span>`
              : ""}
            <span class="md-badge-secondary px-2.5 py-1 mono text-xs">Runner: ${esc(report.runnerName)}</span>
            <button type="button" onclick="SR5SecurityCheckpointAudit.pushToSiteMap()" class="md-btn-outlined py-1 px-2.5 text-xs" title="Place a CHK pin with these scanner ratings on the active Site Map">&rarr; Site Map</button>
            <button type="button" onclick="SR5SecurityCheckpointAudit.newCheckpoint()" class="md-btn-tonal py-1 px-2.5 text-xs">+ New</button>
            <button type="button" onclick="SR5SecurityCheckpointAudit.saveCheckpoint()" class="md-btn-filled py-1 px-3 text-xs">Save Checkpoint</button>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 pb-2 border-b md-divider">
          <span class="md-overline text-[10px] mr-1">Saved Checkpoints (${savedCheckpoints.length}):</span>
          ${savedCheckpoints.map(cp => {
            const isSel = cp.id === activeId;
            return `
              <span class="inline-flex items-center gap-0.5">
                <button type="button" onclick="SR5SecurityCheckpointAudit.selectCheckpoint('${esc(cp.id)}')" class="swn-chip-tonal ${isSel ? 'is-active' : ''}" style="height:24px;">
                  ${esc(cp.name)}
                </button>
                ${savedCheckpoints.length > 1 ? `<button type="button" aria-label="Delete checkpoint" onclick="SR5SecurityCheckpointAudit.deleteCheckpoint('${esc(cp.id)}')" class="md-icon-btn w-5 h-5 text-[10px] opacity-60 hover:opacity-100">&times;</button>` : ''}
              </span>
            `;
          }).join("")}
        </div>

        <div class="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          <div class="col-span-2">
            <label class="text-[11px] opacity-75 block mb-1">Checkpoint Label</label>
            <input type="text" value="${esc(config.name)}" onchange="SR5SecurityCheckpointAudit.setConfig('name', this.value)" class="md-input w-full text-xs" />
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-1">SIN Scanner (0-6)</label>
            <input type="number" min="0" max="6" value="${config.sinScannerRating}" onchange="SR5SecurityCheckpointAudit.setConfig('sinScannerRating', this.value)" class="md-input w-full text-xs mono" />
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-1">MAD Scanner (0-6)</label>
            <input type="number" min="0" max="6" value="${config.madScannerRating}" onchange="SR5SecurityCheckpointAudit.setConfig('madScannerRating', this.value)" class="md-input w-full text-xs mono" />
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-1">Cyberware Scanner (0-6)</label>
            <input type="number" min="0" max="6" value="${config.cyberwareScannerRating}" onchange="SR5SecurityCheckpointAudit.setConfig('cyberwareScannerRating', this.value)" class="md-input w-full text-xs mono" />
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-1">Olfactory Sniffer (0-6)</label>
            <input type="number" min="0" max="6" value="${config.olfactoryRating}" onchange="SR5SecurityCheckpointAudit.setConfig('olfactoryRating', this.value)" class="md-input w-full text-xs mono" />
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-1">Astral Ward Force (0-12)</label>
            <input type="number" min="0" max="12" value="${config.astralWardForce}" onchange="SR5SecurityCheckpointAudit.setConfig('astralWardForce', this.value)" class="md-input w-full text-xs mono" />
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-1">Guard Perception Pool</label>
            <input type="number" min="0" max="24" value="${config.guardPerceptionPool}" onchange="SR5SecurityCheckpointAudit.setConfig('guardPerceptionPool', this.value)" class="md-input w-full text-xs mono" />
          </div>
        </div>

        <div class="space-y-2">
          ${report.checks.map((c) => `
            <div class="p-3 rounded flex flex-wrap items-center justify-between gap-2" style="background:var(--md-surface-container-low);">
              <div class="space-y-0.5 min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <strong class="text-xs">${esc(c.scanner)}</strong>
                  <span class="mono text-[10px] px-1.5 py-0.5 rounded ${c.severity === "CLEAR" ? "md-badge-secondary" : "md-badge-error"}">${esc(c.severity)}</span>
                </div>
                <div class="text-xs opacity-90">${esc(c.prompt)}</div>
              </div>
              <div class="mono text-xs font-bold shrink-0">${c.gmPool}d6</div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  return { evaluateRunner, setConfig, getCheckpoints, selectCheckpoint, newCheckpoint, saveCheckpoint, deleteCheckpoint, pushToSiteMap, renderPanel };
})();
