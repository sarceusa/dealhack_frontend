import React,{useEffect,useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {api,downloadFile} from '../lib/api.js';
import {useSaver} from '../lib/save.js';
import {Button,Notice,StatePill,SaveState,StaleBanner,TextField} from '../components/UI.jsx';
import {CheckCircle2,FileText,ChevronLeft,ChevronRight,History,ShieldAlert,Plus,X,RefreshCcw,Download,PenLine,ArrowRight,CircleAlert,LoaderCircle,Info,MoreHorizontal} from 'lucide-react';
import {ActionDock,AttentionList,HowTo,StepTrack} from '../components/StepKit.jsx';
import ImagePanel from '../components/ImagePanel.jsx';
import Modal from '../components/Modal.jsx';
import {pageFields,samePages,blockLines,blockSummary,revisionBody,drawnAs,renderedSlide,pointsText,pointsFromText,snapshotText,snapshotFromText,pictureRequest} from '../lib/cimPages.js';
import {writerStatus} from '../lib/cimWriter.js';
import {editorStatus,editorSummary} from '../lib/cimEditor.js';
import {FIRST,isLong,qaList} from '../lib/qaList.js';

// Step 3 — EDIT & DOWNLOAD CIM (client workflow "STEP 3" and prototype step3Cim).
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
 const [pages,setPages]=useState(()=>cim.pages?.map(p=>({...p}))||[]);
 const [cur,setCur]=useState(0),[editing,setEditing]=useState(false),[waivers,setWaivers]=useState({}),[openVersion,setOpenVersion]=useState(null);
 // QA card: the first findings only until "Show all", long messages folded, a waive box only after "Waive…".
 const [qaAll,setQaAll]=useState(false),[qaMore,setQaMore]=useState({}),[waiving,setWaiving]=useState({});
 // Review rail tab (concept 08): Review findings, queued revisions, versions.
 const [railModal,setRailModal]=useState(null),closeRail=()=>setRailModal(null);
 // Keep the selected page visible inside the page list (scrolls the list only, never the page).
 useEffect(()=>{const nav=document.querySelector('.cim-thumbs'),el=nav?.children[cur];if(!el)return;const top=el.getBoundingClientRect().top-nav.getBoundingClientRect().top+nav.scrollTop,bottom=top+el.offsetHeight;if(top<nav.scrollTop)nav.scrollTop=top-4;else if(bottom>nav.scrollTop+nav.clientHeight)nav.scrollTop=bottom-nav.clientHeight+4},[cur]);
 const [saveState,runSave]=useSaver();
 // Revision instructions wait in a queue until REGENERATE CIM; the queue survives a reload (per deal and version).
 const qKey=`dh:cimrev:${deal._id}:${cim.number||0}`;
 const [queue,setQueue]=useState(()=>{try{return JSON.parse(localStorage.getItem(qKey)||'[]')}catch{return []}});
 const [revText,setRevText]=useState(''),[revPage,setRevPage]=useState('current'),[revScope,setRevScope]=useState(''),[sending,setSending]=useState(false);
 useEffect(()=>{try{setQueue(JSON.parse(localStorage.getItem(qKey)||'[]'))}catch{setQueue([])}},[qKey]);
 const storeQueue=q=>{setQueue(q);if(q.length)localStorage.setItem(qKey,JSON.stringify(q));else localStorage.removeItem(qKey)};

 const renderStatus=cim.render?.status,rendering=['queued','running'].includes(renderStatus)||['queued','generating'].includes(cim.status);
 // The AI writer (backend collateral/writer.py) writes the pages in the background; this page follows its progress.
 const writer=cim.writer||{},writing=['queued','running'].includes(writer.state);
 const progress=writerStatus(writer,{rendering,version:cim.number||null});
 // The Principal Editor (backend collateral/editor.py) reviews each rendered version; approval waits for it.
 const editor=cim.editor||{},reviewing=['queued','running'].includes(editor.state);
 const review=editorStatus(editor),reviewed=editorSummary(editor);
 useEffect(()=>{if(!rendering&&!writing&&!reviewing)return;const t=setInterval(()=>{api.get(`/deals/${deal._id}`).then(r=>updateFrom({deal:r.deal})).catch(()=>{})},4000);return()=>clearInterval(t)},[deal._id,rendering,writing,reviewing]);
 useEffect(()=>{api.get(`/deals/${deal._id}/readiness`).then(setReadiness).catch(e=>setError(e.message))},[deal._id,deal.updatedAt]);
 // A new version from the server (regenerate, edit) replaces local page edits.
 useEffect(()=>{setPages(cim.pages?.map(p=>({...p}))||[]);setCur(c=>Math.min(c,Math.max(0,(cim.pages?.length||1)-1)));setQaAll(false)},[cim.number]);

 const act=async fn=>{setError('');try{const r=await runSave(fn);if(r)updateFrom(r);return r}catch(e){setError(e.message)}};
 // Pages keep their key, layout and blocks (key figures, tables, charts). The brand's colours apply: brokers pick no design.
 const savePages=()=>act(()=>api.patch(`/deals/${deal._id}/cim`,{pages:pages.map(pageFields)})).then(r=>{if(r)setEditing(false)});
 // Placed images are CIM inputs: save the current pages again so the pictures go into a new version.
 const applyImages=()=>act(()=>api.patch(`/deals/${deal._id}/cim`,{pages:pages.map(pageFields)}));
 const waive=f=>act(()=>api.post(`/deals/${deal._id}/cim/findings/${f._id}/waive`,{reason:waivers[f._id]||''}));
 const retryRender=()=>act(()=>api.post(`/deals/${deal._id}/cim/render/retry`));
 const startNow=()=>act(()=>api.post(`/deals/${deal._id}/cim/draft`));
 // An approved CIM whose inputs changed (validity stale): build the next version from the current interview and
 // approved financials. Earlier versions stay in Versions.
 const rebuild=()=>{if(!window.confirm(`Build version ${(cim.number||0)+1} from the current interview and approved financials?\n\nPage edits made to earlier versions are not carried over; earlier versions stay in Versions.`))return;act(()=>api.post(`/deals/${deal._id}/cim/draft`,{rebuild:true}))};
 const approve=()=>saveAction(async()=>{const r=await api.post(`/deals/${deal._id}/cim/approve`);updateFrom(r)});
 // GENERATE LISTING CONTENT: the AI writes the first listing draft when there is none yet (usually it started on approval), then Step 4.
 const generateListing=async()=>{const ls=deal.listings||{};if(!ls.number&&!['queued','running'].includes(ls.writer?.state))await saveAction(async()=>updateFrom(await api.post(`/deals/${deal._id}/listings/generate`,{})));go(4)};
 const showVersion=n=>{setError('');api.get(`/deals/${deal._id}/cim/versions/${n}`).then(setOpenVersion).catch(e=>setError(e.message))};
 const openFinancials=()=>{setParams({step:'3',view:'financials'});document.querySelector('.main-area')?.scrollTo({top:0,behavior:'smooth'});window.scrollTo({top:0,behavior:'smooth'})};
 const dl=(id,ext)=>downloadFile(`/deals/${deal._id}/files/${id}`,`${deal.code||'deal'}_CIM_v${cim.number}.${ext}`).catch(e=>setError(e.message));
 const outline=()=>downloadFile(`/deals/${deal._id}/cim/outline.txt`,`${deal.code||'deal'}_CIM_outline.txt`).catch(e=>setError(e.message));

 const addRequest=()=>{const page=revPage==='all'?null:revPage==='current'?cur+1:Number(revPage);storeQueue([...queue,{id:Date.now(),page,text:revText.trim(),...(revScope?{scope:revScope}:{})}]);setRevText('');setRevScope('')};
 const scopeLabel=v=>(cim?.scopes||[]).find(s=>s.value===v)?.label||'';
 // Requests about pictures stay in the list with a pointer to Images: revisions only rewrite text (collateral.cim).
 const textQueue=queue.filter(q=>!pictureRequest(q.text));
 const regenerate=async()=>{if(approved&&!window.confirm('Regenerating makes a new CIM version that needs approval again. The approved version stays readable. Continue?'))return;
  setError('');setSending(true);const left=[...queue];
  try{for(const q of textQueue){const r=await api.post(`/deals/${deal._id}/cim/revisions`,revisionBody(q));left.splice(left.indexOf(q),1);storeQueue([...left]);updateFrom(r)}}
  catch(e){setError(e.message)}finally{setSending(false)}};

 const findings=cim.findings||[],open=findings.filter(f=>f.status==='open'),qa=qaList(findings,{all:qaAll});
 const blocking=open.filter(f=>f.severity==='critical'||f.severity==='major');
 const dirty=!samePages(pages,cim.pages);
 const imgUrl=id=>`/api/deals/${deal._id}/files/${id}`;
 // The slide picture comes from the saved version: the local pages may predate the render (see renderedSlide).
 const slideOf=i=>renderedSlide(pages,cim.pages,i);
 const approved=cim.status==='approved'&&validity.cim?.state!=='stale';
 const hasCim=!!cim.number&&pages.length>0;

 // Inputs the CIM needs (production waits on these).
 const blockers=[];
 if(readiness&&!readiness.interviewReady)blockers.push({text:'Seller Interview not submitted',sub:`${readiness.interviewProgress?.complete||0} of ${readiness.interviewProgress?.total||0} required answers confirmed`,cta:'Go to step 2',fn:()=>go(2)});
 if(readiness&&!readiness.financialReady)blockers.push({text:'Financial review not approved',sub:readiness.financial?.label||'Enter and approve the financials',cta:'Open financial dashboard',fn:openFinancials});
 if(readiness?.reopened?.length)blockers.push({text:`${readiness.reopened.length} relaunch answer${readiness.reopened.length>1?'s':''} reopened`,sub:'Confirm them in the Seller Interview',cta:'Go to step 2',fn:()=>go(2)});

 const stage=approved?5:writing?(writer.state==='queued'?1:2):readiness&&!readiness.canStartCim?0:!cim.number||cim.status==='queued'||renderStatus==='queued'?1
  :cim.status==='generating'||renderStatus==='running'?2:cim.status==='ready'||cim.status==='approved'?4:3;
 const badge=cim.number?`v${cim.number} · ${approved?'Approved':cim.status==='approved'?'Out of date':STAGES[stage]}`:'Not produced yet';

 const reasons=[];
 blockers.forEach(b=>reasons.push({text:b.text,onClick:b.fn}));
 if(hasCim&&!pages.some(x=>x.body?.trim()))reasons.push({text:'Pages have no text'});
 if(dirty)reasons.push({text:'Save the page edit',onClick:()=>setEditing(true)});
 if(writing)reasons.push({text:'The AI writer is still writing the CIM'});
 else if(rendering)reasons.push({text:'Production is still running'});
 else if(reviewing)reasons.push({text:'The Principal Editor is still reviewing the CIM'});
 else if(['blocked','failed'].includes(renderStatus))reasons.push({text:'Rendering failed — retry production'});
 if(blocking.length)reasons.push({text:`${blocking.length} QA finding${blocking.length>1?'s':''} to fix or waive`});
 const outdated=hasCim&&!approved&&cim.status==='approved';
 if(outdated)reasons.push({text:'Inputs changed — rebuild the CIM from the current inputs',onClick:readiness?.canStartCim?rebuild:undefined});
 const canApprove=!!readiness?.canStartCim&&pages.some(x=>x.body?.trim())&&cim.status==='ready'&&!blocking.length&&!dirty;

 const page=pages[cur]||{},queuedOn=n=>queue.some(q=>q.page===n);
 const setPage=(k,v)=>setPages(p=>p.map((x,j)=>j===cur?{...x,[k]:v}:x));
 const setFields=fields=>setPages(p=>p.map((x,j)=>j===cur?{...x,...fields}:x));

 // Concept 08 layout: the step bar (title, version, downloads, REGENERATE CIM, APPROVE CIM), then the pages rail, the
 // page viewer (the page, the pager with "Edit text", the page editor) and the review rail (the production track, then
 // Review · Revisions · Images · Versions). The pages rail's children stay the page buttons in page order (the effect
 // above scrolls to children[cur]); section names are drawn by CSS.
 const counts={critical:0,major:0,minor:0};open.forEach(f=>{if(counts[f.severity]!=null)counts[f.severity]++});
 const startsSection=i=>!!pages[i]?.section&&(i===0||pages[i].section!==pages[i-1]?.section);
 const versions=cim.versions||[];
 // The CIM's production states: at the top of the review rail once there is a CIM, otherwise under the step's bar.
 const track=<StepTrack items={STAGES.map((s,i)=>({label:s,state:i<stage||approved?'done':i===stage?'current':'todo'}))}/>;
 const howTo=<HowTo>The CIM is produced automatically from the submitted Seller Interview and the approved financial review. Review it page by page, add revision instructions for any page and press REGENERATE CIM: each instruction is applied as a targeted change and saved as a new version, so earlier versions are never lost. After each render the Principal Editor checks the rendered pages and reviews the text, corrects what it can (at most two rounds) and lists the rest with a suggested fix. Approval needs a finished render and review, no open Critical findings and every Major finding fixed or waived. The approved version is locked; later changes to the financials or the interview make it out of date.</HowTo>;
 return <div className="stack cim-doc">
  <div className="panel form-panel step-panel cim-step">
   <ActionDock lead={<><h3>EDIT & DOWNLOAD CIM</h3><StatePill tone={approved?'good':cim.status==='approved'?'error':cim.number?'amber':'muted'}>{badge}</StatePill></>}
    status={<><SaveState state={saveState}/>{approved&&<small className="dock-note">Locked · earlier versions are preserved</small>}{queue.length>0&&!approved&&<small className="dock-note">{queue.length} revision request{queue.length>1?'s':''} waiting</small>}</>}
    reasons={hasCim&&!approved?reasons:[]} ready={hasCim?(approved?'Approved — continue to the listing content':'Ready to approve'):undefined}>
    {hasCim&&<>
     <Button kind="outline" onClick={()=>dl(cim.pptxFileId,'pptx')} disabled={!cim.pptxFileId} title={cim.pptxFileId?'PowerPoint (.pptx) · Editable':'PowerPoint not built yet'}><Download size={15}/> PowerPoint</Button>
     <Button kind="outline" onClick={()=>dl(cim.pdfFileId,'pdf')} disabled={!cim.pdfFileId} title={cim.pdfFileId?'PDF · High-quality print version':'PDF not rendered yet'}><Download size={15}/> PDF</Button>
     <details className="head-menu dock-more" onClick={e=>{if(e.target.closest('.menu-pop button'))e.currentTarget.open=false}}><summary className="btn outline icon-only" aria-label="More downloads" title="More downloads"><MoreHorizontal size={16}/></summary><div className="menu-pop"><button type="button" onClick={outline}><FileText size={15}/>Slide outline (.txt)</button></div></details>
     {approved&&textQueue.length>0&&<Button kind="outline" onClick={regenerate} loading={sending} disabled={dirty||!readiness?.canStartCim||writing}><RefreshCcw size={15}/> REGENERATE CIM<span className="btn-count">{textQueue.length}</span></Button>}
     {approved?<Button onClick={generateListing} loading={busy}>GENERATE LISTING CONTENT <ArrowRight size={15}/></Button>:<>
      {outdated&&!queue.length?<Button onClick={rebuild} loading={saveState.status==='saving'} disabled={dirty||!readiness?.canStartCim||writing}><RefreshCcw size={15}/> Rebuild CIM from current inputs</Button>
      :<Button kind="outline" onClick={regenerate} loading={sending} disabled={!textQueue.length||dirty||!readiness?.canStartCim||writing}><RefreshCcw size={15}/> REGENERATE CIM{textQueue.length>0&&<span className="btn-count">{textQueue.length}</span>}</Button>}
      <Button className="approve" onClick={approve} loading={busy} disabled={!canApprove}><CheckCircle2 size={16}/> APPROVE CIM</Button></>}</>}
   </ActionDock>
   {!hasCim&&track}

   {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
   {progress&&<div className={'notice ai-status '+(progress.late?'warn':'info')} role="status"><LoaderCircle className="spinner" size={15}/><span><b>{progress.step}…</b> {progress.note} You can leave this page; it updates by itself.</span></div>}
   {review&&!progress&&<div className="notice ai-status info" role="status"><LoaderCircle className="spinner" size={15}/><span><b>{review.step}…</b> {review.note} You can leave this page; it updates by itself.</span></div>}
   {['blocked','failed'].includes(writer.state)&&<div className="notice error ai-status" role="alert"><CircleAlert size={15}/><span><b>The CIM could not be written.</b> {writer.message}</span>{readiness?.canStartCim&&<Button kind="outline" onClick={hasCim?rebuild:startNow} loading={saveState.status==='saving'}><RefreshCcw size={14}/> Try again</Button>}</div>}
   <AttentionList>
    {cim.status==='approved'||validity.cim?.state!=='stale'?<StaleBanner entry={validity.cim} label="The approved CIM"/>
     :(()=>{const ap=[...(cim.versions||[])].filter(v=>v.status==='approved').sort((x,y)=>y.version-x.version)[0];const old=ap?`v${ap.version}`:'The approved version';
      return <div className="notice info" role="status"><Info size={16}/><span><b>{old} is the approved version, but its inputs changed.</b> v{cim.number} uses the current interview and financials. Review it and approve it to replace {ap?old:'it'}{rendering?' once production finishes':''}.</span></div>})()}
    {renderStatus==='blocked'&&<Notice tone="error">Production is blocked: {cim.render.error}{cim.render.escalated?' Retries are used up; an administrator has been notified.':''}</Notice>}
    {renderStatus==='failed'&&<Notice tone="error">Production failed after {cim.render.attempts} attempt(s){cim.render.escalated?' and has been escalated to an administrator':''}. {cim.render.error}</Notice>}
   </AttentionList>
   {hasCim&&cim.legacyFormat&&!approved&&!writing&&<div className="notice info ai-status" role="status"><Info size={15}/><span><b>This CIM was built with the earlier page format.</b> Rebuild it from the current inputs to get the new layout and AI-written pages.</span>{readiness?.canStartCim&&<Button kind="outline" onClick={rebuild} loading={saveState.status==='saving'} disabled={dirty}><RefreshCcw size={14}/> Rebuild CIM from current inputs</Button>}</div>}
   {['blocked','failed'].includes(renderStatus)&&<div className="tool-actions"><Button kind="outline" onClick={retryRender} loading={saveState.status==='saving'}><RefreshCcw size={15}/> Retry production</Button></div>}

   {blockers.length>0&&<div className="cim-blockers"><b><CircleAlert size={16}/> CIM production is waiting on {blockers.length} item{blockers.length>1?'s':''}</b>
    <ul>{blockers.map(b=><li key={b.text}><span><strong>{b.text}</strong><small>{b.sub}</small></span><Button kind="outline" onClick={b.fn}>{b.cta} <ArrowRight size={14}/></Button></li>)}</ul>
    <p className="muted">The first-call recording is not required. Production starts automatically as soon as the last item is resolved.</p></div>}

   {!hasCim&&!blockers.length&&<div className="cim-empty">{rendering||writing?<><LoaderCircle className="spinner" size={22}/><b>The AI writer is writing the CIM from the approved interview, verified research and financials; then the slides are rendered.</b><p className="muted">You can leave this page — it updates automatically.</p></>
    :<><FileText size={26}/><b>The CIM is produced automatically once the Seller Interview is submitted and the financial review is approved.</b><p className="muted">Both are ready. If production has not started yet, start it now.</p><Button onClick={startNow} loading={saveState.status==='saving'}>Start production now</Button></>}
    <Composition deal={deal}/></div>}
   {!hasCim&&<ResearchCites deal={deal}/>}

   {hasCim&&<div className="cim-workspace">
    <div className="cim-pages"><div className="cim-pages-head"><b>Pages</b><small>{pages.length}</small></div>
     <nav className="cim-thumbs" aria-label="CIM pages">{pages.map((p,i)=><button type="button" key={i} className={'cim-thumb'+(i===cur?' current':'')+(startsSection(i)?' sec-start':'')} data-section={startsSection(i)?p.section:undefined} onClick={()=>{setCur(i);setEditing(false)}}>
      {slideOf(i)?<img src={imgUrl(slideOf(i))} alt=""/>:<span className="cim-thumb-blank">{p.title||'Untitled'}</span>}
      <small>{i+1}. {p.title||'Untitled'}</small>{queuedOn(i+1)&&<i className="rev-tag">rev</i>}</button>)}</nav></div>

    <section className="cim-viewer">
     {openVersion&&<VersionView v={openVersion} deal={deal} onClose={()=>setOpenVersion(null)}/>}
     <div className="cim-frame">{slideOf(cur)?<img src={imgUrl(slideOf(cur))} alt={`CIM page ${cur+1}: ${page.title}`}/>
      :<div className="cim-slide">{page.section&&<small className="cim-section">{page.section}</small>}<b>{page.title||'Untitled page'}</b>{page.headline&&<strong className="cim-headline">{page.headline}</strong>}<p>{page.body||(page.blocks?.length?'':'No text yet.')}</p><BlockText blocks={page.blocks}/>{rendering&&<small><LoaderCircle className="spinner" size={13}/> Rendering…</small>}</div>}</div>
     <div className="cim-pager"><Button kind="outline" onClick={()=>setCur(c=>Math.max(0,c-1))} disabled={cur===0}><ChevronLeft size={15}/> Previous</Button><span>Page {cur+1} of {pages.length}{page.title?<> · <b>{page.title}</b></>:null}</span>
      <Button kind="outline" className="cim-edit-toggle" onClick={()=>setEditing(true)} aria-haspopup="dialog" title={`Edit the text of page ${cur+1}`}><PenLine size={14}/> Edit text</Button>
      <Button kind="outline" onClick={()=>setCur(c=>Math.min(pages.length-1,c+1))} disabled={cur>=pages.length-1}>Next <ChevronRight size={15}/></Button></div>
     {/* The page editor, in a modal: the page as saved on the left, its words on the right; Previous / Next move
         through the pages without closing it. Edits stay (unsaved) when it closes, until saved or discarded. */}
     {editing&&<Modal className="page-edit-modal" title={<><PenLine size={16}/> Edit page {cur+1} of {pages.length}</>}
       sub="Change the page's words. Figures come from the approved financials and answers from the Seller Interview. Saving makes a new CIM version; the earlier one is kept."
       onClose={()=>setEditing(false)}
       foot={close=><><Button kind="ghost" onClick={()=>{setPages(p=>[...p.slice(0,cur+1),{title:'',body:'',...(page.section?{section:page.section}:{})},...p.slice(cur+1)]);setCur(cur+1)}}><Plus size={14}/> Add page after</Button>
        {pages.length>1&&<Button kind="ghost" className="danger-text" onClick={()=>{setPages(p=>p.filter((_,j)=>j!==cur));setCur(c=>Math.max(0,c-1))}}>Remove page</Button>}
        <span className="grow"/>{dirty&&<small className="modal-note">Unsaved changes</small>}
        {dirty&&<Button kind="ghost" onClick={()=>setPages(cim.pages?.map(p=>({...p}))||[])}>Discard changes</Button>}
        <Button kind="outline" onClick={close}>Close</Button>
        <Button onClick={savePages} loading={saveState.status==='saving'} disabled={!dirty}>Save as new version</Button></>}>
      <div className="page-edit">
       <div className="page-edit-preview">
        <div className="page-edit-nav"><Button kind="outline" onClick={()=>setCur(c=>Math.max(0,c-1))} disabled={cur===0} aria-label="Previous page"><ChevronLeft size={15}/></Button>
         <span>Page {cur+1} of {pages.length}{page.section?<> · {page.section}</>:null}</span>
         <Button kind="outline" onClick={()=>setCur(c=>Math.min(pages.length-1,c+1))} disabled={cur>=pages.length-1} aria-label="Next page"><ChevronRight size={15}/></Button></div>
        {slideOf(cur)?<img src={imgUrl(slideOf(cur))} alt={`CIM page ${cur+1} as saved`}/>
         :<div className="cim-slide">{page.section&&<small className="cim-section">{page.section}</small>}<b>{page.title||'Untitled page'}</b>{page.headline&&<strong className="cim-headline">{page.headline}</strong>}<p>{page.body||(page.blocks?.length?'':'No text yet.')}</p><BlockText blocks={page.blocks}/></div>}
        <small className="muted">{slideOf(cur)?'The page as saved. Your edits appear on it once saved.':'Preview of the page text.'}</small>
       </div>
       <div className="page-edit-fields">
        <TextField label="Page title" value={page.title} onChange={v=>setPage('title',v)} wide/>
        {drawnAs(page)==='text'&&<TextField label="Headline (the page's takeaway, under the title)" value={page.headline||''} onChange={v=>setPage('headline',v)} wide/>}
        {page.points?.length>0
         ?<TextField label="Numbered points (one per line: Title: text)" rows={10} value={pointsText(page.points)} hint="The slide numbers them 01, 02, … as cards; three to six points read best."
           onChange={v=>{const points=pointsFromText(v);setFields({points,body:points.map(p=>p.text?`• ${p.title}: ${p.text}`:`• ${p.title}`).join('\n')})}} wide/>
         :<TextField label="Page text" rows={page.snapshot?.length?8:12} value={page.body} onChange={v=>setPage('body',v)} wide/>}
        {page.snapshot?.length>0&&<TextField label="Company snapshot (one per line: Label: value)" rows={6} value={snapshotText(page.snapshot)} onChange={v=>setPage('snapshot',snapshotFromText(v))} wide/>}
        {page.sourcesNote&&<small className="muted">{page.sourcesNote}</small>}
        {page.blocks?.length>0&&<div className="cim-blocks" aria-label="Page blocks"><small className="muted">Also on this page (not edited here: figures come from the approved financials, answers from the Seller Interview):</small>
         <ul>{page.blocks.map((b,j)=><li key={j}>{blockSummary(b)}</li>)}</ul></div>}
       </div>
      </div>
     </Modal>}
    </section>

    <aside className="cim-side" aria-label="Production, review, revisions, images and versions">
     <section className="rail-card rail-track"><h4>CIM production</h4>{track}</section>
     {/* Review, revisions, images and versions: a short card each; the full list opens in a window, so the side
        column never scrolls on its own. The cards are not hidden for the owner's read-only fieldset: they only open. */}
     <section className="rail-card rail-summary"><h4>Review</h4>{reviewed&&<p className="qa-summary"><ShieldAlert size={15}/> {reviewed}</p>}
      <div className="sev-tiles">{[['critical','Critical'],['major','Major'],['minor','Minor']].map(([k,label])=><div key={k} className={'sev-tile '+k+(counts[k]?' has':'')}><b>{counts[k]}</b><small>{label}</small></div>)}</div>
      {findings.length?<Button kind={open.length?'primary':'outline'} onClick={()=>setRailModal('review')}>Show all {findings.length} findings</Button>:<p className="qa-pass"><CheckCircle2 size={14}/> All checks passed</p>}</section>
     <section className="rail-card rail-summary"><div className="rail-row"><div><h4>Revisions</h4><small className="muted">{textQueue.length?`${textQueue.length} request${textQueue.length===1?'':'s'} waiting: press REGENERATE CIM to apply`:queue.length?'A request is about a picture: change it under Images':'Ask for changes to a page or the whole CIM.'}</small></div><Button kind="outline" onClick={()=>setRailModal('revisions')}>{queue.length?`Requests (${queue.length})`:'Request a revision'}</Button></div></section>
     <section className="rail-card rail-summary"><div className="rail-row"><div><h4>Images</h4><small className={hasCim&&!dirty&&cim.imagesCurrent===false?'warn-text':'muted'}>{hasCim&&!dirty&&cim.imagesCurrent===false?'Changed: apply them as a new version':`${(deal.files||[]).filter(f=>f.category==='image'&&f.cimUse).length} placed in the CIM`}</small></div><Button kind="outline" onClick={()=>setRailModal('images')}>Images</Button></div></section>
     <section className="rail-card rail-summary"><div className="rail-row"><div><h4>Versions</h4><small className="muted">{versions.length} version{versions.length===1?'':'s'}; earlier ones stay readable</small></div><Button kind="outline" onClick={()=>setRailModal('versions')}>Versions</Button></div></section>
     {railModal==='review'&&<Modal title="Review findings" sub="Critical findings must be fixed; a Major finding is fixed or waived with a reason." className="rail-modal" onClose={closeRail}><div className="rail-panel qa-panel">
      {!findings.length?<p className="qa-pass"><CheckCircle2 size={14}/> All checks passed</p>:<><ul className="qa-list">{qa.shown.map(f=>{const more=!!qaMore[f._id],folds=isLong(f.message)||!!f.fix;return <li key={f._id} className={f.status}>
       <div><StatePill tone={f.status==='open'?SEV_TONE[f.severity]:'good'}>{f.status==='open'?f.severity:f.status}</StatePill>{f.page&&<button type="button" className="plain-link" onClick={()=>setCur(Math.min(pages.length-1,f.page-1))}>Page {f.page}</button>}{f.source==='editor'&&<small className="qa-source">Principal Editor</small>}</div>
       <p className={folds&&!more?'qa-clamp':undefined}>{f.message}</p>
       {f.fix&&more&&<p className="qa-fix"><b>Suggested fix:</b> {f.fix}</p>}
       {folds&&<button type="button" className="plain-link qa-more" aria-expanded={more} onClick={()=>setQaMore(m=>({...m,[f._id]:!more}))}>{more?'Less':f.fix?'More and suggested fix':'More'}</button>}
       {f.status==='waived'&&<small className="muted">Waived by {f.waivedBy}: {f.waiverReason}</small>}
       {f.status==='open'&&f.severity==='critical'&&<small className="danger-text">Must be fixed — request a revision for this page.</small>}
       {f.status==='open'&&f.severity==='major'&&(waiving[f._id]?<div className="waive-row"><input autoFocus value={waivers[f._id]||''} onChange={e=>setWaivers(w=>({...w,[f._id]:e.target.value}))} placeholder="Waive with reason (10+ characters)" aria-label={`Reason for waiving the finding on page ${f.page||'—'}`}/><Button kind="outline" onClick={()=>waive(f)} disabled={(waivers[f._id]||'').trim().length<10}>Waive</Button><Button kind="ghost" onClick={()=>setWaiving(w=>({...w,[f._id]:false}))}>Cancel</Button></div>
        :<button type="button" className="plain-link qa-waive" onClick={()=>setWaiving(w=>({...w,[f._id]:true}))}>Waive…</button>)}</li>})}</ul>
       {qa.hidden>0&&<button type="button" className="plain-link qa-all" onClick={()=>setQaAll(true)}>Show all {qa.total} findings</button>}
       {qaAll&&qa.total>FIRST&&<button type="button" className="plain-link qa-all" onClick={()=>setQaAll(false)}>Show the first {FIRST}</button>}</>}
      <ResearchCites deal={deal}/></div></Modal>}
     {railModal==='revisions'&&<Modal title="Revision requests" sub="Each request is applied when you press REGENERATE CIM." className="rail-modal" onClose={closeRail}><div className="rail-panel rev-card">
      {queue.length>0&&<ul className="rev-queue">{queue.map(q=><li key={q.id}><span><b>{q.page?`Page ${q.page}`:'Whole CIM'}</b> {q.text}{pictureRequest(q.text)&&<small className="warn-text"> · a picture: change it under Images</small>}{q.scope&&<small className="muted"> · {scopeLabel(q.scope)}</small>}</span><button type="button" aria-label="Remove request" onClick={()=>storeQueue(queue.filter(x=>x.id!==q.id))}><X size={13}/></button></li>)}</ul>}
      {textQueue.length>0&&<small className="muted">Press <b>REGENERATE CIM</b> to apply {textQueue.length===1?'this request':`these ${textQueue.length} requests`}.</small>}
      <div className="rev-compose"><h4><PenLine size={15}/> Revision instructions</h4>
       <textarea rows={3} value={revText} onChange={e=>setRevText(e.target.value)} placeholder="e.g. Emphasize recurring revenue in the highlights"/>
       {pictureRequest(revText)&&<Notice tone="info" inline action={<Button kind="outline" onClick={()=>setRailModal('images')}>Open Images</Button>}>Revisions change the text. To change a picture, open Images and replace or remove it.</Notice>}
       <div className="rev-row"><select aria-label="Page" value={revPage} onChange={e=>setRevPage(e.target.value)}><option value="current">This page ({cur+1}. {page.title||'Untitled'})</option><option value="all">Whole CIM</option>{pages.map((p,i)=><option key={i} value={i+1}>{i+1}. {p.title||'Untitled'}</option>)}</select><select aria-label="Applies to" title="Who this correction applies to. Owner learning groups repeated corrections by it." value={revScope} onChange={e=>setRevScope(e.target.value)}><option value="">Applies to: suggested</option>{(cim?.scopes||[]).map(s=><option key={s.value} value={s.value}>{s.label}</option>)}</select><Button kind="outline" onClick={addRequest} disabled={revText.trim().length<5||pictureRequest(revText)}><Plus size={14}/> Add revision request</Button></div></div>
      {(cim.revisionRequests||[]).length>0&&<details className="rev-history"><summary>Earlier requests ({cim.revisionRequests.length})</summary><ul>{cim.revisionRequests.map(r=><li key={r._id}><span>{r.page?<b>Page {r.page}: </b>:null}{r.instruction.replace(/^page\s*\d+\s*:\s*/i,'')}{r.scope&&<small className="muted"> · {scopeLabel(r.scope)}</small>}</span><StatePill tone={r.status==='fixed'?'good':r.status==='rejected'?'error':'amber'}>{REV_LABEL[r.status]||r.status}</StatePill></li>)}</ul></details>}</div></Modal>}
     {railModal==='versions'&&<Modal title="CIM versions" className="rail-modal" onClose={closeRail}><div className="rail-panel"><ul className="ver-list">{versions.map(v=><li key={v.version}><button type="button" className="plain-link" onClick={()=>showVersion(v.version)}>v{v.version}</button><small>{new Date(v.createdAt).toLocaleString()}</small><StatePill tone={v.status==='approved'?'good':'muted'}>{v.status}</StatePill></li>)}</ul></div></Modal>}
     {/* Images: an upload started here finishes even if the window is closed (the deal reloads when it does). */}
     {railModal==='images'&&<Modal title="Images" sub="Company-supplied, licensed or free stock pictures for the cover and pages." className="rail-modal img-modal" onClose={closeRail}><div className="rail-panel img-rail"><ImagePanel deal={deal} pages={pages} updateFrom={updateFrom} onApply={hasCim&&!dirty&&cim.imagesCurrent===false?applyImages:null} applying={saveState.status==='saving'}/></div></Modal>}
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
function VersionView({v,deal,onClose}){
 const dl=(id,ext)=>downloadFile(`/deals/${deal._id}/files/${id}`,`${deal.code||'deal'}_CIM_v${v.number}.${ext}`);
 return <Modal className="version-modal" title={<><History size={16}/> Version {v.number} · {v.status}</>} sub={`${new Date(v.createdAt).toLocaleString()} · read-only`} onClose={onClose}
  foot={close=><><small className="muted">{v.pages.length} page{v.pages.length===1?'':'s'}</small><span className="grow"/>
   {v.pptxFileId&&<Button kind="outline" onClick={()=>dl(v.pptxFileId,'pptx')}><Download size={15}/> PowerPoint</Button>}{v.pdfFileId&&<Button kind="outline" onClick={()=>dl(v.pdfFileId,'pdf')}><Download size={15}/> PDF</Button>}
   <Button kind="outline" onClick={close}>Close</Button></>}>
  <ol className="version-pages">{v.pages.map((p,i)=><li key={i}><b>{p.title}</b>{p.headline&&<strong className="cim-headline">{p.headline}</strong>}<p>{p.body}</p><BlockText blocks={p.blocks}/></li>)}</ol>
 </Modal>}

// A page's blocks as plain lines (key figures, tables, chart values) where no rendered slide is shown.
function BlockText({blocks}){
 if(!blocks?.length)return null;
 return <div className="cim-block-text">{blocks.map((b,i)=><p key={i}>{blockLines(b).map((line,j)=><React.Fragment key={j}>{j>0&&<br/>}{line}</React.Fragment>)}</p>)}</div>}
