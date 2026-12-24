const EMOJI_SRC_PREFIX = './img-apple-';

/** An emoji image that fails to load shows the system emoji, drawn inside an image, so the DOM stays as rendered */
export function handleEmojiError({ target }: Event) {
  if (!(target instanceof HTMLImageElement) || !target.alt) return;
  if (!target.getAttribute('src')?.startsWith(EMOJI_SRC_PREFIX)) return;

  target.src = buildSystemEmojiSrc(target.alt);
}

function buildSystemEmojiSrc(emoji: string) {
  const text = document.createElement('i');
  text.textContent = emoji;
  return `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">'
    + '<text x="32" y="51" font-size="48" text-anchor="middle" '
    + `font-family="Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, sans-serif">${text.innerHTML}</text></svg>`,
  )}`;
}

// `error` does not bubble, so it is caught on the way down
document.addEventListener('error', handleEmojiError, true);
