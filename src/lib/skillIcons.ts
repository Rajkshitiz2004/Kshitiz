/**
 * Logos for skill names, from simple-icons. A skill without one gets its initials.
 * To give a new skill a logo, import it here and add its name to `ICONS`.
 */
import {
  siAngular, siClaude, siClaudecode, siCursor, siDeepseek, siDocker, siElectron, siExpo, siExpress,
  siFastapi, siFigma, siFirebase, siGit, siGithub, siGithubactions, siGithubcopilot, siGitlab,
  siGnubash, siGooglecloud, siGooglegemini, siHuggingface, siJavascript, siLinux, siLmstudio,
  siMongodb, siN8n, siNeo4j, siNetlify, siNodedotjs, siNotebooklm, siNumpy, siOllama, siPandas,
  siPerplexity, siPostgresql, siPrisma, siPython, siPytorch, siReact, siRender, siReplit,
  siScikitlearn, siSqlite, siSupabase, siTailwindcss, siTensorflow, siTypeorm, siTypescript, siV0,
  siVercel, siVuedotjs, siZsh,
} from 'simple-icons';

export interface SkillIcon {
  /** SVG path in a 24×24 box. */
  path: string;
  /** Brand colour, lifted when it would vanish on a dark background. */
  colour: string;
}

const key = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

const ICONS = {
  python: siPython, javascript: siJavascript, typescript: siTypescript, bash: siGnubash, zsh: siZsh,
  reactjs: siReact, reactnative: siReact, angular: siAngular, vuejs: siVuedotjs, tailwindcss: siTailwindcss,
  electron: siElectron, expo: siExpo, nodejs: siNodedotjs, expressjs: siExpress, fastapi: siFastapi,
  postgresql: siPostgresql, mongodb: siMongodb, neo4j: siNeo4j, supabase: siSupabase, firebase: siFirebase,
  prisma: siPrisma, typeorm: siTypeorm, sqlite: siSqlite, gcp: siGooglecloud, vercel: siVercel,
  netlify: siNetlify, render: siRender, docker: siDocker, githubactions: siGithubactions, gitlabci: siGitlab,
  tensorflow: siTensorflow, pytorch: siPytorch, scikitlearn: siScikitlearn, pandas: siPandas, numpy: siNumpy,
  transformers: siHuggingface, huggingface: siHuggingface, git: siGit, github: siGithub, linux: siLinux,
  cursor: siCursor, figma: siFigma, claude: siClaude, claudecode: siClaudecode, gemini: siGooglegemini,
  githubcopilot: siGithubcopilot, perplexity: siPerplexity, deepseek: siDeepseek, v0: siV0,
  replitagent: siReplit, notebooklm: siNotebooklm, ollama: siOllama, lmstudio: siLmstudio, n8n: siN8n,
};

function readable(hex: string) {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! < 90 ? '#F4F6FB' : `#${hex}`;
}

export function skillIcon(name: string): SkillIcon | undefined {
  const icon = (ICONS as Record<string, { path: string; hex: string } | undefined>)[key(name)];
  return icon && { path: icon.path, colour: readable(icon.hex) };
}

/** Initials shown for a skill that has no logo. */
export function monogram(name: string) {
  const words = name.split(/[\s.·-]+/).filter(Boolean);
  if (words.length > 1) return (words[0]![0]! + words[1]![0]!).toUpperCase();
  const capitals = name.replace(/[^A-Z0-9]/g, '');
  return capitals.length > 1 && capitals.length <= 3 ? capitals : name.slice(0, 2);
}
