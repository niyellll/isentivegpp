import * as XLSX from '@e965/xlsx';
import {parseBook} from './raw.mjs';
export function decode(name,buffer){
 const wb=XLSX.read(buffer,{type:'array',dense:true,cellDates:true,raw:true,cellFormula:false,cellHTML:false,cellText:false});
 // Both workbooks can include Target SPV. Identify a KPI sheet by its fields.
 const kpi=wb.SheetNames.some(n=>{
  const cells=wb.Sheets[n]['!data']?.[0]??[];
  const headers=new Set(cells.map(c=>String(c?.v??'').trim().toLowerCase()));
  return headers.has('metric') && ['actual','target','min_achievement'].some(h=>headers.has(h));
 });
 if(kpi && /\.xlsx$/i.test(name)){
  if(wb.SheetNames.some(n=>/^(target sales|fokus produk|invoice|omset|retur|(?:sql|atena) 0\d0 )/i.test(n)))throw Error('Pisahkan transaksi dan rekap KPI ke file berbeda.');
  return {kpi:true};
 }
 return parseBook(name,wb.SheetNames.filter(n=>!['OMSET (EDIT)','PANDUAN'].includes(n.toUpperCase())).map(n=>[n,XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:null,raw:true})]));
}
