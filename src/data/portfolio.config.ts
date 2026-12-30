/**
 * All portfolio content. Replace the [PLACEHOLDERS]; no component edits are needed.
 *
 * - Add, remove or reorder entries in any list.
 * - Reorder `sections` to reorder the page, or set `enabled: false` to hide one.
 * - Put images and your resume in /public/assets and point to them with "/assets/...".
 */
import type { Portfolio } from '../types/portfolio';

export const portfolio: Portfolio = {
  meta: {
    title: 'Kshitiz Raj | Software Developer',
    description:
      'Portfolio of Kshitiz Raj, a B.Tech Computer Science (AI & ML) student in Pune building full-stack and AI-powered applications.',
  },

  background: '/assets/purple-desert-poster.jpg',
  backgroundVideo: '/assets/purple-desert.mp4',

  loader: { command: 'npm install portfolio' },

  identity: {
    name: 'Kshitiz Raj',
    role: 'Software Developer · Founder of URJA',
    avatar: '/assets/Pic.png',
    facts: [
      { label: 'Based in', value: 'Pune, Maharashtra' },
      { label: 'Studying', value: 'B.Tech CSE (AI & ML)' },
      { label: 'Status', value: 'Open to internships' },
    ],
  },

  sections: [
    { id: 'hero', navLabel: 'Home', heading: 'Home' },
    { id: 'about', navLabel: 'About', heading: 'About me' },
    { id: 'education', navLabel: 'Education', heading: 'Education' },
    { id: 'projects', navLabel: 'Projects', heading: 'Selected projects' },
    { id: 'skills', navLabel: 'Skills', heading: 'Skills and technologies' },
    { id: 'resume', navLabel: 'Resume', heading: 'Mission dossier' },
    { id: 'contact', navLabel: 'Contact', heading: 'Establish connection' },
  ],

  hero: {
    headline: ['I build', 'full-stack', 'AI products'],
    intro:
      'Computer Science student specialising in AI & ML, looking for a Software Developer or Full-Stack Developer internship.',
    primaryCta: { label: 'View projects', target: 'projects' },
    secondaryCta: { label: 'Get in touch', target: 'contact' },
  },

  about: {
    statement: 'I like turning real problems into scalable, working software.',
    description: [
      'I am a B.Tech Computer Science Engineering student specialising in AI & ML at Newton School of Technology, Ajeenkya D.Y. Patil University, with strong skills in full-stack development, problem-solving and AI-powered applications.',
      'I am currently building URJA, a travel-tech startup, and looking for a Software Developer or Full-Stack Developer internship.',
    ],
    focusAreas: [
      { title: 'Full-stack development', description: 'Web and mobile apps, from database design and APIs to the interface.' },
      { title: 'AI-powered applications', description: 'Putting language models and machine learning to work inside real products.' },
      { title: 'Problem-solving', description: 'Analytical thinking, practised in team projects and hackathons.' },
    ],
    facts: [
      { label: 'Currently', value: 'Building URJA' },
      { label: 'Hackathons', value: '8 participated in' },
    ],
  },

  reel: { words: ['Play', 'Reel'], video: '/assets/video.mp4' },

  projects: [
    {
      id: 'urja',
      title: 'URJA Adventures',
      summary:
        'A full-stack travel-tech marketplace, in development: trip organisers list packages, and travellers discover, plan and book experiences in one place.',
      stack: [],
      repoUrl: 'https://github.com/Rajkshitiz2004/Project_Urja.git',
      liveUrl: 'https://projecturja.vercel.app',
      details: [
        'Founded in 2026. I am conceptualising and developing the platform.',
        'The design covers AI-powered itinerary planning, multi-role dashboards, booking workflows and real-time communication.',
      ],
    },
    {
      id: 'nyayamitra',
      title: 'NyayaMitra',
      summary:
        'A legal literacy tool for Indian tenants, employees and consumers that explains contracts in plain language, based on Indian law.',
      stack: ['React 19', 'TypeScript', 'FastAPI', 'PostgreSQL', 'SQLAlchemy', 'Alembic', 'Docker', 'PyMuPDF'],
      repoUrl: 'https://github.com/Rajkshitiz2004/HackLegaly.git',
      liveUrl: 'https://frontend-six-orcin-x8rkuhwm7x.vercel.app',
      details: [
        'I built the privacy layer: it redacts Aadhaar, PAN and bank details, and the backend blocks AI processing (HTTP 403) unless the user has consented to that exact document. It uses a 27-entity database.',
        'Built for Hacktoberfest and deployed on Vercel.',
      ],
    },
    {
      id: 'rajbhasha-ai',
      title: 'RajBhasha AI',
      summary:
        'Translates government portal pages from English to Hindi right in the page, using a glossary of official terms and a local AI model.',
      stack: ['React', 'Node.js', 'Express', 'Prisma', 'PostgreSQL', 'Hugging Face Transformers', 'JWT'],
      repoUrl: 'https://github.com/Rajkshitiz2004/SEM3MajorProjectSubmission.git',
      liveUrl: 'https://sem3majorprojectsubmission.vercel.app',
      details: [
        'I built the DOM translation engine (TreeWalker, a MutationObserver guard against repeat translation, one-click restore) and a database designed to BCNF.',
        'Semester 3 major project, deployed.',
      ],
    },
    {
      id: 'todo-mobile',
      title: 'ToDo Mobile App',
      summary: 'An Android task manager with reminders, a calendar view, a progress dashboard and themes.',
      stack: ['React Native', 'Expo', 'Node.js', 'Express', 'PostgreSQL', 'Prisma', 'Google OAuth'],
      repoUrl: 'https://github.com/Rajkshitiz2004/AD-MAD_SEM3Project.git',
      liveUrl: '',
      details: [
        'I built the REST API (auth, tasks, reminders, notifications), a background worker that sends reminders, input validation and API tests.',
      ],
    },
    {
      id: 'api-response-kit',
      title: 'API Response Kit',
      summary:
        'A published npm library that standardises Express API responses, pagination and error handling, with zero dependencies.',
      stack: ['Node.js', 'Express', 'npm'],
      repoUrl: 'https://github.com/Rajkshitiz2004/npmPackage.git',
      liveUrl: 'https://npmpackagewebsite.vercel.app/',
      details: ['I wrote and published the package, and built a deployed live playground backend that runs it.'],
    },
    {
      id: 'demand-forecasting',
      title: 'Inventory Demand Forecasting',
      summary: 'Predicts demand for each product so small retailers can plan restocking.',
      stack: ['React', 'FastAPI', 'Python', 'statsmodels (Holt-Winters)', 'SQLite'],
      repoUrl: 'https://github.com/Rajkshitiz2004/NOOBS_CLUB_Inventory-Demand-Forecasting-Tool.git',
      liveUrl: 'https://inventory-demand-forecasting-tool.vercel.app/',
      details: [
        'My role was backend developer: API design and model implementation.',
        'Hackathon project for NOOBS Club, deployed.',
      ],
    },
  ],

  skills: [
    { name: 'Programming languages', visual: 'code', items: ['Python', 'JavaScript', 'TypeScript', 'SQL', 'Bash', 'PowerShell', 'Zsh'] },
    { name: 'Frontend', visual: 'frontend', items: ['React.js', 'React Native', 'Angular', 'Vue.js', 'Tailwind CSS', 'Electron', 'Expo'] },
    { name: 'Backend', visual: 'backend', items: ['Node.js', 'Express.js', 'FastAPI', 'SQLAlchemy'] },
    { name: 'Databases', visual: 'database', items: ['PostgreSQL', 'MongoDB', 'Neo4j', 'SQLite', 'Pinecone', 'Supabase', 'Firebase', 'Prisma', 'TypeORM'] },
    { name: 'Systems and cloud', visual: 'cloud', items: ['AWS', 'GCP', 'Vercel', 'Netlify', 'Render', 'Docker', 'GitHub Actions', 'GitLab CI'] },
    { name: 'AI and ML', visual: 'ai', items: ['TensorFlow', 'PyTorch', 'Scikit-learn', 'Pandas', 'NumPy', 'Transformers'] },
    {
      name: 'AI tools',
      visual: 'ai',
      items: ['ChatGPT', 'Claude', 'Claude Code', 'Gemini', 'GitHub Copilot', 'Perplexity', 'DeepSeek', 'v0', 'Replit Agent', 'NotebookLM', 'Hugging Face', 'Ollama', 'LM Studio', 'n8n'],
    },
    { name: 'Tools and design', visual: 'tools', items: ['Git', 'GitHub', 'Linux', 'VS Code', 'Cursor', 'Figma'] },
  ],

  dive: {
    lines: ['Ideas into working products'],
    finalHeadline: "Let's build something",
  },

  education: [
    {
      degree: 'B.Tech in Computer Science Engineering (AI & ML)',
      institution: 'Newton School of Technology, Ajeenkya D.Y. Patil University',
      duration: '2025 – 2029',
      details: 'CGPA: 8.35/10',
    },
  ],

  resume: {
    summary: [
      'B.Tech Computer Science Engineering student specialising in AI & ML, with strong skills in full-stack development, problem-solving and AI-powered application development.',
      'Hackathons: Smart India Hackathon 2025, Nirmaan 2.0, OverClock 2025, Construct 2025, Impact India 2025, Hackron 2.0, Tekron 2.0 and a 24-hour college hackathon.',
    ],
    file: '/assets/Resume.pdf',
    previewFile: '/assets/resume.html',
    facts: [{ label: 'Format', value: 'PDF' }],
  },

  contact: {
    headline: "Let's talk",
    intro: 'Have an internship, a project or an idea? Send me a message.',
    email: 'rajkshitiz816@gmail.com',
    socials: [
      { label: 'GitHub', href: 'https://github.com/Rajkshitiz2004' },
      { label: 'LinkedIn', href: '[SOCIAL_LINK_PLACEHOLDER]' },
    ],
    photo: { src: '/assets/Pic.png', alt: 'Kshitiz Raj' },
  },
};
