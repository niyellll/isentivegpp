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
