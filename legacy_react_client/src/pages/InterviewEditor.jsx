import React,{useEffect,useLayoutEffect,useMemo,useState,useRef} from 'react';
import {ChevronDown,FileDown,Upload,Plus,ArrowUp,ArrowDown,Trash2,Send,Copy,Check,CheckCircle2,ChevronRight,ChevronLeft,Search,Asterisk,Pencil,ListPlus,StickyNote,Table2,Ban,BadgeCheck,History,Eye,RotateCcw,X,Lock} from 'lucide-react';
import {api,uploadFile,downloadFile,dateTime} from '../lib/api.js';
import {Button,Notice,StatePill} from '../components/UI.jsx';
import FollowupPanel from '../components/FollowupPanel.jsx';
import {paginate,pageOfQuestion,sectionsOnPage,sectionNumbers,sectionList,moveSection,insertSection,removeSection,addToSection,uniqueSectionName} from '../lib/interviewPages.js';

function fromDeal(deal){return (deal.interview?.questions||[]).map(q=>({_id:q._id,text:q.text||'',answer:q.answer||'',section:q.section||'Company questionnaire',required:q.required!==false,kind:q.kind||'question',columns:q.columns||[],allowNa:q.allowNa!==false,confirmed:q.answerState==='confirmed'}))}

// A text box that grows with its content, like a Word table cell.
function CellText({value,onChange,placeholder,label,autoFocus}){
 const ref=useRef(null);
 useLayoutEffect(()=>{const el=ref.current;if(!el)return;el.style.height='auto';el.style.height=el.scrollHeight+2+'px'},[value]);
 return <textarea ref={ref} rows={1} aria-label={label} placeholder={placeholder} value={value} autoFocus={autoFocus} onChange={e=>onChange(e.target.value)}/>
}

export default function InterviewEditor({deal,setDeal,updateFrom,saveAction,busy,go}){
 const [questions,setQuestions]=useState(()=>fromDeal(deal)),[dirty,setDirty]=useState(false),[saving,setSaving]=useState(false),[savedAt,setSavedAt]=useState(null),[invite,setInvite]=useState(''),[warning,setWarning]=useState(''),[importing,setImporting]=useState(false),editing=useRef(false);
 const [pageNo,setPageNo]=useState(1),[query,setQuery]=useState(''),[highlight,setHighlight]=useState(null),[goto,setGoto]=useState(''),[renaming,setRenaming]=useState(null),[newIndex,setNewIndex]=useState(null),[navTab,setNavTab]=useState('sections'),[activeSection,setActiveSection]=useState(null);
 const deskRef=useRef(null),frameRef=useRef(null),pinned=useRef(false),[pendingScroll,setPendingScroll]=useState(null);
 useEffect(()=>{if(!dirty&&!saving&&!editing.current)setQuestions(fromDeal(deal))},[deal._id,deal.interview?.version]);
 // editSeq counts edits, so a save that finishes after newer edits does not mark them saved (or reload over them).
 const editSeq=useRef(0),locked=useRef(false);
 const setEdit=updater=>{if(locked.current)return;editSeq.current++;setQuestions(updater);setDirty(true);editing.current=true};
 // Autosave sends the rows that have text; a blank row (a question just added) stays on screen and is saved once typed.
 // After the seller submits, the interview is read-only: follow-up questions (panel below the read-only bar) reopen it for re-sending.
 const submitted=deal.interview?.status==='submitted',[showVersions,setShowVersions]=useState(false);locked.current=submitted;
 async function persist(){const populated=questions.filter(q=>q.text?.trim());if(!dirty||saving||!populated.length||submitted)return;const blanks=populated.length!==questions.length;setSaving(true);const seq=editSeq.current;try{const r=await api.patch(`/deals/${deal._id}/interview`,{questions:populated});const clean=editSeq.current===seq;if(clean){setDirty(false);editing.current=blanks}setDeal(r.deal);setSavedAt(new Date());return r.deal}catch(e){setWarning(e.message);throw e}finally{setSaving(false)}}
 useEffect(()=>{if(!dirty||submitted)return;const t=setTimeout(()=>{persist().catch(()=>{})},1400);return ()=>clearTimeout(t)},[dirty,questions,saving,submitted]);
 // Empty rows are left out of an explicit save until they have text.
 async function saveQuestions(){setWarning('');const populated=questions.filter(q=>q.text?.trim());if(!populated.length&&questions.length){setWarning('Enter a question before saving, or remove the empty row.');return}if(submitted)return;setSaving(true);try{const r=await api.patch(`/deals/${deal._id}/interview`,{questions:populated});setDeal(r.deal);setQuestions(fromDeal(r.deal));setDirty(false);editing.current=false;setSavedAt(new Date())}catch(e){setWarning(e.message)}finally{setSaving(false)}}
 async function approve(){setWarning('');try{const filtered=questions.filter(q=>q.text.trim());if(!filtered.length){setWarning('Add at least one question before approving.');return}if(dirty){const r=await api.patch(`/deals/${deal._id}/interview`,{questions:filtered});setDeal(r.deal);setDirty(false)}const result=await api.post(`/deals/${deal._id}/interview/approve`);updateFrom(result);setQuestions(fromDeal(result.deal))}catch(e){setWarning(e.message)}}
 async function makeLink(){setWarning('');try{if(dirty){setWarning('Save your edits and approve the interview first.');return}const r=await api.post(`/deals/${deal._id}/interview/invite`);setInvite(r.sellerUrl);updateFrom(r)}catch(e){setWarning(e.message)}}
 async function importDoc(e){const file=e.target.files?.[0];if(!file)return;setImporting(true);try{const r=await uploadFile(`/deals/${deal._id}/interview/import`,file);updateFrom(r);setQuestions(fromDeal(r.deal));setDirty(false);setPageNo(1)}catch(e){setWarning(e.message)}finally{setImporting(false);e.target.value=''}}

 // ---- pages: every page is shown, stacked like Word's Print Layout -------------------------
 const pages=useMemo(()=>paginate(questions),[questions]);
 const sectionNo=useMemo(()=>sectionNumbers(questions),[questions]);
 const sections=useMemo(()=>sectionList(questions),[questions]);
 const total=pages.length,current=Math.min(pageNo,total);
 const active=activeSection&&sections.some(s=>s.name===activeSection)?activeSection:sections[0]?.name;
 // Like Word: only the document scrolls. The page and the section nearest the top of the document area are "current";
 // exactly one section is selected in the pane. A click or section action pins the selection until the user scrolls.
 const spy=()=>{const desk=deskRef.current;if(!desk)return;const top=desk.getBoundingClientRect().top;
  let page=1;desk.querySelectorAll('.doc-page[data-page]').forEach(el=>{if(el.getBoundingClientRect().top-top<=desk.clientHeight*0.4)page=Number(el.dataset.page)});setPageNo(page);
  if(pinned.current)return;let name=null;
  for(const el of desk.querySelectorAll('[data-section]')){if(el.getBoundingClientRect().top-top<=48)name=el.dataset.section;else{if(name===null)name=el.dataset.section;break}}
  if(name)setActiveSection(name)};
 useEffect(()=>{const desk=deskRef.current;if(!desk)return;let raf=0;const on=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(spy)};const unpin=e=>{if(e.type!=='pointerdown'||e.target===desk)pinned.current=false};const keys=e=>{if(['PageUp','PageDown','ArrowUp','ArrowDown','Home','End',' '].includes(e.key)&&!['TEXTAREA','INPUT'].includes(e.target?.tagName))pinned.current=false};
  ['wheel','touchmove','pointerdown'].forEach(t=>desk.addEventListener(t,unpin,{passive:true}));window.addEventListener('keydown',keys);desk.addEventListener('scroll',on,{passive:true});spy();return ()=>{['wheel','touchmove','pointerdown'].forEach(t=>desk.removeEventListener(t,unpin));window.removeEventListener('keydown',keys);desk.removeEventListener('scroll',on);cancelAnimationFrame(raf)}},[total,questions.length]);
 // Opening step 2 brings the whole editor (toolbar, pane, pages, status bar) into one screen.
 useEffect(()=>{const t=setTimeout(()=>{const f=frameRef.current;if(!f)return;const bar=document.querySelector('.topbar')?.offsetHeight||0;window.scrollTo({top:f.getBoundingClientRect().top+window.scrollY-bar-8,behavior:'smooth'})},300);return ()=>clearTimeout(t)},[deal._id]);
 const toDesk=(el,block='start')=>{const desk=deskRef.current;if(!el||!desk)return;const off=el.getBoundingClientRect().top-desk.getBoundingClientRect().top+desk.scrollTop;desk.scrollTo({top:block==='center'?off-desk.clientHeight/2+el.offsetHeight/2:off-8,behavior:'smooth'})};
 const select=name=>{pinned.current=true;setActiveSection(name)};
 // Scroll once the edited list has rendered, finding the target by section name or question number (never a stale index).
 useEffect(()=>{if(!pendingScroll)return;const desk=deskRef.current;if(!desk)return;
  const el=pendingScroll.question!=null?document.getElementById(`iv-q-${pendingScroll.question}`):desk.querySelector(`.doc-section-row[data-section="${CSS.escape(pendingScroll.section)}"]`);
  setPendingScroll(null);if(el)toDesk(el,pendingScroll.question!=null?'center':'start')},[pendingScroll,questions]);
 const turn=n=>{const p=Math.max(1,Math.min(total,n));setPageNo(p);toDesk(document.getElementById(`iv-page-${p}`))};
 const flash=index=>{setHighlight(index);setTimeout(()=>setHighlight(h=>h===index?null:h),2200)};
 const showQuestion=(index,section)=>{flash(index);const name=section||questions[index]?.section;if(name)select(name||'Questions');setPendingScroll({question:index})};
 const showSection=name=>{select(name);setPendingScroll({section:name})};
 useEffect(()=>{const onKey=e=>{const tag=e.target?.tagName;if(tag==='TEXTAREA'||tag==='INPUT')return;if(e.key==='PageDown'){e.preventDefault();turn(current+1)}if(e.key==='PageUp'){e.preventDefault();turn(current-1)}};window.addEventListener('keydown',onKey);return ()=>window.removeEventListener('keydown',onKey)},[current,total]);
 const matches=useMemo(()=>{const q=query.trim().toLowerCase();if(q.length<2)return [];return questions.map((x,i)=>({i,text:x.text,section:x.section||''})).filter(x=>x.text.toLowerCase().includes(q)||x.section.toLowerCase().includes(q)).slice(0,40)},[query,questions]);

 // ---- edits on the flat list ------------------------------------------------------------
 const update=(i,patch)=>setEdit(v=>v.map((x,j)=>j===i?{...x,...patch}:x));
 const remove=i=>setEdit(v=>v.filter((_,j)=>j!==i));
 // Moving past the edge of a section moves the question into the neighbouring section.
 const move=(i,dir)=>setEdit(v=>{const j=i+dir;if(j<0||j>=v.length)return v;const x=[...v];if(x[j].section!==x[i].section){x[i]={...x[i],section:x[j].section};return x}[x[i],x[j]]=[x[j],x[i]];return x});
 const addTo=(section,afterIndex,kind='question')=>{setEdit(v=>{const x=[...v];x.splice(afterIndex+1,0,{text:'',answer:'',section,required:kind!=='note',kind,columns:kind==='table'?['Item','Details']:[],allowNa:true,confirmed:false});return x});setNewIndex(afterIndex+1)};
 // Alt+Up / Alt+Down moves the question being edited, and keeps the cursor in it (prototype keyboard reorder).
 const moveKey=(e,i)=>{if(!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const dir=e.key==='ArrowUp'?-1:1,j=i+dir;if(j<0||j>=questions.length)return;const sameSection=questions[j].section===questions[i].section;move(i,dir);const target=sameSection?j:i;setTimeout(()=>document.querySelector(`#iv-q-${target} textarea`)?.focus(),0)};
 // Section management (Word's Navigation pane): each action rewrites the flat list and autosaves.
 const renameSection=(from,to)=>{to=to.trim();setRenaming(null);if(!to||to===from)return;select(to);if(questions.some(q=>q.section===to)&&!window.confirm(`A section called "${to}" already exists. Merge "${from}" into it?`))return;setEdit(v=>v.map(x=>x.section===from?{...x,section:to}:x))};
 const shiftSection=(name,dir)=>{setEdit(v=>moveSection(v,name,dir));showSection(name)};
 const addQuestionTo=name=>{const [next,at]=addToSection(questions,name);setEdit(()=>next);setNewIndex(at);showQuestion(at,name)};
 const addSectionAfter=name=>{const title=uniqueSectionName(questions);const [next,at]=insertSection(questions,name,title);setEdit(()=>next);setNewIndex(null);setRenaming({name:title,where:'page'});showQuestion(at,title)};
 const deleteSection=name=>{const n=questions.filter(q=>(q.section||'Questions')===name).length;if(!window.confirm(`Delete the section "${name}" and its ${n} question${n===1?'':'s'}?`))return;const at=sections.findIndex(s=>s.name===name);const next=sections[at-1]||sections[at+1];setEdit(v=>removeSection(v,name));if(next)showSection(next.name)};
 const addAtEnd=()=>{const name=sections.length?sections[sections.length-1].name:'General Information';if(!sections.length){const [next,at]=insertSection(questions,null,name);setEdit(()=>next);setNewIndex(at);return}addQuestionTo(name)};
 const sectionTools=(name,number,where)=><span className="doc-section-tools">
  <button title="Rename section" onClick={()=>setRenaming({name,where})}><Pencil size={12}/></button>
  <button title="Move section up" disabled={number<=1} onClick={()=>shiftSection(name,-1)}><ArrowUp size={12}/></button>
  <button title="Move section down" disabled={number>=sections.length} onClick={()=>shiftSection(name,1)}><ArrowDown size={12}/></button>
  <button title="Add question to this section" onClick={()=>addQuestionTo(name)}><Plus size={12}/></button>
  <button title="Add a new section after this one" onClick={()=>addSectionAfter(name)}><ListPlus size={12}/></button>
  <button title="Delete section" className="danger" onClick={()=>deleteSection(name)}><Trash2 size={12}/></button>
 </span>;

 const questionsWithText=questions.filter(q=>q.text?.trim()).length;
 const status=deal.interview?.status;
 return <div className="interview-stack"><div className="panel doc-panel">
  <div className="panel-heading"><div><span className="eyebrow">STEP 2</span><h3>Edit, Save & Send Seller Interview</h3><small>All pages, like Word. Manage sections from the left pane or the section headings. Every change is saved automatically.</small></div><StatePill tone={status==='approved'?'good':'amber'}>{status}</StatePill></div>
  {warning&&<Notice tone="error" onClose={()=>setWarning('')}>{warning}</Notice>}
  {submitted&&<div className="notice info readonly-bar"><Lock size={15}/><span><b>Submitted by the seller — read-only.</b> To ask the seller for more information, add follow-up questions below. The interview then reopens for editing, approval and re-sending.</span></div>}
  {submitted&&<FollowupPanel deal={deal} setDeal={setDeal}/>}
  {showVersions&&<VersionHistory deal={deal} submitted={submitted} dirty={dirty} onRestored={r=>{updateFrom(r);setQuestions(fromDeal(r.deal));setDirty(false);editing.current=false}} onClose={()=>setShowVersions(false)}/>}

  <div className="doc-frame" ref={frameRef}>
   <div className="doc-toolbar">
    <div><strong>Seller Interview.docx</strong><small>Version {deal.interview?.version} · {questionsWithText} questions · {saving?'Saving…':dirty?'Unsaved edits':`Saved ${dateTime(savedAt||deal.updatedAt)}`}</small></div>
    <div className="tool-actions">
     <details className="more-menu" onClick={e=>{if(e.target.closest('.more-menu-list button'))e.currentTarget.open=false}}><summary className="btn outline">More <ChevronDown size={14}/></summary><div className="more-menu-list">
      <button type="button" onClick={()=>setShowVersions(v=>!v)}><History size={15}/> Version history</button>
      <button type="button" onClick={()=>downloadFile(`/deals/${deal._id}/interview.docx`,'Seller_Interview.docx')}><FileDown size={15}/> Download Word</button>
      {!submitted&&<label className="filebtn"><Upload size={14}/> {importing?'Importing…':'Import Word'}<input type="file" hidden accept=".docx" onChange={e=>{e.currentTarget.closest('details').open=false;importDoc(e)}}/></label>}
     </div></details>
     {!submitted&&<><Button kind="outline" onClick={saveQuestions} disabled={saving}><Check size={15}/> Save</Button>
     <Button onClick={approve} disabled={saving||questionsWithText===0}><CheckCircle2 size={16}/> Approve</Button></>}
    </div>
   </div>

   <div className="doc-body">
    <aside className="doc-nav" aria-label="Navigation">
     <label className="doc-search"><Search size={14}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search questions…" aria-label="Search questions"/></label>
     {query.trim().length>=2?<div className="doc-results">
      <small>{matches.length?`${matches.length} found`:'No matching questions'}</small>
      {matches.map(m=><button key={m.i} onClick={()=>showQuestion(m.i)}><b>Q{m.i+1} · p.{pageOfQuestion(pages,m.i)}</b><span>{m.text}</span></button>)}
     </div>:<>
      <div className="doc-nav-tabs" role="tablist"><button role="tab" aria-selected={navTab==='sections'} className={navTab==='sections'?'on':''} onClick={()=>setNavTab('sections')}>Sections</button><button role="tab" aria-selected={navTab==='pages'} className={navTab==='pages'?'on':''} onClick={()=>setNavTab('pages')}>Pages</button></div>
      {navTab==='pages'?<div className="doc-pages">
       {pages.map(p=><button key={p.number} className={p.number===current?'current':''} onClick={()=>turn(p.number)}><b>Page {p.number}</b><span>{sectionsOnPage(p).join(', ')||'Document header'}</span></button>)}
      </div>:<div className="doc-sections">
       {sections.map(s=>{return <div key={s.name} className={'doc-section-item'+(s.name===active?' current':'')} aria-current={s.name===active?'true':undefined}>
        {renaming?.name===s.name&&renaming.where==='pane'?<input autoFocus defaultValue={s.name} aria-label="Section name" onBlur={e=>renameSection(s.name,e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.target.blur();if(e.key==='Escape')setRenaming(null)}}/>
         :<button className="doc-section-link" onClick={()=>showSection(s.name)} onDoubleClick={()=>!submitted&&setRenaming({name:s.name,where:'pane'})} title="Click to go to the section · double-click to rename"><b>{s.number}. {s.name}</b><span>{s.count} question{s.count===1?'':'s'} · p.{pageOfQuestion(pages,s.firstIndex)}</span></button>}
        {!submitted&&sectionTools(s.name,s.number,'pane')}
       </div>})}
       {!submitted&&<button className="doc-add-section" onClick={()=>addSectionAfter(sections.length?sections[sections.length-1].name:null)}><ListPlus size={13}/> Add section</button>}
      </div>}
     </>}
    </aside>

    <fieldset className="doc-lock" disabled={submitted}><div className="doc-desk" ref={deskRef}>
     {pages.map(page=><div className="doc-page" id={`iv-page-${page.number}`} data-page={page.number} key={page.number}>
      {page.number===1&&<div className="doc-header">
       <div className="word-letterhead"><span>{deal.brand}</span><span>INTERNAL · BROKER REVIEW</span></div>
       <h1>Seller Interview</h1><h3>{deal.companyName}</h3>
       <p className="word-company-sub">{deal.businessType} · {deal.website||'No website provided'}</p>
       <div className="word-editor-note">Prefilled answers are suggestions: the seller must confirm each one, or mark it Not Applicable.</div>
      </div>}
      {questions.length===0?<div className="blank-document">No questions yet. Add a section or import a Word file.</div>:<div className="doc-table">
       <div className="doc-table-head"><span>Question / Diligence Topic</span><span>Seller Response</span></div>
       {page.blocks.map((block,b)=><React.Fragment key={b}>
        <div className={'doc-section-row'+(block.section===active?' active':'')} data-section={block.section} id={block.continued?undefined:`iv-s-${block.indexes[0]}`}>{renaming?.name===block.section&&renaming.where==='page'&&!block.continued
         ?<input autoFocus defaultValue={block.section} aria-label="Section name" onBlur={e=>renameSection(block.section,e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.target.blur();if(e.key==='Escape')setRenaming(null)}}/>
         :<><button title="Rename section" onClick={()=>!block.continued&&setRenaming({name:block.section,where:'page'})}>{sectionNo[block.section]}. {block.section}{block.continued&&<em> (continued)</em>}</button>{!block.continued&&sectionTools(block.section,sectionNo[block.section],'page')}</>}</div>
        {block.indexes.map(i=>{const q=questions[i],kind=q.kind||'question';return <div id={`iv-q-${i}`} data-section={q.section||'Questions'} onFocus={()=>select(q.section||'Questions')} onKeyDown={e=>moveKey(e,i)} className={'doc-row'+(highlight===i?' highlight':'')+(q.required===false?' optional':'')+(kind==='note'?' note-row':'')} key={q._id||`new-${i}`}>
         <div className="doc-cell">
          <span className="doc-num">{kind==='note'?<StickyNote size={13}/>:i+1}</span>
          <CellText label={`${kind==='note'?'Note':'Question'} ${i+1}`} value={q.text} placeholder={kind==='note'?'Guidance for the seller…':'Type the question…'} autoFocus={newIndex===i} onChange={v=>update(i,{text:v})}/>
          {kind==='note'?<span className="doc-tag">note</span>:q.required===false&&<span className="doc-tag">optional</span>}
          {kind==='table'&&<span className="doc-tag">table</span>}
          {kind==='question'&&q.allowNa===false&&<span className="doc-tag strict">N/A not allowed</span>}
         </div>
         <div className="doc-cell">
          {kind==='note'?<p className="note-hint">Shown to the seller as guidance; nothing to answer.</p>
           :kind==='table'?<label className="table-cols"><span>Columns (comma-separated)</span><input value={(q.columns||[]).join(', ')} onChange={e=>update(i,{columns:e.target.value.split(',').map(s=>s.trimStart()).slice(0,8)})} aria-label={`Table columns ${i+1}`}/><small>The seller adds rows under these headings.</small></label>
           :<CellText label={`Prefilled answer ${i+1}`} value={q.answer||''} placeholder="Left blank for the seller" onChange={v=>update(i,{answer:v,confirmed:false})}/>}
          <div className="doc-row-tools">
           <button title="Move up (Alt+↑)" disabled={i===0} onClick={()=>move(i,-1)}><ArrowUp size={13}/></button>
           <button title="Move down (Alt+↓)" disabled={i===questions.length-1} onClick={()=>move(i,1)}><ArrowDown size={13}/></button>
           {kind!=='note'&&<button title={q.required===false?'Make required':'Make optional'} className={q.required===false?'':'on'} onClick={()=>update(i,{required:q.required===false})}><Asterisk size={13}/></button>}
           {kind==='question'&&<button title={q.allowNa===false?'Allow the seller to answer Not applicable':'Do not allow Not applicable'} className={q.allowNa===false?'on':''} onClick={()=>update(i,{allowNa:q.allowNa===false})}><Ban size={13}/></button>}
           {kind==='question'&&q.answer?.trim()&&<button title={q.confirmed?'Confirmed by broker · click to undo':'Confirm this answer (checked with the seller)'} className={q.confirmed?'on':''} onClick={()=>update(i,{confirmed:!q.confirmed})}><BadgeCheck size={13}/></button>}
           <button title="Delete" onClick={()=>remove(i)}><Trash2 size={13}/></button>
          </div>
         </div>
        </div>})}
        {(b===page.blocks.length-1||page.blocks[b+1]?.section!==block.section)&&<div className="doc-add-row"><button className="doc-add" onClick={()=>addTo(block.section,block.indexes[block.indexes.length-1])}><Plus size={13}/> Add question to {block.section}</button><button className="doc-add" onClick={()=>addTo(block.section,block.indexes[block.indexes.length-1],'note')}><StickyNote size={13}/> Add note</button><button className="doc-add" onClick={()=>addTo(block.section,block.indexes[block.indexes.length-1],'table')}><Table2 size={13}/> Add table</button></div>}
       </React.Fragment>)}
      </div>}
      <div className="doc-page-footer"><span>{deal.brand} · Seller Interview · {deal.companyName}</span><span>Page {page.number} of {total}</span></div>
     </div>)}
    </div></fieldset>
   </div>

   <div className="doc-statusbar">
    <div className="doc-pager">
     <button onClick={()=>turn(current-1)} disabled={current<=1} aria-label="Previous page"><ChevronLeft size={16}/></button>
     <span>Page <b>{current}</b> of {total} · {sections.length} sections</span>
     <button onClick={()=>turn(current+1)} disabled={current>=total} aria-label="Next page"><ChevronRight size={16}/></button>
    </div>
    <form className="doc-goto" onSubmit={e=>{e.preventDefault();const n=parseInt(goto,10);if(n>=1&&n<=questions.length)showQuestion(n-1);setGoto('')}}>
     <input value={goto} onChange={e=>setGoto(e.target.value.replace(/\D/g,''))} placeholder="Go to question #" aria-label="Go to question number"/>
    </form>
    {!submitted&&<Button kind="outline" onClick={addAtEnd}><Plus size={15}/> Add question at end</Button>}
   </div>
  </div>

  <div className="send-panel">
   <div><span className="eyebrow">SELLER HANDOFF</span><h3>Send interview to the seller</h3><p>Creates a secure seller link and emails it to the seller. The interview must be approved first.</p><small>Seller: {deal.sellerName} · {deal.sellerEmail}</small></div>
   <Button onClick={makeLink} disabled={!['approved','sent','in_progress'].includes(status)||dirty}><Send size={16}/> {inviteButton(deal.interview?.invite)}</Button>
   {deal.interview?.sentAt&&<span className="sent-ok"><CheckCircle2 size={16}/> Sent ✓ {dateTime(deal.interview.sentAt)}</span>}
  </div>
  <InviteLadder invite={deal.interview?.invite}/>
  {invite&&<div className="link-box"><div><b>Secure seller link created and emailed to {deal.sellerEmail}</b><input readOnly value={invite}/><small>Expires after 14 days. Creating a new link invalidates the previous one.</small></div><Button kind="outline" onClick={()=>navigator.clipboard?.writeText(invite)}><Copy size={16}/> Copy link</Button><a href={invite} target="_blank" rel="noreferrer" className="btn outline">Open seller preview</a></div>}
  <div className="page-bottom"><span>{questionsWithText} questions · {total} pages · the seller answers them in the browser</span><Button kind="outline" onClick={()=>go(3)}>REVIEW CIM <ChevronRight size={16}/></Button></div>
 </div>
 {deal.interview?.suggestions?.length>0&&<SellerSuggestions deal={deal} updateFrom={updateFrom} setWarning={setWarning}/>}</div>;
}

// Seller invitation states (prototype G1.6.2 inviteState). Failed and Re-send required are side states shown in red.
function inviteButton(invite){const s=invite?.state;return s==='failed'?'RETRY SENDING':s==='resend_required'?'RE-SEND TO NEW ADDRESS':invite?.sentAt?'RESEND INTERVIEW':'SEND INTERVIEW TO SELLER'}
function InviteLadder({invite}){if(!invite)return null;const flow=invite.flow||[];const side=['failed','resend_required'].includes(invite.state);const at=flow.findIndex(f=>f.state===invite.state);
 return <div className="invite-ladder" data-testid="invite-ladder"><ol>{flow.map((f,i)=><li key={f.state} className={!side&&i<at?'done':!side&&i===at?'current':''}><span className="n">{!side&&i<=at?'✓':i+1}</span>{f.label}</li>)}</ol>{side&&<div className="invite-side"><StatePill tone="error">{invite.label}</StatePill> <small>{invite.reason}</small></div>}{!side&&invite.reason&&<small className="muted">{invite.reason}</small>}</div>}

function SellerSuggestions({deal,updateFrom,setWarning}){return <div className="panel form-panel"><div className="panel-heading"><h3>Seller-proposed additional questions</h3></div>{deal.interview.suggestions.map(s=><div className="suggestion" key={s._id}><div><b>{s.text}</b><p>{s.answer||'No suggested answer'}</p><small>Status: {s.status}</small></div>{s.status==='pending'&&<div className="tool-actions">{['approved','declined'].map(decision=><Button key={decision} kind="outline" onClick={async()=>{try{const r=await api.post(`/deals/${deal._id}/suggestions/${s._id}/review`,{decision});updateFrom(r)}catch(e){setWarning(e.message)}}}>{decision}</Button>)}</div>}</div>)}</div>}

// Version history: every save, approval, submission, correction and restore is a numbered snapshot. Viewing is
// read-only; restoring makes the chosen snapshot current again as a new version (nothing is deleted).
function VersionHistory({deal,submitted,dirty,onRestored,onClose}){const [data,setData]=useState(null),[view,setView]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(null);
 useEffect(()=>{api.get(`/deals/${deal._id}/interview/versions`).then(setData).catch(e=>setError(e.message))},[deal._id,deal.interview?.version]);
 const open=async n=>{setError('');try{setView(await api.get(`/deals/${deal._id}/interview/versions/${n}`))}catch(e){setError(e.message)}};
 const restore=async n=>{if(dirty){setError('Save or discard your current edits before restoring.');return}const note='';if(!window.confirm(`Restore version ${n}? The current questions are kept in the history.`))return;
  setBusy(n);setError('');try{onRestored(await api.post(`/deals/${deal._id}/interview/versions/${n}/restore`,{note}));setView(null)}catch(e){setError(e.message)}finally{setBusy(null)}};
 return <div className="version-panel"><div className="panel-heading"><div><span className="eyebrow">VERSION HISTORY</span><h3>Seller Interview versions</h3></div><Button kind="outline" onClick={onClose}><X size={15}/> Close</Button></div>
  {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
  {!data?<p className="muted">Loading…</p>:<table className="mini-table"><thead><tr><th>Version</th><th>Status</th><th>Questions</th><th>Saved</th><th>Note</th><th/></tr></thead><tbody>{data.versions.map(v=><tr key={v.number} className={v.number===data.current?'current':''}><td><b>v{v.number}</b>{v.number===data.current&&<small> · current</small>}</td><td>{v.status}</td><td>{v.questions}</td><td>{dateTime(v.createdAt)}</td><td>{v.note||'—'}</td><td className="row-actions"><Button kind="ghost" onClick={()=>open(v.number)}><Eye size={14}/> View</Button>{!submitted&&v.number!==data.current&&<Button kind="outline" loading={busy===v.number} onClick={()=>restore(v.number)}><RotateCcw size={14}/> Restore</Button>}</td></tr>)}</tbody></table>}
  {view&&<div className="version-view"><div className="panel-heading"><div><span className="eyebrow">READ-ONLY · VERSION {view.number}</span><h3>{view.note||`Status: ${view.status}`}</h3></div><Button kind="outline" onClick={()=>setView(null)}><X size={15}/> Close</Button></div>
   <table className="mini-table"><thead><tr><th>#</th><th>Section</th><th>Question</th><th>Answer</th></tr></thead><tbody>{view.questions.map((q,i)=><tr key={i}><td>{i+1}</td><td>{q.section}</td><td>{q.kind==='note'?<em>Note: {q.text}</em>:q.text}</td><td>{q.state==='not_applicable'?`N/A${q.naReason?` — ${q.naReason}`:''}`:q.answer||<span className="muted">—</span>}</td></tr>)}</tbody></table></div>}</div>}
