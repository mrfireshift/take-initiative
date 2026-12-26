// Document artwork stays in the GM notebook. Only decode selected local
// raster files, after bounding the size of the decoded surface.
import { encode, decode } from "./binary.js";

const MAX_BYTES=32*1024*1024, MAX_PREVIEW=256*1024;
const invalid=()=>{throw Error("Figura non riconosciuta o di dimensioni eccessive.");};
const fits=(width,height,max)=>width>0 && height>0 && width<=max && height<=max;

function dimensions(b) {
  if(!(b instanceof Uint8Array) || b.length<24 || b.length>MAX_BYTES)invalid();
  const data=new DataView(b.buffer,b.byteOffset,b.byteLength);
  const u32=i=>data.getUint32(i);
  if(u32(0)===0x89504e47 && u32(4)===0x0d0a1a0a && u32(8)===13 && u32(12)===0x49484452)
    return ["png",u32(16),u32(20)];
  if(b[0]===255 && b[1]===216){
    for(let i=2;i+9<b.length;){
      if(b[i++]!==255)invalid();
      while(b[i]===255)i++;
      const marker=b[i++];
      if(marker===0xda || marker===0xd9 || i+7>b.length)invalid();
      const size=data.getUint16(i);
      if(size<2 || i+size>b.length)invalid();
      if([0xc0,0xc1,0xc2].includes(marker) && size>=8)return ["jpeg",data.getUint16(i+5),data.getUint16(i+3)];
      i+=size;
    }
  }
  if(u32(0)===0x52494646 && u32(8)===0x57454250 && data.getUint32(4,true)===b.length-8 && b.length>=30){
    const type=u32(12);
    if(type===0x56503858 && !(b[20]&2)){
      const size=i=>1+b[i]+(b[i+1]<<8)+(b[i+2]<<16);
      return ["webp",size(24),size(27)];
    }
    if(type===0x56503820 && b[23]===157 && b[24]===1 && b[25]===42)
      return ["webp",data.getUint16(26,true)&16383,data.getUint16(28,true)&16383];
    if(type===0x5650384c && b[20]===47){
      const size=data.getUint32(21,true);
      return ["webp",(size&16383)+1,((size>>>14)&16383)+1];
    }
  }
  invalid();
}

export function rasterInfo(bytes,preview=false) {
  const [type,width,height]=dimensions(bytes);
  if(!fits(width,height,preview?1800:10000) || width*height>32e6 || preview && bytes.length>MAX_PREVIEW)invalid();
  return {type,width,height};
}

export function previewInfo(url) {
  if(typeof url!=="string" || url.length>Math.ceil(MAX_PREVIEW/3)*4+24 ||
      !/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(url))invalid();
  const info=rasterInfo(decode(url.slice(url.indexOf(",")+1)),true);
  if(!url.startsWith("data:image/"+info.type+";"))invalid();
  return info;
}

export async function makePreview(file,hash) {
  if(!file.size || file.size>MAX_BYTES)invalid();
  const b=new Uint8Array(await file.arrayBuffer());
  const {type}=rasterInfo(b);
  if(!file.name.toLowerCase().replace(/\.jpg$/,".jpeg").endsWith("."+type))invalid();
  const original=await hash(b);
  const image=await createImageBitmap(new Blob([b],{type:"image/"+type}));
  const canvas=document.createElement("canvas");
  try{
    if(!fits(image.width,image.height,10000) || image.width*image.height>32e6)invalid();
    const ctx=canvas.getContext("2d");
    ctx.imageSmoothingQuality="high";
    for(const [side,q] of [[1800,.87],[1600,.78],[1360,.72],[1024,.67],[720,.62],[480,.60]]){
      const scale=Math.min(1,side/Math.max(image.width,image.height));
      canvas.width=Math.max(1,Math.round(image.width*scale));
      canvas.height=Math.max(1,Math.round(image.height*scale));
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",q));
      if(blob?.size && blob.size<=MAX_PREVIEW){
        return {original,url:"data:"+blob.type+";base64,"+encode(new Uint8Array(await blob.arrayBuffer()))};
      }
    }
    invalid();
  } finally {image.close();canvas.width=canvas.height=0;}
}
