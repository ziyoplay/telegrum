const fs = require('fs');
const path = require('path');

/** Picks a free name in the folder, so that a download never overwrites a file */
function getFreePath(dir, name, takenPaths = new Set()) {
  // The name comes from a chat, so it must not lead out of the folder
  const safeName = path.basename(name.replace(/[\\/:*?"<>|\0-\x1f]/g, '_')).replace(/[. ]+$/, '') || 'file';
  const { name: base, ext } = path.parse(safeName);
  for (let i = 0; ; i++) {
    const file = path.join(dir, i ? `${base} (${i})${ext}` : safeName);
    if (!takenPaths.has(file) && !fs.existsSync(file)) return file;
  }
}

function trackDownloads(session, { getFolder, getShouldAsk }) {
  // Files being written, as a file appears on the disk only later
  const activePaths = new Set();

  session.on('will-download', (_event, item, contents) => {
    let file;
    if (getShouldAsk()) {
      item.setSaveDialogOptions({ defaultPath: path.join(getFolder(), item.getFilename()) });
    } else {
      try {
        const folder = getFolder();
        fs.mkdirSync(folder, { recursive: true });
        file = getFreePath(folder, item.getFilename(), activePaths);
        activePaths.add(file);
        item.setSavePath(file);
      } catch {
        // The folder is gone or read-only: Electron asks for another place
      }
    }

    item.once('done', (_e, state) => {
      activePaths.delete(file);
      if (contents.isDestroyed()) return;
      contents.send('download-done', { url: item.getURL(), state, path: item.getSavePath() });
    });
  });
}

module.exports = { getFreePath, trackDownloads };
