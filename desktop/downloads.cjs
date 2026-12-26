const fs = require('fs');
const path = require('path');

// Files that run code when opened. They come from chats, so one click must not start them.
const PROGRAM_EXTENSIONS = new Set(`
  ade adp app appinstaller application appref-ms appx appxbundle bas bat chm cmd com cpl crt diagcab dll exe gadget hlp
  hta inf ins iso img isp jar jnlp job js jse library-ms lnk mad maf mam maq mar mas mau mav maw mda mdb mde mdt mdw mdz
  mht mhtml msc msh msh1 msh2 mshxml msi msix msixbundle msp mst ocx ops pcd pif pl ppkg prf ps1 ps1xml ps2 ps2xml psc1
  psc2 psd1 psm1 py pyc pyo pyw pyz pyzw rb rdp reg scf scr sct search-ms searchconnector-ms settingcontent-ms
  sh shb shs
  slk sys theme themepack url vb vbe vbs vhd vhdx vsmacros website wsb ws wsc wsf wsh xbap xll xlam xlsm xltm docm dotm
  pptm potm ppam ppsm sldm xnk
`.trim().split(/\s+/));

function isProgram(file) {
  // Windows ignores dots and spaces at the end, and a colon after the drive names a hidden stream of a file
  const name = file.replace(/^[a-z]:/i, '').replace(/[. ]+$/, '');
  return name.includes(':') || PROGRAM_EXTENSIONS.has(path.extname(name).slice(1).toLowerCase());
}

/** Picks a free name in the folder, so that a download never overwrites a file */
function getFreePath(dir, name, takenPaths = new Set()) {
  // The name comes from a chat, so it must not lead out of the folder
  // eslint-disable-next-line no-control-regex -- Windows file names exclude control characters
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

module.exports = { getFreePath, isProgram, trackDownloads };
