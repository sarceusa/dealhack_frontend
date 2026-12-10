import React,{useEffect,useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {api,downloadFile} from '../lib/api.js';
import {useSaver} from '../lib/save.js';
import {Button,Notice,StatePill,SaveState,StaleBanner,TextField} from '../components/UI.jsx';
import {CheckCircle2,FileText,ChevronLeft,ChevronRight,History,ShieldAlert,Palette,Plus,X,RefreshCcw,Download,PenLine,ListTree,ArrowRight,CircleAlert,LoaderCircle,Info,Image} from 'lucide-react';
import {ActionDock,AttentionList,HowTo} from '../components/StepKit.jsx';
import ImagePanel from '../components/ImagePanel.jsx';

// Step 3 — Edit, Regenerate & Approve CIM (client workflow "STEP 3" and prototype step3Cim).
// The CIM is produced automatically once the Seller Interview is submitted and the financial review is approved;
// the broker reviews it page by page, downloads the PowerPoint/PDF, queues revision instructions per page,
// presses REGENERATE CIM (each instruction becomes a targeted revision and a new version), then APPROVE CIM.
// The financial review itself lives in the Financial dashboard tool (?view=financials), not in this step.
const SEV_TONE={critical:'error',major:'amber',minor:'muted',info:'muted'};
const STAGES=['Waiting for information','Queued','Generating','Under automated QA','Ready for review','Approved'];
const REV_LABEL={open:'Requested',fixed:'Applied',waived:'Closed',resolved:'Applied',rejected:'Not applied'};

export default function CimReview({deal,updateFrom,saveAction,busy,go}){
 const cim=deal.cim||{},validity=deal.validity||{};
 const [,setParams]=useSearchParams();
 const [readiness,setReadiness]=useState(null),[error,setError]=useState('');
 const [pages,setPages]=useState(()=>cim.pages?.map(p=>({...p}))||[]),[design,setDesign]=useState(cim.design||'harbor');
 const [cur,setCur]=useState(0),[editing,setEditing]=useState(false),[waivers,setWaivers]=useState({}),[openVersion,setOpenVersion]=useState(null);
 // Keep the selected page visible inside the page list (scrolls the list only, never the page).
 useEffect(()=>{const nav=document.querySelector('.cim-thumbs'),el=nav?.children[cur];if(!el)return;const top=el.getBoundingClientRect().top-nav.getBoundingClientRect().top+nav.scrollTop,bottom=top+el.offsetHeight;if(top<nav.scrollTop)nav.scrollTop=top-4;else if(bottom>nav.scrollTop+nav.clientHeight)nav.scrollTop=bottom-nav.clientHeight+4},[cur]);
 const [saveState,runSave]=useSaver();
 // Revision instructions wait in a queue until REGENERATE CIM; the queue survives a reload (per deal and version).
 const qKey=`dh:cimrev:${deal._id}:${cim.number||0}`;
 const [queue,setQueue]=useState(()=>{try{return JSON.parse(localStorage.getItem(qKey)||'[]')}catch{return []}});
 const [revText,setRevText]=useState(''),[revPage,setRevPage]=useState('current'),[sending,setSending]=useState(false);
 useEffect(()=>{try{setQueue(JSON.parse(localStorage.getItem(qKey)||'[]'))}catch{setQueue([])}},[qKey]);
 const storeQueue=q=>{setQueue(q);if(q.length)localStorage.setItem(qKey,JSON.stringify(q));else localStorage.removeItem(qKey)};

 const renderStatus=cim.render?.status,rendering=['queued','running'].includes(renderStatus)||['queued','generating'].includes(cim.status);
 useEffect(()=>{if(!rendering)return;const t=setInterval(()=>{api.get(`/deals/${deal._id}`).then(r=>updateFrom({deal:r.deal})).catch(()=>{})},4000);return()=>clearInterval(t)},[deal._id,rendering]);
 useEffect(()=>{api.get(`/deals/${deal._id}/readiness`).then(setReadiness).catch(e=>setError(e.message))},[deal._id,deal.updatedAt]);
 // A new version from the server (regenerate, edit, design) replaces local page edits.
 useEffect(()=>{setPages(cim.pages?.map(p=>({...p}))||[]);setDesign(cim.design||'harbor');setCur(c=>Math.min(c,Math.max(0,(cim.pages?.length||1)-1)))},[cim.number]);

 const act=async fn=>{setError('');try{const r=await runSave(fn);if(r)updateFrom(r);return r}catch(e){setError(e.message)}};
 const savePages=()=>act(()=>api.patch(`/deals/${deal._id}/cim`,{pages:pages.map(({title,body})=>({title,body})),design})).then(r=>{if(r)setEditing(false)});
 const applyDesign=()=>act(()=>api.patch(`/deals/${deal._id}/cim`,{design}));
 // Placed images are CIM inputs: save the current pages again so the pictures go into a new version.
 const applyImages=()=>act(()=>api.patch(`/deals/${deal._id}/cim`,{pages:pages.map(({title,body})=>({title,body})),design:cim.design}));
 const waive=f=>act(()=>api.post(`/deals/${deal._id}/cim/findings/${f._id}/waive`,{reason:waivers[f._id]||''}));
 const retryRender=()=>act(()=>api.post(`/deals/${deal._id}/cim/render/retry`));
 const startNow=()=>act(()=>api.post(`/deals/${deal._id}/cim/draft`));
 // An approved CIM whose inputs changed (validity stale): build the next version from the current interview and
 // approved financials. Earlier versions stay in Versions.
 const rebuild=()=>{if(!window.confirm(`Build version ${(cim.number||0)+1} from the current interview and approved financials?\n\nPage edits made to earlier versions are not carried over; earlier versions stay in Versions.`))return;act(()=>api.post(`/deals/${deal._id}/cim/draft`,{rebuild:true}))};
 const approve=()=>saveAction(async()=>{const r=await api.post(`/deals/${deal._id}/cim/approve`);updateFrom(r)});
 const showVersion=n=>{setError('');api.get(`/deals/${deal._id}/cim/versions/${n}`).then(setOpenVersion).catch(e=>setError(e.message))};
 const openFinancials=()=>{setParams({step:'3',view:'financials'});window.scrollTo({top:0,behavior:'smooth'})};
 const dl=(id,ext)=>downloadFile(`/deals/${deal._id}/files/${id}`,`${deal.code||'deal'}_CIM_v${cim.number}.${ext}`).catch(e=>setError(e.message));
 const outline=()=>downloadFile(`/deals/${deal._id}/cim/outline.txt`,`${deal.code||'deal'}_CIM_outline.txt`).catch(e=>setError(e.message));

 const addRequest=()=>{const page=revPage==='all'?null:revPage==='current'?cur+1:Number(revPage);storeQueue([...queue,{id:Date.now(),page,text:revText.trim()}]);setRevText('')};
 const regenerate=async()=>{setError('');setSending(true);const left=[...queue];
  try{for(const q of queue){const r=await api.post(`/deals/${deal._id}/cim/revisions`,{instruction:q.page?`Page ${q.page}: ${q.text}`:q.text});left.shift();storeQueue([...left]);updateFrom(r)}}
  catch(e){setError(e.message)}finally{setSending(false)}};

 const findings=cim.findings||[],open=findings.filter(f=>f.status==='open');
 const blocking=open.filter(f=>f.severity==='critical'||f.severity==='major');
 const dirty=JSON.stringify(pages.map(({title,body})=>({title,body})))!==JSON.stringify((cim.pages||[]).map(({title,body})=>({title,body})));
 const imgUrl=id=>`/api/deals/${deal._id}/files/${id}`;
 const approved=cim.status==='approved'&&validity.cim?.state!=='stale';
 const hasCim=!!cim.number&&pages.length>0;

 // Inputs the CIM needs (production waits on these).
 const blockers=[];
 if(readiness&&!readiness.interviewReady)blockers.push({text:'Seller Interview not submitted',sub:`${readiness.interviewProgress?.complete||0} of ${readiness.interviewProgress?.total||0} required answers confirmed`,cta:'Go to step 2',fn:()=>go(2)});
 if(readiness&&!readiness.financialReady)blockers.push({text:'Financial review not approved',sub:readiness.financial?.label||'Enter and approve the financials',cta:'Open financial dashboard',fn:openFinancials});
 if(readiness?.reopened?.length)blockers.push({text:`${readiness.reopened.length} relaunch answer${readiness.reopened.length>1?'s':''} reopened`,sub:'Confirm them in the Seller Interview',cta:'Go to step 2',fn:()=>go(2)});

 const stage=approved?5:readiness&&!readiness.canStartCim?0:!cim.number||cim.status==='queued'||renderStatus==='queued'?1
  :cim.status==='generating'||renderStatus==='running'?2:cim.status==='ready'||cim.status==='approved'?4:3;
 const badge=cim.number?`v${cim.number} · ${approved?'Approved':cim.status==='approved'?'Out of date':STAGES[stage]}`:'Not produced yet';

 const reasons=[];
 blockers.forEach(b=>reasons.push({text:b.text,onClick:b.fn}));
 if(hasCim&&!pages.some(x=>x.body?.trim()))reasons.push({text:'Pages have no text'});
 if(dirty)reasons.push({text:'Save the page edit',onClick:()=>setEditing(true)});
 if(rendering)reasons.push({text:'Production is still running'});
 else if(['blocked','failed'].includes(renderStatus))reasons.push({text:'Rendering failed — retry production'});
 if(blocking.length)reasons.push({text:`${blocking.length} QA finding${blocking.length>1?'s':''} to fix or waive`});
 const outdated=hasCim&&!approved&&cim.status==='approved';
 if(outdated)reasons.push({text:'Inputs changed — rebuild the CIM from the current inputs',onClick:readiness?.canStartCim?rebuild:undefined});
 const canApprove=!!readiness?.canStartCim&&pages.some(x=>x.body?.trim())&&cim.status==='ready'&&!blocking.length&&!dirty;

 const page=pages[cur]||{},queuedOn=n=>queue.some(q=>q.page===n);
 const setPage=(k,v)=>setPages(p=>p.map((x,j)=>j===cur?{...x,[k]:v}:x));

 return <div className="stack">
  <ResearchCites deal={deal}/>
  <div className="panel form-panel step-panel cim-step">
   <div className="panel-heading"><div><span className="eyebrow">STEP 3</span><h3>Edit, Regenerate & Approve CIM</h3><small>Review the CIM page by page, request targeted changes, regenerate and approve.</small></div><div className="tool-actions"><SaveState state={saveState}/><StatePill tone={approved?'good':cim.status==='approved'?'error':cim.number?'amber':'muted'}>{badge}</StatePill></div></div>

   <ol className="cim-status-strip" aria-label="CIM status">{STAGES.map((s,i)=><li key={s} className={i<stage?'done':i===stage?'current':''}><span>{i<stage?<CheckCircle2 size={13}/>:i+1}</span>{s}</li>)}</ol>

   {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
   <AttentionList>
    {cim.status==='approved'||validity.cim?.state!=='stale'?<StaleBanner entry={validity.cim} label="The approved CIM"/>
     :(()=>{const ap=[...(cim.versions||[])].filter(v=>v.status==='approved').sort((x,y)=>y.version-x.version)[0];const old=ap?`v${ap.version}`:'The approved version';
      return <div className="notice info" role="status"><Info size={16}/><span><b>{old} is the approved version, but its inputs changed.</b> v{cim.number} uses the current interview and financials. Review it and approve it to replace {ap?old:'it'}{rendering?' once production finishes':''}.</span></div>})()}
    {renderStatus==='blocked'&&<Notice tone="error">Production is blocked: {cim.render.error}{cim.render.escalated?' Retries are used up; an administrator has been notified.':''}</Notice>}
    {renderStatus==='failed'&&<Notice tone="error">Production failed after {cim.render.attempts} attempt(s){cim.render.escalated?' and has been escalated to an administrator':''}. {cim.render.error}</Notice>}
   </AttentionList>
   {['blocked','failed'].includes(renderStatus)&&<div className="tool-actions"><Button kind="outline" onClick={retryRender} loading={saveState.status==='saving'}><RefreshCcw size={15}/> Retry production</Button></div>}

   {blockers.length>0&&<div className="cim-blockers"><b><CircleAlert size={16}/> CIM production is waiting on {blockers.length} item{blockers.length>1?'s':''}</b>
    <ul>{blockers.map(b=><li key={b.text}><span><strong>{b.text}</strong><small>{b.sub}</small></span><Button kind="outline" onClick={b.fn}>{b.cta} <ArrowRight size={14}/></Button></li>)}</ul>
    <p className="muted">The first-call recording is not required. Production starts automatically as soon as the last item is resolved.</p></div>}

   {!hasCim&&!blockers.length&&<div className="cim-empty">{rendering?<><LoaderCircle className="spinner" size={22}/><b>Building the CIM from the approved interview and financials, then rendering the slides.</b><p className="muted">You can leave this page — it updates automatically.</p></>
    :<><FileText size={26}/><b>The CIM is produced automatically once the Seller Interview is submitted and the financial review is approved.</b><p className="muted">Both are ready. If production has not started yet, start it now.</p><Button onClick={startNow} loading={saveState.status==='saving'}>Start production now</Button></>}
    <Composition deal={deal}/></div>}

   {hasCim&&<div className="cim-workspace"><div className="cim-stage">
    <nav className="cim-thumbs" aria-label="CIM pages">{pages.map((p,i)=><button type="button" key={i} className={'cim-thumb'+(i===cur?' current':'')} onClick={()=>{setCur(i);setEditing(false)}}>
     {p.renderFileId&&!dirty?<img src={imgUrl(p.renderFileId)} alt=""/>:<span className="cim-thumb-blank">{p.title||'Untitled'}</span>}
     <small>{i+1}. {p.title||'Untitled'}</small>{queuedOn(i+1)&&<i className="rev-tag">rev</i>}</button>)}</nav>

    <section className="cim-viewer">
     <div className="cim-frame">{page.renderFileId&&!dirty?<img src={imgUrl(page.renderFileId)} alt={`CIM page ${cur+1}: ${page.title}`}/>
      :<div className="cim-slide"><b>{page.title||'Untitled page'}</b><p>{page.body||'No text yet.'}</p>{rendering&&<small><LoaderCircle className="spinner" size={13}/> Rendering…</small>}</div>}</div>
     <div className="cim-pager"><Button kind="outline" onClick={()=>setCur(c=>Math.max(0,c-1))} disabled={cur===0}><ChevronLeft size={15}/> Previous</Button><span>Page {cur+1} of {pages.length}</span><Button kind="outline" onClick={()=>setCur(c=>Math.min(pages.length-1,c+1))} disabled={cur>=pages.length-1}>Next <ChevronRight size={15}/></Button></div>
     <div className="cim-edit"><button type="button" className="plain-link" onClick={()=>setEditing(e=>!e)}><PenLine size={14}/> {editing?'Close editor':`Edit text of page ${cur+1}`}</button>
      {editing&&<div className="cim-edit-box"><TextField label="Page title" value={page.title} onChange={v=>setPage('title',v)} wide/><TextField label="Page text" rows={7} value={page.body} onChange={v=>setPage('body',v)} wide/>
       <div className="tool-actions"><Button onClick={savePages} loading={saveState.status==='saving'} disabled={!dirty}>Save as new version</Button>
        <Button kind="ghost" onClick={()=>{setPages(p=>[...p.slice(0,cur+1),{title:'',body:''},...p.slice(cur+1)]);setCur(cur+1)}}><Plus size={14}/> Add page after</Button>
        {pages.length>1&&<Button kind="ghost" className="danger-text" onClick={()=>{setPages(p=>p.filter((_,j)=>j!==cur));setCur(c=>Math.max(0,c-1))}}>Remove page</Button>}
        {dirty&&<Button kind="ghost" onClick={()=>setPages(cim.pages?.map(p=>({...p}))||[])}>Discard changes</Button>}</div></div>}</div>
     <div className="side-card rev-card"><h4><PenLine size={15}/> Revision instructions</h4>
      <textarea rows={3} value={revText} onChange={e=>setRevText(e.target.value)} placeholder="e.g. Emphasize recurring revenue in the highlights"/>
      <div className="rev-row"><select aria-label="Page" value={revPage} onChange={e=>setRevPage(e.target.value)}><option value="current">This page ({cur+1}. {page.title||'Untitled'})</option><option value="all">Whole CIM</option>{pages.map((p,i)=><option key={i} value={i+1}>{i+1}. {p.title||'Untitled'}</option>)}</select><Button kind="outline" onClick={addRequest} disabled={revText.trim().length<5}><Plus size={14}/> Add revision request</Button></div>
      {queue.length>0&&<ul className="rev-queue">{queue.map(q=><li key={q.id}><span><b>{q.page?`Page ${q.page}`:'Whole CIM'}</b> {q.text}</span><button type="button" aria-label="Remove request" onClick={()=>storeQueue(queue.filter(x=>x.id!==q.id))}><X size={13}/></button></li>)}</ul>}
      {queue.length>0&&<small className="muted">Press <b>Regenerate CIM</b> below to apply {queue.length===1?'this request':`these ${queue.length} requests`}.</small>}
      {(cim.revisionRequests||[]).length>0&&<details className="rev-history"><summary>Earlier requests ({cim.revisionRequests.length})</summary><ul>{cim.revisionRequests.map(r=><li key={r._id}><span>{r.page?<b>Page {r.page}: </b>:null}{r.instruction.replace(/^page\s*\d+\s*:\s*/i,'')}</span><StatePill tone={r.status==='fixed'?'good':r.status==='rejected'?'error':'amber'}>{REV_LABEL[r.status]||r.status}</StatePill></li>)}</ul></details>}</div>

    </section>
    </div>

    <aside className="cim-side">
     <div className="side-card"><h4><Download size={15}/> Downloads</h4>
      <div className="dl-list">{cim.pptxFileId?<button type="button" onClick={()=>dl(cim.pptxFileId,'pptx')}><FileText size={15}/><span><b>PowerPoint (.pptx)</b><small>Editable</small></span></button>:<span className="muted">PowerPoint not built yet</span>}
       {cim.pdfFileId?<button type="button" onClick={()=>dl(cim.pdfFileId,'pdf')}><FileText size={15}/><span><b>PDF</b><small>High-quality print version</small></span></button>:<span className="muted">PDF not rendered yet</span>}</div>
      <button type="button" className="plain-link" onClick={outline}>Slide outline (.txt)</button></div>

     <div className="side-card"><h4><ShieldAlert size={15}/> QA checks</h4>
      {!findings.length?<p className="qa-pass"><CheckCircle2 size={14}/> All checks passed</p>:<ul className="qa-list">{findings.map(f=><li key={f._id} className={f.status}>
       <div><StatePill tone={f.status==='open'?SEV_TONE[f.severity]:'good'}>{f.status==='open'?f.severity:f.status}</StatePill>{f.page&&<button type="button" className="plain-link" onClick={()=>setCur(Math.min(pages.length-1,f.page-1))}>Page {f.page}</button>}</div>
       <p>{f.message}</p>
       {f.status==='waived'&&<small className="muted">Waived by {f.waivedBy}: {f.waiverReason}</small>}
       {f.status==='open'&&f.severity==='critical'&&<small className="danger-text">Must be fixed — request a revision for this page.</small>}
       {f.status==='open'&&f.severity==='major'&&<div className="waive-row"><input value={waivers[f._id]||''} onChange={e=>setWaivers(w=>({...w,[f._id]:e.target.value}))} placeholder="Waive with reason (10+ characters)"/><Button kind="outline" onClick={()=>waive(f)} disabled={(waivers[f._id]||'').trim().length<10}>Waive</Button></div>}</li>)}</ul>}</div>

     <div className="side-card"><h4><History size={15}/> Versions</h4><ul className="ver-list">{(cim.versions||[]).map(v=><li key={v.version}><button type="button" className="plain-link" onClick={()=>showVersion(v.version)}>v{v.version}</button><small>{new Date(v.createdAt).toLocaleString()}</small><StatePill tone={v.status==='approved'?'good':'muted'}>{v.status}</StatePill></li>)}</ul></div>

     <details className="side-card cim-design"><summary><Palette size={15}/> Design & composition <small className="muted">— {((cim.designs||[]).find(d=>d.key===cim.design)||{}).name||'Default'}</small></summary>
      <select value={design} onChange={e=>setDesign(e.target.value)} aria-label="Design direction">{(cim.designs||[]).map(d=><option key={d.key} value={d.key}>{d.name}{cim.design===d.key?' (current)':''}</option>)}</select>
      {(()=>{const d=(cim.designs||[]).find(x=>x.key===design);return d?<small className="design-note"><i style={{background:d.primary}}/><i style={{background:d.accent}}/>{d.note}</small>:null})()}
      {design!==cim.design&&<Button kind="outline" onClick={applyDesign} disabled={dirty} loading={saveState.status==='saving'}>Apply as a new version</Button>}
      <h5 className="cim-sub"><Image size={14}/> Images</h5><ImagePanel deal={deal} pages={pages} updateFrom={updateFrom} onApply={hasCim&&!dirty&&cim.imagesCurrent===false?applyImages:null} applying={saveState.status==='saving'}/>
      <h5 className="cim-sub"><ListTree size={14}/> Page composition</h5><Composition deal={deal} compact/></details>
    </aside>
   </div>}
   {openVersion&&<VersionView v={openVersion} deal={deal} onClose={()=>setOpenVersion(null)}/>}

   {hasCim&&<ActionDock status={<><StatePill tone={approved?'good':'amber'}>{badge}</StatePill>{approved&&<small className="dock-note">Locked · earlier versions are preserved</small>}{queue.length>0&&!approved&&<small className="dock-note">{queue.length} revision request{queue.length>1?'s':''} waiting</small>}</>}
    reasons={approved?[]:reasons} ready={approved?'Approved — continue to the listing content':'Ready to approve'}>
    {approved?<Button onClick={()=>go(4)}>Generate listing content <ArrowRight size={15}/></Button>:<>
     {outdated&&!queue.length?<Button onClick={rebuild} loading={saveState.status==='saving'} disabled={dirty||!readiness?.canStartCim}><RefreshCcw size={15}/> Rebuild CIM from current inputs</Button>
     :<Button kind="outline" onClick={regenerate} loading={sending} disabled={!queue.length||dirty||!readiness?.canStartCim}><RefreshCcw size={15}/> Regenerate CIM{queue.length?` (${queue.length})`:''}</Button>}
     <Button className="approve" onClick={approve} loading={busy} disabled={!canApprove}><CheckCircle2 size={16}/> Approve CIM</Button></>}
   </ActionDock>}
   <HowTo>The CIM is produced automatically from the submitted Seller Interview and the approved financial review. Review it page by page, add revision instructions for any page and press Regenerate CIM: each instruction is applied as a targeted change and saved as a new version, so earlier versions are never lost. Approval needs a finished render, no open Critical findings and every Major finding fixed or waived. The approved version is locked; later changes to the financials or the interview make it out of date.</HowTo>
  </div>
 </div>
}

// Verified research findings the CIM may cite (Research & completeness tab). Unverified findings are not offered.
function ResearchCites({deal}){const [items,setItems]=useState(null);useEffect(()=>{api.get(`/deals/${deal._id}/research`).then(r=>setItems(r.research.topics.flatMap(t=>t.findings.filter(f=>f.verified).map(f=>({...f,topicLabel:t.label}))))).catch(()=>setItems([]))},[deal._id]);
 if(!items?.length)return null;
 return <details className="panel form-panel research-cites"><summary><span className="eyebrow">RESEARCH</span><b>{items.length} verified finding{items.length===1?'':'s'} the CIM can cite</b></summary><ul>{items.map(f=><li key={f._id}><b>{f.topicLabel}:</b> {f.finding} <small className="muted">({f.source}, retrieved {f.retrievedAt})</small></li>)}</ul></details>}

// Rule-based page plan: which pages the CIM has and why (required / optional / industry), plus the pages left out.
function Composition({deal,compact}){
 const [plan,setPlan]=useState(null),[error,setError]=useState('');
 useEffect(()=>{api.get(`/deals/${deal._id}/cim/composition`).then(setPlan).catch(e=>setError(e.message))},[deal._id,deal.updatedAt]);
 if(error)return <p className="muted">{error}</p>;
 if(!plan)return null;
 return <div className={'composition'+(compact?' compact':'')}>{!compact&&<h4>Planned pages · {plan.pages.length}</h4>}
  <ol>{plan.pages.map(p=><li key={p.title}><b>{p.title}</b> <StatePill tone={p.kind==='required'?'good':'muted'}>{p.kind}</StatePill><small>{p.reason}</small></li>)}</ol>
  {plan.excluded?.length>0&&<><h5>Left out</h5><ul className="muted">{plan.excluded.map(e=><li key={e.title}><b>{e.title}</b> — {e.reason}</li>)}</ul></>}</div>}

// Read-only view of an older CIM version: its pages and the PowerPoint/PDF it produced.
function VersionView({v,deal,onClose}){
 const dl=(id,ext)=>downloadFile(`/deals/${deal._id}/files/${id}`,`${deal.code||'deal'}_CIM_v${v.number}.${ext}`);
 return <div className="panel version-view"><div className="panel-heading"><div><h4><History size={15}/> Version {v.number} · {v.status}</h4><small>{new Date(v.createdAt).toLocaleString()} · read-only</small></div>
  <div className="tool-actions">{v.pptxFileId&&<Button kind="outline" onClick={()=>dl(v.pptxFileId,'pptx')}>PPTX</Button>}{v.pdfFileId&&<Button kind="outline" onClick={()=>dl(v.pdfFileId,'pdf')}>PDF</Button>}<Button kind="ghost" onClick={onClose}>Close</Button></div></div>
  <ol className="version-pages">{v.pages.map((p,i)=><li key={i}><b>{p.title}</b><p>{p.body}</p></li>)}</ol></div>}
