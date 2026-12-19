import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';import {createPortal} from 'react-dom';import {AlertCircle,CheckCircle2,Info,LoaderCircle,X} from 'lucide-react';
export function Button({children,kind='primary',loading=false,className='',...props}){return <button className={'btn '+kind+(loading?' is-loading':'')+(className?' '+className:'')} {...props} disabled={props.disabled||loading}>{loading?<LoaderCircle className="spinner" size={15}/>:null}{children}</button>}
// Notice: a message. Errors (and any notice given `toast`) appear as a notification card in the top-right corner instead
// of sitting in the page, so a long error never pushes the layout around, and hide by themselves (information after
// 5 s, errors after 10 s); `action` holds its buttons; an error that must stay in view (a stopped step, an email that
// was not sent) is an alert in the page: `inline`; `inline` keeps one in place. A notification
// inside a dialog shows in that dialog (a modal dialog sits above the page). It stays until closed: its × calls onClose,
// or just hides it when the page gives no onClose.
export function Notice({children,tone='info',onClose,toast,inline,action}){const Icon=tone==='error'?AlertCircle:tone==='success'?CheckCircle2:Info;
 const float=!inline&&(toast||tone==='error');
 const [closed,setClosed]=useState(false),anchor=useRef(null),[host,setHost]=useState(null);
 useLayoutEffect(()=>{if(float)setHost(placeLayer(toastLayer(anchor.current?.closest('dialog')||document.body)))},[float]);
 const close=onClose||(()=>setClosed(true));
 const closeRef=useRef(close);closeRef.current=close;
 useEffect(()=>{if(!float||closed)return;const timer=setTimeout(()=>closeRef.current(),tone==='error'?10000:5000);return()=>clearTimeout(timer)},[float,closed,tone]);
 const message=float?<div className="toast-body"><span>{children}</span>{action&&<div className="toast-actions">{action}</div>}</div>:<span>{children}{action&&<> {action}</>}</span>;
 const box=<div className={'notice '+tone+(float?' toast':'')} role={tone==='error'?'alert':'status'}><Icon size={17}/>{message}{(onClose||float)&&<button type="button" className="plain" onClick={close} aria-label="Close"><X size={16}/></button>}</div>;
 if(!float)return box;
 return <><span ref={anchor} hidden/>{host&&!closed&&createPortal(box,host)}</>}
// On the page, notifications sit in the top-right corner just below the page's bars (the top bar, the steps and a
// document toolbar), so they never cover a toolbar's buttons such as Edit with AI.
function placeLayer(layer){if(layer.parentElement!==document.body)return layer;
 const bottoms=[...document.querySelectorAll('.topbar,.flow-line,.doc-ribbon,.action-dock')].map(e=>e.getBoundingClientRect()).filter(r=>r.height&&r.top<320).map(r=>r.bottom);
 layer.style.top=`${Math.round(Math.max(0,...bottoms)+10)}px`;return layer}
function toastLayer(parent){let layer=[...parent.children].find(c=>c.classList?.contains('toast-layer'));
 if(!layer){layer=document.createElement('div');layer.className='toast-layer';parent.appendChild(layer)}return layer}
export function Field({label,hint,required,children,wide}){return <label className={'formfield '+(wide?'wide':'')}><span className="fieldlabel">{label}{required&&<b> *</b>}</span>{children}{hint&&<small>{hint}</small>}</label>}
export function TextField({label,value,onChange,placeholder='',type='text',required=false,wide=false,hint,rows,disabled,maxLength,...props}){return <Field {...{label,required,wide,hint}}>{rows?<textarea {...props} required={required} disabled={disabled} rows={rows} maxLength={maxLength} value={value??''} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/>:<input {...props} required={required} disabled={disabled} type={type} maxLength={maxLength} value={value??''} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/>}</Field>}
export function SelectField({label,value,onChange,options,required=false}){return <Field label={label} required={required}><select value={value??''} onChange={e=>onChange(e.target.value)} required={required}>{options.map(o=><option key={o} value={o}>{o}</option>)}</select></Field>}
export function Stat({label,value,sub}){return <div className="stat"><span>{label}</span><strong>{value}</strong><small>{sub}</small></div>}
export function StatePill({children,tone='muted'}){return <span className={'pill '+tone}>{children}</span>}
export function Empty({title,body,action}){return <div className="empty"><div className="empty-icon">✦</div><strong>{title}</strong><p>{body}</p>{action}</div>}
export function SectionHead({kicker,title,subtitle,action}){return <header className="section-head"><div><span className="eyebrow">{kicker}</span><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{action&&<div className="section-actions">{action}</div>}</header>}
export function Loading(){return <div className="loading"><LoaderCircle className="spinner" size={24}/> Loading DealHack…</div>}
export function Count({value,max}){return <span className={'counter '+(Number(value)>Number(max)?'bad':'')}>{value}/{max}</span>}
// Validity model (prototype G1.6.2): shows why an earlier approval no longer applies and where to fix it.
export function StaleBanner({entry,label,go}){if(!entry||entry.state!=='stale')return null;return <div className="notice warn stale-banner" role="alert"><AlertCircle size={17}/><span><b>{label} is out of date.</b> {entry.reason}</span>{go&&entry.step&&<button className="plain-link" onClick={()=>go(entry.step)}>Go to step {entry.step}</button>}</div>}
export const VALIDITY_TONE={current:'good',stale:'error',pending:'amber',missing:'muted'};
export const VALIDITY_LABEL={current:'Current',stale:'Stale',pending:'Pending',missing:'Not started'};
export function ValidityPill({entry}){const s=entry?.state||'missing';return <StatePill tone={VALIDITY_TONE[s]}>{VALIDITY_LABEL[s]}</StatePill>}
// Save indicator shared by the step forms: Saving / Saved / Save failed / Retry pending.
export function SaveState({state}){if(!state||state.status==='idle')return null;const text={saving:'Saving…',saved:'Saved',failed:'Save failed',retry:'Save failed · retrying once…'}[state.status];const tone={saving:'muted',saved:'good',failed:'error',retry:'amber'}[state.status];return <span className="save-state" title={state.error||''}><StatePill tone={tone}>{text}</StatePill>{state.status==='saved'&&state.at&&<small>{new Date(state.at).toLocaleTimeString()}</small>}</span>}
// Shared unsaved-changes banner: shown while an editor holds edits that are not on the server yet.
export function UnsavedBanner({dirty,state,auto}){if(!dirty&&state?.status!=='failed')return null;
 return <div className={'unsaved-banner'+(state?.status==='failed'?' failed':'')} role="status">{state?.status==='failed'?`Not saved: ${state.error||'save failed'}`:auto?'Unsaved changes · saving automatically…':'Unsaved changes · save before leaving this page'}</div>}
