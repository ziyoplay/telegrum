import './emojiFallback';

import { describe, expect, it } from 'vitest';

function failImage(src: string, alt: string) {
  const image = document.createElement('img');
  image.setAttribute('src', src);
  image.alt = alt;
  document.body.append(image);
  image.dispatchEvent(new Event('error'));
  return image.getAttribute('src')!;
}

describe('emoji fallback', () => {
  it('draws the system emoji when an emoji image fails', () => {
    const src = failImage('./img-apple-64/1f4da.avif', '📚');
    expect(src.startsWith('data:image/svg+xml,')).toBe(true);
    expect(decodeURIComponent(src)).toContain('>📚</text>');
  });

  it('leaves other images alone', () => {
    expect(failImage('./photo.png', '📚')).toBe('./photo.png');
  });
});
