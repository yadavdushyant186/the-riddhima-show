/* ==========================================================================
   THE BIRTHDAY SERIES — APP CONTROLLER
   ========================================================================== */

(function () {
  "use strict";

  const cfg = window.BIRTHDAY_CONFIG;
  if (!cfg) {
    console.error("BIRTHDAY_CONFIG not found. Make sure config.js loads before app.js.");
    return;
  }

  const STORAGE_KEY = "baachi_birthday_state_v1";

  // State
  let serverTimeOffsetMs = 0;
  let isUnlocked = false;
  let isPreviewMode = false;
  let forceLockView = false;
  let currentEpisodeIndex = 0;
  let countdownInterval = null;
  let peekIndex = 0;
  let isMusicPlaying = false;
  let userMutedMusic = false;
  let pausedForMedia = false;
  let customMusicUnavailable = false;
  let audioCtx = null;
  let ambientLoopTimer = null;

  const savedState = loadSavedState();

  // DOM References
  const lockScreen = document.getElementById("lock-screen");
  const seriesApp = document.getElementById("series-app");
  const previewBanner = document.getElementById("preview-banner");
  const previewModal = document.getElementById("preview-modal");
  const previewForm = document.getElementById("preview-form");
  const previewKeyInput = document.getElementById("preview-key-input");
  const previewError = document.getElementById("preview-error");

  const cdDays = document.getElementById("cd-days");
  const cdHours = document.getElementById("cd-hours");
  const cdMins = document.getElementById("cd-mins");
  const cdSecs = document.getElementById("cd-secs");
  const progressFill = document.getElementById("countdown-progress");
  const peekToast = document.getElementById("peek-toast");
  const giftBoxBtn = document.getElementById("gift-box-btn");

  const episodeTabsEl = document.getElementById("episode-tabs");
  const episodeStageEl = document.getElementById("episode-stage");
  const pageBgPhotoEl = document.getElementById("page-bg-photo");
  const heroContentEl = document.getElementById("hero-content");

  const bgAudio = document.getElementById("bg-audio");
  const musicToggleBtn = document.getElementById("music-toggle-btn");
  const musicIcon = document.getElementById("music-icon");
  const musicLabel = document.getElementById("music-label");

  // ========================================================================
  // 1. INITIALIZATION & TIME ENGINE
  // ========================================================================

  const unlockMs = new Date(cfg.unlockDateTime).getTime();
  const startMs = new Date(cfg.countdownStartDateTime || Date.now()).getTime();

  function loadSavedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : { reactions: {}, customWishes: [] };
      return { ...parsed, candlesBlown: false };
    } catch {
      return { reactions: {}, customWishes: [], candlesBlown: false };
    }
  }

  function persistState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedState));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }

  function getNowMs() {
    return Date.now() + serverTimeOffsetMs;
  }

  async function syncServerTime() {
    if (location.protocol === "file:") return;
    try {
      const before = Date.now();
      const res = await fetch(location.href, { method: "HEAD", cache: "no-store" });
      const dateHeader = res.headers.get("Date");
      if (!dateHeader) return;
      const serverMs = new Date(dateHeader).getTime();
      const rttHalf = (Date.now() - before) / 2;
      if (!Number.isNaN(serverMs)) {
        serverTimeOffsetMs = serverMs + rttHalf - Date.now();
      }
    } catch {
      // Fallback gracefully to device clock
    }
  }

  function formatUnlockDisplay(ms) {
    try {
      return new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
        hour12: true
      }).format(new Date(ms));
    } catch {
      return "27 Dec • 12:00 AM";
    }
  }

  function checkUrlPreview() {
    const params = new URLSearchParams(location.search);
    const key = params.get("preview");
    if (key && key === cfg.creatorPreviewKey) {
      isPreviewMode = true;
    }
  }

  function populateStaticCopy() {
    document.getElementById("lock-badge").textContent = cfg.lockScreen.badge;
    document.getElementById("lock-headline").textContent = cfg.lockScreen.headline;
    document.getElementById("lock-subheadline").textContent = cfg.lockScreen.subheadline;

    const unlockLabel = formatUnlockDisplay(unlockMs);
    document.getElementById("unlock-date-display").textContent = unlockLabel;
    const previewBannerDateEl = document.getElementById("preview-banner-date");
    if (previewBannerDateEl) previewBannerDateEl.textContent = unlockLabel;

    const navShowTitleEl = document.getElementById("nav-show-title");
    if (navShowTitleEl) navShowTitleEl.textContent = cfg.series.showTitle;
    const seasonLabelEl = document.getElementById("hero-season-label");
    if (seasonLabelEl) seasonLabelEl.textContent = cfg.series.coverLabel || "";
    const displayName = cfg.nickname
      ? `${cfg.recipientName} (${cfg.nickname})`
      : cfg.recipientName;
    document.getElementById("hero-title").textContent = cfg.series.coverHeading || `Happy Birthday ${cfg.recipientName}.`;
    const taglineEl = document.getElementById("hero-tagline");
    const subtext = (cfg.series.coverSubtext || "").trim();
    if (taglineEl) {
      taglineEl.textContent = subtext;
      taglineEl.classList.toggle("hidden", !subtext);
    }
    const footerNameEl = document.getElementById("footer-name");
    if (footerNameEl) footerNameEl.textContent = displayName;

    const pageBg = (cfg.series.pageBackgroundImage || cfg.series.heroBackgroundImage || "").trim();
    if (pageBg && pageBgPhotoEl) {
      pageBgPhotoEl.style.backgroundImage = `url("${pageBg.replace(/"/g, '\\"')}")`;
    }
    const portraitPath = (cfg.series.heroBackgroundImage || "").trim();
    const portraitImg = document.getElementById("hero-portrait-img");
    if (portraitPath && portraitImg) {
      portraitImg.src = portraitPath;
    }
  }

  function pad2(n) {
    return String(Math.max(0, n)).padStart(2, "0");
  }

  function updateCountdown() {
    const now = getNowMs();
    const diff = unlockMs - now;

    if (diff <= 0) {
      // Time has arrived!
      cdDays.textContent = "00";
      cdHours.textContent = "00";
      cdMins.textContent = "00";
      cdSecs.textContent = "00";
      progressFill.style.width = "100%";

      if (!isUnlocked && !forceLockView) {
        unlockSite(true);
      }
      return;
    }

    const totalSec = Math.floor(diff / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;

    cdDays.textContent = pad2(days);
    cdHours.textContent = pad2(hours);
    cdMins.textContent = pad2(mins);
    cdSecs.textContent = pad2(secs);

    const totalSpan = Math.max(1, unlockMs - startMs);
    const elapsed = Math.min(totalSpan, Math.max(0, now - startMs));
    const pct = Math.max(4, Math.min(99.5, (elapsed / totalSpan) * 100));
    progressFill.style.width = `${pct.toFixed(1)}%`;
  }

  function playOpeningEffect() {
    const curtain = document.getElementById("opening-curtain");
    const curtainTitle = document.getElementById("curtain-show-name");
    if (!curtain) return;

    if (curtainTitle) {
      curtainTitle.textContent = cfg.series.showTitle;
    }

    curtain.classList.remove("hidden", "open", "fade-away");
    void curtain.offsetWidth;

    launchConfettiCannons();
    playChimeBurst();

    setTimeout(() => {
      curtain.classList.add("open");
      launchConfetti(85);
    }, 950);

    setTimeout(() => {
      curtain.classList.add("fade-away");
    }, 2000);

    setTimeout(() => {
      curtain.classList.add("hidden");
      curtain.classList.remove("open", "fade-away");
    }, 2600);
  }

  function unlockSite(celebrate = false) {
    isUnlocked = true;
    lockScreen.classList.add("hidden");
    seriesApp.classList.remove("hidden");

    if (previewBanner) {
      if (isPreviewMode && getNowMs() < unlockMs) {
        previewBanner.classList.remove("hidden");
      } else {
        previewBanner.classList.add("hidden");
      }
    }

    document.title = `🎂 Happy Birthday ${cfg.recipientName}! • ${cfg.series.showTitle}`;
    renderAllSections();

    playOpeningEffect();
    if (celebrate) {
      launchConfetti(120);
    }
  }

  function showLockScreenPreview() {
    forceLockView = true;
    isUnlocked = false;
    seriesApp.classList.add("hidden");
    lockScreen.classList.remove("hidden");
    updateCountdown();
  }

  // ========================================================================
  // 2. LOCK SCREEN INTERACTIONS & CREATOR PREVIEW MODAL
  // ========================================================================

  giftBoxBtn.addEventListener("click", () => {
    giftBoxBtn.classList.remove("shake");
    void giftBoxBtn.offsetWidth;
    giftBoxBtn.classList.add("shake");

    const lines = cfg.lockScreen.peekResponses || ["No peeking before midnight! 🎁"];
    peekToast.textContent = lines[peekIndex % lines.length];
    peekToast.classList.add("show");
    peekIndex += 1;

    launchConfetti(18);
  });

  document.getElementById("creator-unlock-btn").addEventListener("click", () => {
    previewError.textContent = "";
    previewKeyInput.value = "";
    previewModal.classList.remove("hidden");
    setTimeout(() => previewKeyInput.focus(), 50);
  });

  document.getElementById("preview-cancel-btn").addEventListener("click", () => {
    previewModal.classList.add("hidden");
  });

  previewModal.addEventListener("click", (e) => {
    if (e.target === previewModal) {
      previewModal.classList.add("hidden");
    }
  });

  previewForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const entered = previewKeyInput.value.trim();
    if (entered === cfg.creatorPreviewKey) {
      previewModal.classList.add("hidden");
      isPreviewMode = true;
      forceLockView = false;
      unlockSite(true);
    } else {
      previewError.textContent = "Wrong key! Check creatorPreviewKey in config.js.";
    }
  });

  const exitPreviewBtn = document.getElementById("exit-preview-btn");
  if (exitPreviewBtn) {
    exitPreviewBtn.addEventListener("click", () => {
      showLockScreenPreview();
    });
  }

  // ========================================================================
  // 3. SERIES NAVIGATION & EPISODE RENDERERS
  // ========================================================================

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderAllSections() {
    const shows = cfg.showsSection || { heading: "Jaano Mere Baare Maie.", items: [] };
    const wishes = cfg.wishesSection || { heading: "Wishes.", letter: {}, wishesWall: [] };

    const showsHtml = `
      <section id="section-shows" class="front-section">
        ${renderVideoSeries(shows)}
      </section>
    `;

    const wishesHtml = `
      <section id="section-wishes" class="front-section">
        ${renderFinale(wishes)}
      </section>
    `;

    episodeStageEl.innerHTML = showsHtml + wishesHtml;

    const showsEl = document.getElementById("section-shows");
    const wishesEl = document.getElementById("section-wishes");
    if (showsEl) bindEpisodeEvents(showsEl, { type: "video-series" });
    if (wishesEl) bindEpisodeEvents(wishesEl, { type: "finale", wishesWall: wishes.wishesWall, pandaWish: wishes.pandaWish });
  }

  function getReactionCount(itemId) {
    return savedState.reactions[itemId] || 0;
  }

  function renderFunnyGallery(ep) {
    const cards = (ep.items || [])
      .map((item) => {
        const count = getReactionCount(item.id);
        return `
          <article class="funny-card">
            <div class="media-frame">
              <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="lazy" />
              <span class="corner-tag">${escapeHtml(item.tag)}</span>
            </div>
            <div class="card-body">
              <h3>${escapeHtml(item.title)}</h3>
              <p>${escapeHtml(item.caption)}</p>
              ${item.quote ? `<div class="quote-bubble">${escapeHtml(item.quote)}</div>` : ""}
              <div class="card-footer-row">
                <span class="chaos-chip">⚡ ${escapeHtml(item.chaosLevel || "Iconic")}</span>
                <button class="react-btn" type="button" data-react-id="${escapeHtml(item.id)}">
                  😂 Haha <span class="react-count">${count > 0 ? count : ""}</span>
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    const quotes = (ep.funnyQuotes || []).length
      ? `
        <section class="quotes-strip">
          <h3>📜 Official Comedy Receipts</h3>
          <div class="quotes-grid">
            ${ep.funnyQuotes
              .map(
                (q) => `
              <div class="mini-receipt">
                <span class="mini-receipt-speaker">${escapeHtml(q.speaker)}</span>
                <p>${escapeHtml(q.line)}</p>
                <span class="mini-receipt-badge">${escapeHtml(q.reaction)}</span>
              </div>
            `
              )
              .join("")}
          </div>
        </section>
      `
      : "";

    return `<div class="cards-grid">${cards}</div>${quotes}`;
  }

  function renderVideoSeries(ep) {
    const cards = (ep.items || [])
      .map((vid, idx) => {
        const count = getReactionCount(vid.id);
        const hasRealVideo = Boolean(vid.videoSrc && vid.videoSrc.trim());
        const coverBg = vid.coverAccent || "linear-gradient(145deg, rgba(255,107,157,0.3), rgba(24,16,39,0.95))";
        const preloadAttr = idx === 0 ? "auto" : "metadata";
        return `
          <article class="video-card" data-video-card="${escapeHtml(vid.id)}">
            <!-- Cover Box Face (Video is hidden inside until clicked!) -->
            <div
              class="video-cover-face"
              style="background: ${escapeHtml(coverBg)};"
              role="button"
              tabindex="0"
              aria-label="Open ${escapeHtml(vid.epNumber)} ${escapeHtml(vid.title)}"
            >
              <div class="cover-emoji">${escapeHtml(vid.coverEmoji || "🎬✨")}</div>
              <span class="video-badge-inline">${escapeHtml(vid.epNumber)}</span>
              <h3 class="cover-title">${escapeHtml(vid.title)}</h3>
              <p class="cover-caption">${escapeHtml(vid.caption)}</p>
              <div class="cover-cta-row">
                <span class="reveal-video-btn">▶ Open Episode</span>
              </div>
            </div>

            <!-- Hidden Video Inside the Episode Box -->
            <div class="hidden-video-box">
              <div class="video-open-bar">
                <span class="video-badge-inline">${escapeHtml(vid.epNumber)} • ${escapeHtml(vid.title)}</span>
                <button class="close-video-btn" type="button">✕ Close</button>
              </div>
              <div class="video-wrap">
                ${
                  hasRealVideo
                    ? `<video controls playsinline preload="${preloadAttr}">
                         <source src="${escapeHtml(vid.videoSrc)}" type="video/mp4" />
                         Your browser does not support HTML5 video.
                       </video>`
                    : `<div style="padding:48px 20px;text-align:center;">
                         <div style="font-size:2.4rem;margin-bottom:8px;">🎬✨</div>
                         <strong>${escapeHtml(vid.title)}</strong>
                         <p style="margin:8px 0 0;font-size:0.86rem;color:var(--text-muted);">
                           Send this video &amp; title in chat and I’ll add it right inside this box!
                         </p>
                       </div>`
                }
              </div>
              <div class="card-body">
                <div class="card-footer-row">
                  <span class="chaos-chip">${escapeHtml(vid.durationLabel || "Episode")}</span>
                  <button class="react-btn" type="button" data-react-id="${escapeHtml(vid.id)}">
                    💖 Cute! <span class="react-count">${count > 0 ? count : ""}</span>
                  </button>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    return `<div class="video-grid">${cards}</div>`;
  }

  function renderMemoryCards(ep) {
    const stats = (ep.stats || []).length
      ? `<div class="stats-bar">
          ${ep.stats
            .map(
              (s) => `
            <div class="stat-tile">
              <span class="stat-val">${escapeHtml(s.value)}</span>
              <span class="stat-lbl">${escapeHtml(s.label)}</span>
            </div>`
            )
            .join("")}
        </div>`
      : "";

    const cards = (ep.cards || [])
      .map(
        (c) => `
        <div class="flip-card" tabindex="0" role="button" aria-label="Flip memory card ${escapeHtml(c.frontTitle)}">
          <div class="flip-inner">
            <div class="flip-face flip-front">
              <img src="${escapeHtml(c.frontImage)}" alt="${escapeHtml(c.frontTitle)}" loading="lazy" />
              <div class="flip-front-meta">
                <span>${escapeHtml(c.dateLabel)}</span>
                <h3>${escapeHtml(c.frontTitle)}</h3>
              </div>
              <div class="flip-tap-hint">👆 Tap to flip &amp; read secret note</div>
            </div>
            <div class="flip-face flip-back">
              <h3>${escapeHtml(c.backTitle)}</h3>
              <p>${escapeHtml(c.backNote)}</p>
              <span class="flip-tap-hint">Tap again to flip back ✨</span>
            </div>
          </div>
        </div>
      `
      )
      .join("");

    return `${stats}<div class="flip-grid">${cards}</div>`;
  }

  function renderFinale(ep) {
    const cakeNumber = String(cfg.series.cakeNumber || "").trim();
    const blownClass = savedState.candlesBlown ? "blown" : "";
    const candlesHtml = cakeNumber
      ? Array.from(cakeNumber)
          .map(
            (digit, i) =>
              `<button class="candle candle-digit ${blownClass}" type="button" data-candle-idx="${i}" aria-label="Blow out candle ${escapeHtml(digit)}">
                <span class="candle-flame"></span>
                <span class="candle-wick"></span>
                <span class="candle-numeral">${escapeHtml(digit)}</span>
              </button>`
          )
          .join("")
      : Array.from({ length: Math.max(1, Math.min(25, Number(cfg.series.cakeCandles) || 5)) }, (_, i) => {
          return `<button class="candle ${blownClass}" type="button" data-candle-idx="${i}" aria-label="Blow out candle ${i + 1}">
                    <span class="candle-flame"></span>
                  </button>`;
        }).join("");

    const memLane = ep.memoryLane || {
      heading: "A walk down memory lane",
      subtitle: "swipe through 📸",
      photos: []
    };
    const finalClosing = ep.finalClosing || {
      heading: "",
      message:
        "May your 19th year bring endless smiles, peace, and every dream your heart quietly wishes for. 💖",
      signature: "Once again, Happy 19th Birthday, Baachi! 🌟💛"
    };
    const memPhotos = memLane.photos || [];
    const tilts = ["-2.2deg", "1.8deg", "-1.4deg", "2deg", "-1.6deg"];
    const polaroidsHtml = memPhotos
      .map(
        (photo, idx) => `
        <div class="polaroid-slide ${idx === 0 ? "is-active" : ""}" data-mem-idx="${idx}" style="--tilt:${tilts[idx % tilts.length]};">
          <div class="polaroid-clip" aria-hidden="true"></div>
          <div class="polaroid-frame">
            <div class="polaroid-photo-box">
              <img src="${escapeHtml(photo.src)}" alt="${escapeHtml(photo.alt || `Memory ${idx + 1}`)}" ${photo.pos ? `style="object-position:${escapeHtml(photo.pos)};"` : ""} loading="lazy" />
            </div>
            <div class="polaroid-heart" aria-hidden="true">💛</div>
          </div>
        </div>
      `
      )
      .join("");
    const dotsHtml = memPhotos
      .map(
        (_, idx) =>
          `<button class="memory-dot ${idx === 0 ? "is-active" : ""}" type="button" data-mem-dot="${idx}" aria-label="Show memory ${idx + 1}"></button>`
      )
      .join("");
    const bulbsHtml = Array.from({ length: 11 }, (_, idx) => `<span class="fairy-bulb" style="--b-delay:${(idx * 0.28).toFixed(2)}s;"></span>`).join("");

    const letter = ep.letter || {};
    const paragraphsHtml = (letter.paragraphs || [])
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join("");

    const panda = ep.pandaWish || {
      name: "Birthday Panda 🐼",
      videoSrc: "media/videos/panda-wishes.mp4",
      text: "Happy Birthday Riddhima! May your day be filled with lots of joy and laughter! 🎂🎉"
    };

    const hasPandaVideo = Boolean(panda.videoSrc && panda.videoSrc.trim());

    return `
      <div class="finale-grid">
        <!-- Panda Birthday Wish Video -->
        <section id="panda-wish-stage" class="panda-wish-stage ${hasPandaVideo ? "has-video" : ""}">
          ${
            hasPandaVideo
              ? `<div class="panda-video-wrap">
                   <video id="panda-wish-video" controls playsinline preload="metadata">
                     <source src="${escapeHtml(panda.videoSrc)}" type="video/mp4" />
                     Your browser does not support HTML5 video.
                   </video>
                 </div>`
              : `<button id="panda-avatar-btn" class="panda-avatar-btn" type="button" aria-label="Tap cute panda to hear birthday wish">
                   <span class="panda-frame-stack">
                     <img class="panda-img panda-img-closed" src="${escapeHtml(panda.imageClosed || panda.image || "media/photos/cute-panda-closed.jpg")}" alt="Cute Birthday Panda" />
                     <img id="panda-img-open" class="panda-img panda-img-open" src="${escapeHtml(panda.image || "media/photos/cute-panda.jpg")}" alt="" aria-hidden="true" />
                   </span>
                 </button>
                 <div class="panda-bubble-wrap">
                   <div class="panda-bubble">
                     <span class="panda-name-tag">${escapeHtml(panda.name || "Birthday Panda 🐼")} • 1080p HD Wish</span>
                     <p class="panda-speech-text">“${escapeHtml(panda.text)}”</p>
                   </div>
                   <div class="panda-controls">
                     <button id="panda-speak-btn" class="btn-primary" type="button">
                       🔊 पांडा की आवाज़ सुनें
                     </button>
                     <div class="sound-waves" aria-hidden="true">
                       <span></span><span></span><span></span><span></span>
                     </div>
                   </div>
                   <small id="panda-voice-status" class="panda-voice-status"></small>
                 </div>`
          }
        </section>

        <!-- Interactive Cake -->
        <section class="cake-stage">
          <h3>HA JI CAKE KAAT LO 🎂</h3>

          <div class="cake-container" id="cake-container">
            <div class="candles-row" id="candles-row">${candlesHtml}</div>
            <div class="cake-knife" aria-hidden="true">
              <svg viewBox="0 0 110 40" width="96" height="36" xmlns="http://www.w3.org/2000/svg">
                <!-- Blade -->
                <path d="M6 26 L68 13 L68 25 Q36 31 6 26 Z" fill="url(#bladeGrad)" stroke="#ffffff" stroke-width="0.8"/>
                <!-- Handle -->
                <rect x="66" y="12" width="38" height="12" rx="6" fill="#ff6b9d" stroke="#ffd166" stroke-width="1.5"/>
                <circle cx="72" cy="18" r="2" fill="#ffd166"/>
                <circle cx="96" cy="18" r="2" fill="#ffd166"/>
                <defs>
                  <linearGradient id="bladeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#ffffff"/>
                    <stop offset="55%" stop-color="#d8e2ec"/>
                    <stop offset="100%" stop-color="#9aa8b8"/>
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div class="cake-top-tier"></div>
            <div class="cake-bottom-tier">
              <div class="cake-cut-cavity" aria-hidden="true"></div>
            </div>
            <div class="cake-cut-slice" aria-hidden="true">
              <div class="slice-ganache"></div>
              <div class="slice-filling"></div>
              <div class="slice-plate"></div>
            </div>
            <div class="cake-plate"></div>
          </div>

          <button id="blow-all-btn" class="btn-primary" type="button">
            ${savedState.candlesBlown ? "🔥 Relight Candles" : "💨 Blow Out All Candles"}
          </button>
          <div id="cake-status" class="cake-status">
            ${savedState.candlesBlown ? "🎉 Wish made! Happy Birthday!!" : ""}
          </div>
        </section>

        <!-- Interactive Foldable Birthday Card -->
        <section id="bday-card-shell" class="bday-card-shell">
          <div id="bday-card-cover" class="bday-card-cover" role="button" tabindex="0" aria-expanded="false" aria-label="Tap to open Riddhima's Birthday Card">
            <div class="bday-card-spine" aria-hidden="true"></div>
            <div class="bday-cover-inner">
              <span class="bday-seal" aria-hidden="true">💌</span>
              <span class="bday-cover-eyebrow">27 DECEMBER SPECIAL</span>
              <h3 class="bday-cover-title">For ${escapeHtml(cfg.recipientName)} 🎂</h3>
              <p class="bday-cover-sub">A little birthday card written straight from the heart</p>
            </div>
          </div>

          <article id="bday-card-inside" class="bday-card-inside" aria-hidden="true">
            <div class="bday-inside-border">
              <div class="bday-inside-topbar">
                <span class="bday-inside-tag">🎂 BIRTHDAY CARD • FOR BAACHI</span>
                <button id="bday-close-btn" class="bday-close-btn" type="button">Close Card ✕</button>
              </div>
              <div class="letter-card">
                <h3>${escapeHtml(letter.greeting || `Happy Birthday, ${cfg.recipientName}!`)}</h3>
                ${paragraphsHtml}
                <p class="letter-closing">${escapeHtml(letter.closing || `With love, ${cfg.senderName}`)}</p>
                ${letter.byline ? `<p class="letter-byline">${escapeHtml(letter.byline)}</p>` : ""}
              </div>
            </div>
          </article>
        </section>

        <!-- A Walk Down Memory Lane (Polaroid String Carousel) -->
        <section class="memory-lane-section">
          <div class="memory-lane-header">
            <h3>${escapeHtml(memLane.heading || "A walk down memory lane")}</h3>
            <p class="memory-lane-sub">${escapeHtml(memLane.subtitle || "swipe through 📸")}</p>
          </div>
          <div class="memory-string-stage">
            <div class="fairy-wire" aria-hidden="true">${bulbsHtml}</div>
            <div id="polaroid-track" class="polaroid-track" role="region" aria-label="Memory lane photo carousel">
              ${polaroidsHtml}
            </div>
          </div>
          <div id="memory-dots" class="memory-dots">${dotsHtml}</div>
        </section>

        <!-- Final Closing Birthday Wish -->
        <section class="final-closing-card">
          ${finalClosing.heading ? `<h3>${escapeHtml(finalClosing.heading)}</h3>` : ""}
          <p class="final-closing-body">${escapeHtml(finalClosing.message)}</p>
          <p class="final-closing-sign">${escapeHtml(finalClosing.signature)}</p>
        </section>
      </div>
    `;
  }

  function bindEpisodeEvents(sectionEl, ep) {
    // Reaction buttons
    sectionEl.querySelectorAll("[data-react-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.reactId;
        savedState.reactions[id] = (savedState.reactions[id] || 0) + 1;
        persistState();
        const span = btn.querySelector(".react-count");
        if (span) span.textContent = String(savedState.reactions[id]);
        launchConfetti(14);
      });
    });

    let isAdvancingEpisode = false;
    const videoCards = Array.from(sectionEl.querySelectorAll(".video-card"));

    // Title Cover Boxes: reveal hidden video inside the box on click
    videoCards.forEach((card) => {
      const cover = card.querySelector(".video-cover-face");
      const closeBtn = card.querySelector(".close-video-btn");
      const vid = card.querySelector("video");

      const openCover = () => {
        isAdvancingEpisode = true;
        episodeStageEl.querySelectorAll("video").forEach((other) => {
          if (other !== vid) other.pause();
        });
        videoCards.forEach((otherCard) => {
          if (otherCard !== card) otherCard.classList.remove("is-open", "is-playing");
        });
        card.classList.add("is-open");
        launchConfetti(28);
        if (vid) {
          pauseBackgroundMusicForMedia();
          vid.currentTime = 0;
          vid.play().catch(() => {});
        }
        isAdvancingEpisode = false;
      };

      if (cover) {
        cover.addEventListener("click", openCover);
        cover.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openCover();
          }
        });
      }

      if (closeBtn) {
        closeBtn.addEventListener("click", () => {
          if (vid) vid.pause();
          card.classList.remove("is-open", "is-playing");
          resumeBackgroundMusicAfterMedia();
        });
      }
    });

    // Video pause/music coordination, zero-lag auto-advance & stage spotlight
    const allStageVideos = episodeStageEl.querySelectorAll("video");
    sectionEl.querySelectorAll("video").forEach((vid) => {
      const card = vid.closest(".video-card");
      vid.addEventListener("play", () => {
        isAdvancingEpisode = true;
        allStageVideos.forEach((other) => {
          if (other !== vid) other.pause();
        });
        episodeStageEl.querySelectorAll(".video-card").forEach((c) => c.classList.remove("is-playing"));
        if (card) card.classList.add("is-playing");
        pauseBackgroundMusicForMedia();
        launchConfetti(24);

        // Pre-buffer only the immediate next episode for zero-lag transition
        const currentIndex = card ? videoCards.indexOf(card) : -1;
        if (currentIndex >= 0) {
          for (let i = currentIndex + 1; i < videoCards.length; i++) {
            const upcomingVid = videoCards[i].querySelector("video");
            if (upcomingVid) {
              if (upcomingVid.preload !== "auto") {
                upcomingVid.preload = "auto";
              }
              break;
            }
          }
        }

        isAdvancingEpisode = false;
      });
      vid.addEventListener("pause", () => {
        if (card) card.classList.remove("is-playing");
        if (!vid.ended && !isAdvancingEpisode) {
          resumeBackgroundMusicAfterMedia();
        }
      });
      vid.addEventListener("ended", () => {
        if (card) card.classList.remove("is-playing");
        launchConfetti(40);

        const currentIndex = card ? videoCards.indexOf(card) : -1;
        let nextCard = null;
        let nextVid = null;
        if (currentIndex >= 0) {
          for (let i = currentIndex + 1; i < videoCards.length; i++) {
            const candidateVid = videoCards[i].querySelector("video");
            if (candidateVid) {
              nextCard = videoCards[i];
              nextVid = candidateVid;
              break;
            }
          }
        }

        if (nextCard && nextVid) {
          isAdvancingEpisode = true;
          if (card) card.classList.remove("is-open", "is-playing");
          nextCard.classList.add("is-open", "is-playing");
          nextVid.currentTime = 0;
          nextVid.play().catch(() => {});
          nextCard.scrollIntoView({ behavior: "smooth", block: "center" });
          isAdvancingEpisode = false;
        } else {
          // All episodes finished — tuck last cover and seamlessly resume Darasal!
          if (card) card.classList.remove("is-open", "is-playing");
          resumeBackgroundMusicAfterMedia();
        }
      });
    });

    // Flip cards (Straight From My Heart)
    sectionEl.querySelectorAll(".flip-card").forEach((card) => {
      const toggleFlip = () => card.classList.toggle("flipped");
      card.addEventListener("click", toggleFlip);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggleFlip();
        }
      });
    });

    // Finale Panda Video / Speaker, Cake & Wishes
    if (ep.type === "finale") {
      const pandaStage = sectionEl.querySelector("#panda-wish-stage");
      const pandaAvatarBtn = sectionEl.querySelector("#panda-avatar-btn");
      const pandaSpeakBtn = sectionEl.querySelector("#panda-speak-btn");
      const pandaVoiceStatus = sectionEl.querySelector("#panda-voice-status");
      const pandaOpenImg = sectionEl.querySelector("#panda-img-open");
      const pandaWishVideo = sectionEl.querySelector("#panda-wish-video");
      const pandaCfg = ep.pandaWish || {
        text: "Happy Birthday Riddhima! May your day be filled with lots of joy and laughter! 🎂🎉"
      };

      if (pandaWishVideo) {
        pandaWishVideo.addEventListener("play", () => {
          episodeStageEl.querySelectorAll("video").forEach((other) => {
            if (other !== pandaWishVideo) other.pause();
          });
          pauseBackgroundMusicForMedia();
          if (pandaStage) pandaStage.classList.add("is-speaking");
          launchConfetti(26);
        });
        pandaWishVideo.addEventListener("pause", () => {
          if (pandaStage) pandaStage.classList.remove("is-speaking");
          resumeBackgroundMusicAfterMedia();
        });
        pandaWishVideo.addEventListener("ended", () => {
          if (pandaStage) pandaStage.classList.remove("is-speaking");
          launchConfetti(90);
          resumeBackgroundMusicAfterMedia();
        });
      } else {
        let pandaAudioEl = null;
      let pandaAnalyser = null;
      let pandaSourceNode = null;
      let pandaLipRaf = null;
      let pandaFallbackTimer = null;

      const stopLipSync = () => {
        if (pandaLipRaf) {
          cancelAnimationFrame(pandaLipRaf);
          pandaLipRaf = null;
        }
        if (pandaFallbackTimer) {
          clearInterval(pandaFallbackTimer);
          pandaFallbackTimer = null;
        }
        if (pandaOpenImg) pandaOpenImg.style.opacity = "0";
      };

      const startLipSync = () => {
        stopLipSync();
        if (!pandaOpenImg) return;

        if (pandaAnalyser) {
          const data = new Uint8Array(pandaAnalyser.frequencyBinCount);
          const tick = () => {
            if (!pandaStage.classList.contains("is-speaking")) {
              stopLipSync();
              return;
            }
            pandaAnalyser.getByteFrequencyData(data);
            // Focus on speech formant range (bins 2..28)
            let sum = 0;
            const end = Math.min(28, data.length);
            for (let i = 2; i < end; i++) sum += data[i];
            const avg = sum / Math.max(1, end - 2);
            const openness = Math.min(1, Math.max(0, (avg - 14) / 55));
            pandaOpenImg.style.opacity = openness.toFixed(2);
            pandaLipRaf = requestAnimationFrame(tick);
          };
          pandaLipRaf = requestAnimationFrame(tick);
          return;
        }

        // Rhythmic fallback if AudioContext analyser is unavailable
        let phase = 0;
        pandaFallbackTimer = setInterval(() => {
          if (!pandaStage.classList.contains("is-speaking")) {
            stopLipSync();
            return;
          }
          phase += 1;
          pandaOpenImg.style.opacity = phase % 2 === 0 ? "0.95" : "0.15";
        }, 125);
      };

      const stopPandaSpeaking = () => {
        stopLipSync();
        if (pandaStage) pandaStage.classList.remove("is-speaking");
        if (pandaSpeakBtn) pandaSpeakBtn.textContent = "🔊 पांडा की आवाज़ सुनें";
      };

      const pickCuteVoice = () => {
        if (!("speechSynthesis" in window)) return null;
        const voices = window.speechSynthesis.getVoices() || [];
        const preferredPatterns = [
          /google.*हिन्दी|google.*hindi/i,
          /swara/i,
          /kalpana/i,
          /lekha/i,
          /^hi[-_]?in$/i,
          /heera/i,
          /neerja/i,
          /zira/i,
          /female|woman|girl|samantha|victoria|aria|jenny/i
        ];
        for (const pat of preferredPatterns) {
          const match = voices.find((v) => pat.test(v.name) || pat.test(v.lang));
          if (match) return match;
        }
        return voices.find((v) => /hi/i.test(v.lang)) || voices.find((v) => /en-in/i.test(v.lang)) || voices[0] || null;
      };

      const speakPandaWish = () => {
        if (!pandaStage) return;
        pauseBackgroundMusic();
        episodeStageEl.querySelectorAll("video").forEach((v) => v.pause());

        // If already speaking, stop cleanly
        if (pandaStage.classList.contains("is-speaking")) {
          if (pandaAudioEl) {
            pandaAudioEl.pause();
            pandaAudioEl.currentTime = 0;
          }
          if ("speechSynthesis" in window) window.speechSynthesis.cancel();
          stopPandaSpeaking();
          return;
        }

        pandaStage.classList.add("is-speaking");
        if (pandaSpeakBtn) pandaSpeakBtn.textContent = "🐼 पांडा बोल रहा है... (रोकने के लिए दबाएँ)";
        launchConfetti(36);

        // Priority 1: custom audio file if provided in config.js
        if (pandaCfg.audioSrc && pandaCfg.audioSrc.trim()) {
          if (pandaVoiceStatus) pandaVoiceStatus.textContent = "🎙️ बाबू पांडा बोल रहा है! 🐼💖";
          if (!pandaAudioEl) {
            pandaAudioEl = new Audio(pandaCfg.audioSrc);
            pandaAudioEl.addEventListener("ended", () => {
              stopPandaSpeaking();
              launchConfetti(45);
            });
            pandaAudioEl.addEventListener("error", stopPandaSpeaking);
          }

          // Connect Web Audio Analyser for real-time audio lip-sync
          try {
            const ctx = ensureAudioCtx();
            if (ctx && !pandaSourceNode) {
              pandaSourceNode = ctx.createMediaElementSource(pandaAudioEl);
              pandaAnalyser = ctx.createAnalyser();
              pandaAnalyser.fftSize = 128;
              pandaAnalyser.smoothingTimeConstant = 0.45;
              pandaSourceNode.connect(pandaAnalyser);
              pandaAnalyser.connect(ctx.destination);
            }
          } catch {
            pandaAnalyser = null;
          }

          pandaAudioEl.currentTime = 0;
          pandaAudioEl.play()
            .then(() => startLipSync())
            .catch(stopPandaSpeaking);
          return;
        }

        // Priority 2: Built-in cute high-pitched panda voice via Web Speech API
        if ("speechSynthesis" in window) {
          window.speechSynthesis.cancel();
          const voice = pickCuteVoice();
          const isIndianVoice = voice && /hi|en-in|hindi|india|swara|neerja|heera|kalpana|lekha/i.test(voice.lang + " " + voice.name);
          const lineToSpeak = isIndianVoice
            ? (pandaCfg.speechTextHindi || pandaCfg.text)
            : (pandaCfg.speechTextPhonetic || pandaCfg.speechText || pandaCfg.text);
          if (pandaVoiceStatus) {
            pandaVoiceStatus.textContent = isIndianVoice
              ? `🎙️ Hindi Voice: ${voice.name}`
              : "💡 Pure Hindi voice plays automatically on mobile phones & Microsoft Edge (this browser only has English voices installed).";
          }
          const utter = new SpeechSynthesisUtterance(lineToSpeak);
          if (voice) {
            utter.voice = voice;
            utter.lang = voice.lang;
          } else {
            utter.lang = "hi-IN";
          }
          utter.pitch = 1.48;
          utter.rate = 0.94;
          utter.volume = 1;

          utter.onend = () => {
            stopPandaSpeaking();
            launchConfetti(45);
          };
          utter.onerror = () => {
            stopPandaSpeaking();
          };
          window.speechSynthesis.speak(utter);
          return;
        }

        // Graceful fallback chime if SpeechSynthesis is unavailable
        playChimeBurst();
        setTimeout(stopPandaSpeaking, 3200);
      };

      if (pandaAvatarBtn) pandaAvatarBtn.addEventListener("click", speakPandaWish);
      if (pandaSpeakBtn) pandaSpeakBtn.addEventListener("click", speakPandaWish);
      }

      const candles = Array.from(sectionEl.querySelectorAll(".candle"));
      const blowAllBtn = sectionEl.querySelector("#blow-all-btn");
      const cakeStatus = sectionEl.querySelector("#cake-status");
      const cakeStageEl = sectionEl.querySelector(".cake-stage");
      const cakeContainerEl = sectionEl.querySelector("#cake-container");

      const checkAllBlown = () => {
        const allOut = candles.every((c) => c.classList.contains("blown"));
        if (allOut) {
          savedState.candlesBlown = true;
          persistState();
          blowAllBtn.textContent = "🔥 Relight Candles";
          cakeStatus.textContent = `🎉 Happy Birthday ${cfg.recipientName}! May every wish come true!`;
          if (cakeContainerEl) {
            cakeContainerEl.classList.remove("cake-cut");
            void cakeContainerEl.offsetWidth;
            cakeContainerEl.classList.add("cake-cut");
          }
        }
      };

      candles.forEach((c) => {
        c.addEventListener("click", () => {
          c.classList.add("blown");
          checkAllBlown();
        });
      });

      blowAllBtn.addEventListener("click", () => {
        const anyLit = candles.some((c) => !c.classList.contains("blown"));
        if (anyLit) {
          candles.forEach((c) => c.classList.add("blown"));
          checkAllBlown();
        } else {
          candles.forEach((c) => c.classList.remove("blown"));
          savedState.candlesBlown = false;
          persistState();
          if (cakeStageEl) cakeStageEl.classList.remove("fireworks-lit");
          if (cakeContainerEl) cakeContainerEl.classList.remove("cake-cut");
          blowAllBtn.textContent = "💨 Blow Out All Candles";
          cakeStatus.textContent = "";
        }
      });

      const polaroidTrack = sectionEl.querySelector("#polaroid-track");
      const memoryDots = Array.from(sectionEl.querySelectorAll("[data-mem-dot]"));
      const polaroidSlides = Array.from(sectionEl.querySelectorAll(".polaroid-slide"));
      if (polaroidTrack && polaroidSlides.length) {
        const setActiveSlide = (activeIdx) => {
          polaroidSlides.forEach((s, i) => s.classList.toggle("is-active", i === activeIdx));
          memoryDots.forEach((d, i) => d.classList.toggle("is-active", i === activeIdx));
        };

        const scrollToSlide = (idx) => {
          const target = polaroidSlides[idx];
          if (!target) return;
          const left = target.offsetLeft - (polaroidTrack.clientWidth - target.clientWidth) / 2;
          polaroidTrack.scrollTo({ left, behavior: "smooth" });
          setActiveSlide(idx);
        };

        let scrollRaf = null;
        polaroidTrack.addEventListener(
          "scroll",
          () => {
            if (scrollRaf) return;
            scrollRaf = requestAnimationFrame(() => {
              scrollRaf = null;
              const center = polaroidTrack.scrollLeft + polaroidTrack.clientWidth / 2;
              let bestIdx = 0;
              let bestDist = Infinity;
              polaroidSlides.forEach((slide, idx) => {
                const slideCenter = slide.offsetLeft + slide.clientWidth / 2;
                const dist = Math.abs(slideCenter - center);
                if (dist < bestDist) {
                  bestDist = dist;
                  bestIdx = idx;
                }
              });
              setActiveSlide(bestIdx);
            });
          },
          { passive: true }
        );

        memoryDots.forEach((dot, idx) => {
          dot.addEventListener("click", () => scrollToSlide(idx));
        });
        polaroidSlides.forEach((slide, idx) => {
          slide.addEventListener("click", () => scrollToSlide(idx));
        });
      }

      // Interactive Foldable Birthday Card open/close
      const bdayCardShell = sectionEl.querySelector("#bday-card-shell");
      const bdayCardCover = sectionEl.querySelector("#bday-card-cover");
      const bdayCardInside = sectionEl.querySelector("#bday-card-inside");
      const bdayCloseBtn = sectionEl.querySelector("#bday-close-btn");
      if (bdayCardShell && bdayCardCover && bdayCardInside) {
        const setCardOpen = (open) => {
          bdayCardShell.classList.toggle("is-open", open);
          bdayCardCover.setAttribute("aria-expanded", open ? "true" : "false");
          bdayCardInside.setAttribute("aria-hidden", open ? "false" : "true");
          if (open) {
            playChimeBurst();
          }
        };
        bdayCardCover.addEventListener("click", () => setCardOpen(true));
        bdayCardCover.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setCardOpen(true);
          }
        });
        if (bdayCloseBtn) {
          bdayCloseBtn.addEventListener("click", () => setCardOpen(false));
        }
      }
    }
  }

  const confettiBurstBtn = document.getElementById("confetti-burst-btn");
  if (confettiBurstBtn) {
    confettiBurstBtn.addEventListener("click", () => {
      launchConfetti(90);
      playChimeBurst();
    });
  }

  // ========================================================================
  // 4. AUDIO ENGINE (MP3 OR BUILT-IN WEB AUDIO SYNTH)
  // ========================================================================

  function ensureAudioCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function playNote(freq, startOffset, duration, gainVal = 0.08, type = "sine") {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playChimeBurst() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      playNote(f, i * 0.08, 0.45, 0.07, "triangle");
    });
  }

  function playHappyBirthdayMelody() {
    // Classic "Happy Birthday" notes in C major
    const notes = [
      [261.63, 0.0, 0.28], [261.63, 0.3, 0.25], [293.66, 0.58, 0.48], [261.63, 1.1, 0.48], [349.23, 1.62, 0.48], [329.63, 2.15, 0.85],
      [261.63, 3.1, 0.28], [261.63, 3.4, 0.25], [293.66, 3.68, 0.48], [261.63, 4.2, 0.48], [392.0, 4.72, 0.48], [349.23, 5.25, 0.85],
      [261.63, 6.2, 0.28], [261.63, 6.5, 0.25], [523.25, 6.78, 0.48], [440.0, 7.3, 0.48], [349.23, 7.82, 0.48], [329.63, 8.34, 0.48], [293.66, 8.86, 0.65],
      [466.16, 9.6, 0.28], [466.16, 9.9, 0.25], [440.0, 10.18, 0.48], [349.23, 10.7, 0.48], [392.0, 11.22, 0.48], [349.23, 11.75, 1.0]
    ];
    notes.forEach(([f, t, d]) => playNote(f, t, d, 0.09, "triangle"));
  }

  function setMusicUi(playing) {
    isMusicPlaying = playing;
    const songTitle = cfg.series.backgroundMusicTitle || "Darasal";
    document.querySelectorAll(".music-icon-sync").forEach((el) => {
      el.textContent = playing ? "🔊" : userMutedMusic ? "🔇" : "🎵";
    });
    document.querySelectorAll(".music-label-sync").forEach((el) => {
      el.textContent = playing ? `${songTitle} • Playing` : userMutedMusic ? `${songTitle} • Muted` : `Play ${songTitle}`;
    });
    const pill = document.getElementById("music-autoplay-pill");
    if (pill) {
      const shouldHide = playing || userMutedMusic || pausedForMedia || customMusicUnavailable;
      pill.classList.toggle("hidden", shouldHide);
    }
  }

  function pauseBackgroundMusic() {
    if (!bgAudio.paused) bgAudio.pause();
    if (ambientLoopTimer) {
      clearInterval(ambientLoopTimer);
      ambientLoopTimer = null;
    }
    setMusicUi(false);
  }

  function pauseBackgroundMusicForMedia() {
    if (isMusicPlaying || !bgAudio.paused) {
      pausedForMedia = true;
    }
    pauseBackgroundMusic();
  }

  function resumeBackgroundMusicAfterMedia() {
    if (!pausedForMedia || userMutedMusic) return;
    const anyVideoPlaying = Array.from(document.querySelectorAll("video")).some((v) => !v.paused && !v.ended);
    if (anyVideoPlaying) return;
    pausedForMedia = false;
    startBackgroundMusic(true);
  }

  let bgAudioInitialized = false;

  async function startBackgroundMusic(isAuto = false) {
    if (userMutedMusic) return;
    const customTrack = cfg.series.backgroundMusic && cfg.series.backgroundMusic.trim();

    if (customTrack && !customMusicUnavailable) {
      const startSec = Math.max(0, Number(cfg.series.backgroundMusicStartSec) || 0);
      if (!bgAudioInitialized) {
        bgAudioInitialized = true;
        if (!bgAudio.getAttribute("src")) {
          bgAudio.src = startSec > 0 ? `${customTrack}#t=${startSec}` : customTrack;
        }
        bgAudio.volume = 0.42;
        bgAudio.loop = startSec === 0;
        bgAudio.addEventListener("loadedmetadata", () => {
          if (startSec > 0 && bgAudio.duration > startSec && bgAudio.currentTime < startSec) {
            bgAudio.currentTime = startSec;
          }
        });
        bgAudio.addEventListener("playing", () => {
          if (!pausedForMedia && !userMutedMusic) {
            setMusicUi(true);
          }
        });
        bgAudio.addEventListener("pause", () => {
          if (!bgAudio.ended) {
            setMusicUi(false);
          }
        });
        bgAudio.addEventListener("ended", () => {
          if (startSec > 0 && !userMutedMusic) {
            bgAudio.currentTime = startSec;
            bgAudio.play().catch(() => {});
          }
        });
        bgAudio.addEventListener("error", () => {
          customMusicUnavailable = true;
          if (!isAuto) {
            startAmbientFallback();
          } else {
            setMusicUi(false);
          }
        }, { once: true });
      }
      if (!bgAudio.paused) {
        setMusicUi(true);
        return;
      }
      try {
        if (startSec > 0 && bgAudio.readyState >= 1 && bgAudio.currentTime < startSec && bgAudio.duration > startSec) {
          bgAudio.currentTime = startSec;
        }
        await bgAudio.play();
        setMusicUi(true);
      } catch {
        setMusicUi(false);
      }
      return;
    }

    if (!isAuto) {
      startAmbientFallback();
    }
  }

  function startAmbientFallback() {
    if (isMusicPlaying) return;
    setMusicUi(true);
    playChimeBurst();
    const padNotes = [261.63, 329.63, 392.0, 493.88, 523.25];
    let step = 0;
    ambientLoopTimer = setInterval(() => {
      playNote(padNotes[step % padNotes.length], 0, 1.1, 0.04, "sine");
      step += 1;
    }, 950);
  }

  function handleMusicToggleClick() {
    if (isMusicPlaying || !bgAudio.paused) {
      userMutedMusic = true;
      pausedForMedia = false;
      pauseBackgroundMusic();
    } else {
      userMutedMusic = false;
      pausedForMedia = false;
      startBackgroundMusic(false);
    }
  }

  if (musicToggleBtn) musicToggleBtn.addEventListener("click", handleMusicToggleClick);
  const lockMusicBtn = document.getElementById("lock-music-btn");
  if (lockMusicBtn) lockMusicBtn.addEventListener("click", handleMusicToggleClick);
  const floatMusicBtn = document.getElementById("music-float-btn");
  if (floatMusicBtn) floatMusicBtn.addEventListener("click", handleMusicToggleClick);

  function initSiteWideBackgroundMusic() {
    setMusicUi(!bgAudio.paused);

    const tryAutoPlay = async () => {
      if (userMutedMusic || pausedForMedia || customMusicUnavailable) return false;
      const anyVideoPlaying = Array.from(document.querySelectorAll("video")).some((v) => !v.paused && !v.ended);
      if (anyVideoPlaying) return false;
      await startBackgroundMusic(true);
      return !bgAudio.paused;
    };

    // Attempt immediate autoplay as soon as page opens and when audio is buffered
    tryAutoPlay();
    bgAudio.addEventListener("canplay", () => {
      if (bgAudio.paused && !userMutedMusic && !pausedForMedia) {
        tryAutoPlay();
      }
    }, { once: true });

    // On iOS Safari / strict browsers, audio.play() must be called synchronously inside touchend/click/keydown
    const removeGestureListeners = () => {
      document.removeEventListener("touchend", unlockOnGesture, true);
      document.removeEventListener("click", unlockOnGesture, true);
      document.removeEventListener("keydown", unlockOnGesture, true);
    };
    const unlockOnGesture = (e) => {
      if (
        e.target &&
        e.target.closest &&
        e.target.closest("#music-toggle-btn, #lock-music-btn, #music-float-btn, #music-autoplay-pill, video")
      ) {
        return;
      }
      if (userMutedMusic || pausedForMedia || customMusicUnavailable) return;
      const anyVideoPlaying = Array.from(document.querySelectorAll("video")).some((v) => !v.paused && !v.ended);
      if (anyVideoPlaying) return;
      const p = startBackgroundMusic(true);
      Promise.resolve(p).then(() => {
        if (!bgAudio.paused) {
          removeGestureListeners();
        }
      });
    };
    document.addEventListener("touchend", unlockOnGesture, { capture: true, passive: true });
    document.addEventListener("click", unlockOnGesture, { capture: true, passive: true });
    document.addEventListener("keydown", unlockOnGesture, { capture: true, passive: true });

    const autoplayPill = document.getElementById("music-autoplay-pill");
    if (autoplayPill) {
      autoplayPill.addEventListener("click", () => {
        userMutedMusic = false;
        pausedForMedia = false;
        startBackgroundMusic(false).then(() => {
          if (!bgAudio.paused) removeGestureListeners();
        });
      });
    }
  }

  // ========================================================================
  // 5. STARFIELD, FIRECRACKERS, LIGHT FLASHES & CONFETTI CANVAS
  // ========================================================================

  const canvas = document.getElementById("fx-canvas");
  const ctx2d = canvas.getContext("2d");
  let particles = [];
  let rockets = [];
  let sparks = [];
  let lightFlashes = [];
  let stars = [];
  let fallingLilies = [];

  function createFallingLily(randomY = false) {
    const isPink = Math.random() < 0.56;
    const isPetal = Math.random() < 0.25;
    return {
      x: Math.random() * (canvas.width || window.innerWidth),
      y: randomY
        ? Math.random() * (canvas.height || window.innerHeight)
        : -(Math.random() * 80 + 24),
      size: isPetal ? Math.random() * 6 + 8 : Math.random() * 7 + 12,
      vy: Math.random() * 0.85 + 0.55,
      vxDrift: (Math.random() - 0.5) * 0.35,
      swayAmp: Math.random() * 0.7 + 0.3,
      swayFreq: Math.random() * 0.018 + 0.008,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      drot: (Math.random() - 0.5) * 0.018,
      tiltPhase: Math.random() * Math.PI * 2,
      tiltSpeed: Math.random() * 0.02 + 0.01,
      alpha: isPetal ? Math.random() * 0.22 + 0.45 : Math.random() * 0.22 + 0.58,
      isPink,
      isPetal
    };
  }

  function drawLilyFlower(ctx, f) {
    ctx.save();
    ctx.globalAlpha = f.alpha;
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    const tilt = 0.76 + 0.24 * Math.sin(f.tiltPhase);
    ctx.scale(1, tilt);

    if (f.isPetal) {
      const len = f.size;
      const wid = f.size * 0.46;
      const grad = ctx.createLinearGradient(0, -len, 0, len * 0.4);
      if (f.isPink) {
        grad.addColorStop(0, "#ffd6e8");
        grad.addColorStop(0.55, "#ff7eb6");
        grad.addColorStop(1, "#e63b82");
      } else {
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.7, "#fff4f8");
        grad.addColorStop(1, "#f7b2cf");
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.bezierCurveTo(wid, -len * 0.35, wid, len * 0.35, 0, len * 0.45);
      ctx.bezierCurveTo(-wid, len * 0.35, -wid, -len * 0.35, 0, -len);
      ctx.fill();
      ctx.restore();
      return;
    }

    const r = f.size;
    // Soft luminous aura behind each falling lily
    ctx.shadowColor = f.isPink ? "rgba(255, 130, 185, 0.38)" : "rgba(255, 255, 255, 0.34)";
    ctx.shadowBlur = 8;

    // 6 pointed lily petals
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      const grad = ctx.createLinearGradient(0, 0, 0, -r);
      if (f.isPink) {
        grad.addColorStop(0, "#e63b82");
        grad.addColorStop(0.45, "#ff8fc2");
        grad.addColorStop(1, "#ffe6f2");
      } else {
        grad.addColorStop(0, "#f5b8d1");
        grad.addColorStop(0.32, "#fff8fb");
        grad.addColorStop(1, "#ffffff");
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(r * 0.34, -r * 0.25, r * 0.3, -r * 0.72, 0, -r);
      ctx.bezierCurveTo(-r * 0.3, -r * 0.72, -r * 0.34, -r * 0.25, 0, 0);
      ctx.fill();

      // Delicate midrib line on each petal
      ctx.shadowBlur = 0;
      ctx.strokeStyle = f.isPink ? "rgba(255, 225, 240, 0.45)" : "rgba(244, 150, 190, 0.38)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.12);
      ctx.lineTo(0, -r * 0.78);
      ctx.stroke();
      ctx.restore();
    }

    // Golden lily stamens in the center
    ctx.shadowBlur = 0;
    for (let s = 0; s < 5; s++) {
      const ang = (s * Math.PI * 2) / 5 + 0.2;
      const sx = Math.cos(ang) * (r * 0.26);
      const sy = Math.sin(ang) * (r * 0.26);
      ctx.strokeStyle = "rgba(255, 232, 165, 0.85)";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.1, r * 0.08), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    stars = Array.from({ length: 48 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 1.6 + 0.5,
      a: Math.random() * 0.6 + 0.2,
      da: (Math.random() - 0.5) * 0.015
    }));
    const targetLilies = Math.min(28, Math.max(16, Math.floor((canvas.width * canvas.height) / 48000)));
    if (fallingLilies.length === 0) {
      fallingLilies = Array.from({ length: targetLilies }, () => createFallingLily(true));
    } else if (fallingLilies.length < targetLilies) {
      while (fallingLilies.length < targetLilies) fallingLilies.push(createFallingLily(true));
    } else if (fallingLilies.length > targetLilies) {
      fallingLilies.length = targetLilies;
    }
  }

  function playFirecrackerPop() {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    try {
      const duration = 0.18;
      const bufSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.22));
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 950;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.16, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
    } catch {
      // Ignore audio errors
    }
  }

  function explodeFirecracker(x, y, paletteColor) {
    const palette = [paletteColor, "#ffd166", "#ffffff", "#ff6b9d", "#56cfe1", "#c77dff"];
    lightFlashes.push({
      x,
      y,
      radius: Math.max(canvas.width, canvas.height) * 0.45,
      color: paletteColor,
      alpha: 0.72
    });
    playFirecrackerPop();

    const sparkCount = 72;
    for (let i = 0; i < sparkCount; i++) {
      const angle = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.18;
      const speed = Math.random() * 7.5 + 2.2;
      const color = palette[Math.floor(Math.random() * palette.length)];
      sparks.push({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        size: Math.random() * 2.6 + 1.8,
        life: 1,
        decay: Math.random() * 0.014 + 0.012
      });
    }
  }

  function launchFirecrackerRocket(xRatio, targetYRatio, color) {
    const startX = canvas.width * xRatio;
    const targetY = canvas.height * targetYRatio;
    rockets.push({
      x: startX,
      y: canvas.height + 10,
      px: startX,
      py: canvas.height + 10,
      vx: (Math.random() - 0.5) * 2.2,
      vy: -(Math.random() * 5 + 11.5),
      targetY,
      color
    });
  }

  function launchFireworksShow() {
    const colors = ["#ffd166", "#ff6b9d", "#56cfe1", "#c77dff", "#ff9e00", "#ffffff"];
    // Immediate bright light burst at center + 10 staggered rockets
    lightFlashes.push({
      x: canvas.width * 0.5,
      y: canvas.height * 0.42,
      radius: Math.max(canvas.width, canvas.height) * 0.8,
      color: "#fff3c4",
      alpha: 0.85
    });

    const scheduleMs = [0, 120, 240, 550, 900, 1300, 1750, 2200, 2750, 3350];
    scheduleMs.forEach((delay, idx) => {
      setTimeout(() => {
        const xRatio = 0.16 + ((idx * 0.19) % 0.72);
        const targetYRatio = 0.18 + (idx % 3) * 0.1;
        launchFirecrackerRocket(xRatio, targetYRatio, colors[idx % colors.length]);
      }, delay);
    });
  }

  function launchConfetti(count = 60) {
    const colors = ["#ff6b9d", "#ffd166", "#c77dff", "#56cfe1", "#ffffff", "#ff9ebb"];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 6 + 2.5;
      particles.push({
        x: canvas.width * (0.25 + Math.random() * 0.5),
        y: canvas.height * (0.2 + Math.random() * 0.35),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3,
        size: Math.random() * 6 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
        decay: Math.random() * 0.012 + 0.008,
        rot: Math.random() * Math.PI,
        drot: (Math.random() - 0.5) * 0.2
      });
    }
  }

  function launchConfettiCannons() {
    const colors = ["#ff6b9d", "#ffd166", "#c77dff", "#56cfe1", "#ffffff", "#ff9ebb"];
    [0.08, 0.92].forEach((sideX) => {
      const dir = sideX < 0.5 ? 1 : -1;
      for (let i = 0; i < 45; i++) {
        particles.push({
          x: canvas.width * sideX,
          y: canvas.height * 0.78,
          vx: dir * (Math.random() * 8 + 3),
          vy: -(Math.random() * 11 + 5),
          size: Math.random() * 7 + 4,
          color: colors[Math.floor(Math.random() * colors.length)],
          life: 1,
          decay: Math.random() * 0.01 + 0.007,
          rot: Math.random() * Math.PI,
          drot: (Math.random() - 0.5) * 0.25
        });
      }
    });
  }

  function animateCanvas() {
    ctx2d.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle twinkling stars
    for (const s of stars) {
      s.a += s.da;
      if (s.a <= 0.15 || s.a >= 0.85) s.da *= -1;
      ctx2d.fillStyle = `rgba(255, 240, 250, ${s.a.toFixed(2)})`;
      ctx2d.beginPath();
      ctx2d.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx2d.fill();
    }

    // Live falling white & pink lily flowers
    for (let i = 0; i < fallingLilies.length; i++) {
      const f = fallingLilies[i];
      f.phase += f.swayFreq;
      f.tiltPhase += f.tiltSpeed;
      f.x += f.vxDrift + Math.sin(f.phase) * f.swayAmp;
      f.y += f.vy;
      f.rot += f.drot;
      if (f.y > canvas.height + 36) {
        fallingLilies[i] = createFallingLily(false);
      } else if (f.x < -36) {
        f.x = canvas.width + 24;
      } else if (f.x > canvas.width + 36) {
        f.x = -24;
      }
      drawLilyFlower(ctx2d, f);
    }

    // Bright radial light flashes from firecrackers
    lightFlashes = lightFlashes.filter((f) => f.alpha > 0.01);
    for (const f of lightFlashes) {
      const grad = ctx2d.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius);
      grad.addColorStop(0, "rgba(255, 252, 230, " + f.alpha.toFixed(2) + ")");
      grad.addColorStop(0.35, "rgba(255, 209, 102, " + (f.alpha * 0.5).toFixed(2) + ")");
      grad.addColorStop(1, "rgba(255, 107, 157, 0)");
      ctx2d.fillStyle = grad;
      ctx2d.fillRect(0, 0, canvas.width, canvas.height);
      f.alpha *= 0.91;
    }

    // Firecracker rockets rising
    const nextRockets = [];
    for (const r of rockets) {
      r.px = r.x;
      r.py = r.y;
      r.x += r.vx;
      r.y += r.vy;
      r.vy += 0.16;

      ctx2d.save();
      ctx2d.strokeStyle = r.color;
      ctx2d.lineWidth = 3;
      ctx2d.shadowColor = r.color;
      ctx2d.shadowBlur = 14;
      ctx2d.beginPath();
      ctx2d.moveTo(r.px, r.py);
      ctx2d.lineTo(r.x, r.y);
      ctx2d.stroke();
      ctx2d.restore();

      if (r.y <= r.targetY || r.vy >= -1.2) {
        explodeFirecracker(r.x, r.y, r.color);
      } else {
        nextRockets.push(r);
      }
    }
    rockets = nextRockets;

    // Glowing firecracker sparks
    sparks = sparks.filter((sp) => sp.life > 0);
    if (sparks.length) {
      ctx2d.save();
      ctx2d.globalCompositeOperation = "lighter";
      for (const sp of sparks) {
        sp.px = sp.x;
        sp.py = sp.y;
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vx *= 0.97;
        sp.vy = sp.vy * 0.97 + 0.08;
        sp.life -= sp.decay;

        ctx2d.globalAlpha = Math.max(0, sp.life);
        ctx2d.strokeStyle = sp.color;
        ctx2d.lineWidth = sp.size;
        ctx2d.shadowColor = sp.color;
        ctx2d.shadowBlur = 12;
        ctx2d.beginPath();
        ctx2d.moveTo(sp.px, sp.py);
        ctx2d.lineTo(sp.x, sp.y);
        ctx2d.stroke();
      }
      ctx2d.restore();
    }

    // Confetti particles
    particles = particles.filter((p) => p.life > 0);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.14; // gravity
      p.rot += p.drot;
      p.life -= p.decay;

      ctx2d.save();
      ctx2d.globalAlpha = Math.max(0, p.life);
      ctx2d.translate(p.x, p.y);
      ctx2d.rotate(p.rot);
      ctx2d.fillStyle = p.color;
      ctx2d.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
      ctx2d.restore();
    }

    requestAnimationFrame(animateCanvas);
  }

  // ========================================================================
  // BOOT
  // ========================================================================

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  animateCanvas();

  checkUrlPreview();
  populateStaticCopy();
  initSiteWideBackgroundMusic();
  if ("speechSynthesis" in window) {
    window.speechSynthesis.getVoices();
  }

  syncServerTime().finally(() => {
    if (isPreviewMode || getNowMs() >= unlockMs) {
      unlockSite(getNowMs() >= unlockMs);
    } else {
      updateCountdown();
    }
    countdownInterval = setInterval(updateCountdown, 500);
  });
})();
