export const isSoft=value=>/SOFTHEAVEN|SOPHAVEN|SOPHEAVEN|SOFTHAVEN/.test(String(value).toUpperCase().replace(/[^A-Z]/g,''));
export const softHeaders=['Cabang','ID Sales','Nama Sales','Tim','Omzet','Retur','AO'];
const cities={'010':'Surabaya','020':'Gresik','030':'Gedangan','040':'Lamongan','050':'Jombang','060':'Malang','070':'Surabaya'};
export function softTemplate(period,codes){
 const branches=(codes.length?codes:Object.keys(cities)).filter(c=>c!=='070');
 return [{name:'Soft Heaven',headers:softHeaders,rows:[],widths:[20,17,28,22,20,18,12],formats:{1:'@',2:'@',5:'#,##0.00',6:'#,##0.00'}},
 {name:'Panduan',headers:['Bagian','Cara mengisi'],widths:[24,104],rows:[
 ['Periode',period+' • Satu baris per sales per bulan. Pilih periode yang sama di aplikasi.'],
 ['Cabang',branches.map(c=>c+' '+cities[c]).join(' • ')],
 ['Tim','Contoh GT atau MIX KOSMETIK. Kosongkan bila satu tim per cabang.'],
 ['Omzet','Isi sebelum retur. Jika tidak ada retur, kosongkan kolom Retur. AO diisi jumlah aktual.'],
 ['Sumber','Gunakan rekap ini atau ekspor asli Soft Heaven. Jangan masukkan keduanya untuk sales yang sama.'],
 ['Contoh baris','010 | S01 | Ayu | GT | 8.812.990 | 467.985 | 19']
 ]}];
}
export function softRate(net,ao){
 if(ao<5||net<3000000)return [0,0,0];
 const fixed=net>100000000?1050000:net>=80000000?815000:net>=60000000?610000:0;
 const sales=fixed||net*(net>=6000000 ? .008 : .005);
 return [sales,sales/2,Math.floor(ao/5)*4000];
}
export function softReport(items,issue){
 const teams=new Map(),ids=new Map(),rows=[];
 for(const x of items){
  const c=x.c==='070'?'010':x.c;
  const k=JSON.stringify([c,x.team]);
  if(!teams.has(k))teams.set(k,{c,team:x.team,members:[]});
  const id=x.c+'|'+x.id;
  if(ids.has(id)){
   ids.get(id).bad=x.bad=true;
   ids.get(id).reason=x.reason='Sales ganda';
   issue(x.ref,'Sales Soft Heaven ganda. Gunakan satu sumber per sales.');
  }
  ids.set(id,x);
  teams.get(k).members.push(x);
 }
 const totals=new Map(),blocked=new Set();
 for(const {c,team,members} of teams.values()){
  const sums=Array(10).fill(0);
  const held=members.some(x=>x.bad);
  for(const x of members){
   const net=Math.round((x.gross-x.ret)*100)/100;
   const [base,boss,bonus]=softRate(net,x.ao);
   const values=[x.gross,x.ret,net,x.ao,0,0,0,0,0,bonus];
   const tier=net>=60000000?8:net>=6000000?4:5;
   values[tier]=base;
   if(x.bad)values.fill(null,4);
   rows.push([cities[c],team,x.name||x.id,...values,x.bad?null:base+bonus,x.bad?(x.reason||'Periksa data'):base?'Lolos':[net<3000000?'Omzet < 3 jt':'',x.ao<5?'AO < 5':''].filter(Boolean).join(', '),x.c+' / '+x.id]);
   values.slice(0,4).forEach((v,i)=>sums[i]+=v);
   sums[tier===8?8:tier+2]+=boss;
  }
  const amount=sums[6]+sums[7]+sums[8];
  if(held){sums.fill(null,4);blocked.add(c)}
  for(const role of ['SPV','ASM'])rows.push([cities[c],team,role,...sums,held?null:amount,held?'Periksa tim':'Rekap tim','']);
  const prev=totals.get(c)||0;
  totals.set(c,prev+rows.slice(-members.length-2).reduce((s,r)=>s+(r[13]??0),0));
 }
 for(const [c,total] of totals)rows.push([cities[c],'','TOTAL INSENTIF',...Array(10).fill(null),blocked.has(c)?null:Math.round(total),blocked.has(c)?'Total tertahan':'Total tersedia','']);
 rows.sort((a,b)=>a[0].localeCompare(b[0]));
 return {name:'Soft Heaven',headers:['Cabang','Tim','Nama sales / peran','Omzet','Retur','Neto','AO','0,80%','0,50%','0,40%','0,25%','≥ 60 juta','Bonus AO','Total (Rp)','Status','Kode / ID'],rows};
}
