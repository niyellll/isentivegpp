import {weights} from './memo.mjs';

const navy='102D49',blue='205886',teal='007B76',ink='183750',white='FFFFFF',pale='EDF5FA',mint='DBF3EC',amber='FFF0CE';
const money='#,##0;[Red](#,##0);"-"', pct='0.00%', points='0.00';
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
  const r=line(s,[role,ch,...weights(ch,role.toUpperCase()),100,'100%',ch==='GT'?'80%':ch==='MT'?'95%':'Sesuai input','80% jika wajib']);
  r.getCell(7).value=fx('SUM(C'+r.number+':F'+r.number+')',100);
 }
}
function person(s,rows,people,skus){
 const r=rows[0].r;
 band(s,[r[0],r[2],r[14],r[13]&&'SPV '+r[13]].filter(Boolean).join('    /    '),navy);
 head(s,['Principal','Kanal','Indikator','Target','Aktual','Capaian','Bobot','Poin','SKU / satuan','Keterangan']);
 for(const {r,d,division} of rows){
  const [o,a,f,l]=['GT','MT','KOSMETIK'].includes(r[4])?weights(r[4],r[0].toUpperCase()):[];
  const kpi=(title,t,v,ratio,w,pt,sku,note,format=money)=>{
   const row=line(s,[r[3],r[4],title,t,v,ratio,w,pt,sku,note],title==='Omzet'?pale:white,ink,title==='Omzet',29);
   if(t>0&&v!=null&&ratio!=null)row.getCell(6).value=fx('E'+row.number+'/D'+row.number,ratio);
   fmt(row,[4,5],format);fmt(row,[6],pct);fmt(row,[8],points);
  };
  kpi('Omzet',d[8],d[7],d[9],o,d[22],null,division);
  kpi('AO',d[11],d[10],d[12],a,d[23]);
  kpi('Fokus produk',d[14],d[13],d[15],f,d[24]);
  if(r[0]==='Sales')for(const x of skus.get(JSON.stringify([r[1],r[2],r[3]]))||[])
   kpi('   ↳ SKU',x[5],x[6],x[7],null,null,x[3],x[4]);
  if(l)kpi('SL',d[17],d[16],d[18],l,d[25],null,'Minimal 90%');
  if(d[20]||d[19])kpi('Visit',d[20],d[19],d[21]);
  if(r[0]==='SPV')kpi('SCD',d[26],d[27],null,null,null,null,'Aktual ≤ target',points);
 }
 band(s,'Hasil akhir   /   '+r[2],teal);
 head(s,['Principal','Kanal','Omzet neto','Dasar (Rp)','Skor','Tarif skor','Syarat','Simulasi (Rp)','SCD terpisah','Skema']);
 const start=s.rowCount+1;
 for(const {r} of rows){
  const x=line(s,[r[3],r[4],r[5],r[9],r[7],r[8],r[6],r[10],r[11],r[12]],null,ink,false,30);
  const n=x.number;
  if(r[10]!=null)x.getCell(8).value=fx('IF(G'+n+'="Lolos",ROUND(D'+n+'*F'+n+',0),0)',r[10]);
  fmt(x,[3,4,8,9],money);fmt(x,[6],pct);status(x.getCell(7));
 }
 const end=s.rowCount,hold=people[6]==null;
 const total=line(s,[hold?'Perlu ditinjau':'Total',r[2],fx('SUM(C'+start+':C'+end+')',people[5]),null,null,null,null,
 hold?null:fx('SUM(H'+start+':H'+end+')',people[6]),people[7]==null?null:fx('SUM(I'+start+':I'+end+')',people[7]),null],hold?amber:mint,ink,true,29);
 fmt(total,[3,8,9],money);s.addRow([]);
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
 const [summary,detail,sku,issues,source,people,notes]=report;
 const [year,m]=period.split('-'),mon='JAN FEB MAR APR MEI JUN JUL AGU SEP OKT NOV DES'.split(' ')[+m-1];
 const label=mon+' '+year+'     /     GPP     •     SIMULASI 2027';
 const rows=summary.rows.map((r,i)=>({r,d:detail.rows[i],division:r[15]||r[3]}));
 const codes=[...new Set(rows.map(x=>x.r[1]))].sort((a,b)=>['010','070','020','030','040','050','060'].indexOf(a)-['010','070','020','030','040','050','060'].indexOf(b));
 const index=sheet(w,'Ringkasan','Insentif sales dan supervisor    /    '+mon+' '+year,[23,12,13,19,20,20,19,15,26],label,4);
 band(index,issues.rows.length+' catatan validasi    •    Total hanya mencakup orang dengan hasil lengkap. SCD disajikan terpisah. Klik nama cabang untuk melihat hasil.',amber,ink,10,28);
 head(index,['Cabang','Sales','SPV','Omzet sales','Insentif sales','Insentif SPV','SCD SPV','Tertahan','Rincian KPI']);
 const skus=new Map(),groups=new Map(),totals=[];
 for(const row of sku.rows){const k=JSON.stringify(row.slice(0,3));if(!skus.has(k))skus.set(k,[]);skus.get(k).push(row)}
 for(const c of codes){
  const [name,abbr]=branches[c]||['Cabang '+c,c];
  const tab=name.toUpperCase()+' '+mon,sub='RINCIAN '+abbr+' '+mon;
  const pp=people.rows.filter(r=>r[1]===c),sales=pp.filter(r=>r[0]==='Sales'),spv=pp.filter(r=>r[0]==='SPV');
  const vals=[sales.length,spv.length,sum(sales,5),sum(sales,6),sum(spv,6),sum(spv,7),pp.filter(r=>r[6]==null).length];
  totals.push(vals);
  const row=line(index,[link(c+'  '+name,tab),...vals,link('Lihat '+abbr,sub)],null,ink,false,30);
  fmt(row,[4,5,6,7],money);for(const n of [1,9])paint(row.getCell(n),mint,teal,true);
  const local=rows.filter(x=>x.r[1]===c);
  groups.set(sub,[...(groups.get(sub)||[]),...local]);
  const s=sheet(w,tab,name+'   /   '+c+'     •     Hasil per orang',[24,17,20,19,18,15,19,19,22,23],label,2,2);
  matrix(s);
  band(s,link('Buka rincian transaksi dan KPI    →    '+sub,sub),pale,blue);
  for(const p of pp)person(s,local.filter(({r})=>r[0]===p[0]&&r[2]===p[2]),p,skus);
 }
 if(totals.length){
  const total=line(index,['Total',...'BCDEFGH'.split('').map((col,i)=>fx('SUM('+col+'5:'+col+(4+codes.length)+')',sum(totals,i))),null],navy,white,true,30);
  fmt(total,[4,5,6,7],money);
 }else band(index,'Belum ada hasil. Periksa periode dan target di Validasi.',amber,ink);
 for(const [name,list] of groups)details(sheet(w,name,name,[20,9,17,28,22,19,18,19,19,14,11,11,13,13,14,11,11,13,13,13,11,11,18,18,13,11,11,13,12,16,24,12,13,20,19,18],label,4,4,blue),list);
 index.addRow([]);band(index,'Panduan dan pemeriksaan',teal);
 function addTable(data,title=data.name){
  const {name,headers,rows,formats={},widths=[]}=data;
  const s=sheet(w,name,title,headers.map((h,i)=>widths[i]||Math.max(15,h.length+6,...rows.slice(0,300).map(r=>Math.min(42,String(r[i]??'').length+4)))),label,3,1,name==='Validasi'?'99571E':blue);
  head(s,headers);
  for(const values of rows){
   const r=line(s,values,null,ink,false,Math.max(25,17*Math.max(...values.map((v,i)=>Math.ceil(String(v??'').length/(s.getColumn(i+1).width*.79))))));
   for(const [i,f] of Object.entries(formats))r.getCell(+i).numFmt=f;
  }
  filter(s,3);
  if(!rows.length)band(s,'Tidak ada baris untuk periode ini.',pale,ink);
  band(index,link(title+'    →    '+rows.length+' baris',name),pale,blue,10);
 }
 addTable(people,'Rekap per orang');
 addTable(issues,'Validasi');
 addTable(sku,'Rincian SKU fokus');
 const principals=new Map();
 for(const {r,division} of rows)if(r[0]==='Sales'){
  const k=JSON.stringify([r[1],r[3],division,r[4]]);
  if(!principals.has(k))principals.set(k,[r[1],r[3],division,r[4],0,0]);
  const a=principals.get(k);a[4]++;a[5]+=r[5];
 }
 addTable({name:'PRINCIPLE',headers:['Cabang','Principal','Divisi','Kanal','Sales','Omzet sales'],rows:[...principals.values()],formats:{6:money}},'Principal dan divisi');
 const special=rows.filter(x=>/SOFTHEAVEN|SOPHAVEN|SOPHEAVEN/.test((x.r[3]+x.division).replace(/\s/g,'')));
 if(special.length)addTable({name:'SOFT HEAVEN '+mon,headers:['Peran','Cabang','ID','Nama','Principal','Omzet','Keterangan'],rows:special.map(({r})=>[r[0],r[1],r[2],r[14],r[3],r[5],'Periksa skema khusus. Nominal khusus belum dihitung.']),formats:{6:money}},'Soft Heaven • tinjau terpisah');
 addTable(summary,'Simulasi per principal');addTable(detail,'Data perhitungan');addTable(source,'Jejak sumber');
 addTable({...notes,name:'NOTE',rows:[...notes.rows,['Hasil akhir','Tarif mengikuti skor. Jika syarat gagal, nominal nol. Nilai kosong berarti data belum cukup atau tidak berlaku.'],['Rincian','Baris SPV merangkum tim. Jangan menjumlahkan omzet SPV dan sales. Kolom % SL membandingkan aktual dengan ambang 90%.'],['Pembaruan','Ubah data sumber dan ekspor ulang dari aplikasi untuk menghitung ulang semua indikator.']]},'Catatan dan asumsi');
 const rules=sheet(w,'SIMUL','Skema perhitungan 2027',[20,18,14,12,12,12,12,18,19,19],label,3);
 matrix(rules);
 band(rules,'Pencairan setelah syarat terpenuhi',teal);
 for(const v of ['Di bawah 75 poin    /    0%','75–85 poin    /    50%','86–99 poin    /    75%','100 poin    /    100%'])band(rules,v,pale,ink);
 band(index,link('Bobot dan persentase pencairan    →    SIMUL','SIMUL'),pale,blue);
 return w;
}
