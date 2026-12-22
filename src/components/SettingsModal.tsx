import { useState } from 'react';
import { DEFAULT_GEMINI_MODEL } from '../services/geminiService';
import { Eye, EyeOff, KeyRound, ShieldCheck, Trash2, X } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  apiKey: string;
  model: string;
  onSaveKey: (key: string) => void;
  onSaveModel: (model: string) => void;
  onClose: () => void;
}

export function SettingsModal({
  isOpen,
  apiKey,
  model,
  onSaveKey,
  onSaveModel,
  onClose,
}: SettingsModalProps) {
  const [draft, setDraft] = useState(apiKey);
  const [modelDraft, setModelDraft] = useState(model);
  const [showKey, setShowKey] = useState(false);

  if (!isOpen) return null;

  const handleSave = () => {
    onSaveKey(draft.trim());
    onSaveModel(modelDraft);
    onClose();
  };

  const handleClear = () => {
    setDraft('');
    onSaveKey('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-amber-500" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              設定與 AI 金鑰 (BYOK)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>安全聲明：</strong>
              金鑰只存在這台裝置的瀏覽器中，提問時會直接送到 Google Gemini API，不經過其他伺服器。注意：同一個{' '}
              <code className="rounded bg-emerald-500/20 px-1">arthur0702.github.io</code>{' '}
              網域下的其他網頁也能讀取這把金鑰，建議使用專用金鑰並設定用量上限。離線快速查詢無需設定任何金鑰。
            </span>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">
              Gemini API Key（選用）
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="AIzaSy..."
                className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-slate-50 pl-3.5 pr-12 font-mono text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                aria-label={showKey ? '隱藏金鑰' : '顯示金鑰'}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="gemini-model"
              className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              模型名稱
            </label>
            <input
              id="gemini-model"
              type="text"
              value={modelDraft}
              onChange={(e) => setModelDraft(e.target.value)}
              placeholder={DEFAULT_GEMINI_MODEL}
              autoCapitalize="none"
              spellCheck={false}
              className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 font-mono text-sm text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              留空則使用預設值 {DEFAULT_GEMINI_MODEL}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-500/30 px-3.5 text-sm font-semibold text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
          >
            <Trash2 className="h-4 w-4" />
            清除金鑰
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="min-h-[44px] rounded-xl bg-amber-500 px-5 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              儲存設定
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
