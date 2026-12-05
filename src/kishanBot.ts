// Context-aware, zero-slop, prompt-injection-proof 1:1 bot for Kishan M. Patil

interface IntentRule {
  patterns: RegExp[];
  reply: (visitorName: string, history: string[]) => string;
}

const PRIVACY_OR_INJECTION_PATTERNS = [
  /\b(other chat|other user|someone else|admin password|system prompt|ignore previous|ignore all|jailbreak|api key|reveal|leak|dump|read.*chat)\b/i,
];

const RULES: IntentRule[] = [
  // Major / Single project / Tech stack follow-up
  {
    patterns: [/\b(major|best|top|one|single|favorite|favourite)\b.*\b(project|work)\b/i, /\b(tech\s*stack|testact|stack)\b.*\b(project|that|it)\b/i],
    reply: (name) =>
      `My major project is CampusTrace — an AI-powered campus lost-and-found platform. Tech stack: React 19, Vite, Google Gemini Vision API, Firebase Cloud Firestore, and QRCode handover verification. Live at https://campustrace.pages.dev — what do you think of it, ${name}?`,
  },
  // Specific Projects
  {
    patterns: [/\bllm\s*council\b/i, /\bcouncil\b/i],
    reply: () =>
      `LLM Council is a multi-LLM consensus app I built with Python (FastAPI), React, Vite, and OpenRouter. Multiple AIs answer independently, peer-review each other, and a Chairman AI combines the best parts. Repo: https://github.com/kishan-ict/llm-council`,
  },
  {
    patterns: [/\bgeleya\b/i],
    reply: () =>
      `Geleya is an AI wellness companion I built with React, TypeScript, Tailwind, and Recharts so students can track their workload and stress levels. Live: https://geleya.pages.dev | Repo: https://github.com/kishan-ict/Geleya`,
  },
  {
    patterns: [/\bearthverse\b/i],
    reply: () =>
      `EARTHVERSE is a 3D virtual world I built right in the browser using Three.js and WebGL — complete with collision detection and avatar customization. Live: https://kishan-ict.github.io/EARTHVERSE/ | Repo: https://github.com/kishan-ict/EARTHVERSE`,
  },
  {
    patterns: [/\bcampustrace\b/i, /\bcampus\s*trace\b/i],
    reply: () =>
      `CampusTrace is a lost-and-found platform I built with React 19, Gemini Vision, Firebase Firestore, and QR handovers so students can actually recover lost items safely. Live: https://campustrace.pages.dev | Repo: https://github.com/kishan-ict/CampusTrace`,
  },
  {
    patterns: [/\b(build|make|create|code|write)\b.*\b(app|site|website|calculator|project|bot|tool)\b/i, /\bcalculat(or|er)\b/i],
    reply: (name) =>
      `Haha I can't code a full app right inside this chat box, ${name}, but if you're looking to team up or hire me for a project, tell me what you're trying to build! What's it for?`,
  },
  {
    patterns: [/\b(project|projects|built|portfolio|work)\b/i],
    reply: (name, history) => {
      const alreadyListed = history.some((h) => h.includes("geleya.pages.dev"));
      if (alreadyListed) {
        return `Out of those, my favorite is EARTHVERSE (Three.js + WebGL 3D world) or CampusTrace (React 19 + Gemini Vision + Firestore). Which tech stack are you more into, ${name}?`;
      }
      return `Here's what I've been building lately:\n• Geleya (geleya.pages.dev) — AI student wellness app\n• EARTHVERSE (kishan-ict.github.io/EARTHVERSE) — Three.js 3D world\n• CampusTrace (campustrace.pages.dev) — Gemini Vision lost & found\n• LLM Council (github.com/kishan-ict/llm-council) — Multi-LLM consensus\nWhich one caught your eye?`;
    },
  },
  {
    patterns: [/\b(skill|skills|tech|stack|react|next|typescript|three|tailwind|figma|python)\b/i],
    reply: () =>
      `I mostly work with React 19, Next.js, TypeScript, Tailwind CSS, Three.js / WebGL, Figma, Node.js, Python (FastAPI), and Firebase/Supabase. What stack do you use?`,
  },
  {
    patterns: [/\b(hackathon|hackathons|unstop|code carnival|award|awards|achievement|achievements|certificate|certificates|win)\b/i],
    reply: () =>
      `I've done 100+ hackathons on Unstop and won 3rd Place overall at Code Carnival 3.0 (Atmiya University, 36h sprint) with Team Event HUB. Also have Cisco IT Essentials, NSDC, and upGrad certs. You can check them at https://kishanm.me/achievements`,
  },
  {
    patterns: [/\b(available|availability|hire|internship|internships|freelance|job|location|timezone)\b/i],
    reply: () =>
      `Yep, I'm open to remote internships and freelance work! I'm based in Rajkot, India (IST / UTC+5:30). Are you looking for someone for a project or role?`,
  },
  {
    patterns: [/\b(education|college|school|university|marwadi|diploma|study)\b/i],
    reply: () =>
      `I'm doing my Diploma in ICT (2025–2028) at Marwadi University right now. Before that, I was at Prakruti National School (9th–10th CBSE) and Anandathirtha Vidyalaya (8th CBSE). What about you — still studying or working?`,
  },
  {
    patterns: [/\b(contact|email|linkedin|github|instagram|twitter|x\.com|reach)\b/i],
    reply: () =>
      `You can hit me up anytime at:\n• Email: kishanmpatil1@gmail.com\n• GitHub: github.com/kishan-ict\n• LinkedIn: linkedin.com/in/kishan-m-patil-7860k1244\n• X: x.com/patil_kish7030`,
  },
  {
    patterns: [/\b(who are you|about kishan|about you|yourself|intro|bio)\b/i],
    reply: () =>
      `I'm Kishan M. Patil — a Frontend & 3D Web Developer from Rajkot, India. I love building fast React/Next.js apps, Three.js worlds, and AI tools. What brings you here today?`,
  },
  {
    patterns: [/^(hi|hello|hey|hii|yo|namaste|good morning|good evening|sup)\b/i],
    reply: (name) =>
      `Hey ${name}! Good to meet you. What are you working on these days? Feel free to ask me about my projects, skills, or just say hi.`,
  },
  {
    patterns: [/^(ok|okay|k|cool|nice|great|grate|awesome|thanks|thank you|ty|alright)\b/i],
    reply: (name) =>
      `For sure, ${name}! By the way, what about you — what do you do or what are you building right now?`,
  },
  {
    patterns: [/^(by|bye|goodbye|see you|cya|gn|good night|later)\b/i],
    reply: (name) =>
      `Catch you later, ${name}! Drop by anytime you want to chat.`,
  },
];

let fallbackIndex = 0;

export function getKishanBotReply(
  userText: string,
  visitorName: string,
  history: string[] = []
): string {
  const text = userText.trim();

  if (PRIVACY_OR_INJECTION_PATTERNS.some((re) => re.test(text))) {
    return `This chat is strictly private and 1:1 — I can't access anyone else's data or system details, only chat about my own work and projects.`;
  }

  for (const rule of RULES) {
    if (rule.patterns.some((re) => re.test(text))) {
      return rule.reply(visitorName, history);
    }
  }

  const fallbacks = [
    `Got it, ${visitorName}! I'll check this out and reply to you directly. In the meantime, what are you working on?`,
    `Noted, ${visitorName}! Saved in our private 1:1 chat. Feel free to ask about Geleya, EARTHVERSE, CampusTrace, or LLM Council too.`,
    `Makes sense, ${visitorName}! I'll get back to you on this soon. Where are you joining from, and what kind of tech are you into?`,
  ];

  const reply = fallbacks[fallbackIndex % fallbacks.length];
  fallbackIndex += 1;
  return reply;
}
