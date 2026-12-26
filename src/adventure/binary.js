// PDF bytes are never interpreted as a file name or URL. Keep the original
// and a disposable layout locally. Export only the original, not the cache.
import {PDF_LIMIT,pdfRows} from "./pdfLayout.js";
import {sourceHash} from "../sourceHash.js";

export function encode(bytes) {
  if (bytes.toBase64) return bytes.toBase64();
  let result="";
  // Keep each chunk a multiple of three to avoid padding in the middle.
  for(let i=0;i<bytes.length;i+=24576) result+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));
  return result;
}
export function decode(text) {
  if (typeof text!=="string" || text.length>Math.ceil(PDF_LIMIT/3)*4) throw Error("Documento PDF troppo grande o non valido.");
  try {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text);
    const data=atob(text);
    const bytes=new Uint8Array(data.length);
    for(let i=0;i<data.length;i++) bytes[i]=data.charCodeAt(i);
    return bytes;
  } catch {throw Error("La copia del PDF non è leggibile.");}
}

const parse=async(bytes,options)=>(await import("./pdfReader.js")).extractPdf(bytes,options);
export async function makePdf(bytes,options,extract=parse) {
  if (!(bytes instanceof Uint8Array) || bytes.length>PDF_LIMIT) throw Error("Limite di 16 MiB per PDF.");
  const pages=await extract(bytes,options);
  const rows=pdfRows(pages);
  return {text:{data:encode(bytes),pages},layout:"auto",cache:sourceHash(JSON.stringify(pages)),rows};
}

export async function checkPdf(text,version,hash,restore,extract=parse) {
  const data=restore?text:text?.data;
  const bytes=decode(data);
  if (bytes.length>PDF_LIMIT || await hash(bytes)!==version.digest) throw Error("Verifica di integrità del PDF fallita.");
  // A transferred copy cannot supply extracted content. It must reproduce
  // the saved geometry before a link to a paragraph can become active.
  const pages=restore ? await extract(bytes) : text.pages;
  if (!Array.isArray(pages) || version.cache!==sourceHash(JSON.stringify(pages)))
    throw Error("L’indice del PDF non corrisponde alla copia. Verifica la versione del lettore.");
  return {text:{data,pages},rows:pdfRows(pages,version.layout)};
}
