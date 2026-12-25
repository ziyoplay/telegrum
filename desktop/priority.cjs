const os = require('os');

const { PRIORITY_ABOVE_NORMAL, PRIORITY_NORMAL } = os.constants.priority;
const CHECK_INTERVAL = 5000;

/**
 * Keeps the app responsive on a busy computer: its processes go before the others while one of its windows is in use.
 * Shells like WacOS lower the priority of covered windows, and Windows does not raise it back by itself.
 */
function trackPriority(app, setPriority = os.setPriority) {
  let interval;

  function apply(priority) {
    app.getAppMetrics().forEach(({ pid, type }) => {
      // Chromium always keeps the GPU process above the normal priority
      if (type === 'GPU' && priority === PRIORITY_NORMAL) return;
      try {
        setPriority(pid, priority);
      } catch {
        // The process has just exited or is protected
      }
    });
  }

  app.on('browser-window-focus', () => {
    clearInterval(interval);
    apply(PRIORITY_ABOVE_NORMAL);
    // New processes start with the normal priority, and the shell can change it after the focus
    interval = setInterval(apply, CHECK_INTERVAL, PRIORITY_ABOVE_NORMAL);
  });
  app.on('browser-window-blur', () => {
    clearInterval(interval);
    apply(PRIORITY_NORMAL);
  });
}

module.exports = { trackPriority };
