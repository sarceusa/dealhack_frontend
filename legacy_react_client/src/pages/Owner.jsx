import Modal from '../components/Modal.jsx';
import {MonthlyReport,QualityBenchmarks,LaunchReadiness,QaAgent} from './Reports.jsx';
import Tabs from '../components/Tabs.jsx';
import PagedTable from '../components/PagedTable.jsx';
import React,{useState} from 'react';import {useSearchParams,useNavigate} from 'react-router-dom';
import {Lightbulb,Save} from 'lucide-react';
import {api,dateTime,downloadFile,uploadFile} from '../lib/api.js';
import {SectionHead,Notice,Loading,Stat,StatePill,Button,TextField} from '../components/UI.jsx';
import {useLoad,Fail,ProposalTable,actOnProposal} from './Management.jsx';

// Owner console: open client decisions and pending corrections, the audit trail, learning from repeated CIM
// revisions, and AI cost with budget limits.
// `page` is the /owner/:tab menu entry (lib/menus.js OWNER_PAGES): Approvals = pending corrections, Open decisions =
// the client decision log, Deal workflow review = the audit trail.
const TABS=['approvals','decisions','audit','learning','costs','report','quality','launch','overview','health','rules','requirements','calls'];
export default function Owner({page}){const tab=TABS.includes(page?.tab)?page.tab:'approvals';
 return <><SectionHead kicker={page?.group||'EXECUTIVE'} title={page?.name||'Approvals'}/>
  {(tab==='approvals'||tab==='decisions')&&<Decisions part={tab}/>}{tab==='audit'&&<Audit/>}{tab==='calls'&&<CallServices/>}{tab==='learning'&&<Learning/>}{tab==='costs'&&<Costs/>}{tab==='report'&&<MonthlyReport/>}{tab==='quality'&&<QualityBenchmarks/>}{tab==='launch'&&<LaunchReadiness/>}{tab==='overview'&&<GlobalOverview/>}{tab==='health'&&<Tabs tabs={[{key:'checks',label:'Health checks',content:<Health/>},{key:'qa',label:'QA runs & incidents',content:<QaAgent part="qa"/>},{key:'deploy',label:'Changes & deployment',content:<QaAgent part="deploy"/>},{key:'backup',label:'Deal export & import',content:<Backup/>}]}/>}{tab==='rules'&&<Rules/>}{tab==='requirements'&&<Requirements/>}
 </>}

function Decisions({part}){const [data,error,setData]=useLoad('/owner/decisions'),[msg,setMsg]=useState(null);if(error)return <Fail error={error}/>;if(!data)return <Loading/>;
 const open=data.decisions.filter(d=>!d.decided).length;
 const act=async(p,status)=>{try{if(await actOnProposal(p,status)){const r=await api.get('/owner/decisions');setData(r)}}catch(e){setMsg(e.message)}};
 return <div className="stack">{msg&&<Notice tone="error" onClose={()=>setMsg(null)}>{msg}</Notice>}
  {part==='approvals'&&<div className="panel form-panel"><span className="eyebrow">PENDING CORRECTIONS</span><h3>Awaiting your approval</h3><ProposalTable proposals={data.proposals} act={act} isOwner/></div>}
  {part==='decisions'&&<div className="panel form-panel"><div className="panel-heading"><div><span className="eyebrow">CLIENT DECISIONS</span><h3>Open questions</h3><small>From the decision log. Recording a decision here does not change the system's behaviour by itself; file a correction for that.</small></div><StatePill tone={open?'amber':'good'}>{open} open</StatePill></div>
   <PagedTable className="mini-table decisions-table" items={data.decisions} head={<thead><tr><th>#</th><th>Question</th><th>Decision</th><th/></tr></thead>} row={d=><DecisionRow key={d._id} d={d} onSaved={nd=>setData({...data,decisions:data.decisions.map(x=>x._id===nd._id?nd:x)})}/>}/></div>}</div>}
// One open question as a table row; "Record decision" opens the text in a window.
function DecisionRow({d,onSaved}){const [text,setText]=useState(d.decision||''),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[open,setOpen]=useState(false);
 const save=async()=>{setBusy(true);setErr('');try{onSaved((await api.patch(`/owner/decisions/${d._id}`,{decision:text})).decision);setOpen(false)}catch(e){setErr(e.message)}finally{setBusy(false)}};
 return <tr><td><b>{d.code}</b></td><td><span className="clamp2" title={d.question}>{d.question}</span><small className="muted clamp1" title={d.impact}>{d.impact}</small></td><td>{d.decided?<><StatePill tone="good">Decided</StatePill><small className="clamp1" title={d.decision}>{d.decision}</small></>:<StatePill tone="amber">Open</StatePill>}</td>
  <td className="r"><Button kind="outline" onClick={()=>setOpen(true)}>{d.decided?'Change':'Record decision'}</Button>
  {open&&<Modal className="decision-modal" title={`${d.code}: record the decision`} sub={d.question} onClose={()=>setOpen(false)} foot={close=><><span className="grow"/><Button kind="outline" onClick={close}>Cancel</Button><Button loading={busy} disabled={!text.trim()} onClick={save}>Save decision</Button></>}>
   {err&&<Notice tone="error">{err}</Notice>}<p className="muted small-line">{d.impact}{d.decided&&` · decided ${dateTime(d.decidedAt)} by ${d.decidedBy}`}</p>
   <label className="formfield"><span className="fieldlabel">Decision</span><textarea className="decision-text" rows={8} autoFocus value={text} placeholder="The client's decision" onChange={e=>setText(e.target.value)}/></label></Modal>}</td></tr>}
function Audit(){const nav=useNavigate(),[deal,setDeal]=useState(''),[action,setAction]=useState('');const q=new URLSearchParams({...(deal&&{deal}),...(action&&{action})}).toString();const [data,error]=useLoad(`/owner/audit${q?`?${q}`:''}`);
 if(error)return <Fail error={error}/>;
 return <div className="panel form-panel"><div className="panel-heading"><div><span className="eyebrow">AUDIT TRAIL</span><h3>Latest 200 events</h3><small>Append-only. The database rejects edits and deletions.</small></div><div className="tool-actions"><select value={deal} onChange={e=>setDeal(e.target.value)}><option value="">All deals</option>{(data?.deals||[]).map(d=><option key={d._id} value={d._id}>{d.label}</option>)}</select><input placeholder="Action starts with…" value={action} onChange={e=>setAction(e.target.value)}/></div></div>
  {!data?<Loading/>:data.events.length?<PagedTable className="mini-table" items={data.events} head={<thead><tr><th>When</th><th>Who</th><th>Action</th><th>Deal</th><th>Details</th></tr></thead>} row={e=><tr key={e._id}><td>{dateTime(e.at)}</td><td>{e.actor}</td><td><code>{e.action}</code></td><td>{e.dealId?<button className="plain-link" onClick={()=>nav(`/deals/${e.dealId}`)}>{e.deal}</button>:'—'}</td><td>{Object.keys(e.data||{}).length?<small className="audit-data clamp2" title={JSON.stringify(e.data,null,1)}>{JSON.stringify(e.data)}</small>:null}</td></tr>}/>:<p className="muted">No matching events.</p>}</div>}

function Learning(){const [data,error,setData]=useLoad('/owner/learning'),[msg,setMsg]=useState(null),[busy,setBusy]=useState('');if(error)return <Fail error={error}/>;if(!data)return <Loading/>;
 const propose=async c=>{setBusy(c.title);setMsg(null);try{setData(await api.post('/owner/learning',{category:c.category,scope:c.scope,key:c.key}));setMsg({tone:'success',text:`"${c.title.replace(/^Learning: /,'')}" filed as a correction for approval.`})}catch(e){setMsg({tone:'error',text:e.message})}finally{setBusy('')}};
 return <div className="panel form-panel"><span className="eyebrow">LEARNING</span><h3>Repeated CIM revision requests</h3><p className="muted small-line">A correction requested in at least {data.threshold} different deals becomes a candidate permanent improvement: for an industry, deals of that industry; for a brand, deals of that brand. Corrections for one company are never proposed. Proposing it files a correction; nothing changes until it is approved and deployed.</p>{msg&&<Notice tone={msg.tone} onClose={()=>setMsg(null)}>{msg.text}</Notice>}
  {data.categories.length?<table className="mini-table"><thead><tr><th>Category</th><th>Applies to</th><th>Deals</th><th>Requests</th><th>Status</th><th/></tr></thead><tbody>{data.categories.map(c=><tr key={c.title}><td><b>{c.category}</b></td><td>{c.label}</td><td>{c.deals}</td><td>{c.requests}</td><td>{c.proposed?<StatePill tone="good">Proposed</StatePill>:c.candidate?<StatePill tone="amber">Candidate</StatePill>:<StatePill>Below threshold</StatePill>}</td><td>{c.candidate&&!c.proposed&&<Button kind="outline" loading={busy===c.title} onClick={()=>propose(c)}><Lightbulb size={14}/> Propose improvement</Button>}</td></tr>)}</tbody></table>:<p className="muted">No categorised CIM revision requests yet. Brokers choose a correction category when requesting a revision in step 3.</p>}</div>}

const usd=n=>n==null?'—':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:4}).format(n);
function Costs(){const [data,error,setData]=useLoad('/owner/costs'),[msg,setMsg]=useState(null);if(error)return <Fail error={error}/>;if(!data)return <Loading/>;
 const saved=r=>{setData(r);setMsg({tone:'success',text:r.notice})};const failed=e=>setMsg({tone:'error',text:e.message});
 return <div className="stack">{msg&&<Notice tone={msg.tone} onClose={()=>setMsg(null)}>{msg.text}</Notice>}
  <div className="stat-grid"><Stat label="AI spend charged to deals" value={usd(data.totals.cost)}/><Stat label="AI calls" value={data.totals.calls}/><Stat label="Input tokens" value={data.totals.inputTokens.toLocaleString()}/><Stat label="Output tokens" value={data.totals.outputTokens.toLocaleString()}/></div>
  {data.development?.calls>0&&<p className="muted small-line">Development (not charged to deals): {data.development.calls} call{data.development.calls===1?'':'s'}, {usd(data.development.cost)}. Left out of every total below.</p>}
   <Tabs tabs={[{key:'budgets',label:'Brand budgets',content:<div className="panel form-panel"><span className="eyebrow">BRAND DEFAULTS</span><h3>Per-deal AI budget</h3><p className="muted small-line">The limits apply to every deal of the brand that has no limit of its own. Passing the soft limit, or reaching the hard limit (AI calls that would pass it are refused), tells the broker, the brand's admins and the owners in the app, and emails the alert addresses once per limit.</p>{data.brands.map(b=><BrandBudget key={b._id} brand={b} onSaved={saved} onError={failed}/>)}</div>},
    {key:'deals',label:'Deals',content:<div className="panel form-panel"><span className="eyebrow">BY DEAL</span><h3>Spend and deal limits</h3>{data.byDeal.length?<table className="mini-table"><thead><tr><th>Deal</th><th className="num">Calls</th><th className="num">Spend</th><th>Soft / hard limit (USD)</th></tr></thead><tbody>{data.byDeal.map(d=><DealBudget key={d.dealId} d={d} onSaved={saved} onError={failed}/>)}</tbody></table>:<p className="muted">No AI calls recorded yet.</p>}</div>},
    {key:'agents',label:'By agent & workflow',content:<div className="panel form-panel cost-split"><div><span className="eyebrow">BY AGENT</span><table className="mini-table"><thead><tr><th>Agent</th><th className="num">Calls</th><th className="num">Tokens</th><th className="num">Spend</th></tr></thead><tbody>{(data.byAgent||[]).map(a=><tr key={a.agent}><td>{a.agent}</td><td className="num">{a.calls}</td><td className="num">{a.tokens.toLocaleString()}</td><td className="num">{usd(a.cost)}</td></tr>)}</tbody></table></div><div><span className="eyebrow">BY WORKFLOW</span><table className="mini-table"><thead><tr><th>Workflow</th><th className="num">Calls</th><th className="num">Tokens</th><th className="num">Spend</th></tr></thead><tbody>{(data.byWorkflow||[]).map(w=><tr key={w.workflow}><td>{w.workflow}</td><td className="num">{w.calls}</td><td className="num">{w.tokens.toLocaleString()}</td><td className="num">{usd(w.cost)}</td></tr>)}</tbody></table></div></div>},
    {key:'tasks',label:'By task & month',content:<div className="panel form-panel cost-split"><div><span className="eyebrow">BY TASK</span><table className="mini-table"><tbody>{data.byTask.map(t=><tr key={t.task}><td>{t.task}</td><td className="num">{t.calls}</td><td className="num">{usd(t.cost)}</td></tr>)}</tbody></table></div><div><span className="eyebrow">BY MONTH</span><table className="mini-table"><tbody>{data.byMonth.map(m=><tr key={m.month}><td>{m.month}</td><td className="num">{m.calls}</td><td className="num">{usd(m.cost)}</td></tr>)}</tbody></table></div></div>}]}/>
 </div>}
function BrandBudget({brand,onSaved,onError}){const r=brand.budgetRules||{};const [f,setF]=useState({dealSoftUsd:r.dealSoftUsd??'',dealHardUsd:r.dealHardUsd??'',alertEmails:(r.alertEmails||[]).join(', ')}),[busy,setBusy]=useState(false);
 const save=async e=>{e.preventDefault();setBusy(true);try{onSaved(await api.patch(`/owner/budgets/${brand._id}`,f))}catch(err){onError(err)}finally{setBusy(false)}};
 return <form className="budget-row" onSubmit={save}><b>{brand.name}</b><TextField label="Soft (USD)" type="number" min="0" step="0.01" value={f.dealSoftUsd} onChange={v=>setF({...f,dealSoftUsd:v})}/><TextField label="Hard (USD)" type="number" min="0" step="0.01" value={f.dealHardUsd} onChange={v=>setF({...f,dealHardUsd:v})}/><TextField label="Alert emails" value={f.alertEmails} onChange={v=>setF({...f,alertEmails:v})} placeholder="owner@…"/><Button type="submit" kind="outline" loading={busy}>Save</Button></form>}
function DealBudget({d,onSaved,onError}){const [soft,setSoft]=useState(d.soft??''),[hard,setHard]=useState(d.hard??''),[busy,setBusy]=useState(false);
 const over=d.hard!=null&&d.cost>=d.hard,near=d.soft!=null&&d.cost>=d.soft;
 const save=async()=>{setBusy(true);try{onSaved(await api.patch(`/owner/deals/${d.dealId}/budget`,{soft,hard}))}catch(e){onError(e)}finally{setBusy(false)}};
 return <tr><td>{d.deal}</td><td className="num">{d.calls}</td><td className="num">{usd(d.cost)} {over?<StatePill tone="error">At hard limit</StatePill>:near?<StatePill tone="amber">Over soft</StatePill>:null}</td><td><div className="limit-inputs"><input type="number" min="0" step="0.01" aria-label="Soft limit" value={soft} onChange={e=>setSoft(e.target.value)}/><input type="number" min="0" step="0.01" aria-label="Hard limit" value={hard} onChange={e=>setHard(e.target.value)}/><Button kind="outline" loading={busy} onClick={save}>Save</Button></div></td></tr>}

// Global overview: deals by brand and stage, approvals waiting, failures, AI spend this month.
function GlobalOverview(){const nav=useNavigate(),[data,error]=useLoad('/owner/overview');if(error)return <Fail error={error}/>;if(!data)return <Loading/>;
 return <div className="stack"><div className="stat-grid"><Stat label="Deals" value={data.total} sub={`${data.createdLast30} in 30 days`}/><Stat label="Approvals waiting" value={data.pendingApprovals}/><Stat label="Open decisions" value={data.openDecisions}/><Stat label="Failed jobs" value={data.failedJobs}/><Stat label="Failed emails" value={data.failedEmails}/><Stat label="Active users" value={data.users}/></div>
  <div className="panel form-panel"><h3>Deals by brand and stage</h3><div className="table-scroll"><table className="mini-table"><thead><tr><th>Brand</th>{data.stages.map(s=><th key={s} className="num">{s}</th>)}<th className="num">Total</th><th className="num">AI spend (month)</th></tr></thead><tbody>{data.brands.map(b=><tr key={b.brand}><td>{b.brand}</td>{data.stages.map(s=><td key={s} className="num">{b.stages[s]||'·'}</td>)}<td className="num"><b>{b.total}</b></td><td className="num">${b.aiSpendMonth.toFixed(2)}</td></tr>)}</tbody></table></div>
   <div className="tool-actions"><Button kind="outline" onClick={()=>nav('/owner/approvals')}>Approvals</Button><Button kind="outline" onClick={()=>nav('/owner/health')}>System health</Button></div></div></div>}

const HEALTH_TONE={ok:'good',warn:'amber',error:'error'};
function Health(){const [data,error,,reload]=useLoad('/owner/health');if(error)return <Fail error={error}/>;if(!data)return <Loading/>;
 return <div className="panel form-panel"><div className="panel-heading"><div><span className="eyebrow">SYSTEM</span><h3>Health checks</h3><small>Checked {dateTime(data.checkedAt)}</small></div><div className="tool-actions"><StatePill tone={HEALTH_TONE[data.state]}>{data.state}</StatePill><Button kind="outline" onClick={reload}>Check again</Button></div></div>
  <table className="mini-table"><tbody>{data.checks.map(c=><tr key={c.name}><td><b>{c.name}</b></td><td><StatePill tone={HEALTH_TONE[c.state]}>{c.state}</StatePill></td><td>{c.detail}</td></tr>)}</tbody></table></div>}

// Owner-only backup of one deal: export JSON, import as a NEW deal copy (the original is never overwritten).
function Backup(){const nav=useNavigate(),[data,error]=useLoad('/owner/backup/options'),[deal,setDeal]=useState(''),[brand,setBrand]=useState(''),[broker,setBroker]=useState(''),[file,setFile]=useState(null),[msg,setMsg]=useState(null),[busy,setBusy]=useState(false);
 if(error)return <Fail error={error}/>;if(!data)return <Loading/>;const brokers=data.brands.find(b=>b._id===brand)?.brokers||[];
 const exp=()=>{const d=data.deals.find(x=>x._id===deal);downloadFile(`/owner/deals/${deal}/export`,`${d.code}_export.json`).catch(e=>setMsg({tone:'error',text:e.message}))};
 const imp=async()=>{setBusy(true);setMsg(null);try{const r=await uploadFile('/owner/backup/import',file,'',{brandId:brand,brokerId:broker});setMsg({tone:'success',text:r.notice,dealId:r.dealId})}catch(e){setMsg({tone:'error',text:e.message})}finally{setBusy(false)}};
 return <div className="panel form-panel"><span className="eyebrow">BACKUP & RESTORE</span><h3>Deal export and import</h3><p className="muted">Database backups run nightly with deploy/backup.sh (see docs/BACKUPS_RESTORE.md). Here you can export a single deal as JSON and import it as a <b>new</b> deal: approvals, generated documents and files are not copied.</p>
  {msg&&<Notice tone={msg.tone} onClose={()=>setMsg(null)}>{msg.text} {msg.dealId&&<Button kind="ghost" onClick={()=>nav(`/deals/${msg.dealId}`)}>Open the copy</Button>}</Notice>}
  <div className="form-grid"><label className="formfield"><span className="fieldlabel">Deal to export</span><select value={deal} onChange={e=>setDeal(e.target.value)}><option value="">Choose a deal…</option>{data.deals.map(d=><option key={d._id} value={d._id}>{d.code} · {d.company} ({d.brand})</option>)}</select></label><div style={{alignSelf:'end'}}><Button kind="outline" onClick={exp} disabled={!deal}>Download export</Button></div></div>
  <h4>Import as a new deal</h4><div className="form-grid"><label className="formfield"><span className="fieldlabel">Export file (.json)</span><input type="file" accept="application/json,.json" onChange={e=>setFile(e.target.files[0]||null)}/></label>
   <label className="formfield"><span className="fieldlabel">Brand</span><select value={brand} onChange={e=>{setBrand(e.target.value);setBroker('')}}><option value="">Same as the export</option>{data.brands.map(b=><option key={b._id} value={b._id}>{b.name}</option>)}</select></label>
   <label className="formfield"><span className="fieldlabel">Broker</span><select value={broker} onChange={e=>setBroker(e.target.value)} disabled={!brand}><option value="">Same as the export</option>{brokers.map(u=><option key={u._id} value={u._id}>{u.name} · {u.role}</option>)}</select></label>
   <div style={{alignSelf:'end'}}><Button onClick={imp} loading={busy} disabled={!file}>Import copy</Button></div></div></div>}

// Client workflow rules: decided development defaults (D#) and questions still open with the client (Q#).
function Rules(){const [data,error]=useLoad('/owner/rules');if(error)return <Fail error={error}/>;if(!data)return <Loading/>;
 return <div className="panel form-panel"><span className="eyebrow">CLIENT WORKFLOW</span><h3>Rules and open questions</h3><p className="muted">From docs/DECISION_LOG.md. Each rule is a development default the client can change.</p>
  <Tabs tabs={[{key:'decided',label:`Rules in force (${data.decided.length})`,content:<PagedTable className="mini-table rules-table" items={data.decided} head={<thead><tr><th>#</th><th>Rule</th><th>Where</th></tr></thead>} row={r=><tr key={r.code}><td>{r.code}</td><td><span className="clamp2" title={r.text}>{r.text}</span></td><td><small className="muted clamp1" title={r.where}>{r.where}</small></td></tr>}/>},
   {key:'open',label:`Waiting for the client (${data.open.length})`,content:<PagedTable className="mini-table rules-table" items={data.open} head={<thead><tr><th>#</th><th>Question</th><th>Why it matters</th></tr></thead>} row={r=><tr key={r.code}><td>{r.code}</td><td><span className="clamp2" title={r.text}>{r.text}</span></td><td><small className="clamp2" title={r.impact}>{r.impact}</small></td></tr>}/>}]}/></div>}

const LEDGER_TONE={'Implemented+Tested':'good',Implemented:'good',Partial:'amber','Not started':'muted',Blocked:'error'};
// SOW requirements ledger (docs/REQUIREMENTS_LEDGER.csv) with filter and CSV download.
function Requirements(){const [data,error]=useLoad('/owner/requirements'),[state,setState]=useState(''),[q,setQ]=useState('');if(error)return <Fail error={error}/>;if(!data)return <Loading/>;
 const rows=data.requirements.filter(r=>(!state||r.state===state)&&(!q||`${r.id} ${r.title} ${r.evidence}`.toLowerCase().includes(q.toLowerCase())));
 return <div className="panel form-panel"><div className="panel-heading"><div><span className="eyebrow">SOW</span><h3>Requirements ledger ({data.requirements.length})</h3><small>{Object.entries(data.states).map(([k,v])=>`${k}: ${v}`).join(' · ')}</small></div><Button kind="outline" onClick={()=>downloadFile('/owner/requirements?format=csv','REQUIREMENTS_LEDGER.csv')}>Download CSV</Button></div>
  <div className="filter-row"><input placeholder="Search id, title or evidence" value={q} onChange={e=>setQ(e.target.value)}/><select value={state} onChange={e=>setState(e.target.value)}><option value="">All states</option>{Object.keys(data.states).map(s=><option key={s}>{s}</option>)}</select></div>
  <PagedTable className="mini-table ledger-table" items={rows} head={<thead><tr><th>ID</th><th>Requirement</th><th>State</th><th>Evidence</th><th>Blocked by</th></tr></thead>} row={(r,i)=><tr key={`${r.id}-${i}`}><td>{r.id}</td><td><span className="clamp2" title={r.title}>{r.title}</span></td><td><StatePill tone={LEDGER_TONE[r.state]||'muted'}>{r.state}</StatePill></td><td><small className="clamp2" title={r.evidence}>{r.evidence}</small></td><td><small className="clamp2" title={r.blocked_by}>{r.blocked_by}</small></td></tr>}/></div>}


// Call services (D83): the company's Zoom app and the Google and Microsoft apps brokers connect through, entered once
// here so every booking makes its own meeting (no link to paste). Secrets are stored encrypted and never shown again.
const CALL_FIELDS={zoom:[['accountId','Account ID'],['clientId','Client ID'],['clientSecret','Client secret',true]],
 google:[['clientId','Client ID'],['clientSecret','Client secret',true]],
 microsoft:[['clientId','Application (client) ID'],['clientSecret','Client secret',true],['tenant','Tenant (common for any account)']]};
const CALL_TITLES={zoom:'Zoom',google:'Google Meet',microsoft:'Microsoft Teams'};
const CALL_NOTES={zoom:'A Server-to-Server OAuth app in the Zoom Marketplace. Meetings are made for each broker\'s Zoom user.',
 google:'An OAuth client (web application) in Google Cloud with the Calendar API on. Each broker connects their own account.',
 microsoft:'An app registration in Microsoft Entra. Each broker connects their own Microsoft 365 account.'};
// A service's state from its values and its last Test: working, failed, saved but not tested, or not set up.
const callState=d=>!d.ready?['muted','Not set up']:d.test?.ok?['good','Working']:d.test?['error','Failed']:['amber','Saved, not tested'];
function CallServices(){const [data,error,,reload]=useLoad('/owner/call-services');const [form,setForm]=useState({}),[busy,setBusy]=useState(''),[replace,setReplace]=useState({});
 if(error)return <Fail error={error}/>;if(!data)return <Loading/>;
 const value=(s,k)=>form[s]?.[k]??(k==='clientSecret'?'':data[s][k]||'');
 const set=(s,k,v)=>setForm(f=>({...f,[s]:{...f[s],[k]:v}}));
 const test=async s=>{setBusy('test'+s);try{await api.post(`/owner/call-services/test/${s}`)}catch{/* the card shows the result */}finally{await reload();setBusy('')}};
 const save=async s=>{setBusy('save'+s);try{await api.put('/owner/call-services',{[s]:{...Object.fromEntries(CALL_FIELDS[s].map(([k])=>[k,value(s,k)]))}});setForm(f=>({...f,[s]:undefined}));setReplace(r=>({...r,[s]:false}))}
  catch(e){setBusy('');window.alert(e.message);return}
  await test(s)};  // saving checks the new values at once
 return <div className="call-services">
  {['zoom','google','microsoft'].map(s=>{const d=data[s],[tone,label]=callState(d);return <section key={s} className="panel form-panel call-service"><div className="panel-heading"><div><h3>{CALL_TITLES[s]}</h3><small className="muted">{CALL_NOTES[s]}</small></div><StatePill tone={tone}>{label}</StatePill></div>
   <div className="form-grid">{CALL_FIELDS[s].map(([k,label,secret])=><label key={k} className="formfield"><span className="fieldlabel">{label}</span>
    {secret&&d.clientSecretSet&&!replace[s]?<span className="secret-saved"><span aria-label="Saved secret">••••••••••••</span><small>Saved</small><button type="button" className="plain-link" onClick={()=>setReplace(r=>({...r,[s]:true}))}>Replace</button></span>
     :<input type={secret?'password':'text'} autoComplete="off" value={value(s,k)} onChange={e=>set(s,k,e.target.value)}/>}</label>)}</div>
   {d.redirectUrl&&<div className="call-redirect"><span className="fieldlabel">Redirect URL to register</span><code>{d.redirectUrl}</code><Button kind="ghost" onClick={()=>navigator.clipboard?.writeText(d.redirectUrl)}>Copy</Button></div>}
   <div className="call-foot"><span className={'call-result '+(d.test?(d.test.ok?'ok':'bad'):'')}>{d.test?`${d.test.ok?'✓':'✕'} ${d.test.message} · tested ${dateTime(d.test.at)}`:d.ready?'Not tested yet: press Test.':'Enter the values, then Save.'}</span>
    <span className="call-buttons"><Button kind="outline" loading={busy==='test'+s} disabled={!d.ready||!!busy} onClick={()=>test(s)}>Test</Button><Button loading={busy==='save'+s} disabled={!!busy} onClick={()=>save(s)}><Save size={15}/> Save</Button></span></div></section>})}
 </div>}
