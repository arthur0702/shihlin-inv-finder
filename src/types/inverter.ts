export const SERIES_LIST = ['SS2', 'SA3', 'SE3', 'SC3', 'SE5', 'SF3'] as const;
export type SeriesCode = (typeof SERIES_LIST)[number];

export interface SeriesMeta {
  code: SeriesCode;
  label: string;
  subtitle: string;
}

export const SERIES_META: Record<SeriesCode, SeriesMeta> = {
  SS2: { code: 'SS2', label: 'SS2 系列', subtitle: '精巧泛用型' },
  SA3: { code: 'SA3', label: 'SA3 系列', subtitle: '高階向量型' },
  SE3: { code: 'SE3', label: 'SE3 系列', subtitle: '高效經濟型' },
  SC3: { code: 'SC3', label: 'SC3 系列', subtitle: '緊湊標準型' },
  SE5: { code: 'SE5', label: 'SE5 系列', subtitle: '新一代向量型' },
  SF3: { code: 'SF3', label: 'SF3 系列', subtitle: '風機水泵專用' },
};

export interface ParameterItem {
  code: string;
  name: string;
  category: string;
  default_value: string;
  range: string;
  description: string;
  io_terminals: string[];
  related_params: string[];
  cross_ref_tag?: string;
}

export interface AlarmItem {
  code: string;
  name: string;
  cause: string;
  solution: string;
  isWarning?: boolean;
}

export interface NormalizedTerminal {
  group: string;
  terminal: string;
  defaultFunction?: string;
  description: string;
  specs?: string;
  relatedParams?: string[];
}

export interface NormalizedDipSwitch {
  id: string;
  description?: string;
  options: {
    label: string;
    detail: string;
    isDefault?: boolean;
  }[];
  relatedParams?: string[];
  notes?: string;
}

export interface InverterManualData {
  series: SeriesCode;
  manual_version: string;
  parameters: ParameterItem[];
  alarms: AlarmItem[];
  terminals: NormalizedTerminal[];
  dipSwitches: NormalizedDipSwitch[];
  categories: string[];
}

export type AppMode = 'offline' | 'ai';
export type OfflineTab = 'params' | 'io' | 'alarms' | 'compare';
