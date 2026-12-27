/**
 * SIXTH WORLD NEXUS UI - FAS 2B (2.4): RETINUE & MINION MANAGER (SPIRITS, SPRITES & DRONES)
 * Enhetlig 3-kolumnshanterare på Play Sheet för frammanade Spirits, kompilerade Sprites och Drönare
 * med Services/Tasks/Ammo-räknare, mini-skadespår, aktiv uppgift och 1-klicks synk till GM Combat Tracker.
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5RetinueManager = (function() {
  const TASKS = ["Standby", "Guard", "Concealment", "Sustaining", "Suppressing Fire", "Overwatch"];

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function isDroneVehicle(v) {
    if (!v || typeof v !== "object") return false;
    const cat = String(v.category || v.type || "").toLowerCase();
    const nm = String(v.name || "").toLowerCase();
    return cat.includes("drone") || nm.includes("drone") || nm.includes("fly-spy") || nm.includes("roto") || nm.includes("doberman") || nm.includes("steel lynx");
  }

  /**
   * Samlar Spirits, Sprites och Drönare till en normaliserad kortlista.
   */
  function collectMinions(state) {
    const st = state || {};
    const out = [];

    const spirits = Array.isArray(st.spirits) ? st.spirits : [];
    spirits.forEach((sp, idx) => {
      if (!sp || !sp.name) return;
      const f = Math.max(1, Number(sp.force ?? sp.rating ?? 4));
      const maxDmg = 8 + Math.ceil(f / 2);
      out.push({
        id: `spirit:${idx}`,
        kind: "spirit",
        idx,
        badge: "SPIRIT",
        name: sp.name,
        ratingLabel: `Force ${f}`,
        resourceLabel: "Services",
        resourceCurrent: Math.max(0, Number(sp.services ?? 1)),
        dmg: Math.max(0, Number(sp.dmg || 0)),
        maxDmg,
        task: sp.task || "Standby",
        plane: "astral",
        initScore: f * 2 + 7,
        baseInit: `${f * 2}+2d6`,
        pool: f * 2,
        armor: f * 2
      });
    });

    const sprites = Array.isArray(st.sprites) ? st.sprites : [];
    sprites.forEach((sr, idx) => {
      if (!sr || !sr.name) return;
      const lvl = Math.max(1, Number(sr.level ?? sr.rating ?? 4));
      const maxDmg = 8 + Math.ceil(lvl / 2);
      out.push({
        id: `sprite:${idx}`,
        kind: "sprite",
        idx,
        badge: "SPRITE",
        name: sr.name,
        ratingLabel: `Level ${lvl}`,
        resourceLabel: "Tasks",
        resourceCurrent: Math.max(0, Number(sr.tasks ?? 1)),
        dmg: Math.max(0, Number(sr.dmg || 0)),
        maxDmg,
        task: sr.task || "Standby",
        plane: "matrix",
        initScore: lvl * 2 + 14,
        baseInit: `${lvl * 2}+4d6`,
        pool: lvl * 2,
        armor: lvl
      });
    });

    const vehicles = Array.isArray(st.vehicles) ? st.vehicles : [];
    vehicles.forEach((v, idx) => {
      if (!isDroneVehicle(v)) return;
      const pilot = Math.max(1, Number(v.pilot ?? v.rating ?? 3));
      const body = Math.max(1, Number(v.body || 2));
      const armor = Math.max(0, Number(v.armor || 0));
      const maxDmg = 6 + Math.ceil(body / 2);
      out.push({
        id: `drone:${idx}`,
        kind: "drone",
        idx,
        badge: "DRONE",
        name: v.name,
        ratingLabel: `Pilot ${pilot}`,
        resourceLabel: "Ammo",
        resourceCurrent: Math.max(0, Number(v.ammo ?? 30)),
        dmg: Math.max(0, Number(v.dmg || 0)),
        maxDmg,
        task: v.task || "Standby",
        plane: "meatspace",
        initScore: pilot * 2 + 14,
        baseInit: `${pilot * 2}+4d6`,
        pool: pilot * 2,
        armor
      });
    });

    return out;
  }

  function mutateMinion(kind, idx, fn) {
    if (!window.AppStore || typeof window.AppStore.update !== "function") return false;
    let changed = false;
    window.AppStore.update(st => {
      const arr = kind === "spirit" ? st.spirits : (kind === "sprite" ? st.sprites : st.vehicles);
      if (!Array.isArray(arr) || !arr[idx]) return;
      fn(arr[idx]);
      changed = true;
    });
    return changed;
  }

  function adjustResource(kind, idx, delta) {
    const d = Number(delta || 0);
    return mutateMinion(kind, idx, (m) => {
      if (kind === "spirit") m.services = Math.max(0, Number(m.services ?? 0) + d);
      else if (kind === "sprite") m.tasks = Math.max(0, Number(m.tasks ?? 0) + d);
      else m.ammo = Math.max(0, Number(m.ammo ?? 0) + d);
    });
  }

  function adjustDamage(kind, idx, delta) {
    const d = Number(delta || 0);
    return mutateMinion(kind, idx, (m) => {
      m.dmg = Math.max(0, Number(m.dmg || 0) + d);
    });
  }

  function setTask(kind, idx, task) {
    const clean = TASKS.includes(task) ? task : "Standby";
    return mutateMinion(kind, idx, (m) => {
      m.task = clean;
    });
  }

  /**
   * Skickar vald följeslagare med härledd initiativpoäng direkt till GM Combat Tracker.
   */
  function sendToCombatTracker(kind, idx) {
    const st = window.AppStore?.state;
    const minions = collectMinions(st);
    const hit = minions.find(m => m.kind === kind && m.idx === idx);
    if (!hit || !window.SR5GMOverwatch || typeof window.SR5GMOverwatch.spawnNpcEntry !== "function") {
      return false;
    }
    window.SR5GMOverwatch.spawnNpcEntry({
      name: `${hit.name} (${hit.ratingLabel})`,
      plane: hit.plane,
      initScore: hit.initScore,
      baseInit: hit.baseInit,
      pool: hit.pool,
      armor: hit.armor,
      maxPhys: hit.maxDmg,
      maxStun: hit.kind === "drone" ? 0 : hit.maxDmg,
      isGrunt: hit.kind === "drone",
      notes: `${hit.badge} | Task: ${hit.task} | ${hit.resourceLabel}: ${hit.resourceCurrent}`
    });
    window.SR5Toast?.info(`Sent ${hit.name} to GM Combat Tracker (Init ${hit.initScore}).`);
    return true;
  }

  function renderPanel(state) {
    const minions = collectMinions(state);
    if (!minions.length) return "";

    return `
      <section class="md-card p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="md-overline block leading-tight">Retinue &amp; Minion Manager</span>
            <h3 class="text-sm font-bold leading-snug">Active Spirits, Sprites &amp; Drones</h3>
          </div>
          <span class="md-badge-secondary px-2 py-0.5 mono text-xs font-semibold">${minions.length} Active</span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs mono">
          ${minions.map(m => `
            <div class="md-card-inner p-3 space-y-2.5 flex flex-col justify-between">
              <div class="space-y-1.5">
                <div class="flex items-center justify-between gap-1.5">
                  <span class="md-badge-tertiary px-1.5 py-0.5 text-[10px] font-bold">${m.badge}</span>
                  <span class="md-body-sm">${esc(m.ratingLabel)}</span>
                </div>
                <div class="font-bold text-sm" style="color: var(--md-primary);">${esc(m.name)}</div>
                <div class="md-body-sm">Init ${m.initScore} (${esc(m.baseInit)}) | Pool ${m.pool}d6 | Armor ${m.armor}</div>
              </div>

              <div class="space-y-2 pt-2 border-t md-divider">
                <div class="flex items-center justify-between gap-2">
                  <span>${m.resourceLabel}: <b>${m.resourceCurrent}</b></span>
                  <div class="flex items-center gap-1">
                    <button aria-label="Decrease" type="button" onclick="SR5RetinueManager.adjustResource('${m.kind}', ${m.idx}, -1)" class="md-btn-outlined px-2 py-0.5 text-xs">-</button>
                    <button aria-label="Increase" type="button" onclick="SR5RetinueManager.adjustResource('${m.kind}', ${m.idx}, 1)" class="md-btn-tonal px-2 py-0.5 text-xs">+</button>
                  </div>
                </div>

                <div class="flex items-center justify-between gap-2">
                  <span style="color: var(--md-error);">CM: <b>${m.dmg}/${m.maxDmg}</b></span>
                  <div class="flex items-center gap-1">
                    <button type="button" onclick="SR5RetinueManager.adjustDamage('${m.kind}', ${m.idx}, -1)" class="md-btn-outlined px-2 py-0.5 text-xs">-1</button>
                    <button type="button" onclick="SR5RetinueManager.adjustDamage('${m.kind}', ${m.idx}, 1)" class="md-btn-error px-2 py-0.5 text-xs">+1</button>
                  </div>
                </div>

                <label class="block">
                  <span class="md-overline block text-[10px] mb-0.5">Active Task</span>
                  <select onchange="SR5RetinueManager.setTask('${m.kind}', ${m.idx}, this.value)" class="md-select w-full py-1 text-xs">
                    ${TASKS.map(t => `<option value="${esc(t)}" ${m.task === t ? "selected" : ""}>${esc(t)}</option>`).join("")}
                  </select>
                </label>

                <button type="button" onclick="SR5RetinueManager.sendToCombatTracker('${m.kind}', ${m.idx})" class="md-btn-tonal w-full py-1.5 text-xs font-semibold">
                  + Send to Combat Tracker
                </button>
              </div>
            </div>
          `).join("")}
        </div>
      </section>
    `;
  }

  return {
    TASKS,
    collectMinions,
    adjustResource,
    adjustDamage,
    setTask,
    sendToCombatTracker,
    renderPanel
  };
})();
