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
  const prevEpBtn = document.getElementById("prev-ep-btn");
  const nextEpBtn = document.getElementById("next-ep-btn");
  const epCounterEl = document.getElementById("ep-counter");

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
      return raw ? JSON.parse(raw) : { reactions: {}, customWishes: [], candlesBlown: false };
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
    document.getElementById("preview-banner-date").textContent = unlockLabel;

    document.getElementById("nav-show-title").textContent = cfg.series.showTitle;
    document.getElementById("hero-season-label").textContent = cfg.series.seasonLabel;
    const displayName = cfg.nickname
      ? `${cfg.recipientName} (${cfg.nickname})`
      : cfg.recipientName;
    document.getElementById("hero-title").textContent = `Happy Birthday, ${displayName}!`;
    document.getElementById("hero-tagline").textContent = cfg.series.tagline;
    document.getElementById("footer-name").textContent = displayName;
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

    if (isPreviewMode && getNowMs() < unlockMs) {
      previewBanner.classList.remove("hidden");
    } else {
      previewBanner.classList.add("hidden");
    }

    document.title = `🎂 Happy Birthday ${cfg.recipientName}! • ${cfg.series.showTitle}`;
    renderEpisodeTabs();
    renderEpisode(currentEpisodeIndex);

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

  document.getElementById("exit-preview-btn").addEventListener("click", () => {
    showLockScreenPreview();
  });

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

  function renderEpisodeTabs() {
    episodeTabsEl.innerHTML = cfg.episodes
      .map(
        (ep, idx) => `
        <button
          class="ep-tab ${idx === currentEpisodeIndex ? "active" : ""}"
          data-ep-idx="${idx}"
          type="button"
        >
          <span class="ep-tab-num">${escapeHtml(ep.number)}</span>
          <span class="ep-tab-title">${escapeHtml(ep.title)}</span>
        </button>
      `
      )
      .join("");

    episodeTabsEl.querySelectorAll(".ep-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.epIdx);
        switchEpisode(idx);
      });
    });
  }

  function switchEpisode(idx) {
    if (idx < 0 || idx >= cfg.episodes.length) return;
    currentEpisodeIndex = idx;
    renderEpisodeTabs();
    renderEpisode(idx);
    episodeStageEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderEpisode(idx) {
    const ep = cfg.episodes[idx];
    if (!ep) return;

    const headerHtml = `
      <div class="episode-header">
        <div>
          <span class="pill-badge">${escapeHtml(ep.number)}</span>
          <h2>${escapeHtml(ep.title)}</h2>
          <p>${escapeHtml(ep.subtitle)}</p>
        </div>
        <span class="duration-chip">${escapeHtml(ep.duration || "Featured")}</span>
      </div>
    `;

    let bodyHtml = "";
    if (ep.type === "funny-gallery") {
      bodyHtml = renderFunnyGallery(ep);
    } else if (ep.type === "video-series") {
      bodyHtml = renderVideoSeries(ep);
    } else if (ep.type === "memory-cards") {
      bodyHtml = renderMemoryCards(ep);
    } else if (ep.type === "finale") {
      bodyHtml = renderFinale(ep);
    }

    episodeStageEl.innerHTML = headerHtml + bodyHtml;
    bindEpisodeEvents(ep);

    prevEpBtn.disabled = idx === 0;
    nextEpBtn.disabled = idx === cfg.episodes.length - 1;
    epCounterEl.textContent = `Episode ${idx + 1} of ${cfg.episodes.length}`;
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
      .map((vid) => {
        const count = getReactionCount(vid.id);
        const hasRealVideo = Boolean(vid.videoSrc && vid.videoSrc.trim());
        return `
          <article class="video-card">
            <div class="video-wrap">
              ${
                hasRealVideo
                  ? `<video controls playsinline preload="metadata" ${vid.poster ? `poster="${escapeHtml(vid.poster)}"` : ""}>
                       <source src="${escapeHtml(vid.videoSrc)}" type="video/mp4" />
                       Your browser does not support HTML5 video.
                     </video>`
                  : `<img src="${escapeHtml(vid.poster)}" alt="${escapeHtml(vid.title)}" />
                     <div class="video-demo-overlay">
                       <button
                         class="video-play-circle"
                         type="button"
                         data-demo-video="${escapeHtml(vid.title)}"
                         aria-label="Preview video slot"
                       >▶</button>
                     </div>`
              }
            </div>
            <div class="card-body">
              <div class="video-meta-row">
                <span class="video-badge-inline">${escapeHtml(vid.badge)}</span>
                ${vid.durationLabel ? `<span class="video-quality-pill">${escapeHtml(vid.durationLabel)}</span>` : ""}
              </div>
              <h3>${escapeHtml(vid.title)}</h3>
              <p>${escapeHtml(vid.caption)}</p>
              <div class="card-footer-row">
                <span class="chaos-chip">🎬 Series Reel</span>
                <button class="react-btn" type="button" data-react-id="${escapeHtml(vid.id)}">
                  💖 Cute! <span class="react-count">${count > 0 ? count : ""}</span>
                </button>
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
    const numCandles = Math.max(1, Math.min(7, Number(cfg.series.cakeCandles) || 5));
    const candlesHtml = Array.from({ length: numCandles }, (_, i) => {
      const blownClass = savedState.candlesBlown ? "blown" : "";
      return `<button class="candle ${blownClass}" type="button" data-candle-idx="${i}" aria-label="Blow out candle ${i + 1}">
                <span class="candle-flame"></span>
              </button>`;
    }).join("");

    const allWishes = [...(ep.wishesWall || []), ...(savedState.customWishes || [])];
    const wishesHtml = allWishes
      .map(
        (w) => `
        <div class="wish-note">
          <div class="wish-note-top">
            <span class="wish-from">${escapeHtml(w.from)}</span>
            <span class="wish-badge">${escapeHtml(w.badge || "Birthday Wish")}</span>
          </div>
          <p style="margin:0;color:var(--text-muted);">${escapeHtml(w.message)}</p>
        </div>
      `
      )
      .join("");

    const letter = ep.letter || {};
    const paragraphsHtml = (letter.paragraphs || [])
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join("");

    return `
      <div class="finale-grid">
        <!-- Interactive Cake -->
        <section class="cake-stage">
          <h3>Make a Midnight Wish, ${escapeHtml(cfg.recipientName)}! 🎂</h3>
          <p>Tap the candles (or press the button below) to blow them out!</p>

          <div class="cake-container">
            <div class="candles-row" id="candles-row">${candlesHtml}</div>
            <div class="cake-top-tier"></div>
            <div class="cake-bottom-tier"></div>
            <div class="cake-plate"></div>
          </div>

          <button id="blow-all-btn" class="btn-primary" type="button">
            ${savedState.candlesBlown ? "🔥 Relight Candles" : "💨 Blow Out All Candles"}
          </button>
          <div id="cake-status" class="cake-status">
            ${savedState.candlesBlown ? "🎉 Wish made! Happy Birthday!!" : ""}
          </div>
        </section>

        <!-- Heartfelt Birthday Letter -->
        <section class="letter-card">
          <h3>${escapeHtml(letter.greeting || `Happy Birthday, ${cfg.recipientName}!`)}</h3>
          ${paragraphsHtml}
          <p class="letter-closing">${escapeHtml(letter.closing || `With love, ${cfg.senderName}`)}</p>
        </section>

        <!-- Birthday Wishes Wall -->
        <section class="wishes-section">
          <div class="wishes-header">
            <h3>💌 Birthday Wishes Wall</h3>
            <span class="pill-badge">${allWishes.length} Wishes</span>
          </div>
          <div id="wishes-grid" class="wishes-grid">${wishesHtml}</div>

          <form id="wish-form" class="wish-composer">
            <input id="wish-name-input" type="text" placeholder="Your name..." maxlength="32" required />
            <input id="wish-msg-input" type="text" placeholder="Write a birthday wish or thank-you note..." maxlength="220" required />
            <button class="btn-primary" type="submit">Post Wish ✨</button>
          </form>
        </section>
      </div>
    `;
  }

  function bindEpisodeEvents(ep) {
    // Reaction buttons (Episode 1 & 2)
    episodeStageEl.querySelectorAll("[data-react-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.reactId;
        savedState.reactions[id] = (savedState.reactions[id] || 0) + 1;
        persistState();
        const span = btn.querySelector(".react-count");
        if (span) span.textContent = String(savedState.reactions[id]);
        launchConfetti(14);
      });
    });

    // Video pause/music coordination & stage spotlight
    const videos = episodeStageEl.querySelectorAll("video");
    videos.forEach((vid) => {
      const card = vid.closest(".video-card");
      vid.addEventListener("play", () => {
        videos.forEach((other) => {
          if (other !== vid) other.pause();
        });
        episodeStageEl.querySelectorAll(".video-card").forEach((c) => c.classList.remove("is-playing"));
        if (card) card.classList.add("is-playing");
        pauseBackgroundMusic();
        launchConfetti(24);
      });
      vid.addEventListener("pause", () => {
        if (card) card.classList.remove("is-playing");
      });
      vid.addEventListener("ended", () => {
        if (card) card.classList.remove("is-playing");
        launchConfetti(40);
      });
    });

    episodeStageEl.querySelectorAll("[data-demo-video]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const title = btn.dataset.demoVideo;
        const overlay = btn.closest(".video-demo-overlay");
        overlay.classList.add("revealed");
        overlay.innerHTML = `
          <div style="padding:12px;">
            <div style="font-size:2rem;margin-bottom:6px;">🎬✨</div>
            <strong>${escapeHtml(title)}</strong>
            <p style="margin:6px 0 0;font-size:0.84rem;color:#ffd5e4;">
              Video slot ready! Put her MP4 file in <code>media/videos/</code> and add its path in <code>config.js</code>.
            </p>
          </div>
        `;
        launchConfetti(16);
      });
    });

    // Flip cards (Episode 3)
    episodeStageEl.querySelectorAll(".flip-card").forEach((card) => {
      const toggleFlip = () => card.classList.toggle("flipped");
      card.addEventListener("click", toggleFlip);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggleFlip();
        }
      });
    });

    // Finale Cake & Wishes (Episode 4)
    if (ep.type === "finale") {
      const candles = Array.from(episodeStageEl.querySelectorAll(".candle"));
      const blowAllBtn = document.getElementById("blow-all-btn");
      const cakeStatus = document.getElementById("cake-status");

      const checkAllBlown = () => {
        const allOut = candles.every((c) => c.classList.contains("blown"));
        if (allOut) {
          savedState.candlesBlown = true;
          persistState();
          blowAllBtn.textContent = "🔥 Relight Candles";
          cakeStatus.textContent = `🎉 Happy Birthday ${cfg.recipientName}! May every wish come true!`;
          pauseBackgroundMusic();
          launchConfetti(130);
          playHappyBirthdayMelody();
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
          blowAllBtn.textContent = "💨 Blow Out All Candles";
          cakeStatus.textContent = "";
        }
      });

      const wishForm = document.getElementById("wish-form");
      wishForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const nameInput = document.getElementById("wish-name-input");
        const msgInput = document.getElementById("wish-msg-input");
        const from = nameInput.value.trim();
        const message = msgInput.value.trim();
        if (!from || !message) return;

        savedState.customWishes.push({
          from,
          badge: "Live Note 💖",
          message
        });
        persistState();

        nameInput.value = "";
        msgInput.value = "";
        renderEpisode(currentEpisodeIndex);
        launchConfetti(45);
      });
    }
  }

  // Hero & Pager buttons
  document.getElementById("start-binge-btn").addEventListener("click", () => switchEpisode(0));
  document
    .getElementById("jump-wishes-btn")
    .addEventListener("click", () => switchEpisode(cfg.episodes.length - 1));
  prevEpBtn.addEventListener("click", () => switchEpisode(currentEpisodeIndex - 1));
  nextEpBtn.addEventListener("click", () => switchEpisode(currentEpisodeIndex + 1));

  document.getElementById("confetti-burst-btn").addEventListener("click", () => {
    launchConfetti(90);
    playChimeBurst();
  });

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
    musicIcon.textContent = playing ? "🔊" : "🎵";
    musicLabel.textContent = playing ? "Pause Vibe" : "Play Vibe";
  }

  function pauseBackgroundMusic() {
    if (!bgAudio.paused) bgAudio.pause();
    if (ambientLoopTimer) {
      clearInterval(ambientLoopTimer);
      ambientLoopTimer = null;
    }
    setMusicUi(false);
  }

  musicToggleBtn.addEventListener("click", async () => {
    const customTrack = cfg.series.backgroundMusic && cfg.series.backgroundMusic.trim();
    if (customTrack) {
      if (!bgAudio.src) bgAudio.src = customTrack;
      if (bgAudio.paused) {
        try {
          await bgAudio.play();
          setMusicUi(true);
        } catch {
          playChimeBurst();
        }
      } else {
        bgAudio.pause();
        setMusicUi(false);
      }
      return;
    }

    // Built-in soft ambient sparkle notes if no MP3 is provided
    if (!isMusicPlaying) {
      setMusicUi(true);
      playChimeBurst();
      const padNotes = [261.63, 329.63, 392.0, 493.88, 523.25];
      let step = 0;
      ambientLoopTimer = setInterval(() => {
        playNote(padNotes[step % padNotes.length], 0, 1.1, 0.04, "sine");
        step += 1;
      }, 950);
    } else {
      clearInterval(ambientLoopTimer);
      setMusicUi(false);
    }
  });

  // ========================================================================
  // 5. STARFIELD & CONFETTI CANVAS
  // ========================================================================

  const canvas = document.getElementById("fx-canvas");
  const ctx2d = canvas.getContext("2d");
  let particles = [];
  let stars = [];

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

  syncServerTime().finally(() => {
    if (isPreviewMode || getNowMs() >= unlockMs) {
      unlockSite(getNowMs() >= unlockMs);
    } else {
      updateCountdown();
    }
    countdownInterval = setInterval(updateCountdown, 500);
  });
})();
