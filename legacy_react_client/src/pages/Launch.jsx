import React,{useEffect,useState} from 'react';
import {api,money,downloadFile} from '../lib/api.js';
import {useAuth} from '../App.jsx';
import {Button,Notice,TextField,StatePill,StaleBanner} from '../components/UI.jsx';
import {usePart,StepTabs,Pane,ActionDock,AttentionList,HowTo} from '../components/StepKit.jsx';
import {CalendarDays,Mail,ChevronLeft,ChevronRight,CheckCircle2,XCircle} from 'lucide-react';

const channels=['Website','Facebook','Instagram','BizBuySell','Email blast'];
const TIER_LABEL={showcase:'Showcase',diamond:'Diamond',needs_confirmation:'Needs confirmation'};

export default function Launch({deal,updateFrom,saveAction,busy,go}){
 const {user}=useAuth();
 const [l,setL]=useState({blastDate:deal.launch?.blastDate||'',blastPeriod:deal.launch?.blastPeriod||'AM',channels:deal.launch?.channels||channels,renewalInstructions:deal.launch?.renewalInstructions||deal.renewalOptions?.[0]||''}),[warning,setWarning]=useState('');
 const listings=deal.listings||{},validity=deal.validity||{},override=listings.tierOverride;
 const tier=TIER_LABEL[listings.tier]||'Needs confirmation';const rep=listings.representation;
 const isAdmin=['admin','owner'].includes(user?.role);
 const isDiamond=listings.tier==='diamond';const renewal=isDiamond?l.renewalInstructions:(deal.renewalOptions?.[0]||'');
 async function save(){setWarning('');return saveAction(async()=>{try{const result=await api.patch(`/deals/${deal._id}/launch`,{...l,renewalInstructions:renewal});updateFrom(result)}catch(e){if(e.data?.suggestion){setWarning(e.message);setL(x=>({...x,...e.data.suggestion}))}throw e}})}
 const pkg=deal.launchPackage;const events=deal.launchStates||[];
 const [part,setPart]=usePart(['info','schedule','package','status'],deal.launch?.blastDate?'package':'info');
 const slotText=(date,period)=>{if(!date)return '';const d=new Date(date+'T12:00:00');return `${period} · ${d.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'})}`};
 const changed=l.blastDate!==(deal.launch?.blastDate||'')||l.blastPeriod!==(deal.launch?.blastPeriod||'AM');
 const tabs=[
  {key:'info',label:'Listing info',mark:listings.status==='approved'&&validity.listing?.state!=='stale'?{tone:'good'}:{tone:'bad'}},
  {key:'schedule',label:'Schedule',mark:deal.launch?.blastDate&&!changed?{tone:'good'}:l.blastDate?{tone:'muted',text:'•'}:null},
  {key:'package',label:'Package',mark:pkg?(pkg.complete?{tone:'good'}:{tone:'bad',text:String(pkg.missing.length)}):null},
  {key:'status',label:'Status',mark:events.length?{tone:'muted',text:`${events.filter(e=>e.state==='done').length}/${events.length}`}:null}];
 const reasons=[];
 if(listings.status!=='approved')reasons.push({text:'Approve the listing content',onClick:()=>go(4)});
 else if(validity.listing?.state==='stale')reasons.push({text:'Approved listing content is out of date',onClick:()=>go(4)});
 if(!l.blastDate)reasons.push({text:'Pick an email-blast slot',onClick:()=>setPart('schedule')});
 if(!l.channels.length)reasons.push({text:'Choose at least one channel',onClick:()=>setPart('info')});
 const pkgMissing=pkg&&!pkg.complete?pkg.missing.length:0;
 return <div className="stack"><div className="panel form-panel step-panel">
  <div className="panel-heading"><div><span className="eyebrow">STEP 5 · ADMINISTRATIVE HANDOFF</span><h3>Listing Info for Admin & Launch</h3><small>Check the listing info, pick the email-blast slot, then reserve it and send the package to the administrator.</small></div><StatePill tone={validity.schedule?.state==='current'?'good':validity.schedule?.state==='stale'?'error':'amber'}>{deal.launch?.blastDate?`${deal.launch.blastPeriod} · ${deal.launch.blastDate}`:'No slot reserved'}</StatePill></div>
  <AttentionList>
   <StaleBanner entry={validity.listing} label="The approved listing content" go={go}/>
   <StaleBanner entry={validity.schedule} label="The launch schedule"/>
   {validity.schedule?.state!=='stale'&&<StaleBanner entry={validity.package} label="The admin package"/>}
   {warning&&<Notice tone="error">{warning} The next free slot has been filled in; save again to accept it.</Notice>}
  </AttentionList>
  <StepTabs tabs={tabs} part={part} onChange={setPart}/>

  <Pane show={part==='info'}>
   <div className="admin-info-doc"><div className="admin-doc-title"><span className="eyebrow">LISTING INFO FOR ADMIN</span><h3>{deal.companyName}</h3><small>{deal.brand} · {deal.businessType}</small></div>
    <div className="admin-row"><b>Publication approval</b><span>{l.channels.join(', ')||'None selected'}</span></div>
    <div className="admin-row"><b>BizBuySell tier</b><span><strong>{tier}</strong>{override?<><br/><small>Administrative override by {override.by}: {override.reason}. Computed tier: {TIER_LABEL[listings.computedTier]||listings.computedTier}.</small></>:listings.tierReason?<><br/><small>{listings.tierReason}</small></>:null}</span></div>
    <div className="admin-row"><b>Asking price</b><span>{deal.openPrice?'Open price':money(deal.askingPrice)}</span></div>
    <div className="admin-row"><b>Website title</b><span>{listings.websiteTitle||'Not prepared'}</span></div>
    <div className="admin-row"><b>BBS main title</b><span>{listings.bbsTitle||'Not prepared'}</span></div>
    <div className="admin-row"><b>BBS subtitle</b><span>{listings.bbsSubtitle||'Not prepared'}</span></div>
    <div className="admin-row"><b>Description</b><span>Website: Company Profile + / All Other Sites: Intro +</span></div>
    <div className="admin-row"><b>Representation</b><span>{rep?<>{rep.heading}<br/>{rep.brand}<br/>{rep.specialty}</>:'Approve the listing content first.'}</span></div>
    {isAdmin&&listings.status==='approved'&&<TierOverride deal={deal} updateFrom={updateFrom} saveAction={saveAction} busy={busy}/>}
   </div>
   <div className="launch-options">
    <div className="subsection"><h4>Publication channels</h4><div className="channel-grid">{channels.map(ch=><label key={ch} className={'channel-chip'+(l.channels.includes(ch)?' on':'')}><input type="checkbox" checked={l.channels.includes(ch)} onChange={e=>setL(x=>({...x,channels:e.target.checked?[...x.channels,ch]:x.channels.filter(c=>c!==ch)}))}/>{ch}</label>)}</div></div>
    <div className="subsection"><label className="formfield wide"><span className="fieldlabel">BBS renewal instruction</span><select value={renewal} disabled={!isDiamond} onChange={e=>setL(x=>({...x,renewalInstructions:e.target.value}))}>{(deal.renewalOptions||[]).map(o=><option key={o}>{o}</option>)}</select><small className="muted">{isDiamond?'Choose from the controlled list.':'Only Diamond listings choose a renewal option; other tiers use the first option.'}</small></label></div>
   </div>
   <div className="integration-status"><div><CalendarDays size={18}/><b>Google Sheets calendar</b><span>Not connected · DealHack calendar in use</span></div><div><Mail size={18}/><b>Admin notification</b><span>{(deal.emails||[]).some(e=>e.kind==='admin_listing')?'Sent ✓':'Not sent yet'}</span></div></div>
  </Pane>

  <Pane show={part==='schedule'}>
   <LaunchCalendar deal={deal} value={l} onPick={(blastDate,blastPeriod)=>setL(x=>({...x,blastDate,blastPeriod}))}
    fields={<div className="cal-fields"><TextField label="Blast date" type="date" value={l.blastDate} onChange={v=>setL(x=>({...x,blastDate:v}))}/><label className="formfield"><span className="fieldlabel">AM / PM</span><select value={l.blastPeriod} onChange={e=>setL(x=>({...x,blastPeriod:e.target.value}))}><option>AM</option><option>PM</option></select></label></div>}/>
   {deal.launch?.blastDate&&<LaunchExtras deal={deal} updateFrom={updateFrom} saveAction={saveAction} busy={busy} only="blasts"/>}
  </Pane>

  <Pane show={part==='package'}>
   {pkg?<PackagePanel deal={deal} isAdmin={isAdmin} updateFrom={updateFrom} saveAction={saveAction} busy={busy} only="check"/>:<p className="muted pane-empty">The package is built when the slot is reserved. Pick a slot in <button className="plain-link" onClick={()=>setPart('schedule')}>Schedule</button>, then press <b>Reserve slot & send to admin</b>.</p>}
   {deal.launch?.blastDate&&<LaunchExtras deal={deal} updateFrom={updateFrom} saveAction={saveAction} busy={busy} only="history"/>}
  </Pane>

  <Pane show={part==='status'}>
   {pkg&&events.length>0?<PackagePanel deal={deal} isAdmin={isAdmin} updateFrom={updateFrom} saveAction={saveAction} busy={busy} only="status"/>:<p className="muted pane-empty">Launch states appear once a slot is reserved.</p>}
  </Pane>

  <ActionDock status={<>{l.blastDate?<span className={'slot-chip'+(changed?' new':'')}><CalendarDays size={14}/>{slotText(l.blastDate,l.blastPeriod)}{changed&&deal.launch?.blastDate?' (not saved)':''}</span>:<StatePill tone="amber">No slot picked</StatePill>}{pkgMissing>0&&<button type="button" className="dock-chip link" onClick={()=>setPart('package')}>{pkgMissing} package item{pkgMissing>1?'s':''} missing</button>}</>}
   reasons={reasons} ready={deal.launch?.blastDate&&!changed?'Slot reserved':'Ready to reserve'}>
   {listings.formFileId&&<Button kind="outline" onClick={()=>downloadFile(`/deals/${deal._id}/files/${listings.formFileId}`,`${deal.code}_Listing_Info_for_Admin.docx`)}>Download admin form</Button>}
   <Button onClick={save} loading={busy} disabled={listings.status!=='approved'||validity.listing?.state==='stale'||!l.blastDate}><CalendarDays size={15}/> Reserve slot & send to admin</Button>
  </ActionDock>
  <HowTo>Saving reserves the email-blast slot in the DealHack calendar (double bookings are refused). The Listing Info for Admin is emailed to the brand's administrator only when every package item is complete. Expected package: Marketplace Content, Company Overview, Listing Info, titles, tier, launch date, approved interview, PowerPoint and PDF CIM links. The Google Sheets calendar is not connected yet.</HowTo>
 </div></div>
}

const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const pad=n=>String(n).padStart(2,'0');
// Month grid of AM/PM email-blast slots for the brand. Other brokers' deals show only as "Reserved".
function LaunchCalendar({deal,value,onPick,fields}){
 const start=value.blastDate?value.blastDate.slice(0,7):new Date().toISOString().slice(0,7);
 const [month,setMonth]=useState(start),[data,setData]=useState(null),[error,setError]=useState('');
 useEffect(()=>{let live=true;setError('');api.get(`/deals/${deal._id}/calendar?month=${month}`).then(r=>live&&setData(r)).catch(e=>live&&setError(e.message));return ()=>{live=false}},[deal._id,month,deal.launch?.blastDate,deal.launch?.blastPeriod]);
 const [y,m]=month.split('-').map(Number);const shift=d=>{const t=new Date(y,m-1+d,1);setMonth(`${t.getFullYear()}-${pad(t.getMonth()+1)}`)};
 const days=[];const first=new Date(y,m-1,1);const lead=(first.getDay()+6)%7;for(let i=0;i<lead;i++)days.push(null);for(let d=1;d<=new Date(y,m,0).getDate();d++)days.push(d);
 const today=data?.today||new Date().toISOString().slice(0,10);const holiday=iso=>(data?.holidays||[]).includes(iso);
 const slot=(iso,period)=>(data?.slots||[]).find(s=>s.date===iso&&s.period===period);
 return <div className="subsection launch-calendar" data-testid="launch-calendar"><div className="cal-head"><h4>Email blast calendar · {data?.brand||deal.brand}</h4><span className="tool-actions"><Button kind="outline" onClick={()=>shift(-1)} aria-label="Previous month"><ChevronLeft size={15}/></Button><b>{MONTHS[m-1]} {y}</b><Button kind="outline" onClick={()=>shift(1)} aria-label="Next month"><ChevronRight size={15}/></Button></span></div>
  {fields}{error&&<Notice tone="error">{error}</Notice>}
  <div className="cal-grid">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><div className="cal-dow" key={d}>{d}</div>)}{days.map((d,i)=>{if(!d)return <div className="cal-day empty" key={'e'+i}/>;const iso=`${month}-${pad(d)}`;const weekend=i%7>=5;const past=iso<today;
   const off=holiday(iso);return <div className={'cal-day'+(weekend?' weekend':'')+(past?' past':'')+(off?' holiday':'')} key={iso}><span className="cal-num">{d}</span>{off&&<small className="cal-holiday">Holiday</small>}{!weekend&&!off&&['AM','PM'].map(p=>{const s=slot(iso,p);const mine=s&&s.dealId===deal._id;const picked=value.blastDate===iso&&value.blastPeriod===p;
    const cls='cal-slot '+(mine?'mine':s?'taken':'free')+(picked?' picked':'');
    return <button type="button" key={p} className={cls} disabled={past||(!!s&&!mine)} title={s?s.label:'Free: click to choose'} onClick={()=>onPick(iso,p)}>{p} {s?(mine?'This deal':s.label):'Free'}</button>})}</div>})}</div>
  <small className="muted">Times are in the brand's time zone ({data?.timezone||'—'}). Click a free slot to fill in the date, then press “Reserve slot & send to admin” below.</small>{data?.nextFree&&<div className="tool-actions"><Button kind="outline" onClick={()=>onPick(data.nextFree.date,data.nextFree.period)}>Use next free slot: {data.nextFree.period} · {data.nextFree.date}</Button></div>}</div>
}

function PackagePanel({deal,isAdmin,updateFrom,saveAction,busy,only}){
 const pkg=deal.launchPackage,[note,setNote]=useState('');
 const events=deal.launchStates||[];const ackDone=events[6]?.state==='done',pubDone=events[7]?.state==='done';
 const record=(kind)=>saveAction(async()=>{const r=await api.post(`/deals/${deal._id}/launch/events`,{kind,note});updateFrom(r);setNote('')});
 return <>
  {only==="check"&&<div className="subsection first" data-testid="package-check"><div className="panel-heading"><div><h4>Package check</h4><small>The admin email is sent only when every item is complete.</small></div><StatePill tone={pkg.complete?'good':'amber'}>{pkg.complete?'Complete':`${pkg.missing.length} missing`}</StatePill></div>
   <ul className="check-list">{pkg.fields.map(f=><li key={f.name} className={f.ok?'ok':'bad'}>{f.ok?<CheckCircle2 size={15}/>:<XCircle size={15}/>}<b>{f.name}</b>{!f.ok&&<small>{f.message}</small>}</li>)}</ul>
   <h4>Deliverables (artifact registry)</h4>
   <table className="mini-table"><thead><tr><th>Deliverable</th><th>Source</th><th>Status</th></tr></thead><tbody>{pkg.artifacts.rows.map(r=><tr key={r.type}><td>{r.label}{!r.required&&<small className="muted"> (optional)</small>}</td><td>{r.source||'—'}</td><td>{r.ok?<StatePill tone="good">Current</StatePill>:<><StatePill tone={r.required?'error':'amber'}>Missing</StatePill> <small>{r.problem}</small></>}</td></tr>)}</tbody></table>
  </div>}
  {only==="status"&&events.length>0&&<div className="subsection first" data-testid="launch-states"><h4>Launch states</h4><ol className="launch-ladder">{events.map(r=><li key={r.label} className={r.state}><span className="n">{r.state==='done'?'✓':r.state==='stale'||r.state==='failed'?'!':''}</span><b>{r.label}</b><small>{r.detail}</small></li>)}</ol>
   <p className="muted tiny">A prepared package is never reported as a delivered email or a live listing.</p>
   {isAdmin&&pkg.complete&&!pubDone&&<div className="event-box"><TextField label={ackDone?'Publication note (listing reference and where it was seen)':'Note (optional)'} value={note} onChange={setNote} wide placeholder={ackDone?'e.g. BizBuySell #2412345 — seen live on 8 Dec 2026':''}/>
    {ackDone&&note.trim().length<3&&<p className="muted tiny">Enter where you saw the live listing (at least 3 characters) to enable Record publication.</p>}
    <div className="tool-actions">{!ackDone&&<Button onClick={()=>record('admin_ack')} loading={busy}>Acknowledge package</Button>}{ackDone&&<Button onClick={()=>record('published')} loading={busy} disabled={note.trim().length<3}>Record publication</Button>}</div></div>}
  </div>}
  {only==="status"&&deal.reservations?.length>0&&<div className="subsection"><h4>Reservation history</h4><table className="mini-table"><thead><tr><th>Launch</th><th>Slot</th><th>Status</th><th>Reserved</th></tr></thead><tbody>{deal.reservations.map((r,i)=><tr key={i}><td>#{r.launch}</td><td>{r.period} · {r.date}</td><td><StatePill tone={r.status==='released'?'muted':'good'}>{r.status}</StatePill></td><td>{new Date(r.reservedAt).toLocaleString()}</td></tr>)}</tbody></table></div>}
 </>
}

// Administrative tier override (prototype G1.6.2): reason and evidence required; bound to the tier inputs, so a
// change to price type, asking price or verified SDE makes it stale until the tier is confirmed again.
function TierOverride({deal,updateFrom,saveAction,busy}){
 const current=deal.listings?.tierOverride;
 const [form,setForm]=useState({tierOverride:current?.tier||'diamond',reason:current?.reason||'',evidenceFileId:current?.evidenceFileId||''});
 const submit=body=>saveAction(async()=>{const r=await api.post(`/deals/${deal._id}/launch/tier`,body);updateFrom(r)});
 return <details className="override-box" open={deal.validity?.schedule?.reason?.includes('Tier inputs')}><summary>{current?'Administrative tier override is active':'Override tier (administrator)'}</summary>
  <div className="override-grid"><label className="formfield"><span className="fieldlabel">Tier</span><select value={form.tierOverride} onChange={e=>setForm(f=>({...f,tierOverride:e.target.value}))}><option value="showcase">Showcase</option><option value="diamond">Diamond</option></select></label>
   <TextField label="Reason" value={form.reason} onChange={v=>setForm(f=>({...f,reason:v}))} placeholder="Why the computed tier does not apply" required/>
   <label className="formfield"><span className="fieldlabel">Evidence <b> *</b></span><select value={form.evidenceFileId} onChange={e=>setForm(f=>({...f,evidenceFileId:e.target.value}))}><option value="">Choose an uploaded document…</option>{(deal.files||[]).map(f=><option key={f._id} value={f._id}>{f.name}</option>)}</select></label>
   <div className="tool-actions" style={{alignSelf:'end'}}><Button onClick={()=>submit(form)} loading={busy} disabled={form.reason.trim().length<10||!form.evidenceFileId}>{current?'Confirm override':'Apply override'}</Button>{current&&<Button kind="outline" onClick={()=>submit({tierOverride:null})} loading={busy}>Remove</Button>}</div></div>
 </details>
}

// Extra email-blast dates for the current launch, plus "Prepare package" (rebuild the admin form and send it again
// when complete) and the history of every package preparation.
function LaunchExtras({deal,updateFrom,saveAction,busy,only}){
 const [blast,setBlast]=useState({blastDate:'',blastPeriod:'AM'}),[warning,setWarning]=useState('');
 const extra=deal.launch?.extraBlasts||[],packages=deal.launch?.packages||[];
 const add=()=>{setWarning('');return saveAction(async()=>{try{updateFrom(await api.post(`/deals/${deal._id}/launch/blasts`,blast));setBlast({blastDate:'',blastPeriod:'AM'})}catch(e){if(e.data?.suggestion){setWarning(e.message);setBlast(e.data.suggestion)}throw e}})};
 const remove=id=>saveAction(async()=>updateFrom(await api.del(`/deals/${deal._id}/launch/blasts/${id}`)));
 const prepare=()=>saveAction(async()=>updateFrom(await api.post(`/deals/${deal._id}/launch/package`)));
 if(only==="history")return <div className="subsection"><div className="panel-heading"><div><h4>Package history</h4><small>Launch #{deal.launch.number}. Prepare package rebuilds the admin form and sends it again when complete.</small></div><Button onClick={prepare} loading={busy}>Prepare package</Button></div>
  {packages.length?<table className="mini-table"><thead><tr><th>When</th><th>By</th><th>Trigger</th><th>Complete</th><th>Emailed to</th><th>Form</th></tr></thead><tbody>{packages.map((p,i)=><tr key={i}><td>{new Date(p.at).toLocaleString()}</td><td>{p.by}</td><td>{p.trigger==='manual'?'Prepare package':'Schedule saved'}</td><td>{p.complete?<StatePill tone="good">Complete</StatePill>:<span title={p.missing.join(' · ')}><StatePill tone="amber">{p.missing.length} missing</StatePill></span>}</td><td>{p.emailedTo.join(', ')||'—'}</td><td><Button kind="ghost" onClick={()=>downloadFile(`/deals/${deal._id}/files/${p.formFileId}`,`${deal.code}_Listing_Info_for_Admin.docx`)}>Download</Button></td></tr>)}</tbody></table>:<p className="muted">No package prepared yet.</p>}
 </div>;
 return <div className="subsection">
  {warning&&<Notice tone="error">{warning} The next free slot has been filled in.</Notice>}
  <div><h4>Extra email blasts</h4><p className="muted">Main blast: {deal.launch.blastPeriod} · {deal.launch.blastDate}. Extra dates use the same calendar rules.</p>{extra.length?<ul className="plain-list">{extra.map(b=><li key={b._id}>{b.period} · {b.date} <Button kind="ghost" onClick={()=>remove(b._id)}>Release</Button></li>)}</ul>:<p className="muted">None.</p>}
   <div className="form-grid"><TextField label="Extra blast date" type="date" value={blast.blastDate} onChange={v=>setBlast(x=>({...x,blastDate:v}))}/><label className="formfield"><span className="fieldlabel">AM / PM</span><select value={blast.blastPeriod} onChange={e=>setBlast(x=>({...x,blastPeriod:e.target.value}))}><option>AM</option><option>PM</option></select></label><div style={{alignSelf:'end'}}><Button kind="outline" onClick={add} loading={busy} disabled={!blast.blastDate}>Add blast date</Button></div></div></div>
 </div>
}
