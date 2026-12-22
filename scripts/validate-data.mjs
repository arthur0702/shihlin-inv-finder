// 檢查 public/data/*.json 的資料一致性。用法：node scripts/validate-data.mjs
// 不通過時結束碼為 1，可直接放進 GitHub Actions。
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.resolve('public/data');
const SERIES = ['SS2', 'SA3', 'SE3', 'SC3', 'SE5', 'SF3'];
const P_RE = /(?<![A-Za-z0-9])[Pp]r?\.?0*(\d+)(?![A-Za-z0-9])/g;
const G_RE = /\b\d{2}-\d{2}\b/g;
let failed = 0;

for (const s of SERIES) {
  const data = JSON.parse(fs.readFileSync(path.join(DIR, `${s}.json`), 'utf8'));
  const params = data.parameters ?? [];
  const errors = [];
  const pNums = new Set();
  const groups = new Set();
  const codes = new Map();
  const tags = new Map();

  for (const p of params) {
    for (const m of String(p.code).matchAll(P_RE)) pNums.add(Number(m[1]));
    for (const m of String(p.code).matchAll(G_RE)) groups.add(m[0]);
    codes.set(p.code, (codes.get(p.code) ?? 0) + 1);
    if (p.cross_ref_tag) tags.set(p.cross_ref_tag, (tags.get(p.cross_ref_tag) ?? 0) + 1);
    for (const k of ['code', 'name', 'default_value', 'range', 'description']) {
      if (!String(p[k] ?? '').trim()) errors.push(`${p.code}: 欄位 ${k} 是空的`);
    }
  }
  for (const [c, n] of codes) if (n > 1) errors.push(`參數代碼重複 ${n} 次：${c}`);
  for (const [t, n] of tags) if (n > 1) errors.push(`cross_ref_tag 重複 ${n} 次：${t}`);

  for (const p of params) {
    for (const r of p.related_params ?? []) {
      const ps = [...String(r).matchAll(P_RE)].map((m) => Number(m[1]));
      const gs = [...String(r).matchAll(G_RE)].map((m) => m[0]);
      const ok = ps.some((n) => pNums.has(n)) || gs.some((g) => groups.has(g));
      if (!ok) errors.push(`${p.code} ${p.name}：關聯參數 ${r} 不存在`);
    }
  }
  const alarmCodes = new Map();
  for (const a of [...(data.alarms ?? []), ...(data.warnings ?? [])]) {
    alarmCodes.set(a.code, (alarmCodes.get(a.code) ?? 0) + 1);
  }
  for (const [c, n] of alarmCodes) if (n > 1) errors.push(`異常代碼重複 ${n} 次：${c}`);

  if (errors.length) {
    failed += errors.length;
    console.log(`不通過：${s}（${errors.length} 項）`);
    for (const e of errors) console.log(`  - ${e}`);
  } else {
    console.log(`通過：${s}（參數 ${params.length} 筆）`);
  }
}
console.log(failed ? `不通過：共 ${failed} 項` : '通過：全部系列');
console.log(failed ? '下一步：依上列項目對照 PDF 手冊補資料，不要自行推測數值' : '下一步：無');
process.exit(failed ? 1 : 0);
