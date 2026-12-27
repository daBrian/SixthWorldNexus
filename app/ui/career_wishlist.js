/**
 * SIXTH WORLD NEXUS UI - SKIVA 4.9: CHARACTER ADVANCEMENT WISHLIST & PROGRESSION PLANNER
 * Köar framtida Career Mode-uppgraderingar med exakt SR5 Karma-/Nuyen-/Essence-kostnad,
 * förutsättningskontroll (fail-closed) och 1-klicks [ UNLOCK & APPLY ].
 */
window.SR5CareerWishlist = (function() {
  const STORAGE_KEY = "swn_career_wishlist_v1";

  let store = {}; // uid -> Array<Goal>
  let draft = { kind: "skill", target: "", fromRating: 5, toRating: 6, nuyenCost: 0, essenceCost: 0 };

  function load() {
    try {
      const raw = (window.SR5StorageDB && window.SR5StorageDB.getItem(STORAGE_KEY))
        || (typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object") store = p;
      }
    } catch (_) {}
  }

  function save() {
    try {
      const json = JSON.stringify(store);
      if (window.SR5StorageDB && typeof window.SR5StorageDB.setItem === "function") {
        window.SR5StorageDB.setItem(STORAGE_KEY, json);
      } else if (typeof localStorage !== "undefined") {
        localStorage.setItem(STORAGE_KEY, json);
      }
    } catch (_) {}
  }

  load();

  function esc(s) {
    return (window.escHtml || ((v) => String(v ?? "")))(s);
  }

  function rerender() {
    save();
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function computeKarmaCost(kind, toRating, customKarma) {
    const r = Math.max(1, Number(toRating || 1));
    if (kind === "skill") return r * 2;
    if (kind === "attribute") return r * 5;
    if (kind === "initiation" || kind === "submersion") return 10 + r * 3;
    if (kind === "quality") return Math.max(1, Number(customKarma || r)) * 2;
    return Math.max(0, Number(customKarma || 0));
  }

  function getGoals(uid) {
    const k = String(uid || window.AppStore?.state?.uid || "default");
    return Array.isArray(store[k]) ? store[k].slice() : [];
  }

  function addGoal(uid, input) {
    const k = String(uid || window.AppStore?.state?.uid || "default");
    if (!Array.isArray(store[k])) store[k] = [];
    const src = input || {};
    const kind = ["skill", "attribute", "initiation", "submersion", "ware", "gear", "quality"].includes(src.kind)
      ? src.kind
      : "skill";
    const toR = Math.max(1, Number(src.toRating || 1));
    const goal = {
      id: "wish_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5),
      kind,
      target: String(src.target || "Planned Upgrade").trim() || "Planned Upgrade",
      fromRating: Number(src.fromRating || 0),
      toRating: toR,
      karmaCost: src.karmaCost !== undefined ? Number(src.karmaCost) : computeKarmaCost(kind, toR, src.customKarma),
      nuyenCost: Math.max(0, Number(src.nuyenCost || 0)),
      essenceCost: Math.max(0, Number(src.essenceCost || 0)),
      unlocked: false
    };
    store[k].push(goal);
    save();
    return goal;
  }

  function removeGoal(uid, id) {
    const k = String(uid || window.AppStore?.state?.uid || "default");
    if (!Array.isArray(store[k])) return;
    store[k] = store[k].filter((g) => g.id !== id);
    rerender();
  }

  function canUnlock(goal, state, sheet) {
    if (!goal || goal.unlocked) return { ok: false, reason: "already_unlocked" };
    const st = state || {};
    const sh = sheet || {};
    const availKarma = Number(st.careerKarma ?? sh.budgets?.karma?.remainingKarma ?? 0);
    const availNuyen = Number(st.careerNuyen ?? sh.budgets?.nuyen?.remaining ?? 0);
    const availEssence = Number(sh.essence ?? st.essence ?? 6);

    const reasons = [];
    if (goal.karmaCost > availKarma) reasons.push(`Need ${goal.karmaCost} Karma (have ${availKarma})`);
    if (goal.nuyenCost > availNuyen) reasons.push(`Need ${goal.nuyenCost.toLocaleString()}¥ (have ${availNuyen.toLocaleString()}¥)`);
    if (goal.essenceCost > 0 && (availEssence - goal.essenceCost) <= 0) {
      reasons.push(`Insufficient Essence (${availEssence.toFixed(2)} - ${goal.essenceCost.toFixed(2)} <= 0)`);
    }
    return { ok: reasons.length === 0, reasons };
  }

  function unlockAndApply(uid, goalId, state, sheet) {
    const k = String(uid || state?.uid || window.AppStore?.state?.uid || "default");
    const list = store[k] || [];
    const goal = list.find((g) => g.id === goalId);
    const st = state || window.AppStore?.state;
    const sh = sheet || window.AppStore?.sheet || {};
    const check = canUnlock(goal, st, sh);
    if (!check.ok || !st) return { ok: false, reasons: check.reasons || [check.reason] };

    if (goal.karmaCost > 0) {
      st.careerKarma = Math.max(0, Number(st.careerKarma ?? 0) - goal.karmaCost);
    }
    if (goal.nuyenCost > 0) {
      st.careerNuyen = Math.max(0, Number(st.careerNuyen ?? 0) - goal.nuyenCost);
    }

    if (goal.kind === "skill") {
      st.skills = Array.isArray(st.skills) ? st.skills : [];
      const hit = st.skills.find((s) => String(s.name || "").toLowerCase() === goal.target.toLowerCase());
      if (hit) hit.rating = goal.toRating;
      else st.skills.push({ name: goal.target, rating: goal.toRating });
    } else if (goal.kind === "attribute") {
      st.attrs = st.attrs || {};
      const key = goal.target.toUpperCase().slice(0, 3);
      st.attrs[key] = goal.toRating;
    } else if (goal.kind === "initiation") {
      st.initiateGrade = Math.max(Number(st.initiateGrade || 0), goal.toRating);
    } else if (goal.kind === "submersion") {
      st.submersionGrade = Math.max(Number(st.submersionGrade || 0), goal.toRating);
    } else if (goal.kind === "ware") {
      st.augmentations = Array.isArray(st.augmentations) ? st.augmentations : [];
      st.augmentations.push({ name: goal.target, essence: goal.essenceCost, cost: goal.nuyenCost });
    } else if (goal.kind === "gear") {
      st.gear = Array.isArray(st.gear) ? st.gear : [];
      st.gear.push({ name: goal.target, cost: goal.nuyenCost });
    }

    goal.unlocked = true;
    save();
    return { ok: true, goal };
  }

  function setDraft(k, v) {
    if (k === "kind" || k === "target") draft[k] = String(v || "");
    else draft[k] = Number(v || 0);
  }

  function submitDraft(uid) {
    if (!String(draft.target || "").trim()) return;
    addGoal(uid, draft);
    draft.target = "";
    rerender();
  }

  function unlockFromUi(uid, goalId) {
    const res = unlockAndApply(uid, goalId, window.AppStore?.state, window.AppStore?.sheet);
    if (res.ok && window.SR5Toast) window.SR5Toast.success(`Unlocked & applied: ${res.goal.target}`);
    else if (!res.ok && window.SR5Toast) window.SR5Toast.error((res.reasons || ["Cannot unlock"]).join("; "));
    rerender();
  }

  function renderPanel(state, sheet) {
    const st = state || window.AppStore?.state || {};
    const sh = sheet || window.AppStore?.sheet || {};
    const uid = st.uid || "default";
    const goals = getGoals(uid);

    return `
      <div class="md-card p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="md-overline">Career Mode Progression</span>
            <h3 class="text-sm font-bold">Advancement Wishlist &amp; Upgrade Queue</h3>
          </div>
          <span class="mono text-xs opacity-80">${goals.filter((g) => !g.unlocked).length} queued</span>
        </div>

        <div class="space-y-2">
          ${goals.length ? goals.map((g) => {
            const chk = canUnlock(g, st, sh);
            return `
              <div class="p-2.5 rounded flex flex-wrap items-center justify-between gap-2 text-xs" style="background:var(--md-surface-container-low);">
                <div>
                  <span class="md-badge-secondary px-1.5 py-0.5 mono text-[10px] mr-1">${esc(g.kind.toUpperCase())}</span>
                  <strong>${esc(g.target)}</strong>
                  ${g.toRating ? `<span class="mono opacity-75"> (R${g.fromRating} &rarr; R${g.toRating})</span>` : ""}
                  <div class="mono text-[11px] opacity-80 mt-0.5">
                    ${g.karmaCost > 0 ? `${g.karmaCost} Karma` : ""}
                    ${g.nuyenCost > 0 ? ` ${g.nuyenCost.toLocaleString()}&yen;` : ""}
                    ${g.essenceCost > 0 ? ` ${g.essenceCost} ESS` : ""}
                  </div>
                </div>
                <div class="flex items-center gap-1.5">
                  ${g.unlocked
                    ? `<span class="md-badge-secondary px-2 py-0.5 text-[10px]">APPLIED</span>`
                    : `<button type="button" ${chk.ok ? "" : "disabled"} onclick="SR5CareerWishlist.unlockFromUi('${esc(uid)}','${esc(g.id)}')" class="md-btn-filled py-1 px-2 text-[11px]">UNLOCK &amp; APPLY</button>`
                  }
                  <button type="button" onclick="SR5CareerWishlist.removeGoal('${esc(uid)}','${esc(g.id)}')" class="md-btn-error py-1 px-2 text-[11px]">Del</button>
                </div>
              </div>
            `;
          }).join("") : `<div class="text-xs opacity-70">No planned career upgrades queued yet.</div>`}
        </div>

        <div class="grid grid-cols-2 md:grid-cols-6 gap-2 pt-2 border-t md-divider text-xs items-end">
          <div>
            <label class="text-[11px] opacity-75 block mb-0.5">Type</label>
            <select onchange="SR5CareerWishlist.setDraft('kind', this.value)" class="md-input w-full text-xs">
              <option value="skill">Active Skill</option>
              <option value="attribute">Attribute</option>
              <option value="initiation">Initiation</option>
              <option value="submersion">Submersion</option>
              <option value="ware">Augmentation</option>
              <option value="gear">Gear</option>
            </select>
          </div>
          <div class="md:col-span-2">
            <label class="text-[11px] opacity-75 block mb-0.5">Upgrade Target</label>
            <input type="text" oninput="SR5CareerWishlist.setDraft('target', this.value)" placeholder="e.g. Automatics" class="md-input w-full text-xs" />
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-0.5">Target Rating</label>
            <input type="number" min="1" max="12" value="${draft.toRating}" oninput="SR5CareerWishlist.setDraft('toRating', this.value)" class="md-input w-full text-xs mono" />
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-0.5">Nuyen Cost</label>
            <input type="number" min="0" step="500" value="${draft.nuyenCost}" oninput="SR5CareerWishlist.setDraft('nuyenCost', this.value)" class="md-input w-full text-xs mono" />
          </div>
          <button type="button" onclick="SR5CareerWishlist.submitDraft('${esc(uid)}')" class="md-btn-tonal text-xs">+ Queue</button>
        </div>
      </div>
    `;
  }

  return {
    computeKarmaCost,
    getGoals,
    addGoal,
    removeGoal,
    canUnlock,
    unlockAndApply,
    setDraft,
    submitDraft,
    unlockFromUi,
    renderPanel
  };
})();
