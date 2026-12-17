// The FAQ, in one place: the section a person opens on the landing page, and
// the FAQPage JSON-LD the build writes into the head, which is what an answer
// engine quotes. The first sentence of each answer is the whole answer.
import { SELLING } from './brand';
import { PLANS } from './tracker';

const { free, pro, unlimited } = PLANS;

export const FAQS: { q: string; a: string }[] = [
  {
    q: 'What does Chumoku do?',
    a: 'It puts all your social accounts in one table and answers questions about them. You see followers, views and posts together, chat about what works, and get pictures of your week and month to share.',
  },
  {
    q: 'Which networks work?',
    a: 'YouTube, TikTok, Instagram, X, Threads, Facebook, LinkedIn, Twitch, Telegram, Reddit, Bluesky, Pinterest, Snapchat, Spotify, SoundCloud, GitHub and Truth Social.',
  },
  {
    q: 'Do I need to connect my accounts?',
    a: 'No. A name or a link is enough, so you give no passwords and no permissions. Only public accounts can be read.',
  },
  {
    q: 'How fresh are the numbers?',
    a: 'They are read when you open a table and the last reading is older than twelve hours, or when you press refresh.',
  },
  {
    q: 'Why is a number missing?',
    a: 'Not every network shows every number. LinkedIn and Threads do not show views to the public, and growth appears from the second day on.',
  },
  {
    q: 'How does it work with Claude and Codex?',
    a: 'Settings gives you a personal link. Add it to Claude or Codex and it can read your accounts and posts, add accounts and have a video watched, from any chat.',
  },
  {
    q: 'What does it cost?',
    a: SELLING
      ? `Nothing for ${free.accounts} accounts, with Claude and Codex included. ${pro.label} is $${pro.price} a month for ${pro.accounts} accounts and chat, and ${unlimited.label} is $${unlimited.price} a month for as many accounts and messages as you need, within fair use.`
      : 'Nothing right now.',
  },
];
