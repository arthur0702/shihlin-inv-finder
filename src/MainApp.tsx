import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  ChevronDown,
  Cpu,
  Loader2,
  Moon,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  SERIES_LIST,
  SERIES_META,
  type AppMode,
  type InverterManualData,
  type OfflineTab,
  type SeriesCode,
} from './types/inverter';
import { loadSeriesData, prefetchAllSeries } from './services/dataLoader';
import { searchAlarms, searchParameters } from './services/searchEngine';
import {
  getStoredGeminiKey,
  getStoredGeminiModel,
  saveStoredGeminiKey,
  saveStoredGeminiModel,
} from './services/geminiService';
import { ParameterCard } from './components/ParameterCard';
import { AlarmCard } from './components/AlarmCard';
import { IoTerminalView } from './components/IoTerminalsPanel';
import { CrossCompareView } from './components/CrossCompareView';
import { AiAssistantView } from './components/AiAssistantView';
import { SettingsModal } from './components/SettingsModal';

const THEME_STORAGE_KEY = 'shihlin_inv_theme';
const SERIES_STORAGE_KEY = 'shihlin_inv_last_series';

export function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [mode, setMode] = useState<AppMode>('offline');
  const [series, setSeries] = useState<SeriesCode>(() => {
    try {
      const saved = localStorage.getItem(SERIES_STORAGE_KEY) as SeriesCode | null;
      return saved && SERIES_LIST.includes(saved) ? saved : 'SA3';
    } catch {
      return 'SA3';
    }
  });

  const [activeTab, setActiveTab] = useState<OfflineTab>('params');
  const [searchQuery, setSearchQuery] = useState('');
  const [seriesOpen, setSeriesOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedAlarmCode, setSelectedAlarmCode] = useState<string>('ALL');
  const [showAllParams, setShowAllParams] = useState(false);

  const [manualData, setManualData] = useState<InverterManualData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [apiKey, setApiKey] = useState<string>(() => getStoredGeminiKey());
  const [geminiModel, setGeminiModel] = useState<string>(() => getStoredGeminiModel());
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  // Network online/offline status
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Prefetch all series in background so Service Worker caches /data/*.json on first visit
  useEffect(() => {
    const timer = setTimeout(() => {
      prefetchAllSeries();
    }, 1200);
    return () => clearTimeout(timer);
  }, []);

  // Load selected series JSON
  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    setSelectedCategory('ALL');
    setSelectedAlarmCode('ALL');
    setShowAllParams(false);

    try {
      localStorage.setItem(SERIES_STORAGE_KEY, series);
    } catch {
      // ignore
    }

    loadSeriesData(series)
      .then((data) => {
        if (!active) return;
        setManualData(data);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : '載入資料失敗');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [series]);

  const filteredParams = useMemo(() => {
    if (!manualData) return [];
    return searchParameters(manualData.parameters, searchQuery, selectedCategory);
  }, [manualData, searchQuery, selectedCategory]);

  const filteredAlarms = useMemo(() => {
    if (!manualData) return [];
    const base =
      selectedAlarmCode === 'ALL'
        ? manualData.alarms
        : manualData.alarms.filter((a) => a.code === selectedAlarmCode);
    return searchAlarms(base, searchQuery);
  }, [manualData, selectedAlarmCode, searchQuery]);

  const displayedParams = useMemo(() => {
    if (showAllParams || searchQuery.trim()) return filteredParams;
    return filteredParams.slice(0, 40);
  }, [filteredParams, showAllParams, searchQuery]);

  const handleJumpToParam = (code: string) => {
    // 若參數包含括號如 "03-00 (P.83)"，取主代碼搜尋
    const clean = code.split('(')[0].trim();
    setMode('offline');
    setActiveTab('params');
    setSelectedCategory('ALL');
    setSearchQuery(clean);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveKey = (newKey: string) => {
    saveStoredGeminiKey(newKey);
    setApiKey(newKey);
  };

  // 搜尋中的精簡版面；載入失敗時保留完整系列按鈕方便切換
  const compact =
    mode === 'offline' && activeTab !== 'compare' && searchQuery.trim() !== '' && !loadError;

  const seriesGrid = (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {SERIES_LIST.map((code) => {
        const active = series === code;
        const meta = SERIES_META[code];
        return (
          <button
            key={code}
            type="button"
            onClick={() => {
                setSeries(code);
                setSeriesOpen(false);
              }}
            className={`flex min-h-[52px] flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition active:scale-95 ${
              active
                ? 'border-amber-500 bg-amber-500/15 text-amber-700 ring-2 ring-amber-500/40 dark:border-amber-400 dark:bg-amber-400/15 dark:text-amber-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <span className="font-mono text-base font-black leading-none">{code}</span>
            <span className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {meta.subtitle}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      {/* Top Industrial Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500 font-mono text-sm font-black text-slate-950">
                SL
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-base font-extrabold tracking-tight sm:text-lg">
                  士林變頻器參數助手
                </h1>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {manualData ? (
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-amber-700 dark:text-amber-400">
                      <BookOpen className="h-3 w-3" />
                      {manualData.series} 手冊 {manualData.manual_version}
                    </span>
                  ) : (
                    <span>載入版本資訊中...</span>
                  )}
                  <span className="hidden sm:inline">· 請核對現場機台韌體版本</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* Online/Offline Pill */}
            <span
              title={isOnline ? '已連線' : '離線模式運行中'}
              className={`inline-flex h-10 items-center gap-1 rounded-xl px-2.5 text-xs font-bold ${
                isOnline
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                  : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
              }`}
            >
              {isOnline ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
              <span className="hidden sm:inline">{isOnline ? '連線' : '離線'}</span>
            </span>

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="切換深色或淺色模式"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition active:scale-95 hover:bg-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5" />}
            </button>

            {/* Settings Button */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="開啟設定與 API Key"
              className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition active:scale-95 hover:bg-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Settings className="h-5 w-5" />
              {apiKey && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-emerald-500" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl space-y-4 px-3 py-4 pb-16 sm:px-4">
        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setMode('offline')}
            className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl text-sm font-bold transition ${
              mode === 'offline'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Search className="h-4 w-4" />
            離線快速查詢 (預設)
          </button>
          <button
            type="button"
            onClick={() => setMode('ai')}
            className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl text-sm font-bold transition ${
              mode === 'ai'
                ? 'bg-sky-500 text-slate-950 shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            AI 智慧問答 (BYOK)
          </button>
        </div>

        {/* Series Selector：搜尋中收合到搜尋列左側，讓結果盡量往上 */}
        {!compact && <section aria-label="選擇變頻器系列">{seriesGrid}</section>}

        {/* Loading / Error State */}
        {loading && (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white py-14 dark:border-slate-800 dark:bg-slate-900">
            <Loader2 className="h-7 w-7 animate-spin text-amber-500" />
            <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              正在載入 {series} 系列手冊資料...
            </span>
          </div>
        )}

        {loadError && !loading && (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-5 text-sm text-rose-700 dark:text-rose-300">
            {loadError}
          </div>
        )}

        {/* Main Active Content */}
        {!loading && !loadError && manualData && (
          <>
            {mode === 'ai' ? (
              <AiAssistantView
                data={manualData}
                apiKey={apiKey}
                model={geminiModel}
                isOnline={isOnline}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            ) : (
              <div className="space-y-4">
                {/* Offline 4 Tabs */}
                <nav
                  aria-label="查詢功能頁籤"
                  className="grid grid-cols-4 gap-2"
                >
                  {(
                    [
                      {
                        id: 'params',
                        label: '參數功能分類查詢',
                        shortLabel: '參數',
                        icon: SlidersHorizontal,
                        count: manualData.parameters.length,
                      },
                      {
                        id: 'io',
                        label: 'I/O 端子查詢',
                        shortLabel: '端子',
                        icon: Cpu,
                        count: manualData.terminals.length,
                      },
                      {
                        id: 'alarms',
                        label: '異常代碼',
                        shortLabel: '異常',
                        icon: AlertTriangle,
                        count: manualData.alarms.length,
                      },
                      {
                        id: 'compare',
                        label: '跨系列比對',
                        shortLabel: '比對',
                        icon: ArrowLeftRight,
                        count: null,
                      },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border px-1.5 text-sm font-bold transition active:scale-95 sm:px-3 ${
                          isActive
                            ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:border-sky-400 dark:text-sky-300'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="sm:hidden">{tab.shortLabel}</span>
                        <span className="hidden truncate sm:inline">{tab.label}</span>
                        {tab.count !== null && (
                          <span className="hidden rounded-md bg-slate-200/80 px-1.5 py-0.5 font-mono text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300 sm:inline">
                            {tab.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>

                {/* Search Input (for params, io, alarms) */}
                {activeTab !== 'compare' && (
                  <div className="sticky top-[65px] z-20 -mx-3 space-y-2 bg-slate-100 px-3 py-2 dark:bg-slate-950 sm:-mx-4 sm:px-4">
                    <div className="flex gap-2">
                      {compact && (
                        <button
                          type="button"
                          onClick={() => setSeriesOpen((v) => !v)}
                          aria-expanded={seriesOpen}
                          aria-label={`目前系列 ${series}，切換系列`}
                          className="flex min-h-[48px] shrink-0 items-center gap-1 rounded-xl border border-amber-500 bg-amber-500/15 px-3 font-mono text-base font-black text-amber-700 dark:border-amber-400 dark:text-amber-300"
                        >
                          {series}
                          <ChevronDown
                            className={`h-4 w-4 transition ${seriesOpen ? 'rotate-180' : ''}`}
                          />
                        </button>
                      )}
                      <div className="relative min-w-0 flex-1">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder={
                            activeTab === 'params'
                              ? `搜尋 ${series} 參數編號、名稱或說明 (例: P.79、01-00、通訊)...`
                              : activeTab === 'io'
                              ? `搜尋 ${series} 端子名稱或腳位 (例: STF、M0、4-20mA、RJ45)...`
                              : `搜尋 ${series} 異常代碼或原因 (例: OC0、OV、通訊)...`
                          }
                          className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pl-11 pr-11 text-base text-slate-900 shadow-sm placeholder:text-sm placeholder:text-slate-400 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            aria-label="清除搜尋"
                            className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          >
                            <X className="h-5 w-5" />
                          </button>
                        )}
                      </div>
                    </div>
                    {compact && seriesOpen && seriesGrid}
                  </div>
                )}

                {/* Tab 1: Parameters */}
                {activeTab === 'params' && (
                  <div className="space-y-4">
                    {/* Category Filter Dropdown */}
                    <div
                      className={
                        compact
                          ? ''
                          : 'rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700/80 dark:bg-slate-900'
                      }
                    >
                      <label
                        htmlFor="param-category-select"
                        className={compact ? 'sr-only' : 'mb-1.5 block text-xs font-bold text-slate-500 dark:text-slate-400'}
                      >
                        選擇參數功能分類
                      </label>
                      <select
                        id="param-category-select"
                        value={selectedCategory}
                        onChange={(e) => {
                          setSelectedCategory(e.target.value);
                          setShowAllParams(false);
                        }}
                        className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      >
                        <option value="ALL">
                          全部分類 ({manualData.parameters.length} 筆)
                        </option>
                        {manualData.categories.map((cat) => {
                          const count = manualData.parameters.filter(
                            (p) => p.category === cat
                          ).length;
                          return (
                            <option key={cat} value={cat}>
                              {cat} ({count} 筆)
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      共找到 {filteredParams.length} 筆參數
                    </div>

                    {displayedParams.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">
                        查無符合「{searchQuery}」的參數
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {displayedParams.map((param) => (
                          <ParameterCard
                            key={param.code}
                            param={param}
                            onSelectRelated={handleJumpToParam}
                          />
                        ))}
                      </div>
                    )}

                    {!showAllParams &&
                      !searchQuery.trim() &&
                      filteredParams.length > displayedParams.length && (
                        <button
                          type="button"
                          onClick={() => setShowAllParams(true)}
                          className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          顯示全部 {filteredParams.length} 筆參數
                        </button>
                      )}
                  </div>
                )}

                {/* Tab 2: I/O Terminals */}
                {activeTab === 'io' && (
                  <IoTerminalView
                    key={series}
                    terminals={manualData.terminals}
                    dipSwitches={manualData.dipSwitches}
                    parameters={manualData.parameters}
                    query={searchQuery}
                    onJumpToParam={handleJumpToParam}
                  />
                )}

                {/* Tab 3: Alarms */}
                {activeTab === 'alarms' && (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700/80 dark:bg-slate-900">
                      <label
                        htmlFor="alarm-code-select"
                        className="mb-1.5 block text-xs font-bold text-slate-500 dark:text-slate-400"
                      >
                        選擇異常 / 警告代碼
                      </label>
                      <select
                        id="alarm-code-select"
                        value={selectedAlarmCode}
                        onChange={(e) => setSelectedAlarmCode(e.target.value)}
                        className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      >
                        <option value="ALL">
                          全部異常 / 警告代碼 ({manualData.alarms.length} 筆)
                        </option>
                        {manualData.alarms.map((a, idx) => (
                          <option key={`${a.code}-${idx}`} value={a.code}>
                            {a.code} — {a.name}
                            {a.isWarning ? ' [警告]' : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      共找到 {filteredAlarms.length} 筆異常 / 警告代碼
                    </div>
                    {filteredAlarms.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">
                        查無符合「{searchQuery}」的異常代碼
                      </div>
                    ) : (
                      filteredAlarms.map((alarm, idx) => (
                        <AlarmCard key={`${alarm.code}-${idx}`} alarm={alarm} />
                      ))
                    )}
                  </div>
                )}

                {/* Tab 4: Cross-Series Compare */}
                {activeTab === 'compare' && <CrossCompareView currentSeries={series} />}
              </div>
            )}
          </>
        )}
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        apiKey={apiKey}
        model={geminiModel}
        onSaveKey={handleSaveKey}
        onSaveModel={(m) => setGeminiModel(saveStoredGeminiModel(m))}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

export default App;
