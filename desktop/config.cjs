const fs = require('fs');

const APP_ICONS = ['violet', 'emerald', 'sunset', 'midnight'];

function parseCredentials(apiId, apiHash) {
  const id = String(apiId).trim();
  const hash = String(apiHash).trim().toLowerCase();
  return /^\d{1,10}$/.test(id) && Number(id) > 0 && /^[0-9a-f]{32}$/.test(hash)
    ? { apiId: Number(id), apiHash: hash } : undefined;
}

function readConfig(file) {
  try {
    const {
      apiId, apiHash, appIcon, downloadFolder, shouldAskDownloadFolder,
    } = JSON.parse(fs.readFileSync(file, 'utf8'));
    return {
      ...parseCredentials(apiId, apiHash),
      appIcon: APP_ICONS.includes(appIcon) ? appIcon : APP_ICONS[0],
      downloadFolder: typeof downloadFolder === 'string' ? downloadFolder : undefined,
      shouldAskDownloadFolder: Boolean(shouldAskDownloadFolder),
    };
  } catch {
    // Missing or damaged file: the setup window asks again
    return { appIcon: APP_ICONS[0] };
  }
}

module.exports = { APP_ICONS, parseCredentials, readConfig };
