import React,{useEffect,useState} from 'react';
import {ListChecks} from 'lucide-react';
import {api} from '../lib/api.js';
import {Button,Notice} from './UI.jsx';

// Seller interview follow-ups (INT-06), shown in step 2 once the seller has submitted. Candidates are open rows,
// unconfirmed prefills and answers under 25 characters. Adding them puts a "Follow-up questions" section into the
// interview and reopens it for approval and re-sending; the seller's answers are kept.
export default function FollowupPanel({deal,setDeal}){
 const url=`/deals/${deal._id}`;
 const [items,setItems]=useState(null),[chosen,setChosen]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{api.get(`${url}/research`).then(r=>setItems(r.followups||[])).catch(e=>setError(e.message))},[deal._id,deal.interview?.version]);
 const toggle=id=>setChosen(c=>c.includes(id)?c.filter(x=>x!==id):[...c,id]);
 async function add(){setBusy(true);setError('');try{const r=await api.post(`${url}/interview/followups`,{ids:chosen});setItems(r.followups||[]);setChosen([]);const d=await api.get(url);setDeal(d.deal)}catch(e){setError(e.message)}finally{setBusy(false)}}
 if(!items)return error?<Notice tone="error">{error}</Notice>:null;
 const all=chosen.length===items.length&&items.length>0;
 return <details className="followup-panel">
  <summary><b>Ask the seller follow-up questions</b> <small className="muted">{items.length?`${items.length} suggested`:'none suggested'}</small></summary>
  {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
  <p className="muted small-line">Suggested: unanswered questions, unconfirmed prefills and answers under 25 characters. The chosen ones are added as a "Follow-up questions" section; the interview then reopens for approval and re-sending.</p>
  {items.length?<><div className="scroll-box"><table className="mini-table"><thead><tr><th/><th>#</th><th>Question</th><th>Why</th></tr></thead><tbody>{items.map(f=><tr key={f.id}><td><input type="checkbox" aria-label={`Choose question ${f.number}`} checked={chosen.includes(f.id)} onChange={()=>toggle(f.id)}/></td><td>{f.number}</td><td><b>{f.question}</b><br/><small className="muted">{f.section}{f.answer?` · "${f.answer}"`:''}</small></td><td><small>{f.reason}</small></td></tr>)}</tbody></table></div>
  <div className="tool-actions followup-actions"><Button kind="outline" onClick={()=>setChosen(all?[]:items.map(f=>f.id))}>{all?'Clear':'Select all'}</Button><Button loading={busy} disabled={!chosen.length} onClick={add}><ListChecks size={15}/> Add {chosen.length||''} follow-up{chosen.length===1?'':'s'} and reopen</Button></div></>
  :<p className="muted">Every interview answer is confirmed and substantive.</p>}
 </details>;
}
