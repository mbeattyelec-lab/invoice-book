/* Keeps everything on this device, in the browser's own database. Nothing is sent anywhere. */
{
const open=new Promise((ok,no)=>{const r=indexedDB.open('invoice-book',1);r.onupgradeneeded=()=>r.result.createObjectStore('docs');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
open.catch(()=>{});
const listeners=new Set(),bus='BroadcastChannel' in self?new BroadcastChannel('invoice-book'):null;
const tell=()=>listeners.forEach(f=>f());
if(bus)bus.onmessage=tell;
const err=say=>Object.assign(new Error(say),{say});
/* run f(store, all) in one transaction, so a save either happens whole or not at all */
async function tx(mode,f){const d=await open;return new Promise((ok,no)=>{const t=d.transaction('docs',mode),s=t.objectStore('docs');let out,bad;
 const k=s.getAllKeys(),v=s.getAll();
 v.onsuccess=()=>{try{out=f(s,new Map(k.result.map((x,i)=>[x,v.result[i]])))}catch(e){bad=e;t.abort()}};
 t.oncomplete=()=>{if(mode==='readwrite'){tell();bus?.postMessage(1)}ok(out)};
 t.onabort=t.onerror=()=>no(bad||(t.error?.name==='QuotaExceededError'?err('This device is out of storage space.'):err('That could not be saved on this device. Try again.')))})}
const plain=x=>JSON.parse(JSON.stringify(x));
const snap=(p,x)=>({id:p.split('/').pop(),exists:x!==undefined,data:()=>x,metadata:{fromCache:false}});
const pick=(all,c)=>[...all].filter(([k])=>k.startsWith(c+'/')).map(([k,x])=>snap(k,x));
let asked=false;const keep=()=>{if(!asked){asked=true;navigator.storage?.persist?.().catch(()=>{})}};
const watch=(read,next,bad)=>{let live=true;const f=()=>read().then(s=>live&&next(s),e=>live&&bad?.(e));listeners.add(f);f();return()=>{live=false;listeners.delete(f)}};
function col(c,field,n){const q={orderBy:f=>col(c,f,n),limit:m=>col(c,field,m),
 get:()=>tx('readonly',(s,all)=>{let d=pick(all,c);if(field)d.sort((a,b)=>(b.data()[field]??-1)-(a.data()[field]??-1));return{docs:n?d.slice(0,n):d,metadata:{fromCache:false}}}),
 onSnapshot:(a,b)=>watch(q.get,a,b)};return q}
function doc(p){const r={
 get:()=>tx('readonly',(s,all)=>snap(p,all.get(p))),
 set:x=>{keep();return tx('readwrite',s=>{s.put(plain(x),p)})},
 update:x=>tx('readwrite',(s,all)=>{const old=all.get(p);if(!old)throw err('That has been deleted.');
  if(x.num)for(const[k,v]of all)if(k!==p&&k.startsWith('invoices/')&&v.num===x.num)throw err('That number has just been used. Press Issue again.');
  if(old.status!=='draft'&&'lines' in x)throw err('This invoice is already issued, so it is locked.');
  s.put({...old,...plain(x)},p)}),
 delete:()=>tx('readwrite',s=>{s.delete(p)}),
 acquire:async()=>({acquired:true}),
 onSnapshot:(a,b)=>watch(r.get,a,b)};return r}
const phone=/iPhone|iPad|iPod|Android/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
const TYPES={pdf:'application/pdf',csv:'text/csv',json:'application/json'};
/* phones get the share sheet (Mail, WhatsApp, Files); computers get a normal download */
async function save({filename,data}){const type=TYPES[filename.split('.').pop()],f=new File([data],filename,{type});
 if(phone&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]})}catch(e){throw e.name==='AbortError'?{code:'declined'}:e}return{status:'saved'}}
 toDisk(filename,f);return{status:'saved'}}
function toDisk(filename,data){const f=data instanceof File?data:new File([data],filename,{type:TYPES[filename.split('.').pop()]});
 const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
const KEY=/^(?:(?:invoices|clients|items)\/\w{1,40}|business\/main)$/;
window.local={phone,android:/Android/.test(navigator.userAgent),toDisk,
 dump:()=>tx('readonly',(s,all)=>({app:'invoice-book',version:1,made:new Date().toISOString(),docs:Object.fromEntries([...all].filter(([k])=>KEY.test(k)))})),
 check(b){const e=Object.entries(b?.docs||{}),obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  if(b?.app!=='invoice-book'||!obj(b.docs)||!e.every(([k,v])=>KEY.test(k)&&obj(v)&&(!k.startsWith('invoices/')||Array.isArray(v.lines)&&v.lines.every(obj))&&(!k.startsWith('clients/')||typeof v.name==='string')&&(!k.startsWith('items/')||typeof v.d==='string')))throw err('That is not an Invoice book backup.');
  return b},
 load:b=>tx('readwrite',s=>{s.clear();for(const[k,v]of Object.entries(b.docs))s.put(v,k)}),
 db:{doc,collection:c=>col(c)},downloads:{save}};
}
