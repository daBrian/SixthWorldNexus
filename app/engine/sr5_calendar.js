/**
 * SIXTH WORLD NEXUS ENGINE - SHADOWRUN CALENDAR (2075-2080)
 * Pure Gregorian calendar engine (UTC-safe, handles 2076 & 2080 leap years),
 * Moon Phase calculation, Lifestyle Upkeep month-key tracking & Sixth World dates.
 * Exposed globally on window.SR5Calendar. 100% Offline (file:///), zero DOM deps.
 */
window.SR5Calendar = (function() {
  const STORAGE_KEY = "swn_calendar_v1";
  const MIN_MS = Date.UTC(2040, 0, 1, 0, 0, 0);
  const MAX_MS = Date.UTC(2090, 11, 31, 23, 0, 0);
  const DEFAULT_MS = Date.UTC(2075, 2, 10, 8, 0, 0); // Mon 2075-03-10 08:00

  const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const MOON_PHASES = ["New Moon", "Waxing Crescent", "First Quarter", "Waxing Gibbous", "Full Moon", "Waning Gibbous", "Last Quarter", "Waning Crescent"];

  const ANNUAL_EVENTS = {
    "01-01": "New Year's Day / Corporate Q1 Fiscal Reset",
    "02-14": "St. Valentine's — High-Society Galas",
    "03-20": "Vernal Equinox (Astral Alignment)",
    "04-30": "Walpurgisnacht (Awakened & Paranormal Activity)",
    "06-21": "Summer Solstice (High Mana Tide)",
    "07-04": "UCAS Independence Day (Heavy KE Patrols)",
    "09-22": "Autumnal Equinox (Astral Alignment)",
    "10-31": "Halloween / Halloweener Riot Night (Redmond)",
    "12-21": "Winter Solstice / Awakening Anniversary (2011)",
    "12-25": "Christmas Day"
  };

  let curMs = DEFAULT_MS;
  let lastPaidMonthKey = "2075-03";
  let customEvents = [];
  const listeners = [];

  function clampMs(ms) {
    return Math.max(MIN_MS, Math.min(MAX_MS, ms));
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function load() {
    curMs = DEFAULT_MS;
    lastPaidMonthKey = "2075-03";
    try {
      if (typeof localStorage === "undefined" || !localStorage) return;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        if (typeof parsed.ms === "number" && Number.isFinite(parsed.ms)) {
          curMs = clampMs(parsed.ms);
        }
        if (typeof parsed.lastPaidMonthKey === "string" && /^\d{4}-\d{2}$/.test(parsed.lastPaidMonthKey)) {
          lastPaidMonthKey = parsed.lastPaidMonthKey;
        }
        if (Array.isArray(parsed.customEvents)) {
          customEvents = parsed.customEvents.filter(e => e && typeof e.isoDate === "string" && typeof e.title === "string");
        }
      }
    } catch (_) {
      curMs = DEFAULT_MS;
      lastPaidMonthKey = "2075-03";
      customEvents = [];
    }
  }

  function save() {
    try {
      if (typeof localStorage === "undefined" || !localStorage) return;
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ms: curMs, lastPaidMonthKey, customEvents }));
    } catch (_) {}
  }

  function notify() {
    save();
    const st = getState();
    for (const fn of listeners) {
      try { fn(st); } catch (_) {}
    }
  }

  function getMoonPhase(ms) {
    const v2Cal = window.SR5V2?.calendar;
    if (v2Cal && typeof v2Cal.getMoonPhase === "function") {
      return v2Cal.getMoonPhase(ms);
    }
    // Synodic month = 29.530588853 days; reference New Moon: 2075-01-17 00:00 UTC
    const refMs = Date.UTC(2075, 0, 17, 0, 0, 0);
    const synodicDays = 29.530588853;
    const days = (ms - refMs) / 86400000;
    const cycle = ((days % synodicDays) + synodicDays) % synodicDays;
    const idx = Math.floor((cycle / synodicDays) * 8) % 8;
    return MOON_PHASES[idx];
  }

  function getSeason(month) {
    const v2Cal = window.SR5V2?.calendar;
    if (v2Cal && typeof v2Cal.getSeason === "function") {
      return v2Cal.getSeason(month);
    }
    if (month === 12 || month <= 2) return "Winter";
    if (month <= 5) return "Spring";
    if (month <= 8) return "Summer";
    return "Autumn";
  }

  function getState() {
    const v2Cal = window.SR5V2?.calendar;
    if (v2Cal && typeof v2Cal.formatCalendarState === "function") {
      return { ...v2Cal.formatCalendarState(curMs, lastPaidMonthKey) };
    }
    const d = new Date(curMs);
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth() + 1;
    const day = d.getUTCDate();
    const hour = d.getUTCHours();
    const weekday = WEEKDAYS[d.getUTCDay()];
    const monthName = MONTHS[month - 1];
    const isoDate = `${year}-${pad2(month)}-${pad2(day)}`;
    const monthKey = `${year}-${pad2(month)}`;
    const timeStr = `${pad2(hour)}:00`;
    const mmdd = `${pad2(month)}-${pad2(day)}`;
    const eventNote = ANNUAL_EVENTS[mmdd] || (day === 1 ? "1st of Month — Lifestyle Rent & Subscriptions Due" : "");

    return {
      ms: curMs,
      year,
      month,
      day,
      hour,
      weekday,
      monthName,
      isoDate,
      monthKey,
      timeStr,
      shortDisplay: `${weekday} ${isoDate} ${timeStr}`,
      fullDisplay: `${weekday}, ${day} ${monthName} ${year} (${timeStr})`,
      season: getSeason(month),
      moonPhase: getMoonPhase(curMs),
      sixthWorldEvent: eventNote,
      lastPaidMonthKey,
      isUpkeepDue: monthKey > lastPaidMonthKey
    };
  }

  function advanceHours(deltaHours) {
    const h = Number(deltaHours || 0);
    if (!h) return getState();
    curMs = clampMs(curMs + (h * 3600000));
    notify();
    return getState();
  }

  function advanceMonths(deltaMonths) {
    const dm = parseInt(deltaMonths, 10) || 0;
    if (!dm) return getState();
    const d = new Date(curMs);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + dm;
    const day = d.getUTCDate();
    const hr = d.getUTCHours();
    const maxDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    curMs = clampMs(Date.UTC(y, m, Math.min(day, maxDay), hr, 0, 0));
    notify();
    return getState();
  }

  function setDate(isoDateStr, hourOverride) {
    const parts = String(isoDateStr || "").split("-").map(x => parseInt(x, 10));
    if (parts.length !== 3 || parts.some(isNaN)) return getState();
    const [y, m, d] = parts;
    const hr = hourOverride !== undefined ? Math.max(0, Math.min(23, parseInt(hourOverride, 10) || 0)) : new Date(curMs).getUTCHours();
    curMs = clampMs(Date.UTC(y, m - 1, d, hr, 0, 0));
    notify();
    return getState();
  }

  function markUpkeepPaid() {
    const st = getState();
    lastPaidMonthKey = st.monthKey;
    notify();
    return getState();
  }

  function reset() {
    curMs = DEFAULT_MS;
    lastPaidMonthKey = "2075-03";
    notify();
    return getState();
  }

  function getAnnualEventsMap() {
    return window.SR5V2?.calendar?.ANNUAL_SIXTH_WORLD_EVENTS || ANNUAL_EVENTS;
  }

  function getMonthGrid(year, month) {
    const y = Math.max(2040, Math.min(2090, parseInt(year, 10) || 2075));
    const m = Math.max(1, Math.min(12, parseInt(month, 10) || 1));
    const eventsMap = getAnnualEventsMap();
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const dt = new Date(Date.UTC(y, m - 1, day, 12, 0, 0));
      const mmdd = `${pad2(m)}-${pad2(day)}`;
      const iso = `${y}-${pad2(m)}-${pad2(day)}`;
      cells.push({
        day,
        isoDate: iso,
        weekdayIdx: dt.getUTCDay(),
        weekday: WEEKDAYS[dt.getUTCDay()],
        event: eventsMap[mmdd] || "",
        customEvents: customEvents.filter(e => e.isoDate === iso)
      });
    }
    return cells;
  }

  function buildMonthGrid(year, month) {
    const curIso = getState().isoDate;
    const v2Cal = window.SR5V2?.calendar;
    let grid;
    if (v2Cal && typeof v2Cal.buildMonthGrid === "function") {
      grid = v2Cal.buildMonthGrid(year, month, curIso);
    } else {
      const y = Math.max(2040, Math.min(2090, parseInt(year, 10) || 2075));
      const m = Math.max(1, Math.min(12, parseInt(month, 10) || 1));
      const firstDow = new Date(Date.UTC(y, m - 1, 1, 12, 0, 0)).getUTCDay();
      const leadingBlanks = (firstDow + 6) % 7;
      const days = getMonthGrid(y, m).map(c => ({
        day: c.day,
        isoDate: c.isoDate,
        isToday: c.isoDate === curIso,
        isRentDay: c.day === 1,
        moonPhase: getMoonPhase(Date.UTC(y, m - 1, c.day, 12, 0, 0)),
        isFullMoon: false,
        isNewMoon: false,
        sixthWorldEvent: c.event
      }));
      grid = { year: y, month: m, monthName: MONTHS[m - 1], leadingBlanks, days };
    }
    return {
      ...grid,
      days: grid.days.map(d => ({
        ...d,
        customEvents: customEvents.filter(e => e.isoDate === d.isoDate)
      }))
    };
  }

  function addCustomEvent(isoDate, title) {
    const cleanDate = String(isoDate || "").trim();
    const cleanTitle = String(title || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) || !cleanTitle) return false;
    customEvents.push({ id: "ce_" + Date.now() + "_" + Math.floor(Math.random() * 1000), isoDate: cleanDate, title: cleanTitle });
    notify();
    return true;
  }

  function removeCustomEvent(id) {
    const prev = customEvents.length;
    customEvents = customEvents.filter(e => e.id !== id);
    if (customEvents.length !== prev) notify();
  }

  function getCustomEvents(isoDate) {
    if (!isoDate) return customEvents.slice();
    return customEvents.filter(e => e.isoDate === isoDate);
  }

  function subscribe(fn) {
    if (typeof fn === "function") listeners.push(fn);
  }

  function getCurrentDate() {
    return getState().isoDate;
  }

  load();

  return {
    getState,
    getCurrentDate,
    buildMonthGrid,
    addCustomEvent,
    removeCustomEvent,
    getCustomEvents,
    advanceHours,
    advanceMonths,
    setDate,
    markUpkeepPaid,
    reset,
    getMonthGrid,
    subscribe
  };
})();