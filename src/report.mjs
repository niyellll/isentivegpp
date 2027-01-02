import {weights} from './memo.mjs';

const navy='102D49',blue='205886',teal='007B76',ink='183750',white='FFFFFF',pale='EDF5FA',mint='DBF3EC',amber='FFF0CE';
const money='#,##0;[Red](#,##0);0', pct='0.00%', points='0.00';
const branches={'010':['Kenjeran','SBY-BUN'],'070':['Buntaran','SBY-BUN'],'020':['Gresik','GRS'],'030':['Gedangan','GED'],'040':['Lamongan','LMG'],'050':['Jombang','JBG'],'060':['Malang','MLG']};
const sum=(rows,i)=>rows.reduce((a,r)=>a+(r[i]??0),0);
const fx=(formula,result)=>({formula,result});
const link=(text,name)=>({text,hyperlink:"#'"+name+"'!A1"});
function paint(c,bg,fg=ink,bold=false,size=10){
 c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF'+bg}};
 c.font={name:'Calibri',size,bold,color:{argb:'FF'+fg}};
 c.alignment={vertical:'middle',horizontal:typeof c.value==='number'||c.value?.formula?'right':'left',indent:1,wrapText:true};
}
function line(s,values,bg,fg=ink,bold=false,height=23){
 const r=s.addRow(values);r.height=height;
 values.forEach((v,i)=>paint(r.getCell(i+1),bg|| (r.number%2?pale:white),fg,bold));
 return r;
}
function band(s,text,bg=navy,fg=white,size=11,height=26){
 const r=s.addRow([text]);r.height=height;
 s.mergeCells(r.number,1,r.number,s.columns.length);
 paint(r.getCell(1),bg,fg,true,size);
 return r;
}
const head=(s,v)=>line(s,v,blue,white,true,34);
function status(c){
 const ok=c.value==='Lolos';
 paint(c,ok?mint:amber,ok?'00634F':'884700',true);
}
function fmt(r,cols,format){for(const n of cols)r.getCell(n).numFmt=format}
function sheet(w,name,title,widths,label,freeze=4,left=1,color=teal){
 const s=w.addWorksheet(name,{properties:{tabColor:{argb:'FF'+color}},views:[{state:'frozen',ySplit:freeze,xSplit:left,showGridLines:false,zoomScale:85}],
 pageSetup:{orientation:'landscape',paperSize:widths.length>12?8:9,fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:'1:'+freeze,margins:{left:.25,right:.25,top:.45,bottom:.45,header:.2,footer:.2}}});
 s.columns=widths.map(width=>({width}));
 s.headerFooter.oddFooter='&LInsentif GPP  /  Simulasi&C&A&R&P / &N';
 band(s,title,navy,white,16,36);
 band(s,name==='Ringkasan'?label:link('‹   Ringkasan     /     '+label,'Ringkasan'),color,white,10,24);
 return s;
}
function filter(s,n){if(s.rowCount>n)s.autoFilter={from:{row:n,column:1},to:{row:s.rowCount,column:s.columns.length}}}
function matrix(s){
 head(s,['Peran','Kanal','Omzet','AO','FP','SL','Total','Syarat omzet','Syarat AO','Syarat visit']);
 for(const role of ['Sales','SPV'])for(const ch of ['GT','KOSMETIK','MT']){
  const r=line(s,[role,ch,...weights(ch,role.toUpperCase()),100,1,ch==='GT'?0.8:ch==='MT'?0.95:'Sesuai input','80% jika wajib']);
  fmt(r,[8,9],'0%');
  r.getCell(7).value=fx('SUM(C'+r.number+':F'+r.number+')',100);
 }
}
function branchReport(s,local,pp,sub,vals){
 const moneyFmt='"Rp" #,##0;[Red]("Rp" #,##0);"Rp 0"';
 const brief=(row,start,end,text,bg,fg,size,bold=true)=>{
  s.mergeCells(row,start,row,end);
  const c=s.getCell(row,start);c.value=text;paint(c,bg,fg,bold,size);
  c.alignment={horizontal:'left',vertical:'middle',indent:1};
  return c;
 };
 const panels=[[1,3,'OMZET SALES',vals[2],pale,navy],[4,5,'INSENTIF SALES',vals[3],mint,'006457'],[6,7,'INSENTIF SPV',vals[4],'E9E5FA','483989'],[8,9,'SCD TERPISAH',vals[5],'FFF2D9','885513']];
 s.getRow(3).height=8;s.getRow(4).height=23;s.getRow(5).height=32;
 for(const [a,b,label,total,bg,fg] of panels){
  brief(4,a,b,label,bg,fg,10);
  brief(5,a,b,total??'Belum lengkap',bg,fg,15).numFmt=moneyFmt;
 }
 s.getRow(6).height=8;
 band(s,link('Buka rincian KPI    →    '+sub+'       •       '+vals[0]+' sales     /     '+vals[1]+' SPV     /     '+vals[6]+' hasil tertahan',sub),pale,blue,11,26);
 for(const role of ['Sales','SPV']){
  const people=pp.filter(p=>p[0]===role);
  if(!people.length)continue;
  s.addRow([]).height=9;
  band(s,role==='Sales'?'01     Hasil sales':'02     Hasil supervisor',role==='Sales'?teal:'534592',white,12,27);
  head(s,['ID',role==='Sales'?'Nama sales':'Skema SPV','Kanal','Principal','Omzet neto','Skor','Status',role==='Sales'?'Tarif skor':'SCD (Rp)','Insentif (Rp)']).height=25;
  for(const p of people){
   const subset=local.filter(({r})=>r[0]===role&&r[1]===p[1]&&r[2]===p[2]);
   const held=p[6]==null;
   const personId=s.name.startsWith('KENJERAN-BUNTARAN ')?p[1]+' / '+p[2]:p[2];
   for(const {r} of subset){
    const x=line(s,[personId,role==='Sales'?(r[14]||r[2]):r[12],r[4],r[3],r[5],r[7],r[6],role==='Sales'?r[8]:r[11],r[10]],null,ink,false,32);
    const n=x.number;
    if(r[10]!=null&&role==='Sales')x.getCell(9).value=fx('IF(G'+n+'="Lolos",ROUND('+r[9]+'*H'+n+',0),0)',r[10]);
    status(x.getCell(7));paint(x.getCell(9),r[10]==null?amber:mint,ink,true,11);
    fmt(x,[5,9],money);fmt(x,[8],role==='Sales'?pct:money);
    for(const i of [3,6,7])x.getCell(i).alignment={horizontal:'center',vertical:'middle',wrapText:true};
   }
   if(subset.length>1){
    const first=s.rowCount-subset.length+1,last=s.rowCount;
    const x=line(s,[personId,'Total per orang',null,null,fx('SUM(E'+first+':E'+last+')',p[5]),null,held?'Periksa data':null,
      role==='SPV'&&!held?p[7]:null,held?null:fx('SUM(I'+first+':I'+last+')',p[6])],held?amber:pale,navy,true,26);
    fmt(x,[5,8,9],money);
   }
  }
 }
 s.addRow([]).height=9;
 band(s,'Hanya hasil lengkap masuk ke total insentif. SCD dihitung terpisah. Lihat Selisih untuk memeriksa target yang belum tercapai.',pale,ink,10,32);
}
function details(s,list){
 band(s,'Urutan kolom    /    Penjualan dan retur     •     Omzet     •     AO     •     SL     •     Fokus produk     •     Hasil',pale,ink);
 head(s,['SPV','No.','No. SR / ID','Nama','Divisi','Penjualan','Retur','Total omzet','Target omzet','% omzet','Bobot','Poin','Target AO','Aktual AO','% AO','Bobot','Poin','Target SL','Aktual SL','% SL','Bobot','Poin','Target FP','Aktual FP','% FP','Bobot','Poin','Total poin','Cabang','Kanal','Principal','Peran','Visit','Syarat','Simulasi (Rp)','SCD (Rp)']);
 for(const [i,{r,d,division}] of list.entries()){
  const [o,a,f,l]=['GT','MT','KOSMETIK'].includes(r[4])?weights(r[4],r[0].toUpperCase()):[];
  const x=line(s,[r[13]||r[2],i+1,r[2],r[14]||r[2],division,d[5],d[6],d[7],d[8],d[9],o,d[22],d[11],d[10],d[12],a,d[23],l ? 0.9 : null,d[18],l&&d[18]!=null?d[18]/.9:null,l,d[25],d[14],d[13],d[15],f,d[24],r[7],r[1],r[4],r[3],r[0],d[21],r[6],r[10],r[11]],r[0]==='SPV'?mint:null,ink,r[0]==='SPV',30);
  const n=x.number;
  x.getCell(8).value=fx('ROUND(F'+n+'-G'+n+',2)',r[5]);
  fmt(x,[6,7,8,9,23,24,35,36],money);fmt(x,[10,15,18,19,20,25,33],pct);fmt(x,[12,17,22,27],points);
  status(x.getCell(34));
 }
 filter(s,4);
}
export function buildReport(w,report,period){
 const [summary,detail,sku,issues,source,people,gaps,notes]=report;
 const [year,m]=period.split('-'),mon='JAN FEB MAR APR MEI JUN JUL AGU SEP OKT NOV DES'.split(' ')[+m-1];
 const label=mon+' '+year+'     /     GPP     •     SIMULASI 2027';
 const rows=summary.rows.map((r,i)=>({r,d:detail.rows[i],division:r[15]||r[3]}));
 const combined=rows.some(x=>x.r[1]==='010')&&rows.some(x=>x.r[1]==='070');
 const groupCode=c=>combined&&c==='070'?'010':c;
 const codes=[...new Set(rows.map(x=>groupCode(x.r[1])))].sort((a,b)=>['010','070','020','030','040','050','060'].indexOf(a)-['010','070','020','030','040','050','060'].indexOf(b));
 const index=sheet(w,'Ringkasan','Insentif sales dan supervisor    /    '+mon+' '+year,[36,12,13,19,20,20,19,15,26],label,4,0);
 band(index,issues.rows.length+' catatan validasi    •    Total hanya mencakup orang dengan hasil lengkap. SCD disajikan terpisah. Klik nama cabang untuk melihat hasil.',amber,ink,10,28);
 head(index,['Cabang','Sales','SPV','Omzet sales','Insentif sales','Insentif SPV','SCD SPV','Tertahan','Rincian KPI']);
 const groups=new Map(),totals=[];
 for(const c of codes){
  const pair=combined&&c==='010';
  const code=pair?'010 + 070':c;
  const [name,abbr]=pair?['Kenjeran-Buntaran','SBY-BUN']:branches[c]||['Cabang '+c,c];
  const tab=name.toUpperCase()+' '+mon,sub='RINCIAN '+abbr+' '+mon;
  const pp=people.rows.filter(r=>groupCode(r[1])===c),sales=pp.filter(r=>r[0]==='Sales'),spv=pp.filter(r=>r[0]==='SPV');
  const available=(list,n)=>list.some(x=>x[n]!=null)?sum(list,n):null;
  const vals=[sales.length,spv.length,sum(sales,5),available(sales,6),available(spv,6),available(spv,7),pp.filter(r=>r[6]==null).length];
  totals.push(vals);
  const row=line(index,[link(code+'  '+name,tab),...vals,link('Lihat '+abbr,sub)],null,ink,false,30);
  fmt(row,[4,5,6,7],money);for(const n of [1,9])paint(row.getCell(n),mint,teal,true);
  const local=rows.filter(x=>groupCode(x.r[1])===c);
  groups.set(sub,[...(groups.get(sub)||[]),...local]);
  const s=sheet(w,tab,name+'     /     '+mon+' '+year+'      •      '+code,[pair?23:14,24,14,22,21,10,19,17,20],label,2,0);
  branchReport(s,local,pp,sub,vals);
 }
 if(totals.length){
  const total=line(index,['Total',...'BCDEFGH'.split('').map((col,i)=>totals.every(r=>r[i]==null)?null:fx('SUM('+col+'5:'+col+(4+codes.length)+')',sum(totals,i))),null],navy,white,true,30);
  fmt(total,[4,5,6,7],money);
 }else if(report[8])band(index,'Hasil Soft Heaven tersedia di tab khusus.',pale,ink);
 else band(index,'Belum ada hasil. Periksa periode dan target di Validasi.',amber,ink);
 for(const [name,list] of groups)details(sheet(w,name,name,[20,9,17,28,22,19,18,19,19,14,11,11,13,13,14,11,11,13,13,13,11,11,18,18,13,11,11,13,12,16,24,12,13,20,19,18],label,4,4,blue),list);
 if(issues.unmatched)band(index,link(issues.unmatched.rows.length+' catatan ID tanpa target • periksa daftar di tab Di luar target','Di luar target'),amber,ink);
 index.addRow([]);band(index,'Panduan dan pemeriksaan',teal);
 function addTable(data,title=data.name){
  const {name,headers,rows,formats={},widths=[]}=data;
  const s=sheet(w,name,title,headers.map((h,i)=>widths[i]||Math.max(15,h.length+6,...rows.slice(0,300).map(r=>Math.min(42,String(r[i]??'').length+4)))),label,3,0,name==='Validasi'?'99571E':blue);
  head(s,headers);
  for(const values of rows){
   const r=line(s,values,null,ink,false,Math.max(25,17*Math.max(...values.map((v,i)=>Math.ceil(String(v??'').length/(s.getColumn(i+1).width*.79))))));
   for(const [i,f] of Object.entries(formats))r.getCell(+i).numFmt=f;
  }
  filter(s,3);
  if(!rows.length)band(s,'Tidak ada baris untuk periode ini.',pale,ink);
  band(index,link(title+'    →    '+rows.length+' baris',name),pale,blue,10);
 }
 if(issues.unmatched)addTable(issues.unmatched,'Di luar target • belum masuk perhitungan');
 if(report[8]){
  const tab='SOFT HEAVEN '+mon;
  const sh=sheet(w,tab,'Insentif Soft Heaven    /    '+mon+' '+year,[16,20,26,18,16,18,9,13,13,13,13,16,14,17,23,18,12],label,3,3);
  head(sh,[...report[8].headers,'Paraf']);
  band(index,link('Soft Heaven    →    rincian Sales, SPV dan ASM',tab),teal,white);
  for(const values of report[8].rows){
   const total=values[2]==='TOTAL INSENTIF'&&!values[15],team=!values[15]&&!total;
   const row=line(sh,[...values,null],total?navy:team?'FBE0C9':null,total?white:ink,team||total,27);
   fmt(row,[4,5,6,8,9,10,11,12,13,14],'#,##0;[Red](#,##0);"-"');
   if(total){
    paint(row.getCell(14),'FFDF65',ink,true,11);
    line(index,[values[0],'Soft Heaven',null,null,null,null,null,null,values[13]??'Periksa data'],mint,ink,true,30).getCell(9).numFmt=money;
   }
  }
  band(sh,'Neto = omzet dikurangi retur. Total sales = insentif omzet + bonus AO. Total cabang = sales + SPV + ASM.',pale,ink);
  band(sh,'Minimum per sales • omzet neto Rp3 juta dan 5 AO. Bonus sales Rp4.000 per 5 AO penuh. Total dihitung sebelum pembulatan.',pale,ink);
  band(sh,'Sales • 0,50% mulai Rp3 juta, 0,80% mulai Rp6 juta, Rp610.000 mulai Rp60 juta, Rp815.000 mulai Rp80 juta, Rp1.050.000 di atas Rp100 juta. SPV dan ASM masing-masing 50% dari insentif omzet.',pale,ink,10,36);
  if(!rows.length){
   addTable(issues,'Validasi');
   addTable(source,'Jejak sumber');
   return w;
  }
 }
 addTable(people,'Rekap per orang');
 addTable(gaps,'Selisih');
 addTable(issues,'Validasi');
 addTable(sku,'Rincian SKU fokus');
 const principals=new Map();
 for(const {r,division} of rows)if(r[0]==='Sales'){
  const k=JSON.stringify([r[1],r[3],division,r[4]]);
  if(!principals.has(k))principals.set(k,[r[1],r[3],division,r[4],0,0]);
  const a=principals.get(k);a[4]++;a[5]+=r[5];
 }
 addTable({name:'PRINCIPLE',headers:['Cabang','Principal','Divisi','Kanal','Sales','Omzet sales'],rows:[...principals.values()],formats:{6:money}},'Principal dan divisi');

 addTable({...summary,widths:[14,12,18,35,15,20,21,11,12,17,19,19,20,18,32,26,72]},'Simulasi per principal');addTable(detail,'Data perhitungan');addTable(source,'Jejak sumber');
 addTable({...notes,name:'NOTE',rows:[...notes.rows,['Hasil akhir','Tarif mengikuti skor. Jika syarat gagal, nominal nol. Nilai kosong berarti data belum cukup atau tidak berlaku.'],['Rincian','Baris SPV merangkum tim. Jangan menjumlahkan omzet SPV dan sales. Kolom % SL membandingkan aktual dengan ambang 90%.'],['Selisih','Kekurangan dihitung pada target dan penyebut saat ini. Kosong berarti data kurang atau indikator tidak berlaku.'],['Pembaruan','Ubah data sumber dan ekspor ulang dari aplikasi untuk menghitung ulang semua indikator.']]},'Catatan dan asumsi');
 const rules=sheet(w,'SIMUL','Skema perhitungan 2027',[20,18,14,12,12,12,12,18,19,19],label,3);
 matrix(rules);
 band(rules,'Pencairan setelah syarat terpenuhi',teal);
 for(const v of ['Di bawah 75 poin    /    0%','75–85 poin    /    50%','86–99 poin    /    75%','100 poin    /    100%'])band(rules,v,pale,ink);
 band(index,link('Bobot dan persentase pencairan    →    SIMUL','SIMUL'),pale,blue);
 return w;
}
