import { afterEach, describe, expect, it, vi } from 'vitest';
import { askGeminiWithContext } from './geminiService';

const ask = () =>
  askGeminiWithContext({
    apiKey: 'test-key',
    model: 'test-model',
    series: 'SE3',
    manualVersion: 'V1',
    question: 'q',
    contextText: 'c',
  });

function mockCandidate(candidate: unknown) {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
    new Response(JSON.stringify({ candidates: [candidate] }))
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('T4 Gemini 呼叫', () => {
  it('金鑰放在標頭，不出現在網址', async () => {
    const f = mockCandidate({ content: { parts: [{ text: 'ok' }] }, finishReason: 'STOP' });
    expect(await ask()).toBe('ok');
    const [url, init] = f.mock.calls[0];
    expect(url).toContain('/models/test-model:generateContent');
    expect(url).not.toContain('test-key');
    expect(init.headers).toMatchObject({ 'x-goog-api-key': 'test-key' });
  });
  it('MAX_TOKENS 且沒有文字時提示截斷', async () => {
    mockCandidate({ finishReason: 'MAX_TOKENS' });
    await expect(ask()).rejects.toThrow('回答過長被截斷，請縮小問題範圍');
  });
  it('MAX_TOKENS 但有部分文字時保留文字並提示', async () => {
    mockCandidate({ content: { parts: [{ text: '部分' }] }, finishReason: 'MAX_TOKENS' });
    expect(await ask()).toMatch(/^部分[\s\S]*回答過長被截斷/);
  });
  it('不顯示思考內容', async () => {
    mockCandidate({ content: { parts: [{ text: '想', thought: true }, { text: '答' }] } });
    expect(await ask()).toBe('答');
  });
});
