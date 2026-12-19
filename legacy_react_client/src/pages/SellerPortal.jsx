import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {useParams} from 'react-router-dom';
import {CheckCircle2,FileDown,Upload,Plus,ShieldCheck,AlertTriangle,ChevronDown,ArrowRight,Check,ListChecks,FileUp,Table2,ChartColumn,ImagePlus,Trash2,LoaderCircle} from 'lucide-react';
import {api,uploadFile,downloadFile,dateTime} from '../lib/api.js';
import {paginate,questionNumbers,workbookPages,pictureInches,blockRuns,isStandalone,TEXT_WIDTH} from '../lib/interviewPages.js';
import {isAnswerable,isTabular} from '../lib/blockKinds.js';
import {CHART_HEIGHT,CHART_TYPES,CHART_LABELS,chartTypeOf} from '../lib/chartData.js';
import {parseRows,rowsAnswer} from '../lib/tableData.js';
import {withServerRows,canAddAfter,isSellerBlock} from '../lib/sellerRows.js';
import ChartView from '../components/ChartView.jsx';
import Avatar from '../components/Avatar.jsx';
import DataGrid from '../components/DataGrid.jsx';
import {Notice,Loading,Button,TextField,StatePill} from '../components/UI.jsx';
import {TitleBlock,RunningFooter,SectionHeading,TableHead,Caption,captionLabel,SUGGESTED_LABEL,workbookStyle,useFitHeight} from '../components/Workbook.jsx';

const MIN_NA_REASON=3;
const THANK_YOU='Thank you. Your completed Seller Interview has been submitted to your broker for further processing. No additional action is required at this time.';

// Same rule as the server (interviews/services.question_issue): prefilled answers count once confirmed,
// and Not applicable needs a short reason.
function issueOf(q){
  if(q.required===false||!isAnswerable(q.kind))return null;
  if(q.notApplicable)return (q.naReason||'').trim().length>=MIN_NA_REASON?null:'Not applicable needs a reason';
  if(!q.answer?.trim())return 'Needs an answer';
  return q.confirmed?null:'Answer not confirmed yet';
}
function count(list){const required=list.filter(q=>q.required!==false&&isAnswerable(q.kind));return {total:required.length,complete:required.filter(q=>!issueOf(q)).length}}
// Only the rows the seller changed since the last save are sent, so a page left open never writes back answers the
// broker uploaded meanwhile (an emailed copy of the interview).
const payload=answers=>({answers:answers.filter(q=>isAnswerable(q.kind)).map(q=>({id:q.id,answer:q.answer,confirmed:q.confirmed,notApplicable:q.notApplicable,naReason:q.notApplicable?(q.naReason||''):''}))});
const startedKey=token=>`dh:sellerStarted:${token.slice(0,16)}`;
// A picture's width as a share of the page's text width, so it keeps its Word size on a Letter page and its share of
// a narrower one.
const pictureStyle=image=>image?.width&&image?.height?{width:`${(100*pictureInches(image).width/TEXT_WIDTH).toFixed(2)}%`}:undefined;
// A picture the broker placed in the interview: its caption ("Picture · …"), then the picture, centred; nothing to
// answer. Same size as in the Word file.
function Picture({q,token}){
  if(!q.image&&!q.text)return null;
  return <figure className="wb-fig wb-fig-image" id={`seller-q-${q.id}`}>
    <Caption label="Picture">{q.text||null}</Caption>
    {q.image&&<img src={`/api/seller/${token}/images/${q.image._id}`} alt={q.text||'Picture from your broker'} width={q.image.width||undefined} height={q.image.height||undefined} style={pictureStyle(q.image)}/>}
  </figure>;
}
// Seller page rows are about 90 px a unit; a picture adds its height, a chart its 3.2" drawing.
const pictureUnits=q=>q.kind==='image'&&q.image?.width&&q.image?.height?Math.ceil(pictureInches(q.image).height*96/90):0;
const CHART_UNITS=Math.ceil(CHART_HEIGHT*96/90);
// The title block's "how to complete" steps for the pages on screen (the Word file has its own, for Word).
const sellerSteps=broker=>[
  'Type your answer in each yellow field. Everything saves automatically, and you can come back any time with the same link.',
  `Answers marked "${SUGGESTED_LABEL}" were drafted from information you already shared with your broker. Check each one, correct anything that is inaccurate, and press Confirm.`,
  'If a question does not apply, choose N/A and give a short reason. Questions marked Optional may be left blank.',
  `Press FINISH DOCUMENT when every required question is complete, to send the interview to ${broker||'your broker'}.`];
// Until the server sends the workbook design (it deploys separately), the pages use the interview's own details.
// Concept 07: from RAIL px wide a Sections rail sits left of the pages; from SIDE px the Word and file cards sit at the right.
const RAIL=1280,SIDE=1600;
const fallbackBook=interview=>({mark:interview.brand,primary:'#1F4E79',onPrimary:'#FFFFFF',company:interview.companyName,subtitle:'',details:[],steps:[],note:'',version:'',intros:{}});

// Like DocuSign: a welcome screen, then one document with a sticky action bar (progress, sections, FINISH DOCUMENT) and a
// yellow START/NEXT tag that walks the seller from one outstanding required question to the next.
export default function SellerPortal(){
  const {token}=useParams();
  const [interview,setInterview]=useState(null),[answers,setAnswers]=useState([]),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [saving,setSaving]=useState(false),[dirty,setDirty]=useState(false),[done,setDone]=useState(false);
  const [suggestion,setSuggestion]=useState({text:'',answer:''}),[upload,setUpload]=useState(null),[outstanding,setOutstanding]=useState(null),[finishing,setFinishing]=useState(false);
  const [started,setStarted]=useState(()=>!!localStorage.getItem(startedKey(token))),[target,setTarget]=useState(null),[adding,setAdding]=useState(null);
  const listRef=useRef(null),finishRef=useRef(null),deskRef=useRef(null),seeded=useRef({}),blockEdits=useRef({}),blockTimers=useRef({}),touched=useRef(new Set());
  const changed=list=>{const ids=new Set(touched.current);return {ids,body:payload(list.filter(q=>ids.has(q.id)))}};
  const sent=ids=>ids.forEach(id=>touched.current.delete(id));

  useEffect(()=>{api.get(`/seller/${token}`).then(r=>{setInterview(r.interview);setAnswers(r.interview.questions.map(q=>({...q})));seeded.current=Object.fromEntries(r.interview.questions.map(q=>[q.id,q.answer||'']));if(r.interview.status==='submitted')setDone(true)}).catch(e=>setError(e.message))},[token]);

  const progress=count(answers);
  const layoutKey=answers.map(q=>q.id).join();
  // Questions are numbered within their section ("2.3"), as in the Word file; notes have no number.
  const numbers=useMemo(()=>{const labels=questionNumbers(answers);return Object.fromEntries(answers.map((q,i)=>[q.id,labels[i]]))},[layoutKey]);
  const sections=useMemo(()=>{const map=new Map();answers.forEach(q=>{const name=q.section||'Questions';if(!map.has(name))map.set(name,{name,first:q.id,items:[],total:0,done:0});const s=map.get(name);s.items.push(q);if(q.required!==false&&isAnswerable(q.kind)){s.total++;if(!issueOf(q))s.done++}});return [...map.values()]},[answers]);
  const open=answers.filter(q=>issueOf(q));
  // Pages, as in the Word file: page 1 opens with the title block. The pages are a first estimate, then (desktop) real
  // heights decide the breaks, so every page is one Letter page.
  const estimate=useMemo(()=>paginate(answers,{pageUnits:10,firstPageUnits:7,sectionUnits:2,continuedUnits:1,units:q=>1+Math.floor((q.text||'').length/80)+(isTabular(q.kind)?2:0)+(q.kind==='chart'?CHART_UNITS:0)+pictureUnits(q)}),[layoutKey]);
  const [measured,setMeasured]=useState(null),[vw,setVw]=useState(()=>window.innerWidth),[,remeasure]=useState(0);
  const questionPages=measured&&measured.key===layoutKey?measured.pages:estimate;
  const pages=useMemo(()=>workbookPages(questionPages),[questionPages]);
  useEffect(()=>{let t=0;const on=()=>{clearTimeout(t);t=setTimeout(()=>setVw(window.innerWidth),150)};window.addEventListener('resize',on);return ()=>{clearTimeout(t);window.removeEventListener('resize',on)}},[]);
  // While the seller is in one of the document's fields the breaks hold still (the page grows instead): a row that
  // moved to the next page would be a new text box, and the cursor and whatever is typed next would be lost. They are
  // measured again once the seller leaves the fields (NEXT, FINISH DOCUMENT, a click anywhere else): see the desk's onBlur.
  useLayoutEffect(()=>{
    if(!started||done||vw<WIDE||deskRef.current?.contains(document.activeElement))return;
    const next=measurePages(answers);if(!next)return;
    if(JSON.stringify(next)!==JSON.stringify(questionPages))setMeasured({key:layoutKey,pages:next});
  });
  const sectionNo=useMemo(()=>Object.fromEntries(sections.map((s,i)=>[s.name,i+1])),[sections]);
  const book=interview?.workbook||(interview?fallbackBook(interview):null);
  const openSection=n=>document.getElementById(`seller-s-${n}`)?.scrollIntoView({behavior:'smooth',block:'start'});
  // One item of the document: a question (a row of the question table), a table or chart to fill in, a table, chart or
  // picture the seller added, or the broker's picture or note.
  const item=i=>{const q=answers[i];return isSellerBlock(q)
    ?<SellerBlock key={q.id} q={q} n={numbers[q.id]} token={token} onChange={f=>changeBlock(q.id,f)} onAnswer={v=>update(q.id,'answer',v)} onRemove={()=>removeBlock(q)}/>
    :q.kind==='image'
    ?<Picture key={q.id} q={q} token={token}/>
    :!isAnswerable(q.kind)
    ?<p className="wb-fig wb-fig-note" id={`seller-q-${q.id}`} key={q.id}>{q.text}</p>
    :<Question key={q.id} q={q} n={numbers[q.id]} issue={issueOf(q)} isTarget={target===q.id} suggested={!!q.answer&&q.answer===seeded.current[q.id]&&!q.confirmed}
        onTag={goNext} onFocus={()=>setTarget(t=>issueOf(q)?q.id:t)} update={(k,v)=>update(q.id,k,v)} onDone={()=>advance(q.id)}
        onAdd={canAddAfter(q)?(kind,file)=>addBlock(q.id,kind,file):null} adding={adding===q.id}/>};
  const complete=progress.total>0&&progress.complete===progress.total;

  const update=(id,k,v)=>{touched.current.add(id);setAnswers(x=>x.map(q=>q.id===id?{...q,[k]:v,...(k==='answer'?{confirmed:false,notApplicable:false}:{}),...(k==='notApplicable'&&v?{confirmed:false}:{})}:q));setDirty(true);setOutstanding(o=>o?o.filter(x=>x.id!==id):o)};
  const save=async()=>{if(!dirty||saving)return;setSaving(true);setError('');try{const {ids,body}=changed(answers);const r=await api.patch(`/seller/${token}/answers`,body);sent(ids);setInterview(r.interview);setDirty(touched.current.size>0)}catch(e){setError(e.message)}finally{setSaving(false)}};
  useEffect(()=>{if(!dirty)return;const t=setTimeout(()=>{save().catch(()=>{})},1200);return ()=>clearTimeout(t)},[answers,dirty]);

  // The NEXT tag sits on the target question; once that question is complete it moves on (without scrolling).
  const nextAfter=id=>{const at=answers.findIndex(q=>q.id===id);const later=answers.slice(at+1).find(q=>issueOf(q));return later||answers.find(q=>q.id!==id&&issueOf(q))||null};
  useEffect(()=>{if(!started||!target)return;const q=answers.find(x=>x.id===target);if(q&&!issueOf(q))setTarget(nextAfter(target)?.id||null)},[answers]);
  const show=(id,focus=true)=>{setTarget(id);requestAnimationFrame(()=>{const el=document.getElementById(`seller-q-${id}`);if(!el)return;el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.add('sv-flash');setTimeout(()=>el.classList.remove('sv-flash'),1400);if(focus)setTimeout(()=>el.querySelector('textarea:not(:disabled),input:not([type=checkbox]):not(:disabled),.sv-confirm')?.focus({preventScroll:true}),350)})};
  const goNext=()=>{const next=target?nextAfter(target)||open[0]:open[0];
    if(next){show(next.id);return}setTarget(null);finishRef.current?.scrollIntoView({behavior:'smooth',block:'center'});finishRef.current?.focus({preventScroll:true})};
  const advance=id=>{const next=nextAfter(id);if(next)setTarget(next.id)};
  function start(){localStorage.setItem(startedKey(token),'1');setStarted(true);const first=open[0];if(first)setTimeout(()=>show(first.id),60)}

  // FINISH DOCUMENT is always clickable: with anything outstanding it lists what is left instead of submitting.
  async function finish(){
    setError('');setFinishing(true);
    try{
      await saveAll();
      const r=await api.post(`/seller/${token}/submit`);
      setOutstanding(null);setDone(true);setInterview(r.interview);window.scrollTo({top:0,behavior:'smooth'});
    }catch(e){
      if(e.status===409&&e.data?.outstanding){setOutstanding(e.data.outstanding);setStarted(true);setTimeout(()=>listRef.current?.scrollIntoView({behavior:'smooth',block:'center'}),50)}
      else setError(e.message);
    }finally{setFinishing(false)}
  }
  // Tables, charts and pictures the seller adds after a question (optional). Their title, headings and chart type
  // save on their own a moment after typing stops; their rows save with the answers.
  const flushBlock=async id=>{const fields=blockEdits.current[id];clearTimeout(blockTimers.current[id]);if(!fields)return;delete blockEdits.current[id];
    try{const r=await api.patch(`/seller/${token}/blocks/${id}`,fields);setInterview(r.interview)}catch(e){setError(e.message)}};
  const changeBlock=(id,fields)=>{setAnswers(x=>x.map(q=>q.id===id?{...q,...fields}:q));blockEdits.current[id]={...blockEdits.current[id],...fields};
    clearTimeout(blockTimers.current[id]);blockTimers.current[id]=setTimeout(()=>flushBlock(id),900)};
  const saveAll=async()=>{await Promise.all(Object.keys(blockEdits.current).map(flushBlock));
    if(dirty){const {ids,body}=changed(answers);const r=await api.patch(`/seller/${token}/answers`,body);sent(ids);setInterview(r.interview);setDirty(touched.current.size>0)}};
  const adopt=r=>{r.interview.questions.forEach(q=>{if(!(q.id in seeded.current))seeded.current[q.id]=q.answer||''});setInterview(r.interview);setAnswers(x=>withServerRows(x,r.interview.questions))};
  async function addBlock(after,kind,file){setError('');setNotice('');setAdding(after);
    try{await saveAll();
      const r=file?await uploadFile(`/seller/${token}/blocks`,file,null,{after,kind}):await api.post(`/seller/${token}/blocks`,{after,kind});
      adopt(r);setTimeout(()=>{const el=document.getElementById(`seller-q-${r.block}`);el?.scrollIntoView({behavior:'smooth',block:'center'});el?.querySelector('.sv-block-caption')?.focus({preventScroll:true})},120)}
    catch(e){setError(e.message)}finally{setAdding(null)}}
  async function removeBlock(q){if(!window.confirm(`Remove this ${q.kind==='image'?'picture':q.kind} from the interview?`))return;setError('');
    delete blockEdits.current[q.id];clearTimeout(blockTimers.current[q.id]);
    try{await saveAll();adopt(await api.del(`/seller/${token}/blocks/${q.id}`))}catch(e){setError(e.message)}}
  async function addSuggestion(){setError('');try{const r=await api.post(`/seller/${token}/suggestions`,suggestion);setInterview(r.interview);setSuggestion({text:'',answer:''});setNotice('Your additional question was submitted for broker review.')}catch(e){setError(e.message)}}
  async function uploadDoc(){if(!upload)return;setError('');try{await uploadFile(`/seller/${token}/files`,upload);setUpload(null);setNotice('Supporting file uploaded successfully.')}catch(e){setError(e.message)}}
  const word=()=>downloadFile(`/seller/${token}/interview.docx`);
  // Method 2: the seller fills the downloaded Word file and uploads it; its Seller Response column fills the fields.
  async function importWord(file,confirmed){setError('');setNotice('');
    await saveAll();
    const r=await uploadFile(`/seller/${token}/import`,file,null,{confirm:confirmed?'1':'0'});
    touched.current.clear();setInterview(r.interview);setAnswers(r.interview.questions.map(q=>({...q})));setOutstanding(null);
    if(!started){localStorage.setItem(startedKey(token),'1');setStarted(true)}
    setNotice(`${r.imported?`${r.imported} answer${r.imported===1?'':'s'} updated from your document`:'Your document matches the current answers; nothing changed'}${r.unmatched?` · ${r.unmatched} row${r.unmatched===1?'':'s'} not matched to a question`:''}${r.missing?` · ${r.missing} question${r.missing===1?' was':'s were'} not in your document (an older copy?): answer ${r.missing===1?'it':'them'} on this page`:''}.${confirmed?'':' Press Confirm on each answer, or upload again with the confirmation ticked.'}`);
    window.scrollTo({top:0,behavior:'smooth'})}

  const uploadCard=<><h3>Upload supporting files</h3><p className="muted">Financial statements, spreadsheets, images or other documents (up to 25 MB each).</p><div className="file-uploader"><input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg" onChange={e=>setUpload(e.target.files?.[0]||null)}/><Button kind="outline" disabled={!upload} onClick={uploadDoc}><Upload size={15}/> Upload file</Button></div></>;
  const saveLabel=saving?'Saving…':dirty?'Unsaved changes':`Saved ${dateTime(interview?.lastSavedAt)}`;
  const pct=progress.total?Math.round(progress.complete/progress.total*100):0;
  const active=interview&&!done&&started;
  const hasRail=active&&answers.length>0&&vw>=RAIL,hasSide=hasRail&&vw>=SIDE;
  const current=(answers.find(q=>q.id===target)?.section)||null;
  const left=progress.total-progress.complete;

  return <div className="seller-app sv">
    <header className={'sv-bar'+(active?' active':'')}>
      <div className="sv-bar-top">
        <div className="sv-bar-id"><span className="brandmark">D</span><div><b>{interview?.companyName||'DealHack'}</b><small>{interview?`${interview.brand} · Seller Interview`:'Secure seller questionnaire'}</small></div></div>
        <div className="sv-bar-tools">
          {interview&&!done&&<button type="button" className="sv-icon" title="Download as Word" onClick={word}><FileDown size={17}/></button>}
          {!active&&<span className="seller-secure"><ShieldCheck size={15}/> Secure link</span>}
        </div>
      </div>
      {active&&<div className="sv-band">
        <div className="sv-bar-progress"><div className="sv-bar-count"><b>{progress.complete} of {progress.total}</b> required complete<span className={'sv-save'+(dirty||saving?' busy':'')}>{saveLabel}</span></div><div className="sv-meter"><span style={{width:`${pct}%`}}/></div></div>
        <div className="sv-bar-actions">
          {!hasRail&&sections.length>1&&<details className="sv-sections"><summary title="Sections"><ListChecks size={15}/><span className="sv-hide-sm">Sections</span><ChevronDown size={14}/></summary><div className="sv-sections-list">{sections.map((s,i)=><button type="button" key={s.name} onClick={e=>{e.currentTarget.closest('details').open=false;document.getElementById(`seller-s-${i+1}`)?.scrollIntoView({behavior:'smooth',block:'start'})}}><span>{i+1}. {s.name}</span><b className={s.done===s.total?'ok':''}>{s.done===s.total?<Check size={13}/>:`${s.done}/${s.total}`}</b></button>)}</div></details>}
          {!hasSide&&<details className="sv-sections sv-upload-pop"><summary title="Upload your completed Word or PDF"><FileUp size={15}/><span className="sv-hide-sm">Upload Word or PDF</span><ChevronDown size={14}/></summary><div className="sv-sections-list"><WordUpload onUpload={async(f,c)=>{await importWord(f,c);document.querySelector('.sv-upload-pop')?.removeAttribute('open')}} onDownload={word}/></div></details>}
          <span ref={finishRef} tabIndex={-1} className="sv-finish-wrap"><Button kind={complete?'mint':'primary'} className={'sv-finish'+(complete?' ready':'')} loading={finishing} disabled={progress.total===0} onClick={finish}><CheckCircle2 size={16}/> FINISH DOCUMENT</Button></span>
        </div>
      </div>}
    </header>

    <main className={'sv-main'+(hasRail?' wide':'')}>{!interview&&!error?<Loading/>:<>{interview&&<>
      {done?<div className="seller-done sv-paper" data-testid="seller-done"><CheckCircle2 size={46}/><h2>Interview submitted</h2><p>{THANK_YOU}</p><Button kind="outline" onClick={word}><FileDown size={16}/> Download a copy (Word)</Button></div>
      :!started?<div className="sv-paper sv-welcome">
        <span className="eyebrow">{interview.brand} · SELLER INTERVIEW</span>
        <h1>Please review and complete your Seller Interview</h1>
        <p className="sv-lead">{interview.companyName} · prepared by your broker</p>
        <div className="sv-welcome-stats"><div><b>{progress.total}</b><span>required questions</span></div><div><b>{progress.complete}</b><span>already complete</span></div><div><b>{sections.length}</b><span>sections</span></div></div>
        <div className="sv-methods sv-choices">
          <div className="sv-method"><span className="sv-method-no">1</span><h3>Answer here</h3><p>Type your answers on the page. Everything saves automatically.</p><Button onClick={start} className="sv-start">{progress.complete?'CONTINUE':'START'} <ArrowRight size={17}/></Button></div>
          <div className="sv-method"><span className="sv-method-no">2</span><h3>Upload your completed document</h3><p>Already filled in the Word file? Upload it, as Word or saved as PDF.</p><WordUpload onUpload={importWord} onDownload={word} only="upload"/></div>
          <div className="sv-method"><span className="sv-method-no">3</span><h3>Download the Word file</h3><p>Fill it in offline, then come back and upload it.</p><WordUpload onUpload={importWord} onDownload={word} only="download"/></div>
        </div>
        <p className="sv-lead">You can mix these, leave and come back any time with the same secure link, and press <b>FINISH DOCUMENT</b> when every required question is complete.</p>
      </div>
      :<><div className={'sv-layout'+(hasRail?' has-rail':'')+(hasSide?' has-side':'')}>
        {hasRail&&<aside className="sv-rail" aria-label="Sections">
          <h4>Sections</h4>
          <nav>{sections.map((s,i)=>{const state=s.total>0&&s.done===s.total?'done':s.done>0?'part':'none';return <button type="button" key={s.name} className={'sv-rail-sec'+(s.name===current?' on':'')} onClick={()=>openSection(i+1)}><span className={'sec-state '+state} aria-hidden="true">{state==='done'&&<Check size={9} strokeWidth={3.5}/>}</span><span className="sv-rail-name">{i+1}. {s.name}</span><em>{s.total?`${s.done}/${s.total}`:''}</em></button>})}</nav>
          <div className="sv-rail-left"><h4>{left?`${left} required question${left===1?'':'s'} left`:'Everything is complete.'}</h4>
            {open.length>0&&<ol>{open.slice(0,8).map(q=><li key={q.id}><button type="button" onClick={()=>show(q.id)}><b>{numbers[q.id]}</b><span>{q.text}</span></button></li>)}</ol>}
            {open.length>8&&<small>…and {open.length-8} more.</small>}</div>
        </aside>}
        <div className="sv-center">
        {error&&<Notice tone="error">{error}</Notice>}{notice&&<Notice tone="success" onClose={()=>setNotice('')}>{notice}</Notice>}
        {outstanding&&outstanding.length>0&&<div className="sv-paper sv-outstanding" ref={listRef} data-testid="seller-outstanding"><h3><AlertTriangle size={17}/> {outstanding.length} required question{outstanding.length===1?'':'s'} still to complete</h3><p className="muted">Complete these and press FINISH DOCUMENT again, or use the yellow NEXT tag to go through them one by one.</p><ol>{outstanding.slice(0,12).map(o=><li key={o.id}><a href={`#seller-q-${o.id}`} onClick={e=>{e.preventDefault();show(o.id)}}>Question {numbers[o.id]||o.number}: {o.text}</a><small>{o.section} · {o.reason}</small></li>)}</ol>{outstanding.length>12&&<p className="muted">…and {outstanding.length-12} more.</p>}</div>}
        {answers.length===0?<div className="sv-paper"><p className="muted">The broker is preparing your questionnaire. No questions are available yet.</p></div>
        :<div className="sv-desk wb" ref={deskRef} style={workbookStyle(book)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))remeasure(n=>n+1)}}>{pages.map(page=><div className={`doc-page sv-page wb-page wb-page-${page.kind}`} key={page.number} data-page={page.number}>
          <div className="wb-body">
            {page.number===1&&<TitleBlock book={book} steps={sellerSteps(book.broker)}/>}
            {page.blocks.map((block,b)=>{const s=sections.find(x=>x.name===block.section);return <div className="wb-block" key={b}>
              {!block.continued&&<SectionHeading number={sectionNo[block.section]} intro={book.intros?.[block.section]} id={`seller-s-${sectionNo[block.section]}`} data-section-head={block.section}
                aside={s?.total>0&&<small className={'sv-progress'+(s.done===s.total?' ok':'')}>{s.done===s.total?<><Check size={12}/> Complete</>:`${s.done} of ${s.total} complete`}</small>}>{block.section}</SectionHeading>}
              {/* As in the Word file: questions in the two-column table; each table, chart, picture or note a block of its own. */}
              {blockRuns(block.indexes,answers).map(run=>run.kind==='questions'
                ?<div className="wb-table" key={`t-${answers[run.indexes[0]].id}`}><TableHead/>{run.indexes.map(item)}</div>
                :item(run.index))}
            </div>})}
          </div>
          <RunningFooter book={book}/>
        </div>)}</div>}
        <div className="sv-paper sv-after">
          <details className="sv-optional"><summary>Optional: suggest a question or send supporting files</summary>
          <div className="sv-optional-grid">
            <div><h3>Suggest an additional question</h3><p className="muted">Add something your broker should know. The broker reviews it; the original questions stay as they are.</p><TextField label="Suggested question" value={suggestion.text} onChange={v=>setSuggestion(s=>({...s,text:v}))} wide/><TextField label="Your answer (optional)" rows={3} value={suggestion.answer} onChange={v=>setSuggestion(s=>({...s,answer:v}))} wide/><Button kind="outline" onClick={addSuggestion} disabled={!suggestion.text.trim()}><Plus size={15}/> Submit suggestion</Button>{interview.suggestions?.map(s=><div className="history-entry" key={s._id}><b>{s.text}</b><p>{s.answer}</p><StatePill>{s.status}</StatePill></div>)}</div>
            <div>{uploadCard}</div>
          </div>
          </details>
          <div className="sv-doc-end"><div><b>{complete?'Everything is complete.':`${progress.total-progress.complete} required question${progress.total-progress.complete===1?'':'s'} left`}</b><small>{complete?'Press FINISH DOCUMENT to send the interview to your broker.':'FINISH DOCUMENT lists anything still outstanding.'}</small></div><Button kind={complete?'mint':'primary'} loading={finishing} disabled={progress.total===0} onClick={finish}><CheckCircle2 size={16}/> FINISH DOCUMENT</Button></div>
        </div>
        </div>
        {hasSide&&<aside className="sv-side">
          {book?.broker&&<section className="sv-card sv-broker"><Avatar name={book.broker} id={book.broker} size={36} round/><div><b>{book.broker}</b><small>Your broker · {interview.brand}</small></div></section>}
          <section className="sv-card"><h3>Filled it in Word?</h3><p>Download the Word document, write your answers in the <em>Seller Response</em> column (or <em>N/A - reason</em>), then upload it here, as Word or saved as PDF.</p><WordUpload onUpload={importWord} onDownload={word}/></section>
        </aside>}
      </div>
        <button type="button" className={'sv-float'+(open.length?'':' ready')} onClick={goNext}>{open.length?<>NEXT <ArrowRight size={15}/></>:<>FINISH DOCUMENT <CheckCircle2 size={15}/></>}<small>{open.length?`${open.length} left`:'all complete'}</small></button>
      </>}
    </>}{error&&!interview&&<Notice tone="error" inline>{error}</Notice>}</>}</main>
  </div>
}

// Letter page (8.5 x 11 in at 96 dpi). Below WIDE the pages keep their natural height (phones).
const PAGE_HEIGHT=1056,WIDE=860;
const SECTION_GAP=16,TABLE_EDGES=2; // px: the space above a section that follows another (CSS .wb-section-wrap); a table's top and bottom border
// Word-style page breaks from the rendered heights: fill each page's body (above the footer; on page 1 below the title
// block), never leave a section heading alone at the bottom, and start a question table with its header row: on a new
// page, and after a standalone table, chart, picture or note. A row taller than a page gets its own page.
function measurePages(answers){
  const page=document.querySelector('.sv-page.wb-page-questions');if(!page)return null;
  const body=page.querySelector('.wb-body'),foot=page.querySelector('.wb-footer');
  if(!body||!foot)return null;
  const px=(el,prop)=>parseFloat(getComputedStyle(el)[prop])||0;
  const outer=el=>el?el.offsetHeight+px(el,'marginTop')+px(el,'marginBottom'):0;
  const capacity=PAGE_HEIGHT-px(page,'paddingTop')-px(page,'paddingBottom')-outer(foot)-px(body,'paddingBottom');
  const firstCapacity=capacity-outer(document.querySelector('.sv-page .wb-title-block'));
  const head=document.querySelector('.sv-page .wb-thead'),tableHead=(head?head.offsetHeight:30)+TABLE_EDGES;
  const headings={};
  document.querySelectorAll('.sv-page .wb-section-wrap').forEach(el=>{const name=el.querySelector('[data-section-head]')?.dataset.sectionHead;if(name)headings[name]=el.offsetHeight});
  const heights=answers.map(q=>outer(document.getElementById(`seller-q-${q.id}`)));
  const pages=[];let current=null,block=null,left=0,afterBlock=false;
  const newPage=()=>{current={number:pages.length+1,blocks:[]};pages.push(current);left=pages.length===1?firstCapacity:capacity;block=null};
  newPage();
  answers.forEach((q,i)=>{const section=q.section||'Questions',h=heights[i],alone=isStandalone(q.kind),opens=alone?0:tableHead;
    if(!block||block.section!==section){
      const cost=(headings[section]??40)+opens;
      if(current.blocks.length&&left<SECTION_GAP+cost+h)newPage();
      if(current.blocks.length)left-=SECTION_GAP;
      block={section,continued:false,indexes:[]};current.blocks.push(block);left-=cost;
    }else{
      const again=afterBlock&&!alone?tableHead:0;
      if(left<h+again&&block.indexes.length){newPage();block={section,continued:true,indexes:[]};current.blocks.push(block);left-=opens}
      else left-=again;
    }
    block.indexes.push(i);left-=h;afterBlock=alone});
  return pages;
}

// One question as a row of the Word table: question on the left, the DocuSign-style field on the right.
// Required and incomplete fields are yellow; the target row carries the NEXT tag in the page margin.
function Question({q,n,issue,isTarget,suggested,onTag,onFocus,update,onDone,onAdd,adding}){
  const ref=useFitHeight(q.answer,40),naRef=useRef(null);
  const required=q.required!==false;
  const confirm=()=>{update('confirmed',!q.confirmed);if(!q.confirmed)onDone()};
  const field=q.notApplicable?<div className="sv-na">
      <label><span>N/A — please say why</span><input ref={naRef} value={q.naReason||''} onChange={e=>update('naReason',e.target.value)} onBlur={()=>{if((q.naReason||'').trim().length>=MIN_NA_REASON)onDone()}} placeholder="For example: we have no employees"/></label>
      <button type="button" className="plain-link" onClick={()=>update('notApplicable',false)}>Answer it instead</button>
    </div>
    :q.kind==='chart'?<div className="sv-chart"><ChartView columns={q.columns} answer={q.answer} chartType={q.chartType} caption={q.text}/><TableAnswer q={q} onChange={v=>update('answer',v)}/></div>
    :isTabular(q.kind)?<TableAnswer q={q} onChange={v=>update('answer',v)}/>
    :<textarea ref={ref} className="sv-field" value={q.answer||''} rows={1} onChange={e=>update('answer',e.target.value)} placeholder={required?'Required — type your answer':'Optional'} aria-label={`Answer to question ${n}`}/>;
  const state=(issue?' need':required?' ok':'')+(isTarget?' target':'');
  const status=required?(issue?<span className="sv-req">Required</span>:<span className="sv-done"><Check size={12}/></span>):<span className="sv-opt">Optional</span>;
  const label=suggested&&!q.notApplicable&&<span className="wb-label" title="Drafted from information you already shared with your broker: please check, edit and confirm">{SUGGESTED_LABEL}</span>;
  const actions=(!q.notApplicable||onAdd)&&<div className="sv-q-actions">
    {onAdd&&<AddBlock onAdd={onAdd} busy={adding}/>}
    {!q.notApplicable&&q.answer?.trim()&&<button type="button" className={'sv-confirm'+(q.confirmed?' on':'')} onClick={confirm}>{q.confirmed?<><Check size={13}/> Confirmed</>:'Confirm'}</button>}
    {!q.notApplicable&&q.allowNa!==false&&<button type="button" className="sv-na-link" onClick={()=>{update('notApplicable',true);setTimeout(()=>naRef.current?.focus(),30)}}>N/A</button>}
  </div>;
  const tag=isTarget&&<button type="button" className="sv-tag" onClick={onTag}>NEXT</button>;
  // A table or chart to fill in: a full-width block with its caption ("Table 1.10 · …"), as in the Word file.
  if(isTabular(q.kind))return <div className={`sv-row wb-fig wb-fig-${q.kind}`+state} id={`seller-q-${q.id}`} onFocus={onFocus}>
    {tag}
    <Caption label={captionLabel(q.kind,n)} after={status}>{q.text}</Caption>
    {q.kind==='chart'&&<p className="wb-fig-label">Chart: {CHART_LABELS[chartTypeOf(q.chartType)]}</p>}
    {label}<div className="sv-fieldbox">{field}</div>{actions}
  </div>;
  return <div className={'doc-row sv-row wb-row'+state} id={`seller-q-${q.id}`} onFocus={onFocus}>
    {tag}
    <div className="doc-cell sv-qcell wb-q"><span className="wb-num">{n}</span><p>{q.text}{status}</p></div>
    <div className="doc-cell sv-acell wb-a">{label}<div className="sv-fieldbox">{field}</div>{actions}</div>
  </div>;
}

// "+ Add" beside a question's buttons: a table, a chart or a picture placed right after the question (optional).
function AddBlock({onAdd,busy}){
  const picker=useRef(null),menu=useRef(null);
  const pick=kind=>{if(menu.current)menu.current.open=false;onAdd(kind)};
  return <details className="sv-add" ref={menu}>
    <summary title="Add a table, chart or picture after this question">{busy?<LoaderCircle className="spinner" size={12}/>:<Plus size={12}/>} Add</summary>
    <div className="sv-add-menu" role="menu">
      <button type="button" role="menuitem" onClick={()=>pick('table')}><Table2 size={14}/> Table</button>
      <button type="button" role="menuitem" onClick={()=>pick('chart')}><ChartColumn size={14}/> Chart</button>
      <button type="button" role="menuitem" onClick={()=>picker.current?.click()}><ImagePlus size={14}/> Picture</button>
      <input ref={picker} type="file" accept="image/png,image/jpeg" hidden onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(menu.current)menu.current.open=false;if(file)onAdd('image',file)}}/>
    </div>
  </details>;
}

// A table, chart or picture the seller added: the seller names it, fills it in or removes it. It is optional.
function SellerBlock({q,n,token,onChange,onAnswer,onRemove}){
  const what=q.kind==='image'?'Picture':q.kind==='chart'?'Chart':'Table';
  const caption=<input className="sv-block-caption" value={q.text||''} maxLength={500} aria-label={`${what} title`}
    placeholder={q.kind==='image'?'Caption (optional)':`What this ${what.toLowerCase()} shows`} onChange={e=>onChange({text:e.target.value})}/>;
  const tools=<div className="sv-block-tools"><span className="sv-added">Added by you · optional</span>
    <button type="button" className="plain-link danger-text" onClick={onRemove}><Trash2 size={13}/> Remove</button></div>;
  // As in the Word file, a full-width block: its caption, then the picture, or the chart and its rows, or the table.
  if(q.kind==='image')return <figure className="wb-fig wb-fig-image sv-own" id={`seller-q-${q.id}`}>
    <Caption label="Picture" after={tools}>{caption}</Caption>
    {q.image&&<img src={`/api/seller/${token}/images/${q.image._id}`} alt={q.text||'Your picture'} width={q.image.width||undefined} height={q.image.height||undefined} style={pictureStyle(q.image)}/>}
  </figure>;
  const columns=q.columns||[];
  return <div className={`sv-row wb-fig wb-fig-${q.kind} sv-own`} id={`seller-q-${q.id}`}>
    <Caption label={captionLabel(q.kind,n)} after={tools}>{caption}</Caption>
    <div className="sv-chart">
      {q.kind==='chart'&&<><label className="wb-chart-type"><span>Chart</span><select value={q.chartType||'bar'} aria-label="Chart type" onChange={e=>onChange({chartType:e.target.value})}>{CHART_TYPES.map(t=><option key={t} value={t}>{CHART_LABELS[t]}</option>)}</select></label>
        <ChartView columns={columns} answer={q.answer} chartType={q.chartType} caption={q.text}/></>}
      <DataGrid columns={columns} answer={q.answer} label={what} minColumns={q.kind==='chart'?2:1}
        onChange={v=>{if(v.columns.join('\u0000')!==columns.join('\u0000'))onChange({columns:v.columns});if(v.answer!==(q.answer||''))onAnswer(v.answer)}}/>
    </div>
  </div>;
}

// Method 2: download the Word document, fill the Seller Response column, upload it with an accuracy confirmation.
// only: 'upload' or 'download' shows that half alone (the welcome's separate choices).
function WordUpload({onUpload,onDownload,only}){
  const [confirmed,setConfirmed]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[last,setLast]=useState('');
  const picker=useRef(null);
  // One click: the button opens the file picker and the chosen .docx or .pdf uploads straight away.
  const send=async file=>{if(!file)return;setBusy(true);setError('');setLast(file.name);try{await onUpload(file,confirmed)}catch(e){setError(e.message)}finally{setBusy(false);if(picker.current)picker.current.value=''}};
  return <div className="sv-word-upload">
    <div className="sv-word-actions">
      {only!=='upload'&&<Button kind="outline" onClick={onDownload}><FileDown size={15}/> Download Word</Button>}
      {only!=='download'&&<Button loading={busy} onClick={()=>picker.current?.click()}>{!busy&&<FileUp size={15}/>} {busy?'Uploading…':'Upload Word or PDF'}</Button>}
      <input ref={picker} type="file" accept=".docx,.pdf" hidden onChange={e=>send(e.target.files?.[0])}/>
    </div>
    {only!=='download'&&<label className="checkbox-row sv-word-confirm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> I confirm the answers in my document are accurate</label>}
    {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}{!error&&last&&!busy&&<small className="muted">Last upload: {last}</small>}
  </div>;
}

// A table or chart question: rows under the broker's column headings, stored as JSON rows in the answer (a chart is
// drawn from them as the seller types).
function TableAnswer({q,onChange}){const cols=q.columns?.length?q.columns:['Details'];const [rows,setRows]=useState(()=>{const r=parseRows(q.answer,cols.length);return r.length?r:[Array(cols.length).fill('')]});
 const set=next=>{setRows(next);onChange(rowsAnswer(next))};
 return <div className="seller-table" role="group" aria-label="Table answer"><table className="mini-table"><thead><tr>{cols.map(c=><th key={c}>{c}</th>)}<th/></tr></thead><tbody>{rows.map((r,ri)=><tr key={ri}>{r.map((cell,ci)=><td key={ci}><input value={cell} disabled={q.notApplicable} aria-label={`${cols[ci]} row ${ri+1}`} onChange={e=>set(rows.map((row,x)=>x===ri?row.map((v,y)=>y===ci?e.target.value:v):row))}/></td>)}<td><button type="button" className="plain-link" disabled={q.notApplicable||rows.length===1} onClick={()=>set(rows.filter((_,x)=>x!==ri))}>Remove</button></td></tr>)}</tbody></table>
  <button type="button" className="plain-link" disabled={q.notApplicable} onClick={()=>setRows([...rows,Array(cols.length).fill('')])}>+ Add row</button></div>}
