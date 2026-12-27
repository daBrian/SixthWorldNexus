/**
 * SIXTH WORLD NEXUS UI - SKIVA 4.13: UNIVERSAL MARKDOWN (.md) EXPORTER
 * Formaterar Character Sheets, Mission Files, Target Dossiers, Shadow File Wiki och
 * Session Ledgers som ren Markdown för Obsidian, Notion och Discord (100 % offline).
 */
window.SR5MarkdownExporter = (function() {
  function downloadText(filename, text) {
    try {
      const blob = new Blob([String(text || "")], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (_) {}
  }

  function exportCharacterMarkdown(state, sheet) {
    const st = state || window.AppStore?.state || {};
    const sh = sheet || window.AppStore?.sheet || {};
    const attrs = sh.attrs || {};
    const d = sh.derived || {};
    const lines = [
      `# ${st.name || "Unnamed Runner"}`,
      "",
      `- **Metatype:** ${sh.metatypeName || st.metatype || "Human"}`,
      `- **Archetype / Talent:** ${sh.talentName || "Mundane"}`,
      `- **Essence:** ${window.fmtEssence ? window.fmtEssence(sh) : (typeof sh.essence === 'number' ? sh.essence.toFixed(2) : '?')}`,
      `- **Initiative:** ${d.initiative?.display || "--"}`,
      `- **Armor / Soak:** ${d.armor?.total ?? 0} / ${d.soakPool ?? 0}d6`,
      "",
      "## Attributes",
      "| BOD | AGI | REA | STR | WIL | LOG | INT | CHA | EDG |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
      `| ${["BOD", "AGI", "REA", "STR", "WIL", "LOG", "INT", "CHA", "EDG"].map((k) => attrs[k]?.total ?? st.attrs?.[k] ?? 0).join(" | ")} |`,
      ""
    ];

    const weapons = sh.computedWeapons || st.weapons || [];
    if (weapons.length) {
      lines.push("## Weapons");
      weapons.forEach((w) => {
        lines.push(`- **${w.name}** (DV ${w.dv || "--"}, AP ${w.ap ?? 0})`);
      });
      lines.push("");
    }

    const skills = sh.computedSkills || st.skills || [];
    if (skills.length) {
      lines.push("## Active Skills");
      skills.forEach((sk) => {
        lines.push(`- ${sk.name}: Rating ${sk.rating ?? 0}${sk.dicePool ? ` (${sk.dicePool}d6)` : ""}`);
      });
      lines.push("");
    }

    return lines.join("\n");
  }

  function exportMissionMarkdown(mission) {
    const m = mission || {};
    const lines = [
      `# ${m.title || "Untitled Mission"}`,
      "",
      `- **Johnson:** ${m.johnson || "Unknown"}`,
      `- **Status:** ${m.status || "Briefing"}`,
      `- **Base Payout:** ${Number(m.basePay || 0).toLocaleString()}¥`,
      "",
      m.summary || "",
      ""
    ];
    if (Array.isArray(m.objectives) && m.objectives.length) {
      lines.push("## Objectives");
      m.objectives.forEach((o) => {
        lines.push(`- [${o.status === "Completed" ? "x" : " "}] ${o.text}`);
      });
      lines.push("");
    }
    return lines.join("\n");
  }

  function exportWikiMarkdown(nodes) {
    const list = Array.isArray(nodes) ? nodes : (window.SR5CampaignWiki?.getNodes?.() || []);
    const lines = ["# Shadow File Wiki", ""];
    list.forEach((n) => {
      lines.push(`## [${n.level}] ${n.title}`);
      if (n.deadline) lines.push(`*Deadline: ${n.deadline}*`);
      lines.push("", n.body || "", "");
    });
    return lines.join("\n");
  }

  function exportLedgerMarkdown(ledger) {
    const l = ledger || window.SR5CampaignLedger?.getState?.() || {};
    const lines = [
      "# Group Fund & Session Ledger",
      "",
      `- **Group Fund:** ${Number(l.groupNuyen || 0).toLocaleString()}¥`,
      `- **Total Distributed Karma:** ${Number(l.totalDistributedKarma || 0)}`,
      ""
    ];
    (l.transactions || []).forEach((t) => {
      lines.push(`- \`${t.date || ""}\` **${t.type || "Tx"}**: ${t.note || ""} (${Number(t.nuyen || 0).toLocaleString()}¥)`);
    });
    return lines.join("\n");
  }

  function downloadCharacterMarkdown() {
    const st = window.AppStore?.state || {};
    const slug = String(st.name || "runner").replace(/[^a-z0-9_\-]+/gi, "_");
    downloadText(`${slug}.md`, exportCharacterMarkdown(st, window.AppStore?.sheet));
  }

  function downloadWikiMarkdown() {
    downloadText("SixthWorldNexus_ShadowWiki.md", exportWikiMarkdown());
  }

  function downloadLedgerMarkdown() {
    downloadText("SixthWorldNexus_Ledger.md", exportLedgerMarkdown());
  }

  return {
    exportCharacterMarkdown,
    exportMissionMarkdown,
    exportWikiMarkdown,
    exportLedgerMarkdown,
    downloadCharacterMarkdown,
    downloadWikiMarkdown,
    downloadLedgerMarkdown
  };
})();
