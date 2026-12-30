# Star Collector — Observable Universe Incremental

A soothing, cinematic incremental space-exploration game where you drift through an infinite parallax cosmos collecting all **1 septillion ($10^{24}$)** stars in the observable universe across 5 Cosmic Acts, then trigger **The Big Bang** to enter **Infinite Mode**.

## Core Design Pillars
- **Cinematic Free-Roaming Space:** Pilot a luminous star-vessel across endless drifting nebulae with WASD/Arrow keys or gentle pointer/touch gliding, accompanied by a generative C418-inspired ambient piano & pad soundtrack.
- **25-Minute Free Section (Act 1: 1 → 1,000 stars):** Tuned as a tight Steam Demo / F2P starter arc that ends with a Milky Way zoom-out and full-universe unlock gate (includes an in-game *Unlock Full Universe* playtest button).
- **Active Online vs. Offline Split:**
  - **Offline (1.0× baseline):** Automated harvesters run while closed and bank **Rested Overcharge** (up to 30 min).
  - **Online Passive (1.25×):** Light orbital trickle when open without input.
  - **Interactive Online (3.0×–5.0×+):** Gliding through starfields builds **Resonance (up to 2.5×)**, intercepting **Transient Cosmic Events** (Pulsars, Supernovae, Rogue Comets) triggers 3× surges, and **Overcharge Burn** adds 2× speed.
- **The Big Bang & Infinite Mode:** Collecting $10^{24}$ stars triggers a Big Bang reset into Universe Cycle 2+ ($10^{27}$, $10^{30}$...) with **Primordial Constants** and rolled **Cosmological Rules**.
- **Cosmic Codex:** Real-world facts about stars, nebulae, galaxies, and superclusters unlock via soft discovery toasts and award permanent set bonuses.

## Push to GitHub (3 Commands)
This folder is already initialized as a local `git` repository on branch `main`.
1. Create an empty repository on GitHub (e.g. `star-collector`).
2. Run:
```bash
git remote add origin https://github.com/<YOUR_USERNAME>/star-collector.git
git push -u origin main
```

## Run Locally
```bash
npx serve .
# or
python3 -m http.server 8080
```
Then open `http://localhost:8080`.
