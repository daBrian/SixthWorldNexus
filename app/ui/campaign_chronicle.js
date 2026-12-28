/**
 * SIXTH WORLD NEXUS UI - SKIVA 4.12 / v2.1.x: CAMPAIGN CHRONICLE & MEMORIAL
 * Aggregerar slutförda Session Journal-loggar, Post-Run Debriefs (4.6), egna
 * kalenderhändelser (SR5Calendar), Faction Reputation-skiften (SR5GMDossiers) och
 * minneslista för pensionerade/KIA runners till en filtrerbar 2040-2090 tidslinje.
 */
window.SR5CampaignChronicle = (function() {
  const STORAGE_KEY = "swn_campaign_chronicle_v1";

  let memorials = [];
  let yearFilter = "ALL";
  let kindFilter = "ALL";
  let draftMem = { name: "", metatype: "Human", status: "KIA", date: "2075-04-01", runsCompleted: 1, epitaph: "" };

  function load() {
    try {
      const raw = (window.SR5StorageDB && window.SR5StorageDB.getItem(STORAGE_KEY))
        || (typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.memorials)) memorials = parsed.memorials;
      }
    } catch (_) {}
  }

  function save() {
    try {
      const json = JSON.stringify({ memorials });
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

  function extractYear(dateStr) {
    const m = String(dateStr || "").match(/(20(?:[4-8]\d|90))/);
    if (m) return m[1];
    const calDate = window.SR5Calendar?.getCurrentDate?.();
    const cm = String(calDate || "").match(/(20(?:[4-8]\d|90))/);
    return cm ? cm[1] : "2075";
  }

  function repAttitudeLabel(rep) {
    const r = Number(rep || 0);
    if (r <= -4) return "Kill-on-Sight";
    if (r <= -2) return "Hostile";
    if (r === -1) return "Suspicious";
    if (r === 0) return "Neutral";
    if (r <= 2) return "Favorable";
    return "Allied";
  }

  function addMemorial(input) {
    const src = input || {};
    const entry = {
      id: "mem_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 5),
      name: String(src.name || "Unnamed Runner").trim() || "Unnamed Runner",
      metatype: String(src.metatype || "Human"),
      status: src.status === "Retired" ? "Retired" : "KIA",
      date: String(src.date || "2075-03-10"),
      runsCompleted: Math.max(0, Number(src.runsCompleted || 0)),
      epitaph: String(src.epitaph || "")
    };
    memorials.push(entry);
    save();
    return entry;
  }

  function removeMemorial(id) {
    memorials = memorials.filter((m) => m.id !== id);
    rerender();
  }

  function buildTimeline(opts) {
    const o = opts || {};
    const yFilter = o.yearFilter || yearFilter || "ALL";
    const kFilter = o.kindFilter || kindFilter || "ALL";
    const items = [];

    if (window.SR5CampaignJournal && typeof window.SR5CampaignJournal.getState === "function") {
      const entries = window.SR5CampaignJournal.getState()?.entries || [];
      entries.forEach((e) => {
        if (e.gmOnly) return;
        const dateStr = e.clockLabel || e.realDate || "2075-03-10";
        items.push({
          id: "j_" + e.id,
          kind: "Journal",
          date: dateStr,
          year: extractYear(dateStr),
          title: `Session #${e.session || 1}: ${e.title}`,
          summary: e.summary || ""
        });
      });
    }

    if (window.SR5PostRunDebrief && typeof window.SR5PostRunDebrief.getHistory === "function") {
      const history = window.SR5PostRunDebrief.getHistory() || [];
      history.forEach((d) => {
        const dateStr = d.date || "2075-03-10";
        items.push({
          id: "d_" + d.id,
          kind: "Debrief",
          date: dateStr,
          year: extractYear(dateStr),
          title: `Debrief: ${d.runName}`,
          summary: `Karma +${d.karmaAward}, Payout ${Number(d.totalNuyen || 0).toLocaleString()}¥, Cred ${d.streetCredDelta >= 0 ? "+" : ""}${d.streetCredDelta}, Notoriety ${d.notorietyDelta >= 0 ? "+" : ""}${d.notorietyDelta}`
        });
      });
    }

    if (window.SR5Calendar && typeof window.SR5Calendar.getCustomEvents === "function") {
      const calEvents = window.SR5Calendar.getCustomEvents() || [];
      calEvents.forEach((ev) => {
        if (!ev || !ev.isoDate || !ev.title) return;
        items.push({
          id: "cal_" + (ev.id || ev.isoDate + "_" + ev.title),
          kind: "Calendar",
          date: ev.isoDate,
          year: extractYear(ev.isoDate),
          title: String(ev.title),
          summary: "Custom campaign calendar event"
        });
      });
    }

    if (window.SR5GMDossiers && typeof window.SR5GMDossiers.getDossiers === "function") {
      const dossiers = window.SR5GMDossiers.getDossiers() || [];
      const fallbackDate = window.SR5Calendar?.getCurrentDate?.() || "2075-03-10";
      dossiers.forEach((d) => {
        if (!d || !d.name) return;
        const rep = Number(d.reputation || 0);
        if (rep === 0 && !d.lastRepDate) return;
        const dateStr = d.lastRepDate || fallbackDate;
        const sign = rep >= 0 ? "+" : "";
        items.push({
          id: "fac_" + (d.id || d.name),
          kind: "Faction",
          date: dateStr,
          year: extractYear(dateStr),
          title: `${d.name} (${sign}${rep} Rep · ${repAttitudeLabel(rep)})`,
          summary: [d.category, d.territory, d.agenda].filter(Boolean).join(" — ")
        });
      });
    }

    memorials.forEach((m) => {
      items.push({
        id: m.id,
        kind: "Memorial",
        date: m.date,
        year: extractYear(m.date),
        title: `[${m.status}] ${m.name} (${m.metatype})`,
        summary: `${m.runsCompleted} runs completed. ${m.epitaph}`
      });
    });

    return items
      .filter((it) => yFilter === "ALL" || it.year === yFilter)
      .filter((it) => kFilter === "ALL" || it.kind === kFilter)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  }

  function exportMarkdown() {
    const timeline = buildTimeline({ yearFilter: "ALL", kindFilter: "ALL" });
    const lines = ["# Sixth World Nexus - Campaign Chronicle & Memorial", ""];
    timeline.forEach((it) => {
      lines.push(`## [${it.date}] (${it.kind}) ${it.title}`);
      if (it.summary) lines.push(it.summary);
      lines.push("");
    });
    return lines.join("\n");
  }

  function exportHtml() {
    const timeline = buildTimeline({ yearFilter: "ALL", kindFilter: "ALL" });
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><title>Campaign Chronicle</title>
<style>body{font-family:system-ui,sans-serif;background:#111318;color:#e2e2e9;max-width:860px;margin:0 auto;padding:24px;}
.ev{border-left:3px solid #7AD4E6;padding:8px 14px;margin-bottom:14px;background:#181b22;border-radius:4px;}
.meta{font-size:11px;color:#8c95a6;font-family:monospace;}</style></head><body>
<h1>Campaign Chronicle &amp; Memorial</h1>
${timeline.map((it) => `<div class="ev"><div class="meta">${esc(it.date)} // ${esc(it.kind.toUpperCase())}</div><h3>${esc(it.title)}</h3><p>${esc(it.summary)}</p></div>`).join("")}
</body></html>`;
  }

  function downloadExport(ext) {
    try {
      const content = ext === "html" ? exportHtml() : exportMarkdown();
      const mime = ext === "html" ? "text/html;charset=utf-8" : "text/markdown;charset=utf-8";
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `SixthWorldNexus_Chronicle.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (_) {}
  }

  function setYearFilter(y) { yearFilter = y; rerender(); }
  function setKindFilter(k) { kindFilter = k; rerender(); }
  function setDraftMem(k, v) { draftMem[k] = k === "runsCompleted" ? Number(v || 0) : v; }
  function submitMemorial() {
    if (!String(draftMem.name || "").trim()) return;
    addMemorial(draftMem);
    draftMem.name = "";
    draftMem.epitaph = "";
    rerender();
  }

  function renderPanel() {
    const allEntries = buildTimeline({ yearFilter: "ALL", kindFilter: "ALL" });
    const timeline = buildTimeline();
    const activeYearsSet = new Set(["2075", "2076", "2077", "2078", "2079", "2080"]);
    const currentCalYear = extractYear(window.SR5Calendar?.getCurrentDate?.());
    if (currentCalYear) activeYearsSet.add(currentCalYear);
    allEntries.forEach((it) => { if (it.year) activeYearsSet.add(it.year); });
    if (yearFilter !== "ALL") activeYearsSet.add(yearFilter);
    const quickYears = ["ALL", ...Array.from(activeYearsSet).sort()];
    const allSpanYears = [];
    for (let y = 2040; y <= 2090; y++) allSpanYears.push(String(y));
    const kinds = ["ALL", "Journal", "Debrief", "Calendar", "Faction", "Memorial"];

    return `
      <div class="space-y-4">
        <div class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span class="md-overline">2040&ndash;2090 Campaign Timeline</span>
              <h2 class="md-headline">Campaign Chronicle &amp; Runner Memorial</h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="SR5CampaignChronicle.downloadExport('md')" class="md-btn-outlined text-xs">Export .MD</button>
              <button type="button" onclick="SR5CampaignChronicle.downloadExport('html')" class="md-btn-tonal text-xs">Export .HTML</button>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <select aria-label="Filter year 2040 to 2090" onchange="SR5CampaignChronicle.setYearFilter(this.value)" class="md-select text-xs mono py-1">
              <option value="ALL" ${yearFilter === "ALL" ? "selected" : ""}>All Years (2040&ndash;2090)</option>
              ${allSpanYears.map((y) => `<option value="${y}" ${yearFilter === y ? "selected" : ""}>${y}</option>`).join("")}
            </select>
            ${quickYears.slice(0, 10).map((y) => `<button type="button" onclick="SR5CampaignChronicle.setYearFilter('${y}')" class="md-chip text-xs ${yearFilter === y ? "selected" : ""}">${y}</button>`).join("")}
            <span class="hidden sm:inline opacity-40">|</span>
            ${kinds.map((k) => `<button type="button" onclick="SR5CampaignChronicle.setKindFilter('${k}')" class="md-chip text-xs ${kindFilter === k ? "selected" : ""}">${k}</button>`).join("")}
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div class="lg:col-span-8 space-y-2.5">
              ${timeline.length ? timeline.map((it) => `
                <div class="p-3.5 rounded border-l-2" style="background:var(--md-surface-container-low); border-color:${it.kind === "Memorial" ? "var(--md-error)" : "var(--md-primary)"};">
                  <div class="flex items-center justify-between gap-2 text-[11px] mono opacity-75">
                    <span>${esc(it.date)}</span>
                    <span class="md-badge-secondary px-1.5 py-0.5">${esc(it.kind.toUpperCase())}</span>
                  </div>
                  <div class="text-sm font-bold mt-1">${esc(it.title)}</div>
                  ${it.summary ? `<p class="text-xs opacity-85 mt-1">${esc(it.summary)}</p>` : ""}
                </div>
              `).join("") : `<div class="text-xs opacity-70 p-4">No chronicle entries match the current filter.</div>`}
            </div>

            <div class="lg:col-span-4 space-y-3">
              <div class="p-3.5 rounded space-y-2" style="background:var(--md-surface-container-low);">
                <div class="text-xs font-bold uppercase tracking-wider opacity-75">Add Retired / KIA Runner Memorial</div>
                <input type="text" value="${esc(draftMem.name)}" oninput="SR5CampaignChronicle.setDraftMem('name', this.value)" placeholder="Runner street name..." class="md-input w-full text-xs" />
                <div class="grid grid-cols-2 gap-2">
                  <input type="text" value="${esc(draftMem.metatype)}" oninput="SR5CampaignChronicle.setDraftMem('metatype', this.value)" placeholder="Metatype" class="md-input text-xs" />
                  <select onchange="SR5CampaignChronicle.setDraftMem('status', this.value)" class="md-input text-xs">
                    <option value="KIA" ${draftMem.status === "KIA" ? "selected" : ""}>KIA</option>
                    <option value="Retired" ${draftMem.status === "Retired" ? "selected" : ""}>Retired</option>
                  </select>
                </div>
                <div class="grid grid-cols-2 gap-2">
                  <div>
                    <label class="text-[11px] opacity-75 block mb-0.5">Date</label>
                    <input type="text" value="${esc(draftMem.date)}" oninput="SR5CampaignChronicle.setDraftMem('date', this.value)" placeholder="2075-04-02" class="md-input w-full text-xs mono" />
                  </div>
                  <div>
                    <label class="text-[11px] opacity-75 block mb-0.5">Runs Completed</label>
                    <input type="number" min="0" value="${esc(draftMem.runsCompleted)}" oninput="SR5CampaignChronicle.setDraftMem('runsCompleted', this.value)" class="md-input w-full text-xs mono" />
                  </div>
                </div>
                <textarea rows="3" oninput="SR5CampaignChronicle.setDraftMem('epitaph', this.value)" placeholder="Final stand or retirement note..." class="md-input w-full text-xs">${esc(draftMem.epitaph)}</textarea>
                <button type="button" onclick="SR5CampaignChronicle.submitMemorial()" class="md-btn-filled w-full text-xs">+ Record Memorial</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  return {
    addMemorial,
    removeMemorial,
    buildTimeline,
    exportMarkdown,
    exportHtml,
    downloadExport,
    setYearFilter,
    setKindFilter,
    setDraftMem,
    submitMemorial,
    renderPanel
  };
})();
