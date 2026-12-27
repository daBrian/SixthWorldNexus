/**
 * SIXTH WORLD NEXUS — SKIVA 1.3: CHARACTER BRANCHING ("WHAT-IF" FORKS) & COMPARE MODAL
 * Låter spelare testa större uppgraderingsvägar i isolerade grenar, jämföra Essence/Karma/Nuyen/pooler
 * sida vid sida mot huvudkaraktären och sedan befordra eller kasta grenen.
 */
window.SR5BranchCompare = (function() {
  const MODAL_ID = "swn-branch-compare-modal";
  let pendingParentUid = null;
  let activeBranchUid = null;

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function escJs(s) {
    return String(s ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  }

  function fmtDelta(val, opts) {
    const o = opts || {};
    const n = Number(val || 0);
    if (Math.abs(n) < 0.0001) {
      return '<span class="mono opacity-50">0</span>';
    }
    const decimals = typeof o.decimals === "number" ? o.decimals : 0;
    const suffix = o.suffix || "";
    const absStr = decimals > 0 ? Math.abs(n).toFixed(decimals) : Math.abs(Math.round(n)).toLocaleString("en-US");
    const sign = n > 0 ? "+" : "-";
    const invertGood = Boolean(o.invertGood);
    const isPositiveGood = invertGood ? n < 0 : n > 0;
    const color = isPositiveGood ? "var(--md-primary)" : "var(--md-error)";
    return `<span class="mono font-bold" style="color: ${color};">${sign}${absStr}${suffix}</span>`;
  }

  function ensureModalDOM() {
    let modal = document.getElementById(MODAL_ID);
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = MODAL_ID;
    modal.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-4";
    modal.style.backgroundColor = "rgba(12, 14, 19, 0.84)";
    modal.innerHTML = `
      <div class="md-dialog max-w-3xl w-full max-h-[88vh] flex flex-col">
        <div class="px-5 py-4 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div class="min-w-0">
            <span id="swn-branch-modal-overline" class="md-overline block">WHAT-IF BRANCHING</span>
            <h3 id="swn-branch-modal-title" class="md-headline truncate">Character Branch</h3>
          </div>
          <button type="button" onclick="SR5BranchCompare.close()" class="md-btn-outlined py-1 px-3 text-xs shrink-0">Close</button>
        </div>
        <div id="swn-branch-modal-body" class="p-5 overflow-y-auto space-y-4" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    modal.addEventListener("click", (e) => {
      if (e.target === modal) close();
    });
    document.body.appendChild(modal);
    return modal;
  }

  function close() {
    document.getElementById(MODAL_ID)?.classList.add("hidden");
  }

  function openCreateBranch(uid) {
    const roster = window.AppStore?.roster || {};
    const target = (uid && roster[uid]) ? roster[uid] : window.AppStore?.state;
    if (!target) return;
    pendingParentUid = target.uid;

    const modal = ensureModalDOM();
    const over = document.getElementById("swn-branch-modal-overline");
    const title = document.getElementById("swn-branch-modal-title");
    const body = document.getElementById("swn-branch-modal-body");
    if (over) over.textContent = "CREATE ISOLATED SANDBOX FORK";
    if (title) title.textContent = `Clone "${target.name || "Runner"}" as What-If`;

    const presets = ["Cyberware Upgrade", "Initiate / Magic Path", "Matrix Deck Upgrade", "Karma Advancement"];
    if (body) {
      body.innerHTML = `
        <div class="md-card p-4 space-y-3">
          <p class="md-body-sm">
            A <b>What-If Branch</b> creates an isolated copy linked to <b>${esc(target.name || "Runner")}</b>. Edit gear, cyberware, spells, or karma freely without modifying your live runner, then compare totals side-by-side and either promote or discard the branch.
          </p>
          <div class="space-y-1.5">
            <label for="swn-branch-label-input" class="md-overline block">Branch Label</label>
            <input id="swn-branch-label-input" type="text" maxlength="48" value="Upgrade Plan" placeholder="e.g. Cyberarm Alphaware" class="md-input w-full text-sm" />
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${presets.map(p => `<button type="button" onclick="SR5BranchCompare.setLabelPreset('${escJs(p)}')" class="md-chip py-0.5 px-2.5 text-xs">${esc(p)}</button>`).join("")}
          </div>
          <div class="flex flex-wrap justify-end gap-2 pt-2 border-t md-divider">
            <button type="button" onclick="SR5BranchCompare.close()" class="md-btn-outlined py-1.5 px-3 text-xs">Cancel</button>
            <button type="button" onclick="SR5BranchCompare.confirmCreateBranch()" class="md-btn-filled py-1.5 px-4 text-xs">Create &amp; Open Branch</button>
          </div>
        </div>
      `;
    }
    modal.classList.remove("hidden");
    const inp = document.getElementById("swn-branch-label-input");
    if (inp && typeof inp.focus === "function") {
      inp.focus();
      if (typeof inp.select === "function") inp.select();
    }
  }

  function setLabelPreset(label) {
    const inp = document.getElementById("swn-branch-label-input");
    if (inp) inp.value = label;
  }

  function confirmCreateBranch() {
    const inp = document.getElementById("swn-branch-label-input");
    const label = (inp?.value || "What-If").trim() || "What-If";
    const branch = window.AppStore?.cloneAsWhatIfBranch?.(pendingParentUid, label);
    close();
    if (branch) {
      window.SR5Toast?.success(`Created What-If branch "${label}".`);
    }
  }

  function openCompare(branchUid) {
    const roster = window.AppStore?.roster || {};
    const branch = (branchUid && roster[branchUid]) ? roster[branchUid] : window.AppStore?.state;
    if (!branch || !branch.isWhatIfBranch) {
      window.SR5Toast?.warn("Select a What-If branch to compare against its main runner.");
      return;
    }
    const parent = branch.branchOf ? roster[branch.branchOf] : null;
    if (!parent) {
      window.SR5Toast?.warn("Original main runner is no longer in the roster.");
      return;
    }

    const cmp = window.AppStore?.compareRunners?.(parent.uid, branch.uid);
    if (!cmp) return;
    activeBranchUid = branch.uid;

    const modal = ensureModalDOM();
    const over = document.getElementById("swn-branch-modal-overline");
    const title = document.getElementById("swn-branch-modal-title");
    const body = document.getElementById("swn-branch-modal-body");
    if (over) over.textContent = "WHAT-IF BRANCH COMPARISON";
    if (title) title.textContent = `${cmp.base.name} vs. [${cmp.branch.branchLabel || "What-If"}]`;

    const fmtNuyen = window.SR5UiPrimitives?.formatNuyen || (v => `${Math.round(Number(v || 0)).toLocaleString("en-US")}\u00a5`);
    const ATTR_KEYS = ["BOD", "AGI", "REA", "STR", "WIL", "LOG", "INT", "CHA", "EDG", "MAG", "RES"];

    const statRows = [
      { label: "Essence", base: cmp.base.essence.toFixed(2), branch: cmp.branch.essence.toFixed(2), delta: fmtDelta(cmp.deltas.essence, { decimals: 2 }) },
      { label: "Karma Remaining", base: `${cmp.base.karmaRemaining} K`, branch: `${cmp.branch.karmaRemaining} K`, delta: fmtDelta(cmp.deltas.karmaRemaining, { suffix: " K" }) },
      { label: "Karma Spent", base: `${cmp.base.karmaSpent} K`, branch: `${cmp.branch.karmaSpent} K`, delta: fmtDelta(cmp.deltas.karmaSpent, { suffix: " K", invertGood: true }) },
      { label: "Nuyen Remaining", base: fmtNuyen(cmp.base.nuyenRemaining), branch: fmtNuyen(cmp.branch.nuyenRemaining), delta: fmtDelta(cmp.deltas.nuyenRemaining, { suffix: "\u00a5" }) },
      { label: "Nuyen Spent", base: fmtNuyen(cmp.base.nuyenSpent), branch: fmtNuyen(cmp.branch.nuyenSpent), delta: fmtDelta(cmp.deltas.nuyenSpent, { suffix: "\u00a5", invertGood: true }) },
      { label: "Armor", base: String(cmp.base.armor), branch: String(cmp.branch.armor), delta: fmtDelta(cmp.deltas.armor) },
      { label: "Defense Pool", base: `${cmp.base.defensePool}d6`, branch: `${cmp.branch.defensePool}d6`, delta: fmtDelta(cmp.deltas.defensePool, { suffix: "d6" }) },
      { label: "Damage Soak", base: `${cmp.base.soakPool}d6`, branch: `${cmp.branch.soakPool}d6`, delta: fmtDelta(cmp.deltas.soakPool, { suffix: "d6" }) },
      { label: "Initiative", base: esc(cmp.base.initiative), branch: esc(cmp.branch.initiative), delta: cmp.base.initiative === cmp.branch.initiative ? '<span class="mono opacity-50">—</span>' : '<span class="mono font-bold" style="color: var(--md-primary);">Changed</span>' }
    ];

    if (body) {
      body.innerHTML = `
        <div class="md-card p-4 space-y-3">
          <span class="md-overline block">Resources &amp; Derived Vitals</span>
          <div class="overflow-x-auto">
            <table class="w-full text-xs mono" style="border-collapse: collapse;">
              <thead>
                <tr class="border-b md-divider text-left opacity-75">
                  <th class="py-1.5 pr-3">Metric</th>
                  <th class="py-1.5 px-2">Main Runner</th>
                  <th class="py-1.5 px-2">What-If Branch</th>
                  <th class="py-1.5 pl-2 text-right">Delta</th>
                </tr>
              </thead>
              <tbody>
                ${statRows.map(r => `
                  <tr class="border-b md-divider">
                    <td class="py-1.5 pr-3 font-semibold">${r.label}</td>
                    <td class="py-1.5 px-2">${r.base}</td>
                    <td class="py-1.5 px-2">${r.branch}</td>
                    <td class="py-1.5 pl-2 text-right">${r.delta}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="md-card p-4 space-y-2.5">
          <span class="md-overline block">Attributes (Main &rarr; Branch)</span>
          <div class="grid grid-cols-4 sm:grid-cols-6 gap-2 mono text-xs">
            ${ATTR_KEYS.map(k => {
              const d = cmp.deltas.attributes[k] || 0;
              const hi = d !== 0 ? "outline: 1px solid var(--md-primary);" : "";
              return `
                <div class="md-card-inner p-2 text-center" style="${hi}">
                  <div class="opacity-70 text-[10px]">${k}</div>
                  <div class="font-bold">${cmp.base.attributes[k]} &rarr; ${cmp.branch.attributes[k]}</div>
                  <div class="text-[10px]">${fmtDelta(d)}</div>
                </div>
              `;
            }).join("")}
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div class="md-card p-4 space-y-2">
            <span class="md-overline block">Augmentations &amp; Spells Diff</span>
            ${(cmp.addedAugmentations.length || cmp.removedAugmentations.length || cmp.addedSpells.length || cmp.removedSpells.length) ? `
              <ul class="space-y-1 mono">
                ${cmp.addedAugmentations.map(n => `<li style="color: var(--md-primary);">+ Aug: ${esc(n)}</li>`).join("")}
                ${cmp.removedAugmentations.map(n => `<li style="color: var(--md-error);">- Aug: ${esc(n)}</li>`).join("")}
                ${cmp.addedSpells.map(n => `<li style="color: var(--md-primary);">+ Spell: ${esc(n)}</li>`).join("")}
                ${cmp.removedSpells.map(n => `<li style="color: var(--md-error);">- Spell: ${esc(n)}</li>`).join("")}
              </ul>
            ` : '<div class="md-body-sm">No augmentation or spell differences.</div>'}
          </div>
          <div class="md-card p-4 space-y-2">
            <span class="md-overline block">Changed Skills</span>
            ${cmp.changedSkills.length ? `
              <ul class="space-y-1 mono">
                ${cmp.changedSkills.map(s => `<li>${esc(s.name)}: ${s.base} &rarr; ${s.branch} (${fmtDelta(s.delta)})</li>`).join("")}
              </ul>
            ` : '<div class="md-body-sm">No skill rating differences.</div>'}
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t md-divider">
          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="SR5BranchCompare.switchToMain('${escJs(parent.uid)}')" class="md-btn-outlined py-1.5 px-3 text-xs">Switch to Main</button>
            <button type="button" onclick="SR5BranchCompare.discardActiveBranch()" class="md-btn-outlined py-1.5 px-3 text-xs" style="color: var(--md-error); border-color: var(--md-error);">Discard Branch</button>
          </div>
          <button type="button" onclick="SR5BranchCompare.promoteActiveBranch()" class="md-btn-filled py-1.5 px-4 text-xs">Promote Branch to Main</button>
        </div>
      `;
    }
    modal.classList.remove("hidden");
  }

  function switchToMain(parentUid) {
    close();
    if (parentUid && window.AppStore?.loadFromRoster) {
      window.AppStore.loadFromRoster(parentUid);
    }
  }

  function promoteActiveBranch() {
    if (!activeBranchUid) return;
    const br = window.AppStore?.roster?.[activeBranchUid];
    const label = br?.branchLabel || "What-If";
    const runPromote = () => {
      const promoted = window.AppStore?.promoteBranchToMain?.(activeBranchUid);
      close();
      if (promoted) {
        window.SR5Toast?.success(`Promoted branch "${label}" to "${promoted.name}".`);
      }
    };
    if (window.SR5BuilderModals?.openConfirmModal) {
      window.SR5BuilderModals.openConfirmModal({
        title: "Promote What-If Branch",
        subtitle: "CHARACTER BRANCHING",
        message: `Replace the main runner with branch "${label}" and remove the temporary branch?`,
        confirmLabel: "Promote to Main",
        danger: false,
        onConfirm: runPromote
      });
    } else {
      runPromote();
    }
  }

  function discardBranch(branchUid) {
    const targetUid = branchUid || activeBranchUid;
    if (!targetUid) return;
    const br = window.AppStore?.roster?.[targetUid];
    const label = br?.branchLabel || br?.name || "What-If";
    const runDiscard = () => {
      const ok = window.AppStore?.deleteBranch?.(targetUid);
      if (targetUid === activeBranchUid) close();
      if (ok) {
        window.SR5Toast?.show(`Discarded What-If branch "${label}".`, { type: "info" });
      }
    };
    if (window.SR5BuilderModals?.openConfirmModal) {
      window.SR5BuilderModals.openConfirmModal({
        title: "Discard What-If Branch",
        subtitle: "CHARACTER BRANCHING",
        message: `Delete the temporary What-If branch "${label}"? Your main runner is unaffected.`,
        confirmLabel: "Discard",
        danger: true,
        onConfirm: runDiscard
      });
    } else {
      runDiscard();
    }
  }

  function discardActiveBranch() {
    discardBranch(activeBranchUid);
  }

  return {
    openCreateBranch,
    setLabelPreset,
    confirmCreateBranch,
    openCompare,
    switchToMain,
    promoteActiveBranch,
    discardBranch,
    discardActiveBranch,
    close
  };
})();
