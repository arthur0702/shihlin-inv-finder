import { useState } from 'react';
import { AlertTriangle, Check, Copy, Wrench } from 'lucide-react';
import type { AlarmItem } from '../types/inverter';

interface AlarmCardProps {
  alarm: AlarmItem;
}

export function AlarmCard({ alarm }: AlarmCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const text = `[${alarm.code}] ${alarm.name}\n原因: ${alarm.cause}\n對策: ${alarm.solution}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <article
      className={`rounded-xl border p-4 shadow-sm ${
        alarm.isWarning
          ? 'border-amber-300 bg-amber-50/40 dark:border-amber-500/40 dark:bg-amber-950/20'
          : 'border-rose-300 bg-rose-50/30 dark:border-rose-500/40 dark:bg-slate-900'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-base font-bold ring-1 ${
                alarm.isWarning
                  ? 'bg-amber-500/20 text-amber-800 ring-amber-500/40 dark:text-amber-300'
                  : 'bg-rose-500/20 text-rose-700 ring-rose-500/40 dark:text-rose-300'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
              {alarm.code}
            </span>
            <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {alarm.isWarning ? '警告 (Warning)' : '異警 (Alarm)'}
            </span>
          </div>
          <h3 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">{alarm.name}</h3>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition active:scale-95 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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

      <div className="mt-3 space-y-2.5 text-sm">
        <div className="rounded-lg bg-white/80 p-3 dark:bg-slate-800/70">
          <div className="text-xs font-bold uppercase tracking-wide text-rose-600 dark:text-rose-400">
            可能原因
          </div>
          <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-700 dark:text-slate-200">
            {alarm.cause}
          </p>
        </div>

        <div className="rounded-lg bg-emerald-50/70 p-3 dark:bg-emerald-950/25">
          <div className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
            <Wrench className="h-3.5 w-3.5" />
            排查與處置對策
          </div>
          <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-800 dark:text-slate-200">
            {alarm.solution}
          </p>
        </div>
      </div>
    </article>
  );
}
