const fs = require('fs');
const os = require('os');

const MAX_LOG_SIZE = 256 * 1024;
const TICK = 1000;
const MIN_FREEZE = 1000;

/**
 * Keeps a local list of freezes with what caused them. A late main process means that the whole computer was busy,
 * a late page alone means that the app itself was. It has times and names of functions, and nothing from the chats.
 */
function createFreezeLog(file) {
  function write(source, duration, details) {
    const line = JSON.stringify({
      time: new Date().toISOString(),
      source,
      duration: Math.round(duration),
      freeMemoryMb: Math.round(os.freemem() / 2 ** 20),
      ...details,
    });
    fs.stat(file, (_err, stat) => {
      fs.writeFile(file, `${line}\n`, { flag: stat?.size > MAX_LOG_SIZE ? 'w' : 'a' }, () => {});
    });
  }

  let lastTick = performance.now();
  setInterval(() => {
    const now = performance.now();
    const delay = now - lastTick - TICK;
    lastTick = now;
    if (delay > MIN_FREEZE) write('main', delay);
  }, TICK);

  return {
    /** The page is less trusted, so only the expected fields are taken from it */
    addFromPage({ duration, blocking, scripts }) {
      write('page', Number(duration), {
        blocking: Math.round(Number(blocking)),
        scripts: scripts.slice(0, 3).map((script) => String(script).slice(0, 200)),
      });
    },
  };
}

module.exports = { createFreezeLog };
