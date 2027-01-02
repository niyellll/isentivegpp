import {isSoft,softHeaders,softReport} from './soft.mjs';
import {tiers,weights} from './memo.mjs';
const norm=v=>String(v??'').trim().replace(/\s+/g,' ').toUpperCase();
const id=v=>norm(v).replace(/^0+(?=\d+$)/,'');
const branch=v=>{
 const text=norm(v);
 return places[text]||text.match(/^0[1-7]0(?=\s|$)/)?.[0]||text.padStart(3,'0');
};
const places={KENJERAN:"010","KENJERAN + BUNTARAN":"010",BUNTARAN:'070',SURABAYA:'010',GEDANGAN:'030',GRESIK:'020',JOMBANG:'050',LAMONGAN:'040',MALANG:'060'};
const key=(...a)=>JSON.stringify(a);
const months='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
function month(v){
 if(v instanceof Date)return Number.isFinite(+v)?v.toISOString().slice(0,7):'';
 const text=norm(v).replace(/^'/,'').replace(/\s+\d{1,2}:.*$/,'');
 const valid=(year,m)=>+m>=1&&+m<=12?(year.length===2?'20':'')+year+'-'+String(+m).padStart(2,'0'):'';
 const numeric=text.match(/^(20\d\d)(\d\d)$/);
 if(numeric)return valid(numeric[1],numeric[2]);
 if(/^\d{5}$/.test(text)&&+text>=36526&&+text<=73050)return new Date((+text-25569)*86400000).toISOString().slice(0,7);
 const parts=text.split(/[.\s/'’-]+/);
 if(parts.length<2||parts.length>3)return '';
 const iso=/^\d{4}$/.test(parts[0]),year=iso?parts[0]:parts.at(-1);
 if(!/^(?:\d{2}|\d{4})$/.test(year))return '';
 const m=parts[iso?1:parts.length-2];
 if(/^\d{1,2}$/.test(m))return valid(year,m);
 const short=m.slice(0,3);
 const translated={MEI:'MAY',AGU:'AUG',AGS:'AUG',OKT:'OCT',DES:'DEC'}[short]||short;
 return valid(year,months.indexOf(translated)+1);
}
function num(v,local=false){
 if(typeof v==='number')return v;
 let s=norm(v);
 if(!s)return NaN;
 if(local||s.includes(','))s=s.replaceAll('.','').replace(',','.');
 return Number(s);
}
export const columns={
 'Target Sales':['Periode','Cabang','ID Sales','Nama Sales','SPV','Kanal','Principal','Divisi','Target Omzet','Target AO','Visit SQL','AO Kosmetik (%)'],
 'Fokus Produk':['Periode','Cabang','ID Sales','Principal','SKU','Target','Satuan'],
 'Target SPV':['Periode','Cabang','SPV','Principal','Kanal','Skema','Target Omzet','Target AO','Target SCD','Aktual SCD'],
 'Padanan':['Cabang sumber','ID Sales','Divisi sumber','Cabang target','Principal target'],
};
const exampleHeaders={
 INVOICE:['faktur','salesid','principle','divisi','delivery','amount'],
 RETUR:['faktur','salesid','principle','divisi','print','amount'],
 AO:['kode_sales','divisi','principle','qty_ao'],
 FP:['salesid','item_id','total_qty','ttl_sls'],
 SL:['slsid','subamount','subamountsi'],
 VISIT:['slsid','totplanvisit','totrealvisit'],
};
export function template(p,demo){
 const a=[p,'010','0012'],b=[p,'010','0024'],d=p+'-10';
 const data={
 'Target Sales':[[...a,'Ayu','SP01','GT','ALFA','A',500000000,100,'YA'],[...b,'Bima','SP02','MT','BETA','B',350000000,100,'TIDAK']],
 'Fokus Produk':[[...a,'ALFA','00101',100,'QTY'],[...a,'ALFA','00102',100,'QTY'],[...b,'BETA','201',1000000,'RP']],
 'Target SPV':[[p,'010','SP01','ALFA','GT','NON SUBSIDI',500000000,100,30,25],[p,'010','SP02','BETA','MT','SUBSIDI',350000000,100,30,34]],
 INVOICE:[['INV01','0012','ALFA','A',d,510000000],['INV02','0024','BETA','B',d,350000000]],
 RETUR:[['RT01','0012','ALFA','A',d,10000000]],
 AO:[['0012','A','ALFA',85],['0024','B','BETA',97]],
 FP:[['0012','101',80,400000],['0012','102',100,500000],['0024','201',20,1000000]],
 SL:[['0024',1000000,920000]],VISIT:[['0012',100,88]]
 };
 const sheets=Object.entries(columns).filter(([name])=>name!=='Padanan').map(([name,headers])=>({name,headers,rows:demo?data[name]||[]:[],
 formats:name==='Target Sales'?{2:'@',3:'@',9:'#,##0'}:name==='Target SPV'?{2:'@',7:'#,##0'}:name==='Fokus Produk'?{2:'@',3:'@',5:'@',6:'#,##0'}:{1:'@',2:'@',4:'@'}}));
 if(demo)for(const [name,headers] of Object.entries(exampleHeaders))sheets.push({name,headers:['Cabang',...headers],rows:data[name].map(row=>['010',...row])});
 sheets.push({name:'Panduan',headers:['Bagian','Cara menggunakan'],widths:[25,114],rows:[
 ['Mulai',demo?'File latihan fiktif. Pilih file ini saja, lalu hitung. Jangan gabungkan dengan transaksi asli.':'Isi target, lalu pilih file ini bersama ekspor SQL dan Atena untuk bulan yang sama.'],
 ['Target Sales','Satu baris per bulan YYYY-MM, cabang, sales dan principal. Gunakan kode teks. Kanal GT, MT atau KOSMETIK.'],
 ['Divisi','Masukkan invoice dahulu. Pilihan Divisi di Target Sales berasal dari invoice SQL dan Atena.'],
 ['Visit SQL','YA jika absensi wajib SQL, selain itu TIDAK. Untuk Kosmetik isi ambang AO dalam angka, misalnya 80.'],
 ['Fokus Produk','Tanpa FP, kosongkan SKU dan target. Poin FP nol. Jika ada FP, isi per SKU dengan satuan RP atau QTY.'],
 ['Target SPV','Satu baris per SPV, kanal dan principal. Skema SUBSIDI atau NON SUBSIDI. Isi SCD dalam satuan yang sama.'],
 ['File asli','Gunakan ekspor per cabang dengan kode 010–070 pada nama file. Jangan gabungkan file gabungan dan detail yang sama.'],
 ['Periode','Invoice memakai delivery, retur memakai print. Atena memakai Tgl. Terkirim dan Tgl. Nota sebagai asumsi simulasi.'],
 ['Simulasi 2027','Poin proporsional maksimal bobot, FP dari jumlah aktual dibagi jumlah target. SL minimal 90%. Skor dibulatkan ke bawah.'],
 ['SPV','FP, visit dan SL digabung dari tim. SCD ditampilkan terpisah. Periksa outlet ganda dan cakupan data sebelum memakai hasil.'],
 ['Batasan','Tidak memeriksa pelunasan, pengecualian atau skema khusus. Jangan gunakan untuk pembayaran.']
 ]});
 return sheets;
}
export function parseBook(name,sheets){
 const out=[], seen=[], fileBranch=name.match(/(?:^|\D)(0[1-7]0)(?!\d)/)?.[1];
 for(const [sheet,rows] of sheets){
  const title=norm(sheet);
  if(['DAFTAR CABANG','DAFTAR DIVISI','PANDUAN','OMSET (EDIT)','CEK TARGET'].includes(title))continue;
  const pos=rows.slice(0,20).findIndex(r=>r?.some(x=>['CABANG','PERIODE','CABANG SUMBER','SALES ID','SALESID','KODE_SALES','SLSID','SLS','KD. SALESMAN'].includes(norm(x))));
  if(pos<0){
   if(rows.some(row=>row?.some(x=>norm(x)))&&(Object.hasOwn(exampleHeaders,title)||title==='OMSET'))throw Error(sheet+' • judul sumber tidak dikenali');
   continue;
  }
  const h=rows[pos].map(norm), has=x=>h.includes(x), atena=has('KD. SALESMAN');
  if(title==='SOFT HEAVEN'&&has('CABANG')&&has('ID SALES')){
   if(!has('OMZET')||!has('AO'))throw Error('Soft Heaven • perlu kolom Omzet dan AO');
   seen.push('Soft Heaven');
   rows.slice(pos+1).forEach((r,i)=>{
    if(r?.some(x=>norm(x)))out.push({type:'Soft Heaven',ref:sheet+' #'+(pos+i+2),v:softHeaders.map(k=>r[h.indexOf(norm(k))])});
   });
   continue;
  }
  const spec=Object.keys(columns).find(k=>norm(k)===title.replace(/^SOFT HEAVEN - /,''));
  const legacy=has('SALES ID')&&has('TARGET OMSET')&&has('NAMA SPV');
  const type=spec|| (legacy?'Lama':has('QTY_AO')||has('JML AO')?'AO':has('SUBAMOUNT')||has('JML VER.')?'SL':has('TOTPLANVISIT')||has('TOTAL PLAN VISIT')?'VISIT':has('ITEM_ID')||has('KD. BARANG')?'FP':has('FAKTUR')||has('NO. TRANS')?(/RETUR/i.test(sheet+' '+name)?'RETUR':'INVOICE'):'');
  if(!type)continue;
  if(!spec&&!legacy&&['INVOICE','RETUR'].includes(type)){
   const expected=type==='INVOICE'?(atena?'TGL. TERKIRIM':'DELIVERY'):(atena?'TGL. NOTA':'PRINT');
   if(!has(expected))throw Error(sheet+' • kolom '+expected+' tidak ada');
  }
  if(spec){
   const required={'Target Sales':['Cabang','ID Sales','Target Omzet'], 'Target SPV':['Cabang','SPV'], 'Fokus Produk':['Cabang','ID Sales','SKU','Target'],Padanan:columns.Padanan};
   const missing=required[spec].filter(k=>!has(norm(k)));
   if(missing.length&&rows.slice(pos+1).some(r=>r?.some(x=>norm(x))))throw Error(sheet+' • kolom yang kurang: '+missing.join(', '));
  }
  let cab=title.match(/^(?:SQL|ATENA) (0[1-7]0) /)?.[1]||fileBranch;
  const indexes=new Map(h.map((k,i)=>[k,i]));
  seen.push(type);
  for(let i=pos+1;i<rows.length;i++){
   const r=rows[i];if(!r||!r.some(x=>norm(x)))continue;
   const get=(...ks)=>r[indexes.get(ks.find(k=>indexes.has(k)))];
   const ref=sheet+' #'+(i+1);
   if(spec){out.push({type,ref,soft:title.startsWith('SOFT HEAVEN - '),v:columns[spec].map(k=>get(norm(k)))});continue}
   if(legacy){
    if(places[norm(r[0])]){cab=places[norm(r[0])];continue}
    if(!r[0]||norm(r[0])==='SALES ID')continue;
    out.push({type,ref,v:['',cab,r[0],r[1],r[16],r[2],r[3],r[3],r[4],r[5],''],fp:r.slice(6,16)});
    continue;
   }
   const sale=id(get('SALESID','KODE_SALES','SLSID','SLS','KD. SALESMAN'));
   if(!sale&&/TOTAL|JUMLAH/.test(norm(r.join(' '))))continue;
   const c=get('CABANG')||cab;
   if(!c)throw Error(ref+' • cantumkan kode cabang 010–070 di nama file');
   const x={type,ref,c:branch(c),sale,div:norm(get('DIVISI')),pr:norm(get('PRINCIPLE','SUPPLIER')),atena};
   if(['INVOICE','RETUR','AO'].includes(type)){
    x.originalId=norm(get('SALESID','KODE_SALES','KD. SALESMAN'));
    x.salesName=norm(get('SALESNAME','NAMA_SALES','SALESMAN'));
   }
   if(type==='VISIT')x.supervisor=norm(get('SPVID','KD. SUPERVISOR'));
   const n=(...ks)=>num(get(...ks),atena);
   if(type==='INVOICE'||type==='RETUR'){
    x.doc=norm(get('FAKTUR','NO. TRANS'));x.val=n('AMOUNT','GRAND TOTAL');
    x.period=month(type==='INVOICE'?get('DELIVERY','TGL. TERKIRIM'):get('PRINT','TGL. NOTA'));
   }else if(type==='AO')x.val=n('QTY_AO','JML AO');
   else if(type==='FP'){x.sku=id(get('ITEM_ID','KD. BARANG'));x.val=n('TTL_SLS','SUBTOTAL');x.qty=n('TOTAL_QTY','JML')}
   else if(type==='SL'){
    x.den=atena?num(r[h.indexOf('SUBTOTAL')],true):n('SUBAMOUNT');
    x.val=atena?num(r[h.lastIndexOf('SUBTOTAL')],true):n('SUBAMOUNTSI');
    if(atena&&h.indexOf('SUBTOTAL')===h.lastIndexOf('SUBTOTAL'))throw Error(ref+' • perlu dua kolom Subtotal');
   }else{x.den=n('TOTPLANVISIT','TOTAL PLAN VISIT');x.val=n('TOTREALVISIT','TOTAL REAL VISIT')}
   out.push(x);
  }
 }
 if(!seen.length)throw Error('Format tidak dikenali. Gunakan template target atau ekspor per cabang.');
 return {name,out,seen};
}

const blank=()=>({gross:0,ret:0,ao:0,fp:0,goal:0,so:0,si:0,plan:0,real:0,docs:0,aoRows:0,errors:new Set(),units:new Set()});
export function simulate(books,p,defaultUnit=''){
 const gaps=[];
 const special=[],unmatched=[];
 const visitRate=v=>{
  const n=num(v);
  if(/^[\d.,]+%$/.test(norm(v)))return num(norm(v).slice(0,-1))/100;
  return typeof v==='number'&&n>=0&&n<=1?n:null;
 };
 const targets=new Map(),sales=new Map(),boss=new Map(),aliases=new Map(),sku=new Map(),docs=new Set(),issues=[],trace=[],results=[],detail=[],focus=[],teams=new Map();
 const issue=(where,msg)=>issues.push([where,msg]);
 const sourceBranches=new Set();
 for(const b of books)for(const x of b.out)if(x.c)sourceBranches.add(x.c);
 const rows=books.flatMap(b=>b.out.filter(x=>x.v).map(x=>({...x,ref:b.name+' / '+x.ref})));
 const products=[];
 const add=(map,k,t)=>{if(map.has(k)){map.get(k).errors.add('Target ganda');issue(t.ref,'Target ganda');return false}map.set(k,t);return true};
 for(const {type,v,ref,fp,soft:dedicated} of rows){
  if(type==='Soft Heaven'){
   const c=branch(v[0]),who=id(v[1]);
   const value=n=>num(n,/^-?\d{1,3}(\.\d{3})+$/.test(norm(n)));
   const gross=value(v[4]),ret=norm(v[5])?Math.abs(value(v[5])):0,ao=value(v[6]);
   if(!/^0[1-7]0$/.test(c)||!who||!Number.isFinite(gross)||gross<0||!Number.isFinite(ret)||!Number.isSafeInteger(ao)||ao<0){
    throw Error(ref+' • Periksa cabang, ID sales, omzet, retur dan AO Soft Heaven.');
   }
   special.push({c,id:who,name:norm(v[2]),team:norm(v[3]),gross,ret,ao,ref});
   continue;
  }
  if(type==='Padanan'){
   if(!v[0]||!v[1]||!v[3]){issue(ref,'Padanan tidak lengkap');continue}
   const k=key(branch(v[0]),id(v[1]),norm(v[2]));
   if(aliases.has(k)){issue(ref,'Padanan ganda');aliases.set(k,null)}
   else aliases.set(k,[branch(v[3]),norm(v[4])]);
   continue;
  }
  if(type!=='Lama'&&norm(v[0])&&month(v[0])!==p){if(!month(v[0]))issue(ref,'Periode tidak terbaca ('+norm(v[0]).slice(0,35)+'). Gunakan '+p);continue}
  if(type!=='Lama'&&!norm(v[0]))issue(ref,'Periode kosong • memakai '+p);
  const c=branch(v[1]);
  if(type==='Lama'&&sourceBranches.size&&!sourceBranches.has(c)&&!(c==='070'&&sourceBranches.has('010')))continue;
  if(!/^0[1-7]0$/.test(c)||!norm(v[2])){issue(ref,'Cabang atau ID kosong');continue}
  if(type==='Target SPV'){
   const [, ,who,pr,ch,role,a,b,scd,act]=v.map(norm);
   add(boss,key(c,who,pr,ch),{...blank(),soft:dedicated,c,who,pr,ch,role,om:num(a),ta:num(b),scd:num(scd),act:num(act),ref});
  }else if(type==='Fokus Produk'){if(norm(v[4])||norm(v[5]))products.push({v,ref})}
  else {
   const who=id(v[2]),pr=norm(v[6]),ch=norm(v[5]),spv=norm(v[4]);
   const soft=dedicated||isSoft(pr)||isSoft(v[7]);
   const t={...blank(),soft,c,who,display:norm(v[2]),pr,ch,spv,name:norm(v[3]),div:norm(v[7]),om:num(v[8]),ta:num(v[9]),visit:visitRate(v[10])>0?'YA':norm(v[10]),direct:visitRate(v[10]),cos:num(v[11]),role:'SALES',ref};
   if(!add(targets,key(c,who,pr),t))continue;
   const k=key(c,who);
   if(!sales.has(k))sales.set(k,[]);
   sales.get(k).push(t);
   if(fp)for(let i=0;i<fp.length;i+=2)if(fp[i]||fp[i+1])products.push({v:[p,c,who,pr,fp[i],fp[i+1],'RP'],ref});
  }
 }
 for(const {v,ref} of products){
  const c=branch(v[1]),who=id(v[2]),code=id(v[4]),amount=num(v[5]),unit=norm(v[6])||defaultUnit;
  // Match actuals once per branch, sales ID and SKU. A legacy principal
  // may designate a recipient, but never changes the actuals lookup key.
  const candidates=(sales.get(key(c,who))||[]).filter(q=>!q.soft);
  const explicit=candidates.find(q=>q.pr===norm(v[3]));
  const t=explicit||(candidates.length===1?candidates[0]:null);
  const recipients=t?[t]:candidates;
  const flag=message=>recipients.forEach(q=>q.errors.add(message));
  const k=key(c,who,code);
  if(!code||!(amount>0)||unit&&!['QTY','RP'].includes(unit)||sku.has(k)){
   flag('SKU ganda atau target SKU salah');sku.get(k)?.flag('SKU ganda');issue(ref,'Periksa SKU dan satuan');continue
  }
  if(!t){
   flag('FP lintas divisi');
   issue(ref,candidates.length?'SKU '+norm(v[4])+' direkap sekali per sales. Pembagian poin antar divisi belum ditentukan.':'SKU tanpa target sales');
  }
  if(!unit)flag('Pilih satuan FP di aplikasi');
  if(t&&unit){t.goal+=amount;t.units.add(unit)}
  sku.set(k,{t,flag,c,who:norm(v[2]),amount,code:norm(v[4]),unit,value:0,rp:0,qty:0});
 }
 for(const b of books)for(const x of b.out){
  if(!x.sale||!['INVOICE','AO','RETUR'].includes(x.type)||!(isSoft(x.pr)||isSoft(x.div))||x.period&&x.period!==p)continue;
  const c=x.c,who=x.sale,pr=x.pr;
  if(!/^0[1-7]0$/.test(c)||targets.has(key(c,who,pr))||c==='010'&&targets.has(key('070',who,pr)))continue;
  const t={...blank(),soft:true,c,who,display:x.originalId||who,name:x.salesName,pr,div:'',ch:'',spv:'',role:'SALES',ref:x.ref};
  targets.set(key(c,who,pr),t);
  const k=key(c,who);
  if(!sales.has(k))sales.set(k,[]);
  sales.get(k).push(t);
 }
 if(!targets.size&&!special.length)issue(p,'Tidak ada target sales. Periksa periode dan file target.');
 const coverage=new Map();
 const duplicates=new Set(),sources=new Map();
 for(const b of books){
  const group=new Set();
  for(const x of b.out)if(x.c)group.add(key(x.c,x.atena?'ATENA':norm(b.name).split(/[_ -]/)[0],x.type));
  for(const k of group){
   if(sources.has(k))throw Error('Sumber tumpang tindih. Pilih satu saja antara '+sources.get(k)+' dan '+b.name);
   sources.set(k,b.name);
   const [c,src,type]=JSON.parse(k);
   if(src!=='ATENA'){
    const scope=key(c,type),combined=b.seen.includes('INVOICE')&&b.seen.includes('AO');
    if(duplicates.has(scope+String(!combined)))throw Error('Jangan gabungkan rekap SQL dan ekspor terpisah cabang '+c);
    duplicates.add(scope+String(combined));
   }
  }
 }
 for(const b of books){
  let used=0,outside=0,ignored=0;
  const mismatches=new Map();
  for(const x of b.out){
   if(x.v)continue;
   const loc=b.name+' / '+x.ref;
   const reject=msg=>{const k=[x.c,x.sale,x.div,msg].join(' / ');if(!mismatches.has(k))mismatches.set(k,[loc,0]);mismatches.get(k)[1]++};
   const k=key(x.c,x.sale,x.div);
   const alias=aliases.get(k);
   if(alias===null){reject('Padanan ambigu');continue}
   let c=alias?.[0]||x.c;
   if(!alias&&c==='010'&&!sales.has(key(c,x.sale))&&sales.has(key('070',x.sale)))c='070';
   let group=sales.get(key(c,x.sale))||[];
   if(!alias&&x.c==='010'&&sales.has(key('010',x.sale))&&sales.has(key('070',x.sale))){
    for(const t of [...group,...sales.get(key('070',x.sale))])t.errors.add('ID ambigu 010/070');
    reject('ID ada di Kenjeran dan Buntaran. Periksa kode cabang dan ID sales.');
    continue;
   }
   if(alias?.[1])group=group.filter(t=>t.pr===alias[1]);
   if(x.doc!==undefined){
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(x.period)){reject('Tanggal kosong atau salah');continue}
    if(x.period!==p){outside++;continue}
   }
   if(!x.sale||(!group.length&&x.type!=='FP')){reject('ID tanpa target');ignored++;continue}
   let t;
   if(x.type==='FP'){
    const a=sku.get(key(c,x.sale,x.sku));
    if(!a){if(!group.length)reject('ID tanpa target');ignored++;continue}
    if(a.t&&!group.includes(a.t)){reject('SKU di luar padanan');continue}
    if(Number.isFinite(x.val))a.rp+=x.val;
    if(Number.isFinite(x.qty))a.qty+=x.qty;
    if(!a.unit){used++;continue}
    const value=a.unit==='RP'?x.val:x.qty;
    if(!Number.isFinite(value)){a.flag('Nilai FP salah');reject('FP tidak valid');continue}
    a.value+=value;if(a.t)a.t.fp+=value;used++;continue;
   }
   if(x.type==='SL'||x.type==='VISIT'){
    const selected=group.filter(q=>!q.soft&&(x.type==='SL'?q.ch==='MT':q.visit!=='TIDAK'&&!(q.direct>0)));
    if(!selected.length){ignored++;continue}
    if(selected.length!==1){for(const q of selected)q.errors.add(x.type+' lintas principal');reject('Perlu pemisahan '+x.type);continue}
    t=selected[0];
   }else{
    const hit=group.filter(q=>alias?.[1]||((!q.div||q.div===x.div)&&q.pr===x.pr));
    if(!hit.length&&x.div==='INACO - GPP'&&x.pr==='NIRAMAS UTAMA'){
     hit.push(...group.filter(q=>q.pr===x.pr&&q.div==='INACO'));
    }
    const matches=hit.length?hit:group.filter(q=>q.div&&q.div===x.div&&q.pr===q.div);
    if(matches.length!==1){
     // A different principal on the same ID cannot invalidate Soft Heaven.
     const related=group.filter(q=>!x.pr||!x.div||q.div===x.div||!q.div&&q.pr===x.pr);
     for(const q of related)q.errors.add('Cek principal atau divisi');
     reject('Principal atau divisi tidak cocok');continue;
    }
    t=matches[0];
   }
   if(!Number.isFinite(x.val)||('den' in x&&!Number.isFinite(x.den))){t.errors.add('Nilai kosong atau salah');reject('Angka tidak valid');continue}
   if(x.doc!==undefined){
    const dk=key(c,x.type,x.doc,t.pr);
    if(!x.doc||docs.has(dk)){t.errors.add('Faktur kosong atau ganda');reject('Periksa faktur '+x.doc);continue}
    docs.add(dk);
    if(x.type==='INVOICE'){t.gross+=x.val;t.docs++}else t.ret+=Math.abs(x.val);
   }else if(x.type==='AO'){t.ao+=x.val;t.aoRows++}
   else if(x.type==='SL'){t.so+=x.den;t.si+=x.val}
   else{t.plan+=x.den;t.real+=x.val}
   used++;
  }
  for(const [msg,[where,count]] of mismatches){
   if(msg.endsWith(' / ID tanpa target'))unmatched.push([where,msg.slice(0,-' / ID tanpa target'.length),count]);
   else issue(where,msg+' ('+count+' baris)');
  }
  trace.push([b.name,b.seen.join(', '),b.out.length,used,outside,ignored]);
  for(const x of b.out)if(x.c){
   if(!coverage.has(x.c))coverage.set(x.c,new Set());
   coverage.get(x.c).add(x.type);
  }
 }
 for(const a of sku.values())focus.push([a.c,a.who,a.t?.div||'',a.code,a.unit||'Pilih satuan',a.amount,a.unit?a.value:null,a.unit?a.value/a.amount:null,a.rp,a.qty]);
 function evaluate(t){
  const {c,ch,pr,om,ta,role,errors}=t;
  const who=t.display||t.who;
  const isSales=!!t.display,net=Math.round((t.gross-t.ret)*100)/100;
  const pct=(n,d)=>d>0?n/d:null;
  const o=pct(net,om),a=pct(t.ao,ta),f=pct(t.fp,t.goal),sl=pct(t.si,t.so),v=t.direct>0?t.direct:pct(t.real,t.plan);
  if(t.soft){
   if(!t.docs)errors.add('Invoice belum cocok');
   if(!t.aoRows||!Number.isSafeInteger(t.ao)||t.ao<0)errors.add('AO belum cocok');
   if(errors.size)issue([c,who,pr].join(' / '),[...errors].join(', '));
   special.push({c,id:t.who,name:t.name,team:[ch,t.spv].filter(Boolean).join(' / '),gross:t.gross,ret:t.ret,ao:t.ao,bad:errors.size>0,reason:[...errors].join(', '),ref:t.ref});
   return;
  }
  if(!pr||!['GT','MT','KOSMETIK'].includes(ch)||!(om>0&&ta>0))errors.add('Periksa principal, kanal dan target');
  if(isSales&&!t.spv)errors.add('SPV kosong');
  if(!isSales&&!(t.scd>0&&t.act>=0))errors.add('SCD belum lengkap');
  if(!isSales&&!['SUBSIDI','NON SUBSIDI'].includes(role))errors.add('Skema SPV belum diisi');
  if(!['YA','TIDAK'].includes(t.visit))errors.add(t.direct===0?'Visit 0% • konfirmasi wajib atau tidak':'Konfirmasi Visit SQL');
  if(!t.docs||!t.aoRows)errors.add('Invoice atau AO belum cocok');
  if(t.goal>0&&t.units.size!==1)errors.add('Periksa target dan satuan FP');
  if(ch==='MT'&&sl===null)errors.add('SL belum tersedia');
  if(t.visit==='YA'&&v===null)errors.add('Visit belum tersedia');
  const threshold=ch==='GT'?.8:ch==='MT'?.95:t.cos/100;
  if(!(threshold>0&&threshold<=1))errors.add('Ambang AO belum jelas');
  if(isSales){
   const set=coverage.get(c);
   for(const x of ['INVOICE','RETUR','AO',...(t.goal>0?['FP']:[])])if(!set?.has(x)&&!(c==='070'&&coverage.get('010')?.has(x)))errors.add('Cek sumber '+x);
  }
  const gates=[o<1?'Omzet':'',a<threshold?'AO':'',t.visit==='YA'&&v<.8?'Visit':''].filter(Boolean);
  const w=['GT','MT','KOSMETIK'].includes(ch)?weights(ch,role):[0,0,0,0];
  const pts=[o,a,f,sl>=.9?1:0].map((r,i)=>Math.min(1,Math.max(0,r||0))*w[i]);
  const score=Math.floor(pts.reduce((a,b)=>a+b,0)+1e-9);
  const rate=score===100?1:score>=86?.75:score>=75?.5:0;
  const [base,extra]=tiers(net,role);
  const scdKnown=t.scd>0&&t.act>=0;
  const status=errors.size?'Periksa data':gates.length?'Gagal '+gates.join(', '):'Lolos';
  const amount=errors.size?null:gates.length?0:Math.round(base*rate);
  const scd=isSales||errors.size||!scdKnown?null:!gates.length&&t.act<=t.scd?extra:0;
  const label=[c,who,pr,ch].join(' / ');

  if(errors.size)issue(label,[...errors].join(', '));
  if(/KINO/.test(pr+' '+t.div))issue(label,'Hanya skema umum. Periksa ketentuan khusus.');
  const gap=(target,actual)=>Math.max(0,Math.round((target-actual)*100)/100);
  gaps.push([c,who,pr,ch,isSales?'Sales':'SPV',t.docs&&om>0?gap(om,net):null,
   t.aoRows&&ta>0&&threshold>0&&threshold<=1?Math.max(0,Math.ceil(ta*threshold-1e-9)-t.ao):null,
   t.visit==='YA'&&!(t.direct>0)&&t.plan>0?Math.max(0,Math.ceil(t.plan*.8)-t.real):null,
   t.goal&&t.units.size===1&&!errors.has('Cek sumber FP')?gap(t.goal,t.fp):null,[...t.units].join('/'),
   ch==='MT'&&t.so>0?gap(t.so*.9,t.si):null,!isSales&&scdKnown?gap(t.act,t.scd):null,status]);
  results.push([isSales?'Sales':'SPV',c,who,pr,ch,net,status,errors.size?null:score,errors.size?null:rate,base,amount,scd,role,t.spv||'',t.name||'',t.div||'',[...errors].join(', ')]);
  detail.push([isSales?'Sales':'SPV',c,who,pr,ch,t.gross,t.ret,net,om,o,t.ao,ta,a,t.fp,t.goal,f,t.si,t.so,sl,t.direct>0?null:t.real,t.direct>0?null:t.plan,v,...pts,t.scd,t.act,t.ref]);
 }
 for(const t of targets.values()){
  evaluate(t);
  if(t.soft)continue;
  const k=key(t.c,t.spv,t.pr,t.ch);
  if(!teams.has(k))teams.set(k,[]);
  teams.get(k).push(t);
 }
 for(const [k,members] of teams){
  const t=boss.get(k);
  if(!t){issue(JSON.parse(k).join(' / '),'Target SPV belum diisi');continue}
  t.soft=members.some(child=>child.soft)||t.soft;
  if(t.soft&&members.some(child=>!child.soft)){
   issue(t.ref,'Tim campuran Soft Heaven. Pisahkan target SPV per principal.');
   continue;
  }
  t.div=[...new Set(members.map(m=>m.div).filter(Boolean))].join(' / ');
  t.visit=members[0].visit;t.cos=members[0].cos;
  if(members.length===1)t.direct=members[0].direct;
  else if(members.some(child=>child.direct>0))t.errors.add('Perlu data plan dan realisasi visit tim');
  for(const child of members){
   for(const field of ['gross','ret','ao','goal','fp','so','si','plan','real','docs','aoRows'])t[field]+=child[field];
   for(const unit of child.units)t.units.add(unit);
   if(child.errors.size||child.visit!==t.visit||(t.ch==='KOSMETIK'&&child.cos!==t.cos))t.errors.add('Periksa anggota tim');
  }
  evaluate(t);
 }
 for(const [k,t] of boss)if(!teams.has(k)&&!t.soft&&!isSoft(t.pr)&&!special.some(x=>x.c===t.c&&x.team.split(' / ').at(-1)===t.who))issue(t.ref,'Target SPV tanpa anggota yang cocok');
 const people=new Map();
 for(const r of results){
  const k=key(r[0],r[1],r[2]);
  if(!people.has(k))people.set(k,[r[0],r[1],r[2],r[14],0,0,0,0,0,new Set()]);
  const item=people.get(k);
  item[4]++; item[5]+=r[5];item[6]+=r[10]??0;item[7]+=r[11]??0;item[8]+=Number(r[10]===null);item[9].add(r[4]);
 }
 const recap=[];
 for(const r of people.values()){
  const channels=r.pop();
  if(channels.size>1)issue(r.slice(0,3).join(' / '),'Lebih dari satu kanal. Periksa aturan kanal utama.');
  if(r[8]||channels.size>1){r[6]=null;r[7]=null}
  if(r[0]==='Sales')r[7]=null;
  recap.push(r);
 }
 const report=[
 {name:'Simulasi',headers:['Peran','Cabang','ID','Principal','Kanal','Omzet neto','Syarat','Skor','Tarif skor','Dasar','Simulasi Rp','SCD terpisah','Skema','SPV','Nama','Divisi','Perlu diperiksa'],rows:results,formats:{6:'#,##0',9:'0%',10:'#,##0',11:'#,##0',12:'#,##0'}},
 {name:'Rincian',headers:['Peran','Cabang','ID','Principal','Kanal','Invoice','Retur','Omzet','Target omzet','% omzet','AO','Target AO','% AO','FP','Target FP','% FP','SI','SO','SL','Visit','Plan','% Visit','Poin omzet','Poin AO','Poin FP','Poin SL','Target SCD','Aktual SCD','Sumber target'],rows:detail,formats:{10:'0.00%',13:'0.00%',16:'0.00%',19:'0.00%',22:'0.00%'}},
 {name:'SKU',headers:['Cabang','Sales','Divisi','SKU','Satuan','Target','Aktual','Rasio','Nilai (Rp)','Jumlah'],rows:focus,formats:{8:'0.00%',9:'#,##0.00'}},
 {name:'Validasi',headers:['Lokasi','Perlu diperiksa'],rows:issues,widths:[60,85]},
 {name:'Sumber',headers:['File','Jenis','Baris','Aktual dipakai','Beda bulan','Di luar KPI'],rows:trace,widths:[55,45]},
 {name:'Rekap Orang',headers:['Peran','Cabang','ID','Nama','Grup','Omzet','Simulasi Rp','SCD terpisah','Grup tertahan'],rows:recap,formats:{6:'#,##0',7:'#,##0',8:'#,##0'}},
 {name:'Selisih',headers:['Cabang','ID','Principal','Kanal','Peran','Ke target omzet','Ke batas AO','Ke batas visit','Ke target FP','Satuan FP','Ke SL 90%','Kelebihan SCD','Status'],rows:gaps,formats:{6:'#,##0.00',9:'#,##0.00',11:'#,##0.00',12:'#,##0.00'}},
 {name:'Catatan',headers:['Keterangan','Isi'],widths:[26,115],rows:[['Periode',p],['Status','Simulasi skema 2027. Bukan persetujuan pembayaran. Periksa Validasi dan kelengkapan sumber.'],...template(p,false).at(-1).rows.slice(-4)]}
 ];
 if(unmatched.length)report[3].unmatched={name:'Di luar target',headers:['Lokasi pertama','Cabang / ID / Divisi','Baris'],widths:[70,55,14],rows:unmatched};
 if([...targets.values()].some(t=>!t.soft&&!t.goal))report[7].rows.push(['Tanpa target FP','FP bernilai 0 poin tanpa mengubah bobot indikator lain. Target FP yang tidak lengkap tetap perlu diperiksa.']);
 if(special.length)report.push(softReport(special,issue));
 if([...targets.values()].some(t=>t.direct>0))report[7].rows.push(['Visit SQL','Persentase positif di Target Sales dipakai langsung untuk sales. Nilai 0% memerlukan konfirmasi kewajiban visit.']);
 if([...targets.values()].some(t=>t.div==='INACO'))report[7].rows.push(['INACO','INACO - GPP dipadankan dengan INACO untuk NIRAMAS UTAMA pada cabang dan ID yang sama.']);
 if(defaultUnit&&products.some(x=>!norm(x.v[6])))report[7].rows.push(['Satuan FP kosong','Mengikuti pilihan pengguna: '+defaultUnit]);
 // Excel numeric cells cannot contain NaN or Infinity. Missing inputs stay blank.
 for(const sheet of report)for(const row of sheet.rows)for(let i=0;i<row.length;i++){
  if(typeof row[i]==='number'&&!Number.isFinite(row[i]))row[i]=null;
 }
 return report;
}

export function migrate(books,p){
 const sheets=template(p,false),teams=new Map();
 for(const b of books)for(const {type,v,fp} of b.out){
  if(type!=='Lama')continue;
  const [,c,who,,spv,ch,pr]=v;
  sheets[0].rows.push([p,...v.slice(1)]);
  for(let i=0;i<fp.length;i+=2)if(fp[i]||fp[i+1])sheets[1].rows.push([p,c,who,pr,fp[i],fp[i+1],'RP']);
  teams.set(key(c,spv,pr,ch),[p,c,spv,pr,ch]);
 }
 sheets[2].rows=[...teams.values()];
 const check=new Map(),conflicts=[];
 sheets[0].rows.forEach((r,index)=>{
  const k=key(branch(r[1]),id(r[2]),norm(r[6]));
  if(!check.has(k))check.set(k,[]);
  check.get(k).push([index+2,r[1],r[2],r[3],r[6],r[8],r[9],r[4]]);
 });
 for(const group of check.values())if(group.length>1)conflicts.push(...group);
 sheets.splice(3,0,{name:'Cek Target',headers:['Baris Target Sales','Cabang','ID Sales','Nama','Principal','Target omzet','Target AO','SPV'],rows:conflicts,formats:{6:'#,##0.00'},widths:[24,14,16,32,26,20,14,25]});
 sheets.at(-1).rows.unshift(['Konversi','Lihat Cek Target untuk duplikat saat konversi. Periksa divisi dan SKU (RP). Lengkapi Visit SQL, AO Kosmetik dan Target SPV.']);
 return sheets;
}
