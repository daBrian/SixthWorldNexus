// @ts-check
/**
 * SIXTH WORLD NEXUS UI - v3.0 (3.1): MODULÄR PARAMETRISK CAD-VAPENGENERATOR
 * Bygger unika, kollisionsfria frästa CAD-siluetter (920x220) för samtliga icke-Hero-skjutvapen
 * genom att kombinera tillverkarspecifika och deterministiskt hashade delmoduler:
 *   Upper/Mantel × Grepp-textur × Varbygel × Pipmantel/Underlug × Magasin × Kolv × Stämplad modellkod.
 * Stöder äkta kolv-utbyte (<g data-swn-default-stock="true">) och avsågad pipa (<g data-swn-default-barrel="true">).
 * 100 % offline, noll externa beroenden.
 */
(/** @type {any} */ (window)).SR5SchematicModularWeapons = (function () {
  /**
   * Deterministisk 32-bit FNV-1a hash så samma vapennamn alltid ger exakt samma CAD-kombination.
   * @param {string} str
   * @returns {number}
   */
  function hashStr(str) {
    let h = 2166136261;
    const s = String(str || "").toLowerCase();
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /**
   * Skapar en kort, snygg CAD-modellkod ur vapennamnet (t.ex. "Browning Ultra-Power" -> "BRW-UP").
   * @param {string} name
   * @returns {string}
   */
  function makeModelCode(name) {
    const clean = String(name || "SWN-01").replace(/[^a-z0-9\s-]/gi, " ").trim();
    const parts = clean.split(/[\s-]+/).filter(Boolean);
    if (parts.length === 0) return "SWN-01";
    const numPart = parts.find((p) => /\d/.test(p));
    const p0 = parts[0].slice(0, 3).toUpperCase();
    if (numPart && numPart !== parts[0]) {
      return `${p0}-${numPart.slice(0, 4).toUpperCase()}`;
    }
    if (parts.length >= 2) {
      return `${p0}-${parts[1].slice(0, 2).toUpperCase()}${parts[2] ? parts[2][0].toUpperCase() : ""}`;
    }
    return parts[0].slice(0, 6).toUpperCase();
  }

  /**
   * Ritar ett litet Phillips (+)-skruvhuvud.
   * @param {number} cx
   * @param {number} cy
   * @param {string} stroke
   */
  function screw(cx, cy, stroke) {
    return `<g stroke="${stroke}" stroke-width="0.9" fill="#0d1118"><circle cx="${cx}" cy="${cy}" r="2.8" /><line x1="${cx - 1.5}" y1="${cy}" x2="${cx + 1.5}" y2="${cy}" /><line x1="${cx}" y1="${cy - 1.5}" x2="${cx}" y2="${cy + 1.5}" /></g>`;
  }

  /**
   * Ritar grepptextur inuti en greppanel.
   * @param {"crosshatch" | "grooved" | "stippled"} style
   * @param {number} x1
   * @param {number} y1
   * @param {number} x2
   * @param {number} y2
   * @param {string} panel
   * @param {string} outer
   */
  function renderGripTexture(style, x1, y1, x2, y2, panel, outer) {
    const h = y2 - y1;
    const rows = Math.max(3, Math.floor(h / 10));
    const lines = [];
    if (style === "grooved") {
      for (let i = 1; i < rows; i++) {
        const t = i / rows;
        const y = Math.round(y1 + t * h);
        const shift = Math.round(t * 10);
        lines.push(`<line x1="${x1 - shift + 3}" y1="${y}" x2="${x2 - shift - 3}" y2="${y}" stroke="${panel}" stroke-width="0.95" />`);
      }
      lines.push(screw(Math.round((x1 + x2) / 2), y1 + 6, outer));
      lines.push(screw(Math.round((x1 + x2) / 2) - 8, y2 - 6, outer));
    } else if (style === "stippled") {
      for (let i = 1; i < rows; i++) {
        const t = i / rows;
        const y = Math.round(y1 + t * h);
        const shift = Math.round(t * 10);
        for (let c = 0; c < 3; c++) {
          const x = Math.round(x1 - shift + 6 + c * ((x2 - x1 - 12) / 2));
          lines.push(`<circle cx="${x}" cy="${y}" r="1.1" fill="${panel}" />`);
        }
      }
    } else {
      // crosshatch
      for (let i = 1; i < rows; i++) {
        const t = i / rows;
        const y = Math.round(y1 + t * h);
        const shift = Math.round(t * 10);
        lines.push(`<line x1="${x1 - shift + 2}" y1="${y - 4}" x2="${x2 - shift - 2}" y2="${y + 4}" stroke="${panel}" stroke-width="0.85" />`);
        lines.push(`<line x1="${x2 - shift - 2}" y1="${y - 4}" x2="${x1 - shift + 2}" y2="${y + 4}" stroke="${panel}" stroke-width="0.85" />`);
      }
      lines.push(screw(Math.round((x1 + x2) / 2), y1 + 6, outer));
      lines.push(screw(Math.round((x1 + x2) / 2) - 8, y2 - 6, outer));
    }
    return lines.join("");
  }

  /**
   * Modulär PISTOL-familj (Holdout, Light Pistol, Heavy Pistol, Machine Pistol, Taser).
   * Följer exakt referensstilen (Ares / Colt 2066 / Browning / Krime / Mitsuhama / HK + MIX-kombinationer).
   * @param {string} name
   * @param {string} chassisKey
   * @param {string} mfrKey
   * @param {{ fill1: string, fill2: string, outer: string, panel: string, accent: string, teal: string }} p
   */
  function renderModularPistol(name, chassisKey, mfrKey, p) {
    const h = hashStr(name);
    const code = makeModelCode(name);
    const isCompact = chassisKey === "holdout" || chassisKey === "taser";
    const isMP = chassisKey === "machine_pistol";
    const isTaser = chassisKey === "taser";

    // Längd på mantel beroende på vapenklass
    const xLeft = isCompact ? 378 : 344;
    const xRight = isCompact ? 560 : (isMP ? 626 : 604);
    const gripBottom = isCompact ? 160 : 176;

    // Välj designfamilj (primärt tillverkare, sekundärt hash för variation bland generic)
    const upperStyles = ["ares", "classic", "browning", "krime", "mitsuhama", "hk_sk"];
    let upper = upperStyles[h % upperStyles.length];
    if (mfrKey === "ares") upper = "ares";
    else if (mfrKey === "classic") upper = (h % 2 === 0) ? "classic" : "browning";
    else if (mfrKey === "krime") upper = "krime";
    else if (mfrKey === "monoblock" || mfrKey === "organic_tech") upper = "mitsuhama";
    else if (mfrKey === "hk_sk" || mfrKey === "sleek" || mfrKey === "cyber_tech") upper = "hk_sk";

    /** @type {Array<"crosshatch" | "grooved" | "stippled">} */
    const gripStyles = ["crosshatch", "grooved", "stippled"];
    const gripStyle = upper === "mitsuhama" ? "stippled" : (upper === "ares" ? "grooved" : gripStyles[(h >>> 3) % 3]);
    const guardStyle = (upper === "ares" || upper === "krime" || isMP) ? "angular" : "curved";

    // === 1. ÖVRE MANTEL / SLIDE ===
    let upperSvg = "";
    const topY = 76;
    if (upper === "krime") {
      // Krime: kraftig nitad låda + 3 orange snedstreck + tjock pipmantel med 3 cirkulära portar
      const midX = xRight - 84;
      upperSvg = `
        <path d="M ${xLeft} ${topY} L ${xLeft + 26} ${topY - 6} L ${xLeft + 92} ${topY - 6} L ${xLeft + 102} ${topY} L ${midX} ${topY} L ${midX} ${topY + 6} L ${xRight} ${topY + 6} L ${xRight} ${topY + 24} L ${midX} ${topY + 24} L ${midX} ${topY + 32} L ${xLeft + 8} ${topY + 32} L ${xLeft} ${topY + 24} Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
        <rect x="${xLeft + 12}" y="${topY + 6}" width="54" height="20" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.1" />
        <rect x="${xLeft + 74}" y="${topY + 8}" width="38" height="14" fill="#0d1118" stroke="${p.outer}" stroke-width="1.1" />
        <g fill="${p.accent}">
          <polygon points="${midX - 30},${topY + 8} ${midX - 24},${topY + 8} ${midX - 28},${topY + 24} ${midX - 34},${topY + 24}" />
          <polygon points="${midX - 20},${topY + 8} ${midX - 14},${topY + 8} ${midX - 18},${topY + 24} ${midX - 24},${topY + 24}" />
          <polygon points="${midX - 10},${topY + 8} ${midX - 4},${topY + 8} ${midX - 8},${topY + 24} ${midX - 14},${topY + 24}" />
        </g>
        <circle cx="${midX + 20}" cy="${topY + 15}" r="4.5" fill="#0d1118" stroke="${p.outer}" stroke-width="1.2" />
        <circle cx="${midX + 42}" cy="${topY + 15}" r="4.5" fill="#0d1118" stroke="${p.outer}" stroke-width="1.2" />
        <circle cx="${midX + 64}" cy="${topY + 15}" r="4.5" fill="#0d1118" stroke="${p.outer}" stroke-width="1.2" />
        <circle cx="${xLeft + 18}" cy="${topY + 11}" r="1.6" fill="${p.outer}" /><circle cx="${xLeft + 60}" cy="${topY + 11}" r="1.6" fill="${p.outer}" />
        <circle cx="${xLeft + 18}" cy="${topY + 22}" r="1.6" fill="${p.outer}" /><circle cx="${xLeft + 60}" cy="${topY + 22}" r="1.6" fill="${p.outer}" />`;
    } else if (upper === "mitsuhama") {
      // Mitsuhama: strömlinjeformad rundad nos + cyan sensorbuss + orange öga
      upperSvg = `
        <path d="M ${xLeft + 16} ${topY} L ${xRight - 22} ${topY} Q ${xRight} ${topY} ${xRight} ${topY + 14} Q ${xRight} ${topY + 28} ${xRight - 22} ${topY + 28} L ${xLeft + 8} ${topY + 28} Q ${xLeft} ${topY + 14} ${xLeft + 16} ${topY} Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M ${xLeft + 20} ${topY + 5} L ${xRight - 24} ${topY + 5} Q ${xRight - 8} ${topY + 14} ${xRight - 24} ${topY + 23} L ${xLeft + 14} ${topY + 23} Z" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
        <polyline points="${xLeft + 14},${topY + 20} ${xLeft + 84},${topY + 20} ${xLeft + 96},${topY + 12} ${xRight - 32},${topY + 12}" fill="none" stroke="${p.teal}" stroke-width="1.3" />
        <polygon points="${xRight - 88},${topY + 6} ${xRight - 46},${topY + 6} ${xRight - 50},${topY + 15} ${xRight - 92},${topY + 15}" fill="#0d1118" stroke="${p.outer}" stroke-width="1.1" />
        <circle cx="${xRight - 16}" cy="${topY + 14}" r="5.5" fill="#0d1118" stroke="${p.outer}" stroke-width="1.2" />
        <circle cx="${xRight - 16}" cy="${topY + 14}" r="2.6" fill="${p.accent}" />
        <text x="${xLeft + 26}" y="${topY + 13}" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.2" font-weight="700">${code}</text>`;
    } else if (upper === "ares") {
      // Ares: dubbelfasad mantel, främre 4 parallelogram-ventiler, bakre räfflor, amber indikator & skruvar
      upperSvg = `
        <path d="M ${xLeft + 10} ${topY} L ${xLeft + 62} ${topY} L ${xLeft + 68} ${topY + 4} L ${xRight - 64} ${topY + 4} L ${xRight - 54} ${topY - 3} L ${xRight - 10} ${topY - 3} L ${xRight} ${topY + 6} L ${xRight} ${topY + 22} L ${xRight - 10} ${topY + 30} L ${xLeft + 8} ${topY + 30} L ${xLeft} ${topY + 22} L ${xLeft} ${topY + 10} Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M ${xLeft + 14} ${topY + 5} L ${xRight - 12} ${topY + 5} L ${xRight - 5} ${topY + 12} L ${xRight - 5} ${topY + 20} L ${xRight - 12} ${topY + 25} L ${xLeft + 10} ${topY + 25} Z" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
        <polygon points="${xLeft + 92},${topY + 7} ${xLeft + 142},${topY + 7} ${xLeft + 138},${topY + 16} ${xLeft + 88},${topY + 16}" fill="#0d1118" stroke="${p.outer}" stroke-width="1.1" />
        <text x="${xLeft + 98}" y="${topY + 24}" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.2" font-weight="700">${code}</text>
        <g stroke="${p.outer}" stroke-width="1.1">
          <line x1="${xLeft + 26}" y1="${topY + 8}" x2="${xLeft + 20}" y2="${topY + 22}" /><line x1="${xLeft + 34}" y1="${topY + 8}" x2="${xLeft + 28}" y2="${topY + 22}" />
          <line x1="${xLeft + 42}" y1="${topY + 8}" x2="${xLeft + 36}" y2="${topY + 22}" /><line x1="${xLeft + 50}" y1="${topY + 8}" x2="${xLeft + 44}" y2="${topY + 22}" />
        </g>
        <g fill="#0d1118" stroke="${p.outer}" stroke-width="1">
          <polygon points="${xRight - 52},${topY + 6} ${xRight - 46},${topY + 6} ${xRight - 49},${topY + 21} ${xRight - 55},${topY + 21}" />
          <polygon points="${xRight - 40},${topY + 6} ${xRight - 34},${topY + 6} ${xRight - 37},${topY + 21} ${xRight - 43},${topY + 21}" />
          <polygon points="${xRight - 28},${topY + 6} ${xRight - 22},${topY + 6} ${xRight - 25},${topY + 21} ${xRight - 31},${topY + 21}" />
        </g>
        <polygon points="${xRight - 96},${topY + 18} ${xRight - 66},${topY + 18} ${xRight - 70},${topY + 23} ${xRight - 100},${topY + 23}" fill="${p.accent}" />
        ${screw(xLeft + 12, topY + 15, p.outer)}${screw(xRight - 12, topY + 15, p.outer)}`;
    } else if (upper === "browning" || upper === "hk_sk") {
      // Browning // Laser (med upphöjd top-ribba!) / HK: fasad sport-/taktisk mantel med ventiler & amber markör
      const topRib = upper === "browning"
        ? `<polygon points="${xLeft + 52},${topY - 12} ${xRight - 58},${topY - 12} ${xRight - 52},${topY - 4} ${xLeft + 46},${topY - 4}" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.3" /><line x1="${xLeft + 76}" y1="${topY - 4}" x2="${xLeft + 76}" y2="${topY}" stroke="${p.outer}" stroke-width="1.6" /><line x1="${xRight - 82}" y1="${topY - 4}" x2="${xRight - 82}" y2="${topY}" stroke="${p.outer}" stroke-width="1.6" />`
        : `<line x1="${xLeft + 24}" y1="${topY}" x2="${xRight - 24}" y2="${topY}" stroke="${p.teal}" stroke-width="1.8" stroke-dasharray="5 3" />`;
      upperSvg = `
        ${topRib}
        <path d="M ${xLeft + 14} ${topY} L ${xRight - 14} ${topY} L ${xRight} ${topY + 10} L ${xRight} ${topY + 22} L ${xRight - 10} ${topY + 28} L ${xLeft + 6} ${topY + 28} L ${xLeft} ${topY + 18} Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
        <line x1="${xLeft + 6}" y1="${topY + 22}" x2="${xRight - 6}" y2="${topY + 22}" stroke="${p.outer}" stroke-width="1.1" />
        <polygon points="${xLeft + 92},${topY + 5} ${xLeft + 142},${topY + 5} ${xLeft + 138},${topY + 14} ${xLeft + 88},${topY + 14}" fill="#0d1118" stroke="${p.outer}" stroke-width="1.1" />
        <text x="${xLeft + 82}" y="${topY + 20}" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.2" font-weight="700">${code}</text>
        <g stroke="${p.outer}" stroke-width="1.1">
          <line x1="${xLeft + 24}" y1="${topY + 6}" x2="${xLeft + 18}" y2="${topY + 19}" /><line x1="${xLeft + 32}" y1="${topY + 6}" x2="${xLeft + 26}" y2="${topY + 19}" />
          <line x1="${xLeft + 40}" y1="${topY + 6}" x2="${xLeft + 34}" y2="${topY + 19}" /><line x1="${xLeft + 48}" y1="${topY + 6}" x2="${xLeft + 42}" y2="${topY + 19}" />
        </g>
        <polygon points="${xRight - 72},${topY + 14} ${xRight - 36},${topY + 14} ${xRight - 40},${topY + 19} ${xRight - 76},${topY + 19}" fill="${p.accent}" />
        ${screw(xLeft + 12, topY + 14, p.outer)}${screw(xRight - 14, topY + 14, p.outer)}`;
    } else {
      // Classic Colt 2066: rundad hane, 5 bakre räfflor, sikten & skruvhuvuden
      upperSvg = `
        <ellipse cx="${xLeft - 8}" cy="${topY + 8}" rx="7" ry="4.5" transform="rotate(28 ${xLeft - 8} ${topY + 8})" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.4" />
        <rect x="${xLeft + 10}" y="${topY - 5}" width="11" height="5" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.1" />
        <polygon points="${xRight - 18},${topY} ${xRight - 10},${topY - 5} ${xRight - 6},${topY}" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.1" />
        <path d="M ${xLeft} ${topY} L ${xRight - 6} ${topY} L ${xRight - 6} ${topY + 6} L ${xRight + 2} ${topY + 6} L ${xRight + 2} ${topY + 20} L ${xRight - 6} ${topY + 20} L ${xRight - 6} ${topY + 28} L ${xLeft} ${topY + 28} Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
        <line x1="${xLeft}" y1="${topY + 22}" x2="${xRight - 6}" y2="${topY + 22}" stroke="${p.outer}" stroke-width="1.2" />
        <polygon points="${xLeft + 94},${topY + 5} ${xLeft + 146},${topY + 5} ${xLeft + 140},${topY + 15} ${xLeft + 88},${topY + 15}" fill="#0d1118" stroke="${p.outer}" stroke-width="1.1" />
        <text x="${xRight - 66}" y="${topY + 19}" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.2" font-weight="700">${code}</text>
        <g stroke="${p.outer}" stroke-width="1.1">
          <line x1="${xLeft + 20}" y1="${topY + 5}" x2="${xLeft + 15}" y2="${topY + 19}" /><line x1="${xLeft + 28}" y1="${topY + 5}" x2="${xLeft + 23}" y2="${topY + 19}" />
          <line x1="${xLeft + 36}" y1="${topY + 5}" x2="${xLeft + 31}" y2="${topY + 19}" /><line x1="${xLeft + 44}" y1="${topY + 5}" x2="${xLeft + 39}" y2="${topY + 19}" />
          <line x1="${xLeft + 52}" y1="${topY + 5}" x2="${xLeft + 47}" y2="${topY + 19}" />
        </g>
        ${screw(xLeft + 9, topY + 15, p.outer)}${screw(xRight - 16, topY + 15, p.outer)}`;
    }

    // === 2. UNDRE RAM + GREPP + UNDERLUG ===
    const gx1 = xLeft + 28;
    const gx2 = gx1 + 52;
    const underLug = `
      <polygon points="${gx2 + 64},104 ${xRight - 14},104 ${xRight - 24},117 ${gx2 + 64},117" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.4" />
      <polygon points="${gx2 + 78},109 ${xRight - 34},109 ${xRight - 38},113 ${gx2 + 74},113" fill="${p.accent}" />`;
    const taserProngs = isTaser ? `
      <line x1="${xRight}" y1="86" x2="${xRight + 24}" y2="86" stroke="${p.teal}" stroke-width="2" />
      <line x1="${xRight}" y1="98" x2="${xRight + 24}" y2="98" stroke="${p.teal}" stroke-width="2" />
      <polyline points="${xRight + 12},82 ${xRight + 20},92 ${xRight + 12},102" fill="none" stroke="${p.accent}" stroke-width="1.3" />` : "";
    const mpMag = isMP ? `
      <path d="M ${gx2 + 44} 108 L ${gx2 + 74} 108 L ${gx2 + 64} 184 L ${gx2 + 34} 184 Z" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.6" />
      <line x1="${gx2 + 58}" y1="116" x2="${gx2 + 50}" y2="178" stroke="${p.panel}" stroke-width="1" />` : "";

    const guardSvg = guardStyle === "angular"
      ? `<path d="M ${gx2} 106 L ${gx2 + 64} 106 L ${gx2 + 54} 135 L ${gx2 - 4} 135" fill="none" stroke="${p.outer}" stroke-width="1.6" /><path d="M ${gx2 + 28} 106 L ${gx2 + 20} 120 L ${gx2 + 28} 128" fill="none" stroke="${p.outer}" stroke-width="1.4" />`
      : `<path d="M ${gx2} 106 L ${gx2 + 62} 106 Q ${gx2 + 58} 135 ${gx2 + 28} 136 L ${gx2 - 4} 136" fill="none" stroke="${p.outer}" stroke-width="1.6" /><path d="M ${gx2 + 26} 106 Q ${gx2 + 18} 118 ${gx2 + 26} 128" fill="none" stroke="${p.outer}" stroke-width="1.4" />`;

    const lowerSvg = `
      <path d="M ${xLeft} 104 Q ${gx1} 106 ${gx1} 114 L ${gx1 - 16} ${gripBottom} L ${gx2 - 14} ${gripBottom} L ${gx2} 106 L ${xRight - 14} 106 L ${xRight - 14} 104 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
      <polygon points="${gx1 + 4},114 ${gx2 - 14},114 ${gx2 - 26},${gripBottom - 6} ${gx1 - 8},${gripBottom - 6}" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
      ${renderGripTexture(gripStyle, gx1 + 4, 114, gx2 - 14, gripBottom - 6, p.panel, p.outer)}
      ${guardSvg}
      ${underLug}
      ${mpMag}
      ${taserProngs}`;

    const barrelX = isTaser ? xRight + 24 : xRight;
    return {
      svg: `<g data-swn-modular-weapon="${chassisKey}" data-swn-modular-style="${upper}">${lowerSvg}${upperSvg}</g>`,
      bounds: { left: xLeft, right: barrelX, top: topY - 4, bottom: isMP ? 184 : gripBottom },
      modAnchors: {
        barrel: [barrelX, topY + 14],
        top: [Math.round((xLeft + xRight) / 2), topY],
        under: [gx2 + 96, 117],
        side: [gx2 + 84, topY + 18],
        stock: [gx1 - 12, gripBottom - 6],
        stockMount: [gx1 - 12, gripBottom - 6],
        stockButt: [gx1 - 12, gripBottom - 6],
        grip: [gx1 + 12, Math.round((114 + gripBottom) / 2)],
        internal: [gx2 + 6, 106]
      }
    };
  }

  /**
   * Modulär LÅNGVAPEN-familj (SMG, Carbine, Assault Rifle, Sporting Rifle, Sniper, Shotgun, Bullpup).
   * @param {string} name
   * @param {string} chassisKey
   * @param {string} mfrKey
   * @param {string} ammoStr
   * @param {{ fill1: string, fill2: string, outer: string, panel: string, accent: string, teal: string }} p
   */
  function renderModularLongGun(name, chassisKey, mfrKey, ammoStr, p) {
    const h = hashStr(name);
    const code = makeModelCode(name);
    const isBullpup = chassisKey === "bullpup";
    const isSniper = chassisKey === "sniper";
    const isShotgun = chassisKey === "shotgun";
    const isSMG = chassisKey === "smg";
    const isCarbine = chassisKey === "carbine";
    const ammo = String(ammoStr || "").toLowerCase();

    const stylePool = ["ares", "hk_sk", "classic", "monoblock", "krime", "sleek"];
    let style = stylePool[h % stylePool.length];
    if (mfrKey === "ares") style = "ares";
    else if (mfrKey === "hk_sk") style = "hk_sk";
    else if (mfrKey === "sleek" || mfrKey === "cyber_tech") style = "sleek";
    else if (mfrKey === "classic") style = "classic";
    else if (mfrKey === "monoblock" || mfrKey === "organic_tech") style = "monoblock";
    else if (mfrKey === "krime") style = "krime";

    const recLeft = isBullpup ? 236 : (isSniper ? 278 : (isSMG ? 312 : 308));
    const recRight = isSMG ? 612 : (isCarbine ? 626 : (isShotgun ? 634 : (isBullpup ? 612 : 652)));
    const barrelEnd = isSniper ? 798 : (isSMG ? 664 : (isCarbine ? 690 : (isBullpup ? 698 : 748)));
    const stockLeft = isBullpup ? 236 : (isSniper ? 124 : (isSMG ? 216 : 168));
    const topY = isBullpup ? 78 : (style === "hk_sk" ? 72 : 84);

    // === 1. KOLV (<g data-swn-default-stock="true">) — 5 tydligt olika makrosiluetter ===
    let stockSvg = "";
    if (!isBullpup) {
      if (isSMG || style === "hk_sk") {
        // Skelettkolv med dubbla stänger
        stockSvg = `<g data-swn-default-stock="true">
          <rect x="${stockLeft}" y="88" width="16" height="38" rx="1" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.7" />
          <rect x="${stockLeft + 1}" y="90" width="4" height="34" fill="${p.accent}" />
          <line x1="${stockLeft + 16}" y1="94" x2="${recLeft}" y2="90" stroke="${p.outer}" stroke-width="2.2" />
          <line x1="${stockLeft + 16}" y1="118" x2="${recLeft}" y2="112" stroke="${p.outer}" stroke-width="2.2" />
        </g>`;
      } else if (isSniper || style === "sleek") {
        // Triangulär precisionskolv med kindstöd & utskärning
        stockSvg = `<g data-swn-default-stock="true">
          <path d="M ${stockLeft} 96 L ${recLeft} 88 L ${recLeft} 118 L ${stockLeft + 16} 146 L ${stockLeft} 146 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <rect x="${stockLeft + 34}" y="80" width="76" height="9" rx="2" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.3" />
          <polygon points="${stockLeft + 24},108 ${recLeft - 22},98 ${recLeft - 22},112 ${stockLeft + 24},132" fill="#0d1118" stroke="${p.panel}" stroke-width="1.1" />
          <rect x="${stockLeft + 2}" y="98" width="5" height="46" fill="${p.accent}" />
        </g>`;
      } else if (style === "monoblock") {
        // Svepande futuristisk monoblock-kolv med tumhål
        stockSvg = `<g data-swn-default-stock="true">
          <path d="M ${stockLeft} 94 Q ${stockLeft + 46} 84 ${recLeft} 88 L ${recLeft} 118 Q ${stockLeft + 62} 122 ${stockLeft + 10} 144 Q ${stockLeft} 130 ${stockLeft} 94 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <ellipse cx="${stockLeft + 54}" cy="112" rx="28" ry="10" fill="#0d1118" stroke="${p.teal}" stroke-width="1.2" />
        </g>`;
      } else if (style === "krime") {
        // Grov bultad stålramkolv
        stockSvg = `<g data-swn-default-stock="true">
          <path d="M ${stockLeft} 92 L ${recLeft} 88 L ${recLeft} 124 L ${stockLeft + 6} 142 L ${stockLeft} 138 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="2" stroke-linejoin="round" />
          <rect x="${stockLeft + 16}" y="102" width="${recLeft - stockLeft - 32}" height="18" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.2" />
          <circle cx="${stockLeft + 22}" cy="111" r="2" fill="${p.accent}" /><circle cx="${recLeft - 22}" cy="111" r="2" fill="${p.accent}" />
          <rect x="${stockLeft + 2}" y="94" width="6" height="42" fill="${p.accent}" />
        </g>`;
      } else {
        // Classic / Ares taktisk kolv med utskärning
        stockSvg = `<g data-swn-default-stock="true">
          <path d="M ${stockLeft} 100 L ${recLeft} 88 L ${recLeft} 118 L ${stockLeft + 8} 142 L ${stockLeft} 134 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <polygon points="${stockLeft + 18},107 ${recLeft - 18},98 ${recLeft - 18},112 ${stockLeft + 18},124" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <rect x="${stockLeft + 2}" y="102" width="5" height="36" fill="${p.accent}" />
        </g>`;
      }
    }

    // === 2. FÖRLÄNGD PIPA + MYNNINGSBROMS (<g data-swn-default-barrel="true">) ===
    let barrelSvg = "";
    if (style === "krime") {
      barrelSvg = `<g data-swn-default-barrel="true">
        <path d="M ${recRight} 92 L ${barrelEnd} 92 L ${barrelEnd} 108 L ${recRight} 108 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" />
        <circle cx="${recRight + 22}" cy="100" r="4" fill="#0d1118" stroke="${p.outer}" stroke-width="1.1" />
        <circle cx="${recRight + 42}" cy="100" r="4" fill="#0d1118" stroke="${p.outer}" stroke-width="1.1" />
      </g>`;
    } else if (isSniper) {
      barrelSvg = `<g data-swn-default-barrel="true">
        <path d="M ${recRight} 92 L ${barrelEnd - 30} 92 L ${barrelEnd - 24} 86 L ${barrelEnd} 86 L ${barrelEnd} 106 L ${barrelEnd - 24} 106 L ${barrelEnd - 30} 102 L ${recRight} 102 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
        <line x1="${barrelEnd - 18}" y1="87" x2="${barrelEnd - 18}" y2="105" stroke="${p.accent}" stroke-width="1.4" />
        <line x1="${barrelEnd - 9}" y1="87" x2="${barrelEnd - 9}" y2="105" stroke="${p.accent}" stroke-width="1.4" />
      </g>`;
    } else if (isShotgun) {
      barrelSvg = `<g data-swn-default-barrel="true">
        <path d="M ${recRight} 91 L ${barrelEnd} 92 L ${barrelEnd} 104 L ${barrelEnd - 44} 104 L ${barrelEnd - 44} 118 L ${recRight} 118 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
        <circle cx="${barrelEnd - 8}" cy="90" r="2.2" fill="${p.teal}" />
      </g>`;
    } else {
      barrelSvg = `<g data-swn-default-barrel="true">
        <path d="M ${recRight} 94 L ${barrelEnd - 18} 94 L ${barrelEnd - 14} 90 L ${barrelEnd} 90 L ${barrelEnd} 108 L ${barrelEnd - 14} 108 L ${barrelEnd - 18} 104 L ${recRight} 104 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
        <line x1="${barrelEnd - 9}" y1="91" x2="${barrelEnd - 9}" y2="107" stroke="${p.accent}" stroke-width="1.2" />
        <polygon points="${barrelEnd - 42},94 ${barrelEnd - 34},82 ${barrelEnd - 28},82 ${barrelEnd - 26},94" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.2" />
      </g>`;
    }

    // === 3. LÅDA / FRAMSTOCK / VENTILER ===
    const gripX = isBullpup ? 454 : (isSniper ? 362 : 394);
    const ventsX = recRight - 84;
    let ventsSvg = "";
    if (style === "krime") {
      ventsSvg = `<g fill="${p.accent}">
        <polygon points="${ventsX},94 ${ventsX + 6},94 ${ventsX + 2},110 ${ventsX - 4},110" />
        <polygon points="${ventsX + 12},94 ${ventsX + 18},94 ${ventsX + 14},110 ${ventsX + 8},110" />
        <polygon points="${ventsX + 24},94 ${ventsX + 30},94 ${ventsX + 26},110 ${ventsX + 20},110" />
      </g>`;
    } else if (style === "monoblock") {
      ventsSvg = `<polyline points="${recLeft + 24},108 ${ventsX - 18},108 ${ventsX - 6},98 ${recRight - 14},98" fill="none" stroke="${p.teal}" stroke-width="1.3" /><circle cx="${recRight - 16}" cy="98" r="3" fill="${p.accent}" />`;
    } else {
      ventsSvg = `<g fill="#0d1118" stroke="${p.outer}" stroke-width="1">
        <polygon points="${ventsX},94 ${ventsX + 6},94 ${ventsX + 3},109 ${ventsX - 3},109" />
        <polygon points="${ventsX + 14},94 ${ventsX + 20},94 ${ventsX + 17},109 ${ventsX + 11},109" />
        <polygon points="${ventsX + 28},94 ${ventsX + 34},94 ${ventsX + 31},109 ${ventsX + 25},109" />
        <polygon points="${ventsX + 42},94 ${ventsX + 48},94 ${ventsX + 45},109 ${ventsX + 39},109" />
      </g>`;
    }

    // === 4. MAGASIN / PUMP (styrt av ammo-typ & kategori) ===
    let magSvg = "";
    if (isShotgun) {
      magSvg = `<rect x="518" y="104" width="108" height="22" rx="3" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.4" />
        <g stroke="${p.panel}" stroke-width="1.1"><line x1="534" y1="106" x2="534" y2="124" /><line x1="550" y1="106" x2="550" y2="124" /><line x1="566" y1="106" x2="566" y2="124" /><line x1="582" y1="106" x2="582" y2="124" /><line x1="598" y1="106" x2="598" y2="124" /></g>`;
    } else if (ammo.includes("(d)")) {
      // Trummagasin!
      magSvg = `<circle cx="${isBullpup ? 316 : 482}" cy="144" r="26" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.7" /><circle cx="${isBullpup ? 316 : 482}" cy="144" r="10" fill="#0d1118" stroke="${p.accent}" stroke-width="1.3" />`;
    } else if (isSniper || ammo.includes("(belt)")) {
      magSvg = `<rect x="${gripX + 62}" y="118" width="52" height="36" rx="1" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.6" /><polygon points="${gripX + 72},126 ${gripX + 104},126 ${gripX + 100},131 ${gripX + 68},131" fill="${p.accent}" />`;
    } else if (isBullpup) {
      magSvg = `<path d="M 304 120 L 340 120 L 328 176 L 292 176 Z" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.6" /><line x1="316" y1="126" x2="308" y2="170" stroke="${p.panel}" stroke-width="1" />`;
    } else {
      magSvg = `<path d="M ${gripX + 66} 118 L ${gripX + 98} 118 Q ${gripX + 112} 150 ${gripX + 118} 176 L ${gripX + 86} 180 Q ${gripX + 76} 152 ${gripX + 66} 118 Z" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.6" /><line x1="${gripX + 82}" y1="124" x2="${gripX + 98}" y2="172" stroke="${p.panel}" stroke-width="1" />`;
    }

    const gripSvg = isShotgun
      ? `<path d="M 332 118 L 338 136 Q 362 140 384 134 L 390 118 Z" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.6" stroke-linejoin="round" /><path d="M 364 118 Q 356 127 362 133" fill="none" stroke="${p.accent}" stroke-width="1.4" />`
      : `<path d="M ${gripX} 118 L ${gripX + 30} 118 L ${gripX + 14} 166 L ${gripX - 16} 166 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
         <polygon points="${gripX - 2},124 ${gripX + 20},124 ${gripX + 8},160 ${gripX - 12},160" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
         ${renderGripTexture(style === "monoblock" ? "stippled" : "crosshatch", gripX - 2, 124, gripX + 20, 160, p.panel, p.outer)}
         <path d="M ${gripX + 24} 118 L ${gripX + 62} 118 L ${gripX + 56} 135 L ${gripX + 20} 135" fill="none" stroke="${p.outer}" stroke-width="1.5" />
         <path d="M ${gripX + 42} 118 Q ${gripX + 36} 126 40 130" fill="none" stroke="${p.accent}" stroke-width="1.3" />`.replace("40 130", `${gripX + 40} 130`);

    // Stil-specifik övre profil på lådan (så varje tillverkare har egen makrosiluett!)
    let upperProfileAddon = "";
    if (style === "hk_sk") {
      // G36 / HK hög integrerad bärbrygga
      upperProfileAddon = `<path d="M ${recLeft + 24} ${topY + 12} L ${recLeft + 42} ${topY} L ${recRight - 96} ${topY} L ${recRight - 78} ${topY + 12} Z" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.6" stroke-linejoin="round" /><polygon points="${recLeft + 52},${topY + 11} ${recLeft + 60},${topY + 4} ${recRight - 110},${topY + 4} ${recRight - 102},${topY + 11}" fill="#0d1118" stroke="${p.panel}" stroke-width="1" />`;
    } else if (style === "ares") {
      // Ares förhöjd taktisk frontskena + tung frontkrage
      upperProfileAddon = `<path d="M ${recLeft + 18} ${topY} L ${recRight - 36} ${topY} L ${recRight - 22} ${topY + 8} L ${recLeft + 18} ${topY + 8} Z" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.4" />`;
    } else if (style === "monoblock") {
      // Strömlinjeformad rundad framstockskåpa
      upperProfileAddon = `<path d="M ${recLeft + 16} ${topY} L ${recRight - 24} ${topY} Q ${recRight + 4} ${topY + 6} ${recRight + 4} ${topY + 20} L ${recLeft + 16} ${topY + 20} Z" fill="${p.fill2}" stroke="${p.teal}" stroke-width="1.3" />`;
    }

    const bodyTop = style === "hk_sk" ? topY + 12 : topY;
    const receiverSvg = `
      ${upperProfileAddon}
      <path d="M ${recLeft} ${bodyTop + 4} L ${recLeft + 22} ${bodyTop} L ${recRight - 84} ${bodyTop} L ${recRight - 70} ${bodyTop + 6} L ${recRight} ${bodyTop + 6} L ${recRight + 4} ${bodyTop + 12} L ${recRight + 4} ${bodyTop + 24} L ${recRight - 8} 118 L ${recLeft} 118 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
      <path d="M ${recLeft + 10} ${bodyTop + 8} L ${recLeft + 26} ${bodyTop + 5} L ${recRight - 86} ${bodyTop + 5} L ${recRight - 72} ${bodyTop + 11} L ${recRight - 6} ${bodyTop + 11} L ${recRight - 10} 112 L ${recLeft + 10} 112 Z" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
      <line x1="${recLeft + 28}" y1="${topY}" x2="${recRight - 14}" y2="${topY}" stroke="${p.teal}" stroke-width="1.8" stroke-dasharray="5 3" />
      <polygon points="${recLeft + 114},${bodyTop + 8} ${recLeft + 166},${bodyTop + 8} ${recLeft + 162},${bodyTop + 18} ${recLeft + 110},${bodyTop + 18}" fill="#0d1118" stroke="${p.outer}" stroke-width="1.1" />
      <text x="${recLeft + 22}" y="${bodyTop + 22}" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.5" font-weight="700">${code}</text>
      <polygon points="${recLeft + 174},${bodyTop + 20} ${recLeft + 206},${bodyTop + 20} ${recLeft + 202},${bodyTop + 25} ${recLeft + 170},${bodyTop + 25}" fill="${p.accent}" />
      ${ventsSvg}
      ${screw(recLeft + 16, bodyTop + 18, p.outer)}
      ${screw(ventsX - 16, bodyTop + 18, p.outer)}
      ${isBullpup ? `<rect x="${recLeft + 2}" y="${bodyTop + 6}" width="5" height="38" fill="${p.accent}" />` : ""}`;

    return {
      svg: `<g data-swn-modular-weapon="${chassisKey}" data-swn-modular-style="${style}">${stockSvg}${barrelSvg}${gripSvg}${magSvg}${receiverSvg}</g>`,
      bounds: { left: stockLeft, right: barrelEnd, top: topY, bottom: 180 },
      modAnchors: {
        barrel: [barrelEnd, 99],
        shortBarrel: [recRight + 4, 99],
        top: [Math.round((recLeft + recRight) / 2) - 24, topY],
        under: [ventsX + 16, isShotgun ? 126 : 118],
        side: [ventsX + 6, 102],
        stock: [stockLeft + 24, 114],
        stockMount: [recLeft, 104],
        stockButt: [stockLeft, 118],
        grip: [gripX + 4, 144],
        internal: [gripX + 40, 106]
      }
    };
  }

  /**
   * Renderar taktisk militär CAD för tunga kulsprutor (LMG / MMG / HMG / Minigun) & Assault Cannons.
   * @param {string} name
   * @param {string} chassisKey
   * @param {string} mfrKey
   * @param {string} ammoStr
   * @param {{ fill1: string, fill2: string, outer: string, panel: string, accent: string, teal: string }} p
   */
  function renderModularHeavyGun(name, chassisKey, mfrKey, ammoStr, p) {
    const nmLow = String(name || "").toLowerCase();
    const code = makeModelCode(name);
    const isCannon = chassisKey === "assault_cannon";
    const isRotary = /minigun|vindicator|rotary|gatling|vulcan/i.test(nmLow);
    const isHMG = /heavy\s+machine|hmg|browning|m2|steyr\s+mag|ruhrmetall|sf-20|ultimax/i.test(nmLow) || /100\(belt\)/i.test(String(ammoStr || ""));

    if (isRotary) {
      return {
        svg: `<g data-swn-modular-weapon="heavy" data-swn-modular-style="rotary">
          <!-- Motorsågshandtag (D-handle) + bakre greppblock -->
          <path d="M 332 82 L 348 56 L 486 56 L 502 82" fill="none" stroke="${p.outer}" stroke-width="2.4" stroke-linejoin="round" />
          <path d="M 206 84 L 258 84 L 258 130 L 206 130 L 194 118 L 194 96 Z" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.9" />
          <rect x="200" y="94" width="10" height="26" rx="2" fill="${p.accent}" />
          <!-- Elektriskt drivhus / växellåda -->
          <polygon points="258,76 502,76 520,90 520,124 502,138 258,138" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <rect x="274" y="88" width="218" height="38" rx="3" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <line x1="286" y1="76" x2="488" y2="76" stroke="${p.teal}" stroke-width="1.8" stroke-dasharray="6 3" />
          <!-- 6-pipigt roterande pipknippe + 3 klämringar -->
          <g stroke="${p.outer}" stroke-width="1.7">
            <line x1="520" y1="88" x2="778" y2="88" /><line x1="520" y1="98" x2="778" y2="98" />
            <line x1="520" y1="108" x2="778" y2="108" /><line x1="520" y1="118" x2="778" y2="118" />
            <line x1="520" y1="126" x2="778" y2="126" />
          </g>
          <rect x="582" y="83" width="12" height="48" rx="2" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.4" />
          <rect x="674" y="83" width="12" height="48" rx="2" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.4" />
          <rect x="754" y="83" width="16" height="48" rx="2" fill="${p.fill2}" stroke="${p.teal}" stroke-width="1.5" />
          <!-- Bandmatad ammolåda -->
          <rect x="332" y="138" width="118" height="40" rx="4" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.8" />
          <polygon points="348,148 432,148 426,155 342,155" fill="${p.accent}" />
          <text x="382" y="111" text-anchor="middle" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.8" font-weight="700">${code} // ROTARY</text>
        </g>`,
        bounds: { left: 194, right: 778, top: 56, bottom: 180 },
        modAnchors: { barrel: [778, 108], top: [418, 60], under: [568, 138], side: [506, 108], stock: [216, 108], stockMount: [258, 108], stockButt: [194, 108], grip: [336, 148], internal: [400, 108] }
      };
    }

    if (isCannon) {
      return {
        svg: `<g data-swn-modular-weapon="assault_cannon" data-swn-modular-style="${mfrKey || "classic"}">
          <!-- Hydraulisk rekylkolv -->
          <g data-swn-default-stock="true">
            <path d="M 134 90 L 274 84 L 274 124 L 182 142 L 134 142 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.9" stroke-linejoin="round" />
            <rect x="156" y="100" width="96" height="18" rx="2" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1.1" />
            <rect x="136" y="92" width="7" height="48" fill="${p.accent}" />
          </g>
          <!-- 25mm grovkanonpipa + kompakt 2-kammar mynningsbroms -->
          <g data-swn-default-barrel="true">
            <path d="M 596 87 L 748 87 L 752 84 L 792 84 L 792 104 L 752 104 L 748 101 L 596 101 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
            <line x1="762" y1="86" x2="762" y2="102" stroke="${p.accent}" stroke-width="1.4" />
            <line x1="776" y1="86" x2="776" y2="102" stroke="${p.accent}" stroke-width="1.4" />
            <rect x="596" y="104" width="96" height="14" rx="2" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1.2" />
          </g>
          <!-- Monolitisk kanonlåda + bärhandtag + boxmagasin -->
          <path d="M 274 78 L 596 78 L 604 86 L 604 118 L 596 124 L 382 124 L 364 172 L 330 172 L 346 124 L 274 124 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <rect x="290" y="86" width="298" height="30" rx="2" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <line x1="304" y1="78" x2="580" y2="78" stroke="${p.teal}" stroke-width="2" stroke-dasharray="6 3" />
          <polygon points="402,88 476,88 470,101 396,101" fill="#0d1118" stroke="${p.outer}" stroke-width="1.2" />
          <rect x="442" y="124" width="70" height="46" rx="2" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.8" />
          <polygon points="452,136 502,136 498,142 448,142" fill="${p.accent}" />
          <path d="M 374 124 L 430 124 L 422 146 L 368 146" fill="none" stroke="${p.outer}" stroke-width="1.6" />
          <text x="404" y="112" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.8" font-weight="700">${code} // CANNON</text>
        </g>`,
        bounds: { left: 134, right: 796, top: 74, bottom: 174 },
        modAnchors: { barrel: [796, 94], top: [446, 76], under: [564, 124], side: [534, 102], stock: [176, 114], stockMount: [274, 106], stockButt: [134, 116], grip: [350, 152], internal: [418, 108] }
      };
    }

    // Militär kulspruta (LMG / MMG / HMG) med perforerad kylmantel, patronband & infällt benstöd
    return {
      svg: `<g data-swn-modular-weapon="heavy" data-swn-modular-style="${mfrKey || "classic"}">
        <!-- Förstärkt kulsprutekolv med axelstöd -->
        <g data-swn-default-stock="true">
          <path d="M 152 92 L 284 86 L 284 122 L 194 140 L 152 140 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <polygon points="172,102 264,96 264,114 172,124" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <rect x="154" y="94" width="6" height="44" fill="${p.accent}" />
          ${isHMG ? `<path d="M 156 92 L 216 80 L 216 90" fill="none" stroke="${p.outer}" stroke-width="1.5" />` : ""}
        </g>
        <!-- Tung snabbbytespipa + perforerad kylmantel + flamdämpare -->
        <g data-swn-default-barrel="true">
          <path d="M 594 86 L 732 86 L 738 82 L 774 82 L 774 104 L 738 104 L 732 100 L 594 100 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.8" stroke-linejoin="round" />
          <!-- Gasrör + infällt bipod-ben längs undersidan -->
          <rect x="594" y="102" width="112" height="10" rx="2" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.3" />
          <line x1="744" y1="84" x2="744" y2="102" stroke="${p.accent}" stroke-width="1.3" />
          <line x1="756" y1="84" x2="756" y2="102" stroke="${p.accent}" stroke-width="1.3" />
          <line x1="766" y1="84" x2="766" y2="102" stroke="${p.accent}" stroke-width="1.3" />
        </g>
        <!-- Topp-bärhandtag för pipbyte -->
        <path d="M 464 78 L 474 64 L 568 64 L 578 78" fill="none" stroke="${p.outer}" stroke-width="1.9" />
        <!-- Bandmatad militär kulsprutelåda + perforerad framstock -->
        <path d="M 284 78 L 594 78 L 604 86 L 604 116 L 594 122 L 382 122 L 366 170 L 332 170 L 348 122 L 284 122 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.9" stroke-linejoin="round" />
        <rect x="298" y="86" width="290" height="28" rx="2" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
        <line x1="306" y1="78" x2="458" y2="78" stroke="${p.teal}" stroke-width="2" stroke-dasharray="5 3" />
        <!-- Perforerade kylportar på framstocken -->
        <g fill="#0d1118" stroke="${p.outer}" stroke-width="1">
          <circle cx="516" cy="100" r="4" /><circle cx="534" cy="100" r="4" />
          <circle cx="552" cy="100" r="4" /><circle cx="570" cy="100" r="4" />
        </g>
        <!-- Matarlucka + synligt mässingspatronband ned till 100-skotts ammolåda -->
        <polygon points="396,88 470,88 466,102 392,102" fill="#0d1118" stroke="${p.outer}" stroke-width="1.2" />
        <rect x="424" y="124" width="84" height="52" rx="3" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.8" />
        <g stroke="${p.accent}" stroke-width="2.2">
          <line x1="438" y1="104" x2="438" y2="124" stroke-dasharray="3 2" />
          <line x1="446" y1="104" x2="446" y2="124" stroke-dasharray="3 2" />
          <line x1="454" y1="104" x2="454" y2="124" stroke-dasharray="3 2" />
        </g>
        <polygon points="436,138 496,138 492,144 432,144" fill="${p.accent}" />
        <path d="M 374 122 L 420 122 L 412 144 L 368 144" fill="none" stroke="${p.outer}" stroke-width="1.6" />
        <text x="312" y="106" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.8" font-weight="700">${code}</text>
      </g>`,
      bounds: { left: 152, right: 774, top: 64, bottom: 178 },
      modAnchors: {
        barrel: [774, 93],
        shortBarrel: [604, 93],
        top: [396, 78],
        under: [554, 118],
        side: [544, 100],
        stock: [192, 114],
        stockMount: [284, 104],
        stockButt: [152, 116],
        grip: [350, 150],
        internal: [420, 106]
      }
    };
  }

  /**
   * Renderar futuristisk riktad-energi CAD för laservapen (Pistol/Carbine, MP Laser & Heavy Archon).
   * @param {string} name
   * @param {string} mfrKey
   * @param {{ fill1: string, fill2: string, outer: string, panel: string, accent: string, teal: string }} p
   */
  function renderModularLaser(name, mfrKey, p) {
    const nmLow = String(name || "").toLowerCase();
    const code = makeModelCode(name);
    const isPistol = /redline|armatus/i.test(nmLow);
    const isHeavy = /archon|heavy/i.test(nmLow);

    if (isPistol) {
      return {
        svg: `<g data-swn-modular-weapon="laser_pistol" data-swn-modular-style="${mfrKey || "ares"}">
          <!-- Strömlinjeformat laserpistol-chassi med kylflänsar & fokuseringslins -->
          <path d="M 342 82 L 408 74 L 584 74 L 614 82 L 614 106 L 584 114 L 424 114 L 410 174 L 356 174 L 376 116 L 342 110 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <!-- Kylflänsar (Heat-Sink Fins) längst fram -->
          <g stroke="${p.teal}" stroke-width="1.4">
            <line x1="518" y1="78" x2="518" y2="108" /><line x1="530" y1="78" x2="530" y2="108" />
            <line x1="542" y1="78" x2="542" y2="108" /><line x1="554" y1="78" x2="554" y2="108" />
            <line x1="566" y1="78" x2="566" y2="108" />
          </g>
          <!-- Energicell-fönster + emitterlins + riktstråle -->
          <rect x="424" y="84" width="76" height="18" rx="3" fill="${p.fill2}" stroke="${p.teal}" stroke-width="1.4" />
          <line x1="434" y1="93" x2="490" y2="93" stroke="${p.accent}" stroke-width="2" stroke-dasharray="10 4" />
          <polygon points="614,82 634,86 634,102 614,106" fill="${p.fill2}" stroke="${p.teal}" stroke-width="1.6" />
          <line x1="636" y1="94" x2="676" y2="94" stroke="${p.teal}" stroke-width="1.5" stroke-dasharray="8 4" opacity="0.85" />
          <!-- Extern kraftport i greppets botten + varbygel -->
          <path d="M 424 114 L 484 114 L 476 138 L 418 138" fill="none" stroke="${p.outer}" stroke-width="1.6" />
          <circle cx="384" cy="166" r="4" fill="#0d1118" stroke="${p.teal}" stroke-width="1.3" />
          <text x="462" y="111" text-anchor="middle" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.5" font-weight="700">${code} // LASER</text>
        </g>`,
        bounds: { left: 342, right: 642, top: 74, bottom: 176 },
        modAnchors: { barrel: [634, 94], top: [484, 74], under: [544, 114], side: [516, 94], stock: [364, 168], stockMount: [364, 168], stockButt: [364, 168], grip: [390, 146], internal: [448, 102] }
      };
    }

    // Man-Portable Laser Rifle / Heavy MP Laser (Lancer / Repeating / Archon)
    const xL = isHeavy ? 172 : 204;
    const xR = isHeavy ? 758 : 736;
    return {
      svg: `<g data-swn-modular-weapon="laser_rifle" data-swn-modular-style="${mfrKey || "ares"}">
        <!-- Futuristisk kraftkolv med extern strömkabel-anslutning -->
        <g data-swn-default-stock="true">
          <path d="M ${xL} 92 L 314 84 L 314 122 L ${xL + 26} 140 L ${xL} 138 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <rect x="${xL + 24}" y="100" width="${276 - xL}" height="18" rx="3" fill="${p.fill2}" stroke="${p.teal}" stroke-width="1.2" />
          <path d="M ${xL + 16} 138 C ${xL + 16} 166, ${xL + 68} 166, ${xL + 84} 132" fill="none" stroke="${p.teal}" stroke-width="2" stroke-dasharray="6 3" />
        </g>
        <!-- Huvudchassi + dubbla kryo-kylflänsar + fokuseringstub -->
        <path d="M 314 78 L 626 78 L 636 86 L 636 118 L 626 124 L 404 124 L 388 168 L 354 168 L 370 124 L 314 124 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.9" stroke-linejoin="round" />
        <line x1="334" y1="78" x2="612" y2="78" stroke="${p.teal}" stroke-width="2" stroke-dasharray="6 3" />
        <!-- Dubbla kondensator-kraftceller -->
        <rect x="444" y="124" width="38" height="44" rx="4" fill="${p.fill2}" stroke="${p.teal}" stroke-width="1.6" />
        <rect x="488" y="124" width="38" height="44" rx="4" fill="${p.fill2}" stroke="${p.teal}" stroke-width="1.6" />
        <line x1="454" y1="138" x2="472" y2="138" stroke="${p.accent}" stroke-width="1.6" />
        <line x1="498" y1="138" x2="516" y2="138" stroke="${p.accent}" stroke-width="1.6" />
        <!-- Emitter-pipa med kylflänsar & optisk fokuseringshuv -->
        <g data-swn-default-barrel="true">
          <rect x="636" y="${isHeavy ? 80 : 84}" width="${xR - 664}" height="${isHeavy ? 34 : 26}" rx="3" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.9" />
          <g stroke="${p.teal}" stroke-width="1.5">
            <line x1="654" y1="${isHeavy ? 82 : 86}" x2="654" y2="${isHeavy ? 112 : 108}" />
            <line x1="668" y1="${isHeavy ? 82 : 86}" x2="668" y2="${isHeavy ? 112 : 108}" />
            <line x1="682" y1="${isHeavy ? 82 : 86}" x2="682" y2="${isHeavy ? 112 : 108}" />
            <line x1="696" y1="${isHeavy ? 82 : 86}" x2="696" y2="${isHeavy ? 112 : 108}" />
          </g>
          <polygon points="${xR - 28},${isHeavy ? 78 : 82} ${xR},${isHeavy ? 84 : 88} ${xR},${isHeavy ? 110 : 106} ${xR - 28},${isHeavy ? 116 : 112}" fill="${p.fill2}" stroke="${p.teal}" stroke-width="1.7" />
          <line x1="${xR + 2}" y1="97" x2="${xR + 36}" y2="97" stroke="${p.teal}" stroke-width="1.6" stroke-dasharray="10 4" opacity="0.85" />
        </g>
        <!-- Plasmarör / energikanal längs lådan -->
        <rect x="336" y="90" width="266" height="22" rx="3" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1.1" />
        <line x1="354" y1="101" x2="588" y2="101" stroke="${p.teal}" stroke-width="1.8" stroke-dasharray="14 5" />
        <text x="468" y="118" text-anchor="middle" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.8" font-weight="700">${code} // ${isHeavy ? "HEAVY LASER" : "MP LASER"}</text>
      </g>`,
      bounds: { left: xL, right: xR, top: 76, bottom: 172 },
      modAnchors: { barrel: [xR, 97], top: [460, 78], under: [564, 124], side: [554, 101], stock: [xL + 28, 114], stockMount: [314, 106], stockButt: [xL, 116], grip: [374, 148], internal: [436, 106] }
    };
  }

  /**
   * Renderar klassiskt jakt-/sportgevär (Sporting Rifles: Monte Carlo-kolv, ingen pistolkolv,
   * infällt magasin, slutstyckeshandtag eller bygelrepeter-loop).
   * @param {string} name
   * @param {string} mfrKey
   * @param {{ fill1: string, fill2: string, outer: string, panel: string, accent: string, teal: string }} p
   */
  function renderModularSportingRifle(name, mfrKey, p) {
    const nmLow = String(name || "").toLowerCase();
    const code = makeModelCode(name);
    const isLever = /winchester|marlin|lever|henry|cowboy|2066/i.test(nmLow);

    return {
      svg: `<g data-swn-modular-weapon="sporting_rifle" data-swn-modular-style="${mfrKey || "classic"}">
        <!-- Monte Carlo jaktkolv med höjt kindstöd & svängd kolvhals (ingen separat pistolkolv) -->
        <g data-swn-default-stock="true">
          <path d="M 142 104 L 222 94 L 284 96 Q 326 96 346 106 L 346 120 Q 320 116 286 126 L 148 148 L 142 142 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.9" stroke-linejoin="round" />
          <path d="M 176 106 L 266 102 L 264 114 L 176 122 Z" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
          <rect x="142" y="106" width="6" height="38" fill="${p.accent}" />
        </g>
        <!-- Smäcker jaktframstock & låda (infällt magasin, inget bananmagasin!) -->
        <path d="M 346 92 L 392 86 L 496 86 L 506 94 L 636 96 L 642 104 L 636 112 L 496 116 L 386 118 L 346 120 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.9" stroke-linejoin="round" />
        <path d="M 504 98 L 630 100 L 630 109 L 504 111 Z" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1" />
        <line x1="398" y1="86" x2="492" y2="86" stroke="${p.teal}" stroke-width="1.6" stroke-dasharray="5 3" />
        <!-- Utkastarport + slutstyckeshandtag (Bolt) ELLER bygelrepeter-loop (Lever) -->
        <polygon points="418,88 474,88 470,98 414,98" fill="#0d1118" stroke="${p.outer}" stroke-width="1.2" />
        ${isLever
          ? `<path d="M 358 118 L 368 138 Q 396 142 424 134 L 430 118 Z" fill="${p.fill2}" stroke="${p.accent}" stroke-width="1.8" stroke-linejoin="round" />`
          : `<path d="M 412 96 L 404 108 L 412 112" fill="none" stroke="${p.accent}" stroke-width="2" stroke-linecap="round" /><circle cx="412" cy="112" r="3.5" fill="${p.accent}" /><path d="M 360 118 L 366 134 Q 388 138 408 132 L 414 118" fill="none" stroke="${p.outer}" stroke-width="1.6" />`}
        <path d="M 388 118 Q 382 126 387 131" fill="none" stroke="${p.accent}" stroke-width="1.3" />
        <!-- Lång friliggande jaktpipa + korn -->
        <g data-swn-default-barrel="true">
          <path d="M 636 90 L 788 92 L 788 100 L 636 102 Z" fill="${p.fill1}" stroke="${p.outer}" stroke-width="1.7" />
          ${isLever ? `<rect x="636" y="102" width="136" height="6" rx="1" fill="${p.fill2}" stroke="${p.panel}" stroke-width="1.2" />` : ""}
          <polygon points="768,92 776,82 782,92" fill="${p.fill2}" stroke="${p.outer}" stroke-width="1.2" />
        </g>
        <text x="556" y="108" text-anchor="middle" fill="${p.panel}" font-family="JetBrains Mono, monospace" font-size="6.8" font-weight="700">${code} // SPORT</text>
      </g>`,
      bounds: { left: 142, right: 788, top: 82, bottom: 148 },
      modAnchors: { barrel: [788, 96], shortBarrel: [642, 96], top: [446, 86], under: [568, 114], side: [554, 102], stock: [192, 116], stockMount: [346, 108], stockButt: [142, 122], grip: [332, 114], internal: [446, 104] }
    };
  }

  /**
   * Huvudingång: genererar modulär vapen-SVG om chassinyckeln ingår i modulär motor.
   * @param {string} name
   * @param {string} chassisKey
   * @param {string} mfrKey
   * @param {{ fill1: string, fill2: string, outer: string, panel: string, accent: string, teal: string }} palette
   * @param {{ ammo?: string, category?: string }} [extra]
   */
  function renderModularWeapon(name, chassisKey, mfrKey, palette, extra) {
    const catLow = String(extra?.category || "").toLowerCase();
    if (catLow.includes("laser") || /\blaser\b/i.test(String(name || ""))) {
      return renderModularLaser(name, mfrKey, palette);
    }
    if (catLow.includes("sporting")) {
      return renderModularSportingRifle(name, mfrKey, palette);
    }
    if (["pistol", "holdout", "machine_pistol", "taser"].includes(chassisKey)) {
      return renderModularPistol(name, chassisKey, mfrKey, palette);
    }
    if (["smg", "carbine", "bullpup", "rifle", "shotgun", "sniper"].includes(chassisKey)) {
      return renderModularLongGun(name, chassisKey, mfrKey, extra?.ammo || "", palette);
    }
    if (["heavy", "assault_cannon"].includes(chassisKey)) {
      return renderModularHeavyGun(name, chassisKey, mfrKey, extra?.ammo || "", palette);
    }
    return null;
  }

  return {
    hashStr,
    makeModelCode,
    renderModularWeapon
  };
})();
