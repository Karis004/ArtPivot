export interface AIConfig { apiKey: string; baseUrl: string; model: string; }
export function validAIConfig(config: AIConfig) {
  if (!config.apiKey.trim() || !config.model.trim() || !config.baseUrl.trim()) return false;
  try { return ['https:', 'http:'].includes(new URL(config.baseUrl.trim()).protocol); } catch { return false; }
}
