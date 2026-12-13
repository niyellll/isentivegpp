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

export async function saveWorkbook(filename, sheets) {
  const { default: ExcelJS } = await import('exceljs/dist/exceljs.min.js');
  const workbook = new ExcelJS.Workbook();
  for (const { name, headers, rows, formats = {} } of sheets) {
    const sheet = workbook.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
    sheet.columns = headers.map(header => ({ header, width: Math.max(header.length + 4, 18) }));
    sheet.addRows(rows);
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF153B37' } };
    sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } };
    for (const [column, format] of Object.entries(formats)) sheet.getColumn(Number(column)).numFmt = format;
  }
  const blob = new Blob([await workbook.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTemplate() {
  return saveWorkbook('Template Insentif GPP.xlsx', [
    { name: 'Realisasi SQL', headers: fields.actual, rows: [] },
    { name: 'Realisasi ATENA', headers: fields.actual, rows: [] },
    { name: 'Target SPV', headers: fields.target, rows: [] },
    { name: 'Bobot', headers: fields.rules, rows: [] },
    { name: 'Panduan KPI', headers: ['Indikator', 'Petunjuk'], rows: indicators.map(metric => [metric, 'Isi satu baris per indikator. Samakan satuan target dan realisasi.']) },
  ]);
}
