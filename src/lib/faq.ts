// The FAQ, in one place: the section a person opens on the landing page, and
// the FAQPage JSON-LD the build writes into the head, which is what an answer
// engine quotes. The first sentence of each answer is the whole answer.
export const FAQS: { q: string; a: string }[] = [
  {
    q: 'What does Chumoku do?',
    a: 'It puts your social accounts and the ones you watch in one table. You pick the accounts, the numbers and their order, and you can ask why a post worked.',
  },
  {
    q: 'Which networks work?',
    a: 'YouTube, TikTok, Instagram, X, Threads, Facebook, LinkedIn, Twitch, Telegram, Reddit, Bluesky, Pinterest, Snapchat, Spotify, SoundCloud, GitHub and Truth Social.',
  },
  {
    q: 'Do I need to connect my accounts?',
    a: 'No. A name or a link is enough, so it works for competitors too. Only public accounts can be read: no passwords, no permissions.',
  },
  {
    q: 'How fresh are the numbers?',
    a: 'They are read when you open a board and the last reading is older than twelve hours, or when you press refresh.',
  },
  {
    q: 'Why is a number missing?',
    a: 'Not every network shows every number. LinkedIn and Threads do not show views to the public, and growth appears from the second day on.',
  },
  {
    q: 'How does it work with Claude?',
    a: 'Settings gives you a personal link. Paste it into Claude as a connector and it can read your boards, add accounts and save notes from any chat.',
  },
  {
    q: 'What does it cost?',
    a: 'Nothing while it is new.',
  },
];
