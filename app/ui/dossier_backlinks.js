/**
 * SIXTH WORLD NEXUS UI - SKIVA 4.2: TARGET DOSSIER & CONTACT GALLERY BACKLINKS
 * Korsrefererar automatiskt Session Journal (campaign_session_journal.js) och Shadow File Wiki (4.1)
 * för att visa alla sessioner och anteckningar där en NPC, kontakt eller fraktion förekommer.
 */
window.SR5DossierBacklinks = (function() {
  function normalizeTokens(primaryName, aliases) {
    const raw = [primaryName, ...(Array.isArray(aliases) ? aliases : [])]
      .map((s) => String(s || "").trim())
      .filter((s) => s.length >= 2);
    const expanded = new Set();
    raw.forEach((t) => {
      const low = t.toLowerCase();
      expanded.add(low);
      expanded.add(low.replace(/\s+/g, "_"));
      const cleanQuoted = low.replace(/["'()]/g, "").trim();
      if (cleanQuoted.length >= 2) expanded.add(cleanQuoted);
    });
    return Array.from(expanded);
  }

  function matchesAny(haystack, tokens) {
    const h = String(haystack || "").toLowerCase();
    return tokens.some((tok) => h.includes(tok));
  }

  function findBacklinks(primaryName, aliases) {
    const tokens = normalizeTokens(primaryName, aliases);
    if (!tokens.length) return { journal: [], wiki: [] };

    const journalMatches = [];
    if (window.SR5CampaignJournal && typeof window.SR5CampaignJournal.getState === "function") {
      const jState = window.SR5CampaignJournal.getState() || {};
      const entries = Array.isArray(jState.entries) ? jState.entries : [];
      entries.forEach((e) => {
        if (matchesAny(`${e.title || ""} ${e.summary || ""}`, tokens)) {
          journalMatches.push({
            id: e.id,
            session: e.session,
            title: e.title,
            clockLabel: e.clockLabel || "",
            gmOnly: Boolean(e.gmOnly)
          });
        }
      });
    }

    const wikiMatches = [];
    if (window.SR5CampaignWiki && typeof window.SR5CampaignWiki.getNodes === "function") {
      const nodes = window.SR5CampaignWiki.getNodes() || [];
      nodes.forEach((n) => {
        if (matchesAny(`${n.title || ""} ${n.body || ""}`, tokens)) {
          wikiMatches.push({
            id: n.id,
            level: n.level,
            title: n.title,
            deadline: n.deadline || ""
          });
        }
      });
    }

    return { journal: journalMatches, wiki: wikiMatches };
  }

  function renderBacklinksBlock(primaryName, aliases) {
    const esc = window.escHtml || ((v) => String(v ?? ""));
    const bl = findBacklinks(primaryName, aliases);
    const total = bl.journal.length + bl.wiki.length;
    if (total === 0) {
      return `<div class="text-[11px] opacity-60">No Session Journal or Shadow Wiki backlinks detected yet.</div>`;
    }
    return `
      <div class="space-y-1.5 pt-2 border-t md-divider">
        <div class="text-[11px] font-bold uppercase tracking-wider opacity-75">Automatic Backlinks (${total})</div>
        <div class="flex flex-wrap gap-1.5">
          ${bl.journal.map((j) => `
            <button type="button" onclick="SR5GMOverwatch.setViewTab('group_overview','journal')" class="md-chip py-0 px-2 text-[11px]" style="height:22px;">
              Session #${esc(j.session)}: ${esc(j.title)}
            </button>
          `).join("")}
          ${bl.wiki.map((w) => `
            <button type="button" onclick="SR5CampaignWiki.selectNode('${esc(w.id)}'); SR5GMOverwatch.setViewTab('world_overview','wiki')" class="md-chip py-0 px-2 text-[11px]" style="height:22px;">
              [${esc(w.level)}] ${esc(w.title)}
            </button>
          `).join("")}
        </div>
      </div>
    `;
  }

  return { findBacklinks, renderBacklinksBlock };
})();
