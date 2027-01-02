import {softTemplate,isSoft} from './soft.mjs';
import {branchTemplate,locations} from './branches.mjs';
import {prefill} from './native.mjs';
import {saveWorkbook,sendWorkbook} from './excel.js';
import {simulate,migrate} from './raw.mjs';
export function setupRaw(renderTable,download,kpi){
 const $=id=>document.getElementById(id);
 const books=[];
 const trigger=$('templateBranch'), choices=$('branchOptions');
 const picked=new Set();
 const selected=()=>[...picked].sort();
 function expand(open){
  choices.hidden=!open;
  trigger.setAttribute('aria-expanded',String(open));
 }
 trigger.onclick=()=>expand(choices.hidden);
 choices.onkeydown=event=>{
  if(event.key==='Escape'){expand(false);trigger.focus({preventScroll:true})}
 };
 ['Semua cabang',...locations,'Kenjeran + Buntaran'].forEach((city,i)=>{
  if(i===1||i===7)return;
  const pair=i>locations.length;
  const code=pair?'pair':i?'0'+i+'0':'';
  const option=document.createElement('button');
  option.type='button';
  option.dataset.code=code;
  option.textContent=code&&!pair?code+' · '+city:city;
  option.setAttribute('aria-pressed',String(!i));
  option.onclick=()=>{
   if(!code)picked.clear();
   else if(pair){
    if(picked.size>2&&picked.has('010')&&picked.has('070')){
     picked.delete('010');picked.delete('070');
    }else{picked.add('010');picked.add('070')}
   }else if(picked.has(code)){
    if(picked.size>1)picked.delete(code);
   }else picked.add(code);
   const codes=selected();
   const all=!codes.length||codes.length===locations.length;
   $('branchName').textContent=all?'Semua cabang':codes.join()==='010,070'?'Kenjeran + Buntaran':codes.length===1?choices.querySelector('[data-code="'+codes[0]+'"]').textContent:(codes.length-Number(picked.has('010')))+' cabang';
   trigger.title=all?'Semua cabang':codes.join(', ');
   for(const el of choices.children){
    el.setAttribute('aria-pressed',String(el.dataset.code==='pair'?picked.has('010')&&picked.has('070'):el.dataset.code?picked.has(el.dataset.code):all));
   }
  };
  if(pair)choices.prepend(option);else choices.append(option);
 });
 document.addEventListener('click',event=>{
  if(!choices.hidden&&!trigger.contains(event.target)&&!choices.contains(event.target))expand(false);
 });
 let report,busy=false;
 const period=()=>$('period').value;
 function refresh(){
  report=null;$('rawReport').hidden=true;
  kpi.invalidate();
  $('rawList').hidden=!books.length;
  $('rawFiles').disabled=busy;
  $('rawList').replaceChildren();
  if(kpi.imports.length){
   $('calc').textContent='Hitung simulasi';$('unitChoice').hidden=true;
   const has=kind=>kpi.imports.some(x=>x.kind===kind);
   $('rawStatus').textContent=busy?'Membaca file…':!has('actual')?'Tambahkan realisasi.':!has('target')?'Tambahkan target SPV.':kpi.imports.length+' sheet KPI siap dihitung.';
   $('calc').disabled=busy||!has('target')||!has('actual');
   $('draft').hidden=true;$('convert').hidden=true;
   return;
  }
  const has=k=>books.some(b=>b.out.some(x=>x.type===k));
  const target=has('Target Sales')||has('Lama');
  const soft=has('Soft Heaven')||books.some(b=>b.out.some(x=>isSoft(x.pr)||isSoft(x.div)));
  const actual=soft||has('INVOICE')||has('RETUR')||has('AO');
  $('unitChoice').hidden=!books.some(b=>b.out.some(x=>x.type==='Fokus Produk'&&(x.v[4]||x.v[5])&&!String(x.v[6]??'').trim()));
  if($('unitChoice').hidden)$('unitFP').value='';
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
  const partial=!soft&&(!target||!has('INVOICE'));
  $('rawStatus').textContent=busy?'Membaca file…':!books.length?'Belum ada file.':soft?'Soft Heaven • '+period():!target?(actual?'Target belum ada. Rekap realisasi tersedia.':'Tambahkan target sales atau file omzet.'):!has('INVOICE')?'Tambahkan invoice untuk menghitung omzet.':books.length+' file untuk '+period()+'.';
  $('calc').textContent=busy?'Membaca…':books.length&&partial?'Lihat laporan sementara':'Hitung simulasi';
  $('calc').disabled=busy||!(target||actual);
  $('rawFiles').disabled=busy;
  $('convert').disabled=busy;
 }
 $('unitFP').addEventListener('change',refresh);
 $('period').addEventListener('input',refresh);
 $('rawFiles').onchange=async e=>{
  const files=Array.from(e.target.files);e.target.value='';
  busy=true;refresh();
  $('manual').hidden=true;
  $('import-error').hidden=true;
  const errors=[];
  try{
   const {decode}=await import('./read.mjs');
   for(const file of files){
    $('loadText').textContent=file.name;
    try{
     if(books.some(b=>b.name.toLowerCase()===file.name.toLowerCase()))throw Error('File sudah dimuat.');
     const separate='Unggah transaksi dan rekap KPI secara terpisah agar tidak dihitung dua kali.';
     let book;
     try{book=decode(file.name,await file.arrayBuffer())}
     catch(err){
      if(!/\.xlsx$/i.test(file.name)||!err.message.startsWith('Format tidak dikenali'))throw err;
      if(books.length)throw Error(separate);
      await kpi.importKpi(file);
      continue;
     }
     if(book.kpi){
      if(books.length)throw Error(separate);
      await kpi.importKpi(file);
      continue;
     }
     if(kpi.imports.length)throw Error(separate);
     $('manual').hidden=true;
     $('import-error').hidden=true;
     const demo=/^Contoh_(7_Cabang|Cabang_0[1-7]0|SQL_Atena|GPP)_/i.test(file.name)&&book.out.some(x=>x.type==='INVOICE');
     if(books.some(b=>b.demo)||books.length&&demo)throw Error('Pisahkan file latihan dari data lain.');
     book.demo=demo;
     if(books.some(b=>b.out.some(x=>x.type==='Lama'))&&book.out.some(x=>x.type==='Target Sales')||books.some(b=>b.out.some(x=>x.type==='Target Sales'))&&book.out.some(x=>x.type==='Lama'))throw Error('Pilih salah satu versi target.');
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
   download($(id),async()=>{try{await saveWorkbook((typeof filename==='function'?filename():filename)+'_'+period()+'.xlsx',rows(),books)}catch{$('rawError').textContent='Unduhan gagal. Periksa ukuran file.'}});
  };
 }
 const suffix=()=>picked.size&&picked.size<locations.length?'Cabang_'+selected().join('_'):'7_Cabang';
 save('rawDemo',()=> 'Contoh_'+suffix(),()=>branchTemplate(period(),true,selected()));
 save('native',()=> 'Template_'+suffix(),()=>branchTemplate(period(),false,selected()));
 save('draft','Draf_Target',()=>prefill(books,period()));
 save('softTemplate',()=> 'Soft_Heaven_'+suffix(),()=>softTemplate(period(),selected()));
 save('convert','Konversi_GPP',()=>migrate(books,period()));
 $('rawExport').onclick=()=>{
  const snapshot=report, p=period();
  if(!snapshot)return;
  $('exportMessage').hidden=false;$('exportMessage').textContent='Menyiapkan Excel…';
  download($('rawExport'),async()=>{
   try{
    const [{default:ExcelJS},{buildReport}]=await Promise.all([import('exceljs/dist/exceljs.min.js'),import('./report.mjs')]);
    await sendWorkbook('Rekap_Insentif_GPP_'+p+'.xlsx',buildReport(new ExcelJS.Workbook(),snapshot,p));
    $('exportMessage').hidden=true;
   }catch(err){$('exportMessage').textContent='Unduhan gagal. '+err.message}
  });
 };
 $('calc').onclick=()=>{
  if(!$('period').reportValidity())return;
  if(kpi.imports.length)return kpi.runKpi();
  $('exportMessage').hidden=true;
  try{
   const target=books.some(b=>b.out.some(x=>x.type==='Target Sales'||x.type==='Lama'));
   const input=books.slice();
   if(!target){
    const rows=prefill(books,period())[0].rows.filter(v=>!isSoft(v[6])&&!isSoft(v[7]));
    input.push({name:'Draf tanpa target',seen:['Target Sales'],out:rows.map((v,i)=>({type:'Target Sales',v,ref:'Baris '+(i+1)}))});
   }
   report=simulate(input,period(),$('unitFP').value);
   if(!target&&report[0].rows.length)report[3].rows.unshift(['Target sales','Belum diunggah. Realisasi sementara tanpa pembayaran.']);
   if(!report[0].rows.length&&!report[8])report[3].rows.unshift(['Periode dan cabang','Tidak ada target yang cocok untuk '+period()+'. Periksa periode, kode cabang dan ID sales.']);
  }catch(err){$('rawError').textContent=err.message;$('rawError').scrollIntoView({block:'center'});return}
  $('rawTitle').textContent='Simulasi 2027 · '+period();
  const pending=report[0].rows.filter(r=>r[10]==null).length;
  const softTotals=(report[8]?.rows||[]).filter(r=>r[2]==='TOTAL INSENTIF'&&!r[15]).map(r=>r[0]+' '+(r[13]==null?'tertahan':'Rp'+r[13].toLocaleString('id-ID')));
  $('rawWarning').textContent=(softTotals.length?'Soft Heaven • '+softTotals.join(' · ')+'. ':'')+(!report[0].rows.length&&!report[8]?'Periksa periode dan cabang. ':pending?pending+' nominal skema umum belum dapat dihitung. ':'')+report[3].rows.length+' catatan validasi. '+(report[3].unmatched?report[3].unmatched.rows.length+' catatan ID tanpa target, lihat Di luar target. ':'')+($('rawError').textContent?'Ada file yang tidak dimuat. ':'')+(report[0].rows.length?'SCD terpisah.':'');
  $('rawTables').replaceChildren();
  [...report.slice(0,7),...report.slice(8)].forEach(({name,headers,rows,formats},i)=>{
   if(report[8]&&!report[0].rows.length&&![3,7].includes(i))return;
   if(i===7){
    headers=['Cabang','Sales / peran','Total (Rp)','Status','Neto','AO','Insentif omzet','Bonus AO','Tim','Kode / ID'];
    rows=rows.map(r=>[r[0],r[2],r[13]==null?null:Math.round(r[13]),r[14],r[5],r[6],r[7]==null?null:Math.round(r.slice(7,12).reduce((s,v)=>s+v,0)),r[12],r[1],r[15]]);
   }
   const box=document.createElement('details'),title=document.createElement('summary'),host=document.createElement('div');
   host.id='raw-table-'+i;box.open=i===7||i===0&&rows.length>0||i===3&&!report[0].rows.length&&!report[8];title.textContent=name+' ('+rows.length+')';
   box.append(title);
   if(i===7){
    const hint=document.createElement('p');
    hint.textContent='Sales mendapat insentif dari omzet setelah retur ditambah Rp4.000 per 5 AO penuh. Rincian tarif ada di Excel, sheet SOFT HEAVEN.';
    box.append(hint);
   }
   if(i===3&&rows.length){
    const periods=rows.filter(r=>r[1].startsWith('Periode tidak terbaca')).length;
    const missing=rows.filter(r=>r[1].includes('ID tanpa target')).length;
    const hint=document.createElement('p');
    hint.textContent=[periods?periods+' periode tidak terbaca. Contoh pengisian '+period()+'.':'',missing?missing+' catatan ID tanpa target. Cocokkan kode cabang dan ID di Target Sales.':'','Rincian lengkap di Excel, sheet Validasi.'].join(' ');
    box.append(hint);
   }
   box.append(host);
   if(i===7)$('rawTables').prepend(box);else $('rawTables').append(box);
   if(rows.length)renderTable(host.id,headers,rows,Object.keys(formats||{}).filter(k=>formats[k].includes('%')).map(k=>Number(k)-1));
   else host.textContent=i===3?'Tidak ada catatan.':'Tidak ada data.';
  });
  if(report[3].unmatched){
   const {name,headers,rows}=report[3].unmatched;
   const box=document.createElement('details'),title=document.createElement('summary'),host=document.createElement('div');
   host.id='outside-target';title.textContent=name+' ('+rows.length+') • cocokkan ID dan cabang jika perlu dihitung';
   box.append(title,host);$('rawTables').append(box);renderTable(host.id,headers,rows,[]);
  }
  $('report-empty').hidden=true;
  $('rawReport').hidden=false;location.hash='laporan';$('laporan').scrollIntoView({block:'start'});
 };
 refresh();
 return refresh;
}
