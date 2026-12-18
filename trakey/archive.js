// Independent, password-protected text archives. The chat master key never leaves the browser.
const enc=new TextEncoder();
async function derive(password,salt){
  const key=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:600000,hash:"SHA-256"},key,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
const magic=enc.encode("TRKWEB01");
export async function packArchive(rows,password){
  if(password.length<12)throw Error("Use at least 12 characters.");
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const data=enc.encode(JSON.stringify(rows.map(({ts,x})=>[ts,x])));
  const sealed=await crypto.subtle.encrypt({name:"AES-GCM",iv},await derive(password,salt),data);
  return new Blob([magic,salt,iv,sealed],{type:"application/octet-stream"});
}
export async function openArchive(file,password){
  const buf=new Uint8Array(await file.arrayBuffer());
  if(buf.length<52||magic.some((x,i)=>x!==buf[i]))throw Error("Choose a Trakey Web .trk file.");
  try{
    const data=await crypto.subtle.decrypt({name:"AES-GCM",iv:buf.slice(24,36)},await derive(password,buf.slice(8,24)),buf.slice(36));
    const rows=JSON.parse(new TextDecoder().decode(data));
    if(!Array.isArray(rows)||!rows.every(r=>Array.isArray(r)&&Number.isFinite(r[0])&&typeof r[1]==="string"))throw Error();
    return rows.map(([ts,x])=>({ts,x}));
  }catch{throw Error("Incorrect archive password or damaged backup.")}
}
export function asText(rows){
  return rows.map(m=>"["+new Date(m.ts).toLocaleString()+"]\n"+m.x).join("\n\n");
}
