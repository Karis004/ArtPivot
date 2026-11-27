const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { imageUrlUploadHandler, parseImageUrl } = require('../src/imageUrlUpload');

async function withEndpoint(t, dependencies) {
  const app = express(); app.use(express.json());
  app.post('/upload', imageUrlUploadHandler(dependencies));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  return async body => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/upload`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
  };
}

test('public image URLs may contain queries or have no file extension', () => {
  assert.equal(parseImageUrl(' https://images.example.com/render?id=4&signature=abc#preview '), 'https://images.example.com/render?id=4&signature=abc');
  assert.equal(parseImageUrl('https://i.redd.it/uztnn0zu4msa1.jpg'), 'https://i.redd.it/uztnn0zu4msa1.jpg');
});

test('local paths, private IPs, credentials and non-HTTP sources are rejected before upload', () => {
  for (const value of [undefined, null, {}, '', '/etc/passwd', 'file:///image.jpg', 'data:image/png;base64,abc', 'ftp://example.com/a.jpg', 'https://user:secret@example.com/a', 'http://localhost/a', 'http://printer/a', 'http://a.local/a', 'http://127.0.0.1/a', 'http://2130706433/a', 'http://10.1.1.1/a', 'http://192.168.0.1/a', 'http://172.20.0.1/a', 'http://169.254.169.254/a', 'http://[::1]/a', 'http://[::ffff:127.0.0.1]/a']) {
    assert.throws(() => parseImageUrl(value), /public HTTP or HTTPS/);
  }
});

test('the endpoint returns a hosted URL and asks Cloudinary to validate actual image formats', async t => {
  const calls = [];
  const post = await withEndpoint(t, { configured: () => true, upload: async (...args) => { calls.push(args); return { secure_url: 'https://res.cloudinary.com/test/image/upload/a.jpg' }; } });
  const result = await post({ url: ' https://images.example.com/render?id=4 ' });
  assert.equal(result.status, 200); assert.equal(result.body.ok, true);
  assert.equal(result.body.url, 'https://res.cloudinary.com/test/image/upload/a.jpg');
  assert.equal(calls[0][0], 'https://images.example.com/render?id=4');
  assert.equal(calls[0][1].resource_type, 'image');
  assert.ok(calls[0][1].allowed_formats.includes('jpg'));
  assert.ok(!calls[0][1].allowed_formats.includes('pdf'));
});

test('invalid input and missing credentials never call the hosting service', async t => {
  let calls = 0;
  const post = await withEndpoint(t, { configured: () => false, upload: async () => { calls++; throw Error('Must not upload'); } });
  assert.equal((await post({ url: 'file:///etc/passwd' })).status, 400);
  assert.equal((await post({ url: 'https://example.com/a.jpg' })).status, 503);
  assert.equal(calls, 0);
});

test('unreadable links and non-images return useful errors without exposing upstream details', async t => {
  const post = await withEndpoint(t, { configured: () => true, upload: async () => { throw { http_code: 400, message: 'Invalid image; private credential detail' }; } });
  const result = await post({ url: 'https://example.com/page' });
  assert.equal(result.status, 422); assert.equal(result.body.ok, false);
  assert.match(result.body.error, /public image/);
  assert.doesNotMatch(result.body.error, /credential/);
});

test('timeouts and hosting authentication failures are distinct from invalid image links', async t => {
  let error = { http_code: 499, message: 'Request Timeout' };
  const post = await withEndpoint(t, { configured: () => true, upload: async () => { throw error; } });
  assert.equal((await post({ url: 'https://example.com/a.jpg' })).status, 504);
  error = { http_code: 401, message: 'Bad key' };
  assert.equal((await post({ url: 'https://example.com/a.jpg' })).status, 502);
});
