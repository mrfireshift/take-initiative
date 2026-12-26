// Read in sequence to keep at most one PDF worker and its buffers alive.
// Nothing is saved until the GM has reviewed the entire selection.
import {MAX_SOURCE} from "./import.js";
import {PDF_LIMIT} from "./pdfLayout.js";

export async function readText(file) {
  try {return new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());}
  catch {throw Error("File non leggibile. Scegli un documento UTF-8.");}
}

export async function inspectFiles(files,parsed,prepare,{limit,signal,progress}={}) {
  if (!files.length || files.length>100) throw Error("Scegli da 1 a 100 documenti.");
  const seen=new Set(), list=[];
  let size=0;
  for (const [i,file] of files.entries()) {
    signal?.throwIfAborted();
    progress?.(i+1,files.length);
    const filename=file.name;
    try {
      const pdf=/\.pdf$/i.test(filename);
      if (file.size>(pdf?PDF_LIMIT:MAX_SOURCE)) throw Error(pdf?"Limite PDF di 16 MiB.":"Limite di 8 MiB.");
      if (limit && size+file.size>limit) throw Error("Superato il limite complessivo. Scegli un gruppo di documenti più piccolo.");
      const text=pdf?new Uint8Array(await file.arrayBuffer()):await readText(file);
      const source=await prepare(filename,text,{signal,progress:(page,count)=>progress?.(i+1,files.length,page,count)});
      if (parsed.has(source.digest)) throw Error("Edizione già presente nel taccuino.");
      if (seen.has(source.digest)) throw Error("Duplicato nella selezione.");
      size+=file.size;
      seen.add(source.digest);
      list.push({filename,source});
    } catch (e) {
      signal?.throwIfAborted();
      list.push({filename,error:e.message || "Documento non leggibile."});
    }
  }
  signal?.throwIfAborted();
  return list;
}
