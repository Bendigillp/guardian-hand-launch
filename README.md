# GUARDian — Born To Roar | Interactive Hand-Launch Web App

A zero-backend, offline-ready, landscape-first interactive brand launch experience built for **large touchscreen TVs** (Android TV / interactive flat panels / Windows kiosks) and **iPads in landscape mode**.

## Key Features
- **No Login & One-Tap Fullscreen**: Tapping **ENTER FULLSCREEN LAUNCH** triggers the browser Fullscreen API (hiding the address bar on Android/desktop kiosks) and unlocks audio. Includes full PWA manifest & Apple standalone tags so adding to an iPad Home Screen runs 100% bar-free.
- **Smart Palm Detection & Above-Palm Animation**: Placing a hand on the lower scanner pad triggers biometric lock-on and erupts a full-screen plasma/particle brand launch animation strictly **above the palm** so the hand/arm never obscures the main visuals.
- **Tiger Roar Climax**: Moving the hand away triggers the fierce **GUARDian / AI Avtar-style tiger** lunge & jaw-wide-open roar with synthesized multi-layered Web Audio roar + sonic shockwaves + claw slashes.
- **Offline / Low-Internet Ready**: Zero external CDNs or backend dependencies. All visuals, audio synthesis, and a **Service Worker (`sw.js`)** precache every asset for reliable playback even if Wi-Fi drops.
- **Local Brand Customization**: Tap the top-right gear icon to customize Brand Name, Partner Badge, Tagline, Headline, and Auto-Reset timer (stored in `localStorage`).

## Running Locally
Run `start.bat` or:
```bash
node server.js
```
Then open `http://localhost:8080`.
Or deploy the static files directly to GitHub Pages, Netlify, or Cloudflare Pages.
