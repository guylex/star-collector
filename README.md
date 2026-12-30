# Star Collector — Observable Universe Incremental

A soothing, cinematic space-exploration incremental game inspired by Minecraft's tranquil hang-out atmosphere and modern NASA space telescope photography. Drift through a JWST-style deep-space cosmos collecting all **1 septillion ($10^{24}$)** stars across 5 Cosmic Acts, then trigger **The Big Bang** to enter **Infinite Mode**.

## Features
- **Cinematic Entry Screen:** Smooth fade-in title curtain over the live drifting JWST deep-space starfield with Continue, New Universe, and Load Named Save options.
- **Lo-Fi Minecraft-Inspired Soundscape + Separate SFX Toggle:** Independent toggles for **Lo-Fi Music** (warm felt-piano chords, subtle analog warmth, spacious echoes) and **Star Collection Chimes** so you can mute collection sounds and simply vibe with the music.
- **Voice Narration & High-Res Telescope Photos:** Optional Web Speech API voice narration reads verified scientific facts about stars, nebulae, and galaxies; interacting with documented cosmic landmarks or Codex entries opens high-resolution NASA-style telescope photographs.
- **Named Save Files:** Save, name, load, delete, export (`.json`), and import named journeys from both the title screen and HUD.
- **25-Minute Free Act 1 + Active vs. Offline Split + Big Bang Infinite Mode:** Complete 1,000 stars in Act 1 to reach the Milky Way zoom-out (with an in-game Playtest Unlock), glide actively for up to 5× rates vs. 1.0× offline baseline + Rested Overcharge, and trigger The Big Bang at $10^{24}$ stars.

## Push to GitHub (3 Commands)
This folder is already initialized as a local `git` repository on branch `main`.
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
