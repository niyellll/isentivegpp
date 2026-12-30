import {test} from 'node:test';
import assert from 'node:assert/strict';
import Excel from 'exceljs';
import {simulate,template,parseBook} from '../src/raw.mjs';
import {buildReport} from '../src/report.mjs';
test('seven branches share one SBY-BUN detail, keep sales and SPV separate',async()=>{
 const p='2027-01',sheets=template(p,true);
 for(const s of sheets){
  if(!s.headers.includes('Cabang'))continue;
  const col=s.headers.indexOf('Cabang');
  s.rows=Array.from({length:7},(_,i)=>s.rows.map(row=>{const copy=row.slice();copy[col]='0'+(i+1)+'0';const sid=s.headers.findIndex(x=>['ID Sales','salesid','kode_sales','slsid'].includes(x));if(sid>=0)copy[sid]='SR'+i+copy[sid];return copy})).flat();
 }
 const demo=parseBook('demo.xlsx',sheets.map(s=>[s.name,[s.headers,...s.rows]]));
 const data=simulate([demo],p);
 const w=buildReport(new Excel.Workbook(),data,p);
 const read=new Excel.Workbook();
 await read.xlsx.load(await w.xlsx.writeBuffer());
 assert.equal(read.getWorksheet('Ringkasan').getCell('D12').result,5950000000);
 assert.equal(read.getWorksheet('Ringkasan').getCell('E12').result,6300000);
 assert.equal(read.getWorksheet('RINCIAN SBY-BUN JAN').rowCount,12);
 assert.equal(read.getWorksheet('BUNTARAN JAN').getCell('A1').text.includes('Buntaran'),true);
 assert.equal(read.worksheets.filter(s=>s.name.startsWith('RINCIAN ')).length,6);
});
