import React,{useEffect,useState} from 'react';
import {api,money,downloadFile,dateTime} from '../lib/api.js';
import {emailNote} from '../lib/invite.js';
import {useAuth} from '../App.jsx';
import {Button,Notice,TextField,StatePill,StaleBanner} from '../components/UI.jsx';
import Modal from '../components/Modal.jsx';
import {usePart,StepTabs,Pane,ActionDock,AttentionList,HowTo,StepTrack} from '../components/StepKit.jsx';
import {CalendarDays,Download,Mail,ChevronLeft,ChevronRight,CheckCircle2,XCircle,ArrowRight} from 'lucide-react';

const channels=['Website','Facebook','Instagram','BizBuySell','Email blast'];
const TIER_LABEL={showcase:'Showcase',diamond:'Diamond',needs_confirmation:'Needs confirmation'};
// The launch states shown here end with the administrator's acknowledgement: the client's workflow ends when the
// administration team has the package, so the server's "Listing publication confirmed" row is not shown or recorded.
const launchRows=deal=>(deal.launchStates||[]).filter(e=>e.label!=='Listing publication confirmed');

export default function Launch({deal,updateFrom,saveAction,busy,go}){
 const {user}=useAuth();
 const [l,setL]=useState({blastDate:deal.launch?.blastDate||'',blastPeriod:deal.launch?.blastPeriod||'AM',channels:deal.launch?.channels||deal.launchDefaults?.channels||channels.filter(c=>c!=='Email blast'),renewalInstructions:deal.launch?.renewalInstructions||deal.renewalOptions?.[0]||''});
 const listings=deal.listings||{},validity=deal.validity||{},override=listings.tierOverride;
 const tier=TIER_LABEL[listings.tier]||'Needs confirmation';const rep=listings.representation;
 const isAdmin=['admin','owner'].includes(user?.role);
 const isDiamond=listings.tier==='diamond';const renewal=isDiamond?l.renewalInstructions:(deal.renewalOptions?.[0]||'');
 // A slot that is already taken moves to the next free one on the server; its notice says which was reserved.
 async function save(){return saveAction(async()=>updateFrom(await api.patch(`/deals/${deal._id}/launch`,{...l,renewalInstructions:renewal})))}
 const pkg=deal.launchPackage;const events=launchRows(deal);
 const [part,setPart]=usePart(['info','schedule','package'],deal.launch?.blastDate?'package':'info');
 const slotText=(date,period)=>{if(!date)return '';const d=new Date(date+'T12:00:00');return `${period} · ${d.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'})}`};
 const changed=l.blastDate!==(deal.launch?.blastDate||'')||l.blastPeriod!==(deal.launch?.blastPeriod||'AM');
 // Sent: reserved and sent to the administrator, nothing changed since. Then the next thing is step 6, used only when
 // the listing needs refreshing; any change here (slot, channels, renewal) is sent again with the same button.
 const sameList=(a,b)=>[...(a||[])].sort().join('|')===[...(b||[])].sort().join('|');
 const edited=changed||(!!deal.launch&&(!sameList(l.channels,deal.launch.channels)||(isDiamond&&l.renewalInstructions!==(deal.launch.renewalInstructions||''))));
 const sent=!!deal.launch?.blastDate&&!edited&&validity.schedule?.state!=='stale'&&validity.listing?.state!=='stale';
 const tabs=[
  {key:'info',label:'Listing info',mark:listings.status==='approved'&&validity.listing?.state!=='stale'?{tone:'good'}:{tone:'bad'}},
  {key:'schedule',label:'Schedule',mark:deal.launch?.blastDate&&!changed?{tone:'good'}:l.blastDate?{tone:'muted',text:'•'}:null},
  {key:'package',label:'Package',mark:pkg?(pkg.complete?{tone:'good'}:{tone:'bad',text:String(pkg.missing.length)}):null}];
 const reasons=[];
 if(listings.status!=='approved')reasons.push({text:'Approve the listing content',onClick:()=>go(4)});
 else if(validity.listing?.state==='stale')reasons.push({text:'Approved listing content is out of date',onClick:()=>go(4)});
 if(!l.blastDate)reasons.push({text:'Pick an email-blast slot',onClick:()=>setPart('schedule')});
 if(!l.channels.length)reasons.push({text:'Choose at least one channel',onClick:()=>setPart('info')});
 const pkgMissing=pkg&&!pkg.complete?pkg.missing.length:0;
 // Concept 10: the step bar, the tabs, then the tab's document and the rail (the launch states, the email blast, the
 // calendar and admin notification, how this step works).
 const at=events.findIndex(e=>e.state!=='done');
 const track=events.map((e,i)=>({label:e.label,detail:e.detail,state:e.state==='done'?'done':['stale','failed'].includes(e.state)?'bad':i===at?'current':'todo'}));
 return <div className="stack launch-doc"><div className="panel form-panel step-panel launch-step">
  <ActionDock lead={<><h3>Listing Info for Admin & Launch</h3></>}
   status={<>{l.blastDate?<span className={'slot-chip'+(changed?' new':'')}><CalendarDays size={14}/>{slotText(l.blastDate,l.blastPeriod)}{changed&&deal.launch?.blastDate?' (not saved)':''}</span>:<StatePill tone="amber">No slot picked</StatePill>}{pkgMissing>0&&<button type="button" className="dock-chip link" onClick={()=>setPart('package')}>{pkgMissing} package item{pkgMissing>1?'s':''} missing</button>}</>}
   reasons={reasons} ready={sent?'Sent to admin — relaunch only when the listing needs refreshing':deal.launch?.blastDate&&!changed?'Slot reserved':'Ready to reserve'}
   tools={listings.formFileId&&<Button kind="outline" title="Download the Listing Info for Admin (Word)" onClick={()=>downloadFile(`/deals/${deal._id}/files/${listings.formFileId}`,`${deal.code}_Listing_Info_for_Admin.docx`)}><Download size={15}/> Download admin form</Button>}>
   {sent?<Button onClick={()=>go(6)}>CONTINUE TO RELAUNCH DEAL <ArrowRight size={16}/></Button>
   :<Button onClick={save} loading={busy} disabled={listings.status!=='approved'||validity.listing?.state==='stale'||!l.blastDate}><CalendarDays size={15}/> Reserve slot & send to admin</Button>}
  </ActionDock>
  <div className="step-tabsbar"><StepTabs tabs={tabs} part={part} onChange={setPart}/></div>
  <div className="step-workspace">
   <div className="step-main">
    <AttentionList>
     <StaleBanner entry={validity.listing} label="The approved listing content" go={go}/>
     <StaleBanner entry={validity.schedule} label="The launch schedule"/>
     {validity.schedule?.state!=='stale'&&<StaleBanner entry={validity.package} label="The admin package"/>}
    </AttentionList>
    <Pane show={part==='info'}>
     <div className="doc-sheet admin-sheet"><div className="admin-info-doc"><div className="admin-doc-title"><span className="eyebrow">LISTING INFO FOR ADMIN</span><h3>{deal.companyName}</h3><small>{deal.brand} · {deal.businessType}</small></div>
    <div className="admin-row"><b>Publication approval</b><span>{l.channels.join(', ')||'None selected'}</span></div>
    <div className="admin-row"><b>BizBuySell tier</b><span><strong>{tier}</strong>{override?<><br/><small>Administrative override by {override.by}: {override.reason}. Computed tier: {TIER_LABEL[listings.computedTier]||listings.computedTier}.</small></>:listings.tierReason?<><br/><small>{listings.tierReason}</small></>:null}</span></div>
    <div className="admin-row"><b>Asking price</b><span>{deal.openPrice?'Open price':money(deal.askingPrice)}</span></div>
    <div className="admin-row"><b>Website title</b><span>{listings.websiteTitle||'Not prepared'}</span></div>
    <div className="admin-row"><b>BBS main title</b><span>{listings.bbsTitle||'Not prepared'}</span></div>
    <div className="admin-row"><b>BBS subtitle</b><span>{listings.bbsSubtitle||'Not prepared'}</span></div>
    <div className="admin-row"><b>Description</b><span>Website: Company Profile + / All Other Sites: Intro +</span></div>
    <div className="admin-row"><b>Representation</b><span>{rep?<>{rep.heading}<br/>{rep.brand}<br/>{rep.specialty}</>:'Approve the listing content first.'}</span></div>
   </div></div>
     <div className="launch-options">
    <div className="subsection"><h4>Publication channels</h4><div className="channel-grid">{channels.map(ch=><label key={ch} className={'channel-chip'+(l.channels.includes(ch)?' on':'')}><input type="checkbox" checked={l.channels.includes(ch)} onChange={e=>setL(x=>({...x,channels:e.target.checked?[...x.channels,ch]:x.channels.filter(c=>c!==ch)}))}/>{ch}</label>)}</div></div>
    <div className="subsection"><h4 id="renewal-label">BBS renewal instruction</h4><label className="formfield wide renewal-field"><select aria-labelledby="renewal-label" value={renewal} disabled={!isDiamond} onChange={e=>setL(x=>({...x,renewalInstructions:e.target.value}))}>{(deal.renewalOptions||[]).map(o=><option key={o}>{o}</option>)}</select><small className="muted">{isDiamond?'Choose from the controlled list.':'Only Diamond listings choose a renewal option; other tiers use the first option.'}</small></label></div>
   </div>
    </Pane>
    <Pane show={part==='schedule'}><div className="doc-sheet cal-sheet">
     <LaunchCalendar deal={deal} value={l} onPick={(blastDate,blastPeriod)=>setL(x=>({...x,blastDate,blastPeriod}))}/>
    </div></Pane>
    <Pane show={part==='package'}><div className="doc-sheet">
     {pkg?<PackagePanel deal={deal} isAdmin={isAdmin} updateFrom={updateFrom} saveAction={saveAction} busy={busy} only="check"/>:<p className="muted pane-empty">APPROVE LISTING CONTENT reserves the next free email-blast slot and sends this package. If no slot was free, pick one in <button className="plain-link" onClick={()=>setPart('schedule')}>Schedule</button>, then press <b>Reserve slot & send to admin</b>.</p>}
   {pkg&&events.length>0?<PackagePanel deal={deal} isAdmin={isAdmin} updateFrom={updateFrom} saveAction={saveAction} busy={busy} only="status" compact/>:null}
    </div></Pane>
   </div>
   <aside className="step-rail" aria-label="Launch states, email blast and notifications">
    <section className="rail-card rail-track"><h4>Launch states</h4><StepTrack items={track} note={events.length?undefined:'Launch states appear once a slot is reserved.'}/></section>
    {isAdmin&&listings.status==='approved'&&<TierOverride deal={deal} tier={tier} updateFrom={updateFrom} saveAction={saveAction} busy={busy}/>}
    <section className="rail-card"><div className="integration-status"><div><Mail size={18}/><b>Admin notification</b><span>{(n=>n.text+(n.at?` · ${dateTime(n.at)}`:''))(emailNote((deal.emails||[]).find(e=>e.kind==='admin_listing')))}</span></div></div></section>
    {deal.launch?.blastDate&&<LaunchExtras deal={deal} updateFrom={updateFrom} saveAction={saveAction} busy={busy} only="history"/>}
    {deal.launch?.blastDate&&<LaunchExtras deal={deal} updateFrom={updateFrom} saveAction={saveAction} busy={busy} only="blasts"/>}
    <HowTo>APPROVE LISTING CONTENT already reserved the next free email-blast slot in the DealHack calendar and sent the Listing Info for Admin. Change the slot (click a free AM or PM slot in the calendar), the channels or the extra dates here: saving sends the package again, marked (Updated). A slot that is already taken moves to the next free one (the other half of that day first), and the page says which slot was reserved. The package is emailed to the brand's administrators and owner only when every item is complete. Expected package: Marketplace Content, Company Overview, Listing Info, titles, tier, launch date, approved interview, PowerPoint and PDF CIM links. The Google Sheets calendar is not connected yet.</HowTo>
   </aside>
  </div>
 </div></div>
}

const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const pad=n=>String(n).padStart(2,'0');
// Month grid of AM/PM email-blast slots for the brand. Other brokers' deals show only as "Reserved".
// The slot is chosen in the grid itself (each AM/PM cell is a button), so there is no separate date field.
function LaunchCalendar({deal,value,onPick}){
 const start=value.blastDate?value.blastDate.slice(0,7):new Date().toISOString().slice(0,7);
 const [month,setMonth]=useState(start),[data,setData]=useState(null),[error,setError]=useState('');
 useEffect(()=>{let live=true;setError('');api.get(`/deals/${deal._id}/calendar?month=${month}`).then(r=>live&&setData(r)).catch(e=>live&&setError(e.message));return ()=>{live=false}},[deal._id,month,deal.launch?.blastDate,deal.launch?.blastPeriod]);
 const [y,m]=month.split('-').map(Number);const shift=d=>{const t=new Date(y,m-1+d,1);setMonth(`${t.getFullYear()}-${pad(t.getMonth()+1)}`)};
 const days=[];const first=new Date(y,m-1,1);const lead=(first.getDay()+6)%7;for(let i=0;i<lead;i++)days.push(null);for(let d=1;d<=new Date(y,m,0).getDate();d++)days.push(d);
 const today=data?.today||new Date().toISOString().slice(0,10);const holiday=iso=>(data?.holidays||[]).includes(iso);
 const slot=(iso,period)=>(data?.slots||[]).find(s=>s.date===iso&&s.period===period);
 return <div className="subsection launch-calendar" data-testid="launch-calendar"><div className="cal-head"><h4>Email blast calendar · {data?.brand||deal.brand}</h4><span className="tool-actions">{data?.nextFree&&<Button kind="outline" className="cal-next" onClick={()=>onPick(data.nextFree.date,data.nextFree.period)}>Next free: {data.nextFree.period} · {data.nextFree.date}</Button>}<Button kind="outline" onClick={()=>shift(-1)} aria-label="Previous month"><ChevronLeft size={15}/></Button><b>{MONTHS[m-1]} {y}</b><Button kind="outline" onClick={()=>shift(1)} aria-label="Next month"><ChevronRight size={15}/></Button></span></div>
  {error&&<Notice tone="error">{error}</Notice>}
  <div className="cal-grid">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><div className="cal-dow" key={d}>{d}</div>)}{days.map((d,i)=>{if(!d)return <div className="cal-day empty" key={'e'+i}/>;const iso=`${month}-${pad(d)}`;const weekend=i%7>=5;const past=iso<today;
   const off=holiday(iso);return <div className={'cal-day'+(weekend?' weekend':'')+(past?' past':'')+(off?' holiday':'')} key={iso}><span className="cal-num">{d}</span>{off&&<small className="cal-holiday">Holiday</small>}{!weekend&&!off&&['AM','PM'].map(p=>{const s=slot(iso,p);const mine=s&&s.dealId===deal._id;const picked=value.blastDate===iso&&value.blastPeriod===p;
    const cls='cal-slot '+(mine?'mine':s?'taken':'free')+(picked?' picked':'');
    const note=s?(mine?'This deal':s.label):'Free';
    return <button type="button" key={p} className={cls} disabled={past||(!!s&&!mine)} title={s?s.label:'Free: click to choose'} aria-label={`${iso} ${p}: ${note}`} onClick={()=>onPick(iso,p)}>{p} <span className="cal-slot-note">{note}</span></button>})}</div>})}</div>
  <div className="cal-foot"><small className="muted">Times are in the brand's time zone ({data?.timezone||'—'}). Click a free slot to choose it, then press “Reserve slot & send to admin”.</small></div></div>
}

function PackagePanel({deal,isAdmin,updateFrom,saveAction,busy,only,compact}){
 const pkg=deal.launchPackage,[note,setNote]=useState('');
 const events=launchRows(deal);const ackDone=events.find(e=>e.label==='Administrative acknowledgement')?.state==='done';
 const acknowledge=()=>saveAction(async()=>{const r=await api.post(`/deals/${deal._id}/launch/events`,{kind:'admin_ack',note});updateFrom(r);setNote('')});
 return <>
  {only==="check"&&<div className="subsection first" data-testid="package-check"><div className="panel-heading"><div><h4>Package check</h4><small>The admin email is sent only when every item is complete.</small></div><StatePill tone={pkg.complete?'good':'amber'}>{pkg.complete?'Complete':`${pkg.missing.length} missing`}</StatePill></div>
   <ul className="check-list">{pkg.fields.map(f=><li key={f.name} className={f.ok?'ok':'bad'}>{f.ok?<CheckCircle2 size={15}/>:<XCircle size={15}/>}<b>{f.name}</b>{!f.ok&&<small>{f.message}</small>}</li>)}</ul>
   <h4>Deliverables (artifact registry)</h4>
   <table className="mini-table"><thead><tr><th>Deliverable</th><th>Source</th><th>Status</th></tr></thead><tbody>{pkg.artifacts.rows.map(r=><tr key={r.type}><td>{r.label}{!r.required&&<small className="muted"> (optional)</small>}</td><td>{r.source||'—'}</td><td>{r.ok?<StatePill tone="good">Current</StatePill>:<><StatePill tone={r.required?'error':'amber'}>Missing</StatePill> <small>{r.problem}</small></>}</td></tr>)}</tbody></table>
  </div>}
  {only==="status"&&events.length>0&&!compact&&<div className="subsection first" data-testid="launch-states"><h4>Launch states</h4><ol className="launch-ladder">{events.map(r=><li key={r.label} className={r.state}><span className="n">{r.state==='done'?'✓':r.state==='stale'||r.state==='failed'?'!':''}</span><b>{r.label}</b><small>{r.detail}</small></li>)}</ol>
   <p className="muted tiny">A prepared package is never reported as a delivered email or a live listing.</p>
   {isAdmin&&pkg.complete&&!ackDone&&<div className="event-box"><TextField label="Note (optional)" value={note} onChange={setNote} wide/>
    <div className="tool-actions"><Button kind="outline" onClick={acknowledge} loading={busy}>Acknowledge package</Button></div></div>}
  </div>}
  {only==="status"&&compact&&isAdmin&&pkg.complete&&!ackDone&&<div className="subsection"><h4>Administrative acknowledgement</h4><div className="event-box"><TextField label="Note (optional)" value={note} onChange={setNote} wide/>
   <div className="tool-actions"><Button kind="outline" onClick={acknowledge} loading={busy}>Acknowledge package</Button></div></div></div>}
  {only==="status"&&deal.reservations?.length>0&&<div className="subsection"><h4>Reservation history</h4><table className="mini-table"><thead><tr><th>Launch</th><th>Slot</th><th>Status</th><th>Reserved</th></tr></thead><tbody>{deal.reservations.map((r,i)=><tr key={i}><td>#{r.launch}</td><td>{r.period} · {r.date}</td><td><StatePill tone={r.status==='released'?'muted':'good'}>{r.status}</StatePill></td><td>{new Date(r.reservedAt).toLocaleString()}</td></tr>)}</tbody></table></div>}
 </>
}

// Administrative tier override (prototype G1.6.2): reason and evidence required; bound to the tier inputs, so a
// change to price type, asking price or verified SDE makes it stale until the tier is confirmed again.
function TierOverride({deal,tier,updateFrom,saveAction,busy}){
 // D106: a rail card (the tier in use and one button) and a modal with the form, instead of a box in the Listing Info sheet.
 const current=deal.listings?.tierOverride,stale=!!deal.validity?.schedule?.reason?.includes('Tier inputs');
 const blank=()=>({tierOverride:current?.tier||'diamond',reason:current?.reason||'',evidenceFileId:current?.evidenceFileId||''});
 const [open,setOpen]=useState(false),[form,setForm]=useState(blank);
 const show=()=>{setForm(blank());setOpen(true)};
 const submit=async body=>{if(await saveAction(async()=>{const r=await api.post(`/deals/${deal._id}/launch/tier`,body);updateFrom(r);return true}))setOpen(false)};
 return <section className={'rail-card tier-card'+(stale?' warn':'')}><h4>BizBuySell tier</h4>
  <p><b>{tier}</b><small>{current?`Override by ${current.by}`:'Computed'}{stale?' · tier inputs changed':''}</small></p>
  <Button kind="outline" onClick={show}>{stale?'Confirm tier':current?'Change override':'Override tier'}</Button>
  {open&&<Modal className="override-modal" title="Override BizBuySell tier" onClose={()=>setOpen(false)}
   foot={close=><><Button kind="outline" onClick={close}>Cancel</Button><span className="grow"/>{current&&<Button kind="outline" onClick={()=>submit({tierOverride:null})} loading={busy}>Remove override</Button>}<Button onClick={()=>submit(form)} loading={busy} disabled={form.reason.trim().length<10||!form.evidenceFileId}>{current?'Confirm override':'Apply override'}</Button></>}>
   <label className="formfield"><span className="fieldlabel">Tier</span><select value={form.tierOverride} onChange={e=>setForm(f=>({...f,tierOverride:e.target.value}))}><option value="showcase">Showcase</option><option value="diamond">Diamond</option></select></label>
   <TextField label="Reason" rows={3} value={form.reason} onChange={v=>setForm(f=>({...f,reason:v}))} placeholder="Why the computed tier does not apply (10 characters or more)" required/>
   <label className="formfield"><span className="fieldlabel">Evidence <b> *</b></span><select value={form.evidenceFileId} onChange={e=>setForm(f=>({...f,evidenceFileId:e.target.value}))}><option value="">Choose an uploaded document…</option>{(deal.files||[]).map(f=><option key={f._id} value={f._id}>{f.name}</option>)}</select></label>
  </Modal>}
 </section>
}

// Extra email-blast dates for the current launch, plus "Prepare package" (rebuild the admin form and send it again
// when complete) and the history of every package preparation.
const TRIGGER_LABEL={approval:'Listing approved',schedule:'Schedule saved',blast_dates:'Blast dates changed',manual:'Prepare package'};
function LaunchExtras({deal,updateFrom,saveAction,busy,only}){
 const [blast,setBlast]=useState({blastDate:'',blastPeriod:'AM'}),[historyOpen,setHistoryOpen]=useState(false),[adding,setAdding]=useState(false);
 const extra=deal.launch?.extraBlasts||[],packages=deal.launch?.packages||[];
 const add=()=>saveAction(async()=>{updateFrom(await api.post(`/deals/${deal._id}/launch/blasts`,blast));setBlast({blastDate:'',blastPeriod:'AM'});setAdding(false)});
 const remove=id=>saveAction(async()=>updateFrom(await api.del(`/deals/${deal._id}/launch/blasts/${id}`)));
 const prepare=()=>saveAction(async()=>updateFrom(await api.post(`/deals/${deal._id}/launch/package`)));
 // The history table grows with every preparation and relaunch: one line here, the table in a modal (no long page).
 const last=packages[packages.length-1];
 if(only==="history")return <section className="rail-card rail-extra launch-history"><h4>Package</h4>
  <small className="muted">{packages.length?`${packages.length} prepared · last ${new Date(last.at).toLocaleDateString()}${last.complete?' · complete':` · ${last.missing.length} missing`}`:'Not prepared yet'}</small>
  <div className="rail-actions">{packages.length>0&&<Button kind="outline" onClick={()=>setHistoryOpen(true)}>View history</Button>}<Button kind="outline" onClick={prepare} loading={busy} title="Rebuild the admin form and send it again when complete">Prepare package</Button></div>
  {historyOpen&&<Modal title="Package history" sub={`Launch #${deal.launch.number}`} className="history-modal" onClose={()=>setHistoryOpen(false)}>{packages.length?<table className="mini-table"><thead><tr><th>When</th><th>By</th><th>Trigger</th><th>Complete</th><th>Emailed to</th><th>Form</th></tr></thead><tbody>{packages.map((p,i)=><tr key={i}><td>{new Date(p.at).toLocaleString()}</td><td>{p.by}</td><td>{TRIGGER_LABEL[p.trigger]||p.trigger}</td><td>{p.complete?<StatePill tone="good">Complete</StatePill>:<span title={p.missing.join(' · ')}><StatePill tone="amber">{p.missing.length} missing</StatePill></span>}</td><td>{p.emailedTo.join(', ')||'—'}</td><td><Button kind="ghost" onClick={()=>downloadFile(`/deals/${deal._id}/files/${p.formFileId}`,`${deal.code}_Listing_Info_for_Admin.docx`)}>Download</Button></td></tr>)}</tbody></table>:<p className="muted">No package prepared yet.</p>}</Modal>}
 </section>;
 return <section className="rail-card rail-extra extra-blasts"><h4>Extra email blasts</h4>
  <small className="muted">Main blast: {deal.launch.blastPeriod} · {deal.launch.blastDate}</small>
  {extra.length>0&&<ul className="plain-list">{extra.map(b=><li key={b._id}><span>{b.period} · {b.date}</span><Button kind="ghost" onClick={()=>remove(b._id)}>Release</Button></li>)}</ul>}
  <div className="rail-actions"><Button kind="outline" onClick={()=>setAdding(true)}>+ Add blast date</Button></div>
  {adding&&<Modal title="Add an extra email blast" onClose={()=>setAdding(false)} foot={close=><><span className="grow"/><Button kind="outline" onClick={close}>Cancel</Button><Button onClick={add} loading={busy} disabled={!blast.blastDate}>Add blast date</Button></>}>
   <div className="form-grid"><TextField label="Extra blast date" type="date" value={blast.blastDate} onChange={v=>setBlast(x=>({...x,blastDate:v}))}/><label className="formfield"><span className="fieldlabel">AM / PM</span><select value={blast.blastPeriod} onChange={e=>setBlast(x=>({...x,blastPeriod:e.target.value}))}><option>AM</option><option>PM</option></select></label></div></Modal>}
 </section>
}
