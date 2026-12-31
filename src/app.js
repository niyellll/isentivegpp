import './style.css';
import { fields, labels, aliases, calculate } from './engine.mjs';
import { cellValue, readWorkbook, saveWorkbook } from './excel.js';

const $ = id => document.getElementById(id);
const format = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
const percentage = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 2 });
const rupiah = value => 'Rp ' + format.format(value);
const normalized = value => String(value ?? '').toLowerCase().trim().replace(/[\s_]+/g, ' ');
const imports = [];
let opened;
let report;
let currentFile;
let refreshPanel;

function notify(error) {
  $('import-error').hidden = !error;
  $('import-error').textContent = error ?? '';
}

function selectedKind() {
  return $('kind').value.split(':');
}

function showColumns() {
  const [kind] = selectedKind();
  const sheet = opened?.getWorksheet(Number($('sheet').value));
  const rowNumber = $('header-row').valueAsNumber;
  const container = $('columns');
  container.replaceChildren();
  if (!sheet || !Number.isInteger(rowNumber) || rowNumber < 1 || rowNumber > sheet.rowCount) return;
  const columns = [];
  sheet.getRow(rowNumber).eachCell((cell, index) => {
    const value = cellValue(cell);
    if (value !== undefined && String(value).trim()) columns.push({ index, value, address: cell.address });
  });
  for (const field of fields[kind]) {
    const label = document.createElement('label');
    label.textContent = labels[field];
    const select = document.createElement('select');
    select.name = field;
    select.required = !['sales', 'channel'].includes(field);
    select.add(new Option('Pilih kolom', ''));
    const known = [field, labels[field], ...(aliases[field] ?? [])].map(normalized);
    for (const { index, value, address } of columns) select.add(new Option(address + ' · ' + value, index));
    const match = columns.filter(column => known.includes(normalized(column.value)));
    if (match.length === 1) select.value = match[0].index;
    label.append(select);
    container.append(label);
  }
}

function readRows(sheet, header, mapping) {
  const rows = [];
  sheet.eachRow((row, line) => {
    if (line <= header) return;
    const values = Object.fromEntries(mapping.map(([field, index]) => {
      const cell = row.getCell(index);
      const value = cellValue(cell);
      const isCode = ['branch', 'company', 'supervisor', 'sales'].includes(field);
      const text = isCode && typeof value === 'number' && /^0+$/.test(cell.numFmt) ? String(value).padStart(cell.numFmt.length, '0') : value;
      return [field, text];
    }));
    if (Object.values(values).some(value => value != null && String(value).trim())) rows.push({ line, ...values });
  });
  return rows;
}

const templateSheets = new Map([
  ['realisasi sql', ['actual', 'SQL']], ['realisasi atena', ['actual', 'ATENA']],
  ['target spv', ['target']], ['bobot', ['rules']],
]);

function importTemplate(workbook, file) {
  const batch = [];
  for (const sheet of workbook.worksheets) {
    const name = normalized(sheet.name);
    if (name === 'panduan kpi' || sheet.actualRowCount < 2) continue;
    if (!templateSheets.has(name)) return false;
    const [kind, source] = templateSheets.get(name);
    const columns = [];
    sheet.getRow(1).eachCell((cell, index) => {
      columns.push([normalized(cellValue(cell)), index]);
    });
    const mapping = fields[kind].map(field => [field, columns.find(([key]) => key === normalized(field))?.[1]]);
    if (mapping.some(([, index]) => !index) || columns.length !== mapping.length) return false;
    const rows = readRows(sheet, 1, mapping);
    if (!rows.length) continue;
    if ([...imports, ...batch].some(item => item.kind === kind && item.source === source)) {
      notify(sheet.name + ' sudah dimuat. Hapus data lama sebelum mengganti, atau tambahkan data berbeda secara manual.');
      return true;
    }
    batch.push({ kind, source, file: file.name, sheet: sheet.name, rows });
  }
  if (!batch.length) return false;
  if (!imports.length) {
    const periods = new Set(batch.flatMap(item => item.kind === 'rules' ? [] : item.rows.map(row => String(row.period).trim())));
    const [period] = periods;
    if (periods.size === 1 && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(period)) $('period').value = period;
  }
  imports.push(...batch);
  renderSources();
  return true;
}

async function importKpi(file) {
  const workbook = await readWorkbook(file);
  if (!workbook.worksheets.length) throw Error('File kosong.');
  opened = workbook;
  currentFile = file;
  $('sheet').replaceChildren(...opened.worksheets.map(sheet => new Option(sheet.name, sheet.id)));
  $('header-row').value = 1;
  showColumns();
  $('mapping').hidden = false;
  const auto = importTemplate(workbook, file);
  $('manual').hidden = auto;
  $('manual').open = !auto;
  if (!auto) notify('Periksa kolom sebelum menambahkan data.');
}

for (const id of ['kind', 'sheet', 'header-row']) $(id).addEventListener(id === 'header-row' ? 'input' : 'change', showColumns);

$('mapping').addEventListener('submit', event => {
  event.preventDefault();
  const [kind, source] = selectedKind();
  const workbook = currentFile;
  const sheet = opened?.getWorksheet(Number($('sheet').value));
  const header = $('header-row').valueAsNumber;
  if (!sheet || !Number.isInteger(header) || header < 1 || header >= sheet.rowCount) {
    notify('Pilih baris judul yang diikuti baris data.');
    return;
  }
  const form = new FormData(event.target);
  const mapping = fields[kind].map(field => [field, Number(form.get(field))]).filter(([, index]) => index);
  const indices = mapping.map(([, index]) => index);
  if (indices.includes(0) || new Set(indices).size !== indices.length) {
    notify('Pilih satu kolom berbeda untuk setiap kolom wajib.');
    return;
  }
  if (imports.some(item => item.file === workbook.name && item.sheet === sheet.name)) {
    notify('Sheet ini sudah dimuat untuk jenis data tersebut.');
    return;
  }
  const rows = readRows(sheet, header, mapping);
  if (!rows.length) {
    notify('Tidak ada data pada kolom yang dipilih.');
    return;
  }
  imports.push({ kind, source, file: workbook.name, sheet: sheet.name, rows });
  notify();
  renderSources();
});

function invalidate() {
  report = undefined;
  $('results').hidden = true;
  $('report-empty').hidden = false;
}

function renderSources() {
  invalidate();
  const list = $('sources');
  list.replaceChildren();

  imports.forEach((item, index) => {
    const row = document.createElement('li');
    const caption = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = item.source ?? (item.kind === 'target' ? 'Target SPV' : 'Bobot & skema');
    const meta = document.createElement('small');
    meta.textContent = format.format(item.rows.length) + ' baris';
    meta.title = item.file + ' / ' + item.sheet;
    if (new Set(imports.map(entry => entry.file)).size > 1) meta.textContent += ' · ' + item.file;
    caption.append(title, meta);
    const remove = Object.assign(document.createElement('button'), { textContent: 'Hapus', type: 'button' });
    remove.setAttribute('aria-label', 'Hapus ' + title.textContent + ' ' + item.file + ' ' + item.sheet);
    remove.addEventListener('click', () => {
      imports.splice(index, 1);
      renderSources();
    });
    row.append(caption, remove);
    list.append(row);
  });
  list.hidden = imports.length === 0;
  if (!imports.length) {
    $('manual').hidden = true;
    opened = undefined;
    currentFile = undefined;
    notify();
  }
  refreshPanel?.();
}

const kpiHeaders = ['Cabang', 'PT', 'ID SPV', 'ID Sales', 'Kanal', 'Indikator', 'Target', 'Realisasi', 'Pencapaian (%)'];
const kpiRow = r => [r.branch, r.company, r.supervisor, r.sales || 'Tim SPV', r.channel || '—', r.metric, r.target, r.actual, r.achievement];
const summaryHeaders = ['Cabang', 'PT', 'ID SPV', 'Jumlah baris KPI', 'Insentif simulasi (Rp)'];
const detailHeaders = ['Cabang', 'PT', 'ID SPV', 'Indikator', 'SQL', 'Atena', 'Realisasi', 'Target SPV', 'Pencapaian', 'Ambang', 'Bobot', 'Dasar (Rp)', 'Pengali', 'Insentif simulasi (Rp)', 'ID Sales', 'Kanal'];
const issueHeaders = ['Lokasi', 'Validasi'];
const summaryRow = row => [row.branch, row.company, row.supervisor, row.metrics, row.payout];
const detailRow = row => [row.branch, row.company, row.supervisor, row.metric, row.sql, row.atena, row.actual, row.target, row.achievement, row.threshold, row.weight, row.base, row.multiplier, row.payout, row.sales, row.channel];
const issueRow = row => [row.location, row.message];

function renderTable(id, headers, rows, percentColumns = []) {
  const host = $(id);
  host.replaceChildren();
  if (!rows.length) {
    host.textContent = id === 'issues' ? 'Tidak ada masalah pada data yang diimpor.' : 'Tidak ada hasil untuk periode ini.';
    return;
  }
  const scroll = document.createElement('div');
  scroll.className = 'table-scroll';
  scroll.tabIndex = 0;
  scroll.setAttribute('aria-label', id === 'performance' ? 'Pencapaian KPI' : id === 'detail' ? 'Rincian indikator' : id === 'summary' ? 'Rekap supervisor' : 'Validasi data');
  const table = document.createElement('table');
  const heading = table.createTHead().insertRow();
  for (const text of headers) heading.append(Object.assign(document.createElement('th'), { textContent: text, scope: 'col' }));
  const body = table.createTBody();
  for (const values of rows.slice(0, 100)) {
    const row = body.insertRow();
    values.forEach((value, index) => {
      row.insertCell().textContent = typeof value === 'number'
        ? (percentColumns.includes(index) ? percentage.format(value) : format.format(value))
        : value ?? '—';
    });
  }
  scroll.append(table);
  host.append(scroll);
  if (rows.length > 100) host.append(Object.assign(document.createElement('p'), { textContent: 'Menampilkan 100 dari ' + format.format(rows.length) + ' baris. Excel memuat semua baris.' }));
}

$('period').addEventListener('input', invalidate);
function runKpi(){
  if (!$('period').reportValidity()) return;
  report = calculate(imports, $('period').value);
  const { detail, summary, issues } = report;
  $('results').hidden = false;
  $('report-empty').hidden = true;
  $('report-status').textContent = issues.length ? 'Hasil parsial. Periksa validasi data sebelum menggunakan laporan.' : 'Periode ' + $('period').value + ' · hasil simulasi';
  const stats = $('stats');
  stats.replaceChildren();
  for (const [title, value] of [
    ['Total insentif simulasi', summary.length ? rupiah(summary.reduce((sum, row) => sum + row.payout, 0)) : '—'],
    ['Grup SPV', format.format(new Set(report.performance.map(r => JSON.stringify([r.branch, r.company, r.supervisor]))).size)], ['Validasi', format.format(issues.length)],
  ]) {
    const item = document.createElement('div');
    item.append(Object.assign(document.createElement('small'), { textContent: title }), Object.assign(document.createElement('strong'), { textContent: value }));
    stats.append(item);
  }
  renderTable('performance', kpiHeaders, report.performance.map(kpiRow), [8]);
  renderTable('summary', summaryHeaders, summary.map(summaryRow));
  renderTable('detail', detailHeaders, detail.map(detailRow), [8, 9, 10]);
  renderTable('issues', issueHeaders, issues.map(issueRow));
  if (location.hash !== '#laporan') history.pushState(null, '', '#laporan');
  updateNavigation();
  $('laporan').scrollIntoView({ block: 'start' });
}

async function download(button, action) {
  button.disabled = true;
  notify();
  try {
    await action();
  } catch {
    notify('Unduhan Excel gagal dibuat.');
    $('import-error').scrollIntoView({ block: 'center' });
  } finally {
    button.disabled = false;
  }
}

$('export').addEventListener('click', () => {
  if (!report) return;
  const period = $('period').value;
  const { summary, detail, issues } = report;
  download($('export'), () => saveWorkbook('Simulasi Insentif GPP ' + period + '.xlsx', [
    { name: 'Info', headers: ['Keterangan', 'Nilai'], rows: [
      ['Periode', period], ['Status', issues.length ? 'Simulasi parsial' : 'Simulasi'],
      ['Rumus', 'Dasar × bobot × pengali pada ambang tertinggi yang terpenuhi'],
      ['Validasi', issues.length], ['Penggunaan', 'Perlu verifikasi terhadap skema resmi GPP sebelum pembayaran'],
    ] },
    { name: 'Pencapaian KPI', headers: kpiHeaders, rows: report.performance.map(kpiRow),
      formats: { 7: '#,##0.00', 8: '#,##0.00', 9: '0.00%' } },
    { name: 'Rekap SPV', headers: summaryHeaders, rows: summary.map(summaryRow), formats: { 5: '#,##0' } },
    { name: 'Rincian KPI', headers: detailHeaders, rows: detail.map(detailRow), formats: { 9: '0.00%', 10: '0.00%', 11: '0.00%', 14: '#,##0' } },
    { name: 'Validasi', headers: issueHeaders, rows: issues.map(issueRow) },
    { name: 'Jejak Sumber', headers: ['Cabang', 'PT', 'ID SPV', 'Indikator', 'ID Sales', 'Kanal', 'Jenis', 'File / sheet / baris'],
      rows: detail.flatMap(row => {
        const key = [row.branch, row.company, row.supervisor, row.metric, row.sales, row.channel];
        const refs = row.references.map(reference => [...key, 'Realisasi', reference]);
        refs.push([...key, 'Target', row.targetReference]);
        if (row.ruleReference) refs.push([...key, 'Bobot', row.ruleReference]);
        return refs;
      }) },
  ]));
});

function updateNavigation() {
  const current = location.hash || '#dashboard';
  for (const link of document.querySelectorAll('.nav-inner a')) {
    if (link.hash === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

window.addEventListener('hashchange', updateNavigation);
import { setupRaw } from './panel.js';
refreshPanel = setupRaw(renderTable, download, { imports, importKpi, runKpi, invalidate });
updateNavigation();
renderSources();
