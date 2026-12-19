// Django rejects POST/PATCH/DELETE without the CSRF token from its csrftoken cookie.
function csrfHeaders(method){const m=document.cookie.match(/(?:^|; )csrftoken=([^;]+)/);return method!=='GET'&&m?{'X-CSRFToken':decodeURIComponent(m[1])}:{}}
export async function request(path,method='GET',data){
 const options={method,credentials:'include',headers:csrfHeaders(method)};
 if(data!==undefined){options.headers['Content-Type']='application/json';options.body=JSON.stringify(data)}
 let response;
 try{response=await fetch('/api'+path,options)}catch{throw new Error('Cannot reach the DealHack API. Check that the Django backend is running.')}
 let payload={};try{payload=await response.json()}catch{}
 if(!response.ok){const err=new Error(payload.error||`Server error (${response.status})`);err.status=response.status;err.data=payload;throw err}
 return payload;
}
export const api={get:p=>request(p),post:(p,d)=>request(p,'POST',d),patch:(p,d)=>request(p,'PATCH',d),put:(p,d)=>request(p,'PUT',d),del:p=>request(p,'DELETE')};
// The last save as the tab closes: a small request (text: JSON, under 64 KB) the browser finishes after the page is
// gone (keepalive). Nothing comes back to the page. True when the browser took it.
export function sendOnExit(path,method,text){try{fetch('/api'+path,{method,keepalive:true,credentials:'include',headers:{...csrfHeaders(method),'Content-Type':'application/json'},body:text}).catch(()=>{});return true}catch{return false}}
export async function uploadFile(path,file,category,extra={}){const body=new FormData();body.append('file',file);if(category)body.append('category',category);for(const [k,v] of Object.entries(extra))if(v)body.append(k,v);const res=await fetch('/api'+path,{method:'POST',credentials:'include',headers:csrfHeaders('POST'),body});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||'Upload failed');return data;}
// Without a name, the file is saved under the name the server gives (Content-Disposition).
function serverFileName(res){const m=/filename="?([^";]+)"?/i.exec(res.headers.get('Content-Disposition')||'');return m?m[1]:''}
export async function downloadFile(path,name){const res=await fetch('/api'+path,{credentials:'include'});if(!res.ok){const err=await res.json().catch(()=>({}));throw new Error(err.error||'Download failed')}const blob=await res.blob();const href=URL.createObjectURL(blob);const a=document.createElement('a');a.href=href;a.download=name||serverFileName(res)||'download';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),2000)}
export function money(n,currency='USD'){return n==null||n===''?'Not set':new Intl.NumberFormat('en-US',{style:'currency',currency:currency||'USD',maximumFractionDigits:0}).format(n)}
export const BRANDS=['Website Closers','SellerForce','DealPipe'];
export const INDUSTRIES=['E-commerce','Amazon','SaaS','Agency','Wholesale','Services','Manufacturing','Other'];
export const STAGES=['Create & generate interview','Edit & send interview','Review & approve CIM','Approve listing content','Admin launch','Relaunch deal'];
export function dateTime(d){return d?new Date(d).toLocaleString(): 'Not yet'}
