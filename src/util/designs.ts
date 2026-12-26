import type { AppDesign } from '../types';

import { pause } from './schedulers';

export const DEFAULT_DESIGN: AppDesign = 'desktop';
export const DESIGNS: AppDesign[] = ['desktop', 'classic', 'aurora', 'neon', 'cards', 'minimal'];

export function applyDesign(design: AppDesign = DEFAULT_DESIGN) {
  DESIGNS.forEach((name) => {
    document.documentElement.classList.toggle(`design-${name}`, name === design);
  });
}

// Settings are applied some frames after the action
export async function waitForDesign(design: AppDesign) {
  for (let i = 0; i < 20 && !document.documentElement.classList.contains(`design-${design}`); i++) {
    await pause(16);
  }
}
