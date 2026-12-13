import { portfolio } from '../data/portfolio.config';
import type { SectionId } from '../types/portfolio';
import { pad } from './utils';

/** Enabled sections in page order, with their derived numbers. */
export const sections = portfolio.sections
  .filter((s) => s.enabled !== false)
  .map((s, i) => ({ ...s, number: pad(i + 1) }));

export type Section = (typeof sections)[number];
export const hasSection = (id: SectionId) => sections.some((s) => s.id === id);
