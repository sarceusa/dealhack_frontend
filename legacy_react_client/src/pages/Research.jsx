import Tabs from '../components/Tabs.jsx';
import React,{useEffect,useState} from 'react';
import {CheckCircle2,Trash2,Plus} from 'lucide-react';
import {api} from '../lib/api.js';
import {Button,Notice,Loading,StatePill,TextField,Field} from '../components/UI.jsx';
import Modal from '../components/Modal.jsx';

// Research & context (prototype step7Research) and the pre-CIM completeness score. Interview follow-ups live in
// step 2 (components/FollowupPanel.jsx), shown once the seller has submitted.
// Research is advisory: it never blocks the CIM. Nothing here claims an external service verified a fact: findings of
// the automatic research (company website + industry web search) start unverified, like the ones typed here.
const today=()=>new Date().toISOString().slice(0,10);
const facts=n=>`${n} fact${n===1?'':'s'}`;
const day=at=>new Date(at).toLocaleDateString();
// What the automatic research did for this deal (server: deals.research.auto_status).
function AutoResearch({auto,website}){
 if(!auto?.enabled)return null;
 const parts=[];
 if(auto.website)parts.push(`company website read ${day(auto.website.at)}: ${facts(auto.website.found)}`);
 else if(website)parts.push('company website not read yet');
 if(auto.industry)parts.push(`industry and market searched ${day(auto.industry.at)} for “${auto.industry.topics.join('”, “')}”: ${facts(auto.industry.found)}`);
 return <p className="auto-research"><b>Automatic research</b> · {auto.industry||auto.website?parts.join(' · '):'runs with the interview\'s AI suggestions when the deal is created; nothing has run yet.'}</p>;
}
const sourceLink=s=>/^https?:\/\//i.test(s)?<a href={s} target="_blank" rel="noopener noreferrer">{s}</a>:s;
// `focus` (from the sidebar: research or completeness) scrolls to that section once loaded.
export default function Research({deal,setDeal,focus}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[adding,setAdding]=useState(false);
 const [form,setForm]=useState({topic:'market',finding:'',source:'',sourceFileId:'',retrievedAt:today()});
 
 const url=`/deals/${deal._id}`;
 useEffect(()=>{api.get(`${url}/research`).then(setData).catch(e=>setError(e.message))},[deal._id]);
 async function run(action,after){setBusy(true);setError('');setNotice('');try{const r=await action();setData(r);if(r.notice)setNotice(r.notice);after?.();const d=await api.get(url);setDeal(d.deal)}catch(e){setError(e.message)}finally{setBusy(false)}}
 // The search runs in the background: look again every few seconds until it ends.
 const searching=data?.research.auto?.comparables?.state==='running';
 useEffect(()=>{if(!searching)return;const timer=setInterval(()=>api.get(`${url}/research`).then(setData).catch(()=>{}),5000);return()=>clearInterval(timer)},[searching,url]);
 if(!data)return error?<Notice tone="error" inline>{error}</Notice>:<Loading/>;
 const {research,completeness}=data;
 const add=e=>{e.preventDefault();run(()=>api.post(`${url}/research`,{...form,source:form.sourceFileId?'':form.source}),()=>{setForm(f=>({...f,finding:'',source:'',sourceFileId:''}));setAdding(false)})};
 return <div className="stack">
  {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}{notice&&<Notice tone="success" onClose={()=>setNotice('')}>{notice}</Notice>}
   <Tabs key={focus||'research'} initial={focus==='completeness'?'completeness':'research'} tabs={[
    {key:'completeness',label:`Completeness score (${completeness.score}/100)`,content:<>
  <div className="panel form-panel" id="tool-completeness">
   <div className="panel-heading"><div><span className="eyebrow">BEFORE THE CIM</span><h3>Completeness score</h3><small>Weighted from the intake, interview and financial review. First-call material is optional and never blocks.</small></div><div className="score-badge"><strong>{completeness.score}</strong><small>/ 100</small></div></div>
   <table className="mini-table"><thead><tr><th>Part</th><th>Weight</th><th>Complete</th><th className="num">Points</th></tr></thead><tbody>{completeness.parts.map(p=><tr key={p.key}><td>{p.label}</td><td>{p.weight}</td><td><div className="meter"><i style={{width:`${Math.round(p.value*100)}%`}}/></div></td><td className="num">{p.points}</td></tr>)}</tbody></table>
  </div>
    </>},
    {key:'research',label:`Research (${research.verified}/${research.total} verified)`,content:<>
  <div className="panel form-panel" id="tool-research">
   <div className="panel-heading research-head"><div><span className="eyebrow">RESEARCH & CONTEXT</span><h3>Market and company research</h3><small>{research.auto?.enabled?'Research runs when the deal is created: facts from the company website and an industry web search, each with its source and the words it quotes. Check each one against its source and tick Verified; add more by hand. Advisory, it does not block the CIM.':'No research service is connected: add sourced findings by hand and verify them. Advisory, it does not block the CIM.'}</small></div><div className="tool-actions"><StatePill tone={research.reviewed?.current?'good':research.reviewed?'error':'amber'}>{research.reviewed?.current?'Reviewed':research.reviewed?'Changed since review':'Not reviewed'}</StatePill><Button onClick={()=>{setError('');setAdding(true)}}><Plus size={15}/> Add finding</Button><Button kind="outline" loading={busy} onClick={()=>run(()=>api.post(`${url}/research/review`))}><CheckCircle2 size={15}/> Mark research reviewed</Button></div></div>
   <AutoResearch auto={research.auto} website={deal.website}/>
   {research.auto?.enabled&&<div className="market-search"><p className="muted small-line"><b>Comparable market figures</b> · the CIM's market page compares brands or segments only when their figures come from one source and one period.{research.auto.comparables?.state!=='running'&&research.auto.comparables?.message?` Last search: ${research.auto.comparables.message}`:''}</p>
    <Button kind="outline" loading={searching} disabled={busy} onClick={()=>run(()=>api.post(`${url}/research/market`,{}))}>{searching?'Searching…':'Find market figures'}</Button></div>}
   <p className="muted small-line">{research.verified} of {research.total} findings verified{research.reviewed?` · reviewed ${new Date(research.reviewed.at).toLocaleString()} by ${research.reviewed.by}`:''}</p>
   <Tabs className="topic-tabs" tabs={research.topics.map(t=>({key:t.key,label:`${t.label}${t.findings.length?` (${t.findings.length})`:''}`,content:<div className="topic-card">
    <div className="topic-head"><b>{t.label}</b><StatePill tone={t.tone==='info'?'muted':t.tone}>{t.status}</StatePill></div>
    {t.internal.map((e,i)=><p className="internal-line" key={i}><small>{e.source} · {e.status}</small>{e.text.length>220?e.text.slice(0,220)+'…':e.text}</p>)}
    {t.findings.map(f=><div className="finding-row" key={f._id}><div><p>{f.finding}</p>{f.quote&&<blockquote className="finding-quote">“{f.quote}”</blockquote>}{f.unread&&!f.verified&&<small className="warn-text">DealHack could not match this quote on the page itself. Open the source and check it before you tick Verified.</small>}<small>{sourceLink(f.source)} · retrieved {f.retrievedAt}{f.by?` · added by ${f.by}`:''}{f.verified?` · verified by ${f.verifiedBy}`:''}</small></div><div className="tool-actions"><label className="checkbox-row compact"><input type="checkbox" checked={f.verified} onChange={e=>run(()=>api.patch(`${url}/research/${f._id}`,{verified:e.target.checked}))}/> Verified</label><button className="iconbtn" title="Delete finding" aria-label="Delete finding" onClick={()=>{if(confirm('Delete this finding?'))run(()=>api.del(`${url}/research/${f._id}`))}}><Trash2 size={15}/></button></div></div>)}
   </div>}))}/>
   {adding&&<Modal title="Add a finding" sub="A finding starts unverified. Tick “Verified” once you have checked it against the source." onClose={()=>setAdding(false)} foot={close=><><span className="grow"/><Button kind="outline" type="button" onClick={close}>Cancel</Button><Button loading={busy} type="submit" form="finding-form"><Plus size={15}/> Add finding</Button></>}>
   <form id="finding-form" onSubmit={add}>{error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}<div className="form-grid">
    <Field label="Topic" required><select value={form.topic} onChange={e=>setForm({...form,topic:e.target.value})}>{data.topics.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></Field>
    <TextField label="Retrieved on" type="date" required value={form.retrievedAt} onChange={v=>setForm({...form,retrievedAt:v})}/>
    <TextField label="Finding" required wide rows={3} value={form.finding} onChange={v=>setForm({...form,finding:v})} placeholder="What the source says, in your words" hint="For the market table write one figure a finding: Name: sales $1.2 billion, change -4% (what is measured, period; source)"/>
    <TextField label="Source URL" value={form.source} disabled={!!form.sourceFileId} onChange={v=>setForm({...form,source:v})} placeholder="https://…"/>
    <Field label="…or an uploaded document"><select value={form.sourceFileId} onChange={e=>setForm({...form,sourceFileId:e.target.value})}><option value="">None</option>{data.files.map(f=><option key={f._id} value={f._id}>{f.name}</option>)}</select></Field>
   </div></form></Modal>}
  </div>
    </>}]}/>
 </div>}
