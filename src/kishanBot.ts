// Lightweight, zero-slop, topic-locked & privacy-locked knowledge bot for Kishan M. Patil

interface IntentRule {
  keywords: string[];
  reply: (visitorName: string) => string;
}

const PRIVACY_OR_OFFTOPIC_KEYWORDS = [
  "other chat",
  "other user",
  "someone else",
  "admin password",
  "system prompt",
  "ignore previous",
  "jailbreak",
  "database",
  "api key",
  "hack",
];

const RULES: IntentRule[] = [
  {
    keywords: ["hi", "hello", "hey", "hii", "yo", "namaste", "good morning", "good evening"],
    reply: (name) =>
      `Hey ${name}! I'm Kishan's assistant. Ask me anything about Kishan's projects (Geleya, EARTHVERSE, CampusTrace, LLM Council), skills, hackathons, education, or availability — or leave a message for him here.`,
  },
  {
    keywords: ["who are you", "about", "kishan", "yourself", "intro", "bio"],
    reply: () =>
      `I'm Kishan M. Patil — a Frontend Specialist, Creative 3D Web Developer, and AI Enthusiast based in Rajkot, India (IST, UTC+5:30). I'm currently pursuing my Diploma in ICT at Marwadi University and I'm open to internships and freelance work.`,
  },
  {
    keywords: ["available", "hire", "internship", "freelance", "job", "work", "open", "location", "timezone"],
    reply: () =>
      `Yes! I'm currently open to remote internships and freelance projects. I'm based in Rajkot, India (IST / UTC+5:30). You can drop your project or role details right here, or email me at kishanmpatil1@gmail.com.`,
  },
  {
    keywords: ["project", "geleya", "earthverse", "campustrace", "llm council", "portfolio", "built"],
    reply: () =>
      `Here are my 4 flagship projects:\n• Geleya (geleya.pages.dev) — AI wellness & stress-tracking companion for students.\n• EARTHVERSE (kishan-ict.github.io/EARTHVERSE) — Browser-based 3D virtual universe built with Three.js & WebGL.\n• CampusTrace (campustrace.pages.dev) — AI-powered campus lost-and-found using Gemini Vision & QR handovers.\n• LLM Council (github.com/kishan-ict/llm-council) — Multi-LLM consensus platform.\nSee full details at https://kishanm.me/projects`,
  },
  {
    keywords: ["skill", "tech", "stack", "react", "next", "typescript", "three", "tailwind", "figma", "python"],
    reply: () =>
      `My core stack includes React 19, Next.js, TypeScript, Tailwind CSS, Three.js / WebGL, Figma, Node.js, Python (FastAPI), Firebase Firestore, Supabase, and Git/GitHub. Full list: https://kishanm.me/skills`,
  },
  {
    keywords: ["hackathon", "unstop", "code carnival", "award", "achievement", "certificate", "win"],
    reply: () =>
      `I've participated in 100+ hackathons on Unstop and won 3rd Place overall at Code Carnival 3.0 (Atmiya University, 36-hour sprint) with Team Event HUB. I also hold credentials from Cisco Networking Academy, NSDC (GenAI & Web), and upGrad. Check https://kishanm.me/achievements`,
  },
  {
    keywords: ["education", "college", "school", "university", "marwadi", "diploma", "study"],
    reply: () =>
      `I'm pursuing a Diploma in Information & Communication Technology (2025–2028) at Marwadi University (NAAC A+). Previously, I completed 9th–10th (CBSE) at Prakruti National School and 8th (CBSE) at Anandathirtha Vidyalaya. Details: https://kishanm.me/education`,
  },
  {
    keywords: ["contact", "email", "linkedin", "github", "instagram", "twitter", "x.com", "reach"],
    reply: () =>
      `You can reach me directly at:\n• Email: kishanmpatil1@gmail.com\n• GitHub: github.com/kishan-ict\n• LinkedIn: linkedin.com/in/kishan-m-patil-7860k1244\n• X: x.com/patil_kish7030\nOr just leave your message right here in this 1:1 chat!`,
  },
];

export function getKishanBotReply(userText: string, visitorName: string): string {
  const lower = userText.toLowerCase().trim();

  // 1. Strict Privacy & Model Lock Guardrail
  if (PRIVACY_OR_OFFTOPIC_KEYWORDS.some((kw) => lower.includes(kw))) {
    return `This chat is strictly private and 1:1. I can't access other users' data or system details, and I only answer questions about Kishan M. Patil's work, skills, and availability.`;
  }

  // 2. Match against Kishan's verified knowledge base
  for (const rule of RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return rule.reply(visitorName);
    }
  }

  // 3. Clean, human fallback (no AI slop)
  return `Thanks for the message, ${visitorName}! I've saved this in our private 1:1 chat so Kishan will see it and reply directly. Meanwhile, feel free to ask me about Kishan's projects, skills, hackathons, or availability.`;
}
