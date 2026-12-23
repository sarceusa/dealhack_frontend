import React,{useMemo,useState} from 'react';
import {api,money} from '../lib/api.js';
import {Button,Notice,TextField,StatePill} from '../components/UI.jsx';
import {ActionDock} from '../components/StepKit.jsx';
import {RefreshCcw,CheckCircle2} from 'lucide-react';

// Mirrors collateral/relaunch.py plan(): the server validates the same way and has the final say.
const AREAS=[['financials','Financial figures','Revenue, earnings or add-backs changed'],['operations','Operations & team','Staffing, suppliers, processes'],['ownership','Ownership & transition','Owner role, hours, transition terms'],['price','Asking price','A new asking price']];
const LABEL=Object.fromEntries(AREAS.map(([k,l])=>[k,l]));
const REOPEN={operations:'Operations & team answers',ownership:'Ownership & transition answers'};
export function relaunchPlan({material,areas,price}){
  const errors=[];const value=String(price||'').replace(/[$,\s]/g,'');const number=value===''?null:Number(value);
  if(material&&!areas.length)errors.push('Choose what changed (at least one area) for a relaunch with material changes');
  if(areas.length&&!material)errors.push('Change areas were chosen but the relaunch is marked as having no material changes');
  if(number!==null&&!(number>0))errors.push('The new asking price must be a number greater than zero');
  else if(areas.includes('price')&&number===null)errors.push('Enter the new asking price');
  else if(number!==null&&!areas.includes('price'))errors.push('A new asking price was entered: tick "Asking price" as a changed area');
  const revokeCim=areas.some(a=>a!=='price');
  return {ok:!errors.length,errors,price:number,revokeCim,financialReReview:areas.includes('financials'),reopen:areas.filter(a=>REOPEN[a]).map(a=>REOPEN[a]),nextStep:revokeCim?3:4};
}

export default function Relaunch({deal,updateFrom,saveAction,busy,go}){
  const [material,setMaterial]=useState(false),[areas,setAreas]=useState([]),[price,setPrice]=useState(''),[notes,setNotes]=useState(''),[serverErrors,setServerErrors]=useState([]);
  const plan=useMemo(()=>relaunchPlan({material,areas,price}),[material,areas,price]);
  const toggle=a=>setAreas(x=>x.includes(a)?x.filter(y=>y!==a):[...x,a]);
  const latest=deal.relaunches?.[deal.relaunches.length-1];
  async function relaunch(){setServerErrors([]);await saveAction(async()=>{try{const r=await api.post(`/deals/${deal._id}/relaunch`,{materialChanges:material,areas,newAskingPrice:price||null,notes});updateFrom(r);setAreas([]);setPrice('');setNotes('');setMaterial(false);go(r.nextStep||plan.nextStep)}catch(e){if(e.data?.errors)setServerErrors(e.data.errors);throw e}})}
  async function confirm(area){await saveAction(async()=>{const r=await api.post(`/deals/${deal._id}/relaunch/reopen/${area}/confirm`);updateFrom(r)})}
  const effects=[
    [plan.revokeCim?'bad':'good',plan.revokeCim?'The approved CIM is withdrawn and must be rebuilt and approved again (step 3).':'The approved CIM is kept.'],
    ...(plan.financialReReview?[['bad','The financials return for review and approval before the CIM is rebuilt.']]:[]),
    ...plan.reopen.map(r=>['bad',`Reopened: ${r}. Update them, then confirm below. The CIM cannot be approved until confirmed.`]),
    ...(plan.price?[['good',`Asking price becomes ${money(plan.price)} (fixed price). The BBS tier is recalculated.`]]:[]),
    ['amber','Fresh listing content is required. It must be under 60% similar to the previous launch.'],
    ['amber',`Next step: ${plan.nextStep===3?'Step 3 · Financials & CIM':'Step 4 · Listing content'}`],
  ];
  // The step bar (title, earlier relaunches, RELAUNCH DEAL), the relaunch form as a document, and the rail: what will
  // happen and the relaunch history.
  return <div className="stack relaunch-doc">
    <div className="panel form-panel step-panel relaunch-step">
      <ActionDock lead={<><h3>Relaunch existing deal</h3><StatePill>{deal.relaunches?.length||0} previous relaunches</StatePill></>} ready={plan.ok?'Ready to relaunch':undefined}>
        <Button onClick={relaunch} loading={busy} disabled={!plan.ok}><RefreshCcw size={16}/> RELAUNCH DEAL</Button>
      </ActionDock>
      <div className="step-workspace">
        <div className="step-main">
          <div className="doc-sheet relaunch-sheet">
            <p className="sheet-intro">Preserve version history and review refreshed listing materials.</p>
            <div className="option-box"><b>Has any material information changed?</b>
        <label className="radio-row"><input name="material" type="radio" checked={!material} onChange={()=>{setMaterial(false);setAreas([]);setPrice('')}}/><span><strong>No material changes</strong><small>Retain the reviewed CIM and prepare fresh listing language.</small></span></label>
        <label className="radio-row"><input name="material" type="radio" checked={material} onChange={()=>setMaterial(true)}/><span><strong>Yes, material information changed</strong><small>Choose what changed. Only the affected work is redone.</small></span></label>
      </div>
            {material&&<div className="option-box relaunch-areas"><b>What changed?</b>{AREAS.map(([key,label,hint])=><label className="checkbox-row" key={key}><input type="checkbox" checked={areas.includes(key)} onChange={()=>toggle(key)}/> <span><strong>{label}</strong> <small className="muted">{hint}</small></span></label>)}
        {areas.includes('price')&&<TextField label="New asking price (USD)" value={price} onChange={setPrice} placeholder="e.g. 2,450,000"/>}</div>}
            <TextField label="Changes or relaunch instructions" rows={4} wide value={notes} onChange={setNotes} placeholder="Document new information, timing, positioning, and what should change…"/>
            {serverErrors.length>0&&<Notice tone="error" inline>{serverErrors.join(' · ')}</Notice>}
            <small className="muted">Relaunch history remains attached to this deal record.</small>
          </div>
          {latest?.reopen?.length>0&&<div className="doc-sheet reopen-sheet"><h3>Reopened by relaunch #{latest.number}</h3><p className="muted">Update these Seller Interview answers in step 2, then confirm them here.</p>{latest.reopen.map(r=><div className="history-entry reopen-row" key={r.area}><span><b>{r.label}</b> <StatePill tone={r.status==='confirmed'?'good':'amber'}>{r.status==='confirmed'?`Confirmed by ${r.by}`:'Open'}</StatePill></span>{r.status!=='confirmed'&&<span className="tool-actions"><Button kind="outline" onClick={()=>go(2)}>Open step 2</Button><Button onClick={()=>confirm(r.area)} loading={busy}><CheckCircle2 size={15}/> Confirm updated</Button></span>}</div>)}</div>}
        </div>
        <aside className="step-rail" aria-label="What will happen and relaunch history">
          <section className="rail-card"><div className="relaunch-preview" data-testid="relaunch-preview"><b>What will happen</b>{plan.ok?<ul>{effects.map(([tone,text],i)=><li key={i} className={`tone-${tone}`}>{text}</li>)}</ul>:<ul>{plan.errors.map(e=><li key={e} className="tone-bad">{e}</li>)}</ul>}</div></section>
          <section className="rail-card relaunch-history"><h4>Relaunch history</h4>
            {deal.relaunches?.length>0?<ol>{[...deal.relaunches].reverse().map(x=><li key={x.number}><b>#{x.number} · {new Date(x.createdAt).toLocaleDateString()}</b>
              <span>{x.areas?.length?x.areas.map(a=>LABEL[a]||a).join(', '):x.materialChanges?'Material changes':'No material changes'}{x.newAskingPrice?` · ${money(x.newAskingPrice)}`:''}</span>{x.notes&&<small>{x.notes}</small>}</li>)}</ol>
            :<p className="muted">No relaunches yet.</p>}
          </section>
        </aside>
      </div>
    </div>
  </div>
}
