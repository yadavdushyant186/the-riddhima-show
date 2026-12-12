/**
 * ============================================================================
 *  THE RIDDHIMA SHOW — CONFIGURATION
 * ============================================================================
 *  Page layout matches your sketch:
 *   1. Cover Page: "Happy Birthday Riddhima." (with Riddhima's background photo)
 *   2. Heading:    "Jaano Mere Baare Maie." -> 6 Episode Boxes (3x2 grid)
 *   3. Bottom:     "Wishes." (Cake + Heartfelt Letter + Wishes Wall)
 * ============================================================================
 */

window.BIRTHDAY_CONFIG = {
  recipientName: "Riddhima",
  nickname: "Baachi",
  senderName: "Always Yours, Your Dost",

  // Unlocks live at 27 December 2026, 12:00 AM midnight (IST)
  unlockDateTime: "2026-12-27T00:00:00+05:30",
  countdownStartDateTime: "2026-12-10T00:00:00+05:30",

  // Secret key to preview early (?preview=preview27 or bottom-right 🔑)
  creatorPreviewKey: "preview27",

  lockScreen: {
    badge: "THE RIDDHIMA SHOW • 27 DEC",
    headline: "Ruko Zara, Baachi! 🎁",
    subheadline:
      "Your birthday surprise unlocks live at 12:00 AM on 27 December.",
    peekResponses: [
      "Nice try, Baachi! No peeking before 12:00 AM on 27 Dec 👀",
      "Aree sabar karo! Even the cake is waiting for midnight 🎂",
      "Not yet, Riddhima! Come back when the clock hits 27 Dec 12:00 AM ✨",
      "Pakdi gayi! Caught you trying to open your gift early 🎁😂",
      "Keep this page open on Dec 26 night — it unlocks automatically! ⏳"
    ]
  },

  // 1. COVER PAGE
  series: {
    showTitle: "The Riddhima Show",
    coverLabel: "COVER PAGE • 27 DECEMBER",
    coverHeading: "Happy Birthday Riddhima.",
    coverSubtext: "",
    // Full-page background: lush white and pink lily flowers!
    pageBackgroundImage: "media/photos/lily-bg.jpg",
    // Cover Page portrait photo of Riddhima
    heroBackgroundImage: "media/photos/riddhima-bg.jpg",
    // Site-wide background song ("Darasal"): drop MP3 in media/audio/darasal.mp3 (or send in chat!)
    backgroundMusic: "media/audio/darasal.mp3",
    backgroundMusicTitle: "Darasal",
    backgroundMusicStartSec: 19,
    cakeNumber: "19",
    cakeCandles: 19
  },

  // 2. "JAANO MERE BAARE MAIE." — 6 EPISODE COVER BOXES (3x2 GRID)
  showsSection: {
    heading: "Jaano Mere Baare Maie.",
    subtitle: "",
    items: [
      {
        id: "ep-1",
        epNumber: "1. Ep.",
        coverEmoji: "💃✨",
        coverAccent: "linear-gradient(145deg, rgba(255, 77, 141, 0.38), rgba(30, 14, 44, 0.94))",
        title: "HUM HAI DANCE KE DEEWANE",
        caption: "kya dance krti hai yrr tu but vo lat lagne wali ki takar ka koi nhi hai 😂",
        videoSrc: "media/videos/hum-hai-dance-ke-deewane.mp4",
        durationLabel: "0:15 • 1080p HD"
      },
      {
        id: "ep-2",
        epNumber: "2.",
        coverEmoji: "🏆🔥",
        coverAccent: "linear-gradient(145deg, rgba(157, 78, 221, 0.38), rgba(20, 16, 46, 0.94))",
        title: "MAIE EK NATIONAL PLAYER HU",
        caption: "hamari baachi ek bahot badi basket ball player hai bss ye hai ki usse koi jana nhi kabhi",
        videoSrc: "media/videos/maie-ek-national-player-hu.mp4",
        durationLabel: "0:11 • 1080p HD"
      },
      {
        id: "ep-3",
        epNumber: "3.",
        coverEmoji: "😎⚡",
        coverAccent: "linear-gradient(145deg, rgba(255, 158, 0, 0.34), rgba(35, 16, 36, 0.94))",
        title: "MUJHE PANGA MAT LE LENA KABHI",
        caption: "kisi ko pata nhi but hamri baachi ,baachi se zayada chota don hai  koi kabhi bhid mat lena iss se",
        videoSrc: "media/videos/mujhe-panga-mat-le-lena-kabhi.mp4",
        durationLabel: "0:07 • 1080p HD"
      },
      {
        id: "ep-4",
        epNumber: "4.",
        coverEmoji: "🍰🍫",
        coverAccent: "linear-gradient(145deg, rgba(86, 207, 225, 0.32), rgba(24, 15, 42, 0.94))",
        title: "MUJHE MEETHA BAHOT PASAND HAI",
        caption: "Chocolates, mithai, ya cake — meetha dekh ke Baachi ki kushi  hi alag hoti hai!",
        videoSrc: "media/videos/mujhe-meetha-bahot-pasand-hai.mp4",
        durationLabel: "0:09 • 1080p HD"
      },
      {
        id: "ep-5",
        epNumber: "5.",
        coverEmoji: "🎬✨",
        coverAccent: "linear-gradient(145deg, rgba(255, 107, 157, 0.34), rgba(26, 18, 42, 0.94))",
        title: "BAACHI BAHOT DOWN TO EARTH HAI",
        caption: "hum isse iss se zayada nhi gira sakte bilkul bhi",
        videoSrc: "media/videos/episode-5.mp4",
        durationLabel: "0:12 • 1080p HD"
      },
      {
        id: "ep-6",
        epNumber: "6.",
        coverEmoji: "🌟💖",
        coverAccent: "linear-gradient(145deg, rgba(199, 125, 255, 0.24), rgba(26, 18, 42, 0.94))",
        title: "Episode 6 (Coming Next)",
        caption: "Send your 6th video & title to add it right here.",
        videoSrc: "",
        durationLabel: "Slot 6"
      }
    ]
  },

  // 3. "WISHES." SECTION AT THE BOTTOM
  wishesSection: {
    heading: "Wishes.",
    subtitle: "Tap the cute panda to hear your birthday wish, then blow out the candles, Riddhima!",
    pandaWish: {
      name: "Birthday Panda 🐼",
      videoSrc: "media/videos/panda-wishes.mp4",
      text: "Happy Birthday Riddhima! May your day be filled with lots of joy and laughter! 🎂🎉"
    },
    letter: {
      greeting: "Happy Birthday, Riddhima (Baachi)! 🎂✨",
      paragraphs: [
        "Happy 27th December! I wanted your birthday to start the exact second the clock hit midnight with something made just for you — because you truly mean that much to me.",
        "To be completely honest, I never even thought I would make another female friend in my life. Then you came along, and everything changed. You are genuinely so good at heart that now I feel — bas tu hi ho, warna mujhe koi aur dost chahiye hi nahi.",
        "You’re the one person in my entire life. I can share everything with, knowing you’ll always understand. And the way you help me and instantly know what’s going on in my mind — honestly bahot aacha lagta hai mtlb baata nhi sakta aisa lagta hai ki u are like my another mother",
        "Thank you for every laugh, saachi jitna maie tere sath haasa hu utna kabhi nhi bhyii . maie ek or saachi baat baatau tho pahele mujhe lagta tha ki jaise ye male friend female friend hote hai unnka bond bahot aacha hota hai ladka chaate kha leta hai orr usse uss se problem nhi hoti . uss din freshers wale din bhi jab tune mere paheli baare chaata maara maie saachi aisse chup sa ho gaya tha ki yrr chaata maara fir maie aisse hi maan hi maan kush hua bahot ki yrrr aab tho ye hi hai yrrr meri female friend . Riddhima tu ek bahot major part ban gai meri friendship ke liye { hamesha sath rahena yrrr } . May God give you endless happiness, peace, success, and everything your heart ever wishes for."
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
};
