import { useState } from 'react';
import { Check, Copy, Link2, Cpu } from 'lucide-react';
import type { ParameterItem } from '../types/inverter';

interface ParameterCardProps {
  param: ParameterItem;
  onSelectRelated?: (code: string) => void;
}

export function ParameterCard({ param, onSelectRelated }: ParameterCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const text = `[${param.code}] ${param.name}\n預設值: ${param.default_value}\n設定範圍: ${param.range}\n說明: ${param.description}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // fallback
    }
  };

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors dark:border-slate-700/80 dark:bg-slate-900">
      {/* Header row */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-lg bg-amber-500/15 px-2.5 py-1 font-mono text-base font-bold text-amber-700 ring-1 ring-amber-500/30 dark:bg-amber-400/15 dark:text-amber-300 dark:ring-amber-400/30">
              {param.code}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {param.category}
            </span>
          </div>
          <h3 className="mt-2 text-lg font-bold leading-snug text-slate-900 dark:text-white">
            {param.name}
          </h3>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          aria-label="一鍵複製參數編號與說明"
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-700 transition active:scale-95 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-500" />
              <span className="text-emerald-600 dark:text-emerald-400">已複製</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              <span>複製</span>
            </>
          )}
        </button>
      </div>

      {/* Default & Range grid */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">預設值</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-sky-700 dark:text-sky-300">
            {param.default_value || '-'}
          </div>
        </div>
        <div className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">設定範圍</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-slate-800 dark:text-slate-200">
            {param.range || '-'}
          </div>
        </div>
      </div>

      {/* Description */}
      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        {param.description}
      </p>

      {/* IO Terminals & Related Params */}
      {(param.io_terminals.length > 0 || param.related_params.length > 0) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          {param.io_terminals.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Cpu className="h-3.5 w-3.5" /> 端子:
              </span>
              {param.io_terminals.map((io) => (
                <span
                  key={io}
                  className="rounded bg-indigo-500/10 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300"
                >
                  {io}
                </span>
              ))}
            </div>
          )}

          {param.related_params.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Link2 className="h-3.5 w-3.5" /> 關聯:
              </span>
              {param.related_params.map((rel) => (
                <button
                  key={rel}
                  type="button"
                  onClick={() => onSelectRelated?.(rel)}
                  className="min-h-[32px] rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-700 transition hover:bg-amber-500/20 hover:text-amber-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-amber-400/20 dark:hover:text-amber-300"
                >
                  {rel}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
