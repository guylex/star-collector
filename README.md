# Star Collector — Observable Universe Incremental

An incremental space-harvesting game where you collect all **1 septillion ($10^{24}$)** stars in the observable universe across 5 paradigm-shifting Cosmic Acts, then trigger **The Big Bang** to enter **Infinite Mode** with mutated universes and Primordial Constants.

## Core Design Pillars
- **25-Minute Free Section (Act 1: 1 → 1,000 stars):** Tuned as a tight Steam Demo / F2P starter arc that ends with a Milky Way zoom-out and full-universe unlock gate (includes an in-game *Unlock Full Universe* playtest button).
- **Active Online vs. Offline Split:**
  - **Offline (1.0× baseline):** Automated harvesters run while closed and bank **Rested Overcharge** (up to 30 min).
  - **Online Passive (1.25×):** Light orbital trickle when open without input.
  - **Interactive Online (3.0×–5.0×+):** Active gravitational sweeping builds **Resonance (up to 2.5×)**, **Transient Cosmic Events** (Pulsars, Supernovae, Rogue Comets) grant 3× surges, and **Overcharge Burn** adds 2× speed.
- **The Big Bang & Infinite Mode:** Collecting $10^{24}$ stars triggers a Big Bang reset into Universe Cycle 2+ ($10^{27}$, $10^{30}$...) with **Primordial Constants** and rolled **Cosmological Rules**.
- **Cosmic Codex:** Real-world facts about stars, nebulae, galaxies, and superclusters unlock via non-intrusive discovery toasts and award permanent set bonuses.

## Push to GitHub (3 Commands)
This folder is already initialized as a local `git` repository on branch `main`.
1. Create an empty repository on GitHub (e.g. `star-collector`).
2. Run:
```bash
git remote add origin https://github.com/<YOUR_USERNAME>/star-collector.git
git push -u origin main
```

## Run Locally
Because the codebase uses zero-dependency ES modules, you can run it with any static server:
```bash
npx serve .
# or
python3 -m http.server 8080
```
Then open `http://localhost:8080`.

## Packaging for Steam & Mobile
- **Steam (Desktop):** Wrap with Electron or Tauri + `steamworks.js` for Steam Cloud Saves, Achievements, and Demo-to-Full-Game save transfer.
- **iOS / Android (Mobile):** Wrap with Capacitor (`npx cap init && npx cap add ios && npx cap add android`) for native touch controls, local storage persistence, and one-time IAP unlock.

## Project Structure
```text
star-collector/
├── index.html              # App shell & HUD layout
├── package.json            # Scripts & packaging metadata
├── src/
│   ├── styles.css          # Deep-space responsive UI styles
│   ├── main.js             # Canvas renderer, input sweep & UI bindings
│   ├── engine/
│   │   ├── bignum.js       # Mantissa-exponent BigNumber (1 to 1e308+)
│   │   ├── audio.js        # Web Audio API synthesized cosmic SFX
│   │   └── gameState.js    # Core loop, Acts 1-5, Offline/Active split, Big Bang
│   └── data/
│       ├── codex.js        # Grounded astronomy facts & set bonuses
│       └── upgrades.js     # Skill tree, generators & Primordial Constants
```
