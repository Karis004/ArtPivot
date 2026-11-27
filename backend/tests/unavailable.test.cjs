const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');

test('offline database fails promptly with JSON; malformed JSON returns 400', { timeout: 15000 }, async t => {
  const reservation = net.createServer();
  await new Promise(resolve => reservation.listen(0, '127.0.0.1', resolve));
  const port = reservation.address().port;
  await new Promise(resolve => reservation.close(resolve));
  // An explicitly empty URI prevents dotenv from connecting to any real database.
  const child = spawn(process.execPath, ['-r', 'ts-node/register', 'src/server.ts'], {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, MONGODB_URI: '', PORT: String(port), CLOUDINARY_CLOUD_NAME: '' },
    windowsHide: true, stdio: ['ignore', 'pipe', 'pipe']
  });
  t.after(() => child.kill());
  child.stderr.resume();
  await new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('exit', code => reject(new Error(`Test server exited: ${code}`)));
    child.stdout.on('data', chunk => { if (chunk.toString().includes('http://localhost:')) resolve(); });
  });
  const start = Date.now();
  const response = await fetch(`http://127.0.0.1:${port}/api/periods`);
  assert.equal(response.status, 503);
  assert.equal((await response.json()).ok, false);
  assert.ok(Date.now() - start < 5000, 'Do not wait for Mongoose command-buffer timeouts');
  const malformed = await fetch(`http://127.0.0.1:${port}/api/artworks`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{broken'
  });
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).ok, false);
});
