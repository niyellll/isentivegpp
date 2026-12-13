export const fields = {
  actual: ['period', 'branch', 'company', 'supervisor', 'metric', 'actual', 'sales', 'channel'],
  target: ['period', 'branch', 'company', 'supervisor', 'metric', 'target', 'sales', 'channel'],
  rules: ['metric', 'min_achievement', 'weight', 'base_payout', 'multiplier', 'channel'],
};

export const labels = {
  sales: 'ID sales (opsional)', channel: 'Kanal (opsional)',
  period: 'Periode (YYYY-MM)', branch: 'Kode cabang', company: 'Kode PT',
  supervisor: 'ID supervisor', metric: 'Indikator', actual: 'Realisasi',
  target: 'Target SPV', min_achievement: 'Ambang pencapaian (rasio)',
  weight: 'Bobot (rasio)', base_payout: 'Dasar insentif (Rp)', multiplier: 'Pengali pencairan',
};

export const aliases = {
  sales: ['id sales', 'kode sales', 'salesman'], channel: ['kanal', 'kategori', 'jenis sales'],
  period: ['periode', 'bulan'], branch: ['cabang', 'kode cabang', 'kd cabang'],
  company: ['pt', 'perusahaan', 'kode pt'], supervisor: ['spv', 'id spv', 'kode spv', 'supervisor id'],
  metric: ['indikator', 'kpi', 'komponen'], actual: ['realisasi', 'aktual'],
  target: ['target spv'], min_achievement: ['ambang', 'minimum'],
  weight: ['bobot'], base_payout: ['dasar insentif', 'nominal dasar'],
  multiplier: ['pengali', 'pengali pencairan'],
};

const code = value => String(value ?? '').trim().toUpperCase();
const branchCode = value => {
  const text = code(value);
  return /^\d{1,3}$/.test(text) ? text.padStart(3, '0') : text;
};
const periodCode = value => value instanceof Date
  ? value.toISOString().slice(0, 7)
  : String(value ?? '').trim();

export function number(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  if (typeof value !== 'string') return NaN;
  const text = value.trim();
  if (/^[+-]?\d+(?:[.,]\d+)?%$/.test(text)) return Number(text.slice(0, -1).replace(',', '.')) / 100;
  if (/^[+-]?\d{1,3}(?:\.\d{3})+,\d+$/.test(text)) return Number(text.replaceAll('.', '').replace(',', '.'));
  if (/^[+-]?\d+(?:[.,]\d+)?$/.test(text)) return Number(text.replace(',', '.'));
  return NaN;
}

export const indicators = ['OMZET', 'AO', 'VISIT', 'FP', 'SL', 'SCO'];
const metricCode = value => code(value) === 'OMSET' ? 'OMZET' : code(value);

export function calculate(imports, period) {
  const actual = new Map();
  const targets = new Map();
  const rules = new Map();
  const issues = [];
  const detail = [];
  const performance = [];
  // A team target must be applied once, even when transactions identify individual salespeople.
  const salesTargets = new Set();
  for (const dataset of imports) {
    if (dataset.kind !== 'target') continue;
    for (const row of dataset.rows) {
      if (periodCode(row.period) === period && code(row.sales)) {
        salesTargets.add(JSON.stringify([branchCode(row.branch), code(row.company), code(row.supervisor), metricCode(row.metric), code(row.channel)]));
      }
    }
  }

  for (const dataset of imports) {
    for (const row of dataset.rows) {
      const location = dataset.file + ' / ' + dataset.sheet + ' / ' + row.line;
      const issue = (message) => issues.push({ location, message });
      const metric = metricCode(row.metric);
      const channel = code(row.channel);
      const ruleKey = JSON.stringify([metric, channel]);
      if (!metric) {
        issue('Indikator kosong.');
        continue;
      }
      if (dataset.kind === 'rules') {
        const [threshold, weight, base, multiplier] = fields.rules.slice(1, 5).map(key => number(row[key]));
        if (![threshold, weight, base, multiplier].every(value => Number.isFinite(value) && value >= 0) || weight > 1) {
          issue('Ambang, bobot, dasar atau pengali tidak valid. Bobot harus dalam rentang 0–1.');
          continue;
        }
        const list = rules.get(ruleKey) ?? [];
        if (list.some(rule => rule.threshold === threshold)) {
          issue('Ambang ganda untuk indikator ' + metric + '.');
          continue;
        }
        list.push({ threshold, weight, base, multiplier, location });
        rules.set(ruleKey, list);
        continue;
      }

      const rowPeriod = periodCode(row.period);
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(rowPeriod)) {
        issue('Periode wajib YYYY-MM atau tanggal Excel.');
        continue;
      }
      if (rowPeriod !== period) continue;
      const group = [branchCode(row.branch), code(row.company), code(row.supervisor), metric];
      const value = number(row[dataset.kind]);
      if (group.some(item => !item) || !Number.isFinite(value) || (dataset.kind === 'target' && value <= 0)) {
        issue('Kode cabang, PT, SPV, atau nilai ' + labels[dataset.kind].toLowerCase() + ' tidak valid.');
        continue;
      }
      group.push(channel);
      const bySales = salesTargets.has(JSON.stringify(group));
      if (bySales && !code(row.sales)) {
        issue('Target per sales tersedia. ID sales wajib diisi untuk ' + metric + '.');
        continue;
      }
      group.push(bySales ? code(row.sales) : '');
      const key = JSON.stringify(group);
      if (dataset.kind === 'target') {
        if (targets.has(key)) issue('Target ganda untuk ' + group.join(' / ') + '.');
        else targets.set(key, { value, location });
      } else {
        const entry = actual.get(key) ?? { value: 0, sources: { SQL: 0, ATENA: 0 }, locations: [] };
        entry.value += value;
        entry.sources[dataset.source] += value;
        entry.locations.push(location);
        actual.set(key, entry);
      }
    }
  }

  for (const list of rules.values()) list.sort((a, b) => b.threshold - a.threshold);
  for (const key of new Set([...actual.keys(), ...targets.keys()])) {
    const [branch, company, supervisor, metric, channel, sales] = JSON.parse(key);
    const entry = actual.get(key);
    const target = targets.get(key);
    const tiers = rules.get(JSON.stringify([metric, channel])) ?? rules.get(JSON.stringify([metric, '']));
    const location = [branch, company, supervisor, metric, channel, sales].filter(Boolean).join(' / ');
    const achievement = entry && target ? entry.value / target.value : undefined;
    performance.push({ branch, company, supervisor, channel, sales, metric, target: target?.value,
      actual: entry?.value, achievement: Number.isFinite(achievement) ? achievement : undefined });
    if (!entry || !target || !tiers) {
      const missing = [!entry && 'realisasi', !target && 'target SPV', !tiers && 'bobot/skema'].filter(Boolean);
      issues.push({ location, message: 'Belum ada ' + missing.join(', ') + '.' });
      continue;
    }

    const tier = tiers.find(rule => achievement >= rule.threshold);
    const payout = tier ? Math.round(tier.base * tier.weight * tier.multiplier) : 0;
    if (![achievement, payout].every(Number.isFinite) || !Number.isSafeInteger(payout)) {
      issues.push({ location, message: 'Nilai perhitungan di luar rentang.' });
      continue;
    }
    detail.push({
      branch, company, supervisor, metric, sales, channel, sql: entry.sources.SQL, atena: entry.sources.ATENA, actual: entry.value,
      target: target.value, achievement, threshold: tier?.threshold, weight: tier?.weight,
      base: tier?.base, multiplier: tier?.multiplier, payout, references: entry.locations,
      targetReference: target.location, ruleReference: tier?.location,
    });
  }

  const summary = new Map();
  for (const row of detail) {
    const { branch, company, supervisor } = row;
    const key = JSON.stringify([branch, company, supervisor]);
    const group = summary.get(key) ?? { branch, company, supervisor, metrics: 0, payout: 0 };
    group.metrics++;
    group.payout += row.payout;
    summary.set(key, group);
  }
  return { performance, detail, summary: [...summary.values()], issues };
}
