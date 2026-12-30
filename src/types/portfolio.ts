/** Ids of the seven content sections. Their order in the config sets page order and numbering. */
export type SectionId =
  | 'hero'
  | 'about'
  | 'projects'
  | 'skills'
  | 'education'
  | 'resume'
  | 'contact';

export interface SectionConfig {
  id: SectionId;
  /** Label shown in the navigation. */
  navLabel: string;
  /** Section heading. The hero uses `hero.headline` instead. */
  heading: string;
  /** Set to false to hide the section and remove it from navigation. */
  enabled?: boolean;
}

export interface Fact {
  label: string;
  value: string;
}

export interface Link {
  label: string;
  /** A value starting with "[" counts as a placeholder and renders as inactive. */
  href: string;
}

export interface Project {
  /** Unique, stable id. */
  id: string;
  title: string;
  /** One or two sentences on the architecture. */
  summary: string;
  /** Technologies used. */
  stack: string[];
  /** Image path under /public. Omit to show a live `liveUrl` website preview, or a generated schematic when neither is set. */
  preview?: string;
  previewAlt?: string;
  repoUrl?: string;
  liveUrl?: string;
  /** Paragraphs shown in the case view. */
  details?: string[];
  /** Ordered layers or services of the system, shown as a flow. */
  architecture?: string[];
}

/** 3D object shown for a category in the skills tunnel. */
export type SkillVisual = 'code' | 'frontend' | 'backend' | 'database' | 'cloud' | 'ai' | 'tools';

export interface SkillCategory {
  name: string;
  items: string[];
  /** Omit for a generic crystal. */
  visual?: SkillVisual;
}

export interface EducationEntry {
  degree: string;
  institution: string;
  duration: string;
  coursework?: string[];
  details?: string;
}

export interface Portfolio {
  meta: {
    title: string;
    description: string;
    /** Public URL of the site, for social cards. */
    url?: string;
    /** Social card image URL. */
    image?: string;
  };
  /** Image behind the whole site (or poster/fallback for backgroundVideo), path under /public. */
  background?: string;
  /** Optional looping background video behind the whole site, path under /public. */
  backgroundVideo?: string;
  /** Text typed by the loading terminal. Display only; nothing is run. */
  loader?: { command: string };
  identity: {
    name: string;
    role: string;
    /** Optional avatar/logo path under /public shown next to the name in navigation. */
    avatar?: string;
    /** Short facts shown as hero metadata. */
    facts: Fact[];
  };
  sections: SectionConfig[];
  hero: {
    /** Each entry is one masked headline line. */
    headline: string[];
    intro: string;
    primaryCta: { label: string; target: SectionId };
    secondaryCta: { label: string; target: SectionId };
  };
  about: {
    statement: string;
    description: string[];
    focusAreas: { title: string; description: string }[];
    avatar?: { src?: string; alt: string };
    facts: Fact[];
  };
  projects: Project[];
  /** Panel that grows on scroll, just before the projects. Remove it to hide. */
  reel?: {
    /** Two words either side of the play button. Keep them short. */
    words: [string, string];
    /** Video path under /public. Without it the play button is inactive. */
    video?: string;
  };
  skills: SkillCategory[];
  /** The 3D boy's flight, which presents the skills. Remove it for a plain list. */
  dive?: {
    /** Large headline around the portal. */
    lines: string[];
    /** Closing line shown among the stickers. */
    finalHeadline: string;
  };
  education: EducationEntry[];
  resume: {
    summary: string[];
    /** PDF path under /public. */
    file: string;
    /** Optional interactive HTML resume path under /public shown in the preview modal. */
    previewFile?: string;
    facts: Fact[];
  };
  contact: {
    /** Oversized closing line. */
    headline: string;
    intro: string;
    email: string;
    socials: Link[];
    /** Optional portrait photo shown below social links. */
    photo?: { src: string; alt: string };
    /** Optional form service endpoint (POST, JSON). Without it the form opens the visitor's mail app. */
    formEndpoint?: string;
  };
}
