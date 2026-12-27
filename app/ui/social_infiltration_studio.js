/**
 * SIXTH WORLD NEXUS UI - SKIVA 4.5: SOCIAL INFILTRATION MATRIX & COVER IDENTITY
 * SR5 p. 140 / Cutting Aces: kombinerar NPC Attitude x Desired Result med Pheromones,
 * Voice Modulator, First Impression, armor-mod, Street Cred & Notoriety samt namngivna Cover Identities.
 */
window.SR5SocialInfiltration = (function() {
  const STORAGE_KEY = "swn_cover_identities_v1";

  const ATTITUDE_MODS = {
    Friendly: 2,
    Neutral: 0,
    Suspicious: -1,
    Prejudiced: -2,
    Hostile: -3,
    Enemy: -4
  };

  const RESULT_MODS = {
    Advantageous: 1,
    Standard: 0,
    Annoying: -1,
    Harmful: -3,
    Disastrous: -4
  };

  let coverStore = {}; // uid -> Array<CoverProfile>
  let calcState = {
    basePool: 10,
    socialLimit: 6,
    attitude: "Neutral",
    desiredResult: "Standard",
    pheromonesRating: 0,
    voiceModulator: false,
    firstImpression: false,
    armorMod: 0,
    streetCred: 0,
    notoriety: 0
  };
  let draftCover = { name: "", fakeSinName: "", armorLoadout: "", notes: "" };

  function load() {
    try {
      const raw = (window.SR5StorageDB && window.SR5StorageDB.getItem(STORAGE_KEY))
        || (typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") coverStore = parsed;
      }
    } catch (_) {}
  }

  function save() {
    try {
      const json = JSON.stringify(coverStore);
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

  function computeSocialPool(input) {
    const cfg = { ...calcState, ...(input || {}) };
    const attMod = ATTITUDE_MODS[cfg.attitude] ?? 0;
    const resMod = RESULT_MODS[cfg.desiredResult] ?? 0;
    const phero = Math.max(0, Math.min(3, Number(cfg.pheromonesRating || 0)));
    const firstImp = cfg.firstImpression ? 2 : 0;
    const cred = Math.max(0, Number(cfg.streetCred || 0));
    const notor = Math.max(0, Number(cfg.notoriety || 0));
    const repNet = cred - notor;
    const voiceLim = cfg.voiceModulator ? 1 : 0;
    const armorLim = Number(cfg.armorMod || 0);

    const totalModifier = attMod + resMod + phero + firstImp + repNet;
    const finalPool = Math.max(0, Number(cfg.basePool || 0) + totalModifier);
    const finalLimit = Math.max(1, Number(cfg.socialLimit || 1) + phero + armorLim);
    const voiceLimitBonus = voiceLim;

    return {
      attitudeMod: attMod,
      resultMod: resMod,
      pheromonesBonus: phero,
      firstImpressionBonus: firstImp,
      reputationNet: repNet,
      totalModifier,
      finalPool,
      finalLimit,
      voiceLimitBonus
    };
  }

  function getCoverProfiles(uid) {
    const k = String(uid || window.AppStore?.state?.uid || "default");
    return Array.isArray(coverStore[k]) ? coverStore[k].slice() : [];
  }

  function saveCoverProfile(uid, profile) {
    const k = String(uid || window.AppStore?.state?.uid || "default");
    if (!Array.isArray(coverStore[k])) coverStore[k] = [];
    const entry = {
      id: "cov_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5),
      name: String(profile?.name || "Unnamed Cover").trim() || "Unnamed Cover",
      fakeSinName: String(profile?.fakeSinName || ""),
      armorLoadout: String(profile?.armorLoadout || ""),
      notes: String(profile?.notes || "")
    };
    coverStore[k].push(entry);
    save();
    return entry;
  }

  function deleteCoverProfile(uid, id) {
    const k = String(uid || window.AppStore?.state?.uid || "default");
    if (!Array.isArray(coverStore[k])) return;
    coverStore[k] = coverStore[k].filter((p) => p.id !== id);
    rerender();
  }

  function setCalcField(k, v) {
    if (k === "voiceModulator" || k === "firstImpression") calcState[k] = Boolean(v);
    else if (k === "attitude" || k === "desiredResult") calcState[k] = String(v);
    else calcState[k] = Number(v || 0);
    rerender();
  }

  function setDraftCover(k, v) { draftCover[k] = String(v || ""); }

  function submitCoverProfile(uid) {
    if (!String(draftCover.name || "").trim()) return;
    saveCoverProfile(uid, draftCover);
    draftCover = { name: "", fakeSinName: "", armorLoadout: "", notes: "" };
    rerender();
  }

  function renderPanel(state, sheet) {
    const st = state || window.AppStore?.state || {};
    const sh = sheet || window.AppStore?.sheet || {};
    const uid = st.uid || "default";
    const rep = sh.reputation || { streetCred: 0, notoriety: 0 };
    const effectiveInput = {
      ...calcState,
      socialLimit: calcState.socialLimit || sh.derived?.limits?.Social || 6,
      streetCred: calcState.streetCred || rep.streetCred || 0,
      notoriety: calcState.notoriety || rep.notoriety || 0
    };
    const res = computeSocialPool(effectiveInput);
    const profiles = getCoverProfiles(uid);

    return `
      <div class="md-card p-4 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="md-overline">Social Infiltration &amp; Disguise</span>
            <h3 class="text-sm font-bold">Social Infiltration Matrix &amp; Cover Identities</h3>
          </div>
          <div class="mono text-xs font-bold">Pool: ${res.finalPool}d6 [Lim ${res.finalLimit}${res.voiceLimitBonus ? ` (+${res.voiceLimitBonus} Voice)` : ""}]</div>
        </div>

        <div class="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
          <div>
            <label class="text-[11px] opacity-75 block mb-0.5">Base Pool</label>
            <input type="number" min="0" max="40" value="${effectiveInput.basePool}" onchange="SR5SocialInfiltration.setCalcField('basePool', this.value)" class="md-input w-full text-xs mono" />
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-0.5">NPC Attitude</label>
            <select onchange="SR5SocialInfiltration.setCalcField('attitude', this.value)" class="md-input w-full text-xs">
              ${Object.entries(ATTITUDE_MODS).map(([k, v]) => `<option value="${k}" ${effectiveInput.attitude === k ? "selected" : ""}>${k} (${v >= 0 ? "+" : ""}${v})</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-0.5">Desired Result</label>
            <select onchange="SR5SocialInfiltration.setCalcField('desiredResult', this.value)" class="md-input w-full text-xs">
              ${Object.entries(RESULT_MODS).map(([k, v]) => `<option value="${k}" ${effectiveInput.desiredResult === k ? "selected" : ""}>${k} (${v >= 0 ? "+" : ""}${v})</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-0.5">Pheromones (0-3)</label>
            <input type="number" min="0" max="3" value="${effectiveInput.pheromonesRating}" onchange="SR5SocialInfiltration.setCalcField('pheromonesRating', this.value)" class="md-input w-full text-xs mono" />
          </div>
          <div>
            <label class="text-[11px] opacity-75 block mb-0.5">Armor Limit Mod</label>
            <input type="number" min="-4" max="4" value="${effectiveInput.armorMod}" onchange="SR5SocialInfiltration.setCalcField('armorMod', this.value)" class="md-input w-full text-xs mono" />
          </div>
          <label class="flex items-center gap-1.5 pt-4"><input type="checkbox" ${effectiveInput.firstImpression ? "checked" : ""} onchange="SR5SocialInfiltration.setCalcField('firstImpression', this.checked)" /> First Impression (+2)</label>
          <label class="flex items-center gap-1.5 pt-4"><input type="checkbox" ${effectiveInput.voiceModulator ? "checked" : ""} onchange="SR5SocialInfiltration.setCalcField('voiceModulator', this.checked)" /> Voice Modulator (+1 Lim)</label>
          <div class="pt-4 mono text-[11px] opacity-80">Net Mod: ${res.totalModifier >= 0 ? "+" : ""}${res.totalModifier}</div>
        </div>

        <div class="pt-3 border-t md-divider space-y-2">
          <div class="text-xs font-bold uppercase tracking-wider opacity-75">Saved Cover Identity Profiles (${profiles.length})</div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
            ${profiles.map((p) => `
              <div class="p-2.5 rounded flex items-start justify-between gap-2 text-xs" style="background:var(--md-surface-container-low);">
                <div>
                  <div class="font-bold">${esc(p.name)}</div>
                  <div class="text-[11px] opacity-80">SIN: ${esc(p.fakeSinName || "Unlinked")} | Loadout: ${esc(p.armorLoadout || "Standard")}</div>
                  ${p.notes ? `<div class="text-[11px] opacity-70">${esc(p.notes)}</div>` : ""}
                </div>
                <button type="button" onclick="SR5SocialInfiltration.deleteCoverProfile('${esc(uid)}','${esc(p.id)}')" class="md-btn-error py-0 px-1.5 text-[10px]">Del</button>
              </div>
            `).join("")}
          </div>
          <div class="grid grid-cols-1 md:grid-cols-4 gap-2">
            <input type="text" value="${esc(draftCover.name)}" oninput="SR5SocialInfiltration.setDraftCover('name', this.value)" placeholder="Cover name (Renraku IT Tech)" class="md-input text-xs" />
            <input type="text" value="${esc(draftCover.fakeSinName)}" oninput="SR5SocialInfiltration.setDraftCover('fakeSinName', this.value)" placeholder="Linked Fake SIN" class="md-input text-xs" />
            <input type="text" value="${esc(draftCover.armorLoadout)}" oninput="SR5SocialInfiltration.setDraftCover('armorLoadout', this.value)" placeholder="Clothing / Armor loadout" class="md-input text-xs" />
            <button type="button" onclick="SR5SocialInfiltration.submitCoverProfile('${esc(uid)}')" class="md-btn-tonal text-xs">+ Save Cover</button>
          </div>
        </div>
      </div>
    `;
  }

  return {
    ATTITUDE_MODS,
    RESULT_MODS,
    computeSocialPool,
    getCoverProfiles,
    saveCoverProfile,
    deleteCoverProfile,
    setCalcField,
    setDraftCover,
    submitCoverProfile,
    renderPanel
  };
})();
