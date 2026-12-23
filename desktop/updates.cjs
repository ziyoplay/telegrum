const { NsisUpdater } = require('electron-updater');

function createUpdates({ onProgress }) {
  // Finds the releases by `app-update.yml` in the resources of the app
  const updater = new NsisUpdater();
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = false;
  // The installers are built without the block map that partial downloads need
  updater.disableDifferentialDownload = true;
  // Failures reach the caller as rejections, and an unhandled `error` event would throw
  updater.on('error', () => {});
  updater.on('download-progress', ({ percent }) => onProgress(Math.floor(percent)));

  let installing;

  return {
    /** Resolves to the version that can be installed, if there is a newer one */
    async check() {
      const result = await updater.checkForUpdates();
      return result?.isUpdateAvailable ? result.updateInfo.version : undefined;
    },

    /** Downloads the installer, checks its hash, then closes the app, installs silently and starts it again */
    install() {
      installing ||= updater.checkForUpdates()
        .then(() => updater.downloadUpdate())
        .then(() => updater.quitAndInstall(true, true))
        .finally(() => { installing = undefined; });
      return installing;
    },
  };
}

module.exports = { createUpdates };
