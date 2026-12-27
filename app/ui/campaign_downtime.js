/**
 * SIXTH WORLD NEXUS UI - PHASE 5: DOWNTIME, EXTENDED TESTS & TRAINING TIMELINE
 * Exposed on window.SR5CampaignDowntime. 100% offline, zero dice rollers.
 */
window.SR5CampaignDowntime = (function() {
  const STORAGE_KEY = "chummernext_campaign_downtime_v1";

  const TASK_TYPES = {
    attr_train:  { label: "Attribute Training (New Rating Weeks)" },
    skill_train: { label: "Active Skill Training (SR5 Table)" },
    know_train:  { label: "Knowledge / Language (New Rating Days)" },
    bind_focus:  { label: "Bind Focus (Force Hours)" },
    avail_wait:  { label: "Gear Availability Delivery Wait" },
    healing:     { label: "Natural Healing Rest (1 Day / Test)" },
    custom:      { label: "Custom Downtime Project" }
  };

  const INTERVAL_UNITS = ["Combat Turn", "1 Minute", "10 Minutes", "1 Hour", "8 Hours", "1 Day", "1 Week"];

  let stateData = {
    totalHours: 8, // Day 1, 08:00
    lastPaidMonth: 1,
    tasks: [],
    extendedTests: []
  };

  let draftTask = { type: "skill_train", name: "", targetRating: 5, customHours: 24, notes: "" };
  let draftTest = { name: "", basePool: 10, threshold: 12, unit: "1 Hour", notes: "" };
  let branchDrafts = {}; // branch -> { name, basePool, threshold, unit, notes }
  let rollHitDrafts = {}; // testId -> number of physical dice hits to log

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object") {
          stateData = {
            totalHours: Number(p.totalHours ?? 8),
            lastPaidMonth: Number(p.lastPaidMonth ?? 1),
            tasks: Array.isArray(p.tasks) ? p.tasks : stateData.tasks,
            extendedTests: Array.isArray(p.extendedTests) ? p.extendedTests : stateData.extendedTests
          };
        }
      }
    } catch (_) {}
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(stateData)); } catch (_) {}
  }

  load();

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function rerender() {
    save();
    refreshModalIfOpen();
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function getClockInfo() {
    const h = Math.max(0, Number(stateData.totalHours || 0));
    const totalDays = Math.floor(h / 24);
    const day = totalDays + 1;
    const week = Math.floor(totalDays / 7) + 1;
    const month = Math.floor(totalDays / 30) + 1;
    const dayInWeek = (totalDays % 7) + 1;
    const hourOfDay = h % 24;
    const timeStr = `${String(hourOfDay).padStart(2, "0")}:00`;
    return { h, day, week, month, dayInWeek, timeStr };
  }

  function formatDuration(hrs) {
    const h = Math.max(0, Number(hrs || 0));
    if (h >= 168 && h % 168 === 0) { const w = h / 168; return `${w} ${w === 1 ? "week" : "weeks"}`; }
    if (h >= 24) {
      const d = Math.floor(h / 24);
      const rem = h % 24;
      return rem > 0 ? `${d}d ${rem}h` : `${d}d`;
    }
    return `${h}h`;
  }

  function estimateTaskHours(type, ratingOrAvail, customHours) {
    const r = Math.max(1, Number(ratingOrAvail || 1));
    if (type === "attr_train") return r * 168; // New Rating weeks
    if (type === "skill_train") {
      if (r <= 4) return r * 24;              // 1-4: New Rating days
      if (r <= 8) return r * 168;             // 5-8: New Rating weeks
      return r * 2 * 168;                     // 9+: New Rating x 2 weeks
    }
    if (type === "know_train") return r * 24; // New Rating days
    if (type === "bind_focus") return r;      // Force hours
    if (type === "avail_wait") {
      if (r <= 4) return 6;
      if (r <= 8) return 48;
      if (r <= 12) return 96;
      return 168;
    }
    if (type === "healing") return 24;
    return Math.max(1, Number(customHours || 24));
  }

  function advanceMonthReal() {
    if (window.SR5Calendar) window.SR5Calendar.advanceMonths(1);
    calViewYear = null;
    calViewMonth = null;
    advanceTime(720, true);
  }

  function setCalendarDate(isoDate) {
    if (window.SR5Calendar && isoDate) {
      window.SR5Calendar.setDate(isoDate);
      calViewYear = null;
      calViewMonth = null;
    }
    rerender();
  }

  function advanceTime(deltaHours, skipCal) {
    const d = Number(deltaHours || 0);
    if (!skipCal && window.SR5Calendar) {
      window.SR5Calendar.advanceHours(d);
      calViewYear = null;
      calViewMonth = null;
    }
    stateData.totalHours = Math.max(0, Number(stateData.totalHours || 0) + d);
    if (d > 0) {
      (stateData.tasks || []).forEach(t => {
        t.elapsedHours = Math.min(Number(t.totalHours || 1), Number(t.elapsedHours || 0) + d);
      });
    }
    rerender();
  }

  function resetCalendar() {
    if (window.SR5Calendar) window.SR5Calendar.reset();
    calViewYear = null;
    calViewMonth = null;
    stateData.totalHours = 8;
    stateData.lastPaidMonth = 1;
    rerender();
  }

  function payMonthUpkeep() {
    const clk = getClockInfo();
    stateData.lastPaidMonth = clk.month; if (window.SR5Calendar) window.SR5Calendar.markUpkeepPaid();
    const st = window.AppStore?.state;
    if (st && window.SR5Calculator) {
      const sh = window.SR5Calculator.compute(st);
      const monthly = (sh.lifestylesDetails || []).reduce((s, l) => s + Number(l.monthlyCost || 0), 0);
      if (monthly > 0) {
        window.AppStore.update(c => {
          c.careerLedger = c.careerLedger || [];
          c.careerLedger.unshift({
            date: new Date().toISOString().slice(0, 10),
            note: `Downtime Month #${clk.month} Lifestyle Upkeep`,
            karma: 0,
            nuyen: -monthly
          });
        });
        save();
        refreshModalIfOpen();
        return;
      }
    }
    rerender();
  }

  function setDraftTask(field, val) {
    if (field === "targetRating" || field === "customHours") {
      draftTask[field] = Math.max(1, parseInt(val, 10) || 1);
      rerender();
    } else {
      draftTask[field] = String(val ?? "");
      if (field === "type") rerender();
    }
  }

  function addTask() {
    const hrs = estimateTaskHours(draftTask.type, draftTask.targetRating, draftTask.customHours);
    const labelType = TASK_TYPES[draftTask.type]?.label.split("(")[0].trim() || "Downtime";
    const nm = (draftTask.name || "").trim() || `${labelType} (R${draftTask.targetRating})`;
    stateData.tasks.unshift({
      id: "dt_" + Date.now(),
      type: draftTask.type,
      name: nm,
      totalHours: hrs,
      elapsedHours: 0,
      notes: (draftTask.notes || "").trim()
    });
    draftTask.name = "";
    draftTask.notes = "";
    rerender();
  }

  function tickTask(idx, deltaHrs) {
    const t = stateData.tasks?.[idx];
    if (!t) return;
    t.elapsedHours = Math.max(0, Math.min(Number(t.totalHours || 1), Number(t.elapsedHours || 0) + Number(deltaHrs || 0)));
    rerender();
  }

  function removeTask(idx) {
    if (idx >= 0 && idx < stateData.tasks.length) {
      stateData.tasks.splice(idx, 1);
      rerender();
    }
  }

  function setDraftTest(field, val) {
    if (field === "basePool" || field === "threshold") {
      draftTest[field] = Math.max(1, parseInt(val, 10) || 1);
    } else {
      draftTest[field] = String(val ?? "");
    }
  }

  function addExtendedTest() {
    const nm = (draftTest.name || "").trim() || `Extended Test #${stateData.extendedTests.length + 1}`;
    stateData.extendedTests.unshift({
      id: "et_" + Date.now(),
      name: nm,
      basePool: Math.max(1, Number(draftTest.basePool || 10)),
      threshold: Math.max(1, Number(draftTest.threshold || 10)),
      hits: 0,
      intervals: 0,
      unit: draftTest.unit || "1 Hour",
      notes: (draftTest.notes || "").trim()
    });
    draftTest.name = "";
    draftTest.notes = "";
    rerender();
  }

  function setRollInput(testId, val) {
    rollHitDrafts[testId] = Math.max(0, Math.min(30, parseInt(val, 10) || 0));
  }

  function deliverRewardIfComplete(et) {
    if (!et || et.delivered || !et.rewardPayload || !et.rewardPayload.listKey || !et.rewardPayload.item) return false;
    if (Number(et.hits ?? 0) < Number(et.threshold ?? 1)) return false;
    if (!window.AppStore || typeof window.AppStore.update !== "function") return false;
    const key = String(et.rewardPayload.listKey);
    const payload = JSON.parse(JSON.stringify(et.rewardPayload.item));
    if (!payload.id) payload.id = `crafted_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    et.delivered = true;
    window.AppStore.update(st => {
      st[key] = Array.isArray(st[key]) ? st[key] : [];
      st[key].unshift(payload);
    });
    return true;
  }

  function logExtendedInterval(idx, customHits) {
    const et = stateData.extendedTests?.[idx];
    if (!et) return;
    const addH = customHits !== undefined ? Number(customHits) : Number(rollHitDrafts[et.id] ?? 2);
    et.hits = Math.max(0, Number(et.hits || 0) + Math.max(0, addH));
    et.intervals = Number(et.intervals || 0) + 1;
    deliverRewardIfComplete(et);
    rerender();
  }

  function resetExtendedTest(idx) {
    const et = stateData.extendedTests?.[idx];
    if (!et) return;
    et.hits = 0;
    et.intervals = 0;
    rerender();
  }

  function removeExtendedTest(idx) {
    if (idx >= 0 && idx < stateData.extendedTests.length) {
      stateData.extendedTests.splice(idx, 1);
      rerender();
    }
  }

  let calViewYear = null;
  let calViewMonth = null;
  let calGridOpen = false;

  function setCalendarGridOpen(isOpen) {
    calGridOpen = Boolean(isOpen);
  }

  function jumpToTodayView() {
    calViewYear = null;
    calViewMonth = null;
    calGridOpen = true;
    rerender();
  }

  function shiftCalendarView(deltaMonths) {
    const cal = window.SR5Calendar?.getState?.();
    const baseY = calViewYear ?? cal?.year ?? 2075;
    const baseM = calViewMonth ?? cal?.month ?? 3;
    const dt = new Date(Date.UTC(baseY, baseM - 1 + Number(deltaMonths || 0), 1, 12, 0, 0));
    const ny = Math.max(2040, Math.min(2090, dt.getUTCFullYear()));
    calViewYear = ny;
    calViewMonth = dt.getUTCMonth() + 1;
    calGridOpen = true;
    rerender();
  }

  function setCalendarViewYear(yearVal) {
    calViewYear = Math.max(2040, Math.min(2090, parseInt(yearVal, 10) || 2075));
    calGridOpen = true;
    rerender();
  }

  function addCalendarEventFromInput(isoDate) {
    const inp = document.getElementById("swn-cal-custom-event-input");
    const title = String(inp?.value || "").trim();
    if (!title || !window.SR5Calendar?.addCustomEvent) return;
    calGridOpen = true;
    if (window.SR5Calendar.addCustomEvent(isoDate, title)) {
      if (inp) inp.value = "";
      rerender();
    }
  }

  function removeCalendarEvent(id) {
    if (window.SR5Calendar?.removeCustomEvent) {
      calGridOpen = true;
      window.SR5Calendar.removeCustomEvent(id);
      rerender();
    }
  }

  function renderPanel() {
    const clk = getClockInfo();
    const cal = window.SR5Calendar ? window.SR5Calendar.getState() : null; const upkeepDue = cal ? cal.isUpkeepDue : (clk.month > Number(stateData.lastPaidMonth || 1));
    const estHrs = estimateTaskHours(draftTask.type, draftTask.targetRating, draftTask.customHours);

    const st = window.AppStore?.state || {};
    const sh = window.SR5Calculator ? window.SR5Calculator.compute(st) : {};
    const bod = Number(sh.attrs?.BOD?.total || 3);
    const wil = Number(sh.attrs?.WIL?.total || 3);
    const physHealPool = bod * 2;
    const stunHealPool = bod + wil;
    const monthlyLife = (sh.lifestylesDetails || []).reduce((s, l) => s + Number(l.monthlyCost || 0), 0);

    return `
      <div class="space-y-5 text-xs">
        <!-- TOP CALENDAR & LIFESTYLE UPKEEP STRIP -->
        <section class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
            <div>
              <span class="md-overline">Campaign Calendar &amp; Upkeep</span>
              <h2 class="md-headline">${esc(cal ? cal.fullDisplay : "Mon, 10 March 2075 (08:00)")}</h2>
              ${cal ? `<div class="flex flex-wrap items-center gap-2 mt-1.5 mono text-[11px]"><span class="md-badge-secondary px-2 py-0.5">${esc(cal.season)} &bull; ${esc(cal.moonPhase)}</span>${cal.sixthWorldEvent ? `<span class="md-badge-tertiary px-2 py-0.5 font-bold">${esc(cal.sixthWorldEvent)}</span>` : ""}<label class="inline-flex items-center gap-1"><span class="md-body-sm">Jump Date:</span><input type="date" min="2040-01-01" max="2090-12-31" value="${esc(cal.isoDate)}" onchange="SR5CampaignDowntime.setCalendarDate(this.value)" class="md-input py-0 px-1.5 text-[11px]" /></label></div>` : ""}
            </div>
            <div class="flex flex-wrap items-center gap-1.5 mono">
              <button type="button" onclick="SR5CampaignDowntime.advanceTime(1)" class="md-btn-outlined py-1.5 px-2.5">+1 Hr</button>
              <button type="button" onclick="SR5CampaignDowntime.advanceTime(8)" class="md-btn-outlined py-1.5 px-2.5">+8 Hrs</button>
              <button type="button" onclick="SR5CampaignDowntime.advanceTime(24)" class="md-btn-tonal py-1.5 px-3">+1 Day</button>
              <button type="button" onclick="SR5CampaignDowntime.advanceTime(168)" class="md-btn-tonal py-1.5 px-3">+1 Week</button>
              <button type="button" onclick="SR5CampaignDowntime.advanceMonthReal()" class="md-btn-filled py-1.5 px-3">+1 Month</button>
              <button type="button" onclick="SR5CampaignDowntime.resetCalendar()" class="md-btn-outlined py-1.5 px-2.5">Reset</button>
            </div>
          </div>

          <div class="gm-grid-4 mono">
            <div class="md-card-inner p-3">
              <div class="md-overline text-[10px]">Active Runner Healing</div>
              <div class="font-bold mt-1" style="color: var(--md-primary);">Phys ${physHealPool}d6 (1d) | Stun ${stunHealPool}d6 (1h)</div>
              <div class="md-body-sm">Damage: P:${st.damage?.physical || 0} / S:${st.damage?.stun || 0}</div>
            </div>
            <div class="md-card-inner p-3">
              <div class="md-overline text-[10px]">Monthly Lifestyle Upkeep</div>
              <div class="font-bold mt-1" style="color: var(--md-tertiary);">${monthlyLife.toLocaleString()}&yen; / month</div>
              <div class="md-body-sm">Last Paid: ${esc(cal ? cal.lastPaidMonthKey : "2075-03")}</div>
            </div>
            <div class="md-card-inner p-3">
              <div class="md-overline text-[10px]">Active Tasks</div>
              <div class="font-bold mt-1">${stateData.tasks.filter(t => t.elapsedHours < t.totalHours).length} In Progress / ${stateData.tasks.filter(t => t.elapsedHours >= t.totalHours).length} Done</div>
              <div class="md-body-sm">Auto-ticks with calendar</div>
            </div>
            <div class="${upkeepDue ? 'md-badge-error' : 'md-card-inner'} p-3 flex items-center justify-between gap-2">
              <div>
                <div class="md-overline text-[10px]">Upkeep Status</div>
                <div class="font-bold mt-0.5">${upkeepDue ? `Month #${clk.month} Due!` : 'Current'}</div>
              </div>
              <button type="button" onclick="SR5CampaignDowntime.payMonthUpkeep()" class="${upkeepDue ? 'md-btn-filled' : 'md-btn-tonal'} py-1 px-2.5 text-xs shrink-0">Pay ${monthlyLife.toLocaleString()}&yen;</button>
            </div>
          </div>

          ${cal && window.SR5Calendar?.buildMonthGrid ? (() => {
            const viewY = calViewYear ?? cal.year;
            const viewM = calViewMonth ?? cal.month;
            const grid = window.SR5Calendar.buildMonthGrid(viewY, viewM);
            const monthEvents = grid.days.flatMap(d => (d.customEvents || []).map(ev => ({ ...ev, day: d.day })));
            const todayEvents = window.SR5Calendar.getCustomEvents ? window.SR5Calendar.getCustomEvents(cal.isoDate) : [];
            const years = [];
            for (let yr = 2040; yr <= 2090; yr++) years.push(yr);
            return `
              <details class="swn-hud-fold" data-fold-id="campaign_calendar_grid" ${calGridOpen ? "open" : ""} ontoggle="SR5CampaignDowntime.setCalendarGridOpen(this.open)">
                <summary class="swn-hud-fold-sum">
                  <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Interactive Calendar (${esc(grid.monthName)} ${grid.year} &bull; 2040&ndash;2090)</span></span>
                  <span class="swn-fold-meta mono">${todayEvents.length ? `${todayEvents.length} event(s) today` : "Click to expand grid"}</span>
                </summary>
                <div class="swn-hud-fold-body space-y-3">
                  <div class="flex flex-wrap items-center justify-between gap-2 mono">
                    <div class="flex items-center gap-1.5">
                      <button type="button" onclick="SR5CampaignDowntime.shiftCalendarView(-1)" class="md-btn-outlined py-1 px-2.5 text-xs" aria-label="Previous month">&larr;</button>
                      <span class="font-bold text-sm px-1">${esc(grid.monthName)}</span>
                      <select onchange="SR5CampaignDowntime.setCalendarViewYear(this.value)" class="md-select py-1 px-2 text-xs mono" aria-label="Calendar Year">
                        ${years.map(yr => `<option value="${yr}" ${yr === grid.year ? "selected" : ""}>${yr}</option>`).join("")}
                      </select>
                      <button type="button" onclick="SR5CampaignDowntime.shiftCalendarView(1)" class="md-btn-outlined py-1 px-2.5 text-xs" aria-label="Next month">&rarr;</button>
                      ${(grid.year !== cal.year || grid.month !== cal.month) ? `<button type="button" onclick="SR5CampaignDowntime.jumpToTodayView()" class="md-btn-tonal py-1 px-2 text-xs">Today</button>` : ""}
                    </div>
                    <div class="flex flex-wrap items-center gap-2 text-[10px] opacity-80">
                      <span><b>&yen;</b> Rent</span>
                      <span><b>&#9733;</b> Holiday</span>
                      <span><b>&#9679;</b> Custom</span>
                      <span><b>&#9789;</b> Moon</span>
                    </div>
                  </div>
                  <div class="grid grid-cols-7 gap-1 text-center mono text-[10px] font-bold opacity-75" style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));">
                    <div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div><div>Sun</div>
                  </div>
                  <div class="grid grid-cols-7 gap-1 mono" style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));">
                    ${Array.from({ length: grid.leadingBlanks }).map(() => `<div class="p-1.5 rounded opacity-20"></div>`).join("")}
                    ${grid.days.map(d => {
                      const hasEv = d.customEvents && d.customEvents.length > 0;
                      const tipParts = [d.isoDate, d.moonPhase];
                      if (d.isRentDay) tipParts.push("Rent Due");
                      if (d.sixthWorldEvent) tipParts.push(d.sixthWorldEvent);
                      if (hasEv) tipParts.push(d.customEvents.map(e => e.title).join("; "));
                      return `
                        <button type="button" onclick="SR5CampaignDowntime.setCalendarDate('${esc(d.isoDate)}')" title="${esc(tipParts.join(" | "))}"
                          class="p-1.5 rounded text-left border cursor-pointer transition min-h-[42px] flex flex-col justify-between"
                          style="background: ${d.isToday ? "var(--md-primary-container)" : "var(--md-surface-container-high)"}; color: ${d.isToday ? "var(--md-on-primary-container)" : "var(--md-on-surface)"}; border-color: ${d.isToday ? "var(--md-primary)" : "var(--md-outline-variant)"};">
                          <div class="flex items-center justify-between text-[11px] font-bold">
                            <span>${d.day}</span>
                            <span class="text-[9px]">${d.isFullMoon ? "&#9789;" : (d.isNewMoon ? "&#9790;" : "")}</span>
                          </div>
                          <div class="flex flex-wrap gap-0.5 text-[9px] leading-none">
                            ${d.isRentDay ? `<span style="color: var(--md-tertiary); font-weight:700;">&yen;</span>` : ""}
                            ${d.sixthWorldEvent ? `<span style="color: var(--md-primary);">&#9733;</span>` : ""}
                            ${hasEv ? `<span style="color: var(--md-error);">&#9679;</span>` : ""}
                          </div>
                        </button>
                      `;
                    }).join("")}
                  </div>
                  <div class="pt-2 border-t md-divider space-y-2">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="md-overline text-[10px]">Add Event on ${esc(cal.isoDate)}:</span>
                      <input id="swn-cal-custom-event-input" type="text" onkeydown="if(event.key==='Enter'){event.preventDefault();SR5CampaignDowntime.addCalendarEventFromInput('${esc(cal.isoDate)}');}" placeholder="e.g. Mr. Johnson meet at Dante's Inferno..." class="md-input flex-1 min-w-[180px] py-1 px-2 text-xs" />
                      <button type="button" onclick="SR5CampaignDowntime.addCalendarEventFromInput('${esc(cal.isoDate)}')" class="md-btn-tonal py-1 px-3 text-xs">+ Add Event</button>
                    </div>
                    ${monthEvents.length ? `
                      <div class="space-y-1">
                        ${monthEvents.map(ev => `
                          <div class="md-card-inner px-2.5 py-1 flex items-center justify-between gap-2 text-[11px] mono">
                            <span><b>${esc(ev.isoDate)}</b> &mdash; ${esc(ev.title)}</span>
                            <button type="button" onclick="SR5CampaignDowntime.removeCalendarEvent('${esc(ev.id)}')" class="md-icon-btn w-6 h-6 text-[10px]" aria-label="Remove event">X</button>
                          </div>
                        `).join("")}
                      </div>
                    ` : `<div class="md-body-sm opacity-75">No custom events in ${esc(grid.monthName)} ${grid.year}.</div>`}
                  </div>
                </div>
              </details>
            `;
          })() : ""}
        </section>

        <!-- 2-COLUMN WORKSPACE: EXTENDED TEST INTERVALS + TRAINING/DELIVERY TIMELINE -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <!-- LEFT: EXTENDED TEST INTERVAL TRACKERS (SR5 CORE p. 48) -->
          <section class="md-card p-5 space-y-4">
            <div class="flex items-center justify-between gap-2 pb-2 border-b md-divider">
              <div>
                <span class="md-overline">Extended Tests (-1 die per retry)</span>
                <h3 class="md-title">Extended Tests (${stateData.extendedTests.length})</h3>
              </div>
              <span class="md-body-sm mono">Physical Dice Only</span>
            </div>

            <div class="md-card-inner p-3.5 space-y-2">
              <input type="text" value="${esc(draftTest.name)}" oninput="SR5CampaignDowntime.setDraftTest('name', this.value)" placeholder="Task (e.g. Craft Mod, Decrypt Host File, Track Contact)..." class="md-input w-full py-1.5" />
              <div class="flex flex-wrap items-center gap-2 mono">
                <label class="flex items-center gap-1"><span>Pool:</span><input type="number" min="1" max="40" value="${draftTest.basePool}" oninput="SR5CampaignDowntime.setDraftTest('basePool', this.value)" class="md-input w-14 py-1 text-center font-bold" /></label>
                <label class="flex items-center gap-1"><span>Thresh:</span><input type="number" min="1" max="100" value="${draftTest.threshold}" oninput="SR5CampaignDowntime.setDraftTest('threshold', this.value)" class="md-input w-14 py-1 text-center font-bold" /></label>
                <select onchange="SR5CampaignDowntime.setDraftTest('unit', this.value)" class="md-select flex-1 min-w-[110px] py-1 text-xs">
                  ${INTERVAL_UNITS.map(u => `<option value="${u}" ${draftTest.unit === u ? 'selected' : ''}>${u}</option>`).join("")}
                </select>
                <button type="button" onclick="SR5CampaignDowntime.addExtendedTest()" class="md-btn-filled py-1 px-3">+ Add Test</button>
              </div>
            </div>

            <div class="space-y-2.5">
              ${stateData.extendedTests.map((et, idx) => {
                const effPool = Math.max(0, Number(et.basePool || 1) - Number(et.intervals || 0));
                const done = Number(et.hits || 0) >= Number(et.threshold || 1);
                const stalled = !done && effPool === 0;
                const pct = Math.min(100, Math.round((Number(et.hits || 0) / Math.max(1, Number(et.threshold || 1))) * 100));
                const curRollVal = rollHitDrafts[et.id] !== undefined ? rollHitDrafts[et.id] : 2;
                return `
                  <div class="md-card-inner p-3.5 space-y-2.5 mono" style="${done ? 'outline: 1px solid var(--md-primary);' : (stalled ? 'outline: 1px solid var(--md-error);' : '')}">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-1.5">
                          <span class="text-sm font-bold truncate">${esc(et.name)}</span>
                          ${et.branch ? `<span class="md-badge-secondary px-1.5 py-0.5 text-[10px] uppercase">${esc(et.branch)}</span>` : ""}
                        </div>
                        <div class="md-body-sm">Interval: <b>${esc(et.unit)}</b> | Elapsed: <b>${et.intervals}</b> (-${et.intervals}d6)</div>
                        ${et.notes ? `<div class="md-body-sm">${esc(et.notes)}</div>` : ''}
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0">
                        <span class="${done ? 'md-badge-primary' : (stalled ? 'md-badge-error' : 'md-badge-tertiary')} px-2.5 py-0.5 font-bold">
                          ${done ? (et.delivered ? 'DELIVERED' : 'COMPLETE') : (stalled ? 'POOL ZEROED' : `${et.hits}/${et.threshold} Hits`)}
                        </span>
                        <button aria-label="Remove" type="button" onclick="SR5CampaignDowntime.removeExtendedTest(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                    </div>

                    <div class="w-full h-2 rounded-full overflow-hidden" style="background-color: var(--md-surface-container-highest);">
                      <div style="width: ${pct}%; height: 100%; background-color: ${done ? 'var(--md-primary)' : 'var(--md-tertiary)'};"></div>
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div>Roll Next Pool: <b class="text-sm" style="color: ${effPool > 0 ? 'var(--md-primary)' : 'var(--md-error)'};">${effPool}d6</b> <span class="md-body-sm">(Base ${et.basePool})</span></div>
                      <div class="flex items-center gap-1.5">
                        <input type="number" min="0" max="30" value="${curRollVal}" oninput="SR5CampaignDowntime.setRollInput('${esc(et.id)}', this.value)"
                          class="md-input w-12 py-0.5 text-center font-bold text-xs" title="Physical dice hits rolled" />
                        <button type="button" onclick="SR5CampaignDowntime.logExtendedInterval(${idx})" ${done || stalled ? 'disabled' : ''} class="md-btn-filled py-1 px-2.5 text-xs disabled:opacity-35">+ Log Roll</button>
                        <button type="button" onclick="SR5CampaignDowntime.resetExtendedTest(${idx})" class="md-btn-outlined py-1 px-2 text-xs">Reset</button>
                      </div>
                    </div>
                  </div>
                `;
              }).join("") || '<div class="md-body-sm">No extended tests active. Add repairs, crafting, or decryption tests above!</div>'}
            </div>
          </section>

          <!-- RIGHT: TRAINING, BINDING, AVAILABILITY & HEALING TIMELINE -->
          <section class="md-card p-5 space-y-4">
            <div class="flex items-center justify-between gap-2 pb-2 border-b md-divider">
              <div>
                <span class="md-overline">Training, Foci &amp; Gear Delivery</span>
                <h3 class="md-title">Downtime Queue (${stateData.tasks.length})</h3>
              </div>
              <span class="md-badge-secondary px-2.5 py-0.5 mono font-bold">Est: ${formatDuration(estHrs)}</span>
            </div>

            <div class="md-card-inner p-3.5 space-y-2">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select onchange="SR5CampaignDowntime.setDraftTask('type', this.value)" class="md-select w-full py-1.5 text-xs">
                  ${Object.entries(TASK_TYPES).map(([k, v]) => `<option value="${k}" ${draftTask.type === k ? 'selected' : ''}>${esc(v.label)}</option>`).join("")}
                </select>
                ${draftTask.type === "custom" ? `
                  <input type="number" min="1" max="5000" value="${draftTask.customHours}" oninput="SR5CampaignDowntime.setDraftTask('customHours', this.value)" placeholder="Hours..." class="md-input w-full py-1 text-center mono font-bold" />
                ` : `
                  <label class="flex items-center gap-2 mono md-card px-3 py-1">
                    <span class="md-body-sm whitespace-nowrap">${draftTask.type === 'bind_focus' ? 'Force:' : (draftTask.type === 'avail_wait' ? 'Availability:' : 'New Rating:')}</span>
                    <input type="number" min="1" max="24" value="${draftTask.targetRating}" oninput="SR5CampaignDowntime.setDraftTask('targetRating', this.value)" class="md-input w-16 py-0.5 text-center font-bold" />
                  </label>
                `}
              </div>
              <div class="flex flex-wrap gap-1.5">
                <input type="text" value="${esc(draftTask.name)}" oninput="SR5CampaignDowntime.setDraftTask('name', this.value)" placeholder="Task description (e.g. Train Pistols 6, Bind Power Focus F4)..." class="md-input flex-1 min-w-[160px] py-1" />
                <button type="button" onclick="SR5CampaignDowntime.addTask()" class="md-btn-filled py-1 px-3">+ Queue (${formatDuration(estHrs)})</button>
              </div>
            </div>

            <div class="space-y-2.5">
              ${stateData.tasks.map((t, idx) => {
                const done = Number(t.elapsedHours || 0) >= Number(t.totalHours || 1);
                const pct = Math.min(100, Math.round((Number(t.elapsedHours || 0) / Math.max(1, Number(t.totalHours || 1))) * 100));
                return `
                  <div class="md-card-inner p-3.5 space-y-2 mono" style="${done ? 'outline: 1px solid var(--md-primary);' : ''}">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <div class="text-sm font-bold truncate">${esc(t.name)}</div>
                        <div class="md-body-sm">${formatDuration(t.elapsedHours)} / ${formatDuration(t.totalHours)} (${pct}%)</div>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        <span class="${done ? 'md-badge-primary' : 'md-badge-secondary'} px-2 py-0.5 font-bold">${done ? 'READY' : 'ACTIVE'}</span>
                        <button aria-label="Remove" type="button" onclick="SR5CampaignDowntime.removeTask(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                    </div>
                    <div class="w-full h-2 rounded-full overflow-hidden" style="background-color: var(--md-surface-container-highest);">
                      <div style="width: ${pct}%; height: 100%; background-color: ${done ? 'var(--md-primary)' : 'var(--md-tertiary)'};"></div>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                      <button type="button" onclick="SR5CampaignDowntime.tickTask(${idx}, 6)" class="md-btn-outlined py-0.5 px-2 text-[11px]">+6h</button>
                      <button type="button" onclick="SR5CampaignDowntime.tickTask(${idx}, 24)" class="md-btn-tonal py-0.5 px-2 text-[11px]">+1d</button>
                      <button type="button" onclick="SR5CampaignDowntime.tickTask(${idx}, 168)" class="md-btn-tonal py-0.5 px-2 text-[11px]">+1w</button>
                      <button type="button" onclick="SR5CampaignDowntime.tickTask(${idx}, 99999)" class="md-btn-outlined py-0.5 px-2 text-[11px] ml-auto">Finish</button>
                    </div>
                  </div>
                `;
              }).join("") || '<div class="md-body-sm">No downtime tasks queued.</div>'}
            </div>
          </section>
        </div>
      </div>
    `;
  }

  function ensureModalDOM() {
    if (document.getElementById("sr5-downtime-modal")) return;
    const m = document.createElement("div");
    m.id = "sr5-downtime-modal";
    m.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-4";
    m.style.backgroundColor = "rgba(12, 14, 19, 0.85)";
    m.innerHTML = `
      <div class="md-dialog max-w-6xl w-full max-h-[90vh] flex flex-col">
        <div class="px-5 py-3.5 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline block">CAMPAIGN TIMELINE &amp; DOWNTIME</span>
            <h3 class="md-title">Downtime, Extended Tests &amp; Training</h3>
          </div>
          <button type="button" onclick="SR5CampaignDowntime.closeModal()" class="md-btn-outlined py-1 px-3">Close</button>
        </div>
        <div id="sr5-downtime-modal-body" class="p-5 overflow-y-auto" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(m);
  }

  function refreshModalIfOpen() {
    const m = document.getElementById("sr5-downtime-modal");
    const b = document.getElementById("sr5-downtime-modal-body");
    if (m && !m.classList.contains("hidden") && b) b.innerHTML = renderPanel();
  }

  function openModal() {
    ensureModalDOM();
    document.getElementById("sr5-downtime-modal").classList.remove("hidden");
    refreshModalIfOpen();
  }

  function closeModal() {
    const m = document.getElementById("sr5-downtime-modal");
    if (m) m.classList.add("hidden");
  }

  function addExternalTask(task) {
    const t = task || {};
    stateData.tasks.unshift({
      id: "dt_" + Date.now().toString(36),
      type: TASK_TYPES[t.type] ? t.type : "custom",
      name: String(t.name || "Downtime Event"),
      totalHours: Math.max(1, Number(t.totalHours || 24)),
      elapsedHours: 0,
      notes: String(t.notes || "")
    });
    rerender();
  }

  function ensureBranchDraft(branch, defaults) {
    const key = String(branch || "general");
    if (!branchDrafts[key]) {
      const d = defaults || {};
      branchDrafts[key] = {
        name: "",
        basePool: Math.max(1, Number(d.defaultPool ?? 8)),
        threshold: Math.max(1, Number(d.defaultThreshold ?? 12)),
        unit: INTERVAL_UNITS.includes(d.defaultUnit) ? d.defaultUnit : "1 Hour",
        notes: String(d.defaultNotes || "")
      };
    }
    return branchDrafts[key];
  }

  function setBranchDraft(branch, field, val) {
    const d = ensureBranchDraft(branch);
    if (field === "basePool" || field === "threshold") {
      d[field] = Math.max(1, parseInt(String(val), 10) || 1);
    } else {
      d[field] = String(val ?? "");
    }
  }

  function startBranchTest(branch, fallbackName, fallbackPool, fallbackThreshold, fallbackUnit, fallbackNotes, rewardPayload) {
    const key = String(branch || "general");
    const hasRewardExport = Boolean(rewardPayload && rewardPayload.listKey && rewardPayload.item);
    const d = ensureBranchDraft(key, {
      defaultPool: fallbackPool,
      defaultThreshold: fallbackThreshold,
      defaultUnit: fallbackUnit,
      defaultNotes: fallbackNotes
    });
    // Vid export från en arbetsbänk (+ Send to Downtime) ska bänkens exakta namn, pool, tröskel och intervall alltid gälla framför utkastet i toppfältet
    const nm = hasRewardExport
      ? String(fallbackName || `Extended Test (${key})`)
      : ((d.name || "").trim() || String(fallbackName || `Extended Test (${key})`));
    const resolvedPool = hasRewardExport
      ? Math.max(1, Number(fallbackPool ?? d.basePool ?? 8))
      : Math.max(1, Number(d.basePool ?? fallbackPool ?? 8));
    const resolvedThreshold = hasRewardExport
      ? Math.max(1, Number(fallbackThreshold ?? d.threshold ?? 12))
      : Math.max(1, Number(d.threshold ?? fallbackThreshold ?? 12));
    const resolvedUnit = hasRewardExport
      ? (INTERVAL_UNITS.includes(fallbackUnit) ? fallbackUnit : (d.unit || "1 Hour"))
      : (d.unit || fallbackUnit || "1 Hour");
    const resolvedNotes = hasRewardExport
      ? String(fallbackNotes || "").trim()
      : (d.notes || fallbackNotes || "").trim();
    stateData.extendedTests.unshift({
      id: "et_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
      branch: key,
      name: nm,
      basePool: resolvedPool,
      threshold: resolvedThreshold,
      hits: 0,
      intervals: 0,
      unit: resolvedUnit,
      notes: resolvedNotes,
      rewardPayload: hasRewardExport ? rewardPayload : null,
      delivered: false
    });
    if (!hasRewardExport) d.name = "";
    rerender();
  }

  function renderBranchExtendedPanel(branch, opts) {
    const key = String(branch || "general");
    const o = opts || {};
    const d = ensureBranchDraft(key, o);
    const activePool = Math.max(1, Number(o.livePool ?? d.basePool ?? 8));
    if (o.syncPool && o.livePool != null) d.basePool = activePool;
    const branchTests = (stateData.extendedTests || [])
      .map((et, globalIdx) => ({ et, globalIdx }))
      .filter(({ et }) => et.branch === key);
    const safeNotes = String(o.defaultNotes || d.notes || "").replace(/'/g, "\\'");
    const safeFallbackName = String(o.defaultName || `${o.title || key} Project`).replace(/'/g, "\\'");
    const safeUnit = String(d.unit || o.defaultUnit || "1 Hour").replace(/'/g, "\\'");

    return `
      <details class="swn-hud-fold" ${branchTests.length > 0 ? "open" : ""} data-fold-id="ws-ext-${esc(key)}">
        <summary class="swn-hud-fold-sum">
          <span class="swn-fold-left">
            <span class="swn-fold-chevron">&gt;</span>
            <span>Extended Test &mdash; ${esc(o.title || "Workshop")}</span>
            <span class="${branchTests.length > 0 ? "md-badge-primary" : "md-badge-secondary"} px-2 py-0.5 text-[10px] mono font-bold">${branchTests.length} Active</span>
          </span>
          <button type="button"
            onclick="event.preventDefault(); event.stopPropagation(); SR5CampaignDowntime.openModal()"
            class="md-btn-outlined py-0.5 px-2.5 text-[11px] mono shrink-0">
            Downtime Overview &rarr;
          </button>
        </summary>
        <div class="swn-fold-body space-y-3 text-xs mono">
          <div class="md-card-inner p-3 space-y-2">
            <div class="flex flex-wrap items-center gap-2">
              <input type="text" value="${esc(d.name)}" oninput="SR5CampaignDowntime.setBranchDraft('${esc(key)}', 'name', this.value)"
                placeholder="${esc(o.placeholder || "Project / Extended Test name...")}" class="md-input flex-1 min-w-[160px] py-1 text-xs" />
              <label class="flex items-center gap-1"><span>Pool:</span><input type="number" min="1" max="40" value="${d.basePool}" oninput="SR5CampaignDowntime.setBranchDraft('${esc(key)}', 'basePool', this.value)" class="md-input w-14 py-1 text-center font-bold" /></label>
              <label class="flex items-center gap-1"><span>Thresh:</span><input type="number" min="1" max="100" value="${d.threshold}" oninput="SR5CampaignDowntime.setBranchDraft('${esc(key)}', 'threshold', this.value)" class="md-input w-14 py-1 text-center font-bold" /></label>
              <select onchange="SR5CampaignDowntime.setBranchDraft('${esc(key)}', 'unit', this.value)" class="md-select py-1 text-xs">
                ${INTERVAL_UNITS.map(u => `<option value="${esc(u)}" ${d.unit === u ? "selected" : ""}>${esc(u)}</option>`).join("")}
              </select>
              <button type="button"
                onclick="SR5CampaignDowntime.startBranchTest('${esc(key)}', '${esc(safeFallbackName)}', ${d.basePool}, ${d.threshold}, '${esc(safeUnit)}', '${esc(safeNotes)}')"
                class="md-btn-filled py-1 px-3 text-xs">+ Log Extended Test</button>
            </div>
            ${o.hint ? `<div class="md-body-sm text-[11px]">${esc(o.hint)}</div>` : ""}
          </div>

          ${branchTests.length > 0 ? `
            <div class="space-y-2">
              ${branchTests.map(({ et, globalIdx }) => {
                const remPool = Math.max(0, Number(et.basePool || 0) - Number(et.intervals || 0));
                const done = Number(et.hits || 0) >= Number(et.threshold || 1);
                const pct = Math.min(100, Math.round((Number(et.hits || 0) / Math.max(1, Number(et.threshold || 1))) * 100));
                const rollVal = rollHitDrafts[et.id] ?? Math.max(1, Math.floor(remPool / 3));
                return `
                  <div class="md-card-inner p-3 space-y-2">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div class="min-w-0">
                        <span class="font-bold">${esc(et.name)}</span>
                        <span class="${done ? "md-badge-primary" : "md-badge-tertiary"} px-1.5 py-0.5 ml-1 text-[10px] font-bold">${done ? (et.delivered ? "DELIVERED TO GEAR" : "COMPLETE") : `${et.hits}/${et.threshold} hits`}</span>
                        ${et.rewardPayload && !et.delivered ? `<span class="md-badge-secondary px-1.5 py-0.5 ml-1 text-[10px]">Auto-delivers</span>` : ""}
                        <span class="md-body-sm ml-1">(${et.intervals}x ${esc(et.unit)} | Next Pool: <b>${remPool}d6</b>)</span>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        ${!done && remPool > 0 ? `
                          <input type="number" min="0" max="30" value="${rollVal}" oninput="SR5CampaignDowntime.setRollInput('${esc(et.id)}', this.value)" class="md-input w-12 py-0.5 text-center font-bold text-xs" title="Physical dice hits" />
                          <button type="button" onclick="SR5CampaignDowntime.logExtendedInterval(${globalIdx})" class="md-btn-tonal py-0.5 px-2 text-[11px]">+ Roll</button>
                        ` : ""}
                        <button type="button" onclick="SR5CampaignDowntime.resetExtendedTest(${globalIdx})" class="md-btn-outlined py-0.5 px-2 text-[11px]">Reset</button>
                        <button aria-label="Remove" type="button" onclick="SR5CampaignDowntime.removeExtendedTest(${globalIdx})" class="md-icon-btn w-6 h-6 text-xs">&times;</button>
                      </div>
                    </div>
                    <div class="w-full h-1.5 rounded overflow-hidden" style="background: var(--md-surface-container-highest);">
                      <div class="h-full" style="width:${pct}%; background: ${done ? "var(--md-primary)" : "var(--md-tertiary)"};"></div>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          ` : `<div class="md-body-sm text-[11px]">No active ${esc(o.title || key)} extended tests logged yet. Tests started here automatically sync to the Downtime Overview.</div>`}
        </div>
      </details>
    `;
  }

  return {
    addExternalTask,
    setBranchDraft,
    startBranchTest,
    renderBranchExtendedPanel,
    advanceTime, advanceMonthReal, setCalendarDate,
    setCalendarGridOpen, jumpToTodayView,
    shiftCalendarView, setCalendarViewYear, addCalendarEventFromInput, removeCalendarEvent,
    resetCalendar,
    payMonthUpkeep,
    setDraftTask,
    addTask,
    tickTask,
    removeTask,
    setDraftTest,
    addExtendedTest,
    setRollInput,
    logExtendedInterval,
    resetExtendedTest,
    removeExtendedTest,
    renderPanel,
    openModal,
    closeModal
  };
})();
