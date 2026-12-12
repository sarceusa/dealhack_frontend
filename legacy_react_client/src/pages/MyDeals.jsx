import React,{useEffect,useState} from 'react';import {useNavigate,useSearchParams} from 'react-router-dom';import {Plus,Search} from 'lucide-react';
import {api} from '../lib/api.js';import DealTable from '../components/DealTable.jsx';import {SectionHead,Button,Notice,Empty,Loading} from '../components/UI.jsx';
import {DEAL_TOOLS,toolHref,resumeStep} from '../lib/menus.js';

// "My deals": every deal the user can open, with a search. With ?pick=<tool> it is the deal picker for a
// More-tools entry, and each row opens that tool for the chosen deal.
export default function MyDeals(){const [deals,setDeals]=useState(null),[error,setError]=useState(''),[q,setQ]=useState(''),[params]=useSearchParams(),nav=useNavigate();
 const pick=DEAL_TOOLS.find(t=>t.key===params.get('pick'));
 useEffect(()=>{api.get('/deals').then(r=>setDeals(r.deals)).catch(e=>setError(e.message))},[]);
 const needle=q.trim().toLowerCase();const shown=(deals||[]).filter(d=>!needle||[d.companyName,d.brand,d.businessType,d.brokerName].some(v=>(v||'').toLowerCase().includes(needle)));
 return <><SectionHead kicker="WORKFLOW" title="My deals" subtitle="Every deal you can open, most recently updated first." action={<Button onClick={()=>nav('/deals/new')}><Plus size={16}/> Create new deal</Button>}/>
  {error&&<Notice tone="error">{error}</Notice>}
  {pick&&<Notice>Choose a deal to open <b>{pick.name}</b>.</Notice>}
  {deals===null?<Loading/>:<div className="panel records-panel"><div className="records-toolbar"><label className="deal-search"><Search size={15}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search by company, brand, industry or broker" aria-label="Search deals"/></label><span className="muted">{shown.length} of {deals.length}</span></div>
   {shown.length?<DealTable deals={shown} href={d=>pick?toolHref(pick,d._id):`/deals/${d._id}?step=${resumeStep(d)}`}/>
    :<Empty title={deals.length?'No matching deals':'No deals yet'} body={deals.length?'Try a different search.':'Create your first deal to begin the guided workflow.'}/>}</div>}</>}
