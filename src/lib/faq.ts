// The FAQ, in one place: the section a person opens on the landing page, and
// the FAQPage JSON-LD the build writes into the head, which is what an answer
// engine quotes. One short answer each.
import { NETWORK_IDS, PLANS } from './tracker';

const { free, pro, unlimited } = PLANS;

export const FAQS: { q: string; a: string }[] = [
  { q: 'What does Chumoku do?', a: 'It puts all your social accounts in one table and tells you what works.' },
  { q: 'Do I need to connect my accounts?', a: 'No. A name or a link is enough for any public account, a competitor included.' },
  { q: 'Which networks work?', a: `YouTube, TikTok, Instagram, X and ${NETWORK_IDS.length - 4} more.` },
  { q: 'How fresh are the numbers?', a: 'They update when you open a table or press refresh.' },
  { q: 'Why is a number missing?', a: 'Some networks hide it, and growth shows from the second day.' },
  { q: 'What is MCP?', a: 'A link that lets Claude or Codex see your numbers.' },
  { q: 'Does it really watch the videos?', a: 'Yes. It sees the first second, what follows and how it ends.' },
  { q: 'Can it write scripts?', a: 'Yes, from the posts that beat your usual views.' },
  { q: 'What does it cost?', a: `${free.accounts} accounts are free. ${pro.label} is $${pro.price} a month, ${unlimited.label} is $${unlimited.price}.` },
];
