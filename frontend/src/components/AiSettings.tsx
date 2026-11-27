import React, { useEffect, useRef, useState } from 'react';
import { api, getErrorMessage } from '../services/api';
import { validAIConfig } from '../utils/aiConfig';
import FormDialog from './FormDialog';
import './AddControls.css';
interface Props { open: boolean; setOpen: (value: boolean) => void; }
export default function AiSettings({ open, setOpen }: Props) {
  const [apiKey, setApiKey] = useState(''), [model, setModel] = useState(''), [baseUrl, setBaseUrl] = useState('');
  const [visible, setVisible] = useState(false), [testing, setTesting] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('');
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!open) return;
    setError(''); setMessage(''); setVisible(false); setTesting(false);
    try { setApiKey(localStorage.getItem('ai.apiKey') || ''); setModel(localStorage.getItem('ai.model') || ''); setBaseUrl(localStorage.getItem('ai.baseUrl') || ''); }
    catch { setError('Could not read settings.'); }
    return () => request.current?.abort();
  }, [open]);
  const valid = validAIConfig({ apiKey, model, baseUrl });
  const save = () => {
    setError(''); setMessage('');
    if (!valid) { setError('Enter a valid API URL, model and API key.'); return; }
    try { localStorage.setItem('ai.apiKey', apiKey.trim()); localStorage.setItem('ai.model', model.trim()); localStorage.setItem('ai.baseUrl', baseUrl.trim()); setMessage('Settings saved.'); }
    catch { setError('Could not save settings.'); }
  };
  const test = async () => {
    if (testing || !valid) return;
    setError(''); setMessage('');
    const controller = new AbortController(); request.current = controller; setTesting(true);
    try {
      const payload = { apiKey: apiKey.trim(), model: model.trim(), baseUrl: baseUrl.trim() };
      const response = await api.post('/api/ai/test', payload, { signal: controller.signal });
      if (response.data?.ok) setMessage('Connection successful.');
      else setError(getErrorMessage(new Error(response.data?.error || response.data?.message || 'Connection failed.')));
    } catch (err) { if (!controller.signal.aborted) setError(getErrorMessage(err)); }
    finally { if (!controller.signal.aborted) setTesting(false); }
  };
  if (!open) return null;
  return <FormDialog title="AI settings" onClose={() => setOpen(false)} footer={<>
    {error && <p role="alert" className="form-error">{error}</p>}{message && <p role="status" className="form-status">{message}</p>}
    <button type="button" className="btn" disabled={testing || !valid} onClick={() => void test()}>{testing ? 'Testing…' : 'Test connection'}</button>
    <button type="submit" form="ai-settings" className="btn primary" disabled={testing || !valid}>Save</button>
  </>}><form id="ai-settings" onSubmit={event => { event.preventDefault(); save(); }}>
    <div className="form-row"><label htmlFor="ai-endpoint">API URL</label><input id="ai-endpoint" type="url" required value={baseUrl} disabled={testing} onChange={event => setBaseUrl(event.target.value)} placeholder="https://…/v1/chat/completions" /></div>
    <div className="form-row"><label htmlFor="ai-model">Model</label><input id="ai-model" required value={model} disabled={testing} onChange={event => setModel(event.target.value)} /></div>
    <div className="form-row"><label htmlFor="ai-key">API key</label><div className="form-image-input"><input id="ai-key" required type={visible ? 'text' : 'password'} autoComplete="off" value={apiKey} disabled={testing} onChange={event => setApiKey(event.target.value)} /><button type="button" className="btn" aria-pressed={visible} onClick={() => setVisible(value => !value)}>{visible ? 'Hide' : 'Show'}</button></div></div>
  </form></FormDialog>;
}
