import React from 'react';
import {useSearchParams} from 'react-router-dom';
import {Check,AlertCircle,Info,ChevronRight} from 'lucide-react';

// Shared layout pieces for the long workspace steps (3–5): tabs inside a step, a sticky action dock that always
// shows the next action and why it is blocked, a compact attention box and a collapsible "how this works" hint.

// The active tab lives in the URL (?part=) so a refresh keeps it; an unknown value falls back to `fallback`.
export function usePart(keys,fallback){
 const [params,setParams]=useSearchParams();const p=params.get('part');const part=keys.includes(p)?p:fallback;
 const set=k=>{const next=new URLSearchParams(params);next.set('part',k);setParams(next,{replace:true})};
 return [part,set];
}

// tabs: [{key,label,mark?:{tone:'good'|'bad'|'muted',text?}}]
export function StepTabs({tabs,part,onChange}){
 return <div className="step-tabs" role="tablist">{tabs.map((t,i)=><button type="button" role="tab" key={t.key} aria-selected={part===t.key} className={'step-tab'+(part===t.key?' current':'')} onClick={()=>onChange(t.key)}>
  <span className="step-tab-n">{i+1}</span><span className="step-tab-label">{t.label}</span>{t.mark&&<Mark {...t.mark}/>}</button>)}</div>;
}
function Mark({tone='muted',text}){
 return <i className={'step-mark '+tone}>{tone==='good'&&!text?<Check size={12} strokeWidth={3}/>:tone==='bad'&&!text?'!':text}</i>;
}

// Pane that stays mounted while hidden, so unsaved edits survive a tab switch.
export function Pane({show,children}){return <div className="step-pane" hidden={!show}>{children}</div>}

// reasons: [{text,onClick?}] — why the primary action is not available yet. Empty → "ready".
export function ActionDock({status,reasons=[],ready,children}){
 return <div className="action-dock" role="region" aria-label="Step actions">
  <div className="dock-info"><div className="dock-status">{status}</div>
   {reasons.length?<div className="dock-reasons"><span className="dock-reasons-label"><AlertCircle size={13}/> To continue:</span>{reasons.map(r=>r.onClick
    ?<button type="button" key={r.text} className="dock-chip link" onClick={r.onClick}>{r.text}<ChevronRight size={12}/></button>
    :<span key={r.text} className="dock-chip">{r.text}</span>)}</div>
    :ready?<div className="dock-ready"><Check size={13} strokeWidth={3}/> {ready}</div>:null}</div>
  <div className="dock-actions">{children}</div>
 </div>;
}

// Stale / warning / error notices of a step, grouped into one compact box. Hidden when every child renders nothing.
export function AttentionList({children}){return <div className="attention-list">{children}</div>}

export function HowTo({title='How this step works',children}){
 return <details className="howto"><summary><Info size={14}/> {title}</summary><div className="howto-body">{children}</div></details>;
}
