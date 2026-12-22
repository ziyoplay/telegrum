import type { AppDesign } from '../types';

export const DEFAULT_DESIGN: AppDesign = 'desktop';
export const DESIGNS: AppDesign[] = ['desktop', 'classic', 'cards', 'minimal'];

export function applyDesign(design: AppDesign = DEFAULT_DESIGN) {
  DESIGNS.forEach((name) => {
    document.documentElement.classList.toggle(`design-${name}`, name === design);
  });
}
