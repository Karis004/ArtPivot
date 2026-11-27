import { RequestHandler } from 'express';
import { isIP } from 'node:net';
import { UploadApiOptions } from 'cloudinary';

const invalidUrl = 'Enter a public HTTP or HTTPS image URL.';

export function parseImageUrl(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 8192) throw new Error(invalidUrl);
  let url: URL;
  try { url = new URL(value.trim()); } catch { throw new Error(invalidUrl); }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      host === 'localhost' || /\.(localhost|local|internal)$/.test(host) || (!isIP(host) && !host.includes('.'))) throw new Error(invalidUrl);
  // Only the image service fetches the URL; never pass local paths or private addresses to it.
  if (isIP(host) === 4) {
    const [a, b] = host.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
        (a === 198 && (b === 18 || b === 19))) throw new Error(invalidUrl);
  }
  if (isIP(host) === 6 && !/^[23][0-9a-f]{3}:/.test(host)) throw new Error(invalidUrl);
  url.hash = '';
  return url.href;
}

interface Dependencies {
  configured: () => boolean;
  upload: (url: string, options: UploadApiOptions) => Promise<{ secure_url: string }>;
}

export function imageUrlUploadHandler({ configured, upload }: Dependencies): RequestHandler {
  return async (req, res) => {
    let source: string;
    try { source = parseImageUrl(req.body?.url); }
    catch { res.status(400).json({ ok: false, error: invalidUrl }); return; }
    if (!configured()) { res.status(503).json({ ok: false, error: 'Image hosting is not configured.' }); return; }
    try {
      const result = await upload(source, {
        folder: 'artpivot', resource_type: 'image', timeout: 45000,
        allowed_formats: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'svg', 'bmp', 'ico', 'tif', 'tiff', 'heic', 'heif', 'jp2', 'psd'],
      });
      if (!result.secure_url?.startsWith('https://')) throw new Error('No image URL returned');
      res.json({ ok: true, url: result.secure_url });
    } catch (error: any) {
      // Do not expose upstream responses, credentials, or signed source URLs in errors.
      if (error?.http_code === 401 || error?.http_code === 403) {
        res.status(502).json({ ok: false, error: 'Image hosting is unavailable. Please retry later.' });
      } else if (error?.http_code === 499 || error?.http_code === 504 || /timeout|timed out/i.test(error?.message || '')) {
        res.status(504).json({ ok: false, error: 'Image import timed out. Please retry.' });
      } else {
        res.status(422).json({ ok: false, error: 'Could not import this image. Check that the URL opens a public image.' });
      }
    }
  };
}
