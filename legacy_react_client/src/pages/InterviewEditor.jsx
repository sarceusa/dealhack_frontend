import React,{useEffect,useMemo,useState,useRef} from 'react';
import {shortNote,editorialStatus} from '../lib/notes.js';
import {ChevronDown,FileDown,Upload,Plus,ArrowUp,ArrowDown,Trash2,Send,Copy,Check,CheckCircle2,ChevronRight,ChevronLeft,Search,Asterisk,Pencil,ListPlus,StickyNote,Table2,Ban,BadgeCheck,History,Eye,RotateCcw,X,Lock,LoaderCircle,Sparkles,AlertTriangle,ImagePlus,Image as ImageIcon,ChartColumn,CircleHelp,Heading1,UserRound,FileText,Ellipsis,BetweenHorizontalEnd,BetweenVerticalEnd,Rows3,Columns3,ClipboardCheck} from 'lucide-react';
import {api,uploadFile,downloadFile,dateTime,sendOnExit} from '../lib/api.js';
import {useUnsavedGuard} from '../lib/save.js';
import {exitBody} from '../lib/exitSave.js';
import {Button,Notice,StatePill} from '../components/UI.jsx';
import FollowupPanel from '../components/FollowupPanel.jsx';
import Modal from '../components/Modal.jsx';
import {StepTrack} from '../components/StepKit.jsx';
import {TitleBlock,RunningFooter,SectionHeading,TableHead,Caption,DataTable,captionLabel,SUGGESTED_LABEL,workbookStyle,useFitHeight} from '../components/Workbook.jsx';
import {paginate,pageOfQuestion,sectionsOnPage,sectionNumbers,sectionList,moveSection,insertSection,removeSection,addToSection,uniqueSectionName,questionNumbers,workbookPages,findQuestion,wordPage,wordRowUnits,rowKey,holdRows,pictureInches,blockRuns,TEXT_WIDTH} from '../lib/interviewPages.js';
import {editorRow,mergeSaved,knownRows,saveBody,withKeys,adoptKeys} from '../lib/interviewSync.js';
import {isAnswerable,isTabular,needsText} from '../lib/blockKinds.js';
import {CHART_TYPES,CHART_LABELS,chartTypeOf} from '../lib/chartData.js';
import {tableText,MAX_COLUMNS} from '../lib/tableData.js';
import ChartView from '../components/ChartView.jsx';
import DataGrid from '../components/DataGrid.jsx';
import AiEditBox from '../components/AiEditBox.jsx';
import {applyOperations} from '../lib/interviewAiEdit.js';
import {sendAlert, sendButton} from '../lib/invite.js';
import Avatar from '../components/Avatar.jsx';
import {tally} from '../lib/interviewTally.js';

// A new table or chart starts with these headings (a chart: categories, then a series of numbers).
const NEW_COLUMNS={table:['Item','Details'],chart:['Year','Revenue']};

// A stale save, including a seller-submitted interview, is a permanent conflict until
// the broker explicitly reloads. Do not retry the same rejected PATCH indefinitely.
function interviewWriteConflict(error) {
 const code=Number(error?.status??error?.response?.status??error?.statusCode);
 return code===409||/seller already submitted|interview.*no longer be edited|conflict/i.test(error?.message||'');
}


// Rows carry the server's rowVersion, so a save from this copy never undoes an answer the seller gave meanwhile.
function fromDeal(deal){return (deal.interview?.questions||[]).map(editorRow)}

// As in the Word file: an answer the seller has not confirmed and did not write is printed under SUGGESTED_LABEL.
const isSuggestion=q=>(q.kind||'question')==='question'&&!!q.answer?.trim()&&!q.confirmed&&!q.source?.startsWith('Seller');
// Where a suggestion came from (server prefill_source), shown when the row is pointed at. Cleared once the broker edits it.
function sourceHint(q){const s=q.source||'';return s.startsWith('AI draft')?'AI draft':s.startsWith('From intake')||s.startsWith('Broker intake')?'From intake':s.startsWith('Restored')?s:'Written by the broker'}
// Until the server sends the workbook design (it deploys separately), the pages use the deal's own details.
const NO_INTROS=Object.freeze({}),NO_STEPS=Object.freeze([]),NO_HELD=new Map();// shared empty values (never changed), so the page layout memo holds across renders
const fallbackBook=deal=>({mark:deal.brand,primary:'#1F4E79',onPrimary:'#FFFFFF',company:deal.companyName,subtitle:deal.businessType||'',details:[],steps:NO_STEPS,note:'',version:deal.interview?.version,intros:NO_INTROS});

// The AI step after a deal is created or the interview regenerated: research (company website and industry),
// company- and industry-specific questions, and suggested answers.
function AiStatus({ai,status,onRetry,retrying}){
 if(!ai||ai.state==='off'||!['generated','edited'].includes(status))return null;
 if(ai.state==='queued'||ai.state==='running'){
  // Runs in the background: the workbook and ribbon are hidden (doc-frame.ai-busy) and only this card shows, so the
  // broker never watches answers appear one by one. The page updates by itself when the job finishes.
  const step=ai.step==='research'?'researching the company website and the industry'
   :ai.step==='tailoring'?'adding company- and industry-specific questions'
   :ai.step==='prefill'?`drafting suggested answers${ai.total?` (part ${Math.min(ai.done+1,ai.total)} of ${ai.total})`:''}`
   :'getting started';
  return <div className="ai-background" role="status"><LoaderCircle className="spinner" size={22}/><div><h3>Preparing the seller interview in the background</h3><p>DealHack is {step}. This usually takes a few minutes. You can leave this page: you'll get a notification when the interview is ready to review.</p></div></div>;
 }

 if(ai.state==='blocked'||ai.state==='failed')return <Notice tone="error" inline><b>AI suggestions stopped.</b> {shortNote(ai.message)}{ai.prefilled?` ${ai.prefilled} suggested answer${ai.prefilled===1?' was':'s were'} saved before it stopped.`:''}</Notice>;
 return null; // finished: the questions and suggested answers are in the interview; research is in Research & context
}

// A text box that grows with its content, like a Word table cell.
function CellText({value,onChange,placeholder,label,autoFocus}){
 const ref=useFitHeight(value);
 return <textarea ref={ref} rows={1} aria-label={label} placeholder={placeholder} value={value} autoFocus={autoFocus} onChange={e=>onChange(e.target.value)}/>
}

// A picture block's response cell (Replace and Remove picture are in the ribbon's Picture menu): the picture takes the share of the response column it has in the Word file (the
// column is 2.9" wide; a picture is at most 4" tall), so it scales with the page on screen.
// Pictures are .jpg or .png; the server turns them upright and removes location data before they are shown.
function PictureCell({dealId,image,caption,busy,onPick}){
 const input=useRef(null),size=image?.width&&image?.height?pictureInches(image):null;
 return <div className="wb-picture">
  {image?<img src={`/api/deals/${dealId}/files/${image._id}/view`} alt={caption||'Picture'} width={image.width||undefined} height={image.height||undefined} style={size?{width:`${(100*size.width/TEXT_WIDTH).toFixed(2)}%`}:undefined}/>
   :<p className="wb-picture-empty">No picture yet. Choose a .jpg or .png file.</p>}
  {(!image||busy)&&<span className="wb-picture-tools">
   <button type="button" className="plain-link" disabled={busy} onClick={()=>input.current?.click()}>{busy?'Uploading…':'Choose picture'}</button>
  </span>}
  <input ref={input} type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" hidden onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)onPick(file)}}/>
 </div>
}

export default function InterviewEditor({deal,setDeal,updateFrom,saveAction,busy,go}){
 const [uploadingAnswers,setUploadingAnswers]=useState(false);
 const [questions,setQuestions]=useState(()=>fromDeal(deal)),[dirty,setDirty]=useState(false),[saving,setSaving]=useState(false),[savedAt,setSavedAt]=useState(null),[invite,setInvite]=useState(''),[warning,setWarning]=useState(''),[info,setInfo]=useState(''),editing=useRef(false);
 const [saveConflict,setSaveConflict]=useState(false),saveConflictRef=useRef(false);
 // A user can copy the unsaved text before choosing to reload the server's version.
 const copyUnsaved=()=>navigator.clipboard?.writeText(questions.map((q,i)=>`${i+1}. ${q.text||''}\n${q.answer||''}`).join('\n\n'));
 async function pauseForConflict(e){
  saveConflictRef.current=true;
  setSaveConflict(true);
  setWarning('The server rejected this edit because the interview was already submitted or changed elsewhere. Autosave is paused. Copy any unsaved text before reloading.');
  try {const latest=await api.get(`/deals/${deal._id}`);if(latest?.deal)setDeal(latest.deal)}
  catch(refreshError){console.error('Could not refresh interview state:',refreshError)}
 }
 useEffect(()=>{saveConflictRef.current=false;setSaveConflict(false)},[deal._id]);
 const [pageNo,setPageNo]=useState(1),[query,setQuery]=useState(''),[highlight,setHighlight]=useState(null),[renaming,setRenaming]=useState(null),[newIndex,setNewIndex]=useState(null),[navTab,setNavTab]=useState('sections'),[activeSection,setActiveSection]=useState(null);
 const deskRef=useRef(null),frameRef=useRef(null),pinned=useRef(false),[pendingScroll,setPendingScroll]=useState(null);
 // Like Word's cursor: the row last clicked or typed in is selected; the ribbon's tools act on it and Insert adds after it.
 const [cur,setCur]=useState(null),[chartData,setChartData]=useState(null),grids=useRef(new Map());
 // The rows this page has seen on the server (id -> rowVersion): a save lists the ones no longer on the page as removed,
 // so a row added elsewhere meanwhile (seller, approved suggestion, AI) is never deleted by a save from this page.
 const known=useRef(knownRows(deal.interview?.questions));
 const load=d=>{known.current=knownRows(d.interview?.questions);setQuestions(qs=>adoptKeys(qs,fromDeal(d)))};
 useEffect(()=>{if(!dirty&&!saving&&!editing.current)load(deal)},[deal._id,deal.interview?.version]);
 // editSeq counts edits, so a save that finishes after newer edits does not mark them saved (or reload over them).
 const editSeq=useRef(0),locked=useRef(false);
 // Every row added on the page gets a key and a temporary id (withKeys), so the saved row is matched to it.
 const setEdit=updater=>{if(locked.current)return;editSeq.current++;setQuestions(qs=>withKeys(updater(qs)));setDirty(true);editing.current=true};
 // Autosave sends the rows that have text; a blank row (a question just added) stays on screen and is saved once typed.
 // After the seller submits, the interview is read-only: follow-up questions (panel below the read-only bar) reopen it for re-sending.
 const submitted=deal.interview?.status==='submitted',[showVersions,setShowVersions]=useState(false);
 // While the seller has the interview, Word import and version restore are off: they would replace the seller's answers.
 const withSeller=['sent','in_progress'].includes(deal.interview?.status);
 // While the AI step runs it writes into the interview, so the document is read-only (a stale save would undo it).
 const ai=deal.interview?.ai,aiBusy=ai?.state==='queued'||ai?.state==='running',[retrying,setRetrying]=useState(false);
 locked.current=submitted||aiBusy||saveConflict;
 const editorial=deal.interview?.editorial,reviewBusy=editorial?.state==='queued'||editorial?.state==='running';
 useEffect(()=>{if(!aiBusy&&!reviewBusy)return;const t=setInterval(()=>{api.get(`/deals/${deal._id}`).then(r=>setDeal(r.deal)).catch(()=>{})},4000);return()=>clearInterval(t)},[deal._id,aiBusy,reviewBusy]);
 // When the AI step ends, show what it saved, even if no new version was made; nothing can be edited while it runs,
 // so only an empty row added before it started is dropped.
 const wasBusy=useRef(aiBusy);
 useEffect(()=>{if(wasBusy.current&&!aiBusy){load(deal);setDirty(false);editing.current=false}wasBusy.current=aiBusy},[aiBusy,deal]);
 async function retryAi(){if(saveConflictRef.current)return;setWarning('');setRetrying(true);try{if(dirty)await persist();updateFrom(await api.post(`/deals/${deal._id}/interview/ai`))}catch(e){setWarning(e.message)}finally{setRetrying(false)}}
 async function persist(){const body=saveBody(questions,known.current);if(!dirty||saving||!body.questions.length||submitted||aiBusy||saveConflictRef.current)return;const blanks=body.questions.length!==questions.length;setSaving(true);const seq=editSeq.current,before=known.current;try{const r=await api.patch(`/deals/${deal._id}/interview`,body);const clean=editSeq.current===seq;if(clean){setDirty(false);editing.current=blanks}
  // New row versions and ids for every row (and the seller's answer or row where the server kept it), and the rows
  // added elsewhere meanwhile, keeping what was typed during the save.
  const saved=r.deal.interview?.questions;setQuestions(qs=>mergeSaved(qs,saved,{kept:r.keptAnswers,keptRows:r.keptRows,created:r.createdIds,known:before}));known.current=knownRows(saved);
  if(r.notice)setInfo(r.notice);setDeal(r.deal);setSavedAt(new Date());return r.deal}catch(e){if(interviewWriteConflict(e)){await pauseForConflict(e);return null}setWarning(e.message);throw e}finally{setSaving(false)}}
 useEffect(()=>{if(!dirty||submitted||saveConflict)return;const t=setTimeout(()=>{persist().catch(()=>{})},1400);return ()=>clearTimeout(t)},[dirty,questions,saving,submitted,saveConflict]);
 // Edits are never lost when the tab closes (A6): the browser asks before leaving with unsaved edits; when the page is
 // hidden (another tab, the window minimised or closed) they are saved at once; as the page goes away the last save is
 // sent with keepalive if it is small enough (exitBody; a larger one is left to the leave prompt). The same save may
 // then reach the server twice (an autosave on its way too): a new row is still saved once (its tmpId, server side).
 // Back from the browser's page cache after such a save, the page reloads to show what the server has.
 useUnsavedGuard(dirty&&(saveConflict||(!submitted&&!aiBusy)));
 const exit=useRef({});exit.current={persist,questions,dirty,blocked:submitted||aiBusy||saveConflict};
 useEffect(()=>{let flushed=false;
  const hidden=()=>{if(document.visibilityState==='hidden'&&exit.current.dirty&&!exit.current.blocked)exit.current.persist().catch(()=>{})};
  const leave=()=>{const {questions:rows,dirty:unsaved,blocked}=exit.current;if(!unsaved||blocked)return;
   const text=exitBody(saveBody(rows,known.current));if(text)flushed=sendOnExit(`/deals/${deal._id}/interview`,'PATCH',text)};
  const back=e=>{if(e.persisted&&flushed)window.location.reload()};
  document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',leave);window.addEventListener('pageshow',back);
  return()=>{document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',leave);window.removeEventListener('pageshow',back)}},[deal._id]);
 // Empty rows are left out of an explicit save until they have text.
 // Save and Approve keep only rows with text: a table or answered row without it is pointed out, not dropped.
 const askText=()=>{const i=questions.findIndex(needsText);if(i<0)return false;const q=questions[i],table=q.kind==='table';
  setWarning(`${table?'Table':'Question'} ${numbers[i]} needs its text before it can be saved: ${table?'type what the seller fills in':'type the question'}, or delete the row.`);showQuestion(i,q.section||'Questions');setCur(rowKey(q,i));return true};
 async function saveQuestions(){if(saveConflictRef.current)return;setWarning('');if(askText())return;const body=saveBody(questions,known.current);if(!body.questions.length&&questions.length){setWarning('Enter a question before saving, or remove the empty row.');return}if(submitted)return;setSaving(true);try{const r=await api.patch(`/deals/${deal._id}/interview`,body);if(r.notice)setInfo(r.notice);setDeal(r.deal);load(r.deal);setDirty(false);editing.current=false;setSavedAt(new Date())}catch(e){if(interviewWriteConflict(e))await pauseForConflict(e);else setWarning(e.message)}finally{setSaving(false)}}
 async function approve(){if(saveConflictRef.current)return;setWarning('');if(askText())return;try{const body=saveBody(questions,known.current);if(!body.questions.length){setWarning('Add at least one question before approving.');return}if(dirty){const r=await api.patch(`/deals/${deal._id}/interview`,body);if(r.notice)setInfo(r.notice);setDeal(r.deal);load(r.deal);setDirty(false)}const result=await api.post(`/deals/${deal._id}/interview/approve`);updateFrom(result);load(result.deal)}catch(e){if(interviewWriteConflict(e))await pauseForConflict(e);else setWarning(e.message)}}
 // The AI editing box: its ticked changes are applied to the page like the broker's own edits (and autosaved). It is
 // open in the right pane while the interview can be edited; the ribbon's Edit with AI button reopens it and puts the
 // cursor in it.
 const [aiEdit,setAiEdit]=useState(false);
 const openAi=()=>{setAiEdit(true);setTimeout(()=>frameRef.current?.querySelector('.ai-edit-box textarea')?.focus(),0)};
 // Version history opens in the right pane, under Edit with AI: bring it into view there.
 useEffect(()=>{if(!showVersions)return;const t=setTimeout(()=>frameRef.current?.querySelector('.doc-pane .version-panel')?.scrollIntoView({block:'nearest',behavior:'smooth'}),60);return ()=>clearTimeout(t)},[showVersions]);
 const flushEdits=async()=>{if(dirty)await persist()};
 const applyAiEdits=ops=>{if(!ops.length)return;setEdit(v=>applyOperations(v,ops));setInfo(`${ops.length} change${ops.length===1?'':'s'} from the AI applied. They save automatically.`)};
 // SEND INTERVIEW TO CLIENT: green "✓ SENT" only once the email provider accepted the email (lib/invite.js); while the
 // email waits for the provider the page checks every 4 s; a failed email is shown as an error.
 const send=sendButton(deal.interview?.invite);
 const sendProblem=sendAlert(deal.interview?.invite),[closedAlert,setClosedAlert]=useState('');
 useEffect(()=>{if(!send.polling)return;const t=setInterval(()=>{api.get(`/deals/${deal._id}`).then(r=>setDeal(r.deal)).catch(()=>{})},4000);return()=>clearInterval(t)},[deal._id,send.polling]);
 async function makeLink(again){if(saveConflictRef.current)return;setWarning('');try{if(dirty){setWarning('Save your edits and approve the interview first.');return}
  if(again&&!window.confirm(`Send a new link to ${deal.sellerEmail}? The earlier link stops working.`))return;
  const r=await api.post(`/deals/${deal._id}/interview/invite`);setInvite(r.sellerUrl);if(r.noticeTone==='error'){updateFrom({deal:r.deal});setClosedAlert('');if(!sendAlert(r.deal?.interview?.invite))setWarning(r.notice)}else updateFrom(r)}catch(e){setWarning(e.message)}}
 // One "Upload Word or PDF": before sending, a Word file brings back the questions and answers edited in Word; a PDF,
 // or any file once the seller has the interview, fills in the answers only, as the seller's (the server decides).
 async function uploadAnswers(e){if(saveConflictRef.current)return;const file=e.target.files?.[0];e.target.value='';if(!file)return;setUploadingAnswers(true);setWarning('');try{if(dirty)await persist();const r=await uploadFile(`/deals/${deal._id}/interview/import`,file);updateFrom(r);load(r.deal);setDirty(false);setPageNo(1)}catch(err){setWarning(err.message)}finally{setUploadingAnswers(false)}}

 // ---- pages: every page is shown, stacked like Word's Print Layout, in the Word file's design ----
 // Page 1 opens with the title block, then the sections (a heading, the question tables and the standalone blocks; questions numbered 1.1).
 const book=deal.interview?.workbook||fallbackBook(deal);
 // Question pages break where the Word file's do (wordPage), so "Page 3 of 12" means the same page in both. While the
 // broker is in the document, a row they enter keeps its size (holdRows): typing never moves it to the next page, which
 // would lose the cursor; the pages catch up when they leave the document (the desk's onBlur).
 const intros=book.intros,[held,setHeld]=useState(NO_HELD);
 const hold=(q,i)=>{const key=rowKey(q,i);if(!held.has(key))setHeld(h=>new Map(h).set(key,wordRowUnits(q)))};
 const layout=useMemo(()=>holdRows(wordPage(intros,book.steps),held),[intros,book.steps,held]);
 const pages=useMemo(()=>workbookPages(paginate(questions,layout)),[questions,layout]);
 const sectionNo=useMemo(()=>sectionNumbers(questions),[questions]);
 const sections=useMemo(()=>sectionList(questions),[questions]);
 const numbers=useMemo(()=>questionNumbers(questions),[questions]);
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
 // Opening step 2 brings the whole editor (title bar, ribbon, panes, pages, bottom bar) into one screen: nothing moves
 // when it already fits under the header; otherwise the page scrolls just enough to show it all (or, when the editor is
 // taller than the screen, to its top). On wide screens the page's scroller is the inset panel (.main-area), not the window.
 useEffect(()=>{const t=setTimeout(()=>{const f=frameRef.current;if(!f)return;const box=f.closest('.main-area'),own=!!box&&getComputedStyle(box).overflowY!=='visible';
  const bar=document.querySelector('.topbar')?.getBoundingClientRect().bottom||0,h=own?box.getBoundingClientRect().bottom:window.innerHeight,r=f.getBoundingClientRect();
  if(r.top>=bar&&r.bottom<=h)return;const by=r.height<=h-bar?Math.min(r.bottom-h+8,r.top-bar):r.top-bar-8;(own?box:window).scrollBy({top:by,behavior:'smooth'})},300);return ()=>clearTimeout(t)},[deal._id]);
 const toDesk=(el,block='start')=>{const desk=deskRef.current;if(!el||!desk)return;const off=el.getBoundingClientRect().top-desk.getBoundingClientRect().top+desk.scrollTop;desk.scrollTo({top:block==='center'?off-desk.clientHeight/2+el.offsetHeight/2:off-8,behavior:'smooth'})};
 const select=name=>{pinned.current=true;setActiveSection(name)};
 // Scroll once the edited list has rendered, finding the target by section name or question number (never a stale index).
 useEffect(()=>{if(!pendingScroll)return;const desk=deskRef.current;if(!desk)return;
  const el=pendingScroll.question!=null?document.getElementById(`iv-q-${pendingScroll.question}`):desk.querySelector(`[data-section-head="${CSS.escape(pendingScroll.section)}"]`);
  setPendingScroll(null);if(el)toDesk(el,pendingScroll.question!=null?'center':'start')},[pendingScroll,questions]);
 const turn=n=>{const p=Math.max(1,Math.min(total,n));setPageNo(p);toDesk(document.getElementById(`iv-page-${p}`))};
 const flash=index=>{setHighlight(index);setTimeout(()=>setHighlight(h=>h===index?null:h),2200)};
 const showQuestion=(index,section)=>{flash(index);const name=section||questions[index]?.section;if(name)select(name||'Questions');setPendingScroll({question:index})};
 const showSection=name=>{select(name);setPendingScroll({section:name})};
 useEffect(()=>{const onKey=e=>{const tag=e.target?.tagName;if(tag==='TEXTAREA'||tag==='INPUT')return;if(e.key==='PageDown'){e.preventDefault();turn(current+1)}if(e.key==='PageUp'){e.preventDefault();turn(current-1)}};window.addEventListener('keydown',onKey);return ()=>window.removeEventListener('keydown',onKey)},[current,total]);
 // One box searches and goes to: a question number (2.3, or 80 for the 80th row) goes to that question on Enter; any
 // other text (two letters or more) lists the questions and sections it is found in, Enter opening the first.
 const asNumber=/^\d+(\.\d+)?$/.test(query.trim()),goTarget=asNumber?findQuestion(numbers,query.trim()):-1;
 const matches=useMemo(()=>{const q=query.trim().toLowerCase();if(q.length<2||/^\d+(\.\d+)?$/.test(q))return [];return questions.map((x,i)=>({i,text:x.text,section:x.section||''})).filter(x=>x.text.toLowerCase().includes(q)||x.section.toLowerCase().includes(q)).slice(0,40)},[query,questions]);

 // ---- edits on the flat list ------------------------------------------------------------
 const update=(i,patch)=>setEdit(v=>v.map((x,j)=>j===i?{...x,...patch}:x));
 const remove=i=>setEdit(v=>v.filter((_,j)=>j!==i));
 // Moving past the edge of a section moves the question into the neighbouring section.
 const move=(i,dir)=>setEdit(v=>{const j=i+dir;if(j<0||j>=v.length)return v;const x=[...v];if(x[j].section!==x[i].section){x[i]={...x[i],section:x[j].section};return x}[x[i],x[j]]=[x[j],x[i]];return x});
 const addTo=(section,afterIndex,kind='question')=>{setEdit(v=>{const x=[...v];x.splice(afterIndex+1,0,{text:'',answer:'',section,required:isAnswerable(kind),kind,columns:NEW_COLUMNS[kind]||[],allowNa:true,confirmed:false,image:null,attachmentId:null,chartType:kind==='chart'?'bar':null});return x});setNewIndex(afterIndex+1)};
 // A picture is uploaded to the deal's images first (the same picture twice is one file), then placed on its row by
 // row key, since rows may move while it uploads; the row autosaves with it.
 // The row's held height (holdRows) is released, so the pages take the picture's size at once.
 const [uploading,setUploading]=useState(null);
 const setPicture=(key,image)=>{setHeld(h=>{if(!h.has(key))return h;const next=new Map(h);next.delete(key);return next});setEdit(v=>v.map((x,j)=>rowKey(x,j)===key?{...x,image,attachmentId:image?._id||null}:x))};
 async function pickPicture(key,file){setWarning('');setUploading(key);try{const r=await uploadFile(`/deals/${deal._id}/files`,file,'image');
  if(!r.picture)throw new Error('That picture could not be read. Choose a .jpg or .png file.');
  setPicture(key,r.picture);if(r.notice)setInfo(r.notice);setDeal(r.deal)}
  catch(e){setWarning(e.message)}finally{setUploading(null)}}
 // Alt+Up / Alt+Down moves the question being edited, and keeps the cursor in it (prototype keyboard reorder).
 const moveKey=(e,i)=>{if(!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const dir=e.key==='ArrowUp'?-1:1,j=i+dir;if(j<0||j>=questions.length)return;const sameSection=questions[j].section===questions[i].section;move(i,dir);const target=sameSection?j:i;setTimeout(()=>document.querySelector(`#iv-q-${target} textarea`)?.focus(),0)};
 // Section management (Word's Navigation pane): each action rewrites the flat list and autosaves.
 const renameSection=(from,to)=>{to=to.trim();setRenaming(null);if(!to||to===from)return;select(to);if(questions.some(q=>q.section===to)&&!window.confirm(`A section called "${to}" already exists. Merge "${from}" into it?`))return;setEdit(v=>v.map(x=>x.section===from?{...x,section:to}:x))};
 const shiftSection=(name,dir)=>{setEdit(v=>moveSection(v,name,dir));showSection(name)};
 const addQuestionTo=name=>{const [next,at]=addToSection(questions,name);setEdit(()=>next);setNewIndex(at);showQuestion(at,name)};
 const addSectionAfter=name=>{const title=uniqueSectionName(questions);const [next,at]=insertSection(questions,name,title);setEdit(()=>next);setNewIndex(null);setRenaming({name:title,where:'page'});showQuestion(at,title)};
 const deleteSection=name=>{const n=questions.filter(q=>(q.section||'Questions')===name).length;if(!window.confirm(`Delete the section "${name}" and its ${n} question${n===1?'':'s'}?`))return;const at=sections.findIndex(s=>s.name===name);const next=sections[at-1]||sections[at+1];setEdit(v=>removeSection(v,name));if(next)showSection(next.name)};
 const addAtEnd=()=>{const name=sections.length?sections[sections.length-1].name:'General Information';if(!sections.length){const [next,at]=insertSection(questions,null,name);setEdit(()=>next);setNewIndex(at);return}addQuestionTo(name)};
 // Section actions live in the Sections list (Word's Navigation pane), behind one "…" button per section; on the page a
 // heading is renamed by clicking it.
 const sectionMenu=(name,number)=><details className="sec-menu" onClick={e=>{if(e.target.closest('.sec-menu-pop button'))e.currentTarget.open=false}}>
  <summary title="Section actions" aria-label={`Actions for ${name}`}><Ellipsis size={14}/></summary>
  <div className="sec-menu-pop" role="menu" aria-label={name}>
   <button type="button" role="menuitem" onClick={()=>setRenaming({name,where:'pane'})}><Pencil size={13}/>Rename section</button>
   <button type="button" role="menuitem" disabled={number<=1} onClick={()=>shiftSection(name,-1)}><ArrowUp size={13}/>Move section up</button>
   <button type="button" role="menuitem" disabled={number>=sections.length} onClick={()=>shiftSection(name,1)}><ArrowDown size={13}/>Move section down</button>
   <button type="button" role="menuitem" onClick={()=>addQuestionTo(name)}><Plus size={13}/>Add question to this section</button>
   <button type="button" role="menuitem" onClick={()=>addSectionAfter(name)}><ListPlus size={13}/>Add a new section after this one</button>
   <button type="button" role="menuitem" className="danger" onClick={()=>deleteSection(name)}><Trash2 size={13}/>Delete section</button>
  </div></details>;

 const questionsWithText=questions.filter(q=>q.text?.trim()).length;
 const status=deal.interview?.status;
 // Answer counts for the section list and the legend (lib/interviewTally.js: the server's rule for a complete answer).
 const counts=useMemo(()=>tally(questions),[questions]);
 const sectionState=c=>!c?.count?'none':c.confirmed===c.count?'done':c.confirmed+c.suggested>0?'part':'none';
 // The selected row (cur): the ribbon's Question group and, for a table, chart or picture, its own group act on it.
 const curIndex=cur==null?-1:questions.findIndex((q,i)=>rowKey(q,i)===cur),cq=curIndex>=0?questions[curIndex]:null,ckind=cq?.kind||'question';
 const rowName=!cq?'':ckind==='note'?'Note':ckind==='image'?'Picture':ckind==='table'?`Table ${numbers[curIndex]}`:ckind==='chart'?`Chart ${numbers[curIndex]}`:`Question ${numbers[curIndex]}`;
 // Like Word, Insert puts the new block right after the selected row; with nothing selected, at the end of the section
 // selected in the pane.
 const lastIn=name=>{let at=-1;questions.forEach((q,i)=>{if((q.section||'Questions')===name)at=i});return at};
 const insert=kind=>{if(cq){const name=cq.section||'Questions';if(kind==='section'){addSectionAfter(name);return}addTo(name,curIndex,kind);showQuestion(curIndex+1,name);return}
  if(kind==='question'){if(active)addQuestionTo(active);else addAtEnd();return}
  if(kind==='section'){addSectionAfter(active||null);return}
  const at=lastIn(active);if(at<0)return;addTo(active,at,kind);showQuestion(at+1,active)};
 const INSERTS=[['question','Question',CircleHelp],['section','Section',Heading1],['table','Table',Table2],['chart','Chart',ChartColumn],['image','Picture',ImagePlus],['note','Note',StickyNote]];
 const insertOff=kind=>aiBusy||(!cq&&!['question','section'].includes(kind)&&lastIn(active)<0);
 const insertTitle=kind=>{const what=kind==='image'?'a picture':kind==='question'?'a question':`a ${kind}`;
  if(kind==='section')return `Add a new section after ${cq?.section||active||'the last one'}`;return cq?`Add ${what} after ${rowName.toLowerCase()}`:`Add ${what} to ${active||'the interview'}`};
 const canEdit=!submitted&&!aiBusy&&!saveConflict,off=!cq||!canEdit,none=cq?undefined:'Click a question, table, chart, picture or note in the document first';
 const removeRow=i=>{const q=questions[i],n=questions[i+1]?.section===q.section?i+1:i-1;setCur(n>=0&&questions[n]?rowKey(questions[n],n):null);remove(i)};
 const tableCmd=name=>grids.current.get(cur)?.[name]?.();
 const pickFor=i=>document.querySelector(`#iv-q-${i} .wb-picture input[type=file]`)?.click();
 const menuClose=e=>{if(e.target.closest('.more-menu-list button'))e.currentTarget.open=false};
 const ctxTools=<div className="ribbon-group ribbon-ctx" role="toolbar" aria-label={cq?`Selected: ${rowName}`:'Selected row'}>
  <span className="ribbon-sep" aria-hidden="true"/>
  <span className={'ribbon-ctx-name'+(cq?'':' none')} title={none}>{cq?rowName:'No selection'}</span>
  <button type="button" className="ribbon-btn ribbon-icon" disabled={off||curIndex<=0} onClick={()=>move(curIndex,-1)} title={none||'Move up (Alt+↑)'} aria-label="Move up"><ArrowUp size={16}/></button>
  <button type="button" className="ribbon-btn ribbon-icon" disabled={off||curIndex>=questions.length-1} onClick={()=>move(curIndex,1)} title={none||'Move down (Alt+↓)'} aria-label="Move down"><ArrowDown size={16}/></button>
  <button type="button" className="ribbon-btn ribbon-icon" disabled={off||!isAnswerable(ckind)} aria-pressed={cq&&isAnswerable(ckind)?cq.required!==false:undefined} onClick={()=>update(curIndex,{required:cq.required===false})} title={none||(!isAnswerable(ckind)?'Notes and pictures are not answered':cq.required===false?'Optional · click to make it required':'Required · click to make it optional')} aria-label="Required"><Asterisk size={16}/></button>
  <button type="button" className="ribbon-btn ribbon-icon" disabled={off||ckind!=='question'} aria-pressed={cq&&ckind==='question'?cq.allowNa===false:undefined} onClick={()=>update(curIndex,{allowNa:cq.allowNa===false})} title={none||(ckind!=='question'?'Only questions can be answered Not applicable':cq.allowNa===false?'Not applicable is not allowed · click to allow it':'The seller may answer Not applicable · click to forbid it')} aria-label="Do not allow Not applicable"><Ban size={16}/></button>
  <button type="button" className="ribbon-btn ribbon-icon" disabled={off||ckind!=='question'||!cq.answer?.trim()} aria-pressed={cq&&ckind==='question'&&cq.answer?.trim()?!!cq.confirmed:undefined} onClick={()=>update(curIndex,{confirmed:!cq.confirmed})} title={none||(ckind!=='question'||!cq.answer?.trim()?'Only an answer can be confirmed':cq.confirmed?'Confirmed by the broker · click to undo':'Confirm this answer (checked with the seller)')} aria-label="Confirm answer"><BadgeCheck size={16}/></button>
  <button type="button" className="ribbon-btn ribbon-icon" disabled={off} onClick={()=>removeRow(curIndex)} title={none||`Delete ${rowName.toLowerCase()}`} aria-label="Delete"><Trash2 size={16}/></button>
  {cq&&canEdit&&isSuggestion(cq)&&<span className="ribbon-note" title={cq.source||undefined}>{sourceHint(cq)}</span>}
  {cq&&canEdit&&ckind==='table'&&<><span className="ribbon-sep" aria-hidden="true"/><details className="more-menu ribbon-menu" onClick={menuClose}>
   <summary className="ribbon-btn" title="Rows and columns of the table"><Table2 size={16}/><span>Table</span><ChevronDown size={13}/></summary>
   <div className="more-menu-list">
    <button type="button" onClick={()=>tableCmd('insertRow')}><BetweenHorizontalEnd size={15}/> Insert row below</button>
    <button type="button" disabled={(cq.columns||[]).length>=MAX_COLUMNS} onClick={()=>tableCmd('insertColumn')}><BetweenVerticalEnd size={15}/> Insert column right</button>
    <button type="button" onClick={()=>tableCmd('deleteRow')}><Rows3 size={15}/> Delete row</button>
    <button type="button" disabled={(cq.columns||[]).length<=1} onClick={()=>tableCmd('deleteColumn')}><Columns3 size={15}/> Delete column</button>
   </div></details></>}
  {cq&&canEdit&&ckind==='chart'&&<><span className="ribbon-sep" aria-hidden="true"/>
   <label className="ribbon-select" title="Chart type"><ChartColumn size={16}/><select value={cq.chartType||'bar'} onChange={e=>update(curIndex,{chartType:e.target.value})} aria-label={`${rowName} type`}>{CHART_TYPES.map(t=><option key={t} value={t}>{CHART_LABELS[t]}</option>)}</select></label>
   <button type="button" className="ribbon-btn" onClick={()=>setChartData(cur)} title="Edit the chart's numbers" aria-haspopup="dialog"><Table2 size={16}/><span>Edit data</span></button></>}
  {cq&&canEdit&&ckind==='image'&&<><span className="ribbon-sep" aria-hidden="true"/><details className="more-menu ribbon-menu" onClick={menuClose}>
   <summary className="ribbon-btn" title="The picture"><ImageIcon size={16}/><span>Picture</span><ChevronDown size={13}/></summary>
   <div className="more-menu-list">
    <button type="button" disabled={uploading===cur} onClick={()=>pickFor(curIndex)}><ImagePlus size={15}/> {cq.image?'Replace picture':'Choose picture'}</button>
    {cq.image&&<button type="button" onClick={()=>setPicture(cur,null)}><Trash2 size={15}/> Remove picture</button>}
   </div></details></>}
 </div>;
 const sendHelp='Emails the seller a secure link to the interview. Approve the interview first. The button turns green with the time once the email provider has accepted the email.';
 // The save state in the bottom bar: the time only when saved today (the full date and time are in its tooltip).
 const savedTime=savedAt||deal.updatedAt,savedToday=savedTime&&new Date(savedTime).toDateString()===new Date().toDateString();
 const saveLabel=saveConflict?'Saving paused — conflict':saving?'Saving…':dirty?'Unsaved edits':`Saved ${savedToday?new Date(savedTime).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):dateTime(savedTime)}`;
 // A row or block of the document: selecting it (focus or pointer) makes it the ribbon's "current" row.
 const rowProps=(q,i)=>({id:`iv-q-${i}`,'data-section':q.section||'Questions',onFocus:()=>{select(q.section||'Questions');hold(q,i);setCur(rowKey(q,i))},onPointerDown:()=>setCur(rowKey(q,i)),onKeyDown:e=>moveKey(e,i)});
 const rowState=(q,i)=>(cur===rowKey(q,i)?' current':'')+(highlight===i?' highlight':'')+(q.required===false&&isAnswerable(q.kind)?' optional':'');
 const sellerTag=q=>q.addedBy==='seller'&&<span className="doc-tag seller-added" title="The seller added this after the question above">Added by the seller</span>;
 const naLine=(q,i)=><p className="wb-na">N/A{q.naReason?` - ${q.naReason}`:''}<button type="button" className="plain-link" onClick={()=>update(i,{na:false})}>Answer instead</button></p>;
 // A question: a row of the two-column question table.
 const questionRow=i=>{const q=questions[i],suggested=isSuggestion(q);
  return <div {...rowProps(q,i)} key={rowKey(q,i)} className={'doc-row wb-row'+rowState(q,i)}>
   <div className="doc-cell wb-q">
    <span className="wb-num">{numbers[i]}</span>
    <div className="wb-q-text">
     <CellText label={`Question ${numbers[i]}`} value={q.text} placeholder="Type the question…" autoFocus={newIndex===i} onChange={v=>update(i,{text:v})}/>
     {(q.addedBy==='seller'||q.required===false)&&<div className="wb-q-tags">{sellerTag(q)}{q.required===false&&<span className="wb-optional">(optional)</span>}</div>}
    </div>
   </div>
   <div className="doc-cell wb-a">
    {q.na&&!q.answer?.trim()?naLine(q,i)
     :<>{suggested&&<span className="wb-label">{SUGGESTED_LABEL}</span>}<CellText label={`Answer to question ${numbers[i]}`} value={q.answer||''} placeholder="Left blank for the seller" onChange={v=>update(i,{answer:v,confirmed:false,source:''})}/></>}
   </div>
  </div>};
 // A table, chart, picture or note: a full-width block between the question tables. A note is a grey paragraph; the
 // others have their caption ("Table 1.10 · …") above them.
 const standaloneBlock=i=>{const q=questions[i],kind=q.kind,key=rowKey(q,i),label=captionLabel(kind,numbers[i]);
  return <div {...rowProps(q,i)} key={key} className={`wb-fig wb-fig-${kind}`+rowState(q,i)}>
   {kind==='note'?<div className="wb-note-text">
     <CellText label="Note" value={q.text} placeholder="Guidance for the seller…" autoFocus={newIndex===i} onChange={v=>update(i,{text:v})}/>
     <div className="wb-q-tags"><span className="doc-tag">Note for the seller · nothing to answer</span>{sellerTag(q)}</div>
    </div>
   :<>
    <Caption label={label} after={<>{q.required===false&&isAnswerable(kind)&&<span className="wb-optional">(optional)</span>}{sellerTag(q)}</>}>
     <CellText label={kind==='image'?'Picture caption':`${label} title`} value={q.text} placeholder={kind==='image'?'Caption (optional)…':kind==='chart'?'What the chart shows (optional)…':'What the seller fills in…'} autoFocus={newIndex===i} onChange={v=>update(i,{text:v})}/>
    </Caption>
    {kind==='chart'&&<p className="wb-fig-label">Chart: {CHART_LABELS[chartTypeOf(q.chartType)]}</p>}
    {isTabular(kind)&&q.na&&naLine(q,i)}
    {kind==='image'?<PictureCell dealId={deal._id} image={q.image} caption={q.text} busy={uploading===key} onPick={file=>pickPicture(key,file)}/>
     :kind==='table'?<DataGrid word ref={g=>{if(g)grids.current.set(key,g);else grids.current.delete(key)}} columns={q.columns||[]} answer={q.answer} label={label} onChange={v=>update(i,{...v,confirmed:false,source:''})}/>
     :<div className="wb-chart wb-chart-frame" tabIndex={canEdit?0:undefined} aria-label={`${label}${canEdit?' · Enter or double-click to edit its data':''}`} title={canEdit?'Double-click to edit the chart data':undefined}
       onDoubleClick={()=>canEdit&&setChartData(key)} onKeyDown={e=>{if(e.key==='Enter'&&e.target===e.currentTarget&&canEdit)setChartData(key)}}>
       <ChartView columns={q.columns} answer={q.answer} chartType={q.chartType} caption={q.text} emptyText="No numbers yet."/>
       <DataTable columns={q.columns} answer={q.answer}/>
       {canEdit&&!q.answer?.trim()&&<button type="button" className="plain-link wb-chart-edit" onClick={()=>setChartData(key)}>Edit data</button>}
      </div>}
   </>}
  </div>};
 return <div className="interview-stack">
  {/* Concept 06, in one screen: the ribbon (Insert, More, Word, Save, Approve, Edit with AI), a slim
      line of notices, the Navigation pane, the pages, the right pane (Edit with AI, follow-up questions,
      version history, the client, seller-proposed questions), and the bottom bar (pages, Add question at end, the save
      state, REVIEW CIM and SEND INTERVIEW TO CLIENT). Only the pages, the Navigation pane and the right pane scroll. */}
  <div className={'doc-frame'+(aiBusy?' ai-busy':'')} ref={frameRef}>
   <div className="doc-ribbon">
    {!submitted?<><div className="ribbon-group ribbon-insert" role="toolbar" aria-label="Insert after the selected row"><span className="ribbon-label">Insert</span>
     {INSERTS.map(([kind,label,Icon])=><button type="button" key={kind} className="ribbon-btn" onClick={()=>insert(kind)} disabled={insertOff(kind)} title={insertTitle(kind)} aria-label={label}><Icon size={16}/><span>{label}</span></button>)}</div>
     {ctxTools}</>
     :<div className="ribbon-title"><FileText size={15}/><b>Seller Interview.docx</b></div>}
    <div className="ribbon-end">
     {!submitted&&ai?.canRetry&&(ai.state==='blocked'||ai.state==='failed')&&<Button kind="outline" className="ribbon-retry" onClick={retryAi} loading={retrying} disabled={saveConflict} title="Try again: the AI suggestions stopped" aria-label="Try again"><RotateCcw size={15}/> Try again</Button>}
     <details className="more-menu" onClick={e=>{if(e.target.closest('.more-menu-list button'))e.currentTarget.open=false}}><summary className="btn outline">More <ChevronDown size={14}/></summary><div className="more-menu-list">
      <button type="button" onClick={()=>setShowVersions(v=>!v)}><History size={15}/> Version history</button>
      {!submitted&&ai?.canRetry&&ai.state!=='blocked'&&ai.state!=='failed'&&<button type="button" onClick={retryAi} disabled={retrying}><Sparkles size={15}/> {ai.state==='off'?'Suggest answers with AI':'Suggest answers again'}</button>}
     </div></details>
     {!submitted&&!aiBusy&&<label className={'btn outline ribbon-squeeze'+(uploadingAnswers||saveConflict?' disabled':'')} title={withSeller?"The seller sent the completed interview back? Upload it: its answers are filled in as the seller's":"Upload the interview edited in Word, or a completed Word or PDF"}><Upload size={15}/> {uploadingAnswers?'Uploading…':'Upload Word or PDF'}<input type="file" hidden accept=".docx,.pdf" disabled={uploadingAnswers||saveConflict} onChange={uploadAnswers}/></label>}
     <Button kind="outline" className="ribbon-squeeze" onClick={()=>downloadFile(`/deals/${deal._id}/interview.docx`)} title="Download Word"><FileDown size={15}/> Word</Button>
     {!submitted&&<><Button kind="outline" className="ribbon-squeeze" onClick={saveQuestions} disabled={saving||aiBusy||saveConflict} title="Save"><Check size={15}/> Save</Button>
     <Button onClick={approve} disabled={saving||aiBusy||saveConflict||questionsWithText===0} title={aiBusy?'Wait for the AI suggestions to finish':undefined}><CheckCircle2 size={16}/> Approve</Button>
     {!aiEdit&&<Button kind="outline" className="ribbon-ai" onClick={openAi} disabled={aiBusy||saveConflict} title="Edit the questions with AI (right pane)"><Sparkles size={15}/> Edit with AI</Button>}</>}
    </div>
   </div>
   <div className="doc-notices">
    {warning&&<Notice tone="error" onClose={()=>setWarning('')}>{warning}</Notice>}
    {sendProblem&&!warning&&closedAlert!==sendProblem&&<Notice tone="error" inline onClose={()=>setClosedAlert(sendProblem)}>{sendProblem}</Notice>}
    {saveConflict&&<div className="notice info readonly-bar" role="alert"><Lock size={15}/><span><b>Autosave paused: conflict with the saved interview.</b> Any unsaved changes are still on this page. Copy them before reloading.</span><button type="button" className="btn outline" onClick={copyUnsaved}>Copy unsaved text</button></div>}
    {info&&<Notice onClose={()=>setInfo('')}>{info}</Notice>}
    {submitted&&<div className="notice info readonly-bar"><Lock size={15}/><span><b>Submitted by the seller — read-only.</b> To ask the seller for more information, add follow-up questions in “Ask the seller follow-up questions”. The interview then reopens for editing, approval and re-sending.</span></div>}
    <AiStatus ai={ai} status={status} onRetry={retryAi} retrying={retrying}/>
   </div>

   <div className="doc-body">
    <aside className="doc-nav" aria-label="Navigation">
     <div className="nav-head">
      <div className="doc-nav-tabs" role="tablist" aria-label="Show"><button role="tab" aria-selected={navTab==='sections'} className={navTab==='sections'?'on':''} onClick={()=>{setNavTab('sections');setQuery('')}}>Sections</button><button role="tab" aria-selected={navTab==='pages'} className={navTab==='pages'?'on':''} onClick={()=>{setNavTab('pages');setQuery('')}}>Pages</button></div>
      <small className="nav-count" title={`${counts.total.confirmed} of ${counts.total.count} answers confirmed`}><Check size={12} strokeWidth={2.5}/>{counts.total.confirmed}/{counts.total.count}</small>
     </div>
     <form className="doc-find" role="search" onSubmit={e=>{e.preventDefault();const i=asNumber?goTarget:matches[0]?.i;if(i!=null&&i>=0){showQuestion(i);if(asNumber)setQuery('')}}}>
      <label className="doc-search"><Search size={14}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search or go to 2.3" aria-label="Search the questions, or type a question number and press Enter"/></label>
     </form>
     {asNumber?<div className="doc-results">
      <small>{goTarget>=0?'Press Enter to go to':'No question'} {query.trim()}</small>
      {goTarget>=0&&<button onClick={()=>{showQuestion(goTarget);setQuery('')}}><b>{numbers[goTarget]?`Q${numbers[goTarget]}`:'Note'} · p.{pageOfQuestion(pages,goTarget)}</b><span>{questions[goTarget]?.text}</span></button>}
     </div>:query.trim().length>=2?<div className="doc-results">
      <small>{matches.length?`${matches.length} found`:'No matching questions'}</small>
      {matches.map(m=><button key={m.i} onClick={()=>showQuestion(m.i)}><b>{numbers[m.i]?`Q${numbers[m.i]}`:'Note'} · p.{pageOfQuestion(pages,m.i)}</b><span>{m.text}</span></button>)}
     </div>:navTab==='pages'?<div className="doc-pages">
       {pages.map(p=><button key={p.number} className={p.number===current?'current':''} onClick={()=>turn(p.number)}><b>Page {p.number}</b><span>{sectionsOnPage(p).join(', ')||'No questions yet'}</span></button>)}
      </div>:<div className="doc-sections">
       {sections.map(s=>{const c=counts.bySection.get(s.name),state=sectionState(c);return <div key={s.name} className={'doc-section-item'+(s.name===active?' current':'')} aria-current={s.name===active?'true':undefined}>
        {renaming?.name===s.name&&renaming.where==='pane'?<input autoFocus defaultValue={s.name} aria-label="Section name" onBlur={e=>renameSection(s.name,e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.target.blur();if(e.key==='Escape')setRenaming(null)}}/>
         :<button className="doc-section-link" onClick={()=>showSection(s.name)} onDoubleClick={()=>!submitted&&setRenaming({name:s.name,where:'pane'})} title={`${s.number}. ${s.name} · ${s.count} question${s.count===1?'':'s'} · p.${pageOfQuestion(pages,s.firstIndex)}${c?.count>0?` · ${c.confirmed} of ${c.count} answers confirmed`:''}\nClick to go to the section · double-click to rename`}>
          <i className={'sec-state '+state} aria-hidden="true">{state==='done'&&<Check size={9} strokeWidth={3.5}/>}</i><b>{s.number}. {s.name}</b>
          {c?.count>0&&<em className="sec-count">{c.confirmed}/{c.count}</em>}</button>}
        {!submitted&&renaming?.name!==s.name&&sectionMenu(s.name,s.number)}
       </div>})}
       {!submitted&&<button className="doc-add-section" onClick={()=>addSectionAfter(sections.length?sections[sections.length-1].name:null)}><ListPlus size={13}/> Add section</button>}
      </div>}
     <ul className="doc-legend" aria-label="Answers">
      <li><i className="legend-dot confirmed"/>Confirmed<b>{counts.total.confirmed}</b></li>
      <li><i className="legend-dot suggested"/>Suggested · needs confirming<b>{counts.total.suggested}</b></li>
      <li><i className="legend-dot open"/>Open<b>{counts.total.open}</b></li>
     </ul>
    </aside>

    <div className="doc-center">
    <fieldset className="doc-lock" disabled={submitted||aiBusy||saveConflict}><div className="doc-desk wb" ref={deskRef} style={workbookStyle(book)} onBlur={e=>{if(held.size&&!e.currentTarget.contains(e.relatedTarget))setHeld(NO_HELD)}}>
     {pages.map(page=><div className={`doc-page wb-page wb-page-${page.kind}`} id={`iv-page-${page.number}`} data-page={page.number} key={page.number}>
      <div className="wb-body">
      {page.number===1&&<TitleBlock book={book} steps={book.steps}/>}
      {questions.length===0?page.number===1&&<div className="blank-document">No questions yet. Add a section or import a Word file.</div>
       :page.blocks.map((block,b)=><div className="wb-block" key={b}>
        {!block.continued&&<SectionHeading number={sectionNo[block.section]} intro={book.intros?.[block.section]} className={block.section===active?'active':undefined}
          data-section={block.section} data-section-head={block.section} id={`iv-s-${block.indexes[0]}`}>
         {renaming?.name===block.section&&renaming.where==='page'
          ?<input autoFocus defaultValue={block.section} aria-label="Section name" onBlur={e=>renameSection(block.section,e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.target.blur();if(e.key==='Escape')setRenaming(null)}}/>
          :<button title="Rename section" onClick={()=>setRenaming({name:block.section,where:'page'})}>{block.section}</button>}
        </SectionHeading>}
        {/* As in the Word file: questions in the two-column table; each table, chart, picture or note a full-width block
            of its own, after which the question table starts again with its header row. */}
        {blockRuns(block.indexes,questions).map(run=>run.kind==='questions'
         ?<div className="wb-table" key={`t-${rowKey(questions[run.indexes[0]],run.indexes[0])}`}><TableHead/>{run.indexes.map(questionRow)}</div>
         :standaloneBlock(run.index))}
       </div>)}
      </div>
      <RunningFooter book={book}/>
     </div>)}
    </div></fieldset>

    <div className="doc-statusbar">
     <div className="doc-pager">
      <button onClick={()=>turn(current-1)} disabled={current<=1} aria-label="Previous page"><ChevronLeft size={16}/></button>
      <span>Page <b>{current}</b> of {total} · {sections.length} sections</span>
      <button onClick={()=>turn(current+1)} disabled={current>=total} aria-label="Next page"><ChevronRight size={16}/></button>
     </div>
     {!submitted&&!saveConflict&&<Button kind="outline" onClick={addAtEnd}><Plus size={15}/> Add question at end</Button>}
     <small className="doc-saved" title={`Seller Interview.docx · Version ${deal.interview?.version} · ${saving?'Saving…':dirty?'Unsaved edits':`Saved ${dateTime(savedTime)}`}`}>{saveLabel} · Version {deal.interview?.version}</small>
     <div className="send-panel">
      <Button kind="outline" onClick={()=>go(3)}>REVIEW CIM <ChevronRight size={16}/></Button>
      <div className="send-actions">{send.tone==='sent'?<span className="btn sent-button" role="status" data-testid="sent-button">{send.label} · {dateTime(send.at)}</span>
       :<Button onClick={()=>makeLink(!!deal.interview?.sentAt)} disabled={send.disabled||!['approved','sent','in_progress'].includes(status)||dirty||saveConflict} title={sendHelp}>{send.polling?<LoaderCircle className="spinner" size={16}/>:<Send size={16}/>} {send.label}</Button>}</div>
     </div>
    </div>
    </div>

    <aside className="doc-pane" aria-label="Edit with AI and the seller">
     {aiEdit&&!submitted&&!aiBusy&&!saveConflict&&<Modal title="Edit with AI" sub="The AI proposes changes to the questions; you choose which to apply. It never sees or writes answers." className="ai-edit-modal" onClose={()=>setAiEdit(false)}><AiEditBox dealId={deal._id} rows={questions} activeSection={active} flush={flushEdits} onApply={applyAiEdits} onClose={()=>setAiEdit(false)}/></Modal>}
     {submitted&&<FollowupPanel deal={deal} setDeal={setDeal}/>}
     {showVersions&&<Modal title="Version history" sub="Every saved version of the Seller Interview" className="version-modal" onClose={()=>setShowVersions(false)}><VersionHistory deal={deal} submitted={submitted||withSeller} dirty={dirty} aiBusy={aiBusy} onRestored={r=>{updateFrom(r);load(r.deal);setDirty(false);editing.current=false}} onClose={()=>setShowVersions(false)}/></Modal>}
     <EditorialReview deal={deal} updateFrom={updateFrom} locked={aiBusy||submitted||saveConflict} flush={async()=>{if(dirty)await persist()}} onShow={id=>{const i=questions.findIndex(q=>q._id===id);if(i>=0)showQuestion(i)}}/>
     <section className="pane-card client-card" aria-label="Seller">
      <h4><UserRound size={15}/> Seller</h4>
      <div className="client-id"><Avatar name={deal.sellerName} id={deal.sellerEmail} size={32} round/><div><b>{deal.sellerName}</b><small>{deal.sellerEmail}</small></div></div>
      <InviteLadder invite={deal.interview?.invite}/>
      {send.resend&&['sent','in_progress'].includes(status)&&<button type="button" className="plain-link" onClick={()=>makeLink(true)} disabled={dirty}>{send.resend}</button>}
      {send.note&&!(deal.interview?.invite?.flow||[]).some(f=>f.label===send.note)&&<small className="send-note">{send.note}</small>}
      {invite&&<div className="link-box"><div><b>{send.tone==='sent'?`Secure link emailed to ${deal.sellerEmail}`:send.error?'Secure link: copy it to the seller.':send.note?`Secure link created — ${send.note.toLowerCase()}`:`Secure link created; sending it to ${deal.sellerEmail}…`}</b><input readOnly value={invite}/><small>Expires after 14 days. Creating a new link invalidates the previous one.</small></div><Button kind="outline" onClick={()=>navigator.clipboard?.writeText(invite)}><Copy size={16}/> Copy link</Button><a href={invite} target="_blank" rel="noreferrer" className="btn outline">Open seller preview</a></div>}
     </section>
     {deal.interview?.suggestions?.length>0&&<SellerSuggestions deal={deal} updateFrom={updateFrom}/>}
    </aside>
   </div>
  </div>
  {/* Like Word's "Edit Data": a chart's numbers open in their own window, with the chart drawn beside them */}
  {(()=>{const ci=chartData==null?-1:questions.findIndex((q,i)=>rowKey(q,i)===chartData);if(ci<0)return null;const q=questions[ci];
   return <Modal className="chart-data-modal" title={<><ChartColumn size={16}/> Edit data · Chart {numbers[ci]}{q.text?.trim()?`: ${q.text.trim()}`:''}</>}
    sub="The first column names the bars or points (years, products); each other column is a series of numbers." onClose={()=>setChartData(null)}
    foot={close=><><small className="muted">Changes save automatically.</small><span className="grow"/><Button onClick={close}>Done</Button></>}>
    <div className="chart-data">
     <DataGrid columns={q.columns||[]} answer={q.answer} label={`Chart ${numbers[ci]} data`} minColumns={2} firstHint="The first column names the bars or points (years, products); each other column is a series of numbers." onChange={v=>update(ci,{...v,confirmed:false,source:''})}/>
     <div className="chart-data-preview">
      <label className="chart-data-type"><span>Chart type</span><select value={q.chartType||'bar'} onChange={e=>update(ci,{chartType:e.target.value})}>{CHART_TYPES.map(t=><option key={t} value={t}>{CHART_LABELS[t]}</option>)}</select></label>
      <ChartView columns={q.columns} answer={q.answer} chartType={q.chartType} caption={q.text} emptyText="Type numbers in the table to draw it."/>
     </div>
    </div>
   </Modal>})()}
 </div>;
}

// The invitation's steps (interviews/invites.py): Queued, Accepted by the email provider, Opened by the client, Client
// completing, Submitted — step 2's "distinguish email-provider acceptance from confirmed seller access or completion".
// Queued and Client completing last until the next step happens, so they show as the current step; the others are
// moments, done once reached, and the step after them is the current one (once the client opens the link the deal's
// status is "Client Completing Interview", and so is this list). Not sent and Re-send required are side states in red.
const INVITE_ONGOING=['prepared','in_progress'];
function InviteLadder({invite}){if(!invite)return null;const flow=invite.flow||[];const side=['failed','resend_required'].includes(invite.state);const at=flow.findIndex(f=>f.state===invite.state);
 const now=side||at<0?-1:INVITE_ONGOING.includes(invite.state)?at:at+1;
 return <div className="invite-track rail-track" data-testid="invite-ladder"><StepTrack items={flow.map((f,i)=>({label:f.label,state:now<0?'todo':i<now?'done':i===now?'current':'todo'}))}/>{side&&<div className="invite-side"><StatePill tone="error">{invite.label}</StatePill></div>}{!side&&invite.reason&&<small className="muted">{invite.reason}</small>}</div>}

// Questions the seller proposed at the end of the interview. The side pane holds a small card (how many, how many
// still to review); the list, with approve / decline, opens in a modal. Approving adds the question and its answer
// to the interview's "Seller Additions" section (interviews/services.py review_suggestion).
const SUGGESTION_TONE={pending:'amber',approved:'good',declined:'muted'};
function SellerSuggestions({deal,updateFrom}){const [open,setOpen]=useState(false),[busy,setBusy]=useState(''),[error,setError]=useState('');
 const list=deal.interview.suggestions,waiting=list.filter(s=>s.status==='pending').length;
 const review=async(s,decision)=>{setBusy(s._id+decision);setError('');try{updateFrom(await api.post(`/deals/${deal._id}/suggestions/${s._id}/review`,{decision}))}catch(e){setError(e.message)}finally{setBusy('')}};
 return <section className="pane-card seller-suggestions" aria-label="Seller-proposed additional questions">
  <h4><ListPlus size={15}/> Seller-proposed additional questions</h4>
  <Button kind="outline" onClick={()=>{setError('');setOpen(true)}} aria-haspopup="dialog">{waiting?`Review ${waiting} proposed question${waiting===1?'':'s'}`:`View ${list.length} proposed question${list.length===1?'':'s'}`}</Button>
  {open&&<Modal className="suggest-modal" title={<><ListPlus size={16}/> Seller-proposed additional questions</>} sub="Questions the seller added at the end of the interview. Approving one adds it, with the seller's answer, to the Seller Additions section." onClose={()=>setOpen(false)}
   foot={close=><><small className="muted">{list.length} proposed · {waiting?`${waiting} to review`:'all reviewed'}</small><span className="grow"/><Button kind="outline" onClick={close}>Close</Button></>}>
   {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
   <ol className="suggest-list">{list.map(s=><li key={s._id}><div><b>{s.text}</b><p>{s.answer||'No suggested answer'}</p></div>
    <div className="suggest-side"><StatePill tone={SUGGESTION_TONE[s.status]||'muted'}>{s.status}</StatePill>{s.status==='pending'&&['approved','declined'].map(decision=><Button key={decision} kind="outline" loading={busy===s._id+decision} disabled={!!busy} onClick={()=>review(s,decision)}>{decision}</Button>)}</div></li>)}</ol>
  </Modal>}
 </section>}

// INT-05: the Editor Agent's review of the interview (interviews/editorial.py): code checks for repeated questions,
// formatting and unsupported figures, and an AI pass for missing information, industry relevance and accuracy. It runs
// after the AI suggestions are drafted and on "Run editorial review". Findings are advisory: the broker marks each
// one Fixed or dismisses it, and none of them stops approval or sending. Each finding opens its question.
const FINDING_TONE={major:'amber',minor:'muted'},FINDING_DONE={fixed:'Fixed',dismissed:'Dismissed'};
function EditorialReview({deal,updateFrom,locked,flush,onShow}){const [open,setOpen]=useState(false),[busy,setBusy]=useState(''),[error,setError]=useState('');
 const ed=deal.interview?.editorial;if(!ed||(ed.state==='off'&&!ed.canRun))return null;
 const list=ed.findings||[],waiting=ed.counts?.open||0,running=ed.state==='queued'||ed.state==='running';
 const run=async()=>{setBusy('run');setError('');try{await flush();updateFrom(await api.post(`/deals/${deal._id}/interview/review`))}catch(e){setError(e.message)}finally{setBusy('')}};
 const mark=async(f,status)=>{setBusy(f._id+status);setError('');try{updateFrom(await api.patch(`/deals/${deal._id}/interview/review/${f._id}`,{status}))}catch(e){setError(e.message)}finally{setBusy('')}};
 return <section className="pane-card editorial-review" aria-label="Editorial review">
  <h4><ClipboardCheck size={15}/> Editorial review{waiting>0&&<StatePill tone={ed.counts.major?'amber':'muted'}>{waiting} open</StatePill>}</h4>
  {running?<p className="pane-help"><LoaderCircle className="spinner" size={14}/> Reviewing the interview…</p>:ed.message&&(ed.state==='done'?(st=>{const v=editorialStatus(ed.message);return <p className={'pane-help status-'+v.tone} title={ed.message}>{v.text}</p>})():<Notice tone="error"><span title={ed.message}>{shortNote(ed.message)}</span></Notice>)}
  {error&&!open&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
  {list.length>0&&<Button kind="outline" onClick={()=>{setError('');setOpen(true)}} aria-haspopup="dialog">{waiting?`Review ${waiting} finding${waiting===1?'':'s'}`:`View ${list.length} finding${list.length===1?'':'s'}`}</Button>}
  {ed.canRun&&!locked&&!running&&<Button kind="outline" onClick={run} loading={busy==='run'}><ClipboardCheck size={14}/> {ed.state==='off'?'Run editorial review':'Run editorial review again'}</Button>}
  {open&&<Modal className="suggest-modal" title={<><ClipboardCheck size={16}/> Editorial review</>} sub="The Editor Agent's findings on this interview. Open a question to fix it, then mark the finding Fixed, or dismiss it." onClose={()=>setOpen(false)}
   foot={close=><><small className="muted">{list.length} finding{list.length===1?'':'s'} · {waiting?`${waiting} open`:'all handled'}</small><span className="grow"/><Button kind="outline" onClick={close}>Close</Button></>}>
   {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
   <ol className="suggest-list editorial-list">{list.map(f=><li key={f._id}><div>
     <button type="button" className="plain-link" onClick={()=>{setOpen(false);onShow(f.questionId)}}>{f.section}: {f.question}</button>
     <p>{f.message}</p>{f.fix&&<p className="finding-fix"><b>Suggested fix:</b> {f.fix}</p>}<small className="muted">{f.source==='editor'?'Editor Agent':'Automatic check'}</small></div>
    <div className="suggest-side"><StatePill tone={f.status==='open'?FINDING_TONE[f.severity]:'good'}>{f.status==='open'?(f.severity==='major'?'Major':'Minor'):FINDING_DONE[f.status]}</StatePill>
     {f.status==='open'?<><Button kind="outline" loading={busy===f._id+'fixed'} disabled={!!busy} onClick={()=>mark(f,'fixed')}><Check size={14}/> Fixed</Button><Button kind="outline" loading={busy===f._id+'dismissed'} disabled={!!busy} onClick={()=>mark(f,'dismissed')}>Dismiss</Button></>
      :<Button kind="outline" loading={busy===f._id+'open'} disabled={!!busy} onClick={()=>mark(f,'open')}>Reopen</Button>}</div></li>)}</ol>
  </Modal>}
 </section>}

// Version history: every save, approval, submission, correction and restore is a numbered snapshot. Viewing is
// read-only; restoring makes the chosen snapshot current again as a new version (nothing is deleted).
function VersionHistory({deal,submitted,dirty,aiBusy,onRestored,onClose}){const [data,setData]=useState(null),[view,setView]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(null);
 useEffect(()=>{api.get(`/deals/${deal._id}/interview/versions`).then(setData).catch(e=>setError(e.message))},[deal._id,deal.interview?.version]);
 const open=async n=>{setError('');try{setView(await api.get(`/deals/${deal._id}/interview/versions/${n}`))}catch(e){setError(e.message)}};
 const restore=async n=>{if(aiBusy){setError('AI suggestions are being added; restore a version once they finish.');return}if(dirty){setError('Save or discard your current edits before restoring.');return}const note='';if(!window.confirm(`Restore version ${n}? The current questions are kept in the history.`))return;
  setBusy(n);setError('');try{onRestored(await api.post(`/deals/${deal._id}/interview/versions/${n}/restore`,{note}));setView(null)}catch(e){setError(e.message)}finally{setBusy(null)}};
 return <div className="version-panel"><div className="panel-heading"><div><span className="eyebrow">VERSION HISTORY</span><h3>Seller Interview versions</h3></div><Button kind="outline" onClick={onClose}><X size={15}/> Close</Button></div>
  {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
  {!data?<p className="muted">Loading…</p>:<table className="mini-table"><thead><tr><th>Version</th><th>Status</th><th>Questions</th><th>Saved</th><th>Note</th><th/></tr></thead><tbody>{data.versions.map(v=><tr key={v.number} className={v.number===data.current?'current':''}><td><b>v{v.number}</b>{v.number===data.current&&<small> · current</small>}</td><td data-label="Status">{v.status}</td><td data-label="Questions">{v.questions}</td><td data-label="Saved">{dateTime(v.createdAt)}</td><td data-label="Note">{v.note||'—'}</td><td className="row-actions"><Button kind="ghost" onClick={()=>open(v.number)}><Eye size={14}/> View</Button>{!submitted&&v.number!==data.current&&<Button kind="outline" loading={busy===v.number} onClick={()=>restore(v.number)}><RotateCcw size={14}/> Restore</Button>}</td></tr>)}</tbody></table>}
  {view&&<div className="version-view"><div className="panel-heading"><div><span className="eyebrow">READ-ONLY · VERSION {view.number}</span><h3>{view.note||`Status: ${view.status}`}</h3></div><Button kind="outline" onClick={()=>setView(null)}><X size={15}/> Close</Button></div>
   <table className="mini-table"><thead><tr><th>#</th><th>Section</th><th>Question</th><th>Answer</th></tr></thead><tbody>{view.questions.map((q,i)=><tr key={i}><td>{i+1}</td><td data-label="Section">{q.section}</td><td data-label="Question">{q.kind==='note'?<em>Note: {q.text}</em>:q.kind==='image'?<em>Picture{q.text?`: ${q.text}`:''}</em>:q.kind==='chart'?<em>Chart{q.text?`: ${q.text}`:''}</em>:q.text}</td><td data-label="Answer">{q.state==='not_applicable'?`N/A${q.naReason?` — ${q.naReason}`:''}`:(isTabular(q.kind)?tableText(q.columns||[],q.answer):q.answer)||<span className="muted">—</span>}</td></tr>)}</tbody></table></div>}</div>}
