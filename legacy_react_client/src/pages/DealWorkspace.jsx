import React,{useEffect,useState} from 'react';import {createPortal} from 'react-dom';import {useParams,useNavigate,useSearchParams,useLocation} from 'react-router-dom';
import {Lock,Check,ChevronRight,ChevronDown,ArrowLeftRight,LayoutGrid,ClipboardList,FileText,ChartNoAxesColumn,CalendarDays,Info,Zap,Pencil,ShieldCheck} from 'lucide-react';import Avatar from '../components/Avatar.jsx';
import {api,STAGES,dateTime} from '../lib/api.js';import DealStatus from '../components/DealStatus.jsx';import {Notice,Loading,Button,StatePill,ValidityPill,VALIDITY_LABEL,VALIDITY_TONE} from '../components/UI.jsx';
const STEP_KEYS={2:['interview','invite'],3:['finReview','cim'],4:['listing'],5:['schedule','package']};
const ASIDE=[['research','Research (advisory)'],['interview','Interview'],['invite','Seller invite'],['finReview','Financial review'],['cim','CIM'],['listing','Listing content'],['schedule','Launch schedule'],['package','Admin package']];
// What each step is about: on the overview under the deal path, and on a step page in the header's "About this step".
const ABOUT=['All intake details are collected when creating the deal. You can review them here.','Edit and approve the interview, then SEND INTERVIEW TO CLIENT. The button turns green with the time once the email provider has accepted the email.','The CIM is produced automatically from the submitted interview and the approved financials (Financial dashboard). Review it page by page, request changes, regenerate and approve. Later changes to the financials or interview make the approval stale.','The AI drafts the Marketplace description, titles and Company Overview from the approved CIM. Review and edit them, then approve only verified, anonymized copy.','Approving the listing content reserved the next free email blast slot and sent the Listing Info for Admin. Change the date, channels or extra dates here; the package goes out again marked (Updated). Administrators can override the BBS tier with a reason and evidence.','Start a new listing revision, preserving approved historical material.'];
import InterviewEditor from './InterviewEditor.jsx';import CimReview from './CimReview.jsx';import FinancialReview from './FinancialReview.jsx';import Listings from './Listings.jsx';import Launch from './Launch.jsx';import Relaunch from './Relaunch.jsx';import Research from './Research.jsx';import BuyerQa from './BuyerQa.jsx';import Delivery from './Delivery.jsx';
import {useAuth,useCrumbSlot,useTopSlot} from '../App.jsx';import AccessDenied from './AccessDenied.jsx';import {setLastDeal,setLastStep,stepOpen,maxStep,lockReason} from '../lib/menus.js';import {Link} from 'react-router-dom';import IntakeEdit,{RegenerateButton} from './IntakeEdit.jsx';
// Sidebar More-tools alias: Completeness score is a section of the Research tool. (Interview follow-ups moved
// into step 2; an old ?view=followups link falls back to the step.)
const RESEARCH_VIEWS=['completeness'];
export const TOOLS=[['financials','Financial dashboard',ChartNoAxesColumn],['research','Research & completeness',ClipboardList],['qa','Buyer Q&A',FileText],['delivery','Delivery bundle',CalendarDays]];
// A step's caption on the Deal path: the least settled approval state among the step's approvals (step 1: the intake),
// in the words the rest of the app uses (Current, Stale, Pending, Not started), or Locked. Step 6 has no approval.
const WORST=['stale','pending','missing','current'];
// The steps' short names, used by the workflow status line when it has no room for every full name (CSS picks).
const SHORT_STAGES=['Create','Interview','CIM','Listing','Launch','Relaunch'];
function stepState(deal,n){if(!stepOpen(deal,n))return 'locked';const keys=n===1?['intake']:STEP_KEYS[n]||[];if(!keys.length)return null;return WORST.find(s=>keys.some(k=>(deal.validity?.[k]?.state||'missing')===s))}
// A menu that closes when one of its items is chosen (a <details> pop-over, like the editor's More menu).
const closeOnPick=e=>{if(e.target.closest('.menu-pop button'))e.currentTarget.open=false};
// On a wide screen a step page's header (the deal, the page, its status, the six steps, Tools) is the top bar itself.
// Below this width the top bar has no room for it, and the header is a slim row under the top bar instead.
const WIDE_HEADER='(min-width:1201px)';
function useWideHeader(){const [wide,setWide]=useState(()=>typeof window!=='undefined'&&!!window.matchMedia?.(WIDE_HEADER).matches);
 useEffect(()=>{const q=window.matchMedia?.(WIDE_HEADER);if(!q)return;const on=()=>setWide(q.matches);on();q.addEventListener('change',on);return ()=>q.removeEventListener('change',on)},[]);return wide}

export default function DealWorkspace(){const {user}=useAuth(),crumbSlot=useCrumbSlot(),topSlot=useTopSlot(),wideHeader=useWideHeader(),[denied,setDenied]=useState(false),{dealId}=useParams(),navigate=useNavigate(),location=useLocation(),[params,setParams]=useSearchParams();const [deal,setDeal]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[info,setInfo]=useState(location.state?.warning||''),[hint,setHint]=useState('');
 let step=Math.min(6,Math.max(1,Number(params.get('step')||2)||2));const view=TOOLS.some(t=>t[0]===params.get('view'))||RESEARCH_VIEWS.includes(params.get('view'))?params.get('view'):null;const toolTab=RESEARCH_VIEWS.includes(view)?'research':view;
 const load=async()=>{try{const r=await api.get(`/deals/${dealId}`);setDeal(r.deal);setLastDeal(r.deal);setDenied(false)}catch(e){setError(e.message);setDenied(e.status===403||e.status===404)}};
 useEffect(()=>{setDeal(null);load()},[dealId]);
 // On narrow screens the Deal path scrolls sideways: keep the current step in view.
 // Centre the current step in a deal path that scrolls sideways (phones). Only the path's own strip moves: scrollIntoView
 // would also scroll the page sideways, as the overview's current step can be the last one.
 useEffect(()=>{const item=document.querySelector('.stepnav-item.current'),nav=item?.parentElement;if(!nav||nav.scrollWidth<=nav.clientWidth)return;const r=item.getBoundingClientRect(),n=nav.getBoundingClientRect();nav.scrollLeft+=r.left+r.width/2-(n.left+n.width/2)},[step,deal?._id,view]);useEffect(()=>{if(!view)setLastStep(dealId,step)},[dealId,step,view]);
 const openTool=v=>{setInfo('');setError('');setParams({step:String(step),view:v})};const go=n=>{setInfo('');setError('');setParams({step:String(n)});window.scrollTo({top:0,behavior:'smooth'})};
 const updateFrom=(response)=>{if(response?.deal)setDeal(response.deal);if(response?.notice)setInfo(response.notice)};
 const saveAction=async(action)=>{setBusy(true);setError('');setInfo('');try{return await action()}catch(e){setError(e.message)}finally{setBusy(false)}};
 useEffect(()=>{if(!hint)return;const t=setTimeout(()=>setHint(''),6000);return ()=>clearTimeout(t)},[hint]);if(!deal&&!error)return <Loading/>;if(!deal&&denied)return <AccessDenied/>;
 // A locked step asked for by a link, a bookmark or the last-viewed step opens the furthest open step instead.
 const asked=step,clamped=!!deal&&!view&&!stepOpen(deal,step);if(clamped)step=maxStep(deal);const readOnly=!!deal&&user.role==="owner"&&deal.brokerId!==user.id;
 // Two page layouts. The overview (step 1) and the four tools are a record page: record header, record tabs, and on the
 // overview the Deal path, the intake and the side rail. Steps 2–6 are document pages: one slim header (the deal, the
 // page, its status, the six steps, Tools) above the step's own bar, its document and its review rail.
 const toolName=view?TOOLS.find(t=>t[0]===toolTab)?.[1]:null;const docMode=!!deal&&!view&&step>=2;
 const pathButton=(title,index,labelled)=>{const n=index+1,open=stepOpen(deal,n),done=n<maxStep(deal),here=docMode?n===step:n===maxStep(deal),state=labelled&&stepState(deal,n);
  return <button key={title} type="button" className={'stepnav-item'+(here?' current':'')+(open?'':' locked')+(done?' done':'')} aria-disabled={!open||undefined} aria-current={here?'step':undefined} onClick={()=>open?go(n):(setError(''),setHint(lockReason(deal,n)))} title={open?((STEP_KEYS[n]||[]).map(k=>deal.validity?.[k]).filter(v=>v?.state==='stale').map(v=>v.reason).join(' ')||(labelled?(done?'Done':undefined):title)):lockReason(deal,n)}>
   <span className="path-dot">{open?(done&&!here?<Check size={labelled?13:11} strokeWidth={3}/>:n):<Lock size={labelled?11:10}/>}</span>{labelled?<strong>{title}</strong>:<strong><span className="nm-full">{title}</span><span className="nm-short">{SHORT_STAGES[index]}</span></strong>}
   {labelled&&(state?<small className={'path-cap '+(state==='locked'?'muted':VALIDITY_TONE[state])}>{state==='locked'?'Locked':done&&state==='current'?'Completed':VALIDITY_LABEL[state]}</small>:<small className="path-cap muted">—</small>)}
   {(STEP_KEYS[n]||[]).some(k=>deal.validity?.[k]?.state==='stale')&&open&&<i className="stale-dot" aria-label="Contains a stale approval"/>}</button>};
 // Who is looking (the owner's read-only review, or a brand administrator working on a broker's deal): a small chip in the
 // step bar (on the Overview, among the deal's chips); its full sentence is its tooltip and its spoken label.
 const roleText=!deal?'':readOnly?'Read-only review. The owner can open every step but cannot change this deal. Ask the broker or a brand administrator to make changes.'
  :user.role==='admin'&&deal.brokerId!==user.id?`You're working on ${deal.brokerName||'the broker'}'s deal as brand administrator. Changes are saved under your name in the audit trail and ${deal.brokerName||'the broker'} is notified.`:'';
 const interviewWaiting=['client_completing','interview_sent','interview_outbox'].includes(deal?.status?.key);
 const nextStep=maxStep(deal);
 const nextButtonText=nextStep===2&&interviewWaiting?'View Interview Status':`Continue: ${STAGES[nextStep-1]}`;
 const nextStepExplanation=nextStep===2&&interviewWaiting?'The interview is awaiting seller submission. Review its status; do not resend unless a new invitation is needed.':ABOUT[nextStep-1];
 const roleChip=roleText&&<span className="role-chip" tabIndex={0} role="note" title={roleText} aria-label={roleText}>{readOnly?<Lock size={13}/>:<ShieldCheck size={13}/>}{readOnly?'Read-only review':'Brand administrator'}</span>;
 const notices=deal&&<>{clamped&&<Notice tone="info">{lockReason(deal,asked)}</Notice>}
  {(error||info||hint)&&<div className="deal-toasts">{error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}{info&&<Notice tone="info" onClose={()=>setInfo('')}>{info}</Notice>}{hint&&!info&&<Notice tone="info" onClose={()=>setHint('')}>{hint}</Notice>}</div>}</>;
 // A step page's header: the deal (back to the overview), the page, the deal's status and Tools (the overview, the four
 // tools and "About this step"). Wide screens put it in the top bar, others in a row under it (the top bar then ends at
 // My deals, so the deal is named once). Under it, a line of its own shows only the workflow status: the six steps,
 // done, current or locked, joined by a line that is dark as far as the deal has got.
 const inBar=docMode&&wideHeader&&!!crumbSlot&&!!topSlot;
 const flowLine=docMode&&<nav className="flow-line" aria-label="Workflow status"><div className="stepnav">{STAGES.map((t,i)=><React.Fragment key={t}>{i>0&&<i className={'flow-sep'+(i<maxStep(deal)?' done':'')} aria-hidden="true"/>}{pathButton(t,i,false)}</React.Fragment>)}</div>{roleChip}<small>Step {step} of 6</small></nav>;
 const toolsMenu=docMode&&<details className="head-menu tools-menu" onClick={closeOnPick}><summary className="btn outline">Tools <ChevronDown size={14}/></summary><div className="menu-pop">
  <div role="menu" aria-label="Tools"><button type="button" role="menuitem" onClick={()=>go(1)}><LayoutGrid size={15}/>Overview</button>{TOOLS.map(([key,label,Icon])=><button type="button" role="menuitem" key={key} onClick={()=>openTool(key)}><Icon size={15}/>{label}</button>)}</div>
  <div className="menu-about"><b><Info size={14}/>About this step</b><p>{ABOUT[step-1]}</p></div></div></details>;
 return <>{crumbSlot&&deal&&createPortal(inBar
   ?<><ChevronRight size={14}/><span className="section-head crumb-page"><button type="button" className="crumb-deal-btn" onClick={()=>go(1)} title="Deal overview"><Avatar name={deal.companyName} id={deal._id} size={18}/><span>{deal.companyName}</span></button><ChevronRight size={14} aria-hidden="true"/><h1>{STAGES[step-1]}</h1><DealStatus status={deal.status}/></span></>
   :docMode?null:<><ChevronRight size={14}/><button type="button" className="crumb-deal crumb-deal-btn" onClick={()=>go(1)} title={`${deal.companyName} · deal overview`}><Avatar name={deal.companyName} id={deal._id} size={18}/><span>{deal.companyName}</span></button><ChevronRight size={14}/><b>{toolName||STAGES[step-1]}</b><DealStatus status={deal.status}/></>,crumbSlot)}
 {inBar&&createPortal(toolsMenu,topSlot)}
 {!deal&&error&&<Notice tone="error">{error}</Notice>}
 {deal&&docMode&&<>{!inBar&&<header className="section-head doc-head">
   <div className="doc-id"><button type="button" className="doc-crumb" onClick={()=>go(1)} title="Deal overview"><Avatar name={deal.companyName} id={deal._id} size={24}/><span>{deal.companyName}</span></button><ChevronRight size={15} className="doc-sep" aria-hidden="true"/><h1>{STAGES[step-1]}</h1><DealStatus status={deal.status} detail/></div>
   <div className="doc-head-nav">{toolsMenu}</div>
  </header>}
  {flowLine}
  {notices}
  <fieldset className="ro-fieldset doc-fieldset" disabled={readOnly}>{step===2&&<InterviewEditor deal={deal} setDeal={setDeal} updateFrom={updateFrom} saveAction={saveAction} busy={busy} go={go}/ >}{step===3&&<CimReview deal={deal} setDeal={setDeal} updateFrom={updateFrom} saveAction={saveAction} busy={busy} go={go}/ >}{step===4&&<Listings deal={deal} setDeal={setDeal} updateFrom={updateFrom} saveAction={saveAction} busy={busy} go={go}/ >}{step===5&&<Launch deal={deal} updateFrom={updateFrom} saveAction={saveAction} busy={busy} go={go}/ >}{step===6&&<Relaunch deal={deal} updateFrom={updateFrom} saveAction={saveAction} busy={busy} go={go}/ >}</fieldset></>}
 {deal&&!docMode&&<><header className="section-head record-head"><div className="record-id"><Avatar name={deal.companyName} id={deal._id} size={44}/><div><h1>{deal.companyName}</h1><div className="record-chips"><DealStatus status={deal.status} detail/>{[deal.businessType,deal.code,deal.brand].filter(Boolean).map((v,i)=><span className="rec-chip" key={i}>{v}</span>)}{roleChip}</div></div></div><div className="section-actions"><Link className="btn outline flow-switch" to="/walkthrough?choose=1"><ArrowLeftRight size={14}/>Switch deal</Link></div></header>
  <div className="record-tabs"><div className="tool-tabs" role="tablist" aria-label="Deal pages"><button role="tab" aria-selected={!view} className={'tool-tab '+(!view?'current':'')} onClick={()=>go(1)}><LayoutGrid size={15}/>Overview</button>{TOOLS.map(([key,label,Icon])=><button key={key} role="tab" aria-selected={toolTab===key} className={'tool-tab '+(toolTab===key?'current':'')} onClick={()=>toolTab===key?go(1):openTool(key)}><Icon size={15}/>{label}{key==='research'&&deal.validity?.research?.state==='stale'&&<i className="stale-dot"/>}</button>)}</div></div>
  {notices}
  {view?<fieldset className="ro-fieldset" disabled={readOnly}>{toolTab==='research'&&<Research deal={deal} setDeal={setDeal} focus={view}/>}{view==='financials'&&<div className="panel form-panel step-panel"><div className="panel-heading"><div><span className="eyebrow">FINANCIAL DASHBOARD</span><h3>Statements, period figures, add-backs and discrepancies. Calculations are deterministic.</h3><small>The CIM is produced only from an approved, current financial review.</small></div></div><FinancialReview deal={deal} updateFrom={updateFrom} go={go}/></div>}{view==='qa'&&<BuyerQa deal={deal}/>}{view==='delivery'&&<Delivery deal={deal}/>}</fieldset>
  :<div className="deal-ov"><div className="deal-ov-main">
    <section className="deal-path" aria-label="Deal walkthrough"><div className="path-head"><b>Deal path</b><span>· step {maxStep(deal)} of 6</span>{deal.progress&&<div className="flow-progress" title={`${deal.progress.percent}% of approvals current`}><i><b style={{width:`${deal.progress.percent}%`}}/></i><small>{deal.progress.percent}% approved</small></div>}</div>
     <div className="stepnav" aria-label="Deal stages">{STAGES.map((t,i)=>pathButton(t,i,true))}</div>
     <div className="path-next"><Zap size={16}/><div><b>{deal.progress?.nextAction?`Next: ${deal.progress.nextAction}`:`Updated ${dateTime(deal.updatedAt)}`}</b><span>{nextStepExplanation}</span></div>{nextStep>1&&<Button onClick={()=>go(nextStep)}>{nextButtonText} <ChevronRight size={15}/></Button>}</div></section>
    <fieldset className="ro-fieldset" disabled={readOnly}><DealSummary deal={deal} go={go} onSaved={updateFrom}/></fieldset></div>
   <aside className="stage-aside deal-ov-rail" aria-label="Deal details and approvals">
    <section className="rail-sec"><h4>Details</h4><dl className="rail-dl">{[['Website',deal.website||'Not provided'],['Seller',deal.sellerName],['Seller email',deal.sellerEmail],['Broker',deal.brokerName],['Industry',deal.businessType],['Brokerage',deal.brand],['Deal code',deal.code],['Updated',dateTime(deal.updatedAt)]].filter(([,v])=>v).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>
    <section className="rail-sec"><h4>Approvals</h4>{ASIDE.map(([key,label])=><div className="aside-status" key={key} title={deal.validity?.[key]?.reason||''}><span>{label}</span><ValidityPill entry={deal.validity?.[key]}/></div>)}</section>
    <p className="rail-note"><Info size={14}/><span>{user.integrations?.ai?.configured?'AI drafts interview questions and suggested answers; every suggestion stays unconfirmed until the seller checks it. Email and calendar integrations are not yet connected.':'Production AI, email, and calendar integrations are not yet connected.'} No demo action reports external delivery or verification as completed.</span></p>
   </aside></div>}</>}
 </>}
function DealSummary({deal,go,onSaved}){const [editing,setEditing]=useState(false);return <>{editing&&<IntakeEdit deal={deal} onSaved={onSaved} onClose={()=>setEditing(false)}/>}<div className="panel doc-panel deal-summary"><div className="panel-heading"><div><h3>Deal intake</h3>{deal.validity?.intake?.state!=='current'&&deal.validity?.intake?.reason&&<small className="danger-text">{deal.validity.intake.reason}</small>}</div><StatePill tone={deal.validity?.intake?.state==='current'?'good':'amber'}>{deal.validity?.intake?.state==='current'?'Record created':'Needs details'}</StatePill></div><div className="summary-grid">{[['Company',deal.companyName],['Website',deal.website||'Not provided'],['Seller',deal.sellerName],['Seller email',deal.sellerEmail],['Brokerage',deal.brand],['Industry',deal.businessType],['Broker',deal.brokerName],['First-call input',deal.firstCall?.transcript||deal.firstCall?.summary?'Provided':'Optional · not provided']].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><div className="desc-panel"><strong>Business description</strong><p>{deal.description}</p></div><div className="page-bottom"><Button kind="outline" onClick={()=>setEditing(true)} aria-haspopup="dialog"><Pencil size={15}/> Edit intake</Button><RegenerateButton deal={deal} onSaved={onSaved}/></div></div></>}
