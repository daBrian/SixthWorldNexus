/**
 * SIXTH WORLD NEXUS UI - SKIVA 4.1: STRUCTURED CAMPAIGN ARCHIVE (SHADOW FILE WIKI)
 * Exponeras på window.SR5CampaignWiki. Lagrar hierarkiska kampanjanteckningar
 * (Campaign -> Run -> Act -> Session) i IndexedDB via SR5StorageDB (fallback localStorage),
 * med blixtsnabb sökning, @/#-länkar, automatiska backlinks, kalenderkrokar och fristående .html-export.
 */
window.SR5CampaignWiki = (function() {
  const STORAGE_KEY = "swn_shadow_wiki_v1";
  const LEVELS = ["Campaign", "Run", "Act", "Session"];

  const DEFAULT_NODES = [
    {
      id: "wiki_camp_1",
      parentId: null,
      level: "Campaign",
      title: "Seattle Shadows 2075",
      body: "Main Seattle Metroplex campaign arc.\n- [x] Establish Bellevue safehouse\n- [ ] Investigate @Renraku leak tied to #GlassPagoda",
      deadline: "",
      updatedAt: "2075-03-10"
    },
    {
      id: "wiki_run_1",
      parentId: "wiki_camp_1",
      level: "Run",
      title: "Operation: Glass Pagoda",
      body: "Johnson: @Takahashi (Proxy).\nFixer contact: @Miles_Lanier.\n- [ ] Scout rooftop HVAC access\n- [ ] Verify 02:00 guard shift window",
      deadline: "2075-03-15",
      updatedAt: "2075-03-10"
    }
  ];

  let nodes = JSON.parse(JSON.stringify(DEFAULT_NODES));
  let selectedId = nodes[0].id;
  let searchQuery = "";
  let tokenFilter = "";
  let viewMode = "split"; // edit | preview | split
  let draftNew = { level: "Run", title: "", parentId: "wiki_camp_1", deadline: "" };

  function storageGet(k) {
    try {
      if (window.SR5StorageDB && typeof window.SR5StorageDB.getItem === "function") {
        const v = window.SR5StorageDB.getItem(k);
        if (v !== null && v !== undefined) return v;
      }
      return typeof localStorage !== "undefined" ? localStorage.getItem(k) : null;
    } catch (_) {
      return null;
    }
  }

  function storageSet(k, v) {
    try {
      if (window.SR5StorageDB && typeof window.SR5StorageDB.setItem === "function") {
        window.SR5StorageDB.setItem(k, v);
      } else if (typeof localStorage !== "undefined") {
        localStorage.setItem(k, v);
      }
    } catch (_) {}
  }

  function load() {
    try {
      const raw = storageGet(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          nodes = parsed;
          if (!nodes.some((n) => n.id === selectedId)) selectedId = nodes[0].id;
        }
      }
    } catch (_) {}
  }

  function save() {
    storageSet(STORAGE_KEY, JSON.stringify(nodes));
  }

  load();

  function esc(s) {
    return (window.escHtml || ((v) => String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")))(s);
  }

  function rerender() {
    save();
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function extractTokens(text) {
    const matches = String(text || "").match(/[@#][\p{L}\p{N}_\-]+/gu) || [];
    return Array.from(new Set(matches));
  }

  function addNode(input) {
    const src = input || {};
    const lvl = LEVELS.includes(src.level) ? src.level : "Session";
    const id = src.id || ("wiki_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6));
    const node = {
      id,
      parentId: src.parentId || null,
      level: lvl,
      title: String(src.title || "Untitled Note").trim() || "Untitled Note",
      body: String(src.body || ""),
      deadline: String(src.deadline || "").trim(),
      gmOnly: Boolean(src.gmOnly),
      updatedAt: new Date().toISOString().slice(0, 10)
    };
    nodes.push(node);
    selectedId = node.id;
    save();
    return node;
  }

  function updateNode(id, patch) {
    const node = nodes.find((n) => n.id === id);
    if (!node || !patch) return null;
    if (patch.title !== undefined) node.title = String(patch.title);
    if (patch.body !== undefined) node.body = String(patch.body);
    if (patch.level !== undefined && LEVELS.includes(patch.level)) node.level = patch.level;
    if (patch.parentId !== undefined) node.parentId = patch.parentId || null;
    if (patch.deadline !== undefined) node.deadline = String(patch.deadline).trim();
    if (patch.gmOnly !== undefined) node.gmOnly = Boolean(patch.gmOnly);
    node.updatedAt = new Date().toISOString().slice(0, 10);
    save();
    return node;
  }

  function deleteNode(id) {
    if (nodes.length <= 1) return false;
    nodes = nodes.filter((n) => n.id !== id && n.parentId !== id);
    if (!nodes.some((n) => n.id === selectedId)) selectedId = nodes[0]?.id || "";
    rerender();
    return true;
  }

  function search(query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return nodes.slice();
    return nodes.filter((n) => {
      const hay = `${n.title} ${n.level} ${n.body} ${n.deadline || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }

  function getBacklinks(token) {
    const target = String(token || "").trim().toLowerCase();
    if (!target) return [];
    const bare = target.replace(/^[@#]/, "");
    return nodes.filter((n) => {
      const tokens = extractTokens(`${n.title} ${n.body}`).map((t) => t.toLowerCase());
      if (tokens.includes(target)) return true;
      return `${n.title} ${n.body}`.toLowerCase().includes(bare);
    });
  }

  function renderMarkdown(mdText) {
    const lines = String(mdText || "").split(/\r?\n/);
    const out = lines.map((rawLine, idx) => {
      const line = esc(rawLine);
      const todoUnchecked = line.match(/^\s*-\s*\[\s\]\s*(.*)$/);
      if (todoUnchecked) {
        return `<label class="flex items-center gap-2 text-xs py-0.5 cursor-pointer"><input type="checkbox" onchange="SR5CampaignWiki.toggleTaskLine(${idx})" /><span>${formatInline(todoUnchecked[1])}</span></label>`;
      }
      const todoChecked = line.match(/^\s*-\s*\[[xX]\]\s*(.*)$/);
      if (todoChecked) {
        return `<label class="flex items-center gap-2 text-xs py-0.5 cursor-pointer opacity-70 line-through"><input type="checkbox" checked onchange="SR5CampaignWiki.toggleTaskLine(${idx})" /><span>${formatInline(todoChecked[1])}</span></label>`;
      }
      if (line.startsWith("### ")) return `<h4 class="text-xs font-bold uppercase tracking-wider mt-2 mb-1">${formatInline(line.slice(4))}</h4>`;
      if (line.startsWith("## ")) return `<h3 class="text-sm font-bold mt-2 mb-1">${formatInline(line.slice(3))}</h3>`;
      if (line.startsWith("# ")) return `<h2 class="text-base font-bold mt-2 mb-1">${formatInline(line.slice(2))}</h2>`;
      if (line.startsWith("- ")) return `<div class="text-xs pl-3 py-0.5">&bull; ${formatInline(line.slice(2))}</div>`;
      if (!line.trim()) return `<div class="h-2"></div>`;
      return `<p class="text-xs leading-relaxed">${formatInline(line)}</p>`;
    });
    return out.join("");
  }

  function formatInline(escapedText) {
    return escapedText
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/`([^`]+)`/g, '<code class="mono px-1 rounded" style="background:var(--md-surface-container-highest);">$1</code>')
      .replace(/([@#][\p{L}\p{N}_\-]+)/gu, (tok) =>
        `<button type="button" data-wiki-token="${tok}" onclick="SR5CampaignWiki.filterByToken('${tok}')" class="md-chip py-0 px-1.5 text-[11px] mono inline-flex align-middle mx-0.5" style="height:20px;">${tok}</button>`
      );
  }

  function toggleTaskLine(lineIdx) {
    const active = nodes.find((n) => n.id === selectedId);
    if (!active) return;
    const lines = String(active.body || "").split(/\r?\n/);
    if (lineIdx < 0 || lineIdx >= lines.length) return;
    if (/^\s*-\s*\[\s\]\s*/.test(lines[lineIdx])) {
      lines[lineIdx] = lines[lineIdx].replace(/\[\s\]/, "[x]");
    } else if (/^\s*-\s*\[[xX]\]\s*/.test(lines[lineIdx])) {
      lines[lineIdx] = lines[lineIdx].replace(/\[[xX]\]/, "[ ]");
    }
    active.body = lines.join("\n");
    rerender();
  }

  function insertSnippet(snippet) {
    const active = nodes.find((n) => n.id === selectedId);
    if (!active) return;
    active.body = (active.body ? active.body + "\n" : "") + snippet;
    rerender();
  }

  function pushDeadlineToCalendar(nodeId) {
    const n = nodes.find((x) => x.id === (nodeId || selectedId));
    if (!n || !n.deadline) return { ok: false, reason: "missing_deadline" };
    if (window.SR5CampaignDowntime && typeof window.SR5CampaignDowntime.addExternalTask === "function") {
      window.SR5CampaignDowntime.addExternalTask({
        type: "custom",
        name: `Wiki Deadline: ${n.title} (${n.deadline})`,
        totalHours: 24,
        notes: `Linked from Shadow File Wiki [${n.level}]`
      });
    }
    if (window.SR5Toast) window.SR5Toast.success(`Deadline "${n.deadline}" pushed to Downtime Calendar.`);
    return { ok: true, deadline: n.deadline };
  }

  function exportStandaloneHtml(opts) {
    const includeGmOnly = Boolean(opts?.includeGmOnly);
    const exportedNodes = includeGmOnly ? nodes : nodes.filter((n) => !n.gmOnly);
    const dataJson = JSON.stringify(exportedNodes).replace(/</g, "\\u003c");
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Sixth World Nexus - Shadow File Wiki Export</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; background: #111318; color: #e2e2e9; margin: 0; padding: 24px; }
  .wrap { max-width: 980px; margin: 0 auto; }
  input { width: 100%; padding: 10px 12px; background: #1c1f26; color: #e2e2e9; border: 1px solid #353944; border-radius: 6px; margin-bottom: 16px; }
  .card { background: #181b22; border: 1px solid #2b2f3a; border-radius: 8px; padding: 16px; margin-bottom: 12px; }
  .meta { font-size: 11px; color: #8c95a6; text-transform: uppercase; letter-spacing: .06em; }
  pre { white-space: pre-wrap; font-family: inherit; line-height: 1.5; margin: 8px 0 0; }
</style>
</head>
<body>
<div class="wrap">
  <h1>Shadow File Wiki (Offline Export)</h1>
  <input id="q" placeholder="Instant filter by title, @contact, #mission..." oninput="render()" />
  <div id="list"></div>
</div>
<script>
  const NODES = ${dataJson};
  function esc(s){return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
  function render(){
    const q = (document.getElementById("q").value||"").toLowerCase();
    const list = NODES.filter(n => !q || (n.title+" "+n.level+" "+n.body+" "+(n.deadline||"")).toLowerCase().includes(q));
    document.getElementById("list").innerHTML = list.map(n => '<div class="card"><div class="meta">'+esc(n.level)+(n.deadline?' // DEADLINE: '+esc(n.deadline):'')+'</div><h2>'+esc(n.title)+'</h2><pre>'+esc(n.body)+'</pre></div>').join("");
  }
  render();
</script>
</body>
</html>`;
  }

  function downloadStandaloneHtml() {
    try {
      const html = exportStandaloneHtml();
      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "SixthWorldNexus_ShadowWiki.html";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (_) {}
  }

  function getNodes() { return nodes.slice(); }
  function selectNode(id) { selectedId = id; tokenFilter = ""; rerender(); }
  function setSearch(q) { searchQuery = String(q || ""); rerender(); }
  function filterByToken(tok) { tokenFilter = String(tok || ""); rerender(); }
  function clearTokenFilter() { tokenFilter = ""; rerender(); }
  function setViewMode(m) { viewMode = m; rerender(); }
  function setDraftField(k, v) { draftNew[k] = v; }

  function createFromDraft() {
    if (!String(draftNew.title || "").trim()) return;
    addNode({
      level: draftNew.level,
      title: draftNew.title,
      parentId: draftNew.parentId || null,
      deadline: draftNew.deadline || ""
    });
    draftNew.title = "";
    draftNew.deadline = "";
    rerender();
  }

  function renderPanel() {
    const visible = tokenFilter ? getBacklinks(tokenFilter) : search(searchQuery);
    const active = nodes.find((n) => n.id === selectedId) || visible[0] || nodes[0];
    const activeTokens = active ? extractTokens(`${active.title} ${active.body}`) : [];
    const incomingLinks = active
      ? nodes.filter((n) => n.id !== active.id && `${n.title} ${n.body}`.toLowerCase().includes(active.title.toLowerCase()))
      : [];

    return `
      <div class="space-y-4">
        <div class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span class="md-overline">Offline Campaign Archive</span>
              <h2 class="md-headline">Shadow File Wiki</h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="SR5CampaignWiki.downloadStandaloneHtml()" class="md-btn-tonal text-xs">Export Standalone .HTML</button>
              ${window.SR5MarkdownExporter ? `<button type="button" onclick="SR5MarkdownExporter.downloadWikiMarkdown()" class="md-btn-outlined text-xs">Export .MD</button>` : ""}
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <!-- LEFT TREE & SEARCH -->
            <div class="lg:col-span-4 space-y-3">
              <input type="text" value="${esc(searchQuery)}" oninput="SR5CampaignWiki.setSearch(this.value)" placeholder="Instant search notes, @contacts, #missions..." class="md-input w-full text-xs" />
              ${tokenFilter ? `
                <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-xs" style="background:var(--md-surface-container-high);">
                  <span>Filtered by <strong class="mono">${esc(tokenFilter)}</strong> (${visible.length})</span>
                  <button type="button" onclick="SR5CampaignWiki.clearTokenFilter()" class="md-btn-outlined py-0 px-2 text-[11px]">Clear</button>
                </div>
              ` : ""}

              <div class="space-y-1 max-h-80 overflow-y-auto pr-1">
                ${visible.map((n) => {
                  const indent = Math.max(0, LEVELS.indexOf(n.level)) * 10;
                  const isSel = active && n.id === active.id;
                  return `
                    <button type="button" onclick="SR5CampaignWiki.selectNode('${esc(n.id)}')"
                      class="w-full text-left px-2.5 py-2 rounded text-xs flex items-center justify-between gap-2 border-0 cursor-pointer"
                      style="margin-left:${indent}px; width:calc(100% - ${indent}px); background:${isSel ? "var(--md-primary-container)" : "var(--md-surface-container-low)"}; color:${isSel ? "var(--md-on-primary-container)" : "var(--md-on-surface)"};">
                      <span class="truncate"><strong>[${esc(n.level)}]</strong> ${esc(n.title)}</span>
                      ${n.deadline ? `<span class="mono text-[10px] opacity-80 shrink-0">${esc(n.deadline)}</span>` : ""}
                    </button>
                  `;
                }).join("")}
              </div>

              <!-- CREATE NODE FORM -->
              <div class="p-3 rounded space-y-2" style="background:var(--md-surface-container-low);">
                <div class="text-[11px] font-bold uppercase tracking-wider opacity-75">New Archive Entry</div>
                <div class="grid grid-cols-2 gap-2">
                  <select onchange="SR5CampaignWiki.setDraftField('level', this.value)" class="md-input text-xs">
                    ${LEVELS.map((l) => `<option value="${l}" ${draftNew.level === l ? "selected" : ""}>${l}</option>`).join("")}
                  </select>
                  <input type="text" value="${esc(draftNew.deadline)}" oninput="SR5CampaignWiki.setDraftField('deadline', this.value)" placeholder="Deadline (2075-03-20)" class="md-input text-xs" />
                </div>
                <input type="text" value="${esc(draftNew.title)}" oninput="SR5CampaignWiki.setDraftField('title', this.value)" placeholder="Entry title..." class="md-input w-full text-xs" />
                <button type="button" onclick="SR5CampaignWiki.createFromDraft()" class="md-btn-filled w-full text-xs">+ Add Entry</button>
              </div>
            </div>

            <!-- RIGHT EDITOR & PREVIEW -->
            <div class="lg:col-span-8 space-y-3">
              ${active ? `
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2 flex-1 min-w-0">
                    <span class="md-badge-secondary px-2 py-0.5 text-[11px] mono">${esc(active.level)}</span>
                    <input type="text" value="${esc(active.title)}" onchange="SR5CampaignWiki.updateNode('${esc(active.id)}', { title: this.value }); AppStore.update(()=>{});" class="md-input flex-1 text-sm font-bold" />
                  </div>
                  <div class="flex items-center gap-1.5">
                    ${["split", "edit", "preview"].map((m) => `
                      <button type="button" onclick="SR5CampaignWiki.setViewMode('${m}')" class="md-chip text-[11px] ${viewMode === m ? "selected" : ""}">${m.toUpperCase()}</button>
                    `).join("")}
                    ${active.deadline ? `<button type="button" onclick="SR5CampaignWiki.pushDeadlineToCalendar('${esc(active.id)}')" class="md-btn-tonal text-[11px] py-1 px-2">Push Deadline</button>` : ""}
                    <button type="button" onclick="SR5CampaignWiki.deleteNode('${esc(active.id)}')" class="md-btn-error text-[11px] py-1 px-2">Delete</button>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-1.5">
                  <button type="button" onclick="SR5CampaignWiki.insertSnippet('## Section')" class="md-btn-outlined text-[11px] py-0.5 px-2">H2</button>
                  <button type="button" onclick="SR5CampaignWiki.insertSnippet('- [ ] New task')" class="md-btn-outlined text-[11px] py-0.5 px-2">Checkbox</button>
                  <button type="button" onclick="SR5CampaignWiki.insertSnippet('@ContactName')" class="md-btn-outlined text-[11px] py-0.5 px-2">@Mention</button>
                  <button type="button" onclick="SR5CampaignWiki.insertSnippet('#MissionTag')" class="md-btn-outlined text-[11px] py-0.5 px-2">#Tag</button>
                  <input type="text" value="${esc(active.deadline || "")}" onchange="SR5CampaignWiki.updateNode('${esc(active.id)}', { deadline: this.value }); AppStore.update(()=>{});" placeholder="Deadline YYYY-MM-DD" class="md-input text-[11px] mono ml-auto" style="width:155px;" />
                </div>

                <div class="grid grid-cols-1 ${viewMode === "split" ? "md:grid-cols-2" : ""} gap-3">
                  ${viewMode !== "preview" ? `
                    <textarea rows="12" onchange="SR5CampaignWiki.updateNode('${esc(active.id)}', { body: this.value }); AppStore.update(()=>{});" class="md-input w-full mono text-xs leading-relaxed">${esc(active.body)}</textarea>
                  ` : ""}
                  ${viewMode !== "edit" ? `
                    <div class="p-3 rounded space-y-1 min-h-48" style="background:var(--md-surface-container-low);">
                      ${renderMarkdown(active.body)}
                    </div>
                  ` : ""}
                </div>

                <div class="flex flex-wrap items-center gap-2 pt-2 border-t md-divider text-xs">
                  <span class="opacity-70 font-semibold">Tokens:</span>
                  ${activeTokens.length ? activeTokens.map((t) => `<button type="button" onclick="SR5CampaignWiki.filterByToken('${esc(t)}')" class="md-chip py-0 px-2 text-[11px] mono">${esc(t)}</button>`).join("") : `<span class="opacity-60">None</span>`}
                  <span class="opacity-70 font-semibold ml-3">Backlinks (${incomingLinks.length}):</span>
                  ${incomingLinks.length ? incomingLinks.map((b) => `<button type="button" onclick="SR5CampaignWiki.selectNode('${esc(b.id)}')" class="md-chip py-0 px-2 text-[11px]">${esc(b.title)}</button>`).join("") : `<span class="opacity-60">No incoming links yet</span>`}
                </div>
              ` : `<div class="text-xs opacity-70">No archive entries found.</div>`}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  return {
    LEVELS,
    getNodes,
    addNode,
    updateNode,
    deleteNode,
    search,
    getBacklinks,
    extractTokens,
    renderMarkdown,
    toggleTaskLine,
    insertSnippet,
    pushDeadlineToCalendar,
    exportStandaloneHtml,
    downloadStandaloneHtml,
    selectNode,
    setSearch,
    filterByToken,
    clearTokenFilter,
    setViewMode,
    setDraftField,
    createFromDraft,
    renderPanel
  };
})();
