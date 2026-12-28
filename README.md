# Sixth World Nexus (v2.2.0)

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

## What's New in v2.2.0

- **Live Tokens & Custom Portrait Uploads (`PNG / JPG / WebP / SVG`):** 1-click Combat Tracker sync with HP/Stun rings, Initiative badges, active-turn halo, drag-and-drop movement, custom portrait upload (auto-resized to `128×128`), and player-safe Table Mode fog filtering.
- **1-Click Fog-of-War & Line-of-Sight Clipping:** Toggle per-room Fog-of-War and Door Open/Closed in 1 click (`Fog / Door` tool `[G]`); camera, guard, and sensor vision cones raycast-clip against walls and closed doors.
- **GM-Only Alarm & Security Wiring Layer:** Toggleable orthogonal wiring links between cameras/sensors/checkpoints and Hosts/alarm panels (automatically stripped from Table Mode & Player Handouts).
- **4 Multi-Floor Presets & Reusable Map Templates:** Built-in 2-floor presets (*Stuffer Shack*, *Corp Lobby + Vault*, *Dock Warehouse*, *Nightclub*) plus *Save as Template* / *Load Template* for your own maps.
- **Mission Pre-Flight & Run Snapshot Export:** Readiness audit flagging missing maps/hosts, deleted/KIA NPC links, and hidden/isolated clues, plus one-shot `.json` / `.html` session snapshot export.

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
