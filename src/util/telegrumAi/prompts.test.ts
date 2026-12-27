import { describe, expect, it } from 'vitest';

import { joinInstructions, parseReplies, parseTranslations } from './prompts';

describe('AI answers', () => {
  it('reads replies with numbers, bullets and quotes', () => {
    expect(parseReplies('1. Yes\n\n- «Later»\n"No"\nextra')).toEqual(['Yes', 'Later', 'No']);
    expect(parseReplies('2026 is fine')).toEqual(['2026 is fine']);
  });

  it('accepts only a full list of translations', () => {
    expect(parseTranslations('```json\n["a","b"]\n```', 2)).toEqual(['a', 'b']);
    expect(parseTranslations('["a"]', 2)).toBeUndefined();
    expect(parseTranslations('[1,2]', 2)).toBeUndefined();
    expect(parseTranslations('sorry', 1)).toBeUndefined();
  });

  it('cuts the personal instructions, not the task', () => {
    expect(joinInstructions('Task.', 'No emoji.', 9)).toBe('Task. No ');
    expect(joinInstructions('Task.', '')).toBe('Task.');
  });
});
