import React,{useEffect,useState} from 'react';
import {Navigate,Link,useNavigate} from 'react-router-dom';
import {FileUp,Pencil,Trash2} from 'lucide-react';
import {api,uploadFile,dateTime} from '../lib/api.js';
import {SectionHead,Notice,Loading,Button,StatePill} from '../components/UI.jsx';
import {setLastDeal} from '../lib/menus.js';
import DealSwitcher from '../components/DealSwitcher.jsx';
import RecordButton from '../components/RecordButton.jsx';
import Modal from '../components/Modal.jsx';
import Pagination from '../components/Pagination.jsx';
import {useFitPaged} from '../lib/usePaged.js';
import {clock} from '../lib/recorder.js';

const AUDIO='.webm,.ogg,.m4a,.mp3,.wav,.mp4';

// Voice notes (PORT-09, D64): record or upload a note about the deal; it is transcribed and the broker reviews or
// corrects the transcript. Notes feed the deal chat and the interview material.
export default function VoiceNotes({dealId}){
 const nav=useNavigate(),[deal,setDeal]=useState(null),[notes,setNotes]=useState(null),[msg,setMsg]=useState(null),[busy,setBusy]=useState(''),[editing,setEditing]=useState(null);
 const load=()=>api.get(`/deals/${dealId}/voice`).then(r=>setNotes(r.notes)).catch(e=>setMsg({tone:'error',text:e.message}));
 useEffect(()=>{if(!dealId)return;setDeal(null);setNotes(null);api.get(`/deals/${dealId}`).then(r=>{setDeal(r.deal);setLastDeal(r.deal)}).catch(e=>setMsg({tone:'error',text:e.message}));load()},[dealId]);
 const waiting=(notes||[]).some(n=>n.status==='transcribing');
 useEffect(()=>{if(!waiting)return;const t=setTimeout(load,3000);return()=>clearTimeout(t)},[notes]);
 const pg=useFitPaged(notes||[],{fallback:5,min:2});
 if(!dealId)return <Navigate to="/deals?pick=voice" replace/>;
 if(!deal||!notes)return msg?<Notice tone="error">{msg.text}</Notice>:<Loading/>;
 const send=async file=>{setBusy('up');setMsg(null);try{await uploadFile(`/deals/${deal._id}/voice`,file,'',{purpose:'note'});setMsg({tone:'success',text:'Voice note saved. The transcript appears here in a moment.'});await load()}catch(e){setMsg({tone:'error',text:e.message})}finally{setBusy('')}};
 const remove=async n=>{if(!window.confirm('Remove this voice note? The recording is kept in the audit history.'))return;setBusy(n._id);try{await api.del(`/deals/${deal._id}/voice/${n._id}`);await load()}catch(e){setMsg({tone:'error',text:e.message})}finally{setBusy('')}};
 return <div className="voice-page"><SectionHead kicker={`MORE TOOLS · ${deal.code}`} title="Voice notes" subtitle={<>Spoken notes about <Link to={`/deals/${deal._id}`}>{deal.companyName}</Link>. Each is transcribed for you to check; the deal chat and the seller interview use them.</>} action={<DealSwitcher value={deal._id} onChange={id=>nav(`/tools/voice?deal=${id}`)}/>}/>
  {msg&&<Notice tone={msg.tone} onClose={()=>setMsg(null)}>{msg.text}</Notice>}
  <div className="panel form-panel voice-record"><div><h3>New voice note</h3><small className="muted">Up to 5 minutes. Say the deal facts you want kept: what the seller said, numbers, next steps.</small></div>
   <div className="voice-actions"><RecordButton onFile={send} label="Record a note" disabled={busy==='up'}/>
    <label className={'btn outline file-btn'+(busy==='up'?' busy':'')}><FileUp size={15}/>{busy==='up'?'Saving…':'Upload audio'}<input type="file" accept={AUDIO} hidden disabled={!!busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)send(f)}}/></label></div></div>
  {!notes.length?<p className="muted voice-empty">No voice notes yet.</p>:<>
   <ul className="voice-list" ref={pg.ref} style={pg.style}>{pg.rows.map(n=><li key={n._id} className="voice-row">
    <div className="voice-meta"><b>{dateTime(n.createdAt)}</b><small>{n.by||''}{n.seconds?` · ${clock(n.seconds)}`:''}{n.edited?' · corrected':''}</small>
     <StatePill tone={n.status==='done'?'good':n.status==='failed'?'bad':'amber'}>{n.status==='done'?'Transcribed':n.status==='failed'?'Not transcribed':'Transcribing…'}</StatePill></div>
    <audio controls preload="none" src={`/api/deals/${deal._id}/files/${n.audioFileId}`}/>
    <p className="voice-text clamp2" title={n.transcript||undefined}>{n.status==='failed'?n.blocker:n.transcript||'…'}</p>
    <div className="voice-row-actions">{n.status==='done'&&<Button kind="ghost" onClick={()=>setEditing({...n,draft:n.transcript})}><Pencil size={14}/> Check & correct</Button>}<Button kind="ghost" loading={busy===n._id} onClick={()=>remove(n)}><Trash2 size={14}/> Remove</Button></div>
   </li>)}</ul>
   <Pagination {...pg} onChange={pg.setPage}/></>}
  {editing&&<Modal title="Check the transcript" sub={dateTime(editing.createdAt)} className="voice-modal" onClose={()=>setEditing(null)}
   foot={close=><><Button kind="outline" onClick={close}>Cancel</Button><Button disabled={!editing.draft.trim()} loading={busy==='edit'} onClick={async()=>{setBusy('edit');try{await api.patch(`/deals/${deal._id}/voice/${editing._id}`,{transcript:editing.draft});await load();close()}catch(e){setMsg({tone:'error',text:e.message})}finally{setBusy('')}}}>Save transcript</Button></>}>
   <audio controls src={`/api/deals/${deal._id}/files/${editing.audioFileId}`}/>
   <textarea className="voice-edit" value={editing.draft} onChange={e=>setEditing(x=>({...x,draft:e.target.value}))} rows={10} aria-label="Transcript"/>
  </Modal>}
 </div>;
}
