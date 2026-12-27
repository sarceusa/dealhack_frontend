import React,{useEffect,useState} from 'react';
import {ListChecks} from 'lucide-react';
import {api} from '../lib/api.js';
import {Button,Notice} from './UI.jsx';
import Modal from './Modal.jsx';

// Seller interview follow-ups (INT-06): a window of step 2 (More > Follow-up questions) once the interview is completed.
// Candidates are open rows, unconfirmed prefills and answers under 25 characters. Adding them puts a "Follow-up questions"
// section into the interview and reopens it for re-sending; the seller's answers are kept.
export default function FollowupPanel({deal,setDeal,onClose}){
 const url=`/deals/${deal._id}`;
 const [items,setItems]=useState(null),[chosen,setChosen]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{api.get(`${url}/research`).then(r=>setItems(r.followups||[])).catch(e=>setError(e.message))},[deal._id,deal.interview?.version]);
 const toggle=id=>setChosen(c=>c.includes(id)?c.filter(x=>x!==id):[...c,id]);
 async function add(close){setBusy(true);setError('');try{await api.post(`${url}/interview/followups`,{ids:chosen});const d=await api.get(url);close();setDeal(d.deal)}catch(e){setError(e.message)}finally{setBusy(false)}}
 const n=items?.length||0,all=n>0&&chosen.length===n;
 return <Modal className="followup-modal" title="Ask the seller follow-up questions" sub={n?'Choose what to ask again. The interview reopens for sending; the answers are kept.':undefined} onClose={onClose}
  foot={close=><>{n>0&&<small className="muted">{chosen.length} of {n} chosen</small>}<span className="grow"/><Button kind="outline" onClick={close}>{n?'Cancel':'Close'}</Button>
   {n>0&&<Button loading={busy} disabled={!chosen.length} onClick={()=>add(close)}><ListChecks size={15}/> Add {chosen.length||''} follow-up{chosen.length===1?'':'s'} and reopen</Button>}</>}>
  {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
  {!items?!error&&<p className="muted">Loading…</p>:!n?<p className="muted">None needed: every interview answer is confirmed and substantive.</p>
   :<table className="mini-table"><thead><tr><th><input type="checkbox" aria-label="Choose all" checked={all} onChange={()=>setChosen(all?[]:items.map(f=>f.id))}/></th><th>#</th><th>Question</th><th>Why</th></tr></thead>
     <tbody>{items.map(f=><tr key={f.id} className={chosen.includes(f.id)?'chosen':''}><td><input id={`fu-${f.id}`} type="checkbox" checked={chosen.includes(f.id)} onChange={()=>toggle(f.id)}/></td><td>{f.number}</td>
      <td><label htmlFor={`fu-${f.id}`}><b>{f.question}</b><small>{f.section}{f.answer?` · "${f.answer}"`:''}</small><small className="fu-why">{f.reason}</small></label></td><td><small>{f.reason}</small></td></tr>)}</tbody></table>}
 </Modal>;
}
