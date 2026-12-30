import * as XLSX from '@e965/xlsx';
import {parseBook} from './raw.mjs';
export function decode(name,buffer){
 const wb=XLSX.read(buffer,{type:'array',dense:true,cellDates:true,raw:true,cellFormula:false,cellHTML:false,cellText:false});
 return parseBook(name,wb.SheetNames.filter(n=>!['OMSET (EDIT)','PANDUAN'].includes(n.toUpperCase())).map(n=>[n,XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:null,raw:true})]));
}
