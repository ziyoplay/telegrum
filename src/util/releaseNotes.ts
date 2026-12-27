import { getActions } from '../global';

import type { IconName } from '../types/icons';
import type { RegularLangKey } from '../types/language';

type ReleaseNotes = {
  version: string;
  icon: IconName;
  textKeys: RegularLangKey[];
};

const STORAGE_KEY = 'telegrumSeenVersion';
// The last published version that did not store the seen one
const DEFAULT_SEEN_VERSION = '0.6.1';

/** What changed for the user, newest first. Every release adds its entry here */
export const RELEASE_NOTES: ReleaseNotes[] = [
  { version: '0.7.3', icon: 'phone', textKeys: ['ReleaseNote073Swipe', 'ReleaseNote073Stories'] },
  { version: '0.7.2', icon: 'animations', textKeys: ['ReleaseNote072Switch', 'ReleaseNote072Resize'] },
  { version: '0.7.1', icon: 'phone', textKeys: ['ReleaseNote071Smooth', 'ReleaseNote071Calls'] },
  { version: '0.7.0', icon: 'phone', textKeys: ['ReleaseNote070Glass', 'ReleaseNote070Jelly'] },
  { version: '0.6.9', icon: 'palette', textKeys: ['ReleaseNote069Designs', 'ReleaseNote069Settings'] },
  { version: '0.6.8', icon: 'download', textKeys: ['ReleaseNote068Update'] },
  { version: '0.6.7', icon: 'phone', textKeys: ['ReleaseNote067Phone', 'ReleaseNote067Gestures'] },
  {
    version: '0.6.6',
    icon: 'bolt',
    textKeys: ['ReleaseNote066Priority', 'ReleaseNote066Log', 'ReleaseNote066Stories'],
  },
  { version: '0.6.5', icon: 'palette', textKeys: ['ReleaseNote065Phone', 'ReleaseNote065Design'] },
  { version: '0.6.4', icon: 'gift', textKeys: ['ReleaseNote064Window', 'ReleaseNote064Status'] },
  { version: '0.6.3', icon: 'download', textKeys: ['ReleaseNote063Open', 'ReleaseNote063Folder'] },
  { version: '0.6.2', icon: 'settings', textKeys: ['ReleaseNote062Lists', 'ReleaseNote062Enter'] },
  { version: '0.6.1', icon: 'smile', textKeys: ['ReleaseNote061Emoji'] },
  {
    version: '0.6.0',
    icon: 'ai',
    textKeys: ['ReleaseNote060Ai', 'ReleaseNote060Formatting', 'ReleaseNote060Checklists'],
  },
];

export function getReleaseNotesSince(version: string) {
  return RELEASE_NOTES.filter((notes) => notes.version.localeCompare(version, undefined, { numeric: true }) > 0);
}

/** A new user has nothing to compare the installed version with */
export function skipReleaseNotes() {
  localStorage.setItem(STORAGE_KEY, TELEGRUM_VERSION);
}

/** Shows once after an update what changed since the version that the user had */
export function showNewReleaseNotes() {
  const sinceVersion = localStorage.getItem(STORAGE_KEY) || DEFAULT_SEEN_VERSION;
  skipReleaseNotes();
  if (getReleaseNotesSince(sinceVersion).length) getActions().openReleaseNotesModal({ sinceVersion });
}
