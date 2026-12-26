import { describe, expect, it } from 'vitest';

import { type ApiFormattedText, ApiMessageEntityTypes } from '../../api/types';

import { addEntityMarks, parseEntityMarks } from './entityMarks';

const SOURCE: ApiFormattedText = {
  text: 'Hello big world',
  entities: [
    { type: ApiMessageEntityTypes.Bold, offset: 6, length: 9 },
    { type: ApiMessageEntityTypes.TextUrl, offset: 6, length: 3, url: 'https://example.com' },
  ],
};

describe('entity marks', () => {
  it('restores the same text and entities', () => {
    const marked = addEntityMarks(SOURCE);
    expect(marked).toBe('Hello ⟦0⟧⟦1⟧big⟦/1⟧ world⟦/0⟧');
    expect(parseEntityMarks(marked, SOURCE.entities)).toEqual(SOURCE);
  });

  it('follows the parts a rewrite has moved', () => {
    expect(parseEntityMarks('⟦0⟧Мир⟦/0⟧, привет', SOURCE.entities)).toEqual({
      text: 'Мир, привет',
      entities: [{ type: ApiMessageEntityTypes.Bold, offset: 0, length: 3 }],
    });
  });

  it('drops broken and unknown marks', () => {
    expect(parseEntityMarks('⟦0⟧a ⟦7⟧b⟦/7⟧⟦1⟧⟦/1⟧', SOURCE.entities)).toEqual({ text: 'a b', entities: undefined });
  });
});
