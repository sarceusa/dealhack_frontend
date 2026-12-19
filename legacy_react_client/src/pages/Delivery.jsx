import Tabs from '../components/Tabs.jsx';
import React,{useEffect,useState} from 'react';
import {Download,PackageCheck} from 'lucide-react';
import {api,downloadFile} from '../lib/api.js';
import {Button,Notice,Loading,StatePill} from '../components/UI.jsx';

// Completion bundle: one zip with the current approved deliverables and a manifest of versions.
export default function Delivery({deal}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{api.get(`/deals/${deal._id}/delivery`).then(setData).catch(e=>setError(e.message))},[deal._id,deal.updatedAt]);
 if(!data)return error?<Notice tone="error" inline>{error}</Notice>:<Loading/>;
 const download=async()=>{setBusy(true);setError('');try{await downloadFile(`/deals/${deal._id}/bundle.zip`,`${deal.code||'Deal'}_Completion_Bundle.zip`)}catch(e){setError(e.message)}finally{setBusy(false)}};
  return <Tabs tabs={[
 {key:'bundle',label:'Completion bundle',content:<>
  <div className="panel form-panel">
   <div className="panel-heading"><div><span className="eyebrow">DELIVERY</span><h3>Completion bundle</h3><small>CIM, listing copy, admin information, interview, buyer Q&A and evidence, with a manifest. Available only while the CIM and listing approvals are current.</small></div><Button loading={busy} disabled={!data.ready} onClick={download}><Download size={15}/> Download bundle (.zip)</Button></div>
   {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
   {data.ready?<Notice tone="success"><PackageCheck size={15}/> Every required deliverable is current.</Notice>:<Notice tone="warn"><b>Not ready:</b> {data.blockers.join(' · ')}</Notice>}
   <table className="mini-table"><thead><tr><th>Deliverable</th><th>Source</th><th>Status</th></tr></thead><tbody>{data.slots.map(s=><tr key={s.key}><td>{s.label}{!s.required&&<small className="muted"> (optional)</small>}</td><td>{s.source||'—'}</td><td>{s.ready?<StatePill tone="good">Ready</StatePill>:<StatePill tone={s.required?'error':'muted'}>{s.required?'Missing':'Not included'}</StatePill>} {s.detail&&<small>{s.detail}</small>}</td></tr>)}</tbody></table>
  </div>
 </>},
 {key:'emails',label:`Emails for this deal (${data.emails.length})`,content:<>
  <div className="panel form-panel"><span className="eyebrow">EMAIL OUTBOX</span><h3>Emails for this deal</h3>
   {data.emails.length?<table className="mini-table"><thead><tr><th>Created</th><th>Kind</th><th>To</th><th>Subject</th><th>Status</th></tr></thead><tbody>{data.emails.map((e,i)=><tr key={i}><td>{new Date(e.createdAt).toLocaleString()}</td><td>{e.kind}</td><td>{(e.to||[]).join(', ')}</td><td>{e.subject}</td><td><StatePill tone={e.status==='failed'?'error':e.status==='delivered'?'good':'muted'}>{e.status}</StatePill>{e.error&&<small> {e.error}</small>}</td></tr>)}</tbody></table>:<p className="muted">No emails were prepared for this deal yet.</p>}
   <p className="muted small-line">"Accepted" means the mail server took the message; it is not a delivery confirmation.</p>
  </div>
 </>}]}/>}
