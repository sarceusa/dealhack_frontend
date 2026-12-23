import React,{useEffect,useState} from 'react';
import {ChevronLeft,ChevronRight,Download,ArrowUpRight,ArrowDownRight,Minus} from 'lucide-react';
import {delta} from '../lib/reportDelta.js';
import {api,downloadFile} from '../lib/api.js';
import {Notice,Loading,Stat,Button,StatePill} from '../components/UI.jsx';
import {shiftMonth,localIso} from '../lib/meetingCalendar.js';
import PagedTable from '../components/PagedTable.jsx';
import {useFillHeight} from '../lib/usePaged.js';
import Tabs from '../components/Tabs.jsx';
import Modal from '../components/Modal.jsx';

const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const usd=v=>v==null?'—':`$${Number(v).toFixed(2)}`;
const pct=v=>v==null?'—':`${(v*100).toFixed(1)}%`;
const num=v=>v==null?'—':String(v);
// One figure of the monthly report: label, value, change from last month (green or red only where lower or higher is
// better), and the count behind it.
function Kpi({label,value,change,note,hint}){
 const Arrow=change.dir==='up'?ArrowUpRight:change.dir==='down'?ArrowDownRight:Minus;
 return <div className="kpi" title={hint}><span className="kpi-label">{label}</span><strong className="kpi-value">{value}</strong>
  <span className={'kpi-delta '+change.tone}>{change.dir&&<Arrow size={13}/>}{change.text}</span>{note&&<small className="kpi-note">{note}</small>}</div>;
}

// COST-09 / COST-10 (D65): the monthly optimization report. Owner: every brand; administrators: their brands. Two
// groups of figures (cost; quality and speed) and the spend by task, on one screen.
export function MonthlyReport(){
 const [month,setMonth]=useState(()=>localIso(new Date()).slice(0,7)),[data,setData]=useState(null),[error,setError]=useState('');
 useEffect(()=>{let live=true;setData(null);setError('');api.get(`/reports/monthly?month=${month}`).then(d=>live&&setData(d)).catch(e=>live&&setError(e.message));return()=>{live=false}},[month]);
 const [y,m]=month.split('-').map(Number),prev=MONTHS[(m+10)%12];
 const head=<div className="report-bar"><div className="report-month"><Button kind="outline" aria-label="Previous month" onClick={()=>setMonth(shiftMonth(month,-1))}><ChevronLeft size={15}/></Button><h3>{MONTHS[m-1]} {y}</h3><Button kind="outline" aria-label="Next month" onClick={()=>setMonth(shiftMonth(month,1))}><ChevronRight size={15}/></Button></div>
  {data&&<small className="report-scope" title={data.brands.join(', ')}>{data.brands.length===1?data.brands[0]:`${data.brands.length} brands: ${data.brands.join(', ')}`}</small>}<Button kind="outline" onClick={()=>downloadFile(`/reports/monthly?month=${month}&format=csv`).catch(e=>setError(e.message))}><Download size={15}/> Export CSV</Button></div>;
 if(error)return <div className="report">{head}<Notice tone="error">{error}</Notice></div>;
 if(!data)return <div className="report">{head}<Loading/></div>;
 const c=data.current,d=data.change,total=data.byTask.reduce((n,t)=>n+t.spendUsd,0);
 const days=v=>v==null?'—':`${Number(v).toFixed(1)} d`,ratio=v=>v==null?'—':Number(v).toFixed(2);
 return <div className="report">{head}
  <div className="report-groups">
   <section className="report-group"><h4>Cost</h4><div className="kpi-row">
    <Kpi label="AI spend" value={usd(c.spendUsd)} change={delta(d.spendUsd,usd,'lower',prev)} note={`${c.calls} AI calls · ${c.failedCalls} failed`}/>
    <Kpi label="Cost per accepted OM" value={usd(c.costPerOm)} change={delta(d.costPerOm,usd,'lower',prev)} note={`${c.omsAccepted} OMs accepted`}/>
    <Kpi label="Cost per accepted interview" value={usd(c.costPerInterview)} change={delta(d.costPerInterview,usd,'lower',prev)} note={`${c.interviewsAccepted} interviews accepted`}/>
    <Kpi label="Cost per accepted listing" value={usd(c.costPerListing)} change={delta(d.costPerListing,usd,'lower',prev)} note={`${c.listingsAccepted} accepted · ${c.relaunches} relaunch${c.relaunches===1?'':'es'}`}/>
   </div></section>
   <section className="report-group"><h4>Quality &amp; speed</h4><div className="kpi-row">
    <Kpi label="Premium escalation rate" value={pct(c.premiumRate)} change={delta(d.premiumRate,v=>pct(v),'lower',prev)} note="AI calls that needed the premium tier"/>
    <Kpi label="Major findings per CIM" value={ratio(c.majorFindingsPerVersion)} change={delta(d.majorFindingsPerVersion,ratio,'lower',prev)} note={`${c.majorFindings} in ${c.cimVersions} version${c.cimVersions===1?'':'s'}`} hint="Major findings per CIM version"/>
    <Kpi label="Days to OM acceptance" value={days(c.medianDaysToAcceptance)} change={delta(d.medianDaysToAcceptance,days,'lower',prev)} note="Median, deal created → CIM approved"/>
    <Kpi label="Development agents" value={usd(data.development.spendUsd)} change={{text:'Kept out of production costs',dir:null,tone:'neutral'}} note={`${data.development.calls} calls`}/>
   </div></section>
  </div>
  <section className="report-tasks"><h4>Spend by task <small>{data.byTask.length} task{data.byTask.length===1?'':'s'}</small></h4>
   {data.byTask.length?<TaskSpend tasks={data.byTask} total={total}/>
    :<p className="muted">No AI calls this month.</p>}
  </section>
 </div>;
}

// Spend by task (D92): every task in one table that scrolls inside a frame filling the rest of the screen, its column
// headings kept at the top; no pages.
function TaskSpend({tasks,total}){
 const fill=useFillHeight(160);
 return <div className="table-scroll" ref={fill.ref} style={fill.style}><table className="mini-table report-table"><thead><tr><th>Task</th><th className="r">Calls</th><th className="r">Spend</th><th>Share of spend</th></tr></thead>
  <tbody>{tasks.map(t=>{const share=total?t.spendUsd/total:0;return <tr key={t.task}><td>{t.task}</td><td className="r">{t.calls}</td><td className="r">{usd(t.spendUsd)}</td><td><span className="share"><i style={{width:`${Math.round(share*100)}%`}}/></span><small>{(share*100).toFixed(1)}%</small></td></tr>})}</tbody></table></div>;
}

// COST-04: each model's measured record next to the score the routing gate uses; the owner sets the score.
export function QualityBenchmarks(){
 const [data,setData]=useState(null),[error,setError]=useState(''),[msg,setMsg]=useState(null),[edit,setEdit]=useState(null),[busy,setBusy]=useState(false);
 useEffect(()=>{api.get('/owner/benchmarks').then(setData).catch(e=>setError(e.message))},[]);
 if(error)return <Notice tone="error">{error}</Notice>;if(!data)return <Loading/>;
 const save=async()=>{setBusy(true);try{const r=await api.patch(`/owner/benchmarks/${edit._id}`,{score:Number(edit.draft),note:edit.note});setData(r);setMsg({tone:'success',text:r.notice});setEdit(null)}catch(e){setMsg({tone:'error',text:e.message})}finally{setBusy(false)}};
 return <div className="stack">{msg&&<Notice tone={msg.tone} onClose={()=>setMsg(null)}>{msg.text}</Notice>}
  <p className="muted small-line">The score (0–1) is what routing uses: CIM writing and fixes need 0.95, reviews and deal chat 0.88. Measured over the last {data.days} days of production calls. Raise a score only after a benchmark OM passes the Principal Editor.</p>
  <PagedTable size={8} items={data.models} head={<thead><tr><th>Model</th><th>Tier</th><th>Score</th><th>Calls</th><th>Failed</th><th>Cost per call</th><th>Main tasks</th><th/></tr></thead>}
   row={r=><tr key={r._id}><td><b>{r.name}</b><small className="muted"> {r.provider}{r.active?'':' · not routed'}</small></td><td>{r.tier}</td><td>{r.score??'—'}</td><td>{r.calls}</td><td>{r.failureRate==null?'—':pct(r.failureRate)}</td><td>{r.costPerCall==null?'—':`$${r.costPerCall.toFixed(4)}`}</td>
    <td className="muted">{r.tasks.map(t=>t.task).join(', ')||'—'}</td><td><Button kind="ghost" onClick={()=>setEdit({...r,draft:r.score??'',note:r.note||''})}>Set score</Button></td></tr>}/>
  {edit&&<Modal title={`Score for ${edit.name}`} sub={`${edit.provider} · ${edit.tier}`} onClose={()=>setEdit(null)} foot={close=><><Button kind="outline" onClick={close}>Cancel</Button><Button loading={busy} onClick={save}>Save score</Button></>}>
   <label className="formfield"><span className="fieldlabel">Score (0 to 1)</span><input type="number" min="0" max="1" step="0.01" value={edit.draft} onChange={e=>setEdit(x=>({...x,draft:e.target.value}))}/></label>
   <label className="formfield"><span className="fieldlabel">Evidence (benchmark OM, review outcome)</span><input value={edit.note} onChange={e=>setEdit(x=>({...x,note:e.target.value}))} placeholder="e.g. Benchmark OM v2: 0 Major findings"/></label>
   <StatePill tone="amber">Changes routing for every brand; recorded in the audit log.</StatePill>
  </Modal>}
 </div>;
}

// TST-04 (D67): launch readiness. Automatic checks plus the independent sign-offs; "Declare live" only when all pass.
export function LaunchReadiness(){
 const [data,setData]=useState(null),[error,setError]=useState(''),[msg,setMsg]=useState(null),[sign,setSign]=useState(null),[busy,setBusy]=useState('');
 const load=()=>api.get('/owner/launch').then(setData).catch(e=>setError(e.message));
 useEffect(()=>{load()},[]);
 if(error)return <Notice tone="error">{error}</Notice>;if(!data)return <Loading/>;
 const post=async(key,path,body,text)=>{setBusy(key);setMsg(null);try{const r=await api.post(path,body);setData(r);if(text||r.notice)setMsg({tone:'success',text:text||r.notice});return true}catch(e){setMsg({tone:'error',text:e.message});return false}finally{setBusy('')}};
 const tone={ok:'good',warn:'amber',fail:'bad'};
 return <div className="stack launch-gate">{msg&&<Notice tone={msg.tone} onClose={()=>setMsg(null)}>{msg.text}</Notice>}
  <div className="launch-gate-head">{data.live?<StatePill tone="good">Live since {new Date(data.live.at).toLocaleDateString()} · declared by {data.live.by}</StatePill>:<StatePill tone={data.ready?'good':'amber'}>{data.ready?'Ready to declare live':'Not ready: development workspace'}</StatePill>}
   <Button kind="outline" onClick={load}>Check again</Button>
   {!data.live&&<Button kind="approve" disabled={!data.ready} loading={busy==='declare'} onClick={()=>{if(window.confirm('Declare DealHack live? This is recorded in the audit log.'))post('declare','/owner/launch/declare',{})}}>Declare live</Button>}</div>
  <Tabs tabs={[{key:'checks',label:`Automatic checks (${data.checks.filter(c=>c.state==='ok').length}/${data.checks.length})`,content:<table className="mini-table"><tbody>{data.checks.map(c=><tr key={c.key}><td><b>{c.label}</b></td><td><StatePill tone={tone[c.state]}>{c.state==='ok'?'passes':c.state==='warn'?'warning':'fails'}</StatePill></td><td className="muted">{c.detail}</td></tr>)}</tbody></table>},
   {key:'signoffs',label:`Independent sign-offs (${data.signoffs.filter(s=>s.done).length}/${data.signoffs.length})`,content:<table className="mini-table"><tbody>{data.signoffs.map(s=><tr key={s.key}><td><b>{s.label}</b></td>
    <td>{s.done?<StatePill tone="good">Signed off</StatePill>:<StatePill tone="amber">Missing</StatePill>}</td><td className="muted">{s.done?`${s.by} · ${new Date(s.at).toLocaleDateString()} · ${s.note}`:''}</td>
    <td>{s.done?<Button kind="ghost" loading={busy===s.key} onClick={()=>post(s.key,'/owner/launch/signoff',{key:s.key,withdraw:true},'Sign-off withdrawn.')}>Withdraw</Button>:<Button kind="outline" onClick={()=>setSign({...s,note:''})}>Record sign-off</Button>}</td></tr>)}</tbody></table>}]}/>
  {sign&&<Modal title={sign.label} sub="Name the evidence: the report, the reviewer and the date." onClose={()=>setSign(null)} foot={close=><><Button kind="outline" onClick={close}>Cancel</Button><Button disabled={!sign.note.trim()} loading={busy===sign.key} onClick={async()=>{if(await post(sign.key,'/owner/launch/signoff',{key:sign.key,note:sign.note},'Sign-off recorded.'))close()}}>Record sign-off</Button></>}>
   <label className="formfield"><span className="fieldlabel">Evidence</span><textarea rows={4} value={sign.note} onChange={e=>setSign(x=>({...x,note:e.target.value}))} placeholder="e.g. Security review by Acme Security, report 2027-01-10, all findings closed"/></label>
  </Modal>}
 </div>;
}

// OPS-03/04/06 (D68): QA runs and incidents, and the developer agent's proposals through deployment.
export function QaAgent({part}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[msg,setMsg]=useState(null),[busy,setBusy]=useState(''),[open,setOpen]=useState(null),[deploy,setDeploy]=useState(null);
 const load=()=>api.get('/owner/qa').then(setData).catch(e=>setError(e.message));
 useEffect(()=>{load()},[]);
 if(error)return <Notice tone="error">{error}</Notice>;if(!data)return <Loading/>;
 const post=async(key,path,body)=>{setBusy(key);setMsg(null);try{const r=await api.post(path,body);setData(r);if(r.notice)setMsg({tone:'success',text:r.notice});return true}catch(e){setMsg({tone:'error',text:e.message});return false}finally{setBusy('')}};
 const tone={ok:'good',warn:'amber',error:'bad'};
 const when=d=>d?new Date(d).toLocaleString():'—';
 return <div className="stack">{msg&&<Notice tone={msg.tone} onClose={()=>setMsg(null)}>{msg.text}</Notice>}
  {part==='qa'?<>
   <div className="tool-actions"><small className="muted">Runs once a day, after every deployment, and when you ask. Failures that repeat are grouped into incidents; the developer agent proposes a fix for each.</small><Button kind="outline" loading={busy==='run'} onClick={()=>post('run','/owner/qa',{})}>Run checks now</Button></div>
   <h4>Recent QA runs</h4>
   {data.runs.length?<PagedTable size={4} items={data.runs} head={<thead><tr><th>When</th><th>Trigger</th><th>Result</th><th/></tr></thead>}
    row={r=><tr key={r._id}><td>{when(r.at)}</td><td>{r.trigger}</td><td><StatePill tone={tone[r.state]}>{r.state}</StatePill></td><td><Button kind="ghost" onClick={()=>setOpen({kind:'run',...r})}>View checks</Button></td></tr>}/>:<p className="muted">No QA run yet.</p>}
   <h4>Incidents</h4>
   {data.incidents.length?<PagedTable size={4} items={data.incidents} head={<thead><tr><th>Work</th><th>Failure</th><th>Times</th><th>Status</th></tr></thead>}
    row={i=><tr key={i._id}><td>{i.kind}</td><td>{i.title}{i.note&&<small className="muted"> · {i.note}</small>}</td><td>{i.occurrences}</td><td><StatePill tone={i.status==='open'?'amber':i.status==='proposed'?'good':'muted'}>{i.status==='proposed'?'fix proposed':i.status}</StatePill></td></tr>}/>:<p className="muted">No incidents.</p>}
  </>:<>
   {!data.deployReady&&<Notice tone="warn">Deployment from here is not set up yet: add GITHUB_DEPLOY_TOKEN and GITHUB_REPO to the server variables, and RAILWAY_TOKEN plus RAILWAY_SERVICE to the GitHub repository. Until then, approved changes are deployed by hand.</Notice>}
   <p className="muted small-line">Approve or reject a proposed change in Approvals. Once an engineer has merged the reviewed fix, deploy its commit here; a QA run checks it about 10 minutes later.</p>
   {data.proposals.length?<PagedTable size={6} items={data.proposals} head={<thead><tr><th>Change</th><th>Status</th><th>Commit</th><th>Check after deploy</th><th/></tr></thead>}
    row={p=><tr key={p._id}><td><button type="button" className="plain-link" onClick={()=>setOpen({kind:'proposal',...p})}>{p.title}</button></td><td><StatePill tone={p.status==='deployed'?'good':p.status==='approved'?'amber':'muted'}>{p.status.replace('_',' ')}</StatePill></td>
     <td><code>{p.commitSha?p.commitSha.slice(0,10):'—'}</code></td><td>{p.verification?<StatePill tone={tone[p.verification.state]}>{p.verification.state}</StatePill>:'—'}</td>
     <td>{p.status==='approved'&&<Button kind="outline" onClick={()=>setDeploy({...p,sha:''})}>Deploy</Button>}{p.status==='deployed'&&<Button kind="ghost" loading={busy===p._id} disabled={!p.previousSha} title={p.previousSha?`Redeploy ${p.previousSha.slice(0,10)}`:'Previous commit unknown'} onClick={()=>{if(window.confirm('Roll back to the commit deployed before this change?'))post(p._id,`/owner/proposals/${p._id}/rollback`,{})}}>Roll back</Button>}</td></tr>}/>:<p className="muted">No platform changes proposed.</p>}
  </>}
  {open?.kind==='run'&&<Modal title={`QA run · ${when(open.at)}`} sub={open.trigger} onClose={()=>setOpen(null)}><table className="mini-table"><tbody>{open.checks.map(c=><tr key={c.name}><td><b>{c.name}</b></td><td><StatePill tone={tone[c.state]}>{c.state}</StatePill></td><td className="muted">{c.detail}</td></tr>)}</tbody></table></Modal>}
  {open?.kind==='proposal'&&<Modal title={open.title} sub={open.status.replace('_',' ')} className="qa-proposal-modal" onClose={()=>setOpen(null)}><pre className="qa-proposal">{open.description}</pre></Modal>}
  {deploy&&<Modal title={`Deploy: ${deploy.title}`} sub="Only the commit of the reviewed, merged fix." onClose={()=>setDeploy(null)} foot={close=><><Button kind="outline" onClick={close}>Cancel</Button><Button disabled={!/^[0-9a-fA-F]{7,64}$/.test(deploy.sha.trim())||!data.deployReady} loading={busy==='deploy'} onClick={async()=>{if(await post('deploy',`/owner/proposals/${deploy._id}/deploy`,{commitSha:deploy.sha.trim()}))close()}}>Deploy this commit</Button></>}>
   <label className="formfield"><span className="fieldlabel">Commit SHA</span><input value={deploy.sha} onChange={e=>setDeploy(x=>({...x,sha:e.target.value}))} placeholder="e.g. 3abc0c0" autoFocus/></label>
  </Modal>}
 </div>;
}
