import mongoose from 'mongoose';

export class InputError extends Error {}

function text(value: unknown, label: string, required = false): string {
  if (value == null && !required) return '';
  if (typeof value !== 'string' || (required && !value.trim())) throw new InputError(`${label}不能为空，且必须是文本`);
  return value.trim();
}

function year(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) throw new InputError(`${label}必须是有效的整数年份`);
  return value;
}

export function referenceInput(value: unknown) {
  if (!Array.isArray(value) || value.length > 30) throw new InputError('References must be a list of up to 30 links.');
  return value.map(item => {
    if (!item || typeof item !== 'object' || typeof item.url !== 'string' || (item.label != null && typeof item.label !== 'string')) throw new InputError('Each reference needs a valid URL.');
    const label = (item.label || '').trim(), url = item.url.trim();
    if (label.length > 160 || url.length > 4096) throw new InputError('Reference title or URL is too long.');
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error();
    } catch { throw new InputError('Reference URLs must use HTTP or HTTPS.'); }
    return { label, url };
  });
}

export function periodInput(body: Record<string, unknown>) {
  const startYear = year(body.startYear, '开始年份');
  const endYear = body.endYear == null || body.endYear === '' ? startYear : year(body.endYear, '结束年份');
  if (endYear < startYear) throw new InputError('结束年份不能早于开始年份');
  const color = body.color == null ? '#1e6bd6' : text(body.color, '颜色');
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new InputError('颜色必须是六位十六进制色值');
  if (body.kind != null && body.kind !== 'era' && body.kind !== 'event') throw new InputError('类别必须是艺术时代或历史事件');
  return {
    name: text(body.name, '时期名称', true), startYear, endYear, color,
    description: text(body.description, '描述'), imageUrl: text(body.imageUrl, '图片地址'),
    ...(body.references !== undefined ? { references: referenceInput(body.references) } : {}),
    ...(body.kind != null ? { kind: body.kind as 'era' | 'event' } : {})
  };
}

export function artworkInput(body: Record<string, unknown>) {
  const periodId = body.periodId == null || body.periodId === '' ? null : text(body.periodId, '时期 ID');
  if (periodId && !mongoose.isObjectIdOrHexString(periodId)) throw new InputError('时期 ID 无效');
  return {
    title: text(body.title, '作品标题', true), artist: text(body.artist, '艺术家', true),
    year: year(body.year, '作品年份'), periodId,
    description: text(body.description, '描述'), imageUrl: text(body.imageUrl, '图片地址'),
    ...(body.references !== undefined ? { references: referenceInput(body.references) } : {})
  };
}
