import React,{useState} from 'react';
import {Sparkles,X} from 'lucide-react';
import {api} from '../lib/api.js';
import {Button,Notice} from './UI.jsx';
import {defaultChosen,describeOperation} from '../lib/interviewAiEdit.js';

// The AI editing box of the interview editor (Track A5). The broker says what to change; the AI's proposed changes are
// listed with a tick box each, and "Apply" makes the ticked ones in the document, which then saves itself. Nothing
// changes before Apply. Removing a question that has an answer stays unticked until the broker ticks it. The AI sees
// the questions, never the answers.
const EXAMPLES='For example: Add three questions about inventory and suppliers · Reword this section in plain English · Move the website questions into Marketing';

export default function AiEditBox({dealId,rows,activeSection,flush,onApply,onClose}){
 const [instruction,setInstruction]=useState(''),[scope,setScope]=useState(activeSection?'section':'all'),[asking,setAsking]=useState(false),[error,setError]=useState('');
 const [proposal,setProposal]=useState(null),[chosen,setChosen]=useState(()=>new Set());
 const section=scope==='section'?activeSection:null;
 // Unsaved edits are saved first, so the AI proposes changes to what is on the page.
 async function ask(){if(!instruction.trim())return;setError('');setAsking(true);setProposal(null);
  try{await flush();const r=await api.post(`/deals/${dealId}/interview/ai-edit`,{instruction,...(section?{section}:{})});setProposal(r);setChosen(defaultChosen(r.operations))}
  catch(e){setError(e.message)}finally{setAsking(false)}}
 const toggle=i=>setChosen(c=>{const next=new Set(c);if(next.has(i))next.delete(i);else next.add(i);return next});
 const apply=()=>{onApply(proposal.operations.filter((_,i)=>chosen.has(i)));setProposal(null);setInstruction('')};
 const left=proposal?.dropped||[];
 return <section className="ai-edit-box" aria-label="Edit with AI">
  <div className="ai-edit-head"><h4><Sparkles size={15}/> Edit with AI</h4><small>The AI proposes changes to the questions; you choose which to apply. It never sees or writes answers.</small><button type="button" className="plain" onClick={onClose} aria-label="Close Edit with AI"><X size={16}/></button></div>
  <textarea value={instruction} onChange={e=>setInstruction(e.target.value)} rows={2} maxLength={1000} placeholder={EXAMPLES} aria-label="What should the AI change?"
   onKeyDown={e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))ask()}}/>
  <div className="ai-edit-actions">
   <label><span>Change</span><select value={scope} onChange={e=>setScope(e.target.value)} aria-label="Which part to change">
    {activeSection&&<option value="section">This section: {activeSection}</option>}<option value="all">The whole interview</option></select></label>
   <Button onClick={ask} loading={asking} disabled={!instruction.trim()}><Sparkles size={15}/> {asking?'Asking the AI…':'Propose changes'}</Button>
  </div>
  {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
  {proposal&&<div className="ai-edit-proposal">
   {proposal.summary&&<p className="ai-edit-summary">{proposal.summary}</p>}
   {proposal.operations.length?<ul className="ai-edit-list">{proposal.operations.map((op,i)=><li key={i} className={op.op==='remove'&&op.answered?'warn':undefined}>
    <label><input type="checkbox" checked={chosen.has(i)} onChange={()=>toggle(i)}/><span>{describeOperation(op,rows)}{op.op==='remove'&&op.answered&&<small> Tick to remove it anyway.</small>}</span></label></li>)}</ul>
    :<p className="muted">The AI proposed no changes. Try saying it another way.</p>}
   {left.length>0&&<details className="ai-edit-left"><summary>{left.length} proposed change{left.length===1?' was':'s were'} left out</summary><ul>{left.map((d,i)=><li key={i}>{d}</li>)}</ul></details>}
   <div className="tool-actions">{proposal.operations.length>0&&<Button onClick={apply} disabled={!chosen.size}>Apply {chosen.size} change{chosen.size===1?'':'s'}</Button>}<Button kind="outline" onClick={()=>setProposal(null)}>Discard</Button></div>
  </div>}
 </section>;
}
