import {MonthlyReport} from './Reports.jsx';
import {useFitPaged} from '../lib/usePaged.js';
import Pagination from '../components/Pagination.jsx';
import PagedTable from '../components/PagedTable.jsx';
import React,{useEffect,useState} from 'react';import Avatar from '../components/Avatar.jsx';import Modal from '../components/Modal.jsx';import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {ArrowRight,ChevronLeft,ChevronRight,Save,Plus,UserPlus,Search,Lock,Check,ImagePlus} from 'lucide-react';
import {api,dateTime,INDUSTRIES,uploadFile} from '../lib/api.js';
import {SectionHead,Notice,Loading,Stat,StatePill,Empty,Button,TextField,Field,SaveState,UnsavedBanner} from '../components/UI.jsx';
import {useSaver,useUnsavedGuard,useAutosave} from '../lib/save.js';
import {useAuth} from '../App.jsx';
import {words} from '../lib/words.js';

// Administrator console (prototype admin views): work queue and exceptions, listings across deals, brand calendar,
// email outbox, brand settings, users and corrections. Administrators see their own brands; the owner sees all.
const TABS=[['overview','Production overview'],['registry','Deal registry'],['queue','Queue & exceptions'],['listings','Listings'],['calendar','Calendar'],['emails','Deliveries'],['brands','Brands'],['users','Users'],['corrections','Corrections'],['report','Monthly report']];
// `page` is the /admin/:tab menu entry (lib/menus.js ADMIN_PAGES); each menu entry is its own page.
export default function Management({page}){const {user}=useAuth();const tab=TABS.some(t=>t[0]===page?.tab)?page.tab:'queue';
 const owner=user.role==='owner',title=owner&&tab==='users'?'Users & roles':owner&&tab==='brands'?'Brands & organizations':page?.name||'Work queue';
 return <><SectionHead kicker={owner?'OWNER · ADMINISTRATION':(page?.group||'PRODUCTION')} title={title}/>
  {tab==='overview'&&<Overview/>}{tab==='registry'&&<Registry/>}{tab==='queue'&&<Queue/>}{tab==='listings'&&<ListingsTab/>}{tab==='calendar'&&<CalendarTab/>}{tab==='emails'&&<Emails/>}{tab==='brands'&&<Brands/>}{tab==='users'&&<Users/>}{tab==='corrections'&&<Corrections/>}{tab==='report'&&<MonthlyReport/>}
 </>}

export function useLoad(path,deps=[]){const [data,setData]=useState(null),[error,setError]=useState('');const reload=()=>api.get(path).then(r=>{setData(r);setError('')}).catch(e=>setError(e.message));useEffect(()=>{setData(null);reload()},[path,...deps]);return [data,error,setData,reload]}
export const Fail=({error})=><Notice tone="error">{error}</Notice>;
const TONE={stale:'error',blocked:'error',pending:'amber',current:'good',missing:'muted'};

function Queue(){const nav=useNavigate(),[data,error]=useLoad('/admin/queue');if(error)return <Fail error={error}/>;if(!data)return <Loading/>;
 const open=(id,step)=>nav(`/deals/${id}${step?`?step=${step}`:''}`);
 return <div className="stack"><div className="stat-grid"><Stat label="Deals" value={data.deals.length}/><Stat label="With stale or blocked approvals" value={data.exceptions.length}/><Stat label="Failed or blocked jobs" value={data.jobs.length}/><Stat label="Failed emails" value={data.failedEmails.length}/></div>
  <div className="panel form-panel"><span className="eyebrow">EXCEPTIONS</span><h3>Approvals that no longer apply</h3>{data.exceptions.length?<PagedTable className="mini-table" items={data.exceptions} head={<thead><tr><th>Deal</th><th>Broker</th><th>Problem</th><th/></tr></thead>} row={d=><tr key={d._id}><td><b className="nowrap">{d.code}</b> {d.company}<br/><small className="muted">{d.brand}</small></td><td>{d.broker}</td><td>{d.flags.map(f=><div key={f.key}><StatePill tone={TONE[f.state]}>{f.key} · {f.state}</StatePill> <small>{f.reason}</small></div>)}</td><td><button className="plain-link" onClick={()=>open(d._id,d.flags[0]?.step)}>Open <ArrowRight size={14}/></button></td></tr>}/>:<p className="muted">No stale or blocked approvals.</p>}</div>
  {(data.jobs.length>0||data.failedEmails.length>0)&&<div className="panel form-panel"><span className="eyebrow">FAILURES</span><h3>Jobs and emails needing attention</h3><table className="mini-table"><thead><tr><th>When</th><th>What</th><th>Error</th><th/></tr></thead><tbody>{data.jobs.map(j=><tr key={j._id}><td className="nowrap">{dateTime(j.at)}</td><td>Job {j.kind} · {j.status} · {j.attempts} attempt(s)</td><td><small>{j.error}</small></td><td><button className="plain-link" onClick={()=>open(j.dealId)}>Deal</button></td></tr>)}{data.failedEmails.map(e=><tr key={e._id}><td className="nowrap">{dateTime(e.at)}</td><td>Email: {e.subject}</td><td><small>{e.error}</small></td><td><button className="plain-link" onClick={()=>open(e.dealId)}>Deal</button></td></tr>)}</tbody></table></div>}
  <div className="panel form-panel"><span className="eyebrow">WORK QUEUE</span><h3>All deals</h3>{data.deals.length?<QueueDeals deals={data.deals} open={open}/>:<Empty title="No deals" body="Deals of your brands appear here."/>}</div>
 </div>}

function ListingsTab(){const nav=useNavigate(),[data,error]=useLoad('/admin/listings');if(error)return <Fail error={error}/>;if(!data)return <Loading/>;
 return <div className="panel form-panel"><span className="eyebrow">LISTINGS</span><h3>Listing content and launch state across deals</h3>{data.listings.length?<PagedTable className="mini-table" items={data.listings} head={<thead><tr><th>Deal</th><th>Version</th><th>Tier</th><th>Website title</th><th>Marketplace</th><th>Slot</th><th>Package</th></tr></thead>} row={l=><tr key={l._id} className="manager-row" onClick={()=>nav(`/deals/${l._id}?step=4`)}><td><b className="nowrap">{l.code}</b> {l.codeName||l.company}<br/><small className="muted">{l.brand}</small></td><td className="nowrap">v{l.version} <StatePill tone={l.status==='approved'?'good':'muted'}>{words(l.status)}</StatePill></td><td className="nowrap">{l.tier?words(l.tier):'—'}</td><td>{l.websiteTitle||'—'} <small className={l.websiteTitleLength>140?'danger-text':'muted'}>({l.websiteTitleLength}/140)</small></td><td className={'nowrap'+(l.marketplaceLength>4000?' danger-text':'')}>{l.marketplaceLength} chars</td><td className="nowrap">{l.slot?`${l.slot.period} · ${l.slot.date}`:'—'}</td><td className="nowrap"><StatePill tone={TONE[l.package]}>{words(l.package)}</StatePill></td></tr>}/>:<Empty title="No listing content yet" body="Listings appear once a broker saves step 4."/>}</div>}

const shiftMonth=(m,d)=>{const [y,mo]=m.split('-').map(Number);const t=new Date(Date.UTC(y,mo-1+d,1));return t.toISOString().slice(0,7)};
function CalendarTab(){const nav=useNavigate(),[brand,setBrand]=useState(''),[month,setMonth]=useState(new Date().toISOString().slice(0,7));const [data,error]=useLoad(`/admin/calendar?month=${month}${brand?`&brand=${brand}`:''}`);
 if(error)return <Fail error={error}/>;if(!data)return <Loading/>;if(!data.calendar)return <Empty title="No brands" body="You do not administer a brand."/>;
 const [y,m]=data.calendar.month.split('-').map(Number),days=new Date(y,m,0).getDate(),lead=(new Date(y,m-1,1).getDay()+6)%7;const byDay={};data.calendar.slots.forEach(s=>{(byDay[s.date]=byDay[s.date]||[]).push(s)});
 return <div className="panel form-panel"><div className="panel-heading"><div><span className="eyebrow">EMAIL BLAST CALENDAR</span><h3>{data.calendar.brand} · {new Date(y,m-1,1).toLocaleString(undefined,{month:'long',year:'numeric'})}</h3></div><div className="tool-actions"><select value={data.brandId} onChange={e=>setBrand(e.target.value)}>{data.brands.map(b=><option key={b._id} value={b._id}>{b.name}</option>)}</select><button className="iconbtn" aria-label="Previous month" onClick={()=>setMonth(shiftMonth(data.calendar.month,-1))}><ChevronLeft size={17}/></button><button className="iconbtn" aria-label="Next month" onClick={()=>setMonth(shiftMonth(data.calendar.month,1))}><ChevronRight size={17}/></button></div></div>
  <div className="month-grid">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><b key={d}>{d}</b>)}{Array.from({length:lead}).map((_,i)=><span key={'x'+i} className="blank"/>)}{Array.from({length:days},(_,i)=>{const date=`${data.calendar.month}-${String(i+1).padStart(2,'0')}`;return <div key={date} className="day"><small>{i+1}</small>{(byDay[date]||[]).map((s,k)=><button key={k} className={'slot-chip '+s.status} disabled={!s.dealId} onClick={()=>nav(`/deals/${s.dealId}?step=5`)} title={`${s.period} · ${s.status}`}>{s.period} {s.label}</button>)}</div>})}</div></div>}

function Emails(){const [status,setStatus]=useState(''),[open,setOpen]=useState(null);const [data,error,,reload]=useLoad(`/admin/emails${status?`?status=${status}`:''}`);if(error)return <Fail error={error}/>;if(!data)return <Loading/>;
 return <div className="panel form-panel"><div className="panel-heading"><div><span className="eyebrow">DELIVERIES</span><h3>Email outbox</h3></div><select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{data.statuses.map(s=><option key={s} value={s}>{s}</option>)}</select></div>
  {data.emails.length?<PagedTable className="mini-table" items={data.emails} head={<thead><tr><th>Created</th><th>Deal</th><th>Kind</th><th>To</th><th>Subject</th><th>Status</th><th></th></tr></thead>} row={e=><tr key={e._id}><td className="nowrap">{dateTime(e.at)}</td><td className="nowrap">{e.deal||'—'}</td><td>{words(e.kind)}</td><td>{(e.recipients||[]).join(', ')}</td><td>{e.subject}</td><td><span className="nowrap"><StatePill tone={e.status==='failed'?'error':e.status==='delivered'?'good':'muted'}>{words(e.status)}</StatePill> <small>{e.attempts} attempt(s)</small></span>{e.error&&<><br/><small className="danger-text">{e.error}</small></>}</td><td><Button kind="ghost" onClick={()=>setOpen(e._id)}>Open</Button></td></tr>}/>:<p className="muted">No emails.</p>}
  {open&&<EmailDetail id={open} onClose={()=>setOpen(null)} onRetried={id=>{reload();setOpen(id)}}/>}</div>}

// One outbox message: body, recipients, every attempt, and a manual retry for a failed send (a new attempt row).
// One email, opened from the list: its attempts and the message as sent, in a window over the list.
// D104: the email preview is as tall as the email (no empty box under a short one). The frame may be read for its height
// (allow-same-origin) but nothing in the email can run: the sandbox has no allow-scripts.
const fitEmail=ev=>{const f=ev.currentTarget,doc=f.contentDocument;if(doc?.documentElement)f.style.height=`${doc.documentElement.scrollHeight+2}px`};
function EmailDetail({id,onClose,onRetried}){const [data,error]=useLoad(`/admin/emails/${id}`),[msg,setMsg]=useState(null),[busy,setBusy]=useState(false);const e=data?.email;
 const retry=async()=>{setBusy(true);setMsg(null);try{const r=await api.post(`/admin/emails/${id}/retry`);setMsg({tone:'success',text:r.notice});onRetried(r.emailId)}catch(err){setMsg({tone:'error',text:err.message})}finally{setBusy(false)}};
 return <Modal className="email-modal" title={e?e.subject:'Email'} sub={e?`${words(e.kind)} · ${e.deal||'no deal'} · to ${e.recipients.join(', ')}${e.cc.length?` · cc ${e.cc.join(', ')}`:''}`:undefined} onClose={onClose}
  foot={close=><><span className="grow"/>{e?.retryable&&<Button onClick={retry} loading={busy}>Retry send</Button>}<Button kind="outline" onClick={close}>Close</Button></>}>
  {error?<Fail error={error}/>:!e?<Loading/>:<>
  {msg&&<Notice tone={msg.tone}>{msg.text}</Notice>}{e.error&&<Notice tone="error">{e.error}</Notice>}
  <table className="mini-table"><thead><tr><th>Attempt</th><th>Created</th><th>Status</th><th>Error</th></tr></thead><tbody>{e.history.map((h,i)=><tr key={h._id} className={h._id===e._id?'row-current':''}><td>#{i+1}</td><td className="nowrap">{dateTime(h.at)}</td><td className="nowrap">{words(h.status)}</td><td>{h.error||'—'}</td></tr>)}</tbody></table>
  <iframe title="Email body" className="email-frame" sandbox="allow-same-origin" srcDoc={e.bodyHtml} onLoad={fitEmail}/></>}
 </Modal>}

// D37: only the owner creates brands and switches them on or off; admins configure the brands they administer.
// One list of brands on top; the settings of one brand (?brand=) open below it.
const plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
function Brands(){const {user}=useAuth();const owner=user.role==='owner';const [data,error,setData,reload]=useLoad('/admin/brands');const [params,setParams]=useSearchParams();
 const [name,setName]=useState(''),[msg,setMsg]=useState(null),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false),[adding,setAdding]=useState(false);
 if(error)return <Fail error={error}/>;if(!data)return <Loading/>;
 const brands=[...data.brands].sort((a,b)=>(b.active!==false)-(a.active!==false)||a.name.localeCompare(b.name));
 const live=brands.filter(b=>b.active!==false),selected=live.find(b=>b._id===params.get('brand'));
 // A brand's settings open in a window over the list; closing it with unsaved changes asks first.
 const pick=b=>{setDirty(false);setParams({brand:b._id},{replace:true})};
 const closeEdit=()=>{setDirty(false);setParams({},{replace:true})},keepOpen=()=>!dirty||window.confirm(`Discard the unsaved changes to ${selected?.name}?`);
 const run=async fn=>{setBusy(true);setMsg(null);try{const r=await fn();setMsg({tone:'success',text:r.notice});reload();return r}catch(e){setMsg({tone:'error',text:e.message})}finally{setBusy(false)}};
 const create=async e=>{e.preventDefault();const r=await run(()=>api.post('/admin/brands',{name}));if(r){setName('');setAdding(false);if(r.brand?._id)setParams({brand:r.brand._id},{replace:true})}};
 const toggle=b=>{if(b.active&&!window.confirm(`Switch off ${b.name}? It will be hidden from new deals and admin work queues. Existing deals keep their brand.`))return;run(()=>api.patch(`/admin/brands/${b._id}`,{active:!b.active}))};
 return <div className="stack">
  <div className="panel form-panel"><div className="panel-heading brand-head"><div><span className="eyebrow">{owner?'OWNER':'YOUR BRANDS'}</span><h3>Brands</h3><small className="muted">{owner?'Only you add brands or switch them off. After adding one, invite its first administrator in Users & roles.':'Brands you administer. Choose one to edit its settings.'}</small></div>
   {owner&&<Button onClick={()=>setAdding(true)}><Plus size={15}/> New brand</Button>}</div>
   {adding&&<Modal title="New brand" onClose={()=>setAdding(false)} foot={close=><><span className="grow"/><Button kind="outline" type="button" onClick={close}>Cancel</Button><Button type="submit" form="brand-form" loading={busy} disabled={name.trim().length<2}><Plus size={15}/> Add brand</Button></>}>
    <form id="brand-form" onSubmit={create}>{msg?.tone==='error'&&<Notice tone="error">{msg.text}</Notice>}<TextField label="Brand name" required autoFocus value={name} onChange={setName} maxLength={100}/></form></Modal>}
   {msg&&<Notice tone={msg.tone} onClose={()=>setMsg(null)}>{msg.text}</Notice>}
   <div className="brand-rows">{brands.map(b=>{const on=b.active!==false,sel=on&&b._id===selected?._id,c=b.counts||{};return <div key={b._id} className={'brand-row'+(on?'':' off')+(sel?' selected':'')}>
    <Avatar name={b.name} id={b._id} size={34}/>
    <div className="brand-row-main"><b>{b.name}</b><small>{plural(c.admins||0,'admin')} · {plural(c.brokers||0,'broker')} · {plural(c.deals||0,'deal')}</small></div>
    {b.pendingChanges&&<StatePill tone="amber">{owner?'Changes to approve':'Waiting for owner'}</StatePill>}
    <StatePill tone={on?'good':'muted'}>{on?'Active':'Off'}</StatePill>
    <div className="brand-row-actions">{on&&<Button kind="outline" onClick={()=>pick(b)}>Edit settings</Button>}{owner&&<Button kind="ghost" onClick={()=>toggle(b)} disabled={busy}>{on?'Switch off':'Switch on'}</Button>}</div></div>})}</div></div>
  {!live.length&&<Empty title="No active brand" body={owner?'Add a brand or switch one on to edit its settings.':'You do not administer an active brand.'}/>}
  {selected&&<Modal title={`${selected.name} settings`} sub={owner?'Changes apply at once and are recorded in the audit log.':'Brand rules you change wait for the owner\'s approval.'} className="brand-modal" onClose={closeEdit} canClose={keepOpen}><BrandForm key={selected._id} brand={selected} onDirty={setDirty} onSaved={nb=>setData({brands:data.brands.map(x=>x._id===nb._id?{...x,...nb}:x)})}/></Modal>}</div>}
const CHANNELS=['Website','Facebook','Instagram','BizBuySell','Email blast'];
const repRows=obj=>Object.entries(obj||{}).map(([industry,v])=>({industry,noun:v.noun||'',specialty:v.specialty||''}));
const HEX=/^#[0-9a-fA-F]{6}$/;
function ColorField({label,value,onChange,placeholder}){return <Field label={label}><span className="color-field"><input type="color" aria-label={`${label} picker`} value={HEX.test(value)?value:placeholder} onChange={e=>onChange(e.target.value.toUpperCase())}/><input value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} maxLength={7}/></span></Field>}
const Section=({title,note,children})=><section className="settings-section"><div className="settings-section-head"><h4>{title}</h4>{note&&<small className="muted">{note}</small>}</div>{children}</section>;
// Brand settings. Admin emails and calendar apply at once; representation, domain, opener, channels and CIM colours
// are brand rules: an administrator's change waits for the owner (Owner → Approvals).
const EMPTY_CONTACT={name:'',title:'',email:'',phone:'',website:'',address:''};
function BrandForm({brand,onSaved,onDirty}){const {user}=useAuth();const owner=user.role==='owner';const init=raw=>{const p=raw.pendingChanges?.changes||{};const b={...raw,...p,cimTheme:p.cimTheme||raw.cimTheme};return {adminEmails:b.adminEmails.join(', '),ownerEmails:(b.ownerEmails||[]).join(', '),representationBrand:b.representationBrand||'',rep:repRows(b.representation),calendarSheetId:b.calendarSheetId,calendarTab:b.calendarTab,primary:b.cimTheme.primary||'',accent:b.cimTheme.accent||'',background:b.cimTheme.background||'',heading:b.cimTheme.heading||'',domain:b.domain,opener:b.opener,channels:b.channels,timezone:b.calendarRules?.timezone||'',holidays:(b.calendarRules?.holidays||[]).join(', '),cimNotice:b.cimNotice||'',cimAbout:b.cimAbout||'',contact:{...EMPTY_CONTACT,...(b.cimContact||{})},cimFooter:b.cimFooter||'',cimFont:b.cimFont||'Calibri',cimCoverStyle:b.cimCoverStyle||'photo',cimSourceNotes:b.cimSourceNotes||'footer',cimConfidentiality:b.cimConfidentiality||'',mkFinance:b.marketing?.sellerFinancingPhrase||'',mkSba:b.marketing?.sbaClaims||'allowed',mkBanned:(b.marketing?.bannedPhrases||[]).join('\n'),mkClosing:b.marketing?.closingLine||''}};
 const marketing=x=>({sellerFinancingPhrase:x.mkFinance,sbaClaims:x.mkSba,bannedPhrases:x.mkBanned.split(/\n|,/).map(p=>p.trim()).filter(Boolean),closingLine:x.mkClosing});
 const [f,setF]=useState(()=>init(brand)),[msg,setMsg]=useState(null),[saveState,runSave]=useSaver(),[tab,setTab]=useState('contacts');const busy=saveState.status==='saving';const set=(k,v)=>setF(x=>({...x,[k]:v}));
 const dirty=JSON.stringify(f)!==JSON.stringify(init(brand));useUnsavedGuard(dirty);useEffect(()=>{onDirty?.(dirty)},[dirty]);
 const setRep=(i,k,v)=>set('rep',f.rep.map((r,j)=>j===i?{...r,[k]:v}:r));
 const save=async(e,auto)=>{e?.preventDefault();if(!auto)setMsg(null);const theme={};if(f.primary)theme.primary=f.primary;if(f.accent)theme.accent=f.accent;if(f.background)theme.background=f.background;if(f.heading)theme.heading=f.heading;
  const representation=Object.fromEntries(f.rep.filter(r=>r.industry&&(r.noun||r.specialty)).map(r=>[r.industry,{noun:r.noun,specialty:r.specialty}]));
  try{const r=await runSave(()=>api.patch(`/admin/brands/${brand._id}`,{adminEmails:f.adminEmails,ownerEmails:f.ownerEmails,representationBrand:f.representationBrand,representation,calendarSheetId:f.calendarSheetId,calendarTab:f.calendarTab,cimTheme:theme,domain:f.domain,opener:f.opener,channels:f.channels,calendarRules:{...brand.calendarRules,timezone:f.timezone,holidays:f.holidays},cimNotice:f.cimNotice,cimAbout:f.cimAbout,cimContact:f.contact,cimFooter:f.cimFooter,cimFont:f.cimFont,cimCoverStyle:f.cimCoverStyle,cimSourceNotes:f.cimSourceNotes,cimConfidentiality:f.cimConfidentiality,...(JSON.stringify(marketing(f))!==JSON.stringify(marketing(init(brand)))?{marketing:marketing(f)}:{})}));if(!r)return;onSaved(r.brand);if(!auto)setF(init(r.brand));setMsg({tone:'success',text:r.notice})}catch(err){setMsg({tone:'error',text:err.message})}};
 useAutosave({dirty,delay:2500,deps:[f],save:()=>save(null,true)});
 const pending=brand.pendingChanges,rule=null;  // the window's subtitle says brand rules wait for the owner
 return <form className="panel form-panel brand-settings" onSubmit={save}><div className="panel-heading"><div><span className="eyebrow">BRAND SETTINGS</span><h3>{brand.name}</h3><small className="muted">{owner?'Changes apply at once and are recorded in the audit log.':'Contacts and calendar apply at once; brand rules wait for the owner.'}</small></div><SaveState state={saveState}/></div>{msg&&<Notice tone={msg.tone} toast onClose={()=>setMsg(null)}>{msg.text}</Notice>}
  {pending&&<Notice tone="warn">Waiting for the owner since {dateTime(pending.createdAt)}: {Object.keys(pending.changes).join(', ')}.{owner&&<> <Link to="/owner/approvals" className="plain-link">Review in Approvals <ArrowRight size={13}/></Link></>}</Notice>}
  <div className="settings-tabs" role="tablist">{[['contacts','Contacts & domain'],['marketplace','Marketplace'],['calendar','Email blast calendar'],['cim','CIM colours & logo'],['pages','Brand pages'],['representation','Representation'],['marketing','Marketing']].map(([k,l])=><button type="button" key={k} role="tab" aria-selected={tab===k} className={'settings-tab'+(tab===k?' on':'')} onClick={()=>setTab(k)}>{l}</button>)}</div>
  {tab==='contacts'&&<Section title="Contacts & domain"><div className="form-grid">
   <TextField label="Admin email recipients" value={f.adminEmails} onChange={v=>set('adminEmails',v)} hint="Comma-separated." placeholder="listings@brand.com"/>
   <TextField label="Owner / leadership emails" value={f.ownerEmails} onChange={v=>set('ownerEmails',v)} hint="Comma-separated." placeholder="owner@brand.com"/>
   <TextField label="Brand domain" value={f.domain} onChange={v=>set('domain',v)} placeholder="websiteclosers.com"/>
   <TextField label="Representation brand line" value={f.representationBrand} onChange={v=>set('representationBrand',v)} placeholder="WebsiteClosers.com" hint="Empty: the brand name."/></div></Section>}
  {tab==='marketplace'&&<Section title="Marketplace" note={rule}><div className="form-grid">
   <TextField label="Marketplace opener" wide value={f.opener} onChange={v=>set('opener',v)} hint="Empty: none."/>
   <Field label="Default publication channels" wide><span className="chip-group">{CHANNELS.map(ch=>{const on=f.channels.includes(ch);return <label key={ch} className={'chip-toggle'+(on?' on':'')}><input type="checkbox" checked={on} onChange={e=>set('channels',e.target.checked?[...f.channels,ch]:f.channels.filter(c=>c!==ch))}/>{on&&<Check size={13}/>}{ch}</label>})}</span></Field></div></Section>}
  {tab==='calendar'&&<Section title="Email blast calendar"><div className="form-grid">
   <TextField label="Time zone" value={f.timezone} onChange={v=>set('timezone',v)} placeholder="America/New_York"/>
   <TextField label="Holidays" value={f.holidays} onChange={v=>set('holidays',v)} hint="YYYY-MM-DD, comma-separated."/>
   <TextField label="Calendar sheet ID" value={f.calendarSheetId} onChange={v=>set('calendarSheetId',v)}/>
   <TextField label="Calendar tab" value={f.calendarTab} onChange={v=>set('calendarTab',v)}/></div></Section>}
  {tab==='cim'&&<Section title="CIM colours" note={rule}><div className="form-grid">
   <ColorField label="Primary colour" value={f.primary} onChange={v=>set('primary',v)} placeholder="#0A3D62"/>
   <ColorField label="Accent colour" value={f.accent} onChange={v=>set('accent',v)} placeholder="#38B2AC"/>
   <ColorField label="Page background (every slide)" value={f.background} onChange={v=>set('background',v)} placeholder="#FFFFFF"/>
   <ColorField label="Heading colour (optional)" value={f.heading} onChange={v=>set('heading',v)} placeholder="#0A3D62"/>
   <label className="formfield"><span className="fieldlabel">Font</span><select value={f.cimFont} onChange={e=>set('cimFont',e.target.value)}><option>Calibri</option><option>Arial</option></select></label>
   <label className="formfield"><span className="fieldlabel">Cover</span><select value={f.cimCoverStyle} onChange={e=>set('cimCoverStyle',e.target.value)}><option value="photo">White with a photo</option><option value="solid">Brand colour, no photo</option></select></label>
   <label className="formfield"><span className="fieldlabel">Research sources on the slides</span><select value={f.cimSourceNotes} onChange={e=>set('cimSourceNotes',e.target.value)}><option value="footer">In the footer of the page that uses them</option><option value="none">Not shown (kept in the internal manifest)</option></select></label></div>
   
   <div className="cim-preview cim-preview-page" style={{background:HEX.test(f.background)?f.background:'#FFFFFF'}} aria-hidden="true"><small style={{color:HEX.test(f.accent)?f.accent:'#38B2AC'}}>COMPANY OVERVIEW</small><b style={{color:HEX.test(f.heading)?f.heading:HEX.test(f.background)&&parseInt(f.background.slice(1,3),16)<80?(HEX.test(f.accent)?f.accent:'#38B2AC'):(HEX.test(f.primary)?f.primary:'#0A3D62')}}>Business Overview</b></div>
   <div className="cim-preview" style={{background:HEX.test(f.primary)?f.primary:'#0A3D62'}} aria-hidden="true"><span className="cim-preview-rule" style={{background:HEX.test(f.accent)?f.accent:'#38B2AC'}}/><small>CONFIDENTIAL INFORMATION MEMORANDUM</small><b>{brand.name}</b></div></Section>}
  {tab==='cim'&&<Section title="CIM logo" note="On the cover and in each footer.">
   <BrandLogo brand={brand} owner={owner} onSaved={onSaved}/></Section>}
  {tab==='pages'&&<Section title="Brand pages" note="Written by the brand; the AI never changes them.">
   <div className="form-grid">
    <TextField label="Important Notice" wide rows={5} value={f.cimNotice} onChange={v=>set('cimNotice',v)} hint="After the cover. A short notice is completed with the standard confidentiality language. Up to 4,000 characters." maxLength={4000}/>
    <TextField label="Extra confidentiality lines" wide rows={2} value={f.cimConfidentiality} onChange={v=>set('cimConfidentiality',v)} hint="Added to the end of the notice. Empty: none." maxLength={1000}/>
    <TextField label="About Us" wide rows={4} value={f.cimAbout} onChange={v=>set('cimAbout',v)} hint="Before the appendix. Up to 4,000 characters." maxLength={4000}/>
    <TextField label="Footer label" value={f.cimFooter} onChange={v=>set('cimFooter',v)} hint="Empty: Confidential." maxLength={60}/></div></Section>}
  {tab==='pages'&&<Section title="Contact on the CIM" note="On the brand's page. Empty name, email or phone: the deal's broker."><div className="form-grid">
    {[['name','Contact name'],['title','Job title'],['email','Email'],['phone','Phone'],['website','Website'],['address','Address']].map(([k,l])=><TextField key={k} label={l} value={f.contact[k]} onChange={v=>set('contact',{...f.contact,[k]:v})} maxLength={200}/>)}</div></Section>}
  {tab==='marketing'&&<Section title="Marketing rules for listings" note="Applied to every listing."><div className="form-grid">
   <TextField label="Seller-financing phrase" wide value={f.mkFinance} onChange={v=>set('mkFinance',v)} hint="Used word for word."/>
   <label className="formfield"><span className="fieldlabel">SBA financing claims</span><select value={f.mkSba} onChange={e=>set('mkSba',e.target.value)}><option value="allowed">Allowed when the facts mention SBA</option><option value="confirmed">Only with a confirmed SBA Financing section</option><option value="never">Never (no SBA wording)</option></select></label>
   <TextField label="Closing sentence" wide value={f.mkClosing} onChange={v=>set('mkClosing',v)} hint="Empty: none."/>
   <TextField label="Phrases never used (one per line)" wide rows={4} value={f.mkBanned} onChange={v=>set('mkBanned',v)} hint="Blocked in listings and titles."/>
  </div></Section>}
  {tab==='representation'&&<Section title="Representation by business type" note={<>“This {'{noun}'} is Represented by: {brand.name} – {'{specialty}'}”. Empty rows use the default.{rule&&<> {rule}</>}</>}>
   {f.rep.length?<table className="mini-table rep-table"><thead><tr><th>Business type</th><th>Noun</th><th>Specialty line</th><th></th></tr></thead><tbody>{f.rep.map((r,i)=><tr key={i}><td><select value={r.industry} onChange={e=>setRep(i,'industry',e.target.value)}><option value="">Choose…</option>{INDUSTRIES.map(x=><option key={x}>{x}</option>)}</select></td><td><input value={r.noun} onChange={e=>setRep(i,'noun',e.target.value)} placeholder="Company"/></td><td><input value={r.specialty} onChange={e=>setRep(i,'specialty',e.target.value)} placeholder="Technology Business Brokers"/></td><td><Button type="button" kind="ghost" onClick={()=>set('rep',f.rep.filter((_,j)=>j!==i))}>Remove</Button></td></tr>)}</tbody></table>:<p className="muted">No custom lines. Every business type uses the default.</p>}
   <Button type="button" kind="outline" onClick={()=>set('rep',[...f.rep,{industry:'',noun:'',specialty:''}])}><Plus size={15}/> Add business type</Button></Section>}
  <div className="page-bottom sticky-save"><span>{dirty?'Unsaved changes save automatically in a moment.':'All changes saved.'}</span><Button type="submit" loading={busy} disabled={!dirty&&!busy}><Save size={15}/> Save {brand.name}</Button></div></form>}

// The brand's logo on every CIM (cover card and footer). The owner uploads or removes it; administrators see it.
function BrandLogo({brand,owner,onSaved}){
 const [busy,setBusy]=useState(false),[msg,setMsg]=useState(null),[stamp,setStamp]=useState(Date.now());
 const done=r=>{onSaved(r.brand);setStamp(Date.now());setMsg({tone:'success',text:r.notice})};
 const upload=async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;setBusy(true);setMsg(null);try{done(await uploadFile(`/admin/brands/${brand._id}/logo`,file))}catch(err){setMsg({tone:'error',text:err.message})}finally{setBusy(false)}};
 const remove=async()=>{if(!window.confirm(`Remove the ${brand.name} logo from new CIMs?`))return;setBusy(true);setMsg(null);try{done(await api.del(`/admin/brands/${brand._id}/logo`))}catch(err){setMsg({tone:'error',text:err.message})}finally{setBusy(false)}};
 return <div className="brand-logo">{msg&&<Notice tone={msg.tone} onClose={()=>setMsg(null)}>{msg.text}</Notice>}
  <div className="brand-logo-row">{brand.hasLogo?<img className="brand-logo-img" src={`/api/admin/brands/${brand._id}/logo?v=${stamp}`} alt={`${brand.name} logo`}/>:<span className="brand-logo-empty">No logo yet</span>}
   {owner?<span className="brand-logo-actions"><label className={'btn outline'+(busy?' disabled':'')}><ImagePlus size={14}/> {brand.hasLogo?'Replace logo':'Upload logo'}<input type="file" accept="image/png,image/jpeg" hidden onChange={upload} disabled={busy}/></label>
    {brand.hasLogo&&<Button type="button" kind="ghost" onClick={remove} loading={busy}>Remove</Button>}</span>
   :<small className="muted">Only the owner changes the logo.</small>}</div>
  <small className="muted">A .png with a transparent background works best (.jpg also accepted, up to 5 MB). It sits on a white card on the cover and small in each page's footer.</small></div>}

// D36: the owner changes roles and administrator access; brand admins switch the access of their brokers off or on.
// Your own access and the owner's account are not editable here; the server keeps at least one active admin per brand.
const ago=iso=>{if(!iso)return 'Never';const m=(Date.now()-new Date(iso))/60000;if(m<1)return 'Just now';if(m<60)return `${Math.floor(m)} min ago`;const h=m/60;if(h<24)return `${Math.floor(h)} h ago`;const d=Math.floor(h/24);return d<30?`${d} day${d===1?'':'s'} ago`:new Date(iso).toLocaleDateString()};
function Users(){const {user}=useAuth();const owner=user.role==='owner';const [data,error,,reload]=useLoad('/admin/users'),[brandList]=useLoad('/admin/brands');
 const [msg,setMsg]=useState(null),[busy,setBusy]=useState(''),[flash,setFlash]=useState(''),[inviting,setInviting]=useState(false),[adding,setAdding]=useState(null);
 const liveBrands=(brandList?.brands||[]).filter(b=>b.active!==false);
 const [q,setQ]=useState(''),[brand,setBrand]=useState(''),[role,setRole]=useState(''),[showOff,setShowOff]=useState(true);
 if(error)return <Fail error={error}/>;if(!data)return <Loading/>;
 const change=async(u,b,patch)=>{setBusy(b._id);setMsg(null);try{const r=await api.patch(`/admin/memberships/${b._id}`,patch);setMsg({tone:'success',text:r.notice});setFlash(u._id);setTimeout(()=>setFlash(''),2500);reload()}catch(e){setMsg({tone:'error',text:e.message})}finally{setBusy('')}};
 // Short reason shown inline when a membership cannot be changed here; the long one is the hover text.
 const lock=(u,b)=>u._id===user.id?['Your own access','You cannot change your own access.']:u.role==='owner'?['Platform owner',"The owner's access is managed by the platform operator."]:!owner&&b.role==='admin'?['Owner only','Only the owner changes administrator access.']:null;
 const off=u=>!u.active||(u.brands.length>0&&u.brands.every(b=>!b.active));
 const users=data.users,brandNames=[...new Set(users.flatMap(u=>u.brands.map(b=>b.brand)))].sort();
 const count={admins:users.filter(u=>!off(u)&&u.brands.some(b=>b.active&&b.role==='admin')).length,brokers:users.filter(u=>!off(u)&&u.role!=='owner'&&u.brands.some(b=>b.active&&b.role==='broker')&&!u.brands.some(b=>b.active&&b.role==='admin')).length,inactive:users.filter(off).length};
 const needle=q.trim().toLowerCase();
 const shown=users.filter(u=>(!needle||u.name.toLowerCase().includes(needle)||u.email.toLowerCase().includes(needle))&&(!brand||u.brands.some(b=>b.brand===brand))&&(!role||(role==='owner'?u.role==='owner':u.brands.some(b=>b.role===role&&(!brand||b.brand===brand))))&&(showOff||!off(u)));
 const filtered=needle||brand||role||!showOff;
 return <div className="stack">
  <div className="panel form-panel"><div className="panel-heading"><div><span className="eyebrow">USERS</span><h3>People with access to your brands</h3><small className="muted">{plural(users.length,'person').replace('persons','people')} · {plural(count.admins,'admin')} · {plural(count.brokers,'broker')} · {count.inactive} inactive. Roles are per brand. {owner?'You manage administrators and brokers.':"You switch your brokers' access off or on; the owner manages administrators."}</small></div>
   {!inviting&&<Button onClick={()=>{setInviting(true);setMsg(null)}}><UserPlus size={15}/> Invite person</Button>}</div>
   {inviting&&<Modal title={owner?'Invite a broker or administrator':'Invite a broker'} className="invite-modal" onClose={()=>setInviting(false)}><InviteForm onCancel={()=>setInviting(false)} onDone={text=>{setInviting(false);setMsg({tone:'success',text});reload()}}/></Modal>}
   {adding&&<AddBrand person={adding} brands={liveBrands.filter(x=>!adding.brands.some(y=>y.brand===x.name))} onClose={()=>setAdding(null)} onDone={text=>{setAdding(null);setMsg({tone:'success',text});setFlash(adding._id);setTimeout(()=>setFlash(''),2500);reload()}}/>}
   {msg&&<Notice tone={msg.tone} onClose={()=>setMsg(null)}>{msg.text}</Notice>}
   <div className="um-toolbar"><label className="um-search"><Search size={15}/><input type="search" aria-label="Search people" placeholder="Search name or email" value={q} onChange={e=>setQ(e.target.value)}/></label>
    <select aria-label="Filter by brand" value={brand} onChange={e=>setBrand(e.target.value)}><option value="">All brands</option>{brandNames.map(n=><option key={n}>{n}</option>)}</select>
    <select aria-label="Filter by role" value={role} onChange={e=>setRole(e.target.value)}><option value="">All roles</option><option value="admin">Administrators</option><option value="broker">Brokers</option><option value="owner">Owner</option></select>
    <label className="checkbox-row"><input type="checkbox" checked={showOff} onChange={e=>setShowOff(e.target.checked)}/> Show inactive</label>
    {filtered&&<button type="button" className="plain-link" onClick={()=>{setQ('');setBrand('');setRole('');setShowOff(true)}}>Clear filters</button>}</div>
   {shown.length?<PagedTable className="um-table" items={shown} head={<thead><tr><th>Person</th><th>Brand access</th><th>MFA</th><th>Last sign-in</th></tr></thead>} row={u=><tr key={u._id} className={(off(u)?'is-off ':'')+(flash===u._id?'flash':'')}>
    <td data-label="Person"><div className="um-person"><span className="um-avatar">{(u.name||u.email).slice(0,1).toUpperCase()}</span><div><b>{u.name}</b>{u.role==='owner'&&<StatePill tone="good">Owner</StatePill>}{u._id===user.id&&<StatePill>You</StatePill>}{!u.active&&<StatePill tone="error">Account off</StatePill>}<small>{u.email}</small></div></div></td>
    <td data-label="Brand access">{u.brands.length?<div className="um-access">{u.brands.map(b=>{const why=lock(u,b),wait=busy===b._id||!b._id;return <div key={b._id||b.brand} className={'um-access-row'+(b.active?'':' off')}>
     {owner&&!why&&liveBrands.length>1?<select className="um-brand-select" aria-label={`Brand of ${u.name}'s ${b.role} access`} value={liveBrands.find(x=>x.name===b.brand)?._id||''} disabled={wait}
       onChange={e=>{const to=liveBrands.find(x=>x._id===e.target.value);if(to&&window.confirm(`Move ${u.name}'s ${b.role} access from ${b.brand} to ${to.name}?`))change(u,b,{brandId:to._id})}}>
       {!liveBrands.some(x=>x.name===b.brand)&&<option value="">{b.brand}</option>}{liveBrands.map(x=><option key={x._id} value={x._id} disabled={x.name!==b.brand&&u.brands.some(y=>y.brand===x.name)}>{x.name}</option>)}</select>
      :<span className="um-brand">{b.brand}</span>}
     {owner&&!why?<select aria-label={`Role of ${u.name} in ${b.brand}`} value={b.role} disabled={wait} onChange={e=>change(u,b,{role:e.target.value})}><option value="broker">Broker</option><option value="admin">Admin</option></select>:<StatePill tone={b.role==='admin'?'good':'muted'}>{b.role==='admin'?'Admin':'Broker'}</StatePill>}
     <label className={'switch'+(why?' locked':'')} title={why?why[1]:b.active?`Switch off ${u.name}'s access to ${b.brand}`:`Switch on ${u.name}'s access to ${b.brand}`}><input type="checkbox" role="switch" aria-label={`${u.name} active in ${b.brand}`} checked={b.active} disabled={!!why||wait} onChange={e=>{if(!e.target.checked&&!window.confirm(`Remove ${u.name}'s access to ${b.brand}? Their deals stay in place.`))return;change(u,b,{active:e.target.checked})}}/><span className="switch-track"/><span className="switch-text">{b.active?'Active':'Off'}</span></label>
     {why&&<span className="lock-note" title={why[1]}><Lock size={12}/>{why[0]}</span>}</div>})}
     {owner&&u.role!=='owner'&&u._id!==user.id&&liveBrands.some(x=>!u.brands.some(y=>y.brand===x.name))&&<button type="button" className="plain-link um-add-brand" onClick={()=>{setMsg(null);setAdding(u)}}><Plus size={13}/> Add brand access</button>}</div>:<span className="muted">{u.role==='owner'?'All brands':'No brand'}</span>}</td>
    <td data-label="MFA"><StatePill tone={u.mfaEnabled?'good':'amber'}>{u.mfaEnabled?'On':'Off'}</StatePill></td>
    <td data-label="Last sign-in" title={u.lastLogin?dateTime(u.lastLogin):''} className="um-when">{ago(u.lastLogin)}</td></tr>}/>:<p className="muted um-empty">{users.length?'No one matches these filters.':'No one has access to your brands yet.'}</p>}</div></div>}

// The work queue's deals, a screenful at a time (D73).
function QueueDeals({deals,open}){const pg=useFitPaged(deals);
 return <><div className="queue-rows" ref={pg.ref} style={pg.style}>{pg.rows.map(d=><div className="deal-row manager-row" key={d._id} onClick={()=>open(d._id)}><span className="deal-logo">{d.company?.[0]}</span><div className="deal-title"><strong className="clamp1" title={`${d.code} · ${d.company}`}>{d.code} · {d.company}</strong><small>{d.brand} · {d.broker} · stage {d.stage}</small></div><StatePill tone={TONE[d.listing]}>Listing {d.listing}</StatePill><StatePill tone={TONE[d.package]}>Package {d.package}</StatePill><ArrowRight size={17}/></div>)}</div><Pagination {...pg} onChange={pg.setPage}/></>}

// D70: the owner gives a person another brand, as broker or administrator.
function AddBrand({person,brands,onClose,onDone}){const [brandId,setBrandId]=useState(brands[0]?._id||''),[role,setRole]=useState('broker'),[busy,setBusy]=useState(false),[err,setErr]=useState('');
 const save=async()=>{setBusy(true);setErr('');try{onDone((await api.post(`/admin/users/${person._id}/memberships`,{brandId,role})).notice)}catch(e){setErr(e.message)}finally{setBusy(false)}};
 return <Modal title={`Add brand access for ${person.name}`} className="add-brand-modal" onClose={onClose}
  foot={close=><><span className="grow"/><Button kind="outline" onClick={close}>Cancel</Button><Button loading={busy} disabled={!brandId} onClick={save}>Add access</Button></>}>
  {err&&<Notice tone="error">{err}</Notice>}
  <div className="form-grid"><Field label="Brand"><select value={brandId} onChange={e=>setBrandId(e.target.value)}>{brands.map(b=><option key={b._id} value={b._id}>{b.name}</option>)}</select></Field>
   <Field label="Role"><select value={role} onChange={e=>setRole(e.target.value)}><option value="broker">Broker</option><option value="admin">Administrator</option></select></Field></div>
 </Modal>}

// Invite a broker (admins) or a broker/administrator (owner): creates the account and membership and emails a
// set-password link.
function InviteForm({onDone,onCancel}){const {user}=useAuth();const owner=user.role==='owner';const [brands]=useLoad('/admin/brands'),[f,setF]=useState({email:'',fullName:'',role:'broker',brandId:''}),[busy,setBusy]=useState(false),[msg,setMsg]=useState(null);
 const live=(brands?.brands||[]).filter(b=>b.active!==false),brandId=f.brandId||live[0]?._id||'';
 const submit=async e=>{e.preventDefault();setBusy(true);setMsg(null);try{const r=await api.post('/admin/users',{...f,role:owner?f.role:'broker',brandId});onDone(r.notice)}catch(err){setMsg({tone:'error',text:err.message})}finally{setBusy(false)}};
 return <form className="invite-card" onSubmit={submit}><div className="invite-head"><b>{owner?'Invite a broker or administrator':'Invite a broker'}</b><small className="muted">They get an email link to set a password. The link is never stored.</small></div>{msg&&<Notice tone={msg.tone} onClose={()=>setMsg(null)}>{msg.text}</Notice>}
  <div className="invite-grid"><TextField label="Email" type="email" required autoFocus value={f.email} onChange={v=>setF({...f,email:v})} placeholder="name@company.com"/><TextField label="Full name" value={f.fullName} onChange={v=>setF({...f,fullName:v})} placeholder="Required for a new account"/>
   {owner&&<Field label="Role"><select value={f.role} onChange={e=>setF({...f,role:e.target.value})}><option value="broker">Broker</option><option value="admin">Administrator</option></select></Field>}
   <Field label="Brand"><select value={brandId} onChange={e=>setF({...f,brandId:e.target.value})}>{live.map(b=><option key={b._id} value={b._id}>{b.name}</option>)}</select></Field></div>
  <div className="invite-actions"><Button type="button" kind="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" loading={busy} disabled={!f.email.trim()||!brandId}>Send invitation</Button></div></form>}

// Production overview: counts across the brands you administer.
function Overview(){const nav=useNavigate(),[data,error]=useLoad('/admin/overview');if(error)return <Fail error={error}/>;if(!data)return <Loading/>;
 const max=Math.max(1,...data.stages.map(s=>s.count));
 return <div className="stack"><div className="stat-grid"><Stat label="Deals" value={data.total} sub={`${data.createdLast30} created in 30 days`}/><Stat label="Launched (30 days)" value={data.launchedLast30}/><Stat label="Open CIM findings" value={data.openFindings}/><Stat label="Failed or blocked jobs" value={data.failedJobs}/><Stat label="Failed emails" value={data.failedEmails}/></div>
  <div className="overview-split"><div className="panel form-panel"><h3>Deals by stage</h3><table className="mini-table stage-bars"><tbody>{data.stages.map(s=><tr key={s.stage}><td>{s.stage}</td><td className="bar-cell">{s.count>0&&<span className="bar" style={{width:`${s.count/max*100}%`}} title={`${s.stage}: ${s.count}`}/>}</td><td className="num">{s.count}</td></tr>)}</tbody></table></div>
  <div className="panel form-panel"><h3>Deals by brand</h3><table className="mini-table"><tbody>{data.brands.map(b=><tr key={b.brand}><td>{b.brand}</td><td className="num">{b.count}</td></tr>)}</tbody></table>
   <div className="tool-actions"><Button kind="outline" onClick={()=>nav('/admin/queue')}>Open work queue <ArrowRight size={15}/></Button><Button kind="outline" onClick={()=>nav('/admin/registry')}>Deal registry <ArrowRight size={15}/></Button></div></div></div></div>}

// Deal registry: every deal in your brands with owner (broker), brand and stage; search and filter.
function Registry(){const nav=useNavigate(),[q,setQ]=useState(''),[brand,setBrand]=useState(''),[stage,setStage]=useState('');const query=new URLSearchParams({...(q&&{q}),...(brand&&{brand}),...(stage&&{stage})}).toString();
 const [data,error]=useLoad(`/admin/deals${query?`?${query}`:''}`);
 return <div className="panel form-panel"><div className="panel-heading"><div><span className="eyebrow">REGISTRY</span><h3>Deals</h3></div></div>
  <div className="filter-row"><input placeholder="Search code, company or broker" value={q} onChange={e=>setQ(e.target.value)}/><select value={brand} onChange={e=>setBrand(e.target.value)}><option value="">All brands</option>{(data?.brands||[]).map(b=><option key={b._id} value={b._id}>{b.name}</option>)}</select><select value={stage} onChange={e=>setStage(e.target.value)}><option value="">All stages</option>{(data?.stages||[]).map(s=><option key={s}>{s}</option>)}</select></div>
  {error&&<Fail error={error}/>}{!data?<Loading/>:data.deals.length?<PagedTable className="mini-table" items={data.deals} head={<thead><tr><th>Code</th><th>Company</th><th>Brand</th><th>Broker</th><th>Stage</th><th>Updated</th><th></th></tr></thead>} row={d=><tr key={d._id}><td className="nowrap">{d.code}</td><td>{d.company}{d.codeName&&<><br/><small className="muted">{d.codeName}</small></>}</td><td>{d.brand}</td><td>{d.broker}</td><td><StatePill tone="muted">{d.stage}</StatePill></td><td className="nowrap">{dateTime(d.updatedAt)}</td><td><Button kind="ghost" onClick={()=>nav(`/deals/${d._id}`)}>Open</Button></td></tr>}/>:<p className="muted">No deals match.</p>}</div>}

const STATUS_TONE={proposed:'amber',approved:'good',deployed:'good',rejected:'muted',rolled_back:'error'};
export function ProposalTable({proposals,act,isOwner}) {
 const pg=useFitPaged(proposals,{min:2}),{ref,style}=pg;
 if(!proposals.length) return <p className="muted">No corrections yet.</p>;
 return <><div className="proposal-list" aria-label="Correction requests" ref={ref} style={style}>
  {pg.rows.map(p=>{
   const brandChanges=Object.entries(p.brandChanges||{});
   const hasActions=(isOwner&&p.status==='proposed')||p.status==='approved'||(isOwner&&p.status==='deployed');
   return <article className="proposal-item" key={p._id}>
    <div className="proposal-item-main">
     <div className="proposal-item-heading">
      <strong className="proposal-title">{p.title}</strong>
      <StatePill tone={STATUS_TONE[p.status]}>{p.status.replace('_',' ')}</StatePill>
     </div>
     {p.description&&<p className="proposal-description">{p.description}</p>}
     {brandChanges.length>0&&<details className="proposal-changes">
      <summary>Review proposed brand changes ({brandChanges.length})</summary>
      <dl>{brandChanges.map(([key,value])=><div key={key} className="proposal-change-row">
       <dt>{key}</dt>
       <dd><code>{typeof value==='string'?value:JSON.stringify(value)}</code></dd>
      </div>)}</dl>
     </details>}
     {p.rejectionNote&&<p className="danger-text proposal-note">Rejected: {p.rejectionNote}</p>}
     <div className="proposal-meta">
      <span>Scope: <b>{p.scope}{p.brand?` · ${p.brand}`:''}</b></span>
      <span>{dateTime(p.createdAt)}{p.occurrences>1?` · seen in ${p.occurrences} deals`:''}</span>
      {p.decidedBy&&<span>Decision: {p.decidedBy}</span>}
      {p.appliedAt&&<span>Applied: {dateTime(p.appliedAt)}</span>}
      {p.commitSha&&<span>Commit: <code>{p.commitSha}</code></span>}
     </div>
    </div>
    {hasActions&&<div className="proposal-actions">
     {isOwner&&p.status==='proposed'&&<>
      <Button kind="outline" onClick={()=>act(p,'approved')}>Approve</Button>
      <Button kind="ghost" onClick={()=>act(p,'rejected')}>Reject</Button>
     </>}
     {p.status==='approved'&&<Button kind="outline" onClick={()=>act(p,'deployed')}>Mark deployed</Button>}
     {isOwner&&p.status==='deployed'&&<Button kind="ghost" onClick={()=>act(p,'rolled_back')}>Roll back</Button>}
    </div>}
   </article>;
  })}
 </div><Pagination {...pg} onChange={pg.setPage}/></>;
}
export async function actOnProposal(p,status){const body={status};if(status==='rejected'){const note=prompt('Why is this change rejected? (required)');if(!note||note.trim().length<5){alert('A rejection needs a note of at least 5 characters.');return null}body.note=note}if(status==='deployed'){const sha=prompt('Commit SHA that deployed this change');if(!sha)return null;body.commitSha=sha}return api.patch(`/admin/corrections/${p._id}`,body)}

function Corrections(){const {user}=useAuth(),[data,error,setData]=useLoad('/admin/corrections'),[brands]=useLoad('/admin/brands'),[f,setF]=useState({title:'',description:'',scope:'platform',brandId:''}),[msg,setMsg]=useState(null),[formMsg,setFormMsg]=useState(null),[busy,setBusy]=useState(false),[adding,setAdding]=useState(false);
 if(error)return <Fail error={error}/>;if(!data)return <Loading/>;
 const submit=async e=>{e.preventDefault();setBusy(true);setFormMsg(null);try{setData(await api.post('/admin/corrections',{...f,brandId:f.scope==='brand'?f.brandId:''}));setF({title:'',description:'',scope:'platform',brandId:''});setAdding(false);setMsg({tone:'success',text:'Correction filed for owner approval.'})}catch(err){setFormMsg({tone:'error',text:err.message})}finally{setBusy(false)}};
 const act=async(p,status)=>{try{const r=await actOnProposal(p,status);if(r)setData(r)}catch(err){setMsg({tone:'error',text:err.message})}};
 return <div className="stack">
  <div className="panel form-panel"><div className="panel-heading"><div><span className="eyebrow">CORRECTIONS</span><h3>Corrections</h3></div><Button onClick={()=>{setFormMsg(null);setAdding(true)}}><Plus size={15}/> New correction</Button></div>
   {msg&&<Notice tone={msg.tone} onClose={()=>setMsg(null)}>{msg.text}</Notice>}
   <ProposalTable proposals={data.proposals} act={act} isOwner={user.role==='owner'}/></div>
  {adding&&<Modal title="Propose a permanent correction" onClose={()=>setAdding(false)} foot={close=><><span className="grow"/><Button kind="outline" type="button" onClick={close}>Cancel</Button><Button type="submit" form="correction-form" loading={busy}>File correction</Button></>}>
  <form id="correction-form" onSubmit={submit}>{formMsg&&<Notice tone={formMsg.tone} onClose={()=>setFormMsg(null)}>{formMsg.text}</Notice>}<div className="form-grid">
  <TextField label="Title" required value={f.title} onChange={v=>setF({...f,title:v})} maxLength={200}/>
  <Field label="Scope"><select value={f.scope} onChange={e=>setF({...f,scope:e.target.value})}>{data.scopes.map(s=><option key={s} value={s}>{s}</option>)}</select></Field>
  {f.scope==='brand'&&<Field label="Brand" required><select required value={f.brandId} onChange={e=>setF({...f,brandId:e.target.value})}><option value="">Choose…</option>{(brands?.brands||[]).map(b=><option key={b._id} value={b._id}>{b.name}</option>)}</select></Field>}
  <TextField label="What should change, and why" required wide rows={3} value={f.description} onChange={v=>setF({...f,description:v})}/>
 </div></form></Modal>}</div>}
