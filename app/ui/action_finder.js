/**
 * SIXTH WORLD NEXUS UI - FAS 2B (2.6): CONTEXTUAL ACTION FINDER ("MY USABLE ACTIONS")
 * Inspekterar utrustade vapen, laddad ammunition, kampsporter, besvärjelser och cyberdeck
 * för att enbart visa handlingar karaktären faktiskt kan utföra just nu, med färdigräknad tärningspöl & Limit.
 * 100% offline (file:///), noll externa beroenden.
 */
window.SR5ActionFinder = (function() {
  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function getSkillRating(state, name) {
    const sk = state?.skills || {};
    if (typeof sk[name] === "number") return sk[name];
    const target = name.toLowerCase();
    for (const [k, v] of Object.entries(sk)) {
      if (k.toLowerCase() === target) {
        return typeof v === "object" ? Number(v?.rating || v?.rank || 0) : Number(v || 0);
      }
    }
    return 0;
  }

  /**
   * Returnerar filtrerad lista av aktuella användbara handlingar med live-pöl och Limit.
   */
  function getUsableActions(state, sheet) {
    const st = state || {};
    const sh = sheet || {};
    const attrs = sh.attrs || {};
    const derived = sh.derived || {};
    const limits = derived.limits || { Physical: 5, Mental: 5, Social: 5 };
    const weapons = Array.isArray(sh.computedWeapons) && sh.computedWeapons.length
      ? sh.computedWeapons
      : (Array.isArray(st.weapons) ? st.weapons : []);

    const actions = [];

    // 1. Allmänna försvars- och stridshandlingar (alltid tillgängliga)
    actions.push({
      id: "full_defense",
      category: "COMBAT",
      name: "Full Defense (-10 Init)",
      pool: Number(derived.fullDefensePool ?? ((attrs.REA?.total || 3) + (attrs.INT?.total || 3) + (attrs.WIL?.total || 3))),
      limit: null,
      detail: "Interrupt (-10 Init): Add WIL to all Defense tests until end of Combat Turn (SR5 p. 168)."
    });

    // 2. Vapenberoende handlingar (filtreras på ammunitionstyp och eldläge)
    const primaryW = weapons[0] || null;
    if (primaryW) {
      const basePool = Number(primaryW.dicePool || 0);
      const acc = Number(primaryW.accuracy || limits.Physical || 5);
      const mode = String(primaryW.mode || "").toUpperCase();
      const ammo = String(primaryW.ammoType || st.weapons?.[0]?.ammoType || "Regular").toLowerCase();
      const isRanged = String(primaryW.type || "").toLowerCase() !== "melee";

      actions.push({
        id: "vitals",
        category: "COMBAT",
        name: `Called Shot: Vitals (-4) [${primaryW.name}]`,
        pool: Math.max(0, basePool - 4),
        limit: acc,
        detail: "+2 DV on hit; stacks with loaded ammo AP (SR5 p. 195)."
      });

      if (isRanged && mode.includes("FA")) {
        actions.push({
          id: "suppressing_fire",
          category: "COMBAT",
          name: `Suppressing Fire (20 rds) [${primaryW.name}]`,
          pool: basePool,
          limit: acc,
          detail: "Complex Action: 10m cone; targets roll REA+EDG vs hits or take base DV (SR5 p. 179)."
        });
      }

      if (isRanged && (mode.includes("BF") || mode.includes("SA"))) {
        actions.push({
          id: "bullseye_burst",
          category: "COMBAT",
          name: `Bullseye Double-Tap (-4) [${primaryW.name}]`,
          pool: Math.max(0, basePool - 4),
          limit: acc,
          detail: "Fire 2-3 rounds into same point; multiply negative AP instead of defense penalty (R&G p. 111)."
        });
      }

      // Flechette-handling visas ENDAST om Flechette är laddat (döljs vid APDS/Regular etc.)
      if (isRanged && ammo.includes("flechette")) {
        actions.push({
          id: "flechette_spread",
          category: "COMBAT",
          name: `Flechette Choke / Wide Spread [${primaryW.name}]`,
          pool: basePool,
          limit: acc,
          detail: "Loaded Flechette: +2 DV, +5 AP, wide choke applies -1/-3 defense penalty to targets (SR5 p. 180)."
        });
      }
    }

    // 3. Kampsportshandlingar (endast om karaktären har inlärda tekniker)
    const styles = Array.isArray(st.martialArts) ? st.martialArts : [];
    const learnedTechs = styles.flatMap(m => Array.isArray(m?.techniques) ? m.techniques : []);
    if (learnedTechs.length > 0) {
      const unarmedPool = (attrs.AGI?.total || 3) + getSkillRating(st, "Unarmed Combat");
      actions.push({
        id: "martial_technique",
        category: "COMBAT",
        name: `Martial Technique (${learnedTechs[0]})`,
        pool: unarmedPool,
        limit: Number(limits.Physical || 5),
        detail: `Available from learned style(s): ${learnedTechs.slice(0, 3).join(", ")}.`
      });
    }

    // 4. Matrix-handlingar (ENDAST om cyberdeck finns utrustat)
    const decks = Array.isArray(st.cyberdecks) ? st.cyberdecks : (st.deck ? [st.deck] : []);
    if (decks.length > 0) {
      const deck = decks[0];
      const log = Number(attrs.LOG?.total || 3);
      const hack = getSkillRating(st, "Hacking");
      const cyber = getSkillRating(st, "Cybercombat");
      const sleaze = Number(deck.sleaze || deck.s || 4);
      const attack = Number(deck.attack || deck.a || 4);
      actions.push({
        id: "hack_on_the_fly",
        category: "MATRIX",
        name: "Hack on the Fly (Complex)",
        pool: log + hack,
        limit: sleaze,
        detail: "Hacking + LOG [Sleaze] vs INT + Firewall: Quietly place 1 Mark (SR5 p. 240)."
      });
      actions.push({
        id: "data_spike",
        category: "MATRIX",
        name: "Data Spike (Complex)",
        pool: log + cyber,
        limit: attack,
        detail: "Cybercombat + LOG [Attack] vs INT + Firewall: DV = Attack + net hits + 2/Mark (SR5 p. 239)."
      });
    }

    // 5. Magi-handlingar (ENDAST för Awakened med MAG > 0 och besvärjelser)
    const mag = Number(attrs.MAG?.total || 0);
    const spells = Array.isArray(st.spells) ? st.spells : [];
    if (mag > 0 && spells.length > 0) {
      const spellPool = mag + getSkillRating(st, "Spellcasting");
      actions.push({
        id: "reckless_spellcasting",
        category: "MAGIC",
        name: `Reckless Spellcasting (${spells[0].name || "Spell"})`,
        pool: spellPool,
        limit: mag,
        detail: "Cast as Simple Action instead of Complex (+3 Drain). SR5 p. 281."
      });
    }

    return actions;
  }

  function renderPanel(state, sheet) {
    const list = getUsableActions(state, sheet);
    if (!list.length) {
      return '<div class="md-body-sm p-3">No usable actions available for current character state.</div>';
    }
    return `
      <div class="space-y-2 text-xs mono">
        ${list.map(a => `
          <div class="md-card-inner p-3 flex items-start justify-between gap-3">
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="md-badge-secondary px-1.5 py-0.5 text-[10px] font-bold">${esc(a.category)}</span>
                <b class="text-sm">${esc(a.name)}</b>
              </div>
              <div class="md-body-sm mt-1">${esc(a.detail)}</div>
            </div>
            <div class="md-badge-primary px-2.5 py-1.5 text-right shrink-0">
              <div class="text-sm font-bold">${a.pool}d6</div>
              <div class="text-[10px] opacity-85">${a.limit !== null ? `Lim ${a.limit}` : "No Lim"}</div>
            </div>
          </div>
        `).join("")}
      </div>
    `;
  }

  return { getUsableActions, renderPanel };
})();
