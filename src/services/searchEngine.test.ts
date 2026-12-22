import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { pairParameters, searchAlarms, searchParameters } from './searchEngine';
import type { ParameterItem } from '../types/inverter';

function load(series: string) {
  const raw = JSON.parse(
    fs.readFileSync(path.resolve('public/data', `${series}.json`), 'utf8'),
  );
  const parameters: ParameterItem[] = raw.parameters.map((p: any) => ({
    ...p,
    io_terminals: p.io_terminals ?? [],
    related_params: p.related_params ?? [],
  }));
  const alarms = [...(raw.alarms ?? []), ...(raw.warnings ?? [])];
  return { parameters, alarms };
}

const se3 = load('SE3');
const codes = (q: string) => searchParameters(se3.parameters, q, 'ALL').map((p) => p.code);

describe('T3 參數搜尋', () => {
  it('P 編號的各種寫法結果相同', () => {
    const base = codes('p1');
    for (const q of ['P.1', 'p.01', 'pr.1']) expect(codes(q)).toEqual(base);
    expect(base[0]).toBe('01-00 (P.1)');
  });
  it('P 編號不做部分比對', () => {
    const hits = searchParameters(se3.parameters, 'P.1', 'ALL');
    for (const p of hits) {
      expect(`${p.code} ${p.description}`).toMatch(/(?<![A-Za-z0-9])pr?\.?0*1(?!\d)/i);
    }
  });
  it('名稱完全相同的排第一', () => {
    expect(codes('加速時間')[0]).toBe('01-06 (P.7)');
  });
  it('群組代碼可直接搜尋', () => {
    expect(codes('01-00')[0]).toBe('01-00 (P.1)');
  });
  it('異常搜尋不受影響', () => {
    const r = searchAlarms(se3.alarms, 'OV').map((a) => a.code);
    expect(r).toEqual(expect.arrayContaining(['OV0', 'OV1', 'OV2', 'OV3']));
  });
});

describe('T1 跨系列配對', () => {
  const both = (a: string, b: string) =>
    pairParameters(load(a), load(b)).filter((r) => r.sourceParam && r.targetParam);
  it.each([
    ['SE3', 'SE5', 575],
    ['SA3', 'SE5', 541],
    ['SF3', 'SE5', 424],
    ['SC3', 'SE5', 175],
    ['SE3', 'SA3', 671],
  ])('%s → %s 至少 %i 組', (a, b, n) => {
    expect(both(a, b).length).toBeGreaterThanOrEqual(n);
  });
  it('同一參數不重複配對', () => {
    const rows = both('SE3', 'SE5');
    const src = rows.map((r) => r.sourceParam!.code);
    const tgt = rows.map((r) => r.targetParam!.code);
    expect(new Set(src).size).toBe(src.length);
    expect(new Set(tgt).size).toBe(tgt.length);
  });
});
