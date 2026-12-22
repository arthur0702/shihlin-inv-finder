import { useState } from 'react';
import { Bot, KeyRound, Loader2, Send, Sparkles, WifiOff } from 'lucide-react';
import type { InverterManualData } from '../types/inverter';
import { retrieveContextForAI } from '../services/searchEngine';
import { askGeminiWithContext } from '../services/geminiService';

interface AiAssistantViewProps {
  data: InverterManualData;
  apiKey: string;
  model: string;
  isOnline: boolean;
  onOpenSettings: () => void;
}

const SAMPLE_QUESTIONS = [
  '通訊站號跟鮑率怎麼設？',
  '如何設定外部端子啟動與類比頻率給定？',
  '馬達加速時跳 OC0 或過電流怎麼處理？',
  '怎麼把參數恢復成出廠預設值？',
];

export function AiAssistantView({
  data,
  apiKey,
  model,
  isOnline,
  onOpenSettings,
}: AiAssistantViewProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [usedRefs, setUsedRefs] = useState<string[]>([]);

  const handleAsk = async (qText?: string) => {
    const q = (qText ?? question).trim();
    if (!q) return;
    if (!apiKey) {
      onOpenSettings();
      return;
    }

    setLoading(true);
    setError(null);
    setAnswer(null);

    try {
      const { contextText, matchedParams, matchedAlarms } = retrieveContextForAI(data, q);
      setUsedRefs([
        ...matchedParams.slice(0, 6).map((p) => `${p.code} ${p.name}`),
        ...matchedAlarms.slice(0, 3).map((a) => `${a.code} ${a.name}`),
      ]);

      const reply = await askGeminiWithContext({
        apiKey,
        model,
        series: data.series,
        manualVersion: data.manual_version,
        question: q,
        contextText,
      });
      setAnswer(reply);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI 查詢失敗');
    } finally {
      setLoading(false);
    }
  };

  if (!apiKey) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6 text-center dark:bg-slate-900">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
          <KeyRound className="h-7 w-7" />
        </div>
        <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
          尚未設定 Gemini API Key
        </h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          AI 智慧檢索採用 BYOK (Bring Your Own Key) 架構，金鑰僅儲存在您的裝置本機{' '}
          <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs dark:bg-slate-800">
            localStorage
          </code>
          ，提問時會直接送到 Google Gemini API，不經過其他伺服器。
        </p>
        <button
          type="button"
          onClick={onOpenSettings}
          className="mt-5 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 font-bold text-slate-950 shadow-sm transition active:scale-95 hover:bg-amber-400"
        >
          <KeyRound className="h-5 w-5" />
          立即設定 API Key
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!isOnline && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-300">
          <WifiOff className="h-5 w-5 shrink-0" />
          <span>目前處於離線狀態，AI 模式需要網路連線。請改用「離線快速查詢」模式。</span>
        </div>
      )}

      {/* Question Form */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/80 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-sm font-bold text-sky-600 dark:text-sky-400">
          <Sparkles className="h-4 w-4" />
          <span>
            AI 調機問答 ({data.series} 系列 · 手冊 {data.manual_version})
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk();
          }}
          className="mt-3 space-y-3"
        >
          <textarea
            rows={3}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={`輸入針對 ${data.series} 系列的調機問題，例如：${data.series} 的通訊站號跟鮑率怎麼設？`}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              系統將先檢索本機手冊 JSON 作為 Context，強制附參數編號
            </span>
            <button
              type="submit"
              disabled={loading || !question.trim() || !isOnline}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 font-bold text-slate-950 transition active:scale-95 hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  檢索整理中...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  送出提問
                </>
              )}
            </button>
          </div>
        </form>

        {/* Sample quick prompts */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          {SAMPLE_QUESTIONS.map((sq) => (
            <button
              key={sq}
              type="button"
              onClick={() => {
                setQuestion(sq);
                handleAsk(sq);
              }}
              disabled={loading || !isOnline}
              className="min-h-[38px] rounded-lg bg-slate-100 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:bg-sky-500/15 hover:text-sky-700 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-sky-300"
            >
              {sq}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-600 dark:text-rose-300">
          {error}
        </div>
      )}

      {answer && (
        <div className="rounded-2xl border border-sky-500/30 bg-white p-5 shadow-sm dark:bg-slate-900">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <Bot className="h-5 w-5 text-sky-500" />
            <span className="font-bold text-slate-900 dark:text-white">
              AI 調機步驟建議
            </span>
          </div>

          <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
            {answer}
          </div>

          {usedRefs.length > 0 && (
            <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                本機手冊參考來源（部分）：
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {usedRefs.map((ref) => (
                  <span
                    key={ref}
                    className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {ref}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
