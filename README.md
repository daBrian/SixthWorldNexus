# Sixth World Nexus (v2.1.0)

An offline character builder, live play sheet, Runner Workshop, tactical Site Map CAD studio, and GM toolkit for **Shadowrun 5th Edition (SR5)**.

## Use the App

- **Open in Browser:** https://sakara4.github.io/SixthWorldNexus/
- **Download Offline Single-File App:** [Latest Release (`SixthWorldNexus.html`)](https://github.com/sakara4/SixthWorldNexus/releases/latest)
- **Engineering Log:** [How We Built It](docs/HOW_WE_BUILT_IT.md)

To run completely offline, download `SixthWorldNexus.html` from the latest release and open it in any modern browser (or install it as a PWA). All fonts, styles, rules, and clean-room catalog data are bundled inside that single file. No install, no account, and no internet connection required.

## What's Included in v2.0.0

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
