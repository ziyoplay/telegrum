const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { constants: { priority: { PRIORITY_ABOVE_NORMAL, PRIORITY_NORMAL } } } = require('node:os');
const { test } = require('node:test');
const { trackPriority } = require('./priority.cjs');

test('raises the priority only while a window is in use', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const app = new EventEmitter();
  app.getAppMetrics = () => [{ pid: 1, type: 'Browser' }, { pid: 2, type: 'GPU' }, { pid: 3, type: 'Tab' }];
  let calls = [];
  trackPriority(app, (pid, priority) => {
    calls.push([pid, priority]);
    if (pid === 1) throw new Error('No such process');
  });
  const raised = [1, 2, 3].map((pid) => [pid, PRIORITY_ABOVE_NORMAL]);

  app.emit('browser-window-focus');
  assert.deepEqual(calls, raised);

  calls = [];
  t.mock.timers.tick(5000);
  assert.deepEqual(calls, raised);

  calls = [];
  app.emit('browser-window-blur');
  t.mock.timers.tick(20000);
  assert.deepEqual(calls, [[1, PRIORITY_NORMAL], [3, PRIORITY_NORMAL]]);
});
