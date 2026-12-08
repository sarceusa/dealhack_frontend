import React,{useEffect,useState} from 'react';
import {Plus,Trash2,ArrowUp,ArrowDown,Download,Lock} from 'lucide-react';
import {api,downloadFile} from '../lib/api.js';
import {Button,Notice,Loading,StatePill} from '../components/UI.jsx';

// Buyer Q&A pack: anonymous questions and fact-checked answers. Approval locks a version and produces a Word file.
const blank=()=>({question:'',answer:'',status:'needs_check'});
export default function BuyerQa({deal}){
 const [qa,setQa]=useState(null),[items,setItems]=useState([]),[dirty,setDirty]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[problems,setProblems]=useState([]),[busy,setBusy]=useState(false);
 const url=`/deals/${deal._id}/qa`;
 const take=r=>{setQa(r.qa);setItems(r.qa.items.length?r.qa.items:[blank()]);setDirty(false);if(r.notice)setNotice(r.notice)};
 useEffect(()=>{api.get(url).then(take).catch(e=>setError(e.message))},[deal._id]);
 if(!qa)return error?<Notice tone="error">{error}</Notice>:<Loading/>;
 const edit=(i,patch)=>{setItems(list=>list.map((it,n)=>n===i?{...it,...patch,...('answer' in patch||'question' in patch?{status:'needs_check'}:{})}:it));setDirty(true)};
 const move=(i,d)=>{setItems(list=>{const next=[...list],j=i+d;if(j<0||j>=next.length)return list;[next[i],next[j]]=[next[j],next[i]];return next});setDirty(true)};
 async function run(action){setBusy(true);setError('');setNotice('');setProblems([]);try{take(await action())}catch(e){setError(e.message);if(e.data?.issues)setProblems(e.data.issues)}finally{setBusy(false)}}
 const save=()=>run(()=>api.patch(url,{items:items.filter(i=>i.question.trim()||i.answer.trim())}));
 const shown=problems.length?problems:qa.issues;
 return <div className="panel form-panel">
  <div className="panel-heading"><div><span className="eyebrow">BUYER Q&A PACK</span><h3>Questions buyers ask, answered anonymously</h3><small>Every answer needs a fact check before approval. The business name, owner and website must not appear.</small></div><div className="tool-actions"><StatePill tone={qa.status==='approved'?'good':qa.status==='draft'?'amber':'muted'}>{qa.status==='approved'?`Version ${qa.number} approved`:qa.status==='draft'?`Draft v${qa.number}`:'Not started'}</StatePill>{qa.approved?.fileId&&<Button kind="outline" onClick={()=>downloadFile(`/deals/${deal._id}/files/${qa.approved.fileId}`,`${deal.code||'Deal'}_Buyer_QA_v${qa.approved.number}.docx`).catch(e=>setError(e.message))}><Download size={15}/> Word v{qa.approved.number}</Button>}</div></div>
  {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}{notice&&<Notice tone="success" onClose={()=>setNotice('')}>{notice}</Notice>}
  {shown.length>0&&!dirty&&<Notice tone="warn"><b>Before approval:</b> {shown.slice(0,6).join(' · ')}{shown.length>6?` · and ${shown.length-6} more`:''}</Notice>}
  <div className="qa-list">{items.map((it,i)=><div className="qa-item" key={i}>
   <div className="qa-item-head"><b>Q{i+1}</b><div className="tool-actions"><label className="checkbox-row compact"><input type="checkbox" checked={it.status==='verified'} disabled={!it.answer.trim()} onChange={e=>edit(i,{status:e.target.checked?'verified':'needs_check'})}/> Answer fact-checked</label><button className="iconbtn" aria-label="Move up" onClick={()=>move(i,-1)}><ArrowUp size={14}/></button><button className="iconbtn" aria-label="Move down" onClick={()=>move(i,1)}><ArrowDown size={14}/></button><button className="iconbtn" aria-label="Delete question" onClick={()=>{setItems(list=>list.length>1?list.filter((_,n)=>n!==i):[blank()]);setDirty(true)}}><Trash2 size={14}/></button></div></div>
   <input value={it.question} placeholder="Question a buyer would ask" onChange={e=>edit(i,{question:e.target.value})}/>
   <textarea rows={3} value={it.answer} placeholder="Answer, from the interview and financials" onChange={e=>edit(i,{answer:e.target.value})}/>
  </div>)}</div>
  <div className="approval-bar"><div><Button kind="outline" disabled={items.length>=60} onClick={()=>{setItems(l=>[...l,blank()]);setDirty(true)}}><Plus size={15}/> Add question</Button><small>{items.length} / 60</small></div><div><Button kind="outline" loading={busy} disabled={!dirty} onClick={save}>Save draft</Button><Button loading={busy} disabled={dirty||qa.status!=='draft'} title={dirty?'Save first':''} onClick={()=>run(()=>api.post(`${url}/approve`))}><Lock size={15}/> Approve and lock</Button></div></div>
 </div>}
