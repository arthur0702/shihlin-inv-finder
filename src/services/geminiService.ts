const API_KEY_STORAGE_KEY = 'shihlin_inv_gemini_api_key';
const MODEL_STORAGE_KEY = 'shihlin_inv_gemini_model';

// 2026-12-22 查官方停用時程：gemini-4-hydrogen 為穩定版、未公告停用日，並已用真實金鑰確認可呼叫
// https://ai.google.dev/gemini-api/docs/deprecations
export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

// 思考 token 也算在這個上限內（gemini-4-hydrogen 預設思考程度為 high），太低會讓回答被截斷或變成空白
const MAX_OUTPUT_TOKENS = 16384;
const TRUNCATED_MESSAGE = '回答過長被截斷，請縮小問題範圍';

export function getStoredGeminiModel(): string {
  try {
    return localStorage.getItem(MODEL_STORAGE_KEY) || DEFAULT_GEMINI_MODEL;
  } catch {
    return DEFAULT_GEMINI_MODEL;
  }
}

/** 儲存模型名稱並回傳實際採用的值；空白或等於預設值時不寫入，日後預設值更新才能跟著換 */
export function saveStoredGeminiModel(model: string): string {
  const value = model.trim().replace(/^models\//, '') || DEFAULT_GEMINI_MODEL;
  try {
    if (value === DEFAULT_GEMINI_MODEL) localStorage.removeItem(MODEL_STORAGE_KEY);
    else localStorage.setItem(MODEL_STORAGE_KEY, value);
  } catch {
    // ignore storage errors
  }
  return value;
}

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
  model: string;
  series: string;
  manualVersion: string;
  question: string;
  contextText: string;
}): Promise<string> {
  const { apiKey, model, series, manualVersion, question, contextText } = params;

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

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey.trim(),
    },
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
        maxOutputTokens: MAX_OUTPUT_TOKENS,
      },
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    if (res.status === 400 || res.status === 403) {
      throw new Error(`Gemini API 金鑰無效或權限不足 (HTTP ${res.status})，請檢查右上角設定。`);
    }
    if (res.status === 404) {
      throw new Error(`找不到模型「${model}」(HTTP 404)，請到右上角設定更換模型名稱。`);
    }
    throw new Error(`Gemini API 呼叫失敗 (HTTP ${res.status}) ${errBody.slice(0, 120)}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      finishReason?: string;
    }>;
  };

  const candidate = json.candidates?.[0];
  const text = (candidate?.content?.parts ?? [])
    .filter((part) => !part.thought)
    .map((part) => part.text ?? '')
    .join('')
    .trim();
  const truncated = candidate?.finishReason === 'MAX_TOKENS';

  if (!text) {
    throw new Error(
      truncated ? `${TRUNCATED_MESSAGE}。` : 'Gemini API 未回傳有效內容，請稍後再試。'
    );
  }
  return truncated ? `${text}\n\n【注意】${TRUNCATED_MESSAGE}。` : text;
}
