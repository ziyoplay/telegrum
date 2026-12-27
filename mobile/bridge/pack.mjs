// An update is one file: gzip over the length of a JSON list in 4 bytes, the list of `[path, size]`, and the files themselves

export function isNewer(version, current) {
  const [a, b] = [version, current].map((value) => String(value).split('.').map(Number));
  if (a.length !== 3 || a.some((part) => !Number.isInteger(part))) return false;
  const index = a.findIndex((part, i) => part !== b[i]);
  return index !== -1 && a[index] > b[index];
}

export async function unpack(blob) {
  const stream = blob.stream().pipeThrough(new DecompressionStream('gzip'));
  const data = await new Response(stream).blob();
  const start = 4 + new DataView(await data.slice(0, 4).arrayBuffer()).getUint32(0);
  const list = JSON.parse(await data.slice(4, start).text());

  let offset = start;
  const files = list.map(([path, size]) => {
    if (!/^[\w.-]+(\/[\w.-]+)*$/.test(path) || path.split('/').includes('..')) throw new Error(`Bad path ${path}`);
    offset += size;
    return { path, blob: data.slice(offset - size, offset) };
  });
  if (offset !== data.size) throw new Error('The update is cut off');
  return files;
}

export async function getSha256(blob) {
  const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
