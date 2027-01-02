import {test} from 'node:test';
import assert from 'node:assert/strict';
import {template,parseBook,simulate} from '../src/raw.mjs';
import {tiers,weights} from '../src/memo.mjs';
const p='2027-01';
const demo=()=>parseBook('Contoh.xlsx',template(p,true).map(s=>[s.name,[s.headers,...s.rows]]));
const run=b=>simulate([b],p)[0].rows;
test('GT, MT, net, score, SPV and SCD',()=>{
 const rows=run(demo());
 assert.deepEqual(rows.map(x=>x[10]),[450000,450000,562500,187500]);
 assert.equal(rows[0][2],'0012');
 assert.equal(rows[0][5],500000000);
 assert.deepEqual(rows.map(x=>x[11]),[null,null,250000,0]);
});
test('gate and incomplete data',()=>{
 for(const [type,value] of [['AO',79],['VISIT',79],['INVOICE',490000000]]){
  const b=demo();b.out.find(x=>x.type===type).val=value;
  assert.equal(run(b)[0][10],0);
 }
 const b=demo();b.out=b.out.filter(x=>x.type!=='RETUR');
 assert.equal(run(b)[0][10],null);
});
test('duplicate and out of period',()=>{
 const b=demo(),x=b.out.find(x=>x.type==='INVOICE');
 b.out.push({...x,period:'2026-12'});
 assert.equal(run(b)[0][5],500000000);
 b.out.push(x);assert.equal(run(b)[0][10],null);
 assert.throws(()=>simulate([b,b],p));
});
test('thresholds',()=>{
 assert.deepEqual([49,50,200,201,300,301,2000,2001,3000,3001,4000,4001].map(x=>tiers(x*1e6,'SALES')[0]/1000),[0,250,250,400,400,600,600,1000,1000,1500,1500,2000]);
 assert.deepEqual(weights('KOSMETIK','SALES'),[65,25,10,0]);
 const b=demo();b.out.find(x=>x.type==='SL').val=899999;
 assert.equal(run(b)[1][7],89);
});
test('Atena money and SQL print date',()=>{
 const b=parseBook('040-RETUR.xls',[['Sheet1',[['Kd. Salesman','No. Trans','Tgl. Nota','Grand Total'],['0001','A','2026-11-02','1.234.567']]]]);
 assert.equal(b.out[0].val,1234567);
 const r=parseBook('GPP_RETUR_040.XLS',[['Sheet1',[['salesid','faktur','print','delivery','amount'],['0001','A','01-Nov-26','02-Dec-26',1]]]]);
 assert.equal(r.out[0].period,'2026-11');
});

test('target periods include Indonesian month labels and Excel serials',()=>{
 for(const period of ['Jan-27','Januari 2027','202701',46388,'01/2027','1 Jan 2027']){
  const b=demo();
  for(const x of b.out)if(x.v)x.v[0]=period;
  assert.equal(run(b).length,4,String(period));
 }
});
test('Malang mixed principal imports isolate Soft Heaven without bypassing duplicate checks',()=>{
 const b={name:'SQL',seen:['INVOICE','RETUR','AO'],out:[]};
 for(const [sale,gross,ret,ao] of [['S1',3722810,72250,11],['S2',9930252.5,117450,33]]){
  for(const [type,val,pr] of [['INVOICE',gross,'SOFT HEAVEN'],['RETUR',ret,'SOFT HEAVEN'],['AO',ao,'SOFT HEAVEN'],['INVOICE',245000,'OTHER']]){
   b.out.push({sale,type,val,pr,c:'060',div:pr,ref:sale,...(type==='AO'?{}:{period:p,doc:sale+pr})});
  }
 }
 const r=simulate([b],p);
 assert.ok(r[3].rows.some(x=>x[1].includes('Principal')));
 assert.deepEqual(r[8].rows.map(x=>Math.round(x[13])),[26253,102502,48378,48378,225510]);
 b.out.push(b.out[0]);
 const held=simulate([b],p)[8].rows;
 assert.equal(held[0][13],null);
 assert.equal(held.at(-1)[13],null);
});

test('target by unique name, percentage visit and unmatched ID audit',()=>{
 const b=demo(),s=b.out.find(x=>x.type==='Target Sales'),fp=b.out.find(x=>x.type==='Fokus Produk');
 s.v[10]=0.81;fp.v[3]=s.v[3];fp.v[6]='';
 b.out.push({...b.out.find(x=>x.type==='INVOICE'),sale:'OTHER'});
 const r=simulate([b],p);
 assert.equal(r[1].rows[0][21],.81);
 assert.equal(r[0].rows[0][10],null);
 assert.equal(r[3].unmatched.rows[0][2],1);
 assert.equal(r[2].rows[0][8],400000);
 assert.equal(simulate([b],p,'QTY')[0].rows[0][10],450000);
});
test('INACO source suffix only mapped within principal',()=>{
 const b=demo();
 for(const x of b.out){
  if(x.v)x.v=x.v.map(a=>a==='ALFA'?'NIRAMAS UTAMA':a==='A'?'INACO':a);
  if(x.pr==='ALFA'){x.pr='NIRAMAS UTAMA';x.div='INACO - GPP'}
 }
 assert.equal(run(b)[0][5],500000000);
 b.out.find(x=>x.type==='INVOICE').pr='OTHER';
 assert.equal(run(b)[0][5],-10000000);
});

test('missing FP earns zero points without blocking sales or SPV or reallocating weights',()=>{
 const b=demo();
 b.out=b.out.filter(x=>!['Fokus Produk','FP'].includes(x.type));
 const r=simulate([b],p);
 assert.deepEqual(r[3].rows,[]);
 assert.deepEqual(r[1].rows.map(d=>d[24]),[0,0,0,0]);
 assert.deepEqual(r[0].rows.map(x=>x[7]),[87,79,87,89]);
 assert.equal(r[0].rows[0][10],450000);
});
test('incomplete FP or missing actual source still holds affected sales',()=>{
 const b=demo();
 const fp=b.out.find(x=>x.type==='Fokus Produk');
 fp.v[5]=null;
 assert.equal(run(b)[0][10],null);
 const a=demo();
 a.out=a.out.filter(x=>x.type!=='FP');
 assert.equal(run(a)[0][10],null);
});

test('FP without principal uses sales and SKU once, preserving code and SPV divisions',()=>{
 const sheets=template(p,true);
 const fp=sheets.find(s=>s.name==='Fokus Produk');
 fp.headers=fp.headers.filter((_,i)=>i!==3);
 for(const row of fp.rows)row.splice(3,1);
 const book=parseBook('data.xlsx',sheets.map(s=>[s.name,[s.headers,...s.rows]]));
 const report=simulate([book],p);
 assert.equal(report[2].rows[0][3],'00101');
 assert.equal(report[2].rows[0][6],80);
 assert.equal(report[0].rows[2][15],'A');
 const sales=book.out.find(x=>x.type==='Target Sales');
 const v=sales.v.slice();
 v[6]='ANOTHER';v[7]='OTHER';
 book.out.push({...sales,v});
 const mixed=simulate([book],p);
 assert.equal(mixed[2].rows.length,3);
 assert.equal(mixed[2].rows[0][6],80);
 assert.equal(mixed[0].rows[0][10],null);
 assert.equal(mixed[0].rows[2][10],null);
});
