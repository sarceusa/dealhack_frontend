import React,{useEffect,useMemo,useRef,useState} from 'react';import {useLocation,useNavigate} from 'react-router-dom';
import {Search,BriefcaseBusiness,Layers,CornerDownLeft} from 'lucide-react';
import {api,STAGES} from '../lib/api.js';import {menuFor,resumeStep} from '../lib/menus.js';import {TOOLS} from '../pages/DealWorkspace.jsx';

// Search / jump menu (Ctrl+K or ⌘K, or the sidebar's Search button). Lists the role's menu pages, the deals the user
// can open (GET /deals, loaded on first open and kept for the session) and, on a deal page, that deal's steps and
// tools. Stays mounted so the deal list is kept, and renders nothing while closed. Esc is handled here only, on
// the open menu, so it never reaches the editor's own Esc handling.
const DEAL_PATH=/^\/deals\/(?!new$)([^/]+)$/;
const norm=s=>(s||'').toLowerCase();
export default function CommandMenu({open,onClose,role}){const nav=useNavigate(),loc=useLocation();
 const [q,setQ]=useState(''),[active,setActive]=useState(0),[deals,setDeals]=useState(null),[error,setError]=useState('');
 const input=useRef(null),list=useRef(null),back=useRef(null);
 useEffect(()=>{if(!open)return;back.current=document.activeElement;setQ('');setActive(0);
  if(deals===null){setError('');api.get('/deals').then(r=>setDeals(r.deals||[])).catch(()=>setError('Could not load deals'))}
  const t=setTimeout(()=>input.current?.focus(),0);
  return()=>{clearTimeout(t);const el=back.current;if(el&&el.isConnected&&typeof el.focus==='function')el.focus()}},[open]);
 const dealId=loc.pathname.match(DEAL_PATH)?.[1]||null,step=new URLSearchParams(loc.search).get('step')||'2';
 const groups=useMemo(()=>{const needle=norm(q.trim()),hit=(...v)=>!needle||v.some(x=>norm(x).includes(needle));const out=[];
  const pages=menuFor(role).flatMap(g=>g.items||[]).filter(i=>hit(i.name)).map(i=>({key:'p'+i.to,label:i.name,icon:i.icon,to:i.to}));
  if(dealId){const d=(deals||[]).find(x=>x._id===dealId);const items=[...STAGES.map((s,i)=>({key:'s'+i,label:s,hint:`Step ${i+1}`,icon:Layers,to:`/deals/${dealId}?step=${i+1}`})),
   ...TOOLS.map(([key,label,Icon])=>({key:'t'+key,label,hint:'Tool',icon:Icon,to:`/deals/${dealId}?step=${step}&view=${key}`}))].filter(i=>hit(i.label,i.hint));
   if(items.length)out.push({name:d?d.companyName:'This deal',items})}
  if(pages.length)out.push({name:'Pages',items:pages});
  const ds=(deals||[]).filter(d=>hit(d.companyName,d.code,d.brand,d.businessType,d.brokerName)).map(d=>({key:'d'+d._id,label:d.companyName,sub:[d.code,d.brand].filter(Boolean).join(' · '),hint:d.status?.label,icon:BriefcaseBusiness,to:`/deals/${d._id}?step=${resumeStep(d)}`}));
  out.push({name:'Deals',items:ds,state:error?'error':deals===null?'loading':ds.length?'':'empty'});
  return out},[q,deals,error,role,dealId,step]);
 const flat=groups.flatMap(g=>g.items);
 useEffect(()=>{setActive(0)},[q]);
 // Keep the highlighted result in view by scrolling the list only (scrollIntoView would also scroll the menu box itself,
 // pushing the search field out of sight); a group's first result brings its group name along.
 useEffect(()=>{const box=list.current,el=box?.querySelector('[aria-selected="true"]');if(!box||!el)return;
  const head=el.previousElementSibling?.classList.contains('cmdk-group-name')?el.previousElementSibling:el;
  const b=box.getBoundingClientRect(),top=head.getBoundingClientRect().top,bottom=el.getBoundingClientRect().bottom;
  if(top<b.top)box.scrollTop-=b.top-top+6;else if(bottom>b.bottom)box.scrollTop+=bottom-b.bottom+6},[active]);
 if(!open)return null;
 const go=item=>{if(!item)return;onClose();nav(item.to)};
 const onKey=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose()}
  else if(e.key==='ArrowDown'){e.preventDefault();setActive(a=>flat.length?(a+1)%flat.length:0)}
  else if(e.key==='ArrowUp'){e.preventDefault();setActive(a=>flat.length?(a-1+flat.length)%flat.length:0)}
  else if(e.key==='Enter'){e.preventDefault();go(flat[active])}};
 let n=-1;
 return <div className="cmdk-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
  <div className="cmdk" role="dialog" aria-modal="true" aria-label="Search and jump" onKeyDown={onKey}>
   <div className="cmdk-input"><Search size={16}/><input ref={input} value={q} onChange={e=>setQ(e.target.value)} placeholder="Search pages and deals…" aria-label="Search pages and deals" role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-activedescendant={flat[active]?`cmdk-${flat[active].key}`:undefined} autoComplete="off" spellCheck={false}/><kbd>Esc</kbd></div>
   <div className="cmdk-list" id="cmdk-list" role="listbox" ref={list}>
    {groups.map(g=><div className="cmdk-group" key={g.name} role="group" aria-label={g.name}><div className="cmdk-group-name">{g.name}</div>
     {g.items.map(item=>{n+=1;const i=n,Icon=item.icon;return <div key={item.key} id={`cmdk-${item.key}`} role="option" aria-selected={i===active} className={'cmdk-item'+(i===active?' active':'')} onMouseMove={()=>i!==active&&setActive(i)} onClick={()=>go(item)}>
      <Icon size={15}/><span className="cmdk-label">{item.label}{item.sub&&<small>{item.sub}</small>}</span>{item.hint&&<span className="cmdk-hint">{item.hint}</span>}{i===active&&<CornerDownLeft size={14} className="cmdk-enter"/>}</div>})}
     {g.state==='loading'&&<div className="cmdk-note">Loading deals…</div>}{g.state==='error'&&<div className="cmdk-note error">{error}</div>}{g.state==='empty'&&<div className="cmdk-note">{deals?.length?'No matching deals':'No deals yet'}</div>}</div>)}
   </div>
   <div className="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> to move</span><span><kbd>↵</kbd> to open</span><span><kbd>Esc</kbd> to close</span></div>
  </div></div>}
