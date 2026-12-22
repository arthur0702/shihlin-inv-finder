const API_KEY_STORAGE_KEY = 'shihlin_inv_gemini_api_key';

export function getStoredGeminiKey(): string {
  try {
    return localStorage.getItem(API_KEY_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveStoredGeminiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(API_KEY_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(API_KEY_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export async function askGeminiWithContext(params: {
  apiKey: string;
  series: string;
  manualVersion: string;
  question: string;
  contextText: string;
}): Promise<string> {
  const { apiKey, series, manualVersion, question, contextText } = params;

  const systemPrompt = `你是士林電機 (Shihlin Electric) 變頻器現場調機 FAE 專家助手。
請嚴格遵守以下規則回答現場工程師的問題：
1. 你「只能」根據下方提供的【手冊檢索 Context】內容來回答，絕對不可自行編造不存在的參數編號、預設值或設定範圍。
2. 回覆時「必須」明確附上對應的參數編號（例如 01-00 (P.1) 或 P.79）或異常代碼，並條列清楚的現場調機步驟。
3. 如果【手冊檢索 Context】中沒有足夠資料回答該問題，請明確回覆：「手冊資料中未找到相關資訊，建議切換至離線模式以關鍵字或分類瀏覽確認。」
4. 請使用繁體中文，語氣精簡專業，方便工程師在配電盤前快速閱讀。`;

  const userPrompt = `目標機種：士林 ${series} 系列（手冊版本：${manualVersion}）

【手冊檢索 Context】
${contextText}

【工程師提問】
${question}`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 1500,
      },
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    if (res.status === 400 || res.status === 403) {
      throw new Error(`Gemini API 金鑰無效或權限不足 (HTTP ${res.status})，請檢查右上角設定。`);
    }
    throw new Error(`Gemini API 呼叫失敗 (HTTP ${res.status}) ${errBody.slice(0, 120)}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Gemini API 未回傳有效內容，請稍後再試。');
  }
  return text;
}
