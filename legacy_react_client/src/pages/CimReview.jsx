import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {api,downloadFile} from '../lib/api.js';
import {fitViewer} from '../lib/slideFit.js';
import {useSaver} from '../lib/save.js';
import {Button,Notice,StatePill,SaveState,StaleBanner,TextField} from '../components/UI.jsx';
import {CheckCircle2,FileText,ChevronLeft,ChevronRight,History,ShieldAlert,Plus,X,RefreshCcw,Download,PenLine,ArrowRight,CircleAlert,LoaderCircle,Info,MoreHorizontal} from 'lucide-react';
import {ActionDock,AttentionList,HowTo,StepTrack,StepAlert} from '../components/StepKit.jsx';
import BottomBar from '../components/BottomBar.jsx';
import ImagePanel from '../components/ImagePanel.jsx';
import Modal from '../components/Modal.jsx';
import {pageFields,samePages,blockLines,blockSummary,revisionBody,drawnAs,renderedSlide,financialPage,slideRail,slideHint,pointsText,pointsFromText,snapshotText,snapshotFromText,remakeRequest,slideNumbers} from '../lib/cimPages.js';
import {exhibitForm,setExhibitValue,exhibitProblem} from '../lib/cimExhibits.js';
import {pagesText,writerStatus} from '../lib/cimWriter.js';
import {liveReasons} from '../lib/pictureStatus.js';
import {editorStatus,editorSummary,reviewPending} from '../lib/cimEditor.js';
import {isLong,qaList} from '../lib/qaList.js';
import {cimFinancials,figuresUsed} from '../lib/financialForm.js';
import CimFinancials from '../components/CimFinancials.jsx';

// Step 3 — EDIT & DOWNLOAD CIM (client workflow "STEP 3" and prototype step3Cim).
// The CIM is produced automatically once the Seller Interview is submitted and the financial review is approved;
// the broker reviews it page by page, downloads the PowerPoint/PDF, queues revision instructions per page,
// presses REGENERATE CIM (the waiting instructions become targeted revisions and a new version; with none waiting the whole
// CIM is written again from the current inputs, D89), then APPROVE CIM.
// The financial review itself lives in the Financial dashboard tool (?view=financials), not in this step.
const SEV_TONE={critical:'error',major:'amber',minor:'muted',info:'muted'};
const STAGES=['Waiting for information','Queued','Generating','Under automated QA','Ready for review','Approved'];
const REV_LABEL={open:'Requested',fixed:'Applied',waived:'Closed',resolved:'Applied',rejected:'Not applied'};

export default function CimReview({deal,updateFrom,saveAction,busy,go}){
 const cim=deal.cim||{},validity=deal.validity||{};
 const [,setParams]=useSearchParams();
 const [readiness,setReadiness]=useState(null),[error,setError]=useState('');
 const [pages,setPages]=useState(()=>cim.pages?.map(p=>({...p}))||[]);
 const [cur,setCur]=useState(0),[at,setAt]=useState(0),[editing,setEditing]=useState(false),[waivers,setWaivers]=useState({}),[openVersion,setOpenVersion]=useState(null);
 // Findings: only those that need a decision until the others are asked for, long messages folded, a waive box only after "Waive…".
 const [qaAll,setQaAll]=useState(false),[qaMore,setQaMore]=useState({}),[waiving,setWaiving]=useState({}),[sent,setSent]=useState({});
 // Review rail tab (concept 08): Review findings, queued revisions, versions.
 const [railModal,setRailModal]=useState(null),closeRail=()=>setRailModal(null);
 // Keep the selected page visible inside the page list (scrolls the list only, never the page).
 useEffect(()=>{const nav=document.querySelector('.cim-thumbs'),el=nav?.children[at];if(!el)return;const top=el.getBoundingClientRect().top-nav.getBoundingClientRect().top+nav.scrollTop,bottom=top+el.offsetHeight;if(top<nav.scrollTop)nav.scrollTop=top-4;else if(bottom>nav.scrollTop+nav.clientHeight)nav.scrollTop=bottom-nav.clientHeight+4},[at]);
 const [saveState,runSave]=useSaver();
 // Revision instructions wait in a queue until REGENERATE CIM; the queue is the deal's, so it survives a reload and a new
 // version. (Queues were kept per version before: one left for this version is taken over.)
 const qKey=`dh:cimrev:${deal._id}`,qOld=`${qKey}:${cim.number||0}`;
 const [queue,setQueue]=useState(()=>{try{return JSON.parse(localStorage.getItem(qKey)||localStorage.getItem(qOld)||'[]')}catch{return []}});
 const [revText,setRevText]=useState(''),[revPage,setRevPage]=useState('current'),[revScope,setRevScope]=useState(''),[sending,setSending]=useState(false);
 useEffect(()=>{try{setQueue(JSON.parse(localStorage.getItem(qKey)||localStorage.getItem(qOld)||'[]'))}catch{setQueue([])}},[qKey]);
 const storeQueue=q=>{setQueue(q);localStorage.removeItem(qOld);if(q.length)localStorage.setItem(qKey,JSON.stringify(q));else localStorage.removeItem(qKey)};

 const renderStatus=cim.render?.status,rendering=['queued','running'].includes(renderStatus)||['queued','generating'].includes(cim.status);
 // The AI writer (backend collateral/writer.py) writes the pages in the background; this page follows its progress.
 const writer=cim.writer||{},writing=['queued','running'].includes(writer.state);
 const progress=writerStatus(writer,{rendering,version:cim.number||null});
 // The Principal Editor (backend collateral/editor.py) reviews each rendered version; approval waits for it.
 const editor=cim.editor||{},reviewing=reviewPending(cim);
 const review=editorStatus(editor),reviewed=editorSummary(editor);
 const finance=cimFinancials(deal),used=figuresUsed(deal);
 useEffect(()=>{if(!rendering&&!writing&&!reviewing&&finance.state!=='reading')return;const t=setInterval(()=>{api.get(`/deals/${deal._id}`).then(r=>updateFrom({deal:r.deal})).catch(()=>{})},4000);return()=>clearInterval(t)},[deal._id,rendering,writing,reviewing,finance.state]);
 useEffect(()=>{api.get(`/deals/${deal._id}/readiness`).then(setReadiness).catch(e=>setError(e.message))},[deal._id,deal.updatedAt]);
 // A new version from the server (regenerate, edit) replaces local page edits.
 useEffect(()=>{setPages(cim.pages?.map(p=>({...p}))||[]);setCur(c=>Math.min(c,Math.max(0,(cim.pages?.length||1)-1)));setQaAll(false)},[cim.number]);

 const act=async(fn,options)=>{setError('');try{const r=await runSave(fn,options);if(r)updateFrom(r);return r}catch(e){setError(e.message)}};
 // Pages keep their key, layout and blocks (key figures, tables, charts). The brand's colours apply: brokers pick no design.
 const savePages=()=>act(()=>api.patch(`/deals/${deal._id}/cim`,{pages:pages.map(pageFields)})).then(r=>{if(r)setEditing(false)});
 // Placed images are CIM inputs: save the current pages again so the pictures go into a new version.
 const applyImages=()=>act(()=>api.patch(`/deals/${deal._id}/cim`,{pages:pages.map(pageFields)}));
 // A finding waived while another save runs waits for its turn (its button turns meanwhile), so no click is lost (D132).
 const waive=async f=>{setSent(s=>({...s,[f._id]:true}));await act(()=>api.post(`/deals/${deal._id}/cim/findings/${f._id}/waive`,{reason:waivers[f._id]||''}),{wait:true});setSent(s=>({...s,[f._id]:false}))};
 const retryRender=()=>act(()=>api.post(`/deals/${deal._id}/cim/render/retry`));
 // Only the financial pages are drawn again from the approved review: no AI, and the other pages keep their words.
 const updateFinancials=()=>act(()=>api.post(`/deals/${deal._id}/cim/financials`));
 const startNow=()=>act(()=>api.post(`/deals/${deal._id}/cim/draft`));
 const approve=()=>saveAction(async()=>{const r=await api.post(`/deals/${deal._id}/cim/approve`);updateFrom(r)});
 // GENERATE LISTING CONTENT: the AI writes the first listing draft when there is none yet (usually it started on approval), then Step 4.
 const generateListing=async()=>{const ls=deal.listings||{};if(!ls.number&&!['queued','running'].includes(ls.writer?.state))await saveAction(async()=>updateFrom(await api.post(`/deals/${deal._id}/listings/generate`,{})));go(4)};
 const showVersion=n=>{setError('');api.get(`/deals/${deal._id}/cim/versions/${n}`).then(setOpenVersion).catch(e=>setError(e.message))};
 const openFinancials=()=>{setParams({step:'3',view:'financials'});document.querySelector('.main-area')?.scrollTo({top:0,behavior:'smooth'});window.scrollTo({top:0,behavior:'smooth'})};
 const dl=(id,ext)=>downloadFile(`/deals/${deal._id}/files/${id}`,`${deal.code||'deal'}_CIM_v${cim.number}.${ext}`).catch(e=>setError(e.message));
 // The source manifest and the quality report are for the brokerage only; buyers get the PowerPoint or the PDF.
 const internal=(id,name)=>downloadFile(`/deals/${deal._id}/files/${id}`,`${deal.code||'deal'}_CIM_v${cim.number}_${name}`).catch(e=>setError(e.message));
 // An earlier version comes back as a new version; every version stays.
 const restore=v=>{if(!window.confirm(`Bring back version ${v.number} as version ${(cim.number||0)+1}?\n\nEvery version stays in Versions. The new version needs its own review and approval.`))return;setOpenVersion(null);setRailModal(null);act(()=>api.post(`/deals/${deal._id}/cim/versions/${v.number}/restore`))};
 const outline=()=>downloadFile(`/deals/${deal._id}/cim/outline.txt`,`${deal.code||'deal'}_CIM_outline.txt`).catch(e=>setError(e.message));

 const addRequest=()=>{const page=revPage==='all'?null:revPage==='current'?cur+1:Number(revPage);storeQueue([...queue,{id:Date.now(),page,text:revText.trim(),...(revScope?{scope:revScope}:{})}]);setRevText('');setRevScope('')};
 const scopeLabel=v=>(cim?.scopes||[]).find(s=>s.value===v)?.label||'';
 // D107: every waiting request goes to the AI, which works out what it is about (text, a title, a fact, a picture).
 const textQueue=queue;
 // REGENERATE CIM is the one button for a new version: it applies the waiting requests, or writes the whole CIM again from the
 // current interview and approved financials when none waits or one only says "remake it". Earlier versions stay.
 // While nothing changed since the version was made, a full remake gives the same pages: then the pages with open findings are corrected (D128).
 const remaking=!textQueue.length||textQueue.some(remakeRequest),fixPages=textQueue.length?[]:cim.toCorrect||[];
 const remake=async()=>{const n=cim.number||0;
  if(fixPages.length){if(window.confirm(`Correct the open findings on ${pagesText(fixPages)} as version ${n+1}? Every other page stays as it is.`))await act(()=>api.post(`/deals/${deal._id}/cim/draft`,{rebuild:true}));return}
  if(!window.confirm(`Make the whole CIM again as version ${n+1}, from the current interview and approved financials? It takes a few minutes.\n\nText changes made in version ${n} are not carried over; version ${n} stays in Versions.${approved?' The new version needs approval again.':''}`))return;
  if(await act(()=>api.post(`/deals/${deal._id}/cim/draft`,{rebuild:true,full:true})))storeQueue(queue.filter(q=>!remakeRequest(q)))};
 const applyRequests=async()=>{if(approved&&!window.confirm('Regenerating makes a new CIM version that needs approval again. The approved version stays readable. Continue?'))return;
  setError('');setSending(true);const left=[...queue];
  try{for(const q of textQueue){const r=await api.post(`/deals/${deal._id}/cim/revisions`,revisionBody(q));left.splice(left.indexOf(q),1);storeQueue([...left]);updateFrom(r)}}
  catch(e){setError(e.message)}finally{setSending(false)}};

 const regenerate=()=>remaking?remake():applyRequests();

 const findings=cim.findings||[],open=findings.filter(f=>f.status==='open'),qa=qaList(findings,{all:qaAll});
 const blocking=open.filter(f=>f.severity==='critical'||f.severity==='major');
 const showFindings=()=>{setQaAll(!blocking.length);setRailModal('review')};
 const dirty=!samePages(pages,cim.pages);
 const imgUrl=id=>`/api/deals/${deal._id}/files/${id}`;
 // The slide picture comes from the saved version: the local pages may predate the render (see renderedSlide).
 const slideOf=i=>renderedSlide(pages,cim.pages,i);
 const approved=cim.status==='approved'&&validity.cim?.state!=='stale';
 const hasCim=!!cim.number&&pages.length>0;
 // Placed pictures this version leaves out, and why (D94). The server keeps a reason while its page's pictures are unchanged
 // and lists changed placements as pending (D97); unsaved page edits leave only the size reasons.
 const unshown=hasCim?liveReasons(cim.unshownPictures,dirty):{},pendingPictures=hasCim?(cim.pendingPictures||[]):[];
 const placedCount=(deal.files||[]).filter(f=>f.category==='image'&&f.cimUse).length,hiddenCount=Object.keys(unshown).length;

 // Inputs the CIM needs (production waits on these).
 const blockers=[];
 if(readiness&&!readiness.interviewReady)blockers.push({text:'Seller Interview not complete',sub:readiness.responses?.canContinue?`${readiness.responses.percent}% is answered: press REVIEW CIM in step 2`:`${readiness.responses?.count||0} of ${readiness.responses?.total||0} required questions answered; half is enough. Send it to the seller, or upload the completed interview.`,cta:'Go to step 2',fn:()=>go(2)});
 // Before the first CIM the financials are settled on this page (CimFinancials); with a CIM, figures changed since are looked over first.
 if(hasCim&&readiness&&!readiness.financialReady)blockers.push({text:'The financials changed',sub:'Look them over and use them for the CIM',cta:'Open financials',fn:openFinancials});
 if(readiness?.reopened?.length)blockers.push({text:`${readiness.reopened.length} relaunch answer${readiness.reopened.length>1?'s':''} reopened`,sub:'Confirm them in the Seller Interview',cta:'Go to step 2',fn:()=>go(2)});

 const stage=approved?5:writing?(writer.state==='queued'?1:2):readiness&&!readiness.canStartCim?0:!cim.number||cim.status==='queued'||renderStatus==='queued'?1
  :cim.status==='generating'||renderStatus==='running'?2:cim.status==='ready'||cim.status==='approved'?4:3;
 const badge=cim.number?`v${cim.number} · ${approved?'Approved':cim.status==='approved'?'Out of date':STAGES[stage]}`:'Not produced yet';

 const reasons=[];
 if(!hasCim&&readiness&&finance.state!=='used')reasons.push({text:finance.state==='reading'?'Reading the financials':'The financials are missing'});
 blockers.forEach(b=>reasons.push({text:b.text,onClick:b.fn}));
 if(hasCim&&!pages.some(x=>x.body?.trim()))reasons.push({text:'Pages have no text'});
 if(dirty)reasons.push({text:'Save the page edit',onClick:()=>setEditing(true)});
 if(writing)reasons.push({text:'The AI writer is still writing the CIM'});
 else if(rendering)reasons.push({text:'Production is still running'});
 else if(reviewing)reasons.push({text:'The Principal Editor is still reviewing the CIM'});
 else if(['blocked','failed'].includes(renderStatus))reasons.push({text:'Rendering failed — retry production'});
 if(blocking.length&&!writing&&!rendering&&!reviewing)reasons.push({text:`${blocking.length} QA finding${blocking.length>1?'s':''} to fix or waive`,onClick:()=>showFindings()});
 const outdated=hasCim&&!approved&&cim.status==='approved';
 if(outdated)reasons.push({text:'Inputs changed — press REGENERATE CIM',onClick:readiness?.canStartCim&&remaking?remake:undefined});
 const canApprove=!!readiness?.canStartCim&&pages.some(x=>x.body?.trim())&&cim.status==='ready'&&!blocking.length&&!dirty;

 const page=pages[cur]||{},queuedOn=n=>queue.some(q=>q.page===n);
 // The left rail and the pager go slide by slide (D91); the page of the slide shown is the one edited and revised.
 const rail=slideRail(cim,pages),shown=rail[Math.min(at,rail.length-1)]||{},hint=slideHint(shown);
 const goSlide=i=>{const next=Math.max(0,Math.min(rail.length-1,i));setAt(next);if(rail[next]?.page)setCur(rail[next].page-1);setEditing(false)};
 // A page chosen elsewhere (a finding's page link, the editor's arrows) shows its first slide.
 // The CIM opens on its cover.
 const seenCur=useRef(cur);
 useEffect(()=>{if(seenCur.current===cur)return;seenCur.current=cur;if(rail[at]?.page!==cur+1){const i=rail.findIndex(s=>s.page===cur+1);if(i>=0)setAt(i)}},[cur]);
 useEffect(()=>{setAt(a=>Math.min(a,Math.max(0,rail.length-1)))},[rail.length]);
 // The slide takes the height the notices and the rows under it leave (D96): nothing is pushed out of the viewer.
 const viewerRef=useRef(null);
 useLayoutEffect(()=>{const v=viewerRef.current;if(!v)return;fitViewer(v);const ro=new ResizeObserver(()=>fitViewer(v));ro.observe(v);for(const c of v.children)ro.observe(c);return()=>ro.disconnect()});
 const setPage=(k,v)=>setPages(p=>p.map((x,j)=>j===cur?{...x,[k]:v}:x));
 const setFields=fields=>setPages(p=>p.map((x,j)=>j===cur?{...x,...fields}:x));

 // Concept 08 layout: the step bar (title, version, downloads, REGENERATE CIM, APPROVE CIM), then the pages rail, the
 // page viewer (the page, the pager with "Edit text", the page editor) and the review rail (the production track, then
 // Review · Revisions · Images · Versions). The pages rail's children stay the page buttons in page order (the effect
 // above scrolls to children[cur]); section names are drawn by CSS.
 const counts={critical:0,major:0,minor:0};open.forEach(f=>{if(counts[f.severity]!=null)counts[f.severity]++});
 const versions=cim.versions||[];
 // The CIM's production states: at the top of the review rail once there is a CIM, otherwise under the step's bar.
 const track=<StepTrack items={STAGES.map((s,i)=>({label:s,state:i<stage||approved?'done':i===stage?'current':'todo'}))}/>;
 // The CIM's lasting state, as step alerts at the top of the page viewer (D86); the fixes are in the bar at the bottom.
 const writerFailed=['blocked','failed'].includes(writer.state),renderFailed=['blocked','failed'].includes(renderStatus);
 const legacy=hasCim&&!!cim.legacyFormat&&!approved&&!writing;
 const approvedOld=!(cim.status==='approved'||validity.cim?.state!=='stale')&&[...(cim.versions||[])].filter(v=>v.status==='approved').sort((x,y)=>y.version-x.version)[0];
 const alerts=<>
  {progress&&<StepAlert tone={progress.late?'warn':'info'} busy title={`${progress.step}…`}>{progress.note} You can leave this page; it updates by itself.</StepAlert>}
  {review&&!progress&&<StepAlert busy title={`${review.step}…`}>{review.note} You can leave this page; it updates by itself.</StepAlert>}
  {writerFailed&&<StepAlert tone="error" title="The CIM could not be written.">{writer.message}{readiness?.canStartCim?` Press ${hasCim?'REGENERATE CIM':'Start production now'} when it is fixed.`:''}</StepAlert>}
  {writer.state==='done'&&writer.unchanged&&writer.correcting&&writer.version===cim.number&&!approved&&!rendering&&!reviewing&&<StepAlert tone="warn" title={writer.message}>Edit the page, request a revision or waive the finding with a reason. REGENERATE CIM now makes the whole CIM again.</StepAlert>}
  {writer.state==='done'&&writer.unchanged&&!writer.correcting&&writer.version===cim.number&&!approved&&!rendering&&!reviewing&&<StepAlert title={`Nothing changed: the CIM stays at version ${cim.number}.`}>The interview, financials and brand are the same as when it was written, so making it again gives the same pages. To change the text, add a revision request.{blocking.length>0&&' The open findings on the right need your decision: fix each one or waive it with a reason.'}</StepAlert>}
  <AttentionList>
   {cim.status==='approved'||validity.cim?.state!=='stale'?<StaleBanner entry={validity.cim} label="The approved CIM"/>
    :<StepAlert title={`${approvedOld?`v${approvedOld.version}`:'The approved version'} is the approved version, but its inputs changed.`}>v{cim.number} uses the current interview and financials. Review it and approve it to replace {approvedOld?`v${approvedOld.version}`:'it'}{rendering?' once production finishes':''}.</StepAlert>}
  </AttentionList>
  {counts.critical>0&&!approved&&!progress&&!review&&!rendering&&<StepAlert tone="error" title="This version needs manual review.">{counts.critical} Critical finding{counts.critical>1?'s':''} could not be corrected automatically, so it cannot be approved or sent to a buyer. See the findings on the right.</StepAlert>}
  {renderStatus==='blocked'&&<StepAlert tone="error" title="Production is blocked.">{cim.render.error}{cim.render.escalated?' Retries are used up; an administrator has been notified.':' Press Retry production below.'}</StepAlert>}
  {renderStatus==='failed'&&<StepAlert tone="error" title={`Production failed after ${cim.render.attempts} attempt(s).`}>{cim.render.escalated?'It has been escalated to an administrator. ':''}{cim.render.error} Press Retry production below.</StepAlert>}
  {cim.financialsCurrent===false&&hasCim&&!legacy&&!writing&&!rendering&&!reviewing&&<StepAlert title={cim.financialsChange==='redraw'?'The financial pages were drawn by an earlier version of DealHack.':'The approved financials changed after this version.'}>{cim.financialsChange==='redraw'?'The figures are the approved ones. Update financial pages draws those pages again in the current layout and keeps every other page\'s text.':'Update financial pages draws only those pages again and keeps every other page\'s text. REGENERATE CIM writes the whole CIM again.'} <Button kind="outline" onClick={updateFinancials} loading={saveState.status==='saving'} disabled={dirty}>Update financial pages</Button></StepAlert>}
  {legacy&&<StepAlert title="This CIM was built with the earlier page format.">Press REGENERATE CIM below to get the new layout and AI-written pages.</StepAlert>}
 </>;
 // A full remake waits for the version being produced; a request does not.
 const remakeFirst=(outdated||legacy)&&remaking,regenerateButton=<Button kind={remakeFirst?undefined:'outline'} onClick={regenerate} loading={sending||saveState.status==='saving'} title={fixPages.length?`Correct the open findings on ${pagesText(fixPages)}`:remaking?'Make the whole CIM again from the current interview and financials':`Apply the ${textQueue.length} waiting request${textQueue.length===1?'':'s'}`}
  disabled={dirty||!readiness?.canStartCim||writing||(remaking&&(rendering||reviewing))}><RefreshCcw size={15}/> REGENERATE CIM{textQueue.length>0&&<span className="btn-count">{textQueue.length}</span>}</Button>;
 const howTo=<HowTo>The CIM is produced automatically from the completed Seller Interview and the financials. Review it page by page, add revision instructions for any page and press REGENERATE CIM: each instruction is applied as a targeted change and saved as a new version, so earlier versions are never lost. With no instruction waiting, REGENERATE CIM corrects the pages with open findings; when there are none, or the interview, financials or brand changed, it makes the whole CIM again. After each render the Principal Editor checks the rendered pages and reviews the text, corrects what it can (at most two rounds) and lists the rest with a suggested fix. Approval needs a finished render and review, no open Critical findings and every Major finding fixed or waived. The approved version is locked; later changes to the financials or the interview make it out of date.</HowTo>;
 return <div className="stack cim-doc">
  <div className="panel form-panel step-panel cim-step">
   <ActionDock lead={<><h3>EDIT & DOWNLOAD CIM</h3><StatePill tone={approved?'good':cim.status==='approved'?'error':cim.number?'amber':'muted'}>{badge}</StatePill></>}
    status={<><SaveState state={saveState}/>{approved&&<small className="dock-note">Locked · earlier versions are preserved</small>}{queue.length>0&&!approved&&<small className="dock-note">{queue.length} revision request{queue.length>1?'s':''} waiting</small>}</>}
    reasons={hasCim&&!approved?reasons:[]} ready={hasCim?(approved?'Approved — continue to the listing content':'Ready to approve'):undefined}
    tools={hasCim&&<>
     <Button kind="outline" onClick={()=>dl(cim.pptxFileId,'pptx')} disabled={!cim.pptxFileId} title={cim.pptxFileId?'PowerPoint (.pptx) · Editable':'PowerPoint not built yet'}><Download size={15}/> PowerPoint</Button>
     <Button kind="outline" onClick={()=>dl(cim.pdfFileId,'pdf')} disabled={!cim.pdfFileId} title={cim.pdfFileId?'PDF · High-quality print version':'PDF not rendered yet'}><Download size={15}/> PDF</Button>
     <details className="head-menu dock-more" onClick={e=>{if(e.target.closest('.menu-pop button'))e.currentTarget.open=false}}><summary className="btn outline icon-only" aria-label="More downloads" title="More downloads"><MoreHorizontal size={16}/></summary><div className="menu-pop"><button type="button" onClick={outline}><FileText size={15}/>Slide outline (.txt)</button>
      {cim.quality?.sourcesFileId&&<button type="button" onClick={()=>internal(cim.quality.sourcesFileId,'sources.csv')}><FileText size={15}/>Source manifest (.csv) · internal</button>}
      {cim.quality?.reportFileId&&<button type="button" onClick={()=>internal(cim.quality.reportFileId,'quality_report.html')}><FileText size={15}/>Quality report (.html) · internal</button>}</div></details></>}>
    {hasCim&&<>
     {approved&&textQueue.length>0&&regenerateButton}
     {approved?<Button onClick={generateListing} loading={busy}>GENERATE LISTING CONTENT <ArrowRight size={15}/></Button>:<>
      {renderFailed&&<Button kind="outline" onClick={retryRender} loading={saveState.status==='saving'}><RefreshCcw size={15}/> Retry production</Button>}
      {regenerateButton}
      <Button kind={remakeFirst?'outline':undefined} className={remakeFirst?'':'approve'} onClick={approve} loading={busy} disabled={!canApprove}><CheckCircle2 size={16}/> APPROVE CIM</Button></>}</>}
   </ActionDock>
   {!hasCim&&track}

   {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
   {!hasCim&&alerts}

   {blockers.length>0&&<div className="cim-blockers"><b><CircleAlert size={16}/> CIM production is waiting on {blockers.length} item{blockers.length>1?'s':''}</b>
    <ul>{blockers.map(b=><li key={b.text}><span><strong>{b.text}</strong><small>{b.sub}</small></span><Button kind="outline" onClick={b.fn}>{b.cta} <ArrowRight size={14}/></Button></li>)}</ul>
    <p className="muted">The first-call recording is not required. Production starts automatically as soon as the last item is resolved.</p></div>}

   {!hasCim&&finance.state!=='used'&&<CimFinancials deal={deal} finance={finance} complete={!!readiness?.interviewReady} updateFrom={updateFrom} openFinancials={openFinancials}/>}
   {!hasCim&&!blockers.length&&finance.state==='used'&&<div className="cim-empty">{rendering||writing?<><LoaderCircle className="spinner" size={22}/><b>The AI writer is writing the CIM from the approved interview, verified research and financials; then the slides are rendered.</b><p className="muted">You can leave this page — it updates automatically.</p></>
    :<><FileText size={26}/><b>The Seller Interview and the financials are ready.</b><p className="muted">The CIM starts by itself. If production has not started yet, start it now.</p><BottomBar label="CIM production"><Button onClick={startNow} loading={saveState.status==='saving'}>Start production now</Button></BottomBar></>}
    <Composition deal={deal}/></div>}
   {!hasCim&&<ResearchCites deal={deal}/>}

   {hasCim&&<div className="cim-workspace">
    <div className="cim-pages"><div className="cim-pages-head"><b>Slides</b><small>{rail.length}</small></div>
     <nav className="cim-thumbs" aria-label="CIM slides">{rail.map((r,i)=>{const starts=i===0||r.section!==rail[i-1].section;return <button type="button" key={i} className={'cim-thumb'+(i===at?' current':'')+(starts?' sec-start':'')} data-section={starts?r.section:undefined} onClick={()=>goSlide(i)}>
      {r.fileId?<img src={imgUrl(r.fileId)} alt=""/>:<span className="cim-thumb-blank">{r.label}</span>}
      <small>{i+1}. {r.label}</small>{r.page&&queuedOn(r.page)&&<i className="rev-tag">rev</i>}</button>})}</nav></div>

    <section className="cim-viewer" ref={viewerRef}>
     {alerts}
     {openVersion&&<VersionView v={openVersion} deal={deal} onClose={()=>setOpenVersion(null)} onRestore={openVersion.number!==cim.number&&!writing&&!rendering?()=>restore(openVersion):null}/>}
     <div className="cim-frame">{shown.fileId?<img src={imgUrl(shown.fileId)} alt={`CIM slide ${at+1}: ${shown.label}`}/>
      :<div className="cim-slide">{page.section&&<small className="cim-section">{page.section}</small>}<b>{page.title||'Untitled page'}</b>{page.lede&&<small className="muted">{page.lede}</small>}{page.headline&&<strong className="cim-headline">{page.headline}</strong>}<p>{page.body||(page.blocks?.length?'':'No text yet.')}</p><BlockText blocks={page.blocks}/>{rendering&&<small><LoaderCircle className="spinner" size={13}/> Rendering…</small>}</div>}</div>
     <div className="cim-pager"><Button kind="outline" onClick={()=>goSlide(at-1)} disabled={at===0}><ChevronLeft size={15}/> Previous</Button><span>Slide {at+1} of {rail.length}{shown.label?<> · <b>{shown.label}</b></>:null}</span>
      <Button kind="outline" className="cim-edit-toggle" onClick={()=>setEditing(true)} aria-haspopup="dialog" disabled={!shown.page} title={shown.page?`Edit the text of page ${cur+1}`:hint}><PenLine size={14}/> Edit text</Button>
      {shown.page&&financialPage(page)&&<Button kind="outline" onClick={openFinancials} title="Edit the approved financial figures"><PenLine size={14}/> Edit figures</Button>}
      <Button kind="outline" onClick={()=>goSlide(at+1)} disabled={at>=rail.length-1}>Next <ChevronRight size={15}/></Button></div>
     {hint&&<p className="cim-slide-hint muted">{hint}</p>}
     {shown.page&&financialPage(page)&&<div className="cim-fin-actions"><small>{cim.financialsCurrent===false?(cim.financialsChange==='redraw'?'These are the approved figures, in an earlier layout.':'These figures are older than the approved financials.'):cim.financialsCurrent===null?'The financials were changed and wait for approval.':'These figures come from the approved financials.'}</small>
      {cim.financialsCurrent===false&&<Button kind="outline" onClick={updateFinancials} loading={saveState.status==='saving'} disabled={dirty||writing||rendering||reviewing}><RefreshCcw size={14}/> Update financial pages</Button>}</div>}
     {/* The page editor, in a modal: the page as saved on the left, its words on the right; Previous / Next move
         through the pages without closing it. Edits stay (unsaved) when it closes, until saved or discarded. */}
     {editing&&<Modal className="page-edit-modal" title={<><PenLine size={16}/> Edit page {cur+1} of {pages.length}</>}
      
       onClose={()=>setEditing(false)}
       foot={close=><><Button kind="ghost" onClick={()=>{setPages(p=>[...p.slice(0,cur+1),{title:'',body:'',...(page.section?{section:page.section}:{})},...p.slice(cur+1)]);setCur(cur+1)}}><Plus size={14}/> Add page after</Button>
        {pages.length>1&&<Button kind="ghost" className="danger-text" onClick={()=>{setPages(p=>p.filter((_,j)=>j!==cur));setCur(c=>Math.max(0,c-1))}}>Remove page</Button>}
        <span className="grow"/>{dirty&&<small className={'modal-note'+(exhibitProblem(pages)?' danger-text':'')}>{exhibitProblem(pages)||'Unsaved changes'}</small>}
        {dirty&&<Button kind="ghost" onClick={()=>setPages(cim.pages?.map(p=>({...p}))||[])}>Discard changes</Button>}
        <Button kind="outline" onClick={close}>Close</Button>
        <Button onClick={savePages} loading={saveState.status==='saving'} disabled={!dirty||!!exhibitProblem(pages)}>Save as new version</Button></>}>
      <div className="page-edit">
       <div className="page-edit-preview">
        <div className="page-edit-nav"><Button kind="outline" onClick={()=>setCur(c=>Math.max(0,c-1))} disabled={cur===0} aria-label="Previous page"><ChevronLeft size={15}/></Button>
         <span>Page {cur+1} of {pages.length}{page.section?<> · {page.section}</>:null}</span>
         <Button kind="outline" onClick={()=>setCur(c=>Math.min(pages.length-1,c+1))} disabled={cur>=pages.length-1} aria-label="Next page"><ChevronRight size={15}/></Button></div>
        {slideOf(cur)?<img src={imgUrl(slideOf(cur))} alt={`CIM page ${cur+1} as saved`}/>
         :<div className="cim-slide">{page.section&&<small className="cim-section">{page.section}</small>}<b>{page.title||'Untitled page'}</b>{page.lede&&<small className="muted">{page.lede}</small>}{page.headline&&<strong className="cim-headline">{page.headline}</strong>}<p>{page.body||(page.blocks?.length?'':'No text yet.')}</p><BlockText blocks={page.blocks}/></div>}
        <small className="muted">{slideOf(cur)?'The page as saved. Your edits appear on it once saved.':'Preview of the page text.'}</small>
       </div>
       <div className="page-edit-fields">
        <TextField label="Page title" value={page.title} onChange={v=>setPage('title',v)} wide/>
        {page.template&&<TextField label="Line under the title" value={page.lede||''} onChange={v=>setPage('lede',v)} maxLength={200} wide/>}
        {drawnAs(page)==='text'&&(!page.template||page.template==='feature')&&<TextField label="Headline (the page's takeaway, under the title)" value={page.headline||''} onChange={v=>setPage('headline',v)} wide/>}
        {page.template?<TextField label="Page text" rows={14} value={page.body} onChange={v=>setPage('body',v)} wide
          hint="Keep the ## headings. Cards and steps: one line each, Title: text. Timeline: Year: what happened. Figures: value | label | note. Chart: Title: name, then label | value per line. Table: | a | b | per row. Takeaway: Label: text."/>
        :page.points?.length>0
         ?<TextField label="Numbered points (one per line: Title: text)" rows={10} value={pointsText(page.points)} hint="The slide numbers them 01, 02, … as cards; three to six points read best."
           onChange={v=>{const points=pointsFromText(v);setFields({points,body:points.map(p=>p.text?`• ${p.title}: ${p.text}`:`• ${p.title}`).join('\n')})}} wide/>
         :<TextField label="Page text" rows={page.snapshot?.length?8:12} value={page.body} onChange={v=>setPage('body',v)} wide/>}
        {page.snapshot?.length>0&&<TextField label="Company snapshot (one per line: Label: value)" rows={6} value={snapshotText(page.snapshot)} onChange={v=>setPage('snapshot',snapshotFromText(v))} wide/>}
        {page.sourcesNote&&<small className="muted">{page.sourcesNote}</small>}
        {page.blocks?.map((b,j)=>exhibitForm(b)&&<ExhibitFields key={j} block={b} onChange={next=>setPage('blocks',page.blocks.map((x,k)=>k===j?next:x))} onRemove={()=>setPage('blocks',page.blocks.filter((_,k)=>k!==j))}/>)}
        {page.blocks?.some(b=>!exhibitForm(b))&&<div className="cim-blocks" aria-label="Page blocks"><small className="muted">Also on this page (not edited here: figures come from the approved financials, answers from the Seller Interview):</small>
         <ul>{page.blocks.map((b,j)=>!exhibitForm(b)&&<li key={j}>{blockSummary(b)}</li>)}</ul></div>}
       </div>
      </div>
     </Modal>}
    </section>

    <aside className="cim-side" aria-label="Production, review, revisions, images, versions and financials">
     <section className="rail-card rail-track"><h4>CIM production</h4>{track}</section>
     {/* Review, revisions, images, versions and financials: a short card each; the full list opens in a window, so the side
        column never scrolls on its own. The cards are not hidden for the owner's read-only fieldset: they only open. */}
     <section className="rail-card rail-summary"><h4>Review</h4>
      <div className="sev-tiles">{[['critical','Critical'],['major','Major'],['minor','Minor']].map(([k,label])=><div key={k} className={'sev-tile '+k+(counts[k]?' has':'')}><b>{counts[k]}</b><small>{label}</small></div>)}</div>
      {reviewing?<small className="muted">What needs your decision is listed when the review is finished.</small>
       :blocking.length?<Button kind="outline" onClick={showFindings}>{blocking.length===1?'Show the finding to decide':`Show ${blocking.length} findings to decide`}</Button>
       :findings.length?<p className="qa-pass"><CheckCircle2 size={14}/> Nothing to decide · <button type="button" className="plain-link" onClick={showFindings}>Show {findings.length} finding{findings.length===1?'':'s'}</button></p>:<p className="qa-pass"><CheckCircle2 size={14}/> All checks passed</p>}
      {reviewed&&editor.images?.note&&<small className="warn-text rail-note">Image review not complete · <button type="button" className="plain-link" onClick={showFindings}>Why</button></small>}</section>
     <section className="rail-card rail-summary"><div className="rail-row"><div><h4>Revisions</h4><small className="muted">{textQueue.length?`${textQueue.length} request${textQueue.length===1?'':'s'} waiting: press REGENERATE CIM to ${textQueue.some(remakeRequest)?'make the whole CIM again':'apply'}`:queue.length?'A request is about a picture: change it under Images':'A page or the whole CIM'}</small></div><Button kind="outline" onClick={()=>setRailModal('revisions')}>{queue.length?`Requests (${queue.length})`:'Request a revision'}</Button></div></section>
     <section className="rail-card rail-summary"><div className="rail-row"><div><h4>Images</h4><small className={(hasCim&&!dirty&&cim.imagesCurrent===false)||hiddenCount?'warn-text':'muted'}>{hasCim&&!dirty&&cim.imagesCurrent===false?`Changed: apply them as a new version${hiddenCount?` · ${hiddenCount} not shown`:''}`:`${placedCount} placed in the CIM${hiddenCount?` · ${hiddenCount} not shown`:''}`}</small></div><Button kind="outline" onClick={()=>setRailModal('images')}>Images</Button></div></section>
     <section className="rail-card rail-summary"><div className="rail-row"><div><h4>Versions</h4><small className="muted">{versions.length} version{versions.length===1?'':'s'}</small></div><Button kind="outline" onClick={()=>setRailModal('versions')}>Versions</Button></div></section>
     {used&&<section className="rail-card rail-summary" data-testid="cim-figures"><div className="rail-row"><div><h4>Financials</h4><small className={used.checks>0?'warn-text':'muted'}>{used.checks>0?`${used.checks} to check`:'Nothing to check'}</small></div><Button kind="outline" onClick={openFinancials} title={`Figures used: ${used.text}`}>View</Button></div></section>}
     {railModal==='review'&&<Modal title="Review findings" className="rail-modal" onClose={closeRail}><div className="rail-panel qa-panel">
      {reviewed&&<p className="qa-summary"><ShieldAlert size={15}/> {reviewed}</p>}
      {!findings.length?<p className="qa-pass"><CheckCircle2 size={14}/> All checks passed</p>:<>{!qa.decide&&<p className="qa-pass"><CheckCircle2 size={14}/> Nothing needs your decision</p>}<ul className="qa-list">{qa.shown.map(f=>{const more=!!qaMore[f._id],folds=isLong(f.message)||!!f.fix;return <li key={f._id} className={f.status}>
       <div><StatePill tone={f.status==='open'?SEV_TONE[f.severity]:'good'}>{f.status==='open'?f.severity:f.status}</StatePill>{f.page&&<button type="button" className="plain-link" onClick={()=>setCur(Math.min(pages.length-1,f.page-1))}>Page {f.page}</button>}{f.source==='editor'&&<small className="qa-source">Principal Editor</small>}</div>
       <p className={folds&&!more?'qa-clamp':undefined}>{f.message}</p>
       {f.fix&&more&&<p className="qa-fix"><b>Suggested fix:</b> {f.fix}</p>}
       {folds&&<button type="button" className="plain-link qa-more" aria-expanded={more} onClick={()=>setQaMore(m=>({...m,[f._id]:!more}))}>{more?'Less':f.fix?'More and suggested fix':'More'}</button>}
       {f.status==='waived'&&<small className="muted">Waived by {f.waivedBy}: {f.waiverReason}</small>}
       {f.status==='open'&&f.severity==='critical'&&<small className="danger-text">Must be fixed — request a revision for this page.</small>}
       {f.status==='open'&&f.severity==='major'&&(waiving[f._id]?<div className="waive-row"><input autoFocus value={waivers[f._id]||''} onChange={e=>setWaivers(w=>({...w,[f._id]:e.target.value}))} placeholder="Waive with reason (10+ characters)" aria-label={`Reason for waiving the finding on page ${f.page||'—'}`}/><Button kind="outline" onClick={()=>waive(f)} loading={!!sent[f._id]} disabled={(waivers[f._id]||'').trim().length<10}>Waive</Button><Button kind="ghost" disabled={!!sent[f._id]} onClick={()=>setWaiving(w=>({...w,[f._id]:false}))}>Cancel</Button></div>
        :<button type="button" className="plain-link qa-waive" onClick={()=>setWaiving(w=>({...w,[f._id]:true}))}>Waive…</button>)}</li>})}</ul>
       {qa.rest>0&&<button type="button" className="plain-link qa-all" onClick={()=>setQaAll(!qaAll)}>{qaAll?'Hide what needs no decision':`Show ${qa.rest} more that need${qa.rest===1?'s':''} no decision`}</button>}</>}
      <ResearchCites deal={deal}/></div></Modal>}
     {railModal==='revisions'&&<Modal title="Revision requests" className="rail-modal" onClose={closeRail}><div className="rail-panel rev-card">
      {queue.length>0&&<section className="rev-waiting"><h4>Waiting ({queue.length})</h4><ul className="rev-queue">{queue.map(q=><li key={q.id}><b className="rev-where">{q.page?`Page ${q.page}`:'Whole CIM'}</b><span>{q.text}{remakeRequest(q)&&<small className="muted"> · makes the whole CIM again</small>}{q.scope&&<small className="muted"> · {scopeLabel(q.scope)}</small>}</span><button type="button" aria-label="Remove request" onClick={()=>storeQueue(queue.filter(x=>x.id!==q.id))}><X size={14}/></button></li>)}</ul></section>}
      <div className="rev-compose"><h4><PenLine size={15}/> Revision instructions</h4>
       <textarea rows={3} value={revText} onChange={e=>setRevText(e.target.value)} placeholder="e.g. Emphasize recurring revenue in the highlights"/>
       
       <div className="rev-row"><select aria-label="Page" value={revPage} onChange={e=>setRevPage(e.target.value)}><option value="current">This page ({cur+1}. {page.title||'Untitled'})</option><option value="all">Whole CIM</option>{pages.map((p,i)=><option key={i} value={i+1}>{i+1}. {p.title||'Untitled'}</option>)}</select><select aria-label="Applies to" title="Who this correction applies to. Owner learning groups repeated corrections by it." value={revScope} onChange={e=>setRevScope(e.target.value)}><option value="">Applies to: suggested</option>{(cim?.scopes||[]).map(s=><option key={s.value} value={s.value}>{s.label}</option>)}</select><Button kind="outline" onClick={addRequest} disabled={revText.trim().length<5}><Plus size={14}/> Add revision request</Button></div></div>
      {(cim.revisionRequests||[]).length>0&&<details className="rev-history"><summary>Earlier requests ({cim.revisionRequests.length})</summary><ul>{cim.revisionRequests.map(r=><li key={r._id}><span>{r.page?<b>Page {r.page}: </b>:null}{r.instruction.replace(/^page\s*\d+\s*:\s*/i,'')}{r.scope&&<small className="muted"> · {scopeLabel(r.scope)}</small>}</span><StatePill tone={r.status==='fixed'?'good':r.status==='rejected'?'error':'amber'}>{REV_LABEL[r.status]||r.status}</StatePill></li>)}</ul></details>}</div></Modal>}
     {railModal==='versions'&&<Modal title="CIM versions" className="rail-modal" onClose={closeRail}><div className="rail-panel"><ul className="ver-list">{versions.map(v=><li key={v.version}><button type="button" className="plain-link" onClick={()=>showVersion(v.version)}>v{v.version}</button><small>{new Date(v.createdAt).toLocaleString()}</small><StatePill tone={v.status==='approved'?'good':'muted'}>{v.status}</StatePill></li>)}</ul></div></Modal>}
     {/* Images: an upload started here finishes even if the window is closed (the deal reloads when it does). */}
     {railModal==='images'&&<Modal title="Images" className="rail-modal img-modal" onClose={closeRail}><div className="rail-panel img-rail"><ImagePanel deal={deal} pages={pages} slides={slideNumbers(cim,pages)} unshown={unshown} pending={pendingPictures} empty={hasCim?cim.emptyPictures:[]} updateFrom={updateFrom} onApply={hasCim&&!dirty&&cim.imagesCurrent===false?applyImages:null} applying={saveState.status==='saving'}/></div></Modal>}
     {howTo}
    </aside>
   </div>}
   {!hasCim&&howTo}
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
  <ol>{plan.pages.map(p=><li key={p.key||p.title}><b>{p.title}</b> <StatePill tone={p.kind==='required'?'good':'muted'}>{p.kind}</StatePill><small>{p.section?`${p.section} · `:''}{p.reason}</small></li>)}</ol>
  {plan.excluded?.length>0&&<><h5>Left out</h5><ul className="muted">{plan.excluded.map(e=><li key={e.title}><b>{e.title}</b> — {e.reason}</li>)}</ul></>}</div>}

// Read-only view of an older CIM version — its pages and the PowerPoint/PDF it produced — in a modal (on the page body,
// so the owner, whose step is a read-only fieldset, can still download and close it).
function VersionView({v,deal,onClose,onRestore}){
 const dl=(id,ext)=>downloadFile(`/deals/${deal._id}/files/${id}`,`${deal.code||'deal'}_CIM_v${v.number}.${ext}`);
 return <Modal className="version-modal" title={<><History size={16}/> Version {v.number} · {v.status}</>} sub={`${new Date(v.createdAt).toLocaleString()} · read-only`} onClose={onClose}
  foot={close=><><small className="muted">{v.pages.length} page{v.pages.length===1?'':'s'}</small><span className="grow"/>
   {v.pptxFileId&&<Button kind="outline" onClick={()=>dl(v.pptxFileId,'pptx')}><Download size={15}/> PowerPoint</Button>}{v.pdfFileId&&<Button kind="outline" onClick={()=>dl(v.pdfFileId,'pdf')}><Download size={15}/> PDF</Button>}
   {onRestore&&<Button kind="outline" onClick={onRestore}><RefreshCcw size={15}/> Restore as a new version</Button>}
   <Button kind="outline" onClick={close}>Close</Button></>}>
  <ol className="version-pages">{v.pages.map((p,i)=><li key={i}><b>{p.title}</b>{p.headline&&<strong className="cim-headline">{p.headline}</strong>}<p>{p.body}</p><BlockText blocks={p.blocks}/></li>)}</ol>
 </Modal>}

// The figures behind one exhibit of the page (a chart, map or flow), read from the seller's answers.
function ExhibitFields({block,onChange,onRemove}){
 const {rows}=exhibitForm(block),columns=rows[0]||[];
 return <fieldset className="exhibit-edit"><legend>{block.title||'Exhibit'}</legend>
  <div className="exhibit-grid" style={{gridTemplateColumns:columns.map(c=>c.number?'minmax(84px,1fr)':'minmax(140px,2.4fr)').join(' ')}}>
   {columns.map(c=><small key={c.path.join('.')} className="muted">{c.label}</small>)}
   {rows.flatMap((row,i)=>row.map(c=><input key={c.path.join('.')} aria-label={`${block.title||'Exhibit'}, ${c.label}${rows.length>1?`, row ${i+1}`:''}`} value={c.value} inputMode={c.number?'decimal':undefined}
     maxLength={c.number?18:80} onChange={e=>onChange(setExhibitValue(block,c.path,e.target.value,c.number))}/>))}</div>
  <div className="exhibit-foot"><small className="muted">From the seller's answers. Totals and ratios are worked out again when you save.</small><button type="button" className="plain-link danger-text" onClick={onRemove}>Remove this exhibit</button></div></fieldset>}

// A page's blocks as plain lines (key figures, tables, chart values) where no rendered slide is shown.
function BlockText({blocks}){
 if(!blocks?.length)return null;
 return <div className="cim-block-text">{blocks.map((b,i)=><p key={i}>{blockLines(b).map((line,j)=><React.Fragment key={j}>{j>0&&<br/>}{line}</React.Fragment>)}</p>)}</div>}
