import React,{useEffect,useRef,useState} from 'react';
import {ListChecks,X} from 'lucide-react';
import {api} from '../lib/api.js';
import {Button,Notice} from './UI.jsx';

// Seller interview follow-ups (INT-06), shown in step 2 once the seller has submitted. Candidates are open rows,
// unconfirmed prefills and answers under 25 characters. Adding them puts a "Follow-up questions" section into the
// interview and reopens it for approval and re-sending; the seller's answers are kept.
// The step's side pane holds a small card (how many are suggested); the list itself opens in a modal (a native
// <dialog>: focus stays inside it, Esc closes it, and inside the read-only fieldset its controls stay disabled).
export default function FollowupPanel({deal,setDeal}){
 const url=`/deals/${deal._id}`,dialog=useRef(null);
 const [items,setItems]=useState(null),[chosen,setChosen]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{api.get(`${url}/research`).then(r=>setItems(r.followups||[])).catch(e=>setError(e.message))},[deal._id,deal.interview?.version]);
 const toggle=id=>setChosen(c=>c.includes(id)?c.filter(x=>x!==id):[...c,id]);
 const open=()=>{setError('');dialog.current?.showModal()},close=()=>dialog.current?.close();
 async function add(){setBusy(true);setError('');try{const r=await api.post(`${url}/interview/followups`,{ids:chosen});setItems(r.followups||[]);setChosen([]);const d=await api.get(url);close();setDeal(d.deal)}catch(e){setError(e.message)}finally{setBusy(false)}}
 if(!items)return error?<Notice tone="error" inline>{error}</Notice>:null;
 const all=chosen.length===items.length&&items.length>0,n=items.length;
 return <section className="pane-card followup-card" aria-label="Follow-up questions">
  <h4><ListChecks size={15}/> Follow-up questions</h4>
  {n?<><p className="pane-help">{n} suggested: unanswered questions, unconfirmed prefills and very short answers.</p>
   <Button kind="outline" onClick={open}>Ask the seller follow-up questions</Button></>
   :<p className="pane-help">None needed: every interview answer is confirmed and substantive.</p>}
  <dialog ref={dialog} className="modal followup-modal" aria-labelledby="followup-title" onClose={()=>setError('')}>
   <header className="modal-head"><div><h3 id="followup-title">Ask the seller follow-up questions</h3>
    <p>Choose the questions to ask again. They are added to the interview as a "Follow-up questions" section; the interview then reopens for approval and re-sending, and the seller's answers are kept.</p></div>
    <button type="button" className="iconbtn" aria-label="Close" title="Close" onClick={close}><X size={16}/></button></header>
   <div className="modal-body">
    {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
    <table className="mini-table"><thead><tr><th><input type="checkbox" aria-label="Choose all" checked={all} onChange={()=>setChosen(all?[]:items.map(f=>f.id))}/></th><th>#</th><th>Question</th><th>Why</th></tr></thead>
     <tbody>{items.map(f=><tr key={f.id} className={chosen.includes(f.id)?'chosen':''}><td><input id={`fu-${f.id}`} type="checkbox" checked={chosen.includes(f.id)} onChange={()=>toggle(f.id)}/></td><td>{f.number}</td>
      <td><label htmlFor={`fu-${f.id}`}><b>{f.question}</b><small>{f.section}{f.answer?` · "${f.answer}"`:''}</small><small className="fu-why">{f.reason}</small></label></td><td><small>{f.reason}</small></td></tr>)}</tbody></table>
   </div>
   <footer className="modal-foot"><small className="muted">{chosen.length} of {n} chosen</small><span className="grow"/>
    <Button kind="outline" onClick={close}>Cancel</Button>
    <Button loading={busy} disabled={!chosen.length} onClick={add}><ListChecks size={15}/> Add {chosen.length||''} follow-up{chosen.length===1?'':'s'} and reopen</Button></footer>
  </dialog>
 </section>;
}
