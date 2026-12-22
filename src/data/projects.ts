import type { ProjectItem } from '../types';
import rawProjects from './projects.json';

/**
 * Editable Project Data
 * ---------------------
 * Edit `src/data/projects.json` directly OR use the visual form at `/#/admin`
 * to add, edit, reorder, and publish projects straight to GitHub & Vercel.
 */
export const projectsData: ProjectItem[] = rawProjects as ProjectItem[];
