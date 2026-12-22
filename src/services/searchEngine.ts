import type {
  AlarmItem,
  InverterManualData,
  NormalizedTerminal,
  ParameterItem,
} from '../types/inverter';

function normalizeText(str: string): string {
  return str.toLowerCase().replace(/\s+/g, ' ').trim();
}

function splitTokens(query: string): string[] {
  return normalizeText(query)
    .split(/[\s,、;]+/)
    .filter(Boolean);
}

/**
 * 將 p.9 / p.09 / p9 / pr9 / pr.9 / pr.09 正規化為統一格式 "p9"
 */
function normalizePCodeToken(token: string): string | null {
  const m = token.trim().match(/^pr?\.?0*(\d+)$/i);
  if (!m) return null;
  return `p${parseInt(m[1], 10)}`;
}

/**
 * 從文字中擷取所有 P 參數代碼並正規化為 "p<數字>"
 */
function extractNormalizedPCodes(text: string): string[] {
  const matches = text.matchAll(/(?<![a-z0-9])pr?\.?0*(\d+)(?![a-z0-9])/gi);
  const set = new Set<string>();
  for (const m of matches) {
    set.add(`p${parseInt(m[1], 10)}`);
  }
  return Array.from(set);
}

/**
 * 模糊搜尋參數：支援同時比對參數編號、名稱、分類、說明、I/O端子與 cross_ref_tag
 * 並支援 p.9 / p.09 / p9 / pr9 / pr.9 / pr.09 等多種寫法，完全符合的參數編號排在最上方
 */
export function searchParameters(
  parameters: ParameterItem[],
  query: string,
  selectedCategory: string
): ParameterItem[] {
  const byCategory =
    selectedCategory && selectedCategory !== 'ALL'
      ? parameters.filter((p) => p.category === selectedCategory)
      : parameters;

  const tokens = splitTokens(query);
  if (tokens.length === 0) return byCategory;

  const queryNorm = normalizeText(query);
  // P 編號與群組代碼只做精確比對，避免 P.1 命中 P.10、P.18
  const terms = tokens.map((text) => ({
    text,
    pCode: normalizePCodeToken(text),
    isGroupCode: /^\d{2}-\d{2}$/.test(text),
  }));
  const scored: { item: ParameterItem; score: number }[] = [];

  for (const p of byCategory) {
    const codeNorm = normalizeText(p.code);
    const nameNorm = normalizeText(p.name);
    const descNorm = normalizeText(p.description);
    const tagNorm = normalizeText(p.cross_ref_tag || '');
    const ioNorm = normalizeText(p.io_terminals.join(' '));
    const catNorm = normalizeText(p.category);
    const codePCodes = extractNormalizedPCodes(p.code);
    const descPCodes = extractNormalizedPCodes(p.description);
    const fullText = `${codeNorm} ${nameNorm} ${descNorm} ${tagNorm} ${ioNorm} ${catNorm}`;

    const allMatch = terms.every(({ text, pCode, isGroupCode }) => {
      if (pCode) return codePCodes.includes(pCode) || descPCodes.includes(pCode);
      if (isGroupCode) return codeNorm.includes(text);
      return fullText.includes(text);
    });
    if (!allMatch) continue;

    let score = 0;
    if (nameNorm === queryNorm) score += 800;
    else if (nameNorm.startsWith(queryNorm)) score += 200;

    for (const { text, pCode } of terms) {
      if (pCode) {
        if (codePCodes.includes(pCode)) score += 1000;
        if (descPCodes.includes(pCode)) score += 10;
        continue;
      }
      if (codeNorm === text) score += 900;
      else if (codeNorm.startsWith(text)) score += 500;
      else if (codeNorm.includes(text)) score += 100;

      if (nameNorm.includes(text)) score += 40;
      if (tagNorm.includes(text)) score += 25;
      if (ioNorm.includes(text)) score += 20;
      if (descNorm.includes(text)) score += 10;
    }
    scored.push({ item: p, score });
  }

  scored.sort((a, b) => b.score - a.score || a.item.name.length - b.item.name.length);
  return scored.map((s) => s.item);
}

/**
 * 搜尋異常代碼與警告訊息
 */
export function searchAlarms(alarms: AlarmItem[], query: string): AlarmItem[] {
  const tokens = splitTokens(query);
  if (tokens.length === 0) return alarms;

  const scored: { item: AlarmItem; score: number }[] = [];
  for (const a of alarms) {
    const codeNorm = normalizeText(a.code);
    const nameNorm = normalizeText(a.name);
    const causeNorm = normalizeText(a.cause);
    const solNorm = normalizeText(a.solution);
    const fullText = `${codeNorm} ${nameNorm} ${causeNorm} ${solNorm}`;

    if (!tokens.every((t) => fullText.includes(t))) continue;

    let score = 0;
    for (const t of tokens) {
      if (codeNorm === t || codeNorm.startsWith(t)) score += 100;
      else if (codeNorm.includes(t)) score += 60;
      if (nameNorm.includes(t)) score += 40;
      if (causeNorm.includes(t)) score += 15;
      if (solNorm.includes(t)) score += 10;
    }
    scored.push({ item: a, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.item);
}

/**
 * 搜尋 I/O 端子與相關參數
 */
export function searchTerminals(
  terminals: NormalizedTerminal[],
  query: string
): NormalizedTerminal[] {
  const tokens = splitTokens(query);
  if (tokens.length === 0) return terminals;

  return terminals.filter((t) => {
    const text = normalizeText(
      `${t.group} ${t.terminal} ${t.defaultFunction || ''} ${t.description} ${t.specs || ''} ${(t.relatedParams || []).join(' ')}`
    );
    return tokens.every((tk) => text.includes(tk));
  });
}

export type PairMatchMethod = 'tag' | 'code';

export interface ParameterPair {
  sourceParam?: ParameterItem;
  targetParam?: ParameterItem;
  tag?: string;
  /** 只有兩邊都配到時才有值：tag = 標籤相同；code = 依群組代碼、P 編號與名稱推定 */
  matchedBy?: PairMatchMethod;
}

export interface CrossCompareRow extends ParameterPair {
  key: string;
  label: string;
}

export interface CrossTagPreset {
  label: string;
  keywords: string[];
}

export const CROSS_COMPARE_PRESETS: CrossTagPreset[] = [
  { label: '全部對照', keywords: [] },
  { label: '加減速時間', keywords: ['accel_time', 'decel_time', '加速', '減速'] },
  { label: '頻率上下限 / 基底', keywords: ['max_freq', 'min_freq', 'base_freq', '上限頻率', '下限頻率', '基底頻率'] },
  { label: '通訊站號 / 鮑率', keywords: ['comm', 'rs485', 'baud', 'station', '通訊', '鮑率', '站號'] },
  { label: '啟動 / 頻率指令來源', keywords: ['operation_mode', 'run_source', 'freq_source', '運轉模式', '指令來源'] },
  { label: '馬達銘牌 / 電子積熱', keywords: ['motor', 'thermal', 'rated_current', '馬達', '電子積熱', '額定電流'] },
  { label: '多段速設定', keywords: ['multi_speed', '多段速'] },
  { label: '轉矩補償 / V/F', keywords: ['torque_boost', 'vf', '轉矩補償'] },
];

/**
 * 群組代碼 + P 編號 + 名稱（去空白）組成的比對鍵；缺任一項就不推定，避免誤配
 */
function codeNameKey(p: ParameterItem): string | null {
  const group = p.code.match(/\b\d{2}-\d{2}\b/)?.[0];
  const pCode = extractNormalizedPCodes(p.code)[0];
  const name = p.name.replace(/\s+/g, '');
  return group && pCode && name ? `${group}|${pCode}|${name}` : null;
}

/**
 * 跨系列參數配對：先比 cross_ref_tag，剩下的再比「群組代碼 + P 編號 + 名稱」。
 * 每個參數最多出現在一組配對，沒配到的會以單邊列出。
 */
export function pairParameters(
  source: Pick<InverterManualData, 'parameters'>,
  target: Pick<InverterManualData, 'parameters'>
): ParameterPair[] {
  const matches = new Map<ParameterItem, { param: ParameterItem; by: PairMatchMethod }>();
  const usedTargets = new Set<ParameterItem>();

  const matchBy = (by: PairMatchMethod, keyOf: (p: ParameterItem) => string | null | undefined) => {
    const available = new Map<string, ParameterItem>();
    for (const t of target.parameters) {
      const key = keyOf(t);
      if (key && !usedTargets.has(t) && !available.has(key)) available.set(key, t);
    }
    for (const s of source.parameters) {
      const key = keyOf(s);
      if (!key || matches.has(s)) continue;
      const t = available.get(key);
      if (!t) continue;
      available.delete(key);
      matches.set(s, { param: t, by });
      usedTargets.add(t);
    }
  };

  matchBy('tag', (p) => p.cross_ref_tag);
  matchBy('code', codeNameKey);

  const pairs: ParameterPair[] = source.parameters.map((s) => {
    const m = matches.get(s);
    return {
      sourceParam: s,
      targetParam: m?.param,
      tag: s.cross_ref_tag ?? m?.param.cross_ref_tag,
      matchedBy: m?.by,
    };
  });
  for (const t of target.parameters) {
    if (!usedTargets.has(t)) pairs.push({ targetParam: t, tag: t.cross_ref_tag });
  }
  return pairs;
}

/**
 * 跨系列比對：以 pairParameters 配對，再搭配關鍵字過濾；兩邊都有的排在前面
 */
export function buildCrossSeriesComparison(
  source: InverterManualData,
  target: InverterManualData,
  query: string,
  presetKeywords: string[] = []
): CrossCompareRow[] {
  const rows: CrossCompareRow[] = pairParameters(source, target).map((pair) => ({
    ...pair,
    key: `${pair.sourceParam?.code ?? ''}|${pair.targetParam?.code ?? ''}`,
    label: pair.sourceParam?.name || pair.targetParam?.name || '',
  }));

  const tokens = splitTokens(query);
  const activeKeywords = tokens.length > 0 ? tokens : presetKeywords.map((k) => k.toLowerCase());

  if (activeKeywords.length === 0) {
    // 預設優先顯示兩邊都有的共同標籤
    rows.sort((a, b) => {
      const aBoth = a.sourceParam && a.targetParam ? 1 : 0;
      const bBoth = b.sourceParam && b.targetParam ? 1 : 0;
      return bBoth - aBoth;
    });
    return rows;
  }

  const isPresetMode = tokens.length === 0 && presetKeywords.length > 0;
  const matcher = (row: CrossCompareRow) => {
    const text = normalizeText(
      `${row.tag || ''} ${row.label} ${row.sourceParam?.code || ''} ${row.sourceParam?.name || ''} ${row.sourceParam?.description || ''} ${row.targetParam?.code || ''} ${row.targetParam?.name || ''} ${row.targetParam?.description || ''}`
    );
    return isPresetMode
      ? activeKeywords.some((k) => text.includes(k))
      : activeKeywords.every((k) => text.includes(k));
  };

  const matched = rows.filter(matcher);
  matched.sort((a, b) => {
    const aBoth = a.sourceParam && a.targetParam ? 1 : 0;
    const bBoth = b.sourceParam && b.targetParam ? 1 : 0;
    return bBoth - aBoth;
  });
  return matched;
}

/**
 * 為 AI 模式檢索最相關的本機手冊 Context，避免幻覺
 */
export function retrieveContextForAI(
  data: InverterManualData,
  question: string
): {
  contextText: string;
  matchedParams: ParameterItem[];
  matchedAlarms: AlarmItem[];
} {
  // 拆出中文雙字詞與英文/數字關鍵字以提升自然語言召回率
  const raw = question.trim();
  const asciiTokens = raw.toLowerCase().match(/[a-z0-9._-]+/g) || [];
  const cjkSegments = raw.match(/[\u4e00-\u9fff]+/g) || [];
  const cjkBigrams: string[] = [];
  for (const seg of cjkSegments) {
    if (seg.length <= 2) {
      cjkBigrams.push(seg);
    } else {
      for (let i = 0; i < seg.length - 1; i++) {
        cjkBigrams.push(seg.slice(i, i + 2));
      }
    }
  }
  const terms = Array.from(new Set([...asciiTokens, ...cjkBigrams])).filter(
    (t) => t.length >= 2 && !['怎麼', '如何', '什麼', '請問', '設定', '可以', '這個', '那個', '為何', '為什麼'].includes(t)
  );

  const paramScores = data.parameters
    .map((p) => {
      const hay = normalizeText(
        `${p.code} ${p.name} ${p.category} ${p.description} ${p.cross_ref_tag || ''} ${p.io_terminals.join(' ')}`
      );
      let score = 0;
      for (const t of terms) {
        if (normalizeText(p.code).includes(t)) score += 10;
        if (normalizeText(p.name).includes(t)) score += 6;
        if (hay.includes(t)) score += 2;
      }
      return { item: p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 18)
    .map((x) => x.item);

  const alarmScores = data.alarms
    .map((a) => {
      const hay = normalizeText(`${a.code} ${a.name} ${a.cause} ${a.solution}`);
      let score = 0;
      for (const t of terms) {
        if (normalizeText(a.code).includes(t)) score += 12;
        if (hay.includes(t)) score += 3;
      }
      return { item: a, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((x) => x.item);

  const lines: string[] = [
    `變頻器系列：${data.series}`,
    `手冊版本：${data.manual_version}`,
    '',
    '【相關參數資料】',
  ];

  if (paramScores.length === 0) {
    lines.push('（無直接命中之參數）');
  } else {
    for (const p of paramScores) {
      lines.push(
        `- 參數編號: ${p.code} | 名稱: ${p.name} | 分類: ${p.category} | 預設值: ${p.default_value} | 範圍: ${p.range} | 關聯參數: ${p.related_params.join(', ') || '無'} | 說明: ${p.description}`
      );
    }
  }

  if (alarmScores.length > 0) {
    lines.push('', '【相關異常/警告代碼】');
    for (const a of alarmScores) {
      lines.push(
        `- 代碼: ${a.code} (${a.name}) | 原因: ${a.cause} | 對策: ${a.solution}`
      );
    }
  }

  return {
    contextText: lines.join('\n'),
    matchedParams: paramScores,
    matchedAlarms: alarmScores,
  };
}
