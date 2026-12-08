import React,{useEffect,useState} from 'react';import {Link,Navigate,useNavigate,useSearchParams} from 'react-router-dom';import {Plus,ArrowRight,Layers} from 'lucide-react';
import {api,STAGES} from '../lib/api.js';import {SectionHead,Button,Notice,Empty,Loading} from '../components/UI.jsx';
import {getLastDeal,resumeStep} from '../lib/menus.js';

// Deal walkthrough (prototype "Deal walkthrough" nav item): resumes the last opened deal at the step it was last
// viewed at (else the server's current step). With no last deal, or ?choose=1, it lists the deals to pick from.
export {resumeStep};
export default function Walkthrough(){const [deals,setDeals]=useState(null),[error,setError]=useState(''),[params]=useSearchParams(),nav=useNavigate();
 useEffect(()=>{api.get('/deals').then(r=>setDeals(r.deals)).catch(e=>setError(e.message))},[]);
 if(error)return <Notice tone="error">{error}</Notice>;if(deals===null)return <Loading/>;
 const last=getLastDeal(),current=!params.get('choose')&&last&&deals.find(d=>d._id===last.id);
 if(current)return <Navigate to={`/deals/${current._id}?step=${resumeStep(current)}`} replace/>;
 return <><SectionHead kicker="DEAL WALKTHROUGH" title="Pick a deal to walk through" subtitle="The walkthrough opens the deal at the step you last worked on and guides you through the six stages in order." action={<Button onClick={()=>nav('/deals/new')}><Plus size={16}/> Create new deal</Button>}/>
  <div className="panel">{deals.length?<div className="deal-list">{deals.map(d=>{const s=resumeStep(d);return <Link className="deal-row" key={d._id} to={`/deals/${d._id}?step=${s}`}><span className="deal-logo">{d.companyName?.[0]}</span><div className="deal-title"><strong>{d.companyName}</strong><small>{d.brand} · {d.businessType||'Unspecified industry'}</small><small className="next-action">Resume at step {s}: {STAGES[s-1]}</small></div>{d.progress&&<div className="deal-progress"><span>Step {d.progress.step} of {d.progress.stepCount}</span><i><b style={{width:`${d.progress.percent}%`}}/></i></div>}<span className="deal-flag"/><span className="deal-date"><Layers size={14}/> Continue</span><ArrowRight size={18}/></Link>})}</div>
   :<Empty title="No deals yet" body="Create a deal to start the walkthrough." action={<Button onClick={()=>nav('/deals/new')}>Create new deal</Button>}/>}</div></>}
