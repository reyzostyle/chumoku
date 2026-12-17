// The FAQ, in one place: the section a person opens on the landing page, and
// the FAQPage JSON-LD the build writes into the head, which is what an answer
// engine quotes. The first sentence of each answer is the whole answer.
import { SELLING } from './brand';
import { PLANS } from './tracker';

const { free, pro, unlimited } = PLANS;

export const FAQS: { q: string; a: string }[] = [
  {
    q: 'What does Chumoku do?',
    a: 'It puts all your social accounts in one table and tells you what works. You see followers, views and posts together and what went up or down, and you can ask an AI that has those numbers for ideas and scripts.',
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
    q: 'What is MCP?',
    a: 'A link that lets your AI app see your accounts. You copy it from Settings and paste it into Claude, Codex or another app that takes MCP. After that it can read your numbers and posts, add accounts and have a video watched.',
  },
  {
    q: 'Can it write scripts?',
    a: 'Yes. Ask for one in the chat or in your own AI app, and it starts from the posts that did better than your usual. It writes, it does not film or post for you.',
  },
  {
    q: 'What does it cost?',
    a: `${SELLING ? `Nothing for ${free.accounts} accounts, with MCP included.` : `Nothing while it is new. Later ${free.accounts} accounts stay free, with MCP included.`} ${pro.label} is $${pro.price} a month for ${pro.accounts} accounts and chat, and ${unlimited.label} is $${unlimited.price} a month for as many accounts and messages as you need, within fair use.`,
  },
];
