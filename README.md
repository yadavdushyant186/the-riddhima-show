# 🎁 The Riddhima Show — Birthday Series Website

A custom, mobile-friendly **Birthday Series Website** that stays **locked behind a live midnight countdown** until **27 December at 12:00 AM (midnight)**, then automatically unlocks with confetti into a 4-episode bingeable experience!

---

## ✨ What’s Inside

1. **Live Midnight Lock Screen (Before 27 Dec 00:00)**
   - Live Days : Hours : Minutes : Seconds countdown timer + progress bar.
   - Interactive **"Tap to peek" Gift Box** with playful teasing messages.
   - Automatically unlocks with confetti the exact second the clock hits **27 Dec 12:00 AM**!

2. **Episode 01 — The Comedy Chronicles**
   - Her funny photos, inside jokes, funny quotes/receipts, and live `😂 Haha` reaction counters.

3. **Episode 02 — Cutest Clips & Mini Movies**
   - Video reel cards ready for her cute `.mp4` / `.mov` videos with `💖 Cute!` reactions.

4. **Episode 03 — Icons, Polaroids & Superpowers**
   - Fun friendship stats + interactive tap-to-flip Polaroid memory cards with secret notes on the back.

5. **Season Finale — Midnight Birthday Wishes**
   - Interactive **Birthday Cake** where she taps candles to blow them out (plays a Happy Birthday melody + confetti burst!).
   - Heartfelt **Birthday Letter** + **Birthday Wishes Wall** (pre-loaded wishes + live note composer).

---

## 🛠 How to Add Her Photos, Videos & Wishes

1. **Put her funny/cute photos** inside `media/photos/` (e.g., `funny1.jpg`, `memory1.jpg`).
2. **Put her cute videos** inside `media/videos/` (e.g., `cute1.mp4`, `cute2.mp4`).
3. *(Optional)* **Put a background song** inside `media/audio/` (e.g., `song.mp3`).
4. Open `config.js` in Notepad / VS Code and update:
   - `recipientName` & `senderName`
   - `unlockDateTime`: currently `"2026-12-27T00:00:00+05:30"` (midnight entering 27 Dec).
     - *(If you meant the night of 27 Dec → 28 Dec at 12 AM, change it to `"2026-12-28T00:00:00+05:30"`.)*
   - `episodes`: update photo paths (`image`), video paths (`videoSrc`), captions, quotes, and `wishesWall`.

---

## 👀 How to Preview Everything Before 27 Dec

Because the site is locked until 27 Dec midnight, you can test all 4 episodes early using your secret key:
- **Option A:** Open `index.html` (or your live link) and click the small **`🔑`** button at the bottom-right corner, then enter **`preview27`**.
- **Option B:** Add **`?preview=preview27`** to the end of the URL (e.g. `https://your-site.netlify.app/?preview=preview27`).

> ⚠️ **Important:** Send her the normal link **without** `?preview=preview27` so she sees the live countdown lock screen until 27 Dec midnight!

---

## 🌐 How to Make It Live & Send Her a Link (Free in 1 Minute)

1. Go to **https://app.netlify.com/drop** (or Vercel / Cloudflare Pages / GitHub Pages).
2. Drag and drop the entire `baachi` folder onto the page.
3. Copy the live `https://...` URL and send it to her!
