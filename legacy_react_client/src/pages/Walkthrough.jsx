import React,{useEffect,useState} from 'react';import {Link,Navigate,useNavigate,useSearchParams} from 'react-router-dom';import {Plus,ArrowRight,Layers} from 'lucide-react';
import {api,STAGES} from '../lib/api.js';import {SectionHead,Button,Notice,Empty,Loading} from '../components/UI.jsx';
import {getLastDeal,resumeStep} from '../lib/menus.js';import {useFitPaged} from '../lib/usePaged.js';import Pagination from '../components/Pagination.jsx';import Avatar from '../components/Avatar.jsx';

// Deal walkthrough (prototype "Deal walkthrough" nav item): resumes the last opened deal at the step it was last
// viewed at (else the server's current step). With no last deal, or ?choose=1, it lists the deals to pick from.
export {resumeStep};
export default function Walkthrough(){const [deals,setDeals]=useState(null),[error,setError]=useState(''),[params]=useSearchParams(),nav=useNavigate(),pg=useFitPaged(deals||[]);
 useEffect(()=>{api.get('/deals').then(r=>setDeals(r.deals)).catch(e=>setError(e.message))},[]);
 if(error)return <Notice tone="error">{error}</Notice>;if(deals===null)return <Loading/>;
 const last=getLastDeal(),current=!params.get('choose')&&last&&deals.find(d=>d._id===last.id);
 if(current)return <Navigate to={`/deals/${current._id}?step=${resumeStep(current)}`} replace/>;
 return <><SectionHead kicker="DEAL WALKTHROUGH" title="Pick a deal to walk through" subtitle="The walkthrough opens the deal at the step you last worked on and guides you through the six stages in order." action={<Button onClick={()=>nav('/deals/new')}><Plus size={16}/> Create new deal</Button>}/>
  <div className="panel records-panel">{deals.length?<><div className="records walk-records" ref={pg.ref} style={pg.style}><div className="records-head" aria-hidden="true"><span>Deal</span><span>Resume at</span><span>Progress</span><span/></div>{pg.rows.map(d=>{const s=resumeStep(d);return <Link className="record-row" key={d._id} to={`/deals/${d._id}?step=${s}`}><span className="rec-deal"><Avatar name={d.companyName} id={d._id}/><span className="rec-name"><strong>{d.companyName}</strong><small>{d.brand} · {d.businessType||'Unspecified industry'}</small></span></span><span className="walk-resume"><b aria-hidden="true">{s}</b><span>Resume at step {s}: {STAGES[s-1]}</span></span><span className="rec-step">{d.progress&&<><span>Step {d.progress.step} of {d.progress.stepCount}</span><i><b style={{width:`${d.progress.percent}%`}}/></i></>}</span><span className="walk-go"><Layers size={14}/> Continue <ArrowRight size={15}/></span></Link>})}</div><Pagination {...pg} onChange={pg.setPage}/></>
   :<Empty title="No deals yet" body="Create a deal to start the walkthrough." action={<Button onClick={()=>nav('/deals/new')}>Create new deal</Button>}/>}</div></>}
