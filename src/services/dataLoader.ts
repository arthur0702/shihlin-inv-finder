import type {
  AlarmItem,
  InverterManualData,
  NormalizedDipSwitch,
  NormalizedTerminal,
  ParameterItem,
  SeriesCode,
} from '../types/inverter';
import { SERIES_LIST } from '../types/inverter';

const memoryCache = new Map<SeriesCode, InverterManualData>();

const IO_GROUP_LABELS: Record<string, string> = {
  digital_inputs: '數位輸入端子 (DI)',
  analog_inputs: '類比輸入端子 (AI)',
  relay_outputs: '繼電器輸出 (Relay)',
  digital_and_pulse_outputs: '數位 / 脈波輸出 (DO / HDO)',
  analog_outputs: '類比輸出端子 (AO)',
  communication: '通訊介面 (RS-485)',
  commons: '公共端 (Common)',
  main_circuit: '主迴路端子',
  control_circuit: '控制迴路端子',
  digital_input: '數位輸入端子 (DI)',
  digital_output: '數位輸出端子 (DO)',
  analog_input: '類比輸入端子 (AI)',
  analog_output: '類比輸出端子 (AO)',
  relay_output: '繼電器輸出 (Relay)',
  pulse_input: '脈波輸入',
  pulse_output: '脈波輸出',
  common: '公共端 (Common)',
};

function mapGroupLabel(raw: string): string {
  return IO_GROUP_LABELS[raw] || raw;
}

function normalizeTerminals(rawData: Record<string, unknown>): NormalizedTerminal[] {
  const result: NormalizedTerminal[] = [];

  // SA3 style: control_terminals array
  if (Array.isArray(rawData.control_terminals)) {
    for (const item of rawData.control_terminals as Array<Record<string, unknown>>) {
      result.push({
        group: String(item.category || '控制端子'),
        terminal: String(item.terminal || ''),
        description: String(item.description || ''),
        specs: item.spec ? String(item.spec) : undefined,
      });
    }
    return result;
  }

  // Standard & SE5 style: io_terminals object
  const io = rawData.io_terminals as Record<string, unknown> | undefined;
  if (!io || typeof io !== 'object') return result;

  for (const [key, val] of Object.entries(io)) {
    if (key === 'expansion_io' && val && typeof val === 'object' && !Array.isArray(val)) {
      const exp = val as Record<string, unknown>;
      if (Array.isArray(exp.digital_inputs)) {
        result.push({
          group: '擴充 I/O 端子',
          terminal: (exp.digital_inputs as string[]).join(' / '),
          description: '擴充數位輸入端子',
          specs: [
            exp.di_logic_param ? `邏輯參數: ${exp.di_logic_param}` : '',
            exp.di_monitor_param ? `監視參數: ${exp.di_monitor_param}` : '',
          ]
            .filter(Boolean)
            .join('；'),
          relatedParams: Array.isArray(exp.di_function_params)
            ? (exp.di_function_params as string[])
            : undefined,
        });
      }
      if (Array.isArray(exp.digital_outputs)) {
        result.push({
          group: '擴充 I/O 端子',
          terminal: (exp.digital_outputs as string[]).join(' / '),
          description: '擴充數位輸出端子',
          relatedParams: Array.isArray(exp.do_function_params)
            ? (exp.do_function_params as string[])
            : undefined,
        });
      }
      continue;
    }

    if (!Array.isArray(val)) continue;
    for (const item of val as Array<Record<string, unknown>>) {
      const groupName = item.category
        ? mapGroupLabel(String(item.category))
        : mapGroupLabel(key);
      const related: string[] = [];
      if (item.function_param) related.push(String(item.function_param));
      if (item.logic_param) related.push(String(item.logic_param));
      if (item.source_param) related.push(String(item.source_param));

      result.push({
        group: groupName,
        terminal: String(item.terminal || ''),
        defaultFunction: item.default_function ? String(item.default_function) : undefined,
        description: String(item.description || item.function || item.default_function || ''),
        specs: [item.specs, item.notes].filter(Boolean).map(String).join('；') || undefined,
        relatedParams: related.length > 0 ? related : undefined,
      });
    }
  }

  return result;
}

function normalizeDipSwitches(rawData: Record<string, unknown>): NormalizedDipSwitch[] {
  const result: NormalizedDipSwitch[] = [];
  const rawSwitches = rawData.dip_switches ?? rawData.dip_switches_sw1_sw3;
  if (!Array.isArray(rawSwitches)) return result;

  for (const sw of rawSwitches as Array<Record<string, unknown>>) {
    const id = String(sw.id || sw.switch || 'SW');
    const options: NormalizedDipSwitch['options'] = [];

    if (Array.isArray(sw.options)) {
      for (const opt of sw.options) {
        if (typeof opt === 'string') {
          options.push({
            label: opt,
            detail: '',
            isDefault: opt.includes('預設'),
          });
        } else if (opt && typeof opt === 'object') {
          const o = opt as Record<string, unknown>;
          options.push({
            label: String(o.state || o.label || ''),
            detail: String(o.description || ''),
            isDefault: Boolean(o.is_default),
          });
        }
      }
    } else if (sw.positions && typeof sw.positions === 'object') {
      for (const [k, v] of Object.entries(sw.positions as Record<string, unknown>)) {
        options.push({
          label: k,
          detail: String(v),
        });
      }
    }

    result.push({
      id,
      description: sw.description ? String(sw.description) : undefined,
      options,
      relatedParams: Array.isArray(sw.related_params)
        ? (sw.related_params as string[])
        : undefined,
      notes: sw.notes ? String(sw.notes) : undefined,
    });
  }

  return result;
}

function normalizeManualData(series: SeriesCode, rawData: Record<string, unknown>): InverterManualData {
  const parameters: ParameterItem[] = Array.isArray(rawData.parameters)
    ? (rawData.parameters as Array<Record<string, unknown>>).map((p) => ({
        code: String(p.code ?? ''),
        name: String(p.name ?? ''),
        category: String(p.category ?? '未分類'),
        default_value: String(p.default_value ?? '-'),
        range: String(p.range ?? '-'),
        description: String(p.description ?? ''),
        io_terminals: Array.isArray(p.io_terminals) ? p.io_terminals.map(String) : [],
        related_params: Array.isArray(p.related_params) ? p.related_params.map(String) : [],
        cross_ref_tag: p.cross_ref_tag ? String(p.cross_ref_tag) : undefined,
      }))
    : [];

  const alarms: AlarmItem[] = [];
  if (Array.isArray(rawData.alarms)) {
    for (const a of rawData.alarms as Array<Record<string, unknown>>) {
      alarms.push({
        code: String(a.code ?? ''),
        name: String(a.name ?? ''),
        cause: String(a.cause ?? ''),
        solution: String(a.solution ?? ''),
        isWarning: false,
      });
    }
  }
  if (Array.isArray(rawData.warnings)) {
    for (const w of rawData.warnings as Array<Record<string, unknown>>) {
      alarms.push({
        code: String(w.code ?? ''),
        name: String(w.name ?? ''),
        cause: String(w.cause ?? ''),
        solution: String(w.solution ?? ''),
        isWarning: true,
      });
    }
  }

  const categorySet = new Set<string>();
  for (const p of parameters) {
    if (p.category) categorySet.add(p.category);
  }

  return {
    series,
    manual_version: String(rawData.manual_version ?? 'Unknown'),
    parameters,
    alarms,
    terminals: normalizeTerminals(rawData),
    dipSwitches: normalizeDipSwitches(rawData),
    categories: Array.from(categorySet),
  };
}

/**
 * 從靜態路徑 /data/{series}.json 載入指定系列的變頻器資料。
 * 使用 import.meta.env.BASE_URL 確保在 GitHub Pages 子路徑下也能正確讀取，並搭配記憶體快取避免重複解析。
 */
export async function loadSeriesData(series: SeriesCode): Promise<InverterManualData> {
  const cached = memoryCache.get(series);
  if (cached) return cached;

  const baseUrl = import.meta.env.BASE_URL || './';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const url = `${normalizedBase}data/${series}.json`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`無法載入 ${series} 系列資料 (HTTP ${response.status})`);
  }

  const rawData = (await response.json()) as Record<string, unknown>;
  const normalized = normalizeManualData(series, rawData);
  memoryCache.set(series, normalized);
  return normalized;
}

/**
 * 預先背景載入所有系列 JSON，讓 Service Worker 在首次開啟時完成全系列離線快取。
 */
export async function prefetchAllSeries(): Promise<void> {
  await Promise.allSettled(SERIES_LIST.map((s) => loadSeriesData(s)));
}
