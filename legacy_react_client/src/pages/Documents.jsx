import Tabs from '../components/Tabs.jsx';
import React,{useEffect,useState} from 'react';import {Navigate,Link} from 'react-router-dom';import {Download,Trash2,FileUp} from 'lucide-react';
import {api,uploadFile,dateTime} from '../lib/api.js';import {SectionHead,Notice,Loading,Empty,Button} from '../components/UI.jsx';
import {setLastDeal} from '../lib/menus.js';import DealSwitcher from '../components/DealSwitcher.jsx';import {useNavigate} from 'react-router-dom';

// Documents & uploads (prototype renderFiles): the deal's uploaded files by category, with upload and remove.
// Remove is a soft delete; the server refuses files that back a financial figure, research finding or override.
const CATEGORIES=[['financial','Financial statements','.pdf,.xls,.xlsx,.csv','25 MB · up to 30 files'],['first_call','First-call recordings & transcripts','.mp3,.m4a,.mp4,.mov,.wav,.webm,.txt,.pdf,.docx','25 MB · up to 10 files'],['supporting','Supporting documents','.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg,.pptx','25 MB · up to 30 files'],['image','Images','.png,.jpg,.jpeg','10 MB · up to 40 files']];
const size=b=>b==null?'':b<1024*1024?`${Math.max(1,Math.round(b/1024))} KB`:`${(b/1024/1024).toFixed(1)} MB`;
export default function Documents({dealId}){const [deal,setDeal]=useState(null),[error,setError]=useState(''),[msg,setMsg]=useState(null),[busy,setBusy]=useState(''),nav=useNavigate();
 useEffect(()=>{if(!dealId)return;setDeal(null);api.get(`/deals/${dealId}`).then(r=>{setDeal(r.deal);setLastDeal(r.deal)}).catch(e=>setError(e.message))},[dealId]);
 if(!dealId)return <Navigate to="/deals?pick=documents" replace/>;
 if(error&&!deal)return <Notice tone="error">{error}</Notice>;if(!deal)return <Loading/>;
 const upload=async(category,list)=>{setMsg(null);const failed=[];let last=null;for(const file of Array.from(list||[])){setBusy(category);try{last=await uploadFile(`/deals/${deal._id}/files`,file,category)}catch(e){failed.push(`${file.name}: ${e.message}`)}}setBusy('');
  if(last?.deal)setDeal(last.deal);else if(failed.length===0)return;setMsg(failed.length?{tone:'error',text:failed.join(' · ')}:{tone:'success',text:last?.notice||'Uploaded.'})};
 const remove=async f=>{if(!window.confirm(`Remove ${f.name} from this deal? It stays in the audit history.`))return;setBusy(f._id);setMsg(null);try{const r=await api.del(`/deals/${deal._id}/files/${f._id}`);setDeal(r.deal);setMsg({tone:'success',text:r.notice})}catch(e){setMsg({tone:'error',text:e.message})}finally{setBusy('')}};
 return <><SectionHead kicker={`MORE TOOLS · ${deal.code}`} title="Documents & uploads" subtitle={<>Source material for <Link to={`/deals/${deal._id}`}>{deal.companyName}</Link>. Files are stored privately; removing one keeps it in the audit history.</>} action={<DealSwitcher value={deal._id} onChange={id=>nav(`/tools/documents?deal=${id}`)}/>}/>
  {msg&&<Notice tone={msg.tone} onClose={()=>setMsg(null)}>{msg.text}</Notice>}
  <Tabs tabs={CATEGORIES.map(([key,label,accept,limit])=>{const files=deal.files.filter(f=>f.category===key);return {key,label:`${label} (${files.length})`,content:<div className="panel form-panel" key={key}><div className="panel-heading"><div><span className="eyebrow">{limit}</span><h3>{label}</h3></div><label className={'btn outline file-btn'+(busy===key?' busy':'')}><FileUp size={15}/>{busy===key?'Uploading…':'Upload'}<input type="file" multiple accept={accept} hidden disabled={!!busy} onChange={e=>{upload(key,e.target.files);e.target.value=''}}/></label></div>
   {files.length?<table className="mini-table"><thead><tr><th>File</th><th>Size</th><th>Uploaded by</th><th>Date</th><th/></tr></thead><tbody>{files.map(f=><tr key={f._id}><td><strong>{f.name}</strong></td><td>{size(f.size)}</td><td>{f.uploadedBy}</td><td>{dateTime(f.createdAt)}</td><td className="row-actions"><a className="btn ghost" href={`/api/deals/${deal._id}/files/${f._id}`}><Download size={14}/> Download</a><Button kind="outline" loading={busy===f._id} onClick={()=>remove(f)}><Trash2 size={14}/> Remove</Button></td></tr>)}</tbody></table>
    :<Empty title="No files yet" body="Upload files here or during deal creation."/>}</div>}})}/></>}
