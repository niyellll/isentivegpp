import {layouts} from './layouts.mjs';
import {template} from './raw.mjs';

// Keep source spellings, order and duplicate Subtotal headers in the Atena SL report.
export function nativeWorkbook(period,demo=false){
 const sheets=template(period,demo).filter(s=>!['INVOICE','RETUR','AO','FP','SL','VISIT'].includes(s.name));
 const guide=sheets.pop();
 guide.rows.unshift(['Format asli','Impor langsung file ekspor. Sheet SQL dan ATENA di sini hanya untuk contoh atau menempel data dalam urutan asli.'],
 ['Cabang','Ganti 010 di nama sheet sumber jika perlu. Samakan dengan Cabang di Target Sales. Gunakan satu cabang per template.'],
 ['Sumber','Contoh memakai kolom BBM SQL dan Atena. Untuk FAS dan GPP gunakan ekspor asli agar kolom khusus tetap terbaca.']);
 for(const [source,types] of Object.entries(layouts)){
  const sql=source==='SQL',sales=sql?'0012':'0024',name=sql?'Ayu':'Bima',pr=sql?'ALFA':'BETA',div=sql?'A':'B',date=period+'-10';
  for(const [type,headers] of Object.entries(types)){
   const rows=[];
   const amount=type==='RETUR'?10000000:sql?510000000:350000000;
   const doc=(type==='RETUR'?'RT':'INV')+(sql?'01':'02');
   if(demo&&!(type==='RETUR'&&!sql)){
    for(let j=0;j<(type==='FP'&&sql?2:1);j++){
     const sku=sql?String(101+j):'201',qty=sql?(j?100:80):20,value=sql?(j?500000:400000):1000000;
     const map={no:j+1,'No.':j+1,salesid:sales,kode_sales:sales,slsid:sales,'Kd. Salesman':sales,
      salesname:name,nama_sales:name,slsname:name,sls_name:name,Salesman:name,principle:pr,Principle:pr,Supplier:pr,divisi:div,Divisi:div,
      faktur:doc,'No. Trans':doc,delivery:date,print:date,'Tgl. Nota':date,'Tgl. Terkirim':date,amount,'Grand Total':amount,
      qty_ao:85,'Jml AO':97,item_id:sku,'Kd. Barang':sku,total_qty:qty,Jml:qty,ttl_sls:value,Subtotal:value,
      subamount:1000000,subamountsi:950000,totplanvisit:100,totrealvisit:88,'Total Plan Visit':100,'Total Real Visit':92,
      spvid:'SP01','Kd. Supervisor':'SP02',tanggal:date,'Tgl. Trans':date};
     rows.push(headers.map((h,i)=>type==='SL'&&h==='Subtotal'?(i===headers.indexOf(h)?1000000:920000):Object.hasOwn(map,h)?map[h]:null));
    }
   }
   sheets.push({name:source+' 010 '+type,headers,rows,formats:Object.fromEntries(headers.flatMap((h,i)=>/^(salesid|slsid|kode_sales|kd\. salesman|item_id|kd\. barang)$/i.test(h)?[[i+1,'@']]:[]))});
  }
 }
 return [...sheets,guide];
}

export function prefill(books,period){
 const result=template(period,false),groups=new Map(),supervisors=new Map();
 for(const {out} of books)for(const x of out){
  if(!x.sale||!x.c)continue;
  const k=x.c+'|'+x.sale;
  if(x.type==='VISIT'&&x.supervisor){
   if(!supervisors.has(k))supervisors.set(k,new Set());
   supervisors.get(k).add(x.supervisor);
  }
  if(!['INVOICE','RETUR','AO'].includes(x.type)||x.period!==undefined&&x.period!==period||!x.pr&&!x.div)continue;
  const gid=JSON.stringify([k,x.pr,x.div]);
  if(!groups.has(gid))groups.set(gid,{...x,names:new Set(),ids:new Set()});
  const g=groups.get(gid);
  if(x.salesName)g.names.add(x.salesName);
  g.ids.add(x.originalId);
 }
 const check=[];
 for(const x of groups.values()){
  const spvs=supervisors.get(x.c+'|'+x.sale)||new Set();
  const codes=[...x.ids].sort((a,b)=>b.length-a.length);
  result[0].rows.push([period,x.c,codes[0],x.names.size===1?[...x.names][0]:null,spvs.size===1?[...spvs][0]:null,null,x.pr,x.div]);
  if(spvs.size>1||x.names.size>1||x.ids.size>1||!x.pr)check.push([x.c,codes.join(' / '),[...x.names].join(' / '),[...spvs].join(' / '),x.pr,x.div]);
 }
 result[0].rows.sort((a,b)=>a.slice(1,4).join().localeCompare(b.slice(1,4).join()));
 result.at(-1).rows.unshift(['Draf dari ekspor','Periksa identitas, SPV dan principal. Lengkapi kanal, target, aturan visit, SKU fokus dan data SPV sebelum menghitung.'],
 ['Cakupan','Hanya kombinasi yang muncul di invoice, retur atau AO. Tambahkan sales tanpa transaksi dari daftar resmi.']);
 if(check.length)result.push({name:'Cek Identitas',headers:['Cabang','Kode ditemukan','Nama ditemukan','SPV ditemukan','Principal','Divisi'],rows:check,widths:[15,26,40,28,35,24]});
 return result;
}
