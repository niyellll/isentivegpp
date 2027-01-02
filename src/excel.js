import {addDivisionList} from './divisions.mjs';
import { indicators } from './engine.mjs';
import { fields } from './engine.mjs';

export function cellValue(cell) {
  const value = cell.value;
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    if ('formula' in value || 'sharedFormula' in value) return typeof value.result === 'object' && !(value.result instanceof Date) ? undefined : value.result;
    if ('richText' in value) return value.richText.map(span => span.text).join('');
    if ('hyperlink' in value) return value.text;
    return undefined;
  }
  return value ?? undefined;
}

export async function readWorkbook(file) {
  const { default: ExcelJS } = await import('exceljs/dist/exceljs.min.js');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  return workbook;
}

export async function saveWorkbook(filename, sheets, books=[]) {
  const { default: ExcelJS } = await import('exceljs/dist/exceljs.min.js');
  const workbook = new ExcelJS.Workbook();
  for (const { name, headers, rows, widths, formats = {} } of sheets) {
    const sheet = workbook.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
    const simpleFP=name==='Fokus Produk'&&headers[3]==='Principal';
    const visible=values=>simpleFP?values.filter((_,i)=>i!==3):values;
    sheet.columns = visible(headers).map((header, i) => ({ header, width: widths?.[i] ?? Math.max(header.length + 4, 18) }));
    sheet.addRows(simpleFP?rows.map(visible):rows);
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF153B37' } };
    sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: visible(headers).length } };
    for (const [column, format] of Object.entries(formats)) sheet.getColumn(Number(column)-(simpleFP&&Number(column)>4?1:0)).numFmt = format;
  }
  addDivisionList(workbook,sheets,books);
  return sendWorkbook(filename, workbook);
}

export async function sendWorkbook(filename, workbook) {
  const blob = new Blob([await workbook.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTemplate(period) {
  const sql = [], atena = [], targets = [], rules = [];
  function example(rows, branch, spv, sales, channel, metrics) {
    for (const [metric, actual, target, threshold, weight] of metrics) {
      const key = [period, branch, 'DEMO', spv, metric];
      rows.push([...key, actual, sales, channel]);
      targets.push([...key, target, sales, channel]);
      rules.push([metric, threshold, weight, 500000, 1, channel]);
    }
  }
  if (period) {
    example(sql, '010', 'SPV01', '0012', 'GT', [
      ['OMZET', 525000000, 500000000, 1, .7],
      ['AO', 85, 100, .8, .2],
      ['FP', 90, 100, 1, .1],
      ['VISIT', 88, 100, .8, 0],
    ]);
    example(atena, '020', 'SPV02', '0024', 'MT', [
      ['OMZET', 350000000, 350000000, 1, .5],
      ['AO', 97, 100, .95, .2],
      ['FP', 120, 120, 1, .2],
      ['SL', 92, 100, .9, .1],
    ]);
  }
  const formats = {2:'@', 6:'#,##0', 7:'@'};
  const guide = period ? [
    ['Simulasi ' + period, 'Data fiktif. Bobot dan nominal hanya untuk latihan. Jangan gunakan untuk pembayaran.'],
    ['1. Pilih periode', 'Gunakan periode ' + period + ' di aplikasi. Mulai dengan daftar impor kosong.'],
    ['2. Tambahkan data', 'Pilih file sekali. Empat sheet data akan dimuat otomatis.'],
    ['3. Hitung simulasi', 'Hasil contoh dengan mesin saat ini adalah SPV01 Rp450.000 dan SPV02 Rp500.000.'],
    ['4. Data asli', 'Gunakan template kosong untuk data asli agar contoh tidak ikut terhitung.'],
    ['Kode', 'Simpan branch dan sales sebagai teks agar nol di depan tetap ada.'],
    ['OMZET', 'Penjualan bersih dalam rupiah setelah dikurangi retur.'],
    ['AO', 'Jumlah outlet aktif dibandingkan dengan target outlet.'],
    ['FP', 'Jumlah produk fokus terjual dan target dalam satuan yang sama.'],
    ['VISIT', 'Kunjungan aktual dibandingkan dengan rencana. Bobot contoh nol untuk pemantauan.'],
    ['SL', 'Contoh MT mencatat 92 pesanan terpenuhi dari 100 pesanan.'],
    ['Bobot', 'Jika ambang tercapai, simulasi menghitung base_payout × weight × multiplier per KPI.'],
  ] : indicators.map(metric => [metric, 'Isi satu baris per indikator. Samakan satuan target dan realisasi.']);
  return saveWorkbook(period ? 'Contoh_Insentif_GPP_' + period + '.xlsx' : 'Template Insentif GPP.xlsx', [
    { name: 'Realisasi SQL', headers: fields.actual, rows: sql, formats },
    { name: 'Realisasi ATENA', headers: fields.actual, rows: atena, formats },
    { name: 'Target SPV', headers: fields.target, rows: targets, formats },
    { name: 'Bobot', headers: fields.rules, rows: rules, formats: {2:'0%',3:'0%',4:'#,##0',5:'0%'} },
    { name: 'Panduan KPI', headers: ['Topik', 'Petunjuk'], rows: guide, widths: [26, 108] },
  ]);
}
