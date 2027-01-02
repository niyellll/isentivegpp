import {test} from 'node:test';
import assert from 'node:assert/strict';
import Excel from 'exceljs';
import {branchTemplate} from '../src/branches.mjs';
import {addDivisionList,divisionOptions} from '../src/divisions.mjs';
test('only invoice labels populate division choices, including drafts',()=>{
 const sheets=['Target Sales','Target SPV','SQL 060 GPP RETUR','ATENA 060 AO','SQL 060 BBM OMSET','ATENA 060 OMSET'].map((name,i)=>({name,headers:['Divisi'],rows:[[i<4?'EXCLUDE':' Product  A ']]}));
 const books=[{out:[{type:'INVOICE',div:'B'},{type:'RETUR',div:'C'}]}];
 assert.deepEqual(divisionOptions(sheets,books),['PRODUCT A','B']);
 const book=new Excel.Workbook();
 book.addWorksheet('Target Sales').addRow(['Divisi']);
 addDivisionList(book,sheets.slice(0,2),books);
 assert.equal(book.getWorksheet('Daftar Divisi').getCell('A2').value,'B');
});
test('dropdown uses actual invoice columns, including blank templates',async()=>{
 const sheets=branchTemplate('2026-11',false,['060']);
 const book=new Excel.Workbook();
 for(const s of sheets)book.addWorksheet(s.name).addRow(s.headers);
 addDivisionList(book,sheets);
 const read=new Excel.Workbook();
 await read.xlsx.load(await book.xlsx.writeBuffer());
 const sheet=read.getWorksheet('Target Sales');
 for(const cell of ['H2','H5000'])assert.match(sheet.getCell(cell).dataValidation.formulae[0],/DaftarDivisi/);
 assert.equal(sheet.getCell('G2').dataValidation,undefined);
 const list=read.getWorksheet('Daftar Divisi');
 assert.match(list.getCell('D2').formula,/BBM OMSET'!\$G/);
 assert.match(list.getCell('G2').formula,/ATENA 060 OMSET'!\$H/);
 assert.equal(read.definedNames.getRanges('DaftarDivisi').ranges.length,1);
});
