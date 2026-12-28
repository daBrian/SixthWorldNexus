/**
 * SIXTH WORLD NEXUS UI - SKIVA 4.8: GM SECRET ROLL MATRIX & SHARED PARTY OPERATIONS
 * Visar alla passiva hemliga tärningspölar per runner (Perception, Assensing, Composure,
 * Judge Intentions, Memory, Surprise, Active SIN, Essence) samt delade lagresurser.
 */
window.SR5GMSecretMatrix = (function() {
  const IMPROV_KEY = "swn_gm_improv_explosives_v1";
  const OUTCOME_OPTIONS = [
    { id: "stable",     label: "Stable (Works as rated)",          tone: "md-badge-primary" },
    { id: "weak",       label: "Weak (-2 Effective Rating)",       tone: "md-badge-secondary" },
    { id: "dud",        label: "Hidden Failure (Dud on Trigger)",  tone: "md-badge-tertiary" },
    { id: "glitch",     label: "Glitch (Unstable / Shaky Fuse)",   tone: "md-badge-error" },
    { id: "crit_glitch",label: "Critical Glitch (Premature Blast!)", tone: "md-badge-error" }
  ];

  let improvBatches = [];
  let improvDraft = { runnerUid: "", compound: "ANFO", workspace: "shop", label: "", rating: 4, kg: 1, outcome: "stable", secretNote: "" };

  function getMakingExplosivesTable() {
    return window.SR5Registry?.getCollection?.("reference_tables", "makingExplosivesThresholds", true) || [];
  }

  function loadImprov() {
    try {
      const raw = (window.SR5StorageDB && typeof window.SR5StorageDB.getItem === "function")
        ? window.SR5StorageDB.getItem(IMPROV_KEY)
        : (typeof localStorage !== "undefined" ? localStorage.getItem(IMPROV_KEY) : null);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) improvBatches = parsed;
      }
    } catch (_) {}
  }

  function saveImprov() {
    try {
      const json = JSON.stringify(improvBatches);
      if (window.SR5StorageDB && typeof window.SR5StorageDB.setItem === "function") {
        window.SR5StorageDB.setItem(IMPROV_KEY, json);
      } else if (typeof localStorage !== "undefined") {
        localStorage.setItem(IMPROV_KEY, json);
      }
    } catch (_) {}
  }

  loadImprov();

  function esc(s) {
    return (window.escHtml || ((v) => String(v ?? "")))(s);
  }

  function setImprovField(key, val) {
    if (key === "rating") improvDraft.rating = Math.max(3, Math.min(6, parseInt(String(val), 10) || 4));
    else if (key === "kg") improvDraft.kg = Math.max(0.25, Math.min(50, parseFloat(String(val)) || 1));
    else improvDraft[key] = String(val ?? "");
    window.AppStore?.update(() => {});
  }

  function addImprovBatch() {
    const rows = buildMatrixRows();
    const runner = rows.find(r => r.uid === improvDraft.runnerUid) || rows[0] || null;
    const rating = Math.max(3, Math.min(6, Number(improvDraft.rating ?? 4)));
    const kg = Math.max(0.25, Number(improvDraft.kg ?? 1));
    const rawCost = Math.round(rating * 25 * kg);
    const outcomeObj = OUTCOME_OPTIONS.find(o => o.id === improvDraft.outcome) || OUTCOME_OPTIONS[0];
    const tbl = getMakingExplosivesTable();
    const expRow = tbl.find(e => e.name === improvDraft.compound) || tbl[0] || { name: improvDraft.compound || "ANFO", shopThreshold: 16, facilityThreshold: 12 };
    const thresh = improvDraft.workspace === "facility" ? expRow.facilityThreshold : expRow.shopThreshold;
    improvBatches.unshift({
      id: "imp_" + Date.now().toString(36),
      runnerName: runner ? runner.name : "Runner",
      demoPool: runner ? runner.demolitions : 0,
      compound: expRow.name,
      workspace: improvDraft.workspace === "facility" ? "Facility" : "Shop",
      threshold: thresh,
      label: (improvDraft.label || "").trim() || `${expRow.name} Batch (R${rating}, ${kg} kg)`,
      rating,
      kg,
      rawCost,
      outcome: outcomeObj.id,
      secretNote: (improvDraft.secretNote || "").trim()
    });
    improvDraft.label = "";
    improvDraft.secretNote = "";
    saveImprov();
    window.AppStore?.update(() => {});
  }

  function removeImprovBatch(idx) {
    if (idx >= 0 && idx < improvBatches.length) {
      improvBatches.splice(idx, 1);
      saveImprov();
      window.AppStore?.update(() => {});
    }
  }

  function readAttr(runner, sheet, key) {
    if (sheet?.attrs && sheet.attrs[key] !== undefined) {
      const v = sheet.attrs[key];
      return typeof v === "object" ? Number(v.total ?? v.nat ?? 0) : Number(v || 0);
    }
    const bag = runner?.attrs || runner?.attributes;
    if (bag && bag[key] !== undefined) {
      const v = bag[key];
      return typeof v === "object" ? Number(v.total ?? v.nat ?? 0) : Number(v || 0);
    }
    return 1;
  }

  function readSkill(runner, sheet, name) {
    const list = Array.isArray(sheet?.computedSkills) && sheet.computedSkills.length
      ? sheet.computedSkills
      : (Array.isArray(runner?.skills) ? runner.skills : []);
    const hit = list.find((s) => String(s?.name || "").toLowerCase() === name.toLowerCase());
    return hit ? Number(hit.rating || 0) : 0;
  }

  function buildMatrixRows(rosterList) {
    const list = Array.isArray(rosterList)
      ? rosterList
      : Object.values(window.AppStore?.roster || {}).filter((c) => c && c.uid);

    return list.map((r) => {
      let sh = null;
      if (window.SR5Calculator) {
        try {
          if (typeof window.SR5Calculator.compute === "function") sh = window.SR5Calculator.compute(r);
          else if (typeof window.SR5Calculator.calculateSheet === "function") sh = window.SR5Calculator.calculateSheet(r);
        } catch (_) { sh = null; }
      }
      const intVal = readAttr(r, sh, "INT");
      const reaVal = readAttr(r, sh, "REA");
      const wilVal = readAttr(r, sh, "WIL");
      const logVal = readAttr(r, sh, "LOG");
      const chaVal = readAttr(r, sh, "CHA");
      const percSkill = readSkill(r, sh, "Perception");
      const assSkill = readSkill(r, sh, "Assensing");
      const demoSkill = readSkill(r, sh, "Demolitions");
      const chemSkill = readSkill(r, sh, "Chemistry");
      const activeSin = (Array.isArray(r.sins) ? r.sins : []).find((s) => s && s.active) || (r.sins && r.sins[0]) || null;

      return {
        uid: r.uid || "",
        name: r.name || "Unnamed Runner",
        perception: intVal + percSkill,
        assensing: assSkill > 0 ? intVal + assSkill : 0,
        demolitions: logVal + demoSkill,
        chemistry: logVal + chemSkill,
        composure: sh?.derived?.composure ?? (chaVal + wilVal),
        judgeIntentions: sh?.derived?.judgeIntentions ?? (chaVal + intVal),
        memory: sh?.derived?.memory ?? (logVal + wilVal),
        surprise: reaVal + intVal,
        activeSinRating: activeSin ? Number(activeSin.rating || 0) : 0,
        activeSinName: activeSin ? String(activeSin.name || "Fake SIN") : "None",
        essence: Number(sh?.essence ?? r.essence ?? 6)
      };
    });
  }

  function renderPanel() {
    const rows = buildMatrixRows();
    const rep = window.SR5CampaignLedger?.getState?.().groupRep || { streetCred: 0, notoriety: 0, publicAwareness: 0 };
    const safehouses = window.SR5LifestyleAdvanced?.getSafehouses?.() || [];

    return `
      <div class="space-y-4">
        <div class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="md-overline">Passive GM Reference</span>
              <h2 class="md-headline">GM Secret Roll Matrix &amp; Shared Party Ops</h2>
            </div>
            <div class="flex flex-wrap gap-2 text-xs mono">
              <span class="md-badge-secondary px-2 py-1">Party Cred: ${rep.streetCred}</span>
              <span class="md-badge-secondary px-2 py-1">Notoriety: ${rep.notoriety}</span>
              <span class="md-badge-secondary px-2 py-1">Public Awareness: ${rep.publicAwareness}</span>
              <span class="md-badge-secondary px-2 py-1">Safehouses: ${safehouses.length}</span>
            </div>
          </div>

          <div class="swn-desktop-only overflow-x-auto">
            <table class="md-table w-full text-left text-xs mono">
              <thead>
                <tr>
                  <th>Runner</th>
                  <th>Perception</th>
                  <th>Assensing</th>
                  <th>Composure</th>
                  <th>Judge Int.</th>
                  <th>Memory</th>
                  <th>Surprise</th>
                  <th>Active SIN</th>
                  <th>Essence</th>
                </tr>
              </thead>
              <tbody>
                ${rows.length ? rows.map((r) => `
                  <tr>
                    <td class="font-bold">${esc(r.name)}</td>
                    <td>${r.perception}d6</td>
                    <td>${r.assensing > 0 ? r.assensing + "d6" : "--"}</td>
                    <td>${r.composure}d6</td>
                    <td>${r.judgeIntentions}d6</td>
                    <td>${r.memory}d6</td>
                    <td>${r.surprise}d6</td>
                    <td>${r.activeSinRating > 0 ? `R${r.activeSinRating} (${esc(r.activeSinName)})` : "None"}</td>
                    <td>${r.essence.toFixed(2)}</td>
                  </tr>
                `).join("") : `<tr><td colspan="9" class="opacity-70 py-4 text-center">No runners loaded in Roster yet.</td></tr>`}
              </tbody>
            </table>
          </div>
          <div class="swn-mobile-only space-y-2.5">
            ${rows.length ? rows.map((r) => `
              <div class="md-card-inner p-3 space-y-2 text-xs mono">
                <div class="flex items-center justify-between gap-2">
                  <strong class="text-sm">${esc(r.name)}</strong>
                  <span class="md-badge-secondary px-2 py-0.5">ESS ${r.essence.toFixed(2)}</span>
                </div>
                <div class="grid grid-cols-3 gap-1.5 text-[11px]">
                  <div>Perc: <b>${r.perception}d6</b></div>
                  <div>Assens: <b>${r.assensing > 0 ? r.assensing + "d6" : "--"}</b></div>
                  <div>Surp: <b>${r.surprise}d6</b></div>
                  <div>Comp: <b>${r.composure}d6</b></div>
                  <div>Judge: <b>${r.judgeIntentions}d6</b></div>
                  <div>Mem: <b>${r.memory}d6</b></div>
                </div>
                <div class="text-[11px] opacity-80">SIN: ${r.activeSinRating > 0 ? `R${r.activeSinRating} (${esc(r.activeSinName)})` : "None"}</div>
              </div>
            `).join("") : `<div class="text-xs opacity-70 text-center py-4">No runners loaded in Roster yet.</div>`}
          </div>
        </div>

        <!-- HIDDEN GM-ONLY: HOMEMADE EXPLOSIVES SYNTHESIS (FAILURES & GLITCHES) -->
        ${(() => {
          const mkTbl = getMakingExplosivesTable();
          const curExp = mkTbl.find(e => e.name === improvDraft.compound) || mkTbl[0] || { name: "ANFO", shopThreshold: 16, facilityThreshold: 12 };
          const curThresh = improvDraft.workspace === "facility" ? curExp.facilityThreshold : curExp.shopThreshold;
          return `
        <details class="swn-hud-fold" data-fold-id="gm-secret-improv-exp">
          <summary class="swn-hud-fold-sum">
            <span class="swn-fold-left">
              <span class="swn-fold-chevron">&gt;</span>
              <span>GM Secret: Homemade Explosives Synthesis (Failures &amp; Glitches)</span>
              <span class="${improvBatches.length > 0 ? "md-badge-error" : "md-badge-secondary"} px-2 py-0.5 text-[10px] mono font-bold">${improvBatches.length} Tracked</span>
            </span>
            <span class="md-body-sm mono text-[11px]">GM Eyes Only</span>
          </summary>
          <div class="swn-fold-body space-y-3 text-xs mono">
            <div class="md-card-inner p-3 space-y-2.5">
              <div class="md-body-sm">
                <b>Demolitions + LOG [Mental] (30 min)</b> Extended Test | Threshold: <b>${curThresh}</b> (${improvDraft.workspace === "facility" ? "Facility" : "Shop"}) | 0 hits on an interval shifts Rating <b>&plusmn;1</b> secretly; Critical Glitch triggers blast (<b>AP -2</b>).
              </div>
              <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px;">
                <label class="space-y-1">
                  <span class="md-overline block text-[10px]">Runner (Demo + LOG)</span>
                  <select onchange="SR5GMSecretMatrix.setImprovField('runnerUid', this.value)" class="md-select w-full py-1 text-xs">
                    ${rows.length ? rows.map(r => `<option value="${esc(r.uid)}" ${improvDraft.runnerUid === r.uid ? "selected" : ""}>${esc(r.name)} (${r.demolitions}d6)</option>`).join("") : `<option value="">Active Runner</option>`}
                  </select>
                </label>
                <label class="space-y-1">
                  <span class="md-overline block text-[10px]">Compound</span>
                  <select onchange="SR5GMSecretMatrix.setImprovField('compound', this.value)" class="md-select w-full py-1 text-xs">
                    ${mkTbl.map(e => `<option value="${esc(e.name)}" ${curExp.name === e.name ? "selected" : ""}>${esc(e.name)} (${e.shopThreshold}/${e.facilityThreshold})</option>`).join("")}
                  </select>
                </label>
                <label class="space-y-1">
                  <span class="md-overline block text-[10px]">Workspace</span>
                  <select onchange="SR5GMSecretMatrix.setImprovField('workspace', this.value)" class="md-select w-full py-1 text-xs">
                    <option value="shop" ${improvDraft.workspace !== "facility" ? "selected" : ""}>Shop (Thresh ${curExp.shopThreshold})</option>
                    <option value="facility" ${improvDraft.workspace === "facility" ? "selected" : ""}>Facility (Thresh ${curExp.facilityThreshold})</option>
                  </select>
                </label>
                <label class="space-y-1">
                  <span class="md-overline block text-[10px]">Rating (3-6)</span>
                  <input type="number" min="3" max="6" value="${Number(improvDraft.rating ?? 4)}" onchange="SR5GMSecretMatrix.setImprovField('rating', this.value)"
                    class="md-input w-full py-1 text-center font-bold text-xs" />
                </label>
                <label class="space-y-1">
                  <span class="md-overline block text-[10px]">Mass (kg)</span>
                  <input type="number" min="0.25" max="50" step="0.25" value="${Number(improvDraft.kg ?? 1)}" onchange="SR5GMSecretMatrix.setImprovField('kg', this.value)"
                    class="md-input w-full py-1 text-center font-bold text-xs" />
                </label>
                <label class="space-y-1">
                  <span class="md-overline block text-[10px]">Hidden GM Result</span>
                  <select onchange="SR5GMSecretMatrix.setImprovField('outcome', this.value)" class="md-select w-full py-1 text-xs">
                    ${OUTCOME_OPTIONS.map(o => `<option value="${o.id}" ${improvDraft.outcome === o.id ? "selected" : ""}>${esc(o.label)}</option>`).join("")}
                  </select>
                </label>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <input type="text" value="${esc(improvDraft.secretNote)}" onchange="SR5GMSecretMatrix.setImprovField('secretNote', this.value)"
                  placeholder="Secret GM note (e.g. Rating secretly -1, detonates if jostled)..." class="md-input flex-1 min-w-[200px] py-1 text-xs" />
                <button type="button" onclick="SR5GMSecretMatrix.addImprovBatch()" class="md-btn-filled py-1 px-3 text-xs">+ Log Hidden Batch</button>
              </div>
            </div>

            ${improvBatches.length ? `
              <div class="space-y-2">
                ${improvBatches.map((b, idx) => {
                  const out = OUTCOME_OPTIONS.find(o => o.id === b.outcome) || OUTCOME_OPTIONS[0];
                  return `
                    <div class="md-card-inner p-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div class="min-w-0 space-y-0.5">
                        <div>
                          <b>${esc(b.label)}</b> <span class="opacity-75">(${esc(b.runnerName)} | ${esc(b.workspace || "Shop")} T:${b.threshold ?? 16} | R${b.rating}, ${b.kg} kg)</span>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5">
                          <span class="${out.tone} px-1.5 py-0.5 text-[10px] font-bold">${esc(out.label)}</span>
                          ${b.secretNote ? `<span class="md-body-sm">${esc(b.secretNote)}</span>` : ""}
                        </div>
                      </div>
                      <button aria-label="Remove" type="button" onclick="SR5GMSecretMatrix.removeImprovBatch(${idx})" class="md-icon-btn w-6 h-6 text-xs shrink-0">&times;</button>
                    </div>
                  `;
                }).join("")}
              </div>
            ` : `<div class="md-body-sm">No hidden homemade explosive batches tracked.</div>`}
          </div>
        </details>
          `;
        })()}
      </div>
    `;
  }

  return { buildMatrixRows, setImprovField, addImprovBatch, removeImprovBatch, renderPanel };
})();
