import Pagination from '../components/Pagination.jsx';
import Tabs from '../components/Tabs.jsx';
import {useFitPaged,useFillHeight} from '../lib/usePaged.js';
import {groupVersions} from '../lib/folderFiles.js';
import {dealFolderName} from '../lib/localFolder.js';
import {supported,savedRoot,access,chooseRoot,syncDeal,fetchBlob} from '../lib/folderSync.js';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {Folder,FolderOpen,FileDown,ExternalLink,Search,StickyNote,HardDrive,RefreshCcw,FolderSync,Archive} from 'lucide-react';
import {api,downloadFile,dateTime} from '../lib/api.js';
import {Notice,Loading,SectionHead,StatePill,Button} from '../components/UI.jsx';

const size=b=>b==null?'':b<1024*1024?`${Math.max(1,Math.round(b/1024))} KB`:`${(b/1024/1024).toFixed(1)} MB`;
const LAST='folders.lastSync';

// Deal folders (D75): every deal the user can see, each as one folder with its calls, first-call notes, seller
// interview, CIM, listing content, Q&A pack, financial statements, other documents, pictures and voice notes. The
// same folders are written to the folder the user chooses on their own computer (Documents\DealHack by default):
// DealHack\<Brand>\<Code Company>\01 Calls (Fathom) … 09 Voice notes. Chrome and Edge only; other browsers download
// a deal's folder as a ZIP.
// The deal list keeps one height, down to the bottom of the screen, whatever a search leaves in it; its rows scroll
// inside it under the search box, and the folder beside it is at least as tall (D100).
function FixedAside({children}){const room=useFillHeight(320,{exact:true,parent:true});
 return <aside className="folders-list" aria-label="Deals" ref={room.ref} style={room.style}>{children}</aside>}

export default function Folders(){
 const [params,setParams]=useSearchParams(),[deals,setDeals]=useState(null),[query,setQuery]=useState(''),[folder,setFolder]=useState(null),[error,setError]=useState('');
 const open=params.get('deal');
 useEffect(()=>{api.get('/deals').then(r=>setDeals(r.deals||[])).catch(e=>{setError(e.message);setDeals([])})},[]);
 useEffect(()=>{if(!open){setFolder(null);return}let live=true;setFolder(null);setError('');api.get(`/deals/${open}/folder`).then(r=>live&&setFolder(r.folder)).catch(e=>{if(live){setError(e.message);setFolder(false)}});return()=>{live=false}},[open]);
 const shown=useMemo(()=>(deals||[]).filter(d=>!query.trim()||`${d.code} ${d.companyName} ${d.brokerName||''}`.toLowerCase().includes(query.trim().toLowerCase())),[deals,query]),current=(deals||[]).find(d=>d._id===open);
 const local=useLocalFolder(deals);
 if(!deals)return <Loading/>;
 return <div className="folders-page"><SectionHead kicker="WORKFLOW" title="Deal folders" subtitle="Everything for each deal in one place: calls, seller interview, CIM and all content. Kept on your computer too, in your DealHack folder."/>
  {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
  <LocalFolderBar local={local}/>
  <div className="folders-layout">
   <FixedAside>
    <label className="doc-search"><Search size={14}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a deal" aria-label="Find a deal"/></label>
    {shown.length?<ul>{shown.map(d=><li key={d._id}><button type="button" className={d._id===open?'on':''} title={`${d.code} ${d.companyName}${d.status?.label?` · ${d.status.label}`:''}`} onClick={()=>setParams({deal:d._id})}>{d._id===open?<FolderOpen size={15}/>:<Folder size={15}/>}<b>{d.code} {d.companyName}</b></button></li>)}</ul>:<p className="muted">No deals found.</p>}
   </FixedAside>
   <section className="folder-view">
    {!open?<p className="muted folder-empty">Choose a deal to open its folder.</p>:folder===false?<p className="muted folder-empty">This folder could not be opened.</p>:!folder?<Loading/>:<FolderView folder={folder} status={current?.status?.label} local={local} onError={setError}/>}
   </section>
  </div>
 </div>;
}

// The folder on the user's computer: chosen once, remembered by the browser, synced when the page opens and on demand.
function useLocalFolder(deals){
 const [root,setRoot]=useState(null),[label,setLabel]=useState(()=>localStorage.getItem('folders.label')||''),[state,setState]=useState(supported()?'none':'unsupported');
 const [progress,setProgress]=useState(null),[last,setLast]=useState(()=>localStorage.getItem(LAST)||''),[error,setError]=useState(''),running=useRef(false),auto=useRef(false);
 useEffect(()=>{if(!supported())return;savedRoot().then(async h=>{if(!h)return;setRoot(h);setLabel(l=>l||`${h.name}`);setState(await access(h))}).catch(()=>{})},[]);
 const syncAll=async(handle=root)=>{if(!handle||running.current||!deals)return;running.current=true;setError('');let written=0;
  try{for(let i=0;i<deals.length;i++){setProgress({done:i,total:deals.length,written});const f=(await api.get(`/deals/${deals[i]._id}/folder`)).folder;written+=(await syncDeal(handle,f,fetchBlob)).written}
   const at=new Date().toISOString();setLast(at);localStorage.setItem(LAST,at);setProgress({done:deals.length,total:deals.length,written,finished:true})}
  catch(e){setError(e.message)}finally{running.current=false}};
 // Sync by itself once per visit when the folder is already allowed.
 useEffect(()=>{if(state==='granted'&&root&&deals&&!auto.current){auto.current=true;syncAll(root)}},[state,root,deals]);
 const choose=async()=>{setError('');try{const {root:h,shown}=await chooseRoot();setRoot(h);setLabel(shown);localStorage.setItem('folders.label',shown);setState('granted');auto.current=true;await syncAll(h)}catch(e){if(e.name!=='AbortError')setError(e.message)}};
 const reconnect=async()=>{const s=await access(root,true);setState(s);if(s==='granted'){auto.current=true;await syncAll(root)}};
 const one=async folder=>{if(!root||state!=='granted')return null;return syncDeal(root,folder,fetchBlob)};
 return {root,label,state,progress,last,error,setError,choose,reconnect,syncAll:()=>syncAll(),one,busy:running.current};
}

function LocalFolderBar({local}){
 const {state,label,progress,last,error}=local,working=progress&&!progress.finished;
 return <div className="local-folder-bar">
  <HardDrive size={18}/>
  <div className="local-folder-text">
   {state==='unsupported'?<><b>Your browser cannot write to a folder on your computer</b><small>Open DealHack in Chrome or Edge to keep the deal folders in Documents\DealHack, or download a deal's folder as a ZIP.</small></>
    :!local.root?<><b>Keep these folders on your computer</b><small>Choose your Documents folder (or any folder): DealHack makes a DealHack folder there with one folder per deal.</small></>
    :<><b>Local folder: {label||'DealHack'}</b><small>{working?`Writing deal ${progress.done+1} of ${progress.total} · ${progress.written} file${progress.written===1?'':'s'} written`
      :state==='granted'?`${progress?.finished?`${progress.written} file${progress.written===1?'':'s'} written · `:''}${last?`Last synced ${dateTime(last)}`:'Not synced yet'}`:'The browser needs your permission again to write to this folder.'}</small></>}
   {error&&<Notice tone="error" onClose={()=>local.setError('')}>{error}</Notice>}
  </div>
  {state!=='unsupported'&&<div className="local-folder-actions">
   {local.root&&state==='granted'&&<Button kind="outline" loading={working} onClick={local.syncAll}><RefreshCcw size={15}/> Sync now</Button>}
   {local.root&&state!=='granted'&&<Button onClick={local.reconnect}><FolderSync size={15}/> Reconnect folder</Button>}
   <Button kind={local.root?'ghost':'primary'} onClick={local.choose}><HardDrive size={15}/> {local.root?'Change folder':'Choose folder'}</Button>
  </div>}
 </div>;
}

// One tab per kind of content (no long page to scroll); the formats of one document share a row.
function FolderView({folder,status,local,onError}){
 const {deal}=folder,files=folder.sections.reduce((n,s)=>n+s.files.length,0),[busy,setBusy]=useState(''),[note,setNote]=useState('');
 const get=f=>downloadFile(`/deals/${deal._id}/files/${f._id}`,f.name).catch(e=>onError(e.message));
 const path=['DealHack',...dealFolderName(deal)].join('\\');
 const syncThis=async()=>{setBusy('sync');setNote('');try{const r=await local.one(folder);setNote(r?`${r.written} file${r.written===1?'':'s'} written to ${local.label||'DealHack'}\\${r.path}`:'')}catch(e){onError(e.message)}finally{setBusy('')}};
 const zip=async()=>{setBusy('zip');try{await downloadFile(`/deals/${deal._id}/folder.zip`)}catch(e){onError(e.message)}finally{setBusy('')}};
 const calls=[...folder.calls.map(c=>({key:c._id,main:c.title,sub:`${c.startedAt?dateTime(c.startedAt):''}${c.externals?.length?` · ${c.externals.map(p=>p.name||p.email).join(', ')}`:''}`,
   action:c.shareUrl&&<a className="plain-link" href={c.shareUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={13}/> Fathom</a>})),
  ...folder.notes.map(n=>({key:n._id,main:<><StickyNote size={13}/> {n.name}</>,sub:n.link||(n.text.length>160?n.text.slice(0,160)+'…':n.text)}))];
 const tabs=[{key:'calls',label:`Calls (${calls.length})`,content:<PagedRows rows={calls} empty="No Fathom calls yet. Connect Fathom in Preferences to bring calls in."/>},
  folder.interview&&{key:'interview',label:'Seller interview',content:<PagedRows rows={[{key:'interview',main:`Seller Interview (v${folder.interview.version})`,
   sub:<StatePill>{folder.interview.status.replace('_',' ')}</StatePill>,action:<button type="button" className="plain-link" onClick={()=>downloadFile(folder.interview.download).catch(e=>onError(e.message))}><FileDown size={13}/> Word</button>}]}/>},
  ...folder.sections.filter(s=>s.files.length).map(s=>{const rows=groupVersions(s.files);return {key:s.key,label:`${s.label} (${rows.length})`,
   content:<PagedRows rows={rows.map((r,i)=>({key:r.name+i,main:r.name,sub:`${dateTime(r.createdAt)}${r.files.length===1&&r.files[0].file.size?` · ${size(r.files[0].file.size)}`:''}${r.uploadedBy?` · ${r.uploadedBy}`:''}`,
    action:<span className="folder-formats">{r.files.map(x=><button type="button" key={x.file._id} className="plain-link" title={`Download ${x.file.name}${x.file.size?` (${size(x.file.size)})`:''}`} onClick={()=>get(x.file)}><FileDown size={13}/> {x.ext}</button>)}</span>}))}/>}})].filter(Boolean);
 return <>
  <header className="folder-head"><FolderOpen size={20}/><div><h2>{deal.code} {deal.company}</h2><small>{status&&<StatePill>{status}</StatePill>} {deal.broker?`Broker: ${deal.broker} · `:''}{folder.calls.length} call{folder.calls.length===1?'':'s'} · {files} file{files===1?'':'s'}</small>
   <small className="folder-path" title="Where this deal's folder is kept on your computer"><HardDrive size={12}/> {path}</small></div>
   <span className="folder-head-actions">{local.root&&local.state==='granted'&&<Button kind="outline" loading={busy==='sync'} onClick={syncThis}><RefreshCcw size={14}/> Sync this deal</Button>}
    <Button kind="ghost" loading={busy==='zip'} onClick={zip} title="Download this deal's folder as a ZIP"><Archive size={14}/> ZIP</Button>
    <Link className="btn outline" to={`/deals/${deal._id}`}>Open deal</Link></span></header>
  {note&&<Notice tone="success" onClose={()=>setNote('')}>{note}</Notice>}
  <Tabs key={deal._id} className="folder-tabs" tabs={tabs}/>
 </>;
}

function PagedRows({rows,empty}){
 const pg=useFitPaged(rows);
 if(!rows.length)return <p className="muted folder-empty">{empty||'Nothing here yet.'}</p>;
 return <><ul className="folder-rows" ref={pg.ref} style={pg.style}>{pg.rows.map(r=><li key={r.key}><span><b>{r.main}</b><small>{r.sub}</small></span>{r.action}</li>)}</ul><Pagination {...pg} onChange={pg.setPage}/></>;
}
