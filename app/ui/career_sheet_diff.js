/**
 * SIXTH WORLD NEXUS UI - SKIVA 4.14: CAREER SHEET DIFF ("WHAT CHANGED SINCE LAST SESSION?")
 * Låter spelare eller SL markera en session-baslinje i IndexedDB (SR5StorageDB) och
 * visar en deterministisk diff för Karma, Nuyen, Essence, attribut, färdigheter, ware & gear.
 */
window.SR5CareerSheetDiff = (function() {
  const STORAGE_KEY = "swn_session_baselines_v1";

  let baselines = {}; // uid -> { label, savedAt, snapshot }
  let draftLabel = "End of Session #1";

  function load() {
    try {
      const raw = (window.SR5StorageDB && window.SR5StorageDB.getItem(STORAGE_KEY))
        || (typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") baselines = parsed;
      }
    } catch (_) {}
  }

  function save() {
    try {
      const json = JSON.stringify(baselines);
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

  function saveBaseline(uid, label, stateObj) {
    const k = String(uid || stateObj?.uid || window.AppStore?.state?.uid || "default");
    const snap = JSON.parse(JSON.stringify(stateObj || window.AppStore?.state || {}));
    baselines[k] = {
      label: String(label || "End of Session").trim() || "End of Session",
      savedAt: new Date().toISOString().slice(0, 10),
      snapshot: snap
    };
    save();
    return baselines[k];
  }

  function getBaseline(uid) {
    const k = String(uid || window.AppStore?.state?.uid || "default");
    return baselines[k] || null;
  }

  function nameSet(arr) {
    return new Set((Array.isArray(arr) ? arr : []).map((x) => String(typeof x === "string" ? x : (x?.name || "")).trim()).filter(Boolean));
  }

  function computeDiff(baselineSnap, currentSnap) {
    const base = baselineSnap || {};
    const cur = currentSnap || {};

    const karmaDelta = Number(cur.careerKarma ?? cur.karma ?? 0) - Number(base.careerKarma ?? base.karma ?? 0);
    const nuyenDelta = Number(cur.careerNuyen ?? cur.nuyen ?? 0) - Number(base.careerNuyen ?? base.nuyen ?? 0);
    const essenceDelta = Math.round((Number(cur.essence ?? 6) - Number(base.essence ?? 6)) * 100) / 100;

    const changedAttributes = [];
    const attrKeys = new Set([...Object.keys(base.attrs || {}), ...Object.keys(cur.attrs || {})]);
    attrKeys.forEach((k) => {
      const from = Number(base.attrs?.[k] ?? 0);
      const to = Number(cur.attrs?.[k] ?? 0);
      if (from !== to) changedAttributes.push({ key: k, from, to });
    });

    const baseSkills = new Map((base.skills || []).map((s) => [String(s.name || ""), Number(s.rating || 0)]));
    const curSkills = new Map((cur.skills || []).map((s) => [String(s.name || ""), Number(s.rating || 0)]));
    const changedSkills = [];
    const addedSkills = [];
    curSkills.forEach((rating, name) => {
      if (!name) return;
      if (!baseSkills.has(name)) addedSkills.push({ name, rating });
      else if (baseSkills.get(name) !== rating) changedSkills.push({ name, from: baseSkills.get(name), to: rating });
    });

    const baseWare = nameSet(base.augmentations);
    const curWare = nameSet(cur.augmentations);
    const addedWare = Array.from(curWare).filter((n) => !baseWare.has(n));

    const baseGear = nameSet(base.gear);
    const curGear = nameSet(cur.gear);
    const addedGear = Array.from(curGear).filter((n) => !baseGear.has(n));

    return {
      karmaDelta,
      nuyenDelta,
      essenceDelta,
      changedAttributes,
      changedSkills,
      addedSkills,
      addedWare,
      addedGear
    };
  }

  function setDraftLabel(v) { draftLabel = String(v || ""); }

  function markCurrentBaseline(uid) {
    saveBaseline(uid, draftLabel, window.AppStore?.state);
    if (window.SR5Toast) window.SR5Toast.success(`Saved session baseline: ${draftLabel}`);
    rerender();
  }

  function renderPanel(state) {
    const st = state || window.AppStore?.state || {};
    const uid = st.uid || "default";
    const base = getBaseline(uid);
    const diff = base ? computeDiff(base.snapshot, st) : null;

    return `
      <div class="md-card p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="md-overline">Session Audit</span>
            <h3 class="text-sm font-bold">Career Sheet Diff (Since Last Session)</h3>
          </div>
          <div class="flex items-center gap-2">
            <input type="text" value="${esc(draftLabel)}" oninput="SR5CareerSheetDiff.setDraftLabel(this.value)" class="md-input text-xs" style="width:165px;" />
            <button type="button" onclick="SR5CareerSheetDiff.markCurrentBaseline('${esc(uid)}')" class="md-btn-tonal text-xs">Mark Session Baseline</button>
          </div>
        </div>

        ${diff ? `
          <div class="text-xs space-y-2">
            <div class="opacity-75 mono">Baseline: <strong>${esc(base.label)}</strong> (${esc(base.savedAt)})</div>
            <div class="flex flex-wrap gap-2 mono">
              <span class="md-badge-secondary px-2 py-0.5">Karma &Delta;: ${diff.karmaDelta >= 0 ? "+" : ""}${diff.karmaDelta}</span>
              <span class="md-badge-secondary px-2 py-0.5">Nuyen &Delta;: ${diff.nuyenDelta >= 0 ? "+" : ""}${diff.nuyenDelta.toLocaleString()}&yen;</span>
              <span class="md-badge-secondary px-2 py-0.5">Essence &Delta;: ${diff.essenceDelta >= 0 ? "+" : ""}${diff.essenceDelta.toFixed(2)}</span>
            </div>
            ${diff.changedAttributes.length ? `<div><strong>Attributes:</strong> ${diff.changedAttributes.map((a) => `${esc(a.key)} ${a.from}&rarr;${a.to}`).join(", ")}</div>` : ""}
            ${diff.changedSkills.length ? `<div><strong>Upgraded Skills:</strong> ${diff.changedSkills.map((s) => `${esc(s.name)} ${s.from}&rarr;${s.to}`).join(", ")}</div>` : ""}
            ${diff.addedSkills.length ? `<div><strong>New Skills:</strong> ${diff.addedSkills.map((s) => `${esc(s.name)} R${s.rating}`).join(", ")}</div>` : ""}
            ${diff.addedWare.length ? `<div><strong>Added Ware:</strong> ${diff.addedWare.map(esc).join(", ")}</div>` : ""}
            ${diff.addedGear.length ? `<div><strong>Added Gear:</strong> ${diff.addedGear.map(esc).join(", ")}</div>` : ""}
            ${(!diff.karmaDelta && !diff.nuyenDelta && !diff.essenceDelta && !diff.changedAttributes.length && !diff.changedSkills.length && !diff.addedSkills.length && !diff.addedWare.length && !diff.addedGear.length)
              ? `<div class="opacity-70">No changes detected since baseline.</div>` : ""}
          </div>
        ` : `<div class="text-xs opacity-70">No session baseline saved for this runner yet. Click "Mark Session Baseline" at the end of a session to track changes.</div>`}
      </div>
    `;
  }

  return {
    saveBaseline,
    getBaseline,
    computeDiff,
    setDraftLabel,
    markCurrentBaseline,
    renderPanel
  };
})();
