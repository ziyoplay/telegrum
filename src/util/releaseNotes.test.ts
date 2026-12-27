import { describe, expect, it } from 'vitest';

import { version as currentVersion } from '../../desktop/package.json';
import { getReleaseNotesSince, RELEASE_NOTES } from './releaseNotes';

describe('release notes', () => {
  it('describe the version being built', () => {
    expect(RELEASE_NOTES[0].version).toBe(currentVersion);
  });

  it('cover every version that the user skipped', () => {
    expect(getReleaseNotesSince('0.6.1').map(({ version }) => version).slice(-2)).toEqual(['0.6.3', '0.6.2']);
    expect(getReleaseNotesSince(currentVersion)).toEqual([]);
    expect(getReleaseNotesSince('0.10.0')).toEqual([]);
  });
});
