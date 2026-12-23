const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');

for (const [content, expected] of [
    ['Exiting with return value 0 (EX_OK: successful termination)', 'success'],
    ['Messages transferred : 3\nExiting with return value 12 (error)\nRemoving pidfile /tmp/job.pid', 'error'],
    ['AUTHENTICATION_FAILURE\nExiting with return value 161 (error)', 'error'],
    ['Removing pidfile /tmp/job.pid', null],
    ['Exiting with return value ', null],
]) {
    test(content, async () => {
        const alerts = [];
        let poll;
        let stopped = false;
        const context = {
            setInterval(callback) { poll = callback; },
            clearInterval() { stopped = true; },
            fetch: async () => ({ json: async () => ({ success: true, content }) }),
            localStorage: { removeItem() {} },
            Swal: { fire(title, message, type) { alerts.push(type); } },
            console: { error(error) { throw error; } },
        };
        vm.runInNewContext(fs.readFileSync(require.resolve('../src/public/js/app.js'), 'utf8'), context);
        const app = context.migrationApp();
        Object.assign(app, { jobId: 'test', migrating: true, $nextTick() {} });
        app.startPolling();
        await poll();
        assert.deepEqual(alerts, expected ? [expected] : []);
        if (content.startsWith('Messages transferred')) assert.equal(app.summaryData.transferred, '3');
        assert.equal(stopped, Boolean(expected));
        assert.equal(app.migrating, !expected);
    });
}
