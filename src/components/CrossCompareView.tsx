import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Loader2, Search, X } from 'lucide-react';
import { SERIES_LIST, type InverterManualData, type SeriesCode } from '../types/inverter';
import { loadSeriesData } from '../services/dataLoader';
import {
  buildCrossSeriesComparison,
  CROSS_COMPARE_PRESETS,
} from '../services/searchEngine';

const PAGE_SIZE = 120;

interface CrossCompareViewProps {
  currentSeries: SeriesCode;
}

export function CrossCompareView({ currentSeries }: CrossCompareViewProps) {
  const [sourceSeries, setSourceSeries] = useState<SeriesCode>(currentSeries);
  const [targetSeries, setTargetSeries] = useState<SeriesCode>(
    currentSeries === 'SA3' ? 'SS2' : 'SA3'
  );
  const [sourceData, setSourceData] = useState<InverterManualData | null>(null);
  const [targetData, setTargetData] = useState<InverterManualData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [presetIdx, setPresetIdx] = useState(1); // 預設顯示「加減速時間」方便快速看效果

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([loadSeriesData(sourceSeries), loadSeriesData(targetSeries)])
      .then(([src, tgt]) => {
        if (!active) return;
        setSourceData(src);
        setTargetData(tgt);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : '載入比對資料失敗');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sourceSeries, targetSeries]);

  const rows = useMemo(() => {
    if (!sourceData || !targetData) return [];
    const preset = CROSS_COMPARE_PRESETS[presetIdx];
    return buildCrossSeriesComparison(
      sourceData,
      targetData,
      query,
      preset?.keywords || []
    );
  }, [sourceData, targetData, query, presetIdx]);

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  useEffect(() => setVisibleCount(PAGE_SIZE), [rows]);
  const visibleRows = rows.slice(0, visibleCount);

  const handleSwap = () => {
    setSourceSeries(targetSeries);
    setTargetSeries(sourceSeries);
  };

  return (
    <div className="space-y-4">
      {/* Series selectors */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700/80 dark:bg-slate-900">
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-500 dark:text-slate-400">
              來源系列 (舊機 / 參考)
            </label>
            <select
              value={sourceSeries}
              onChange={(e) => setSourceSeries(e.target.value as SeriesCode)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-base font-bold text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {SERIES_LIST.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            title="互換來源與目標系列"
            className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 transition active:scale-95 hover:bg-amber-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ArrowLeftRight className="h-5 w-5" />
          </button>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-500 dark:text-slate-400">
              目標系列 (新機 / 對照)
            </label>
            <select
              value={targetSeries}
              onChange={(e) => setTargetSeries(e.target.value as SeriesCode)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-base font-bold text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {SERIES_LIST.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Search input */}
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="輸入 cross_ref_tag 或關鍵字 (如: accel_time, 鮑率, 最大頻率)..."
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Preset chips */}
        <div className="mt-3 flex flex-wrap gap-2">
          {CROSS_COMPARE_PRESETS.map((preset, idx) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setPresetIdx(idx);
                setQuery('');
              }}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                presetIdx === idx && !query
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {loading && (
        <div className="flex items-center justify-center gap-2 py-10 text-slate-500 dark:text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>載入跨系列對照資料中...</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-600 dark:text-rose-300">
          {error}
        </div>
      )}

      {!loading && !error && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700/80 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
            <span>
              比對結果：共 {rows.length} 筆
              {rows.length > visibleRows.length && `，目前顯示 ${visibleRows.length} 筆`} ({sourceSeries} vs {targetSeries})
            </span>
            {sourceData && targetData && (
              <span className="hidden font-mono sm:inline">
                {sourceSeries} {sourceData.manual_version} ↔ {targetSeries}{' '}
                {targetData.manual_version}
              </span>
            )}
          </div>

          {rows.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              找不到符合條件的跨系列對照參數，請嘗試其他關鍵字或點選「全部對照」。
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                    <th className="px-4 py-3 font-bold">功能 / 標籤</th>
                    <th className="px-4 py-3 font-bold text-amber-700 dark:text-amber-400">
                      {sourceSeries} (來源)
                    </th>
                    <th className="px-4 py-3 font-bold text-sky-700 dark:text-sky-400">
                      {targetSeries} (目標)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleRows.map((r) => (
                    <tr
                      key={r.key}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3 align-top">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {r.label}
                        </div>
                        {r.tag && (
                          <div className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            {r.tag}
                          </div>
                        )}
                        {r.matchedBy === 'code' && (
                          <div
                            title="兩系列標籤不同，依群組代碼、P 編號與名稱相同推定，請核對手冊"
                            className="mt-1 block w-fit rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                          >
                            依編號推定
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top">
                        {r.sourceParam ? (
                          <div className="space-y-1">
                            <div className="font-mono text-sm font-bold text-amber-700 dark:text-amber-300">
                              {r.sourceParam.code}
                            </div>
                            <div className="text-xs text-slate-700 dark:text-slate-300">
                              {r.sourceParam.name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              預設:{' '}
                              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                                {r.sourceParam.default_value}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              範圍:{' '}
                              <span className="font-mono">{r.sourceParam.range}</span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs italic text-slate-400">無對應參數</span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top">
                        {r.targetParam ? (
                          <div className="space-y-1">
                            <div className="font-mono text-sm font-bold text-sky-700 dark:text-sky-300">
                              {r.targetParam.code}
                            </div>
                            <div className="text-xs text-slate-700 dark:text-slate-300">
                              {r.targetParam.name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              預設:{' '}
                              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                                {r.targetParam.default_value}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              範圍:{' '}
                              <span className="font-mono">{r.targetParam.range}</span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs italic text-slate-400">無對應參數</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {rows.length > visibleRows.length && (
            <button
              type="button"
              onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
              className="min-h-[48px] w-full border-t border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              顯示更多（還有 {rows.length - visibleRows.length} 筆）
            </button>
          )}
        </div>
      )}
    </div>
  );
}
