import {nativeWorkbook,prefill} from './native.mjs';
import {saveWorkbook,sendWorkbook} from './excel.js';
import {simulate,template,migrate} from './raw.mjs';
export function setupRaw(renderTable,download){
 const $=id=>document.getElementById(id);
 const books=[];
 let report,busy=false;
 const period=()=>$('period').value;
 function mode(raw){
  $('raw').hidden=!raw;$('old').hidden=raw;
  for(const id of ['rawTab','oldTab']){
   const active=raw===(id==='rawTab');
   $(id).classList.toggle('primary',active);$(id).setAttribute('aria-pressed',active);
  }
  document.querySelector('a[href$="Report"],a[href="#laporan"]').hash=raw?'rawReport':'oldReport';
  document.querySelector('a[href$="Rules"],a[href="#skema"]').hash=raw?'rawRules':'oldRules';
 }
 $('rawTab').onclick=()=>mode(true);
 $('oldTab').onclick=()=>mode(false);
 mode(true);
 function refresh(){
  report=null;$('rawReport').hidden=true;
  const has=k=>books.some(b=>b.out.some(x=>x.type===k));
  const target=has('Target Sales')||has('Lama');
  $('draft').hidden=target||!books.some(b=>b.out.some(x=>x.c&&['INVOICE','RETUR','AO'].includes(x.type)));
  $('draft').disabled=busy;
  $('convert').hidden=!has('Lama');
  $('rawList').replaceChildren();
  for(const [index,b] of books.entries()){
   const li=document.createElement('li'),label=document.createElement('div'),remove=document.createElement('button');
   label.textContent=b.name+' · '+b.out.length.toLocaleString('id-ID')+' baris';
   remove.textContent='Hapus';remove.disabled=busy;
   remove.onclick=()=>{books.splice(index,1);$('rawError').textContent='';refresh()};
   li.append(label,remove);$('rawList').append(li);
  }
  $('rawStatus').textContent=busy?'Membaca file…':!books.length?'Belum ada file. Untuk latihan, pilih file contoh saja.':!target?'Tambahkan target sales.':!has('INVOICE')?'Tambahkan file omzet atau invoice.':books.length+' file untuk '+period()+'. Periksa kelengkapan sebelum menghitung.';
  $('calc').disabled=busy||!target||!has('INVOICE');
  $('rawFiles').disabled=busy;
  $('convert').disabled=busy;
 }
 $('period').addEventListener('input',refresh);
 $('rawFiles').onchange=async e=>{
  const files=Array.from(e.target.files);e.target.value='';
  busy=true;refresh();
  const errors=[];
  try{
   const {decode}=await import('./read.mjs');
   for(const file of files){
    $('loadText').textContent=file.name;
    try{
     if(books.some(b=>b.name.toLowerCase()===file.name.toLowerCase()))throw Error('File sudah dimuat.');
     const book=decode(file.name,await file.arrayBuffer());
     if(books.some(b=>b.demo)||books.length&&book.out.some(x=>x.type==='Target Sales')&&book.out.some(x=>x.type==='INVOICE'))throw Error('Pisahkan file latihan dari data lain.');
     book.demo=book.out.some(x=>x.type==='Target Sales')&&book.out.some(x=>x.type==='INVOICE');
     if(books.some(b=>b.seen.includes('Lama'))&&book.seen.includes('Target Sales')||books.some(b=>b.seen.includes('Target Sales'))&&book.seen.includes('Lama'))throw Error('Pilih salah satu versi target.');
     if(book.seen.includes('Lama')){
      const match=file.name.toUpperCase().match(/(JAN|FEB|MAR|APR|MEI|JUN|JUL|AGU|SEP|OKT|NOV|DES)[ _-]+(20[0-9]{2})/);
      if(match)$('period').value=match[2]+'-'+String('JAN FEB MAR APR MEI JUN JUL AGU SEP OKT NOV DES'.split(' ').indexOf(match[1])+1).padStart(2,'0');
     }
     const periods=new Set(book.out.filter(x=>x.type==='Target Sales').map(x=>x.v[0]));
     const [p]=periods;
     if(periods.size===1&&/^\d{4}-(0[1-9]|1[0-2])$/.test(p))$('period').value=p;
     books.push(book);
    }catch(err){errors.push(file.name+' • '+err.message)}
   }
  }catch(err){errors.push(err.message)}
  finally{busy=false;$('rawError').textContent=errors.join('\n');$('loadText').textContent='.xls atau .xlsx';refresh()}
 };
 function save(id,filename,rows){
  $(id).onclick=()=>{
   if(!$('period').reportValidity())return;
   download($(id),async()=>{try{await saveWorkbook(filename+'_'+period()+'.xlsx',rows())}catch{$('rawError').textContent='Unduhan gagal. Periksa ukuran file.'}});
  };
 }
 save('rawDemo','Contoh_SQL_Atena',()=>nativeWorkbook(period(),true));
 save('native','Template_SQL_Atena',()=>nativeWorkbook(period()));
 save('draft','Draf_Target',()=>prefill(books,period()));
 save('rawBlank','Target_GPP',()=>template(period(),false));
 save('convert','Konversi_GPP',()=>migrate(books,period()));
 $('rawExport').onclick=()=>{
  const snapshot=report, p=period();
  download($('rawExport'),async()=>{
   try{
    const [{default:ExcelJS},{buildReport}]=await Promise.all([import('exceljs/dist/exceljs.min.js'),import('./report.mjs')]);
    await sendWorkbook('Rekap_Insentif_GPP_'+p+'.xlsx',buildReport(new ExcelJS.Workbook(),snapshot,p));
   }catch(err){$('rawError').textContent='Laporan gagal dibuat. '+err.message;throw err}
  });
 };
 $('calc').onclick=()=>{
  if(!$('period').reportValidity())return;
  try{report=simulate(books,period())}
  catch(err){$('rawError').textContent=err.message;return}
  $('rawTitle').textContent='Simulasi 2027 · '+period();
  $('rawWarning').textContent=report[3].rows.length+' catatan validasi. '+($('rawError').textContent?'Ada file yang tidak dimuat. ':'')+'SCD ditampilkan terpisah. Periksa sumber dan asumsi sebelum pembayaran.';
  $('rawTables').replaceChildren();
  report.slice(0,7).forEach(({name,headers,rows,formats},i)=>{
   const box=document.createElement('details'),title=document.createElement('summary'),host=document.createElement('div');
   host.id='raw-table-'+i;box.open=i===0;title.textContent=name+' ('+rows.length+')';
   box.append(title,host);$('rawTables').append(box);
   if(rows.length)renderTable(host.id,headers,rows,Object.keys(formats||{}).filter(k=>formats[k].includes('%')).map(k=>Number(k)-1));
   else host.textContent=i===3?'Tidak ada catatan.':'Tidak ada data.';
  });
  $('rawReport').hidden=false;$('rawReport').scrollIntoView({block:'start'});
 };
 refresh();
}
