const CHUNK_SIZE = 1024 * 1024;

export async function readChunks(blob, onChunk) {
  for (let start = 0; start < blob.size || start === 0; start += CHUNK_SIZE) {
    await onChunk(await toBase64(blob.slice(start, start + CHUNK_SIZE)));
  }
}

function toBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** The sender chooses the name, so it must not leave the folder */
export function getSafeName(name) {
  // eslint-disable-next-line no-control-regex
  const safe = String(name || '').replace(/[\\/:*?"<>|\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '_').replace(/^\.+/, '');
  const dot = safe.lastIndexOf('.');
  const extension = dot > 0 ? safe.slice(dot).slice(0, 20) : '';
  return (dot > 0 ? safe.slice(0, dot) : safe).slice(0, 100) + extension || 'file';
}

/** `#rgb`, `#rrggbb` or `rgb(…)` of the theme to what the system bars need */
export function parseBarColor(color) {
  const value = String(color).trim();
  const short = /^#([\da-f])([\da-f])([\da-f])$/i.exec(value);
  const long = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(value);
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(value);
  let channels;
  if (short) channels = short.slice(1).map((c) => parseInt(c + c, 16));
  else if (long) channels = long.slice(1).map((c) => parseInt(c, 16));
  else if (rgb) channels = rgb.slice(1).map(Number);
  else return undefined;
  const [r, g, b] = channels;
  return {
    color: `#${channels.map((c) => Math.min(c, 255).toString(16).padStart(2, '0')).join('')}`,
    isDark: (r * 299 + g * 587 + b * 114) / 1000 < 128,
  };
}
