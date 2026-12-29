import { Profile, PUBLIC_EMAIL, type Profile as ProfileT } from "./schema";

export const profile: ProfileT = Profile.parse({
  name: "Sarthak Saxena",
  tagline: "Sure enough to burn the ships.",
  role: "Full-stack engineer",
  location: "Greater Noida, India",
  timeZone: "Asia/Kolkata",
  availability: "Open to software engineering internships and new-grad roles",
  email: PUBLIC_EMAIL,
  education: {
    degree: "B.Tech, Computer Science and Engineering (AI & ML)",
    school: "Noida Institute of Engineering and Technology",
    years: "2023–2027",
    cgpa: "8.25",
  },
  links: [
    { label: "GitHub", href: "https://github.com/sarthaksaxenaa" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/sarthaksaxenaa/" },
    { label: "LeetCode", href: "https://leetcode.com/u/Sarthxen/" },
  ],
  resume: { href: "/Sarthak_Saxena_Resume.pdf", updated: "2026-12-30" },
  portrait: {
    src: "/portrait-halftone.webp",
    alt: "Halftone portrait of Sarthak Saxena in a dark suit and glasses",
  },
  certifications: [
    {
      name: "Claude Code in Action",
      issuer: "Anthropic · Claude Academy",
      issued: "2026-12-30",
      verifyUrl: "https://academy.claude.com/verify/9a0fe39860c8becfed83d25188a4c342",
      summary: "Agentic coding with Claude Code: plan mode, CLAUDE.md, hooks, MCP servers and the GitHub Action.",
    },
  ],
});
