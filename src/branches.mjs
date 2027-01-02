import {layouts} from './layouts.mjs';
import {template} from './raw.mjs';

export const locations=['Kenjeran','Gresik','Gedangan','Lamongan','Jombang','Malang','Buntaran'];
const labels=['BBM','FAS','GPP','ATENA'];
const channels=['GT','KOSMETIK','MT','MT'];
const principals=['Arunika','Cempaka','Lentera','Purnama'];
const names=['Ayu','Bima','Citra','Damar','Eka','Farah','Galih','Hana','Indra','Jati','Kirana','Laras','Maya','Nanda'];
export function branchTemplate(p,demo,selected="",targetOnly=false){
 const codes=new Set(Array.isArray(selected)?selected:selected?[selected]:[]);
 const [sales,fp,spv,guide]=template(p,false);
 const index={name:'Daftar Cabang',headers:['Cabang','Nama cabang','Sumber','Sheet data','Sales','SPV','Keterangan'],widths:[14,22,38,16,14,14,62],rows:[]};
 const result=[index,sales,fp,spv,guide];
 guide.rows.unshift([codes.size?'Cabang '+[...codes].sort().join(', '):'Tujuh cabang',targetOnly?'Isi target untuk cabang yang tercantum di Daftar Cabang.':demo?'Latihan dengan data fiktif. Unggah hanya file ini, lalu klik Hitung simulasi.':'Untuk data asli, isi target dan pilih ekspor bulanan atau isi sheet per sumber. Jangan masukkan keduanya.'],
  ['Nama sheet','SQL 010 BBM OMSET berarti sumber SQL, cabang 010, BBM, data omzet. GPP mencakup folder GPP dan MJS.'],
  ['Buntaran','Gunakan 010 untuk Kenjeran dan 070 untuk Buntaran. Jika ekspor 010 sudah mencakup 070, cukup unggah sekali.']);
 if(targetOnly){
  for(const sheet of [sales,fp,spv])sheet.name='Soft Heaven - '+sheet.name;
  guide.rows.splice(1,1,['Soft Heaven','Khusus Soft Heaven. Isi principal sesuai ekspor asli, lalu unggah bersama data transaksi. Nominal khusus belum dihitung.']);
  index.headers=['Cabang','Nama cabang'];
  index.widths=[14,22];
 }
 for(const [i,city] of locations.entries()){
  const c='0'+(i+1)+'0', sources=i===6?[0,3]:[0,1,2,3];
  if(codes.size&&!codes.has(c))continue;
  if(targetOnly){
   index.rows.push([c,city]);
   continue;
  }
  index.rows.push([c,city,sources.map(j=>j===2?'GPP & MJS':labels[j]).join(', '),sources.length*6,demo?sources.length*2:null,demo?sources.length:null,i===6?'Cek apakah sudah masuk ekspor 010.':demo?'Data latihan':'Isi dari ekspor cabang.']);
  for(const j of sources){
   const sql=j!==3, group=labels[j],ch=channels[j],pr=principals[j],div=pr.toUpperCase(),boss='SP'+c+(j+1);
   const base=[500,250,400,160][j]*1000000;
   const items=Object.entries(layouts[sql?'SQL':'ATENA']).map(([type,headers])=>({
    type,headers,name:(sql?'SQL '+c+' '+group:'ATENA '+c)+' '+type,rows:[],
    formats:Object.fromEntries(headers.flatMap((v,n)=>/^(salesid|slsid|kode_sales|kd\. salesman|item_id|kd\. barang)$/i.test(v)?[[n+1,'@']]:[]))
   }));
   result.push(...items);
   if(!demo)continue;
   spv.rows.push([p,c,boss,pr,ch,j%2?'SUBSIDI':'NON SUBSIDI',2*base,200,30,24+(i+j)%10]);
   for(let k=0;k<2;k++){
    const who='SR'+c+(j+1)+(k+1),name=names[(i*2+j*2+k)%names.length]+' '+city;
    const pass=(i+j+k)%5,om=base*(k===1&&pass===0 ? 0.94:1.06),ret=1000000*(j+1),ao=ch==='MT'?97+k:85+5*k;
    const date=p+'-'+(10+k),doc=c+'-'+group+'-'+(k+1),visit=pass===1&&k===1?74:94;
    sales.rows.push([p,c,who,name,boss,ch,pr,div,base,100,sql?'YA':'TIDAK',ch==='KOSMETIK'?80:null]);
    const codes=['A'+j+'01','A'+j+'02'];
    for(const sku of codes)fp.rows.push([p,c,who,pr,sku,100,'QTY']);
    for(const {type,headers,rows} of items){
     for(let n=0;n<(type==='FP'?2:1);n++){
      const number=rows.length+1,quantity=pass===2?72:105+n,amount=type==='RETUR'?ret:Math.round(om+ret);
      const trans=(type==='RETUR'?'RT-':'INV-')+doc;
      const map={no:number,'No.':number,salesid:who,kode_sales:who,slsid:who,'Kd. Salesman':who,
       salesname:name,nama_sales:name,slsname:name,sls_name:name,Salesman:name,principle:pr,Principle:pr,Supplier:pr,divisi:div,Divisi:div,
       faktur:trans,'No. Trans':trans,delivery:date,print:date,'Tgl. Nota':date,'Tgl. Terkirim':date,amount,'Grand Total':amount,
       qty_ao:ao,'Jml AO':ao,item_id:codes[n],'Kd. Barang':codes[n],total_qty:quantity,Jml:quantity,ttl_sls:quantity*20000,Subtotal:quantity*20000,
       subamount:1000000,subamountsi:930000,totplanvisit:100,totrealvisit:visit,'Total Plan Visit':100,'Total Real Visit':visit,
       spvid:boss,'Kd. Supervisor':boss,tanggal:date,'Tgl. Trans':date};
      rows.push(headers.map((h,col)=>type==='SL'&&h==='Subtotal'?(col===headers.indexOf(h)?1000000:930000):Object.hasOwn(map,h)?map[h]:null));
     }
    }
   }
  }
 }
 return result;
}
