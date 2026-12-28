# Sixth World Nexus (v2.3.0)

An offline character builder, live play sheet, Runner Workshop, tactical Site Map CAD studio, and GM toolkit for **Shadowrun 5th Edition (SR5)**.

## Use the App

- **Open in Browser:** https://sakara4.github.io/SixthWorldNexus/
- **Download Offline Single-File App:** [Latest Release (`SixthWorldNexus.html`, ~3.6 MB)](https://github.com/sakara4/SixthWorldNexus/releases/latest)
- **Engineering Log:** [How We Built It](docs/HOW_WE_BUILT_IT.md)

To run completely offline, download `SixthWorldNexus.html` (~3.6 MB) from the latest release and open it in any supported modern browser (or install it as a PWA). All fonts, styles, rules, and clean-room catalog data are gzip-compressed and SHA-256 verified inside that single file. No install, no account, and no internet connection required.

### Browser Requirements

- **Chrome / Edge:** 80+ (Desktop & Android)
- **Firefox:** 113+ (Desktop & Android)
- **Safari:** 16.4+ (macOS, iOS & iPadOS)

Native browser `DecompressionStream("gzip")` support is required to unpack the offline single-file bundle on startup (older browsers display a clear diagnostic message instead of booting partially).

## What's New in v2.3.0

- **Unified Safehouses:** Direct `Configure Safehouse →` links from Builder Lifestyles into Workshop, and automatic syncing of party runner safehouses into Group Overview (`Safehouses & Heat`) & GM Secret Roll Matrix.
- **Play Sheet Action Budget:** Per-pass `Free (1/1)`, `Simple (2/2)`, and `Complex (1/1)` action tracker with mutual exclusion and Interrupt Initiative tracking.
- **Live End of Combat Turn Bar & Per-Combatant Hazard Chips:** 5-column standing-card End of Turn tracker synced live with per-combatant `Fire DV`, `Acid DV`, `Elec`, `Toxin Power`, `Overflow (1/BOD min)`, and `Sustain` chips, Play Sheet `SR5BiomonitorStatus`, and `SR5GMSecurityEngine` (with 1-click `Tick Fire/Acid`, `Tick HTR (-1T)`, and `Clear States & Start Next Turn`).
- **GM Threat Guideline & Run Reward Calculator:** Live `Easy / Even / Hard / Deadly` opposition guideline in Team Power Audit (with explicit caveats) and additive `SR5 p. 375–376` Run Reward Calculator in Post-Run Debrief.
- **Legwork & Matrix Search Queue → Evidence Board:** Queue legwork leads, advance the Campaign Calendar on resolution, and pin completed intel straight to the Evidence Board.
- **1-Page A4 GM Encounter Card, Table Rules Diff & 4 Ready-Made Rule Packs:** Printable 1-page A4 GM Encounter Card, Session Zero Table Rules Diff handout, and 4 ready-made `.swn-pack.json` campaign presets (*Street Level Grit*, *Prime Runner Ops*, *Pink Mohawk Action*, *Black Trenchcoat Noir*).

## What's Included in v2.x

- **Character Builder:** Priority, Sum-to-Ten, Point Buy, and 5-stage Life Modules creation with live Essence, Nuyen, Karma, Availability, What-If character branching, and fail-closed rule validation.
- **Adaptive Play Sheet:** Condition monitors (Physical, Stun, Overflow), clickable formula Trace Inspector, Environment Modifiers (with GM auto-sync & local override), Equipped Weapons (including auto-populated natural/cyber weapons), Unified Paper Doll, PI-TAC L1–L3 network HUD, Magic/Astral, Matrix/Technomancer, and Rigger/Drone panels.
- **Runner Workshop (8 Benches):** General Crafting, Mod Workbench (tactical blueprints & armor zones), Demolitions, Chem/Drugs/Toxins, Enchanting & Alchemy, Constructs & Ally Spirits, Safehouses & Facilities, and Homebrew Studio.
- **Run Planner & Site Map Tactical CAD:** Multi-floor, Tri-Plane (Physical / Matrix / Astral) blueprint editor with live N/E/W/S architectural elevations, SR5 Barrier & Maglock specs, vision cones, calibrated `1 sq = 1m` scale bar, Location Builder with shared `rooms[]` sync, Maglock Breaching & Security Checkpoints, Visual Evidence Board, and Matrix Host Mindmaps.
- **GM Overwatch & Live Offline Table Sync:** Combat & tri-plane initiative tracker, NPC Library & Grunt Squads, Chase Tracker, Faction & NPC Dossiers, Interactive Calendar (2040–2090), Second-Screen Table Mode (`?mode=table` with Player-Safe fog-of-war), and offline multi-device sync (BroadcastChannel, WebRTC, LAN WebSocket relay).
- **Share & Export:** Versioned `.swn.json` runner packs, `.swn-pack.json` campaign packs, Session Zero wizard, local PDF deep-linking, Markdown & A4 PDF exports.
- **Themes & Responsive Layout:** 5 tactical HUD themes (`Graphite`, `Neo-Militarism`, `Entropism`, `Neo-Kitsch`, `Kitsch`) across **Dark**, **Light**, and **High Contrast** modes for desktop, tablet, and mobile.

## Build from Source

Requires **Node.js >= 20** (zero runtime or build dependencies):

```sh
npm run build:db
npm run build:engine
npm run build:app
```

This rebuilds the clean-room catalog (`app/database/sr5_database.js`), `engine/v2_calculator_bundle.js`, and `dist/SixthWorldNexus.html` (published as `index.html`).

## Saving Your Data

Characters, campaigns, maps, and settings are stored locally in your browser (IndexedDB with `localStorage` fallback and a 7-day Backup Vault reminder). Use **Tools -> Backup & Sync** inside the app to export `.swn.json` / `.swn-pack.json` backups whenever you want to move data between devices or browsers.

## License & Legal

- **License:** Licensed under the **GNU General Public License v3.0 (GPL-3.0)**. See [LICENSE](LICENSE) for the full license text.
- **Clean-Room Item Catalog:** All 32 catalog domains (`database/clean/` → `app/database/sr5_database.js`) are built from canonical `swn-` records with zero copyrighted rulebook prose.
- **Trademark & Unofficial Fan Project Notice:** Sixth World Nexus is an unofficial, non-commercial fan project and is not affiliated with or endorsed by The Topps Company, Inc. or Catalyst Game Labs. Shadowrun is a registered trademark of The Topps Company, Inc. The GPL-3.0 license covers the application code and clean-room catalog schema only and grants no rights to Shadowrun trademarks or copyrighted rulebook text. No copyrighted rulebooks or book prose are distributed in this repository.
