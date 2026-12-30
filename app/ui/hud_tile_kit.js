// @ts-check
/**
 * SIXTH WORLD NEXUS UI — SHARED 2D HUD TILE KIT (window.SR5HudTileKit)
 * Delad källa för Rig-inspirerade 2D-mönster (högkontrast-rutor, semantiska kortkoder,
 * segmenterade kapslar & skarpa 24x24-ikoner) för Play Sheet, Workshop och GM Mode.
 * 100 % offline, noll externa beroenden, ren presentation utan schema- eller länkningsändringar.
 */
(/** @type {any} */ (window)).SR5HudTileKit = (function () {
  function esc(s) {
    return ((/** @type {any} */ (window)).escHtml || ((v) => String(v ?? "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")))(s);
  }

  const SHORT_CODES = [
    [/cybereye|ocular/i, "EYE"], [/cyberear/i, "EAR"], [/datajack/i, "DJ"], [/control\s+rig/i, "RIG"],
    [/cyberdeck/i, "DCK"], [/commlink/i, "COM"], [/rigger\s+command|\brcc\b/i, "RCC"],
    [/goggles/i, "GOG"], [/glasses|shades/i, "GLS"], [/contacts/i, "CNT"], [/earbuds/i, "BUD"],
    [/medkit/i, "MED"], [/armor\s+jacket/i, "JKT"], [/full\s+body/i, "FBA"], [/helmet|mask/i, "HLM"],
    [/shield/i, "SHD"], [/baby\s+monitor/i, "BMN"], [/exploit/i, "EXP"], [/stealth/i, "STL"],
    [/armor/i, "ARM"], [/biofeedback/i, "BIO"], [/fork/i, "FRK"], [/toolbox/i, "TBX"],
    [/signal\s+scrub/i, "SCR"], [/encryption/i, "ENC"], [/shell/i, "SHL"], [/sneak/i, "SNK"],
    [/mugger/i, "MUG"], [/hammer/i, "HMR"], [/decryption/i, "DEC"], [/configurator/i, "CFG"],
    [/wrapper/i, "WRP"], [/agent/i, "AGT"], [/virtual\s+machine/i, "VM"]
  ];

  function getShortCode(name) {
    const raw = String(name || "").trim();
    if (!raw) return "";
    for (const [rx, code] of SHORT_CODES) {
      if (rx.test(raw)) return code;
    }
    const clean = raw
      .replace(/\([^)]*\)/g, " ")
      .replace(/^(cyber[- ]?|obvious\s+|synthetic\s+|tactical\s+|ares\s+|renraku\s+|hk\s+)/i, "")
      .replace(/[^a-z0-9\s-]/gi, " ")
      .trim();
    if (!clean) return "";
    const parts = clean.split(/[\s-]+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0] + (parts[2] ? parts[2][0] : "")).toUpperCase().slice(0, 3);
    return parts[0].slice(0, 3).toUpperCase();
  }

  function renderProgramIcon(name) {
    const nm = String(name || "").toLowerCase();
    let paths = `<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 9h6v6H9zM9 2v2M15 2v2M9 20v2M15 20v2M2 9h2M2 15h2M20 9h2M20 15h2"/>`;
    if (/baby\s*monitor|browse|track|search|signal/i.test(nm)) {
      paths = `<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="3"/>`;
    } else if (/armor|shell|guard|defuse|encrypt|biofeedback\s+filter/i.test(nm)) {
      paths = `<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>`;
    } else if (/exploit|hammer|mugger|biofeedback|blackout|lockdown|demolition/i.test(nm)) {
      paths = `<polygon points="13,2 4,14 11,14 10,22 20,10 13,10"/>`;
    } else if (/stealth|sneak|wrapper|smoke|veil|cloak/i.test(nm)) {
      paths = `<path d="M4 12a8 8 0 0 1 16 0"/><path d="M2 17c3-2 6-3 10-3s7 1 10 3"/><circle cx="12" cy="10" r="2.2"/>`;
    } else if (/fork|virtual\s+machine|agent|configurator|toolbox/i.test(nm)) {
      paths = `<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M6 8.5v2.5c0 1.5 1.5 2.5 6 2.5s6-1 6-2.5V8.5M12 13.5v2"/>`;
    }
    return `<svg class="swn-hud-tile-icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  }

  function renderCountermeasureIcon(cm) {
    const hay = `${cm?.label || ""} ${cm?.detail || ""} ${cm?.plane || ""}`.toLowerCase();
    let paths = `<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>`;
    if (/maglock|door|lock|seal|shutter|blast/i.test(hay)) {
      paths = `<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><circle cx="12" cy="16" r="1.5"/>`;
    } else if (/turret|gun|drone|sentry|weapon/i.test(hay)) {
      paths = `<circle cx="12" cy="12" r="6"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><circle cx="12" cy="12" r="2"/>`;
    } else if (/camera|sensor|motion|mad|scanner/i.test(hay)) {
      paths = `<path d="M3 8h12l4 3-4 3H3z"/><circle cx="8" cy="11" r="1.8"/><path d="M7 14v5h5"/>`;
    } else if (/gas|vent|neuro|toxin|smoke/i.test(hay)) {
      paths = `<path d="M4 15h16M6 19h12M7 11c0-2 2-3 2-5M12 11c0-2 2-3 2-5M17 11c0-2 2-3 2-5"/>`;
    } else if (cm?.plane === "astral" || /ward|mana|spirit|astral|lodge|fab|watcher/i.test(hay)) {
      paths = `<polygon points="12,2 19,12 12,22 5,12"/><circle cx="12" cy="12" r="2.8"/>`;
    } else if (cm?.plane === "matrix" || /ic\b|host|matrix|jammer|noise|spider|deck/i.test(hay)) {
      paths = `<polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v6.5M20 16.5l-5.5-3.2M4 16.5l5.5-3.2"/>`;
    }
    return `<svg class="swn-hud-tile-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  }

  function renderCadThumb(type, item, uid, mods) {
    const S = (/** @type {any} */ (window)).SR5Schematics;
    if (!S || typeof S.renderCompositeSvg !== "function") return "";
    try {
      const res = S.renderCompositeSvg(type, item || {}, {
        compact: true,
        showGrid: false,
        installedMods: Array.isArray(mods) ? mods : [],
        schematicStyle: item?.schematicStyle || {},
        uid: uid || `tk_${type}`
      });
      if (!res?.svg) return "";
      return `<span class="swn-hud-cad-thumb" aria-hidden="true">${res.svg}</span>`;
    } catch (_) {
      return "";
    }
  }

  function getStylesHtml() {
    return `<style id="swn-hud-tile-kit-styles">
      .swn-hud-capsule {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 2px;
        padding: 3px;
        border-radius: 6px;
        background: rgba(12, 16, 24, 0.85);
        border: 1px solid rgba(122, 212, 230, 0.24);
      }
      .swn-hud-capsule-btn {
        border: 1px solid transparent;
        background: transparent;
        color: var(--md-on-surface-variant);
        font-family: 'JetBrains Mono', monospace;
        font-size: 11px;
        font-weight: 600;
        padding: 4px 10px;
        border-radius: 4px;
        cursor: pointer;
        transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
      }
      .swn-hud-capsule-btn:hover { color: #d6f4fb; background: rgba(122, 212, 230, 0.08); }
      .swn-hud-capsule-btn.is-active {
        background: var(--md-primary);
        color: var(--md-on-primary);
        border-color: var(--md-primary);
      }
      .swn-hud-tile {
        position: relative;
        background-color: #0e141e;
        border: 1px solid rgba(122, 212, 230, 0.34);
        border-radius: 4px;
        color: #d6f4fb;
        box-shadow: inset 0 0 10px rgba(122, 212, 230, 0.07);
        background-repeat: no-repeat;
        background-size: 6px 6px;
        background-image:
          linear-gradient(to right, var(--md-primary) 2px, transparent 2px),
          linear-gradient(to bottom, var(--md-primary) 2px, transparent 2px),
          linear-gradient(to left, var(--md-primary) 2px, transparent 2px),
          linear-gradient(to bottom, var(--md-primary) 2px, transparent 2px),
          linear-gradient(to right, var(--md-primary) 2px, transparent 2px),
          linear-gradient(to top, var(--md-primary) 2px, transparent 2px),
          linear-gradient(to left, var(--md-primary) 2px, transparent 2px),
          linear-gradient(to top, var(--md-primary) 2px, transparent 2px);
        background-position: 0 0, 0 0, 100% 0, 100% 0, 0 100%, 0 100%, 100% 100%, 100% 100%;
        cursor: pointer;
        transition: border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease, opacity 140ms ease;
      }
      .swn-hud-tile:hover {
        border-color: rgba(122, 212, 230, 0.72);
        background-color: #131c2a;
      }
      .swn-hud-tile.is-dim {
        opacity: 0.48;
        border-style: dashed;
      }
      .swn-hud-tile.is-selected {
        opacity: 1;
        border-style: solid;
        border-color: var(--md-primary);
        background-color: rgba(255, 148, 66, 0.16);
        box-shadow: 0 0 0 1px var(--md-primary), inset 0 0 12px rgba(255, 148, 66, 0.16);
      }
      .swn-hud-tile.is-active {
        opacity: 1;
        border-style: solid;
        border-color: var(--md-primary);
        background-color: rgba(255, 148, 66, 0.14);
        box-shadow: inset 0 0 10px rgba(255, 148, 66, 0.14);
      }
      .swn-hud-tile.is-alert {
        opacity: 1;
        border-style: solid;
        border-color: var(--md-error);
        background-color: rgba(239, 68, 68, 0.12);
        box-shadow: inset 0 0 10px rgba(239, 68, 68, 0.14);
      }
      .swn-hud-tile-icon {
        filter: drop-shadow(0 0 3px rgba(122, 212, 230, 0.45));
      }
      .swn-hud-tile-code,
      .swn-hud-tile-tag {
        font-family: 'JetBrains Mono', monospace;
        font-size: 9px;
        font-weight: 700;
        line-height: 1;
        letter-spacing: 0.03em;
        padding: 1.5px 3.5px;
        border-radius: 2px;
        background: rgba(10, 14, 22, 0.86);
        pointer-events: none;
      }
      .swn-hud-tile-code { color: #9ce6f5; }
      .swn-hud-tile-tag { color: var(--md-primary, #FF9442); }
      .swn-hud-cad-thumb {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
        overflow: hidden;
      }
      .swn-hud-cad-thumb svg {
        width: 100%;
        height: 100%;
        display: block;
        transform: scale(1.6);
        transform-origin: center;
        filter: brightness(1.32) contrast(1.18) drop-shadow(0 0 2.5px rgba(122, 212, 230, 0.48));
      }
      .swn-hud-cad-thumb svg path,
      .swn-hud-cad-thumb svg polygon,
      .swn-hud-cad-thumb svg rect,
      .swn-hud-cad-thumb svg circle,
      .swn-hud-cad-thumb svg ellipse,
      .swn-hud-cad-thumb svg line,
      .swn-hud-cad-thumb svg polyline {
        vector-effect: non-scaling-stroke;
        stroke-width: 1.3px;
      }
      .swn-hud-cad-thumb svg text { display: none; }
    </style>`;
  }

  function ensureStyles() {
    if (typeof document === "undefined") return "";
    if (!document.getElementById("swn-hud-tile-kit-styles")) {
      const wrap = document.createElement("div");
      wrap.innerHTML = getStylesHtml();
      const styleEl = wrap.firstElementChild;
      if (styleEl && document.head) document.head.appendChild(styleEl);
    }
    return "";
  }

  return {
    esc,
    getShortCode,
    renderProgramIcon,
    renderCountermeasureIcon,
    renderCadThumb,
    getStylesHtml,
    ensureStyles
  };
})();
