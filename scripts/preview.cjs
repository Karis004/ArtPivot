// Local preview. Optional session-only editing never connects to MongoDB.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { referenceInput } = require('../backend/dist/validation');
const root = path.resolve(__dirname, '../frontend/build');
const dataIndex = process.argv.indexOf('--data');
const data = JSON.parse(fs.readFileSync(dataIndex >= 0 ? process.argv[dataIndex + 1] : path.join(__dirname, 'preview-data.json'), 'utf8').replace(/^\uFEFF/, ''));
const editable = process.argv.includes('--editable');
const uploadIndex = process.argv.indexOf('--image-upload-backend');
const uploadBackend = uploadIndex >= 0 ? new URL(process.argv[uploadIndex + 1]) : null;
if (uploadBackend && (uploadBackend.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(uploadBackend.hostname) || uploadBackend.username || uploadBackend.password)) throw new Error('Image uploads require a local HTTP backend.');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
if (!fs.existsSync(path.join(root, 'index.html'))) throw new Error('Run npm run build --workspace frontend before preview.');
http.createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  // Opt-in upload support; record changes still stay in this preview's memory.
  if (editable && uploadBackend && request.method === 'POST' && ['/api/upload/image', '/api/upload/image-url'].includes(url.pathname)) {
    const headers = { 'Content-Type': request.headers['content-type'] || 'application/json' };
    if (request.headers['content-length']) headers['Content-Length'] = request.headers['content-length'];
    const relay = http.request(new URL(url.pathname, uploadBackend), { method: 'POST', headers }, upstream => {
      response.writeHead(upstream.statusCode || 502, { 'Content-Type': upstream.headers['content-type'] || 'application/json' });
      upstream.on('error', () => response.destroy());
      upstream.pipe(response);
    });
    relay.setTimeout(60000, () => relay.destroy(new Error('Upload timed out')));
    relay.on('error', () => {
      if (response.headersSent) return response.destroy();
      response.writeHead(503, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ ok: false, error: 'The local image upload service is unavailable.' }));
    });
    request.on('aborted', () => relay.destroy());
    response.on('close', () => relay.destroy());
    request.pipe(relay);
    return;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const send = (status, payload) => {
      response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify(payload));
    };
    if (!editable) return send(405, { ok: false, error: '只读预览：请在连接后端的开发环境中保存数据。' });
    const match = /^\/api\/(periods|artworks)(?:\/([a-zA-Z0-9_-]+))?$/.exec(url.pathname);
    if (!match) return send(501, { ok: false, error: '本地试验暂不提供图片上传或 AI 服务。' });
    if (!['POST', 'PUT', 'DELETE'].includes(request.method)) return send(405, { ok: false, error: '不支持此操作' });
    try {
      const collection = data[match[1]];
      const id = match[2];
      if ((request.method !== 'POST' && !id) || (request.method === 'POST' && id)) return send(400, { ok: false, error: '记录地址无效' });
      const index = id ? collection.findIndex(item => String(item._id) === id) : -1;
      if (id && index < 0) return send(404, { ok: false, error: '记录不存在' });
      if (request.method === 'DELETE') {
        collection.splice(index, 1);
        if (match[1] === 'periods') data.artworks.forEach(artwork => { if (artwork.periodId === id) artwork.periodId = null; });
        return send(200, { ok: true });
      }
      let raw = '';
      for await (const chunk of request) {
        raw += chunk.toString();
        if (raw.length > 1024 * 1024) return send(413, { ok: false, error: '请求内容过大' });
      }
      const body = JSON.parse(raw || '{}');
      let payload;
      if (match[1] === 'periods') {
        const end = body.endYear == null || body.endYear === '' ? body.startYear : body.endYear;
        if (typeof body.name !== 'string' || !body.name.trim() || !Number.isSafeInteger(body.startYear) || !Number.isSafeInteger(end) || end < body.startYear) return send(400, { ok: false, error: '请检查名称与起止年份' });
        if (body.kind != null && !['era', 'event'].includes(body.kind)) return send(400, { ok: false, error: '类别无效' });
        payload = { name: body.name.trim(), startYear: body.startYear, endYear: end, color: body.color || '#1e6bd6', description: body.description || '', imageUrl: body.imageUrl || '' };
        if (body.kind != null) payload.kind = body.kind;
      } else {
        if (typeof body.title !== 'string' || !body.title.trim() || typeof body.artist !== 'string' || !body.artist.trim() || !Number.isSafeInteger(body.year)) return send(400, { ok: false, error: '请检查标题、作者与年份' });
        payload = { title: body.title.trim(), artist: body.artist.trim(), year: body.year, periodId: body.periodId || null, description: body.description || '', imageUrl: body.imageUrl || '' };
      }
      if (body.references !== undefined) {
        try { payload.references = referenceInput(body.references); }
        catch (error) { return send(400, { ok: false, error: error.message }); }
      }
      const item = { ...(index >= 0 ? collection[index] : {}), ...payload, _id: id || crypto.randomBytes(12).toString('hex') };
      if (index >= 0) collection[index] = item;
      else collection.push(item);
      return send(200, { ok: true, item });
    } catch {
      return send(400, { ok: false, error: '无法读取本地试验请求' });
    }
  }
  if (url.pathname.startsWith('/api/')) {
    const list = url.pathname === '/api/periods' ? data.periods : url.pathname === '/api/artworks' ? data.artworks : [];
    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return response.end(JSON.stringify({ ok: true, list }));
  }
  let file;
  try { file = path.resolve(root, '.' + decodeURIComponent(url.pathname)); }
  catch { response.writeHead(400); return response.end(); }
  if (!file.startsWith(root + path.sep) && file !== root) { response.writeHead(403); return response.end(); }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, 'index.html');
  response.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
  if (request.method === 'HEAD') return response.end();
  const stream = fs.createReadStream(file);
  stream.on('error', () => response.end('Preview build unavailable; rebuild and reload.'));
  stream.pipe(response);
}).listen(4173, '127.0.0.1', () => console.log(`${editable ? 'Session-only editable sandbox' : 'Read-only preview'}: http://127.0.0.1:4173`));
