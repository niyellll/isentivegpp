// Seed labels from the export headers' division values and the division recap.
// Keep different business labels separate even when they have similar names.
const known='ABC|ACEKID|BWI|CATEL|DALEZZ|DARYA|DORANG|EASTERN|EASTERN 2|FACETOLOGY|FINNA|GARAM|INACO|INACO - GPP|INACO GT|INACO MT|INAFOODS|JAMU|KANMO|KINO|KINOFOOD|LARUTAN|MAKARIZO|MARKETAMA|MAYASI|MIX KOSMETIK|MOTASA|MUJIGAE|NESTLE|NESTLE MALANG|ORE|ORIGINOTE|PADAMU|PBF|POKANA|PRISTINE|RASAKITA|SEKAWAN|SOFT HEAVEN|SOFTEX|URC|VAPE|VENTURA|VIVELLE|WH|AMH'.split('|');

export function divisionOptions(sheets){
 const labels=new Set(known);
 for(const {headers,rows} of sheets){
  const i=headers.findIndex(h=>String(h).trim().toUpperCase()==='DIVISI');
  if(i<0)continue;
  for(const row of rows){
   const label=String(row[i]??'').trim().replace(/\s+/g,' ').toUpperCase();
   if(label)labels.add(label);
  }
 }
 return [...labels].sort((a,b)=>a.localeCompare(b,'id'));
}

export function addDivisionList(book,sheets){
 const target=book.getWorksheet('Target Sales');
 if(!target)return;
 const col=target.getRow(1).values.indexOf('Divisi');
 if(col<1)return;
 const labels=divisionOptions(sheets);
 const list=book.addWorksheet('Daftar Divisi',{views:[{state:'frozen',ySplit:1,showGridLines:false}]});
 list.columns=[{width:36},{width:3},{width:64}];
 list.addRow(['Divisi',null,'Cara menambah divisi']);
 list.getRow(1).height=26;
 list.getRow(1).eachCell(c=>{
  c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF07549B'}};
  c.font={bold:true,color:{argb:'FFFFFFFF'}};
  c.alignment={vertical:'middle',indent:1};
 });
 labels.forEach((label,i)=>{
  const c=list.getCell(i+2,1);
  c.value=label;
  if(i%2===0)c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFEEF7FF'}};
 });
 list.getCell('C2').value='Isi baris kosong berikutnya di kolom A sesuai ekspor asli.';
 list.getCell('C3').value='Di Target Sales, klik sel Divisi lalu pilih dari daftar.';
 const end=labels.length+31;
 list.getCell('C4').value='Daftar mencakup kolom A sampai baris '+end+'.';
 book.definedNames.add("'Daftar Divisi'!$A$2:$A$"+end,'DaftarDivisi');
 const column=target.getColumn(col);
 column.width=Math.max(column.width||0,28);
 const last=Math.max(5000,target.rowCount+100);
 target.dataValidations.add(column.letter+'2:'+column.letter+last,{
  type:'list',formulae:['DaftarDivisi'],allowBlank:false,showErrorMessage:true,errorStyle:'stop',
  errorTitle:'Divisi belum terdaftar',error:'Pilih divisi dari daftar. Jika belum ada, tambahkan di sheet Daftar Divisi.'
 });
}
