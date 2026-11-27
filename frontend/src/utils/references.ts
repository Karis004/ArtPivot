import { ReferenceLink } from '../types/timeline';

export function safeReferenceUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function validReferences(items: ReferenceLink[]): boolean {
  return items.length <= 30 && items.every(item => item.label.trim().length <= 160 && item.url.trim().length <= 4096 && !!safeReferenceUrl(item.url));
}

export function readReferences(value: unknown): ReferenceLink[] {
  return Array.isArray(value) ? value.filter(item => item && typeof item.url === 'string' && safeReferenceUrl(item.url)).map(item => ({ label: typeof item.label === 'string' ? item.label : '', url: item.url })) : [];
}
