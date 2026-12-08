import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {useParams} from 'react-router-dom';
import {CheckCircle2,FileDown,Upload,Plus,ShieldCheck,AlertTriangle,ChevronDown,ArrowRight,Check,ListChecks,FileUp} from 'lucide-react';
import {api,uploadFile,downloadFile,dateTime} from '../lib/api.js';
import {paginate} from '../lib/interviewPages.js';
import {Notice,Loading,Button,TextField,StatePill} from '../components/UI.jsx';

const MIN_NA_REASON=3;
const THANK_YOU='Thank you. Your completed Seller Interview has been submitted to your broker for further processing. No additional action is required at this time.';

// Same rule as the server (interviews/services.question_issue): prefilled answers count once confirmed,
// and Not applicable needs a short reason.
function issueOf(q){
  if(q.required===false||q.kind==='note')return null;
  if(q.notApplicable)return (q.naReason||'').trim().length>=MIN_NA_REASON?null:'Not applicable needs a reason';
  if(!q.answer?.trim())return 'Needs an answer';
  return q.confirmed?null:'Answer not confirmed yet';
}
function count(list){const required=list.filter(q=>q.required!==false&&q.kind!=='note');return {total:required.length,complete:required.filter(q=>!issueOf(q)).length}}
const payload=answers=>({answers:answers.filter(q=>q.kind!=='note').map(q=>({id:q.id,answer:q.answer,confirmed:q.confirmed,notApplicable:q.notApplicable,naReason:q.notApplicable?(q.naReason||''):''}))});
const startedKey=token=>`dh:sellerStarted:${token.slice(0,16)}`;

// Like DocuSign: a welcome screen, then one document with a sticky action bar (progress, sections, FINISH) and a
// yellow START/NEXT tag that walks the seller from one outstanding required question to the next.
export default function SellerPortal(){
  const {token}=useParams();
  const [interview,setInterview]=useState(null),[answers,setAnswers]=useState([]),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [saving,setSaving]=useState(false),[dirty,setDirty]=useState(false),[done,setDone]=useState(false);
  const [suggestion,setSuggestion]=useState({text:'',answer:''}),[upload,setUpload]=useState(null),[outstanding,setOutstanding]=useState(null),[finishing,setFinishing]=useState(false);
  const [started,setStarted]=useState(()=>!!localStorage.getItem(startedKey(token))),[target,setTarget]=useState(null);
  const listRef=useRef(null),finishRef=useRef(null),seeded=useRef({});

  useEffect(()=>{api.get(`/seller/${token}`).then(r=>{setInterview(r.interview);setAnswers(r.interview.questions.map(q=>({...q})));seeded.current=Object.fromEntries(r.interview.questions.map(q=>[q.id,q.answer||'']));if(r.interview.status==='submitted')setDone(true)}).catch(e=>setError(e.message))},[token]);

  const progress=count(answers);
  const numbers=useMemo(()=>Object.fromEntries(answers.map((q,i)=>[q.id,i+1])),[answers]);
  const sections=useMemo(()=>{const map=new Map();answers.forEach(q=>{const name=q.section||'Questions';if(!map.has(name))map.set(name,{name,first:q.id,items:[],total:0,done:0});const s=map.get(name);s.items.push(q);if(q.required!==false&&q.kind!=='note'){s.total++;if(!issueOf(q))s.done++}});return [...map.values()]},[answers]);
  const open=answers.filter(q=>issueOf(q));
  const layoutKey=answers.map(q=>q.id).join();
  // Pages: a first estimate, then (desktop) real row heights decide the breaks, so every page is one Letter page.
  const estimate=useMemo(()=>paginate(answers,{pageUnits:10,firstPageUnits:6,units:q=>1+Math.floor((q.text||'').length/80)+(q.kind==='table'?2:0)}),[layoutKey]);
  const [measured,setMeasured]=useState(null),[vw,setVw]=useState(()=>window.innerWidth);
  const pages=measured&&measured.key===layoutKey?measured.pages:estimate;
  useEffect(()=>{let t=0;const on=()=>{clearTimeout(t);t=setTimeout(()=>setVw(window.innerWidth),150)};window.addEventListener('resize',on);return ()=>{clearTimeout(t);window.removeEventListener('resize',on)}},[]);
  useLayoutEffect(()=>{
    if(!started||done||vw<WIDE)return;
    const next=measurePages(answers);if(!next)return;
    if(JSON.stringify(next)!==JSON.stringify(pages))setMeasured({key:layoutKey,pages:next});
  });
  const sectionNo=useMemo(()=>Object.fromEntries(sections.map((s,i)=>[s.name,i+1])),[sections]);
  const complete=progress.total>0&&progress.complete===progress.total;

  const update=(id,k,v)=>{setAnswers(x=>x.map(q=>q.id===id?{...q,[k]:v,...(k==='answer'?{confirmed:false,notApplicable:false}:{}),...(k==='notApplicable'&&v?{confirmed:false}:{})}:q));setDirty(true);setOutstanding(o=>o?o.filter(x=>x.id!==id):o)};
  const save=async()=>{if(!dirty||saving)return;setSaving(true);setError('');try{const r=await api.patch(`/seller/${token}/answers`,payload(answers));setInterview(r.interview);setDirty(false)}catch(e){setError(e.message)}finally{setSaving(false)}};
  useEffect(()=>{if(!dirty)return;const t=setTimeout(()=>{save().catch(()=>{})},1200);return ()=>clearTimeout(t)},[answers,dirty]);

  // The NEXT tag sits on the target question; once that question is complete it moves on (without scrolling).
  const nextAfter=id=>{const at=answers.findIndex(q=>q.id===id);const later=answers.slice(at+1).find(q=>issueOf(q));return later||answers.find(q=>q.id!==id&&issueOf(q))||null};
  useEffect(()=>{if(!started||!target)return;const q=answers.find(x=>x.id===target);if(q&&!issueOf(q))setTarget(nextAfter(target)?.id||null)},[answers]);
  const show=(id,focus=true)=>{setTarget(id);requestAnimationFrame(()=>{const el=document.getElementById(`seller-q-${id}`);if(!el)return;el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.add('sv-flash');setTimeout(()=>el.classList.remove('sv-flash'),1400);if(focus)setTimeout(()=>el.querySelector('textarea:not(:disabled),input:not([type=checkbox]):not(:disabled),.sv-confirm')?.focus({preventScroll:true}),350)})};
  const goNext=()=>{const next=target?nextAfter(target)||open[0]:open[0];
    if(next){show(next.id);return}setTarget(null);finishRef.current?.scrollIntoView({behavior:'smooth',block:'center'});finishRef.current?.focus({preventScroll:true})};
  const advance=id=>{const next=nextAfter(id);if(next)setTarget(next.id)};
  function start(){localStorage.setItem(startedKey(token),'1');setStarted(true);const first=open[0];if(first)setTimeout(()=>show(first.id),60)}

  // FINISH is always clickable: with anything outstanding it lists what is left instead of submitting.
  async function finish(){
    setError('');setFinishing(true);
    try{
      if(dirty){const r=await api.patch(`/seller/${token}/answers`,payload(answers));setInterview(r.interview);setDirty(false)}
      const r=await api.post(`/seller/${token}/submit`);
      setOutstanding(null);setDone(true);setInterview(r.interview);window.scrollTo({top:0,behavior:'smooth'});
    }catch(e){
      if(e.status===409&&e.data?.outstanding){setOutstanding(e.data.outstanding);setStarted(true);setTimeout(()=>listRef.current?.scrollIntoView({behavior:'smooth',block:'center'}),50)}
      else setError(e.message);
    }finally{setFinishing(false)}
  }
  async function addSuggestion(){setError('');try{const r=await api.post(`/seller/${token}/suggestions`,suggestion);setInterview(r.interview);setSuggestion({text:'',answer:''});setNotice('Your additional question was submitted for broker review.')}catch(e){setError(e.message)}}
  async function uploadDoc(){if(!upload)return;setError('');try{await uploadFile(`/seller/${token}/files`,upload);setUpload(null);setNotice('Supporting file uploaded successfully.')}catch(e){setError(e.message)}}
  const word=()=>downloadFile(`/seller/${token}/interview.docx`,'Seller_Interview.docx');
  // Method 2: the seller fills the downloaded Word file and uploads it; its Seller Response column fills the fields.
  async function importWord(file,confirmed){setError('');setNotice('');
    if(dirty){const r=await api.patch(`/seller/${token}/answers`,payload(answers));setInterview(r.interview);setDirty(false)}
    const r=await uploadFile(`/seller/${token}/import`,file,null,{confirm:confirmed?'1':'0'});
    setInterview(r.interview);setAnswers(r.interview.questions.map(q=>({...q})));setOutstanding(null);
    if(!started){localStorage.setItem(startedKey(token),'1');setStarted(true)}
    setNotice(`${r.imported?`${r.imported} answer${r.imported===1?'':'s'} updated from your document`:'Your document matches the current answers; nothing changed'}${r.unmatched?` · ${r.unmatched} row${r.unmatched===1?'':'s'} not matched to a question`:''}.${confirmed?'':' Press Confirm on each answer, or upload again with the confirmation ticked.'}`);
    window.scrollTo({top:0,behavior:'smooth'})}

  const saveLabel=saving?'Saving…':dirty?'Unsaved changes':`Saved ${dateTime(interview?.lastSavedAt)}`;
  const pct=progress.total?Math.round(progress.complete/progress.total*100):0;
  const active=interview&&!done&&started;

  return <div className="seller-app sv">
    <header className={'sv-bar'+(active?' active':'')}>
      <div className="sv-bar-id"><span className="brandmark">D</span><div><b>{interview?.companyName||'DealHack'}</b><small>{interview?`${interview.brand} · Seller Interview`:'Secure seller questionnaire'}</small></div></div>
      {active&&<div className="sv-bar-progress"><div className="sv-bar-count"><b>{progress.complete} of {progress.total}</b> required complete<span className={'sv-save'+(dirty||saving?' busy':'')}>{saveLabel}</span></div><div className="sv-meter"><span style={{width:`${pct}%`}}/></div></div>}
      <div className="sv-bar-actions">
        {active&&sections.length>1&&<details className="sv-sections"><summary title="Sections"><ListChecks size={15}/><span className="sv-hide-sm">Sections</span><ChevronDown size={14}/></summary><div className="sv-sections-list">{sections.map((s,i)=><button type="button" key={s.name} onClick={e=>{e.currentTarget.closest('details').open=false;document.getElementById(`seller-s-${i+1}`)?.scrollIntoView({behavior:'smooth',block:'start'})}}><span>{i+1}. {s.name}</span><b className={s.done===s.total?'ok':''}>{s.done===s.total?<Check size={13}/>:`${s.done}/${s.total}`}</b></button>)}</div></details>}
        {interview&&!done&&<button type="button" className="sv-icon" title="Download as Word" onClick={word}><FileDown size={17}/></button>}
        {active&&<details className="sv-sections sv-upload-pop"><summary title="Upload filled Word"><FileUp size={15}/><span className="sv-hide-sm">Upload Word</span><ChevronDown size={14}/></summary><div className="sv-sections-list"><WordUpload onUpload={async(f,c)=>{await importWord(f,c);document.querySelector('.sv-upload-pop')?.removeAttribute('open')}} onDownload={word}/></div></details>}
        {active?<span ref={finishRef} tabIndex={-1} className="sv-finish-wrap"><Button kind={complete?'mint':'primary'} className={'sv-finish'+(complete?' ready':'')} loading={finishing} disabled={progress.total===0} onClick={finish}><CheckCircle2 size={16}/> FINISH</Button></span>
          :<span className="seller-secure"><ShieldCheck size={15}/> Secure link</span>}
      </div>
    </header>

    <main className="sv-main">{!interview&&!error?<Loading/>:<>{interview&&<>
      {done?<div className="seller-done sv-paper" data-testid="seller-done"><CheckCircle2 size={46}/><h2>Interview submitted</h2><p>{THANK_YOU}</p><Button kind="outline" onClick={word}><FileDown size={16}/> Download a copy (Word)</Button></div>
      :!started?<div className="sv-paper sv-welcome">
        <span className="eyebrow">{interview.brand} · SELLER INTERVIEW</span>
        <h1>Please review and complete your Seller Interview</h1>
        <p className="sv-lead">{interview.companyName} · prepared by your broker</p>
        <div className="sv-welcome-stats"><div><b>{progress.total}</b><span>required questions</span></div><div><b>{progress.complete}</b><span>already complete</span></div><div><b>{sections.length}</b><span>sections</span></div></div>
        <div className="sv-methods">
          <div className="sv-method"><span className="sv-method-no">1</span><h3>Type in the document</h3><p>Fill in the yellow fields on the pages. Check each answer your broker suggested and press <em>Confirm</em>. Not relevant? Choose <em>N/A</em> with a short reason. Everything saves automatically.</p><Button onClick={start} className="sv-start">{progress.complete?'CONTINUE':'START'} <ArrowRight size={17}/></Button></div>
          <div className="sv-method"><span className="sv-method-no">2</span><h3>Or fill it in Word</h3><p>Download the Word document, write your answers in the <em>Seller Response</em> column (or <em>N/A - reason</em>), then upload it here.</p><WordUpload onUpload={importWord} onDownload={word}/></div>
        </div>
        <p className="sv-lead">You can mix both, leave and come back any time with the same secure link, and press <b>FINISH</b> when every required question is complete.</p>
      </div>
      :<>
        {error&&<Notice tone="error">{error}</Notice>}{notice&&<Notice tone="success" onClose={()=>setNotice('')}>{notice}</Notice>}
        {outstanding&&outstanding.length>0&&<div className="sv-paper sv-outstanding" ref={listRef} data-testid="seller-outstanding"><h3><AlertTriangle size={17}/> {outstanding.length} required question{outstanding.length===1?'':'s'} still to complete</h3><p className="muted">Complete these and press FINISH again, or use the yellow NEXT tag to go through them one by one.</p><ol>{outstanding.slice(0,12).map(o=><li key={o.id}><a href={`#seller-q-${o.id}`} onClick={e=>{e.preventDefault();show(o.id)}}>Question {o.number}: {o.text}</a><small>{o.section} · {o.reason}</small></li>)}</ol>{outstanding.length>12&&<p className="muted">…and {outstanding.length-12} more.</p>}</div>}
        {answers.length===0?<div className="sv-paper"><p className="muted">The broker is preparing your questionnaire. No questions are available yet.</p></div>
        :<div className="sv-desk">{pages.map(page=><div className="doc-page sv-page" key={page.number} data-page={page.number}>
          {page.number===1&&<div className="doc-header">
            <div className="word-letterhead"><span>{interview.brand}</span><span>CONFIDENTIAL · SELLER INTERVIEW</span></div>
            <h1>Seller Interview</h1><h3>{interview.companyName}</h3>
            <div className="word-editor-note">Fill in each yellow field, or upload this document completed in Word. Press <b>Confirm</b> to accept an answer your broker suggested, or <b>N/A</b> with a short reason when a question does not apply.</div>
          </div>}
          <div className="doc-table sv-table">
            <div className="doc-table-head"><span>Question / Diligence Topic</span><span>Seller Response</span></div>
            {page.blocks.map((block,b)=>{const s=sections.find(x=>x.name===block.section);return <React.Fragment key={b}>
              <div className="doc-section-row sv-section-row" id={block.continued?undefined:`seller-s-${sectionNo[block.section]}`}><span>{sectionNo[block.section]}. {block.section}{block.continued&&<em> (continued)</em>}</span>{s?.total>0&&<small className={s.done===s.total?'ok':''}>{s.done===s.total?<><Check size={12}/> Complete</>:`${s.done} of ${s.total}`}</small>}</div>
              {block.indexes.map(i=>{const q=answers[i];return q.kind==='note'
                ?<div className="sv-note-row" id={`seller-q-${q.id}`} key={q.id}><b>Note from your broker:</b> {q.text}</div>
                :<Question key={q.id} q={q} n={numbers[q.id]} issue={issueOf(q)} isTarget={target===q.id} suggested={!!q.answer&&q.answer===seeded.current[q.id]&&!q.confirmed}
                    onTag={goNext} onFocus={()=>setTarget(t=>issueOf(q)?q.id:t)} update={(k,v)=>update(q.id,k,v)} onDone={()=>advance(q.id)}/>})}
            </React.Fragment>})}
          </div>
          <div className="doc-page-footer"><span>{interview.brand} · Seller Interview · {interview.companyName}</span><span>Page {page.number} of {pages.length}</span></div>
        </div>)}</div>}
        <div className="sv-paper sv-after">
          <div className="sv-optional-grid">
            <div><h3>Suggest an additional question</h3><p className="muted">Add something your broker should know. The broker reviews it; the original questions stay as they are.</p><TextField label="Suggested question" value={suggestion.text} onChange={v=>setSuggestion(s=>({...s,text:v}))} wide/><TextField label="Your answer (optional)" rows={3} value={suggestion.answer} onChange={v=>setSuggestion(s=>({...s,answer:v}))} wide/><Button kind="outline" onClick={addSuggestion} disabled={!suggestion.text.trim()}><Plus size={15}/> Submit suggestion</Button>{interview.suggestions?.map(s=><div className="history-entry" key={s._id}><b>{s.text}</b><p>{s.answer}</p><StatePill>{s.status}</StatePill></div>)}</div>
            <div><h3>Upload supporting files</h3><p className="muted">Financial statements, spreadsheets, images or other documents (up to 25 MB each).</p><div className="file-uploader"><input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg" onChange={e=>setUpload(e.target.files?.[0]||null)}/><Button kind="outline" disabled={!upload} onClick={uploadDoc}><Upload size={15}/> Upload file</Button></div></div>
          </div>
          <div className="sv-doc-end"><div><b>{complete?'Everything is complete.':`${progress.total-progress.complete} required question${progress.total-progress.complete===1?'':'s'} left`}</b><small>{complete?'Press FINISH to send the interview to your broker.':'FINISH lists anything still outstanding.'}</small></div><Button kind={complete?'mint':'primary'} loading={finishing} disabled={progress.total===0} onClick={finish}><CheckCircle2 size={16}/> FINISH</Button></div>
        </div>
        <button type="button" className={'sv-float'+(open.length?'':' ready')} onClick={goNext}>{open.length?<>NEXT <ArrowRight size={15}/></>:<>FINISH <CheckCircle2 size={15}/></>}<small>{open.length?`${open.length} left`:'all complete'}</small></button>
      </>}
    </>}{error&&!interview&&<Notice tone="error">{error}</Notice>}</>}</main>
  </div>
}

// Letter page (8.5 x 11 in at 96 dpi). Below WIDE the pages keep their natural height (phones).
const PAGE_HEIGHT=1056,WIDE=860;
// Word-style page breaks from the rendered heights: fill each page up to the footer, never leave a section heading
// alone at the bottom, and repeat a "(continued)" heading on the next page. A row taller than a page gets its own page.
function measurePages(answers){
  const first=document.querySelector('.sv-page');if(!first)return null;
  const table=first.querySelector('.sv-table'),head=table?.querySelector('.doc-table-head'),foot=first.querySelector('.doc-page-footer'),sec=first.querySelector('.sv-section-row');
  if(!table||!head||!foot||!sec)return null;
  const css=getComputedStyle(first),top=parseFloat(css.paddingTop),bottom=parseFloat(css.paddingBottom),gap=18;
  const body=PAGE_HEIGHT-bottom-foot.offsetHeight-gap-head.offsetHeight-2; // 2 = table borders
  const firstCap=body-(table.getBoundingClientRect().top-first.getBoundingClientRect().top);
  const otherCap=body-top;
  const secH=sec.offsetHeight;
  const heights=answers.map(q=>document.getElementById(`seller-q-${q.id}`)?.offsetHeight||44);
  const pages=[];let page=null,block=null,left=0;
  const newPage=()=>{page={number:pages.length+1,blocks:[]};pages.push(page);left=pages.length===1?firstCap:otherCap;block=null};
  newPage();
  answers.forEach((q,i)=>{const section=q.section||'Questions',h=heights[i];
    if(!block||block.section!==section){
      if(page.blocks.length&&left<secH+h)newPage();
      block={section,continued:false,indexes:[]};page.blocks.push(block);left-=secH;
    }else if(left<h&&block.indexes.length){
      newPage();block={section,continued:true,indexes:[]};page.blocks.push(block);left-=secH;
    }
    block.indexes.push(i);left-=h});
  return pages;
}

// One question as a row of the Word table: question on the left, the DocuSign-style field on the right.
// Required and incomplete fields are yellow; the target row carries the NEXT tag in the page margin.
function Question({q,n,issue,isTarget,suggested,onTag,onFocus,update,onDone}){
  const ref=useRef(null),naRef=useRef(null);
  useLayoutEffect(()=>{const el=ref.current;if(!el)return;el.style.height='auto';el.style.height=Math.max(40,el.scrollHeight+2)+'px'},[q.answer]);
  const required=q.required!==false;
  const confirm=()=>{update('confirmed',!q.confirmed);if(!q.confirmed)onDone()};
  const field=q.notApplicable?<div className="sv-na">
      <label><span>N/A — please say why</span><input ref={naRef} value={q.naReason||''} onChange={e=>update('naReason',e.target.value)} onBlur={()=>{if((q.naReason||'').trim().length>=MIN_NA_REASON)onDone()}} placeholder="For example: we have no employees"/></label>
      <button type="button" className="plain-link" onClick={()=>update('notApplicable',false)}>Answer it instead</button>
    </div>
    :q.kind==='table'?<TableAnswer q={q} onChange={v=>update('answer',v)}/>
    :<textarea ref={ref} className="sv-field" value={q.answer||''} rows={1} onChange={e=>update('answer',e.target.value)} placeholder={required?'Required — type your answer':'Optional'} aria-label={`Answer to question ${n}`}/>;
  return <div className={'doc-row sv-row'+(issue?' need':required?' ok':'')+(isTarget?' target':'')+(q.kind==='table'?' wide':'')} id={`seller-q-${q.id}`} onFocus={onFocus}>
    {isTarget&&<button type="button" className="sv-tag" onClick={onTag}>NEXT</button>}
    <div className="doc-cell sv-qcell"><span className="doc-num">{n}</span><p>{q.text}{required?(issue?<span className="sv-req">Required</span>:<span className="sv-done"><Check size={12}/></span>):<span className="sv-opt">Optional</span>}</p></div>
    <div className="doc-cell sv-acell">
      <div className="sv-fieldbox">{field}</div>
      {!q.notApplicable&&<div className="sv-q-actions">
        {suggested&&<span className="sv-hint">Suggested by your broker</span>}
        {q.answer?.trim()&&<button type="button" className={'sv-confirm'+(q.confirmed?' on':'')} onClick={confirm}>{q.confirmed?<><Check size={13}/> Confirmed</>:'Confirm'}</button>}
        {q.allowNa!==false&&<button type="button" className="sv-na-link" onClick={()=>{update('notApplicable',true);setTimeout(()=>naRef.current?.focus(),30)}}>N/A</button>}
      </div>}
    </div>
  </div>;
}

// Method 2: download the Word document, fill the Seller Response column, upload it with an accuracy confirmation.
function WordUpload({onUpload,onDownload}){
  const [confirmed,setConfirmed]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[last,setLast]=useState('');
  const picker=useRef(null);
  // One click: the button opens the file picker and the chosen .docx uploads straight away.
  const send=async file=>{if(!file)return;setBusy(true);setError('');setLast(file.name);try{await onUpload(file,confirmed)}catch(e){setError(e.message)}finally{setBusy(false);if(picker.current)picker.current.value=''}};
  return <div className="sv-word-upload">
    <div className="sv-word-actions">
      <Button kind="outline" onClick={onDownload}><FileDown size={15}/> Download Word</Button>
      <Button loading={busy} onClick={()=>picker.current?.click()}>{!busy&&<FileUp size={15}/>} {busy?'Uploading…':'Upload filled Word'}</Button>
      <input ref={picker} type="file" accept=".docx" hidden onChange={e=>send(e.target.files?.[0])}/>
    </div>
    <label className="checkbox-row sv-word-confirm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> I confirm the answers in my document are accurate</label>
    {error?<small className="field-error">{error}</small>:last&&!busy&&<small className="muted">Last upload: {last}</small>}
  </div>;
}

// A table question: rows under the broker's column headings, stored as JSON rows in the answer.
function parseRows(answer,width){try{const rows=JSON.parse(answer||'[]');if(Array.isArray(rows))return rows.map(r=>Array.from({length:width},(_,i)=>String((r||[])[i]??'')))}catch{}return answer?[[answer,...Array(Math.max(0,width-1)).fill('')]]:[]}
function TableAnswer({q,onChange}){const cols=q.columns?.length?q.columns:['Details'];const [rows,setRows]=useState(()=>{const r=parseRows(q.answer,cols.length);return r.length?r:[Array(cols.length).fill('')]});
 const set=next=>{setRows(next);const kept=next.filter(r=>r.some(c=>c.trim()));onChange(kept.length?JSON.stringify(kept):'')};
 return <div className="seller-table" role="group" aria-label="Table answer"><table className="mini-table"><thead><tr>{cols.map(c=><th key={c}>{c}</th>)}<th/></tr></thead><tbody>{rows.map((r,ri)=><tr key={ri}>{r.map((cell,ci)=><td key={ci}><input value={cell} disabled={q.notApplicable} aria-label={`${cols[ci]} row ${ri+1}`} onChange={e=>set(rows.map((row,x)=>x===ri?row.map((v,y)=>y===ci?e.target.value:v):row))}/></td>)}<td><button type="button" className="plain-link" disabled={q.notApplicable||rows.length===1} onClick={()=>set(rows.filter((_,x)=>x!==ri))}>Remove</button></td></tr>)}</tbody></table>
  <button type="button" className="plain-link" disabled={q.notApplicable} onClick={()=>setRows([...rows,Array(cols.length).fill('')])}>+ Add row</button></div>}
