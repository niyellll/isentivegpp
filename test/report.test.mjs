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
 assert.equal(read.getWorksheet('Ringkasan').getCell('D11').result,5950000000);
 assert.equal(read.getWorksheet('Ringkasan').getCell('E11').result,6300000);
 assert.equal(read.getWorksheet('RINCIAN SBY-BUN JAN').rowCount,12);
 assert.ok(read.getWorksheet('KENJERAN-BUNTARAN JAN'));
 assert.equal(read.getWorksheet('BUNTARAN JAN'),undefined);
 assert.equal(read.getWorksheet('KENJERAN-BUNTARAN JAN').getColumn(1).values.filter(v=>typeof v==='string'&&v.includes(' / SP01')).length,2);
 assert.equal(read.worksheets.filter(s=>s.name.startsWith('RINCIAN ')).length,6);
});

import {nativeWorkbook,prefill} from '../src/native.mjs';
test('raw SQL and Atena headers, second Subtotal and draft targets',()=>{
 const p='2027-01';
 const book=parseBook('contoh.xlsx',nativeWorkbook(p,true).map(x=>[x.name,[x.headers,...x.rows]]));
 const report=simulate([book],p);
 assert.equal(report[3].rows.length,0);
 assert.equal(report[1].rows[1][18],.92);
 assert.equal(report[6].rows[0][8],20);
 const draft=prefill([book],p);
 assert.equal(draft[0].rows.length,2);
 assert.equal(draft[0].rows[0][2],'0012');
 assert.equal(draft[0].rows[0][4],'SP01');
 assert.equal(draft[0].rows[0][8],undefined);
});
test('automatic minimum gaps and withheld simulation',()=>{
 const p='2027-01';
 const book=parseBook('contoh.xlsx',nativeWorkbook(p,true).map(x=>[x.name,[x.headers,...x.rows]]));
 book.out.find(x=>x.type==='AO').val=72;
 book.out.find(x=>x.type==='VISIT').val=76;
 const result=simulate([book],p);
 assert.deepEqual(result[6].rows[0].slice(5,9),[0,8,4,20]);
 assert.equal(result[0].rows[0][10],0);
});

import {branchTemplate} from '../src/branches.mjs';
test('all seven locations include the November source groups and six data types',()=>{
 const p='2027-01';
 const sheets=branchTemplate(p,true);
 const b=parseBook('demo.xlsx',sheets.map(s=>[s.name,[s.headers,...s.rows]]));
 for(const t of ['INVOICE','RETUR','AO','FP','SL','VISIT'])assert.equal(b.seen.filter(x=>x===t).length,26);
 const r=simulate([b],p);
 assert.deepEqual(r[3].rows,[]);
 assert.equal(r[0].rows.length,78);
 assert.equal(r[2].rows.length,104);
 assert.equal(new Set(r[0].rows.map(x=>x[1])).size,7);
 assert.equal(branchTemplate(p,false).filter(s=>s.type).some(s=>s.rows.length),false);
});

test('single branch exports remain readable with missing supervisor metrics and omitted unit column',async()=>{
 const p='2027-01';
 const sheets=branchTemplate(p,true,'040');
 const fp=sheets.find(s=>s.name==='Fokus Produk');
 fp.headers=fp.headers.slice(0,-1);
 fp.rows=fp.rows.map(r=>r.slice(0,-1));
 const bosses=sheets.find(s=>s.name==='Target SPV');
 bosses.rows=bosses.rows.map(r=>r.slice(0,5));
 const b=parseBook('local.xlsx',sheets.map(s=>[s.name,[s.headers,...s.rows]]));
 const partial=simulate([b],p);
 assert.ok(partial[0].rows.length);
 assert.ok(partial[0].rows.every(r=>r[1]==='040'&&r[10]===null));
 const r=simulate([b],p,'QTY');
 assert.ok(r[0].rows.some(x=>x[10]>0));
 assert.ok(r[0].rows.filter(x=>x[0]==='SPV').every(x=>x[10]===null));
 const w=buildReport(new Excel.Workbook(),r,p);
 w.eachSheet(s=>s.eachRow(row=>row.eachCell(c=>{
  if(typeof c.value==='number')assert.ok(Number.isFinite(c.value));
 })));
 const read=new Excel.Workbook();
 await read.xlsx.load(await w.xlsx.writeBuffer());
 assert.ok(read.getWorksheet('LAMONGAN JAN'));
 assert.equal(read.getWorksheet('KENJERAN JAN'),undefined);
});

test('templates and simulation preserve each selection of 1–7 branches',()=>{
 const p='2027-01';
 const codes=['070','010','060','020','050','030','040'];
 for(let n=1;n<=7;n++){
  const selected=codes.slice(0,n).sort();
  for(const [demo,targetOnly] of [[true,false],[false,false],[false,true]]){
   const sheets=branchTemplate(p,demo,selected,targetOnly);
   assert.deepEqual(sheets[0].rows.map(row=>row[0]),selected);
   const sources=sheets.filter(s=>s.type);
   assert.equal(sources.length,targetOnly?0:12+24*(n-1));
   if(!demo)continue;
   const book=parseBook('contoh.xlsx',sheets.map(s=>[s.name,[s.headers,...s.rows]]));
   const result=simulate([book],p);
   assert.deepEqual(result[3].rows,[]);
   assert.deepEqual([...new Set(result[0].rows.map(row=>row[1]))].sort(),selected);
  }
 }
});

test('Soft Heaven targets and legacy spelling are isolated from standard payouts',async()=>{
 const p='2027-01';
 const sh=branchTemplate(p,false,['010'],true);
 const inputs=template(p,true);
 assert.ok(!sh.concat(inputs).some(s=>s.name==='Padanan'));
 for(const sheet of sh.slice(1,4)){
  const regular=inputs.find(s=>s.name===sheet.name.replace('Soft Heaven - ',''));
  sheet.rows=regular.rows.splice(0,sheet.name.endsWith('Fokus Produk')?2:1);
 }
 const parse=sheets=>parseBook('input.xlsx',sheets.map(s=>[s.name,[s.headers,...s.rows]]));
 const r=simulate([parse(inputs),parse(sh)],p);
 assert.deepEqual(r[8].rows.map(row=>row[5]),[500000000,500000000,500000000,null]);
 assert.equal(r[0].rows.length,2);
 assert.ok(r[5].rows.every(row=>row[2]!=='0012'&&row[2]!=='SP01'));
 const w=buildReport(new Excel.Workbook(),r,p);
 assert.ok(w.getWorksheet('SOFT HEAVEN JAN'));
 const old=template(p,true);
 for(const s of old)for(const row of s.rows)for(let i=0;i<row.length;i++)if(row[i]==='ALFA')row[i]='SOPHAVEN';
 assert.equal(simulate([parse(old)],p)[8].rows.length,4);
});

import {softRate,softTemplate} from '../src/soft.mjs';
test('November Soft Heaven branch totals use full precision including both supervisors',async()=>{
 const p='2026-11',s=softTemplate(p,[])[0];
 const data=[
 ['010',7009978,0,5],['070',8812990,467985,19],['010',28781128.69,0,15],
 ['020',10748944.1,19360,21],['020',1077150,0,3],['020',3841580,0,13],
 ['050',5484382.25,1647822.25,19],['050',22150122,176400,40],
 ['060',3722810,72250,11],['060',9930252.5,117450,33]];
 const rows=data.map(([c,g,r,a],i)=>[c,'S'+i,'Agent '+i,i===0?'GT':'',g,r,a]);
 const book=parseBook('nov.xlsx',[[s.name,[s.headers,...rows]]]);
 const result=simulate([book],p);
 assert.deepEqual(result[3].rows,[]);
 const expected={Surabaya:734178,Gresik:234089,Jombang:433945,Malang:225510};
 const totals=result[8].rows.filter(r=>r[14]==='Total tersedia');
 assert.deepEqual(Object.fromEntries(totals.map(r=>[r[0],Math.round(r[13])])),expected);
 const w=buildReport(new Excel.Workbook(),result,p);
 const read=new Excel.Workbook();
 await read.xlsx.load(await w.xlsx.writeBuffer());
 assert.ok(read.getWorksheet('SOFT HEAVEN NOV'));
 assert.equal(result[0].rows.length,0);
});
test('Soft Heaven gates, tiers and whole blocks',()=>{
 for(const [net,expected] of [[2999999,0],[3000000,15000],[6000000,48000],[60000000,610000],[80000000,815000],[100000000,815000],[100000001,1050000]]){
  assert.deepEqual(softRate(net,19),[expected,expected/2,expected?12000:0]);
 }
 assert.deepEqual(softRate(99000000,4),[0,0,0]);
});
test('Soft Heaven raw invoice, return and AO alone need no target',()=>{
 const b={name:'SQL',seen:['INVOICE','RETUR','AO'],out:['INVOICE','RETUR','AO'].map((type,i)=>({type,c:'010',sale:'1',pr:'SOFT HEAVEN',div:'',val:[8812990,467985,19][i],...(i===2?{}:{doc:'D'+i,period:'2026-11'})}))};
 const r=simulate([b],'2026-11');
 assert.deepEqual(r[3].rows,[]);
 assert.equal(Math.round(r[8].rows[0][13]),78760);
});
