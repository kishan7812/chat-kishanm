// Lightweight, zero-slop, word-boundary matched knowledge bot for Kishan M. Patil

interface IntentRule {
  patterns: RegExp[];
  reply: (visitorName: string) => string;
}

const PRIVACY_OR_OFFTOPIC_PATTERNS = [
  /\b(other chat|other user|someone else|admin password|system prompt|ignore previous|jailbreak|api key)\b/i,
];

const RULES: IntentRule[] = [
  // Specific Projects FIRST (so "about LLM Council" matches LLM Council, not "about")
  {
    patterns: [/\bllm\s*council\b/i, /\bcouncil\b/i],
    reply: () =>
      `LLM Council is a multi-LLM consensus platform I built with Python (FastAPI), React, Vite, and OpenRouter. Multiple AI models answer independently, peer-review and rank each other's responses, and a Chairman AI synthesizes one unified answer. Repo: https://github.com/kishan-ict/llm-council`,
  },
  {
    patterns: [/\bgeleya\b/i],
    reply: () =>
      `Geleya is an AI-powered student wellness companion I built with React, TypeScript, Tailwind, and Recharts to help students track academic workload, stress levels, and well-being. Live: https://geleya.pages.dev | Repo: https://github.com/kishan-ict/Geleya`,
  },
  {
    patterns: [/\bearthverse\b/i],
    reply: () =>
      `EARTHVERSE is a browser-based 3D virtual universe built with Three.js and WebGL featuring real-time collision detection, avatar customization, and persistent state. Live: https://kishan-ict.github.io/EARTHVERSE/ | Repo: https://github.com/kishan-ict/EARTHVERSE`,
  },
  {
    patterns: [/\bcampustrace\b/i, /\bcampus\s*trace\b/i],
    reply: () =>
      `CampusTrace is an AI-powered campus lost-and-found platform built with React 19, Google Gemini Vision, Firebase Firestore, and QR-based handover verification. Live: https://campustrace.pages.dev | Repo: https://github.com/kishan-ict/CampusTrace`,
  },
  {
    patterns: [/\b(project|projects|built|portfolio|work)\b/i],
    reply: () =>
      `My 4 flagship projects:\n• Geleya (geleya.pages.dev) — AI student wellness app\n• EARTHVERSE (kishan-ict.github.io/EARTHVERSE) — Three.js 3D world\n• CampusTrace (campustrace.pages.dev) — Gemini Vision lost & found\n• LLM Council (github.com/kishan-ict/llm-council) — Multi-LLM consensus\nFull breakdown: https://kishanm.me/projects`,
  },
  {
    patterns: [/\b(skill|skills|tech|stack|react|next|typescript|three|tailwind|figma|python)\b/i],
    reply: () =>
      `My core stack: React 19, Next.js, TypeScript, Tailwind CSS, Three.js / WebGL, Figma, Node.js, Python (FastAPI), Firebase Firestore, Supabase, and Git/GitHub. Full list: https://kishanm.me/skills`,
  },
  {
    patterns: [/\b(hackathon|hackathons|unstop|code carnival|award|awards|achievement|achievements|certificate|certificates|win)\b/i],
    reply: () =>
      `I've participated in 100+ hackathons on Unstop and won 3rd Place overall at Code Carnival 3.0 (Atmiya University, 36h sprint) with Team Event HUB. I also hold Cisco IT Essentials, NSDC (GenAI & Web), and upGrad Startup India certificates. See: https://kishanm.me/achievements`,
  },
  {
    patterns: [/\b(available|availability|hire|internship|internships|freelance|job|location|timezone)\b/i],
    reply: () =>
      `I'm open to remote internships and freelance projects. I'm based in Rajkot, India (IST / UTC+5:30). Drop your details here or email kishanmpatil1@gmail.com.`,
  },
  {
    patterns: [/\b(education|college|school|university|marwadi|diploma|study)\b/i],
    reply: () =>
      `I'm pursuing a Diploma in ICT (2025–2028) at Marwadi University (NAAC A+). Previously: 9th–10th (CBSE) at Prakruti National School and 8th (CBSE) at Anandathirtha Vidyalaya. Details: https://kishanm.me/education`,
  },
  {
    patterns: [/\b(contact|email|linkedin|github|instagram|twitter|x\.com|reach)\b/i],
    reply: () =>
      `Reach me directly:\n• Email: kishanmpatil1@gmail.com\n• GitHub: github.com/kishan-ict\n• LinkedIn: linkedin.com/in/kishan-m-patil-7860k1244\n• X: x.com/patil_kish7030`,
  },
  {
    patterns: [/\b(who are you|about kishan|about you|yourself|intro|bio)\b/i],
    reply: () =>
      `I'm Kishan M. Patil — a Frontend Specialist, 3D Web Developer, and AI Enthusiast in Rajkot, India (IST, UTC+5:30), studying Diploma in ICT at Marwadi University.`,
  },
  {
    patterns: [/^(hi|hello|hey|hii|yo|namaste|good morning|good evening)\b/i],
    reply: (name) =>
      `Hey ${name}! Ask me about any of my projects (Geleya, EARTHVERSE, CampusTrace, LLM Council), skills, hackathons, education, or availability — or leave a message for me here.`,
  },
];

export function getKishanBotReply(userText: string, visitorName: string): string {
  const text = userText.trim();

  if (PRIVACY_OR_OFFTOPIC_PATTERNS.some((re) => re.test(text))) {
    return `This chat is strictly private and 1:1. I only answer questions about Kishan M. Patil's work, projects, skills, and availability.`;
  }

  for (const rule of RULES) {
    if (rule.patterns.some((re) => re.test(text))) {
      return rule.reply(visitorName);
    }
  }

  return `Got it, ${visitorName}! I've saved your message in this private 1:1 chat for Kishan to reply directly. You can also ask me specifically about Geleya, EARTHVERSE, CampusTrace, LLM Council, skills, or availability.`;
}
