import { useMemo, useState } from 'react';
import { Cpu, Link2, Sliders } from 'lucide-react';
import type {
  NormalizedDipSwitch,
  NormalizedTerminal,
  ParameterItem,
} from '../types/inverter';
import { searchTerminals } from '../services/searchEngine';
import { ParameterCard } from './ParameterCard';

interface IoTerminalViewProps {
  terminals: NormalizedTerminal[];
  dipSwitches: NormalizedDipSwitch[];
  parameters: ParameterItem[];
  query: string;
  onJumpToParam?: (code: string) => void;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWholeToken(text: string, token: string): boolean {
  const re = new RegExp(`(?<![A-Z0-9])${escapeRegExp(token)}(?![A-Z0-9])`, 'i');
  return re.test(text);
}

function matchPinToParam(pinName: string, param: ParameterItem, explicitRelated: string[]): boolean {
  const pinTokens = pinName
    .split(/[、/,，\s]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  // 1. 直接比對參數的 io_terminals 陣列（使用完整接腳詞界，避免 M1 誤匹配 AM1/COM1）
  for (const io of param.io_terminals) {
    const ioUpper = io.trim().toUpperCase();
    if (pinTokens.some((pt) => ioUpper === pt || hasWholeToken(ioUpper, pt))) {
      return true;
    }
  }

  // 2. 比對端子自身標記的 relatedParams (例如 "03-00 (P.83)" 或 "P.83")
  const codeUpper = param.code.toUpperCase();
  for (const rp of explicitRelated) {
    const rpClean = rp.split('(')[0].trim().toUpperCase();
    if (rpClean && hasWholeToken(codeUpper, rpClean)) {
      return true;
    }
  }

  // 3. 若端子名稱有在參數說明或名稱中被明確提及（使用詞界比對，避免 M1 誤匹配 COM1/AM1）
  for (const pt of pinTokens) {
    if (pt.length >= 2 && (hasWholeToken(param.name, pt) || hasWholeToken(param.description, pt))) {
      return true;
    }
  }

  return false;
}

export function IoTerminalView({
  terminals,
  dipSwitches,
  parameters,
  query,
  onJumpToParam,
}: IoTerminalViewProps) {
  const [selectedPin, setSelectedPin] = useState<string>('ALL');

  const pinOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: { value: string; label: string }[] = [];
    for (const t of terminals) {
      if (!t.terminal || seen.has(t.terminal)) continue;
      seen.add(t.terminal);
      list.push({
        value: t.terminal,
        label: `${t.terminal}${t.defaultFunction ? ` — ${t.defaultFunction}` : ''}`,
      });
    }
    return list;
  }, [terminals]);

  const activeTerminal = useMemo(
    () => (selectedPin === 'ALL' ? null : terminals.find((t) => t.terminal === selectedPin) || null),
    [terminals, selectedPin]
  );

  const selectedPinParams = useMemo(() => {
    if (!activeTerminal) return [];
    const explicitRelated = activeTerminal.relatedParams || [];
    return parameters.filter((p) =>
      matchPinToParam(activeTerminal.terminal, p, explicitRelated)
    );
  }, [activeTerminal, parameters]);

  const filtered = useMemo(() => {
    const base =
      selectedPin === 'ALL'
        ? terminals
        : terminals.filter((t) => t.terminal === selectedPin);
    return searchTerminals(base, query);
  }, [terminals, selectedPin, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, NormalizedTerminal[]>();
    for (const item of filtered) {
      const list = map.get(item.group) || [];
      list.push(item);
      map.set(item.group, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="space-y-5">
      {/* IO 接腳下拉選單 */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700/80 dark:bg-slate-900">
        <label
          htmlFor="io-pin-select"
          className="mb-1.5 block text-xs font-bold text-slate-500 dark:text-slate-400"
        >
          選擇 I/O 接腳（快速查看功能與關聯參數）
        </label>
        <select
          id="io-pin-select"
          value={selectedPin}
          onChange={(e) => setSelectedPin(e.target.value)}
          className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="ALL">全部 I/O 接腳 ({terminals.length})</option>
          {pinOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* 選定單一接腳時，顯示接腳功能 + 關聯參數列表 */}
      {activeTerminal && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-600 dark:text-amber-400">
            <Link2 className="h-4 w-4" />
            <span>
              接腳「{activeTerminal.terminal}」關聯參數（共 {selectedPinParams.length} 筆）
            </span>
          </div>

          {selectedPinParams.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              此接腳於手冊 JSON 中未額外對應獨立參數（請參考下方接腳功能與規格說明）。
            </div>
          ) : (
            <div className="space-y-3">
              {selectedPinParams.map((param) => (
                <ParameterCard
                  key={param.code}
                  param={param}
                  onSelectRelated={onJumpToParam}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* DIP Switches Section */}
      {dipSwitches.length > 0 && !query.trim() && selectedPin === 'ALL' && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-600 dark:text-amber-400">
            <Sliders className="h-4 w-4" />
            <span>控制板指撥開關 (DIP / 切換開關)</span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {dipSwitches.map((sw) => (
              <div
                key={sw.id}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700/80 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-sky-500/15 px-2.5 py-1 font-mono text-sm font-bold text-sky-700 dark:text-sky-300">
                    {sw.id}
                  </span>
                  {sw.relatedParams && sw.relatedParams.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {sw.relatedParams.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => onJumpToParam?.(p)}
                          className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700 hover:bg-amber-500/20 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {sw.description && (
                  <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                    {sw.description}
                  </p>
                )}
                <ul className="mt-2 space-y-1.5 text-xs">
                  {sw.options.map((opt, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 dark:bg-slate-800/70"
                    >
                      <span className="shrink-0 font-mono font-bold text-amber-600 dark:text-amber-400">
                        {opt.label}
                      </span>
                      <span className="text-slate-600 dark:text-slate-300">
                        {opt.detail}
                        {opt.isDefault ? ' (預設)' : ''}
                      </span>
                    </li>
                  ))}
                </ul>
                {sw.notes && (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">備註：{sw.notes}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Terminals Section */}
      {grouped.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">
          找不到符合「{query}」的 I/O 端子資料
        </div>
      ) : (
        grouped.map(([groupName, items]) => (
          <section key={groupName} className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200">
              <Cpu className="h-4 w-4 text-sky-500" />
              <span>{groupName}</span>
              <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs dark:bg-slate-800">
                {items.length}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {items.map((t, idx) => (
                <div
                  key={`${t.terminal}-${idx}`}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700/80 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-lg bg-indigo-500/15 px-2.5 py-1 font-mono text-base font-bold text-indigo-700 dark:text-indigo-300">
                      {t.terminal}
                    </span>
                    {t.defaultFunction && (
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        預設：{t.defaultFunction}
                      </span>
                    )}
                  </div>

                  {t.description && (
                    <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                      {t.description}
                    </p>
                  )}

                  {t.specs && (
                    <div className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                      {t.specs}
                    </div>
                  )}

                  {t.relatedParams && t.relatedParams.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {t.relatedParams.map((rp) => (
                        <button
                          key={rp}
                          type="button"
                          onClick={() => onJumpToParam?.(rp)}
                          className="min-h-[32px] rounded bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-700 hover:bg-amber-500/20 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {rp}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
