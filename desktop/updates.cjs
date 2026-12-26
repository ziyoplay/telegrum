const { NsisUpdater } = require('electron-updater');

function createUpdates({ onProgress }) {
  // Finds the releases by `app-update.yml` in the resources of the app
  const updater = new NsisUpdater();
  updater.autoDownload = false;
  // A downloaded update is also installed when the user closes the app on their own
  updater.autoInstallOnAppQuit = true;
  // The installers are built without the block map that partial downloads need
  updater.disableDifferentialDownload = true;
  // Failures reach the caller as rejections, and an unhandled `error` event would throw
  updater.on('error', () => {});
  updater.on('download-progress', ({ percent }) => onProgress(Math.floor(percent)));

  let checking;

  async function downloadNewer() {
    const result = await updater.checkForUpdates();
    if (!result) throw new Error('The desktop updater is inactive');
    if (!result.isUpdateAvailable) return undefined;
    // Checks the hash. An installer downloaded earlier is taken from the disk
    await updater.downloadUpdate();
    return result.updateInfo.version;
  }

  return {
    /** Downloads the newer version, if there is one, and resolves to it when it is ready to be installed */
    check() {
      checking ||= downloadNewer().finally(() => {
        checking = undefined;
      });
      return checking;
    },

    /** Closes the app, installs the downloaded version without any window and starts the app again */
    install() {
      return new Promise((_resolve, reject) => {
        updater.once('error', reject);
        updater.quitAndInstall(true, true);
      });
    },
  };
}

module.exports = { createUpdates };
