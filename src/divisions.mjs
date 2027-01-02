const clean=value=>String(value??'').trim().replace(/\s+/g,' ').toUpperCase();
function invoiceSources(sheets){
 return sheets.filter(s=>/^(?:INVOICE|(?:SQL|ATENA) .+ OMSET)$/.test(clean(s.name)))
  .map(s=>({...s,index:s.headers.findIndex(h=>clean(h)==='DIVISI')})).filter(s=>s.index>=0);
}
export function divisionOptions(sheets,books=[]){
 const values=new Set();
 for(const s of invoiceSources(sheets))for(const row of s.rows)values.add(clean(row[s.index]));
 for(const b of books)for(const x of b.out)if(x.type==='INVOICE')values.add(clean(x.div));
 return [...values].filter(Boolean);
}

// Each hidden column finds its first invoice label not already listed in A.
// Single-cell array formulas work in Excel without UNIQUE or VSTACK.
function linkInvoices(book,list,sources,size){
 const last=list.getColumn(3+sources.length).letter;
 sources.forEach(({name,index},i)=>{
  const column=list.getColumn(i+4),h=column.letter;
  column.hidden=true;
  const letter=book.getWorksheet(name).getColumn(index+1).letter;
  const ref="'"+name.replaceAll("'","''")+"'!$"+letter;
  const all=ref+'$2:$'+letter+'$1048576';
  const short=ref+'$2:$'+letter+'$65536';
  const end=range=>'IFERROR(LOOKUP(2,1/('+range+'<>""),ROW('+range+')),2)';
  list.getCell(h+1).value={formula:'IF(COUNTA('+ref+'$65537:$'+letter+'$1048576)>0,'+end(all)+','+end(short)+')'};
  const range=ref+'$2:INDEX('+ref+':$'+letter+',MAX(2,'+h+'$1))';
  for(let r=2;r<=size+1;r++){
   const cell=list.getCell(h+r);
   const match='MATCH(0,COUNTIF($A$1:A'+(r-1)+',TRIM('+range+'))+(TRIM('+range+')=""),0)';
   const find='IFERROR(UPPER(TRIM(INDEX('+range+','+match+'))),"")';
   const formula=r===2?find:'IF('+h+(r-1)+'="","",'+find+')';
   cell.value={formula,shareType:'array',ref:cell.address};
  }
 });
 for(let r=2;r<=size+1;r++){
  const range='D'+r+':'+last+r;
  list.getCell('A'+r).value={formula:'IFERROR(INDEX('+range+',1,MATCH("?*",'+range+',0)),"")'};
 }
 book.calcProperties.fullCalcOnLoad=true;
}

export function addDivisionList(book,sheets,books=[]){
 const target=book.getWorksheet('Target Sales');
 if(!target)return;
 const col=target.getRow(1).values.indexOf('Divisi');
 if(col<1)return;
 const sources=invoiceSources(sheets);
 const labels=divisionOptions(sheets,sources.length?[]:books);
 if(!sources.length&&!labels.length)return;
 const list=book.addWorksheet('Daftar Divisi',{views:[{state:'frozen',ySplit:1,showGridLines:false}]});
 list.columns=[{width:36},{width:3},{width:76}];
 list.addRow(['Divisi',null,'Sumber pilihan']);
 list.getRow(1).height=26;
 list.getRow(1).eachCell(c=>{
  c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF07549B'}};
  c.font={bold:true,color:{argb:'FFFFFFFF'}};
  c.alignment={vertical:'middle',indent:1};
 });
 const size=sources.length?Math.max(200,labels.length):labels.length;
 if(sources.length)linkInvoices(book,list,sources,size);
 else labels.forEach((v,i)=>list.getCell(i+2,1).value=v);
 list.getCell('C2').value=sources.length?'Tempel invoice di sheet OMSET SQL atau Atena mulai baris 2.':'Daftar dari invoice yang diunggah saat membuat file ini.';
 list.getCell('C3').value='Pilih Divisi di Target Sales. Jangan mengubah kolom A secara manual.';
 book.definedNames.add("'Daftar Divisi'!$A$2:$A$"+(size+1),'DaftarDivisi');
 const column=target.getColumn(col);
 column.width=Math.max(column.width||0,28);
 target.dataValidations.add(column.letter+'2:'+column.letter+Math.max(5000,target.rowCount+100),{
  type:'list',formulae:['OFFSET(DaftarDivisi,0,0,MAX(1,COUNTIF(DaftarDivisi,"?*")),1)'],
  allowBlank:false,showErrorMessage:true,errorStyle:'stop',
  errorTitle:'Divisi tidak ada di invoice',error:'Pilih divisi sesuai invoice. Jika belum muncul, periksa kolom Divisi di data omzet.'
 });
}
