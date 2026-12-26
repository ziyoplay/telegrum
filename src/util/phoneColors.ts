import type { ThemeKey } from '../types';

import themeColors from '../styles/themes.json';
import { IS_MOBILE } from './browser/windowEnvironment';

// The default colors of Telegram for iPhone. An accent or a theme picked by the user goes over them
const PHONE_COLORS: Record<ThemeKey, Record<string, string>> = {
  light: {
    '--color-primary': '#0088ff',
    '--color-links': '#0088ff',
    '--color-chat-active': '#0088ff',
    '--color-primary-shade': '#0077e0',
    '--color-primary-shade-darker': '#006acc',
    '--color-primary-tint': '#0088ff1a',
    '--color-background-secondary': '#efeff4',
    '--color-text-secondary': '#8e8e93',
  },
  dark: {
    '--color-primary': '#3e88f7',
    '--color-primary-opacity': '#6898d71e',
    '--color-primary-opacity-hover': '#6898d740',
    '--color-primary-tint': '#6398dd1a',
    '--color-primary-shade': '#648cc1',
    '--color-primary-shade-darker': '#5580b8',
    '--color-background-own': '#3a6fb7',
    '--color-background-own-selected': '#3b7cd1',
    '--color-chat-active': '#5d89c3',
    '--color-chat-active-greyed': '#799dcd',
    '--color-links': '#3e88f7',
    '--color-active': '#3e88f7',
    '--color-active-darker': '#648cc1',
    '--color-text-meta-colored': '#6898d7',
    '--color-reply-own-hover': '#6596d6',
    '--color-reply-own-active': '#6aa0e7',
    '--color-poll-check-own': '#5d89c3',
    '--color-code': '#6398dd',
    '--color-message-reaction-hover': '#2e3743',
    '--color-message-reaction-own': '#5378a8',
    '--color-message-reaction-hover-own': '#4d6b92',
    '--color-message-reaction-chosen-hover': '#548eda',
    '--color-voice-transcribe-button': '#272f38',
    '--color-voice-transcribe-button-own': '#6492ce',
    '--color-background': '#1c1c1e',
    '--color-background-secondary': '#000000',
    '--color-chat-hover': '#2c2c2e',
  },
};

export const IS_PHONE_PALETTE = IS_MOBILE && Math.min(window.screen.width, window.screen.height) <= 600;

if (IS_PHONE_PALETTE) {
  const colors = themeColors as Record<string, string[]>;
  Object.entries(PHONE_COLORS.light).forEach(([property, value]) => {
    colors[property] = [value, colors[property][1]];
  });
  Object.entries(PHONE_COLORS.dark).forEach(([property, value]) => {
    colors[property] = [colors[property][0], value];
  });
}

// The chat list lies on the screen itself, and in the dark theme the screen is darker than cards and bars
export function buildPhoneSurfaces(background: string) {
  return {
    '--phone-surface': background,
    '--phone-list-background': background === PHONE_COLORS.dark['--color-background'] ? '#000000' : background,
  };
}
