# Star Collector — Observable Universe Incremental

A soothing, cinematic incremental space-exploration game inspired by tranquil lo-fi atmospheres and real NASA/ESA JWST & Hubble telescope photography. Drift through persistent astronomical regions—from the Milky Way's Orion Spur and Perseus Arm to Andromeda and the Cosmic Web—permanently clearing stars as you gather the Observable Universe and ignite **The Big Bang**.

**Live Game:** https://guylex.github.io/star-collector/

## Updating the Live Game (PowerShell)
Whenever you download a new `star-collector-repo.zip` to your **Downloads** folder, paste and run this block in PowerShell to sync the updated files and publish to GitHub Pages (~60s rebuild):

```powershell
$zip = (Get-ChildItem "$HOME\Downloads\star-collector-repo*.zip" | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName
Write-Host "Using newest zip: $zip"
$tmp = "$HOME\Downloads\sc_update_tmp"
$repo = "C:\Users\GoogleWannaBe\projects\star-collector"

if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
Expand-Archive -Path $zip -DestinationPath $tmp -Force
robocopy "$tmp\star-collector" $repo /E /XD .git | Out-Null
Remove-Item $tmp -Recurse -Force

cd $repo
git add -A
git commit -m "Update Star Collector"
git push
```

## Features
- **Persistent Star Universe & Interactive Map (`M`):** Deterministic spatial sectors ensure every collected star disappears permanently (until a Big Bang rebirth). Open the **Star Map** to track regional completion, drop navigation waypoints, and direct Collector Drones.
- **40 Spatial Codex Landmarks & Studio Narration:** All 40 verified astronomy facts exist as physical glowing landmarks across 5 cosmic rings—each unlocks and narrates once when you fly to it (with 23 real NASA/ESA JWST & Hubble photos and replayable studio MP3s).
- **10 Evolvable Ship Hulls & 5 Cosmic Acts:** Progress from the *Voyager Dart* to the *Horizon Singularity Ark*, culminating in the Observable Universe finale and Infinite Mode.
- **Warm Rhodes Lo-Fi + Brown Noise Mixer:** Continuous brown-noise base layer and generative 74 BPM warm Rhodes chords with independent 4-slider mixing in Settings.
- **Mobile & Desktop Controls:** Supports keyboard, mouse/touch drag, right-side Thumb Joystick, and Tilt-to-Steer gyroscope.

## First-Time GitHub Setup Only
*(Skip this if your local folder is already linked to GitHub.)*
```bash
git remote add origin https://github.com/guylex/star-collector.git
git push -u origin main
```

## Run Locally
```bash
npx serve .
# or
python3 -m http.server 8080
```
