import React,{useEffect,useRef,useState} from 'react';
import {Navigate,Link,useNavigate} from 'react-router-dom';
import {ArrowUp,FileText,Wand2,Sparkles} from 'lucide-react';
import {api,uploadFile,downloadFile,dateTime} from '../lib/api.js';
import {withPending,settle,revert} from '../lib/chatThread.js';
import {SectionHead,Notice,Loading,Button} from '../components/UI.jsx';
import {setLastDeal} from '../lib/menus.js';
import {useAuth} from '../App.jsx';
import DealSwitcher from '../components/DealSwitcher.jsx';
import RecordButton from '../components/RecordButton.jsx';

const STARTERS=['Summarize this deal in five lines.','What are the main risks a buyer will ask about?','What do the financials show for the last three years?','What is still missing before the CIM?'];

// Deal chat (PORT-08, D63), laid out like ChatGPT: one centred column of messages, the broker's own on the right as
// soon as they are sent, answers on the left with their sources, and the question box fixed at the bottom. Answers
// come only from this deal's sources; a change the broker asks for comes back as a suggestion to send as a CIM
// revision (or to open the listing step).
export default function DealChat({dealId}){
 const nav=useNavigate(),{user}=useAuth()||{},[deal,setDeal]=useState(null),[messages,setMessages]=useState(null),[question,setQuestion]=useState(''),[busy,setBusy]=useState(''),[msg,setMsg]=useState(null),[sent,setSent]=useState({});
 const end=useRef(null),box=useRef(null),asking=useRef(false),live=useRef(true),current=useRef(dealId);
 useEffect(()=>{live.current=true;return()=>{live.current=false}},[]);
 // Switching deals: answers that arrive for the deal shown before are dropped.
 useEffect(()=>{current.current=dealId;if(!dealId)return;setDeal(null);setMessages(null);setMsg(null);
  api.get(`/deals/${dealId}`).then(r=>{if(current.current===dealId){setDeal(r.deal);setLastDeal(r.deal)}}).catch(e=>current.current===dealId&&setMsg({tone:'error',text:e.message}));
  api.get(`/deals/${dealId}/chat`).then(r=>current.current===dealId&&setMessages(r.messages)).catch(e=>current.current===dealId&&setMsg({tone:'error',text:e.message}))},[dealId]);
 useEffect(()=>{end.current?.scrollIntoView({block:'end'})},[messages,busy]);
 if(!dealId)return <Navigate to="/deals?pick=chat" replace/>;
 if(!deal||!messages)return msg?<Notice tone="error">{msg.text}</Notice>:<Loading/>;
 const mine=id=>live.current&&current.current===id;
 const ask=async text=>{const q=(text??question).trim();if(!q||asking.current)return;asking.current=true;const id=deal._id;
  setBusy('ask');setMsg(null);setQuestion('');setMessages(m=>withPending(m,q,user?.name));
  try{const r=await api.post(`/deals/${id}/chat`,{question:q});if(mine(id))setMessages(m=>settle(m,r.messages))}
  catch(e){if(mine(id)){setMessages(revert);setMsg({tone:'error',text:e.message});setQuestion(q)}}
  finally{asking.current=false;if(live.current){setBusy('');box.current?.focus()}}};
 // Spoken question: saved as a voice note, transcribed, then put in the question box to check before sending.
 const spoken=async file=>{const id=deal._id;setBusy('voice');setMsg(null);try{let note=(await uploadFile(`/deals/${id}/voice`,file,'',{purpose:'question'})).note;
   for(let i=0;i<40&&note.status==='transcribing'&&mine(id);i++){await new Promise(r=>setTimeout(r,1500));note=(await api.get(`/deals/${id}/voice/${note._id}`)).note}
   if(!mine(id))return;
   if(note.status==='done')setQuestion(q=>(q?q+' ':'')+note.transcript);else setMsg({tone:'error',text:note.blocker||'The question could not be transcribed. Type it instead.'})}
  catch(e){if(mine(id))setMsg({tone:'error',text:e.message})}finally{if(live.current)setBusy('')}};
 const revise=async(m)=>{setBusy(m._id);setMsg(null);try{const r=await api.post(`/deals/${deal._id}/cim/revisions`,{instruction:m.suggestion.instruction});setSent(s=>({...s,[m._id]:true}));setMsg({tone:'success',text:r.notice||'Revision sent to the CIM.'})}catch(e){setMsg({tone:'error',text:e.message})}finally{setBusy('')}};
 const source=s=>s.fileId
  ?<button type="button" key={s.n} className="chat-source" title={`Download ${s.label}`} onClick={()=>downloadFile(`/deals/${deal._id}/files/${s.fileId}`,s.label).catch(e=>setMsg({tone:'error',text:e.message}))}><FileText size={12}/>[{s.n}] {s.label}</button>
  :<span key={s.n} className="chat-source"><FileText size={12}/>[{s.n}] {s.label}</span>;
 return <div className="chat-page"><SectionHead kicker={`MORE TOOLS · ${deal.code}`} title="Deal chat" subtitle={<>Ask about <Link to={`/deals/${deal._id}`}>{deal.companyName}</Link>. Answers come only from this deal's material and name their sources.</>} action={<DealSwitcher value={deal._id} onChange={id=>nav(`/tools/chat?deal=${id}`)}/>}/>
  {msg&&<Notice tone={msg.tone} onClose={()=>setMsg(null)}>{msg.text}</Notice>}
  <div className="chat-panel">
   <div className="chat-log" aria-live="polite">
    <div className="chat-column">
     {!messages.length&&<div className="chat-empty"><span className="chat-avatar big"><Sparkles size={20}/></span><h3>What do you want to know about {deal.companyName}?</h3><p className="muted">The interview, financials, files, calls, voice notes, CIM and listing are searched for the answer.</p>
      <div className="chat-starters">{STARTERS.map(s=><button type="button" key={s} className="chat-starter" onClick={()=>ask(s)}>{s}</button>)}</div></div>}
     {messages.map(m=><div key={m._id} className={'chat-msg '+m.role+(m.pending?' pending':'')}>
      {m.role==='assistant'&&<span className="chat-avatar" aria-hidden="true"><Sparkles size={14}/></span>}
      <div className="chat-body">
       <div className="chat-bubble">{m.content}</div>
       {m.role==='assistant'&&m.sources?.length>0&&<div className="chat-sources">{m.sources.map(source)}</div>}
       {m.suggestion&&<div className="chat-suggestion"><Wand2 size={15}/><span><b>Suggested change to the {m.suggestion.target==='cim'?'CIM':'listing'}:</b> {m.suggestion.instruction}</span>
        {m.suggestion.target==='cim'?<Button kind="outline" loading={busy===m._id} disabled={sent[m._id]} onClick={()=>revise(m)}>{sent[m._id]?'Sent':'Send as CIM revision'}</Button>
         :<Link className="btn outline" to={`/deals/${deal._id}?step=4`}>Open the listing step</Link>}</div>}
       <small className="chat-when">{m.pending?'Sending…':<>{m.role==='user'&&m.by?`${m.by} · `:''}{dateTime(m.createdAt)}</>}</small>
      </div>
     </div>)}
     {busy==='ask'&&<div className="chat-msg assistant typing"><span className="chat-avatar" aria-hidden="true"><Sparkles size={14}/></span><div className="chat-body"><div className="chat-typing" aria-label="Reading the deal material"><i/><i/><i/><span>Reading the deal material…</span></div></div></div>}
     <div ref={end}/>
    </div>
   </div>
   <form className="chat-compose" onSubmit={e=>{e.preventDefault();ask()}}>
    <div className="chat-inputbox">
     <textarea ref={box} value={question} onChange={e=>setQuestion(e.target.value)} placeholder={busy==='voice'?'Transcribing your question…':'Ask about this deal, or ask for a change to the CIM'} rows={1} maxLength={2000} aria-label="Question"
      onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();ask()}}} disabled={busy==='voice'}/>
     <div className="chat-tools"><RecordButton onFile={spoken} compact label="Ask by voice" disabled={!!busy} max={120}/>
      <button type="submit" className="chat-send" disabled={!question.trim()||!!busy} aria-label="Send" title="Send (Enter)"><ArrowUp size={17}/></button></div>
    </div>
    <small className="chat-hint">Enter to send · Shift+Enter for a new line · Answers use only this deal's material.</small>
   </form>
  </div>
 </div>;
}
