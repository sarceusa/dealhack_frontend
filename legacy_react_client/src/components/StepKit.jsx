import React,{useLayoutEffect,useRef} from 'react';
import {useSearchParams} from 'react-router-dom';
import BottomBar from './BottomBar.jsx';
import {Check,AlertCircle,Info,ChevronRight,LoaderCircle} from 'lucide-react';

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

// The step's bar, at the top of the step and sticky under the app's top bar: one row with the step's title or tabs
// (lead), why the primary action is not available yet (reasons) or that it is ready, its status and, at the
// right, what is not a main button (tools: the downloads). The step's main buttons (children) are in the bar at the
// bottom of the screen (BottomBar, D113, D119).
// reasons: [{text,onClick?}] — empty → "ready".
// Its height is published as --dock-h so the step's rails can stick right under it.
export function ActionDock({lead,status,reasons=[],ready,tools,children}){
 const ref=useRef(null);
 useLayoutEffect(()=>{const el=ref.current,root=document.documentElement;if(!el||typeof ResizeObserver==='undefined')return;
  const set=()=>root.style.setProperty('--dock-h',`${getComputedStyle(el).position==='sticky'?el.offsetHeight:0}px`);
  const ro=new ResizeObserver(set);ro.observe(el);set();return()=>{ro.disconnect();root.style.removeProperty('--dock-h')}},[]);
 // D105: why the primary action waits (reasons) or that it is ready sits on the title row, not on a row of its own.
 const info=reasons.length?<div className="dock-info dock-reasons"><span className="dock-reasons-label"><AlertCircle size={13}/> To continue:</span>{reasons.map(r=>r.onClick
    ?<button type="button" key={r.text} className="dock-chip link" onClick={r.onClick}>{r.text}<ChevronRight size={12}/></button>
    :<span key={r.text} className="dock-chip">{r.text}</span>)}</div>
   :ready?<div className="dock-info"><div className="dock-ready" title={typeof ready==='string'?ready:undefined}><Check size={13} strokeWidth={3}/> <span>{ready}</span></div></div>:null;
 return <div ref={ref} className="action-dock" role="region" aria-label="Step actions">
  <div className="dock-row">{lead&&<div className="dock-lead">{lead}</div>}{info}<div className="dock-status">{status}</div>{tools&&<div className="dock-actions" data-testid="dock-tools">{tools}</div>}</div>
  {children&&<BottomBar label="Step actions">{children}</BottomBar>}
 </div>;
}

// The step's progress track: [{label, state:'done'|'current'|'todo'|'bad'}] and an optional note. A row under the step's
// bar, or a vertical list when placed in a rail card (.rail-track).
export function StepTrack({items,note}){
 return <div className="step-track"><ol>{items.map((t,i)=><li key={i} className={t.state} title={t.detail||undefined}><span className="track-dot">{t.state==='done'?<Check size={10} strokeWidth={3.5}/>:null}</span>{t.label}</li>)}</ol>{note&&<span className="track-note">{note}</span>}</div>;
}

// Stale / warning / error notices of a step, grouped into one compact box. Hidden when every child renders nothing.
export function AttentionList({children}){return <div className="attention-list">{children}</div>}

// A step's lasting state (an AI run in progress, a failed run, an out-of-date approval): one compact alert at the top of
// the document column, the same on every step. It has no buttons: the action that fixes it is in the step's toolbar
// (ActionDock). Results of an action are notifications (Notice toast), not step alerts.
export function StepAlert({tone='info',busy=false,title,children,testId}){
 const Icon=busy?LoaderCircle:tone==='error'?AlertCircle:Info;
 return <div className={'step-alert '+tone} role={tone==='error'?'alert':'status'} data-testid={testId}><Icon size={15} className={busy?'spinner':undefined}/><p>{title&&<b>{title}</b>}{title&&children?' ':''}{children}</p></div>}

export function HowTo({title='How this step works',children}){
 return <details className="howto"><summary><Info size={14}/> {title}</summary><div className="howto-body">{children}</div></details>;
}
