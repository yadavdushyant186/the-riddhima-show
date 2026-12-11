/**
 * ============================================================================
 *  RIDDHIMA (BAACHI) BIRTHDAY SERIES — EASY CONFIGURATION
 * ============================================================================
 *  1. Drop her funny photos into:   media/photos/
 *  2. Drop her cute videos into:    media/videos/
 *  3. (Optional) Drop a song into:  media/audio/birthday-song.mp3
 *  4. Update photo/video filenames below whenever you add them.
 *
 *  HOW TO PREVIEW BEFORE 27 DEC:
 *  Add ?preview=preview27 to the URL, OR click the tiny 🔑 icon at the
 *  bottom-right of the countdown screen and enter: preview27
 * ============================================================================
 */

window.BIRTHDAY_CONFIG = {
  // Her name & affectionate nickname
  recipientName: "Riddhima",
  nickname: "Baachi",
  // Your name / signature at the end of the wishes
  senderName: "Always Yours, Your Dost",

  // Unlock timestamp: 27 December 2026, 12:00 AM midnight (IST)
  // (If you meant the night of 27 Dec -> 28 Dec at 12 AM, use "2026-12-28T00:00:00+05:30")
  unlockDateTime: "2026-12-27T00:00:00+05:30",

  // Countdown start reference (for the progress bar)
  countdownStartDateTime: "2026-12-10T00:00:00+05:30",

  // Secret key so YOU can unlock & test the site before 27 Dec
  creatorPreviewKey: "preview27",

  // Lock screen messages shown while waiting for 27 Dec midnight
  lockScreen: {
    badge: "FOR RIDDHIMA (AKA BAACHI) • 27 DEC",
    headline: "Ruko Zara, Baachi! 🎁",
    subheadline:
      "Something straight from the heart — full of your funniest moments, cutest videos, and everything I never say out loud — unlocks live at 12:00 AM on 27 Dec.",
    peekResponses: [
      "Nice try, Baachi! No peeking before 12:00 AM on 27 Dec 👀",
      "Aree sabar karo! Even the birthday cake is waiting for midnight 🎂",
      "Not yet, Riddhima! Come back when the clock hits 27 Dec 12:00 AM ✨",
      "Pakdi gayi! Caught you trying to open your gift early 🎁😂",
      "Keep this page open on Dec 26 night — it unlocks live automatically! ⏳"
    ]
  },

  // Main series header & optional background music
  series: {
    showTitle: "The Riddhima Show",
    seasonLabel: "27 DEC PREMIERE • FOR RIDDHIMA (BAACHI)",
    tagline:
      "A special birthday series starring Riddhima — starting with her funniest moments & cutest videos, leading to everything straight from my heart and midnight birthday wishes.",
    // Optional: place an MP3 file in media/audio/ and set its path here.
    backgroundMusic: "",
    cakeCandles: 5
  },

  // ==========================================================================
  //  THE SERIES EPISODES
  // ==========================================================================
  episodes: [
    {
      id: "ep1",
      number: "EPISODE 01",
      title: "The Comedy Chronicles",
      subtitle: "Funny moments, weird faces, and why every second with you is comedy gold.",
      duration: "Laughs: Unlimited 😂",
      type: "funny-gallery",
      items: [
        {
          id: "fun-1",
          tag: "CLASSIC BAACHI",
          title: "That Expression Before Saying Something Iconic",
          caption:
            "Whenever you make this face, I already know something hilarious is coming next. Nobody else can make me laugh this effortlessly.",
          // Replace with your real photo, e.g. "media/photos/funny1.jpg"
          image: "media/photos/sample-funny-1.svg",
          quote: "“Wait sunn toh sahi, main kuch bol rahi hoon...”",
          chaosLevel: "100% Entertainment"
        },
        {
          id: "fun-2",
          tag: "ZERO FILTER",
          title: "Unfiltered Goofy Energy",
          caption:
            "How do you manage to be the wisest, most understanding person one minute and a total cartoon the very next second?",
          image: "media/photos/sample-funny-2.svg",
          quote: "“Haan haan, main hi galat hoon na? 😂”",
          chaosLevel: "Pure Comedy"
        },
        {
          id: "fun-3",
          tag: "CORE BLOOPER",
          title: "10/10 Drama & Non-Stop Hasi",
          caption:
            "Every normal conversation with you turns into inside jokes we still laugh about weeks later.",
          image: "media/photos/sample-funny-3.svg",
          quote: "“Delete mat karna nahi, ruk main dekhun kaisi lag rahi hoon!”",
          chaosLevel: "1000% Iconic"
        }
      ],
      funnyQuotes: [
        {
          speaker: "Certified Truth",
          line: "Calls herself the most serious person, then laughs at her own jokes for 10 minutes.",
          reaction: "😂 100% True"
        },
        {
          speaker: "Mind Reader Mode",
          line: "Catches my mood in literally 2 seconds just from one text or my voice.",
          reaction: "🧠 Scary Accurate"
        },
        {
          speaker: "Daily Reality",
          line: "Half mom-level scolding when I mess up, half best-friend roasting.",
          reaction: "💛 Best Combo"
        }
      ]
    },

    {
      id: "ep2",
      number: "EPISODE 02",
      title: "Her Cutest Video Series",
      subtitle: "All her cutest clips in one place — waiting for your custom video titles!",
      duration: "Video Reel 🎬",
      type: "video-series",
      items: [
        {
          id: "vid-1",
          badge: "SHOW 01 • DANCE SPECIAL",
          title: "HUM HAI DANCE KE DEEWANE",
          caption: "Full energy, full vibes — when Baachi hits the dance floor, nobody stands a chance! 💃✨",
          videoSrc: "media/videos/hum-hai-dance-ke-deewane.mp4",
          poster: "",
          durationLabel: "0:15 • 1080p HD"
        },
        {
          id: "vid-2",
          badge: "SHOW 02 • CHAMPION VIBES",
          title: "MAIE EK NATIONAL PLAYER HU",
          caption: "Full pro mode activated — watch out, Baachi is taking over! 🏆🔥",
          videoSrc: "media/videos/maie-ek-national-player-hu.mp4",
          poster: "",
          durationLabel: "0:11 • 1080p HD"
        },
        {
          id: "vid-3",
          badge: "SHOW 03 • BOSS MODE",
          title: "MUJHE PANGA MAT LE LENA KABHI",
          caption: "Full attitude, full warning — Baachi se panga lena mana hai! 😎🔥",
          videoSrc: "media/videos/mujhe-panga-mat-le-lena-kabhi.mp4",
          poster: "",
          durationLabel: "0:07 • 1080p HD"
        },
        {
          id: "vid-4",
          badge: "SHOW 04 • SWEET TOOTH SPECIAL",
          title: "MUJHE MEETHA BAHOT PASAND HAI",
          caption: "Chocolates, mithai, ya cake — meetha dekh ke Baachi ki smile hi alag hoti hai! 🍰🍫✨",
          videoSrc: "media/videos/mujhe-meetha-bahot-pasand-hai.mp4",
          poster: "",
          durationLabel: "0:09 • 1080p HD"
        }
      ]
    },

    {
      id: "ep3",
      number: "EPISODE 03",
      title: "Straight From My Heart",
      subtitle: "Separate from the funny photos and videos — just the honest truth about what you mean to me.",
      duration: "Heartfelt Chapter 💛",
      type: "memory-cards",
      stats: [
        { label: "Things I Can Share", value: "100%" },
        { label: "Mind Reading Accuracy", value: "∞ / 10" },
        { label: "Care Like A Mom", value: "Always 💛" },
        { label: "Replacement Possible?", value: "Zero." }
      ],
      cards: [
        {
          id: "mem-1",
          frontImage: "media/photos/sample-memory-1.svg",
          frontTitle: "Knows What’s In My Mind 🧠💛",
          dateLabel: "Like A Mother’s Care",
          backTitle: "Unspoken Understanding",
          backNote:
            "You always know what’s going on in my mind before I even say it. The way you care for me and understand me feels just like a mother."
        },
        {
          id: "mem-2",
          frontImage: "media/photos/sample-memory-2.svg",
          frontTitle: "Only You, Nobody Else ✨",
          dateLabel: "One & Only Friend",
          backTitle: "Bas Tu Hi Kaafi Hai",
          backNote:
            "I never thought I would ever make a female friend. But ever since you came into my life, I only want you as my friend — if it’s you, I don’t want anyone else."
        },
        {
          id: "mem-3",
          frontImage: "media/photos/sample-memory-3.svg",
          frontTitle: "My Safe Space, Baachi 🤍",
          dateLabel: "Share Anything",
          backTitle: "You Understand Everything",
          backNote:
            "You’re the one person I can share everything with, knowing you’ll always listen and truly understand. Bahot aachi hai tu, Riddhima."
        }
      ]
    },

    {
      id: "ep4",
      number: "SEASON FINALE",
      title: "Midnight Birthday Wishes",
      subtitle: "It’s 27 Dec 12:00 AM! Blow out the candles and read your birthday letter, Riddhima.",
      duration: "Grand Finale 🎂",
      type: "finale",
      letter: {
        greeting: "Happy Birthday, Riddhima (my Baachi)! 🎂✨",
        paragraphs: [
          "Happy 27th December! I wanted your birthday to start the exact second the clock hit midnight with something made just for you — because you truly mean that much to me.",
          "To be completely honest, I never even thought I would ever have a female friend in my life. Then you came along, and everything changed. You are genuinely so good at heart that now I feel — bas tu hi ho, warna mujhe koi aur dost chahiye hi nahi.",
          "You’re the one person in the entire world I can share everything with, knowing you’ll always understand. And the way you care for me and instantly know what’s going on in my mind — honestly, it feels like the warmth and care of a mother.",
          "Thank you for every laugh, every silly moment, every cute clip, and just for being my Baachi. May God give you endless happiness, peace, success, and everything your heart ever wishes for."
        ],
        closing: "Happy Birthday once again, Baachi — stay with me forever! 💖"
      },
      wishesWall: [
        {
          from: "Your Dost",
          badge: "From The Heart 💛",
          message:
            "Happy Birthday Riddhima!! Bahot aachi hai tu yaar — thank you for understanding me better than anyone else ever could. 🎂✨"
        },
        {
          from: "For Baachi",
          badge: "27 Dec • 12:00 AM",
          message:
            "Never thought I’d find a friend like you, and now I never want anyone else. Keep smiling and keep being your cute, goofy self! 🎉💖"
        },
        {
          from: "Midnight Wish",
          badge: "Always & Forever",
          message:
            "Blow out those candles and make the biggest wish — you deserve every bit of happiness in this world, Baachi! 🌟🥳"
        }
      ]
    }
  ]
};
