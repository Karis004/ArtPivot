import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AiSettings from './AiSettings';
import { api } from '../services/api';
jest.mock('../services/api', () => ({ ...jest.requireActual('../services/api'), api: { post: jest.fn() } }));
beforeEach(() => { localStorage.clear(); jest.clearAllMocks(); });

test('existing browser settings load, save with compatible keys, and test the entered connection', async () => {
  localStorage.setItem('ai.apiKey', 'test-only-key');
  const { rerender } = render(<AiSettings open setOpen={jest.fn()} />);
  expect(screen.getByLabelText('API key')).toHaveValue('test-only-key');
  expect(screen.getByLabelText('API key')).toHaveAttribute('type', 'password');
  fireEvent.change(screen.getByLabelText('Model'), { target: { value: 'model-test' } });
  fireEvent.change(screen.getByLabelText('API URL'), { target: { value: 'https://example.com/v1/chat/completions' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(localStorage.getItem('ai.model')).toBe('model-test');
  expect(localStorage.getItem('ai.baseUrl')).toBe('https://example.com/v1/chat/completions');
  (api.post as jest.Mock).mockResolvedValue({ data: { ok: true, message: 'Connected' } });
  fireEvent.click(screen.getByRole('button', { name: 'Test connection' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Connection successful.'));
  expect(api.post).toHaveBeenCalledWith('/api/ai/test', { apiKey: 'test-only-key', model: 'model-test', baseUrl: 'https://example.com/v1/chat/completions' }, expect.objectContaining({ signal: expect.anything() }));
  fireEvent.change(screen.getByLabelText('Model'), { target: { value: 'unsaved' } });
  rerender(<AiSettings open={false} setOpen={jest.fn()} />);
  rerender(<AiSettings open setOpen={jest.fn()} />);
  expect(screen.getByLabelText('Model')).toHaveValue('model-test');
});

test('only URL, model and key are configured, and all are required for Save and Test', () => {
  render(<AiSettings open setOpen={jest.fn()} />);
  const save = screen.getByRole('button', { name: 'Save' });
  const test = screen.getByRole('button', { name: 'Test connection' });
  expect(save).toBeDisabled(); expect(test).toBeDisabled();
  expect(screen.getByLabelText('API URL')).toBeRequired();
  expect(screen.getByLabelText('Model')).toBeRequired();
  expect(screen.getByLabelText('API key')).toBeRequired();
  expect(document.querySelector('#ai-name')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  fireEvent.change(screen.getByLabelText('API key'), { target: { value: 'test-key' } });
  fireEvent.change(screen.getByLabelText('API URL'), { target: { value: 'https://example.com/v1/chat/completions' } });
  expect(save).toBeDisabled(); expect(test).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Model'), { target: { value: 'test-model' } });
  expect(save).toBeEnabled(); expect(test).toBeEnabled();
  fireEvent.change(screen.getByLabelText('API URL'), { target: { value: 'ftp://example.com' } });
  expect(save).toBeDisabled(); expect(test).toBeDisabled();
});
