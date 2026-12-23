import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {Video,FolderPlus,FolderInput,FolderMinus,EyeOff,ExternalLink,RefreshCcw,ChevronLeft,ChevronRight,Plus,XCircle,Pencil,CalendarPlus,CircleDot,CheckCircle2,AlertTriangle,Download} from 'lucide-react';
import {api,dateTime,downloadFile} from '../lib/api.js';
import {monthCells,localIso} from '../lib/meetingCalendar.js';
import {rangeDays,shiftAnchor,rangeTitle,dayEvents,calendarEvents} from '../lib/calendarGrid.js';
import {summaryBlocks} from '../lib/fathomSummary.js';
import {fathomLink,NEW_MEETING} from '../lib/meetingLink.js';
import {callOptions,defaultCall,needsLink,bookedNote,setupMessage,CALL_NAMES} from '../lib/callChoice.js';
import {skippedNote,skippedLabel} from '../lib/skippedCalls.js';
import {Button,Notice,Loading,StatePill} from '../components/UI.jsx';
import Modal from '../components/Modal.jsx';
import Tabs from '../components/Tabs.jsx';

const DOW=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const HOUR=48; // pixels per hour in the day and week views
const CHIPS=3; // events shown in a month cell; the rest open with "+N more"
const time=iso=>iso?new Date(iso).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'';
const hourLabel=h=>h===0?'':new Date(2000,0,1,h).toLocaleTimeString([],{hour:'numeric'});
const longDay=iso=>new Date(iso+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const pad=n=>String(n).padStart(2,'0');
// What each colour means; the same names are the "My calendars" filters.
const LEGEND=[['waiting','Booked · Fathom will record'],['recorded','Booked · recorded by Fathom'],['missed','Booked · not recorded'],['filed','Recorded call, filed to a deal'],['open','Recorded call, no deal yet']];
const STATE_LABEL={waiting:'Fathom will record',recorded:'Recorded by Fathom',missed:'Not recorded',filed:'Filed to a deal',open:'No deal yet'};

// Meetings (D54, D61, D71), laid out like Google Calendar: a day, week or month of the broker's booked meetings and
// Fathom recordings. Every booked meeting is a Fathom meeting: booking needs the broker's Fathom connection and// no other call service (D74); the invitation goes to the seller and to the broker's own calendar, Fathom records the
// call, and the recording comes back to the meeting and into its deal.
export default function Meetings(){
 const nav=useNavigate(),[data,setData]=useState(null),[deals,setDeals]=useState([]),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState('');
 const today=localIso(new Date()),[view,setView]=useState(()=>localStorage.getItem('meetings.view')||'week'),[anchor,setAnchor]=useState(today);
 const [shown,setShown]=useState(()=>Object.fromEntries(LEGEND.map(([k])=>[k,true])));
 const [openId,setOpenId]=useState(null),[booking,setBooking]=useState(null),[form,setForm]=useState(null),[day,setDay]=useState(null),[connect,setConnect]=useState(null);
 const load=()=>api.get('/meetings').then(setData).catch(e=>setError(e.message));
 useEffect(()=>{load();api.get('/deals').then(r=>setDeals(r.deals||[])).catch(()=>{})},[]);
 useEffect(()=>{localStorage.setItem('meetings.view',view)},[view]);
 const events=useMemo(()=>data?calendarEvents(data.meetings,data.bookings).filter(e=>shown[e.state]):[],[data,shown]);
 const act=async(key,fn,done)=>{setBusy(key);setError('');setNotice('');try{const r=await fn();setNotice(typeof done==='function'?done(r):done);await load()}catch(e){setError(e.message)}finally{setBusy('')}};
 if(!data)return error?<Notice tone="error" inline>{error}</Notice>:<Loading/>;
 const fathom=data.fathom||{},current=data.meetings.find(c=>c._id===openId),opened=(data.bookings||[]).find(b=>b._id===booking);
 const waiting=data.meetings.filter(c=>c.state==='new'&&!c.bookingId).length;
 // A new meeting needs Fathom: without it the Connect Fathom window opens first, then the form.
 const schedule=(date=today,at='10:00')=>{const f={date,time:at,minutes:30,dealId:'',title:'',attendeeName:'',attendeeEmail:'',link:'',notes:''};if(fathom.connected)setForm(f);else setConnect(f)};
 const open=e=>e.kind==='booking'?setBooking(e.id):setOpenId(e.id);
 const skippedList=(data.skippedCalls||[]).map(c=>`${c.title}${c.startedAt?` · ${dateTime(c.startedAt)}`:''}`).join('\n');
 const counts=Object.fromEntries(LEGEND.map(([k])=>[k,calendarEvents(data.meetings,data.bookings).filter(e=>e.state===k).length]));
 return <div className="meetings-page gcal-page">
  {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}{notice&&<Notice tone="success" onClose={()=>setNotice('')}>{notice}</Notice>}
  <div className="gcal">
   <aside className="gcal-side">
    <Button className="gcal-create" onClick={()=>schedule(anchor>=today?anchor:today)}><Plus size={18}/> Schedule</Button>
    <MiniMonth anchor={anchor} today={today} onPick={iso=>{setAnchor(iso);if(view==='month')setView('week')}}/>
    <div className="gcal-filters"><h4>My calendars</h4>
     {LEGEND.map(([k,label])=><label key={k} className="gcal-filter"><input type="checkbox" checked={shown[k]} onChange={e=>setShown(s=>({...s,[k]:e.target.checked}))}/><i className={'gcal-swatch '+k}/><span>{label}</span><small>{counts[k]||''}</small></label>)}</div>
    <div className={'gcal-fathom '+(fathom.connected?'on':'off')}>
     <b><Video size={14}/> Fathom {fathom.connected?'connected':'not connected'}</b>
     <small>{fathom.connected?`Records your booked calls.${fathom.lastSyncedAt?` Last checked ${dateTime(fathom.lastSyncedAt)}.`:''}`:'Connect Fathom to book meetings: Fathom records every booked call.'}</small>
     {fathom.connected?<button type="button" className="plain-link" disabled={busy==='sync'} onClick={()=>act('sync',()=>api.post('/connections/fathom/sync'),r=>`${r.imported} new call${r.imported===1?'':'s'} imported.`)}><RefreshCcw size={13}/> {busy==='sync'?'Importing…':'Import past calls (30 days)'}</button>
      :<button type="button" className="plain-link" onClick={()=>setConnect({})}>Connect Fathom</button>}
     {waiting>0&&<small className="gcal-waiting">{waiting} recorded call{waiting===1?'':'s'} without a deal</small>}
     {skippedNote(data.skippedCalls)&&<small className="gcal-skipped" title={skippedList}>{skippedNote(data.skippedCalls)}</small>}
    </div>
   </aside>
   <section className="gcal-main">
    <div className="gcal-toolbar">
     <Button kind="outline" onClick={()=>setAnchor(today)}>Today</Button>
     <span className="gcal-nav"><button type="button" aria-label="Previous" onClick={()=>setAnchor(a=>shiftAnchor(view,a,-1))}><ChevronLeft size={18}/></button><button type="button" aria-label="Next" onClick={()=>setAnchor(a=>shiftAnchor(view,a,1))}><ChevronRight size={18}/></button></span>
     <h2>{rangeTitle(view,anchor)}</h2>
     {skippedLabel(data.skippedCalls)&&<span className="pill amber gcal-skipped-pill" title={skippedNote(data.skippedCalls)+'\n'+skippedList}>{skippedLabel(data.skippedCalls)}</span>}
     {fathom.lastError&&<StatePill tone="amber" title={fathom.lastError}>Fathom: {fathom.lastError.slice(0,40)}</StatePill>}
     <span className="gcal-views" role="group" aria-label="View">{[['day','Day'],['week','Week'],['month','Month']].map(([k,l])=><button type="button" key={k} className={view===k?'on':''} onClick={()=>setView(k)}>{l}</button>)}</span>
    </div>
    {view==='month'?<MonthView anchor={anchor} today={today} events={events} onOpen={open} onMore={setDay} onAdd={iso=>schedule(iso)}/>
     :<TimeGrid days={rangeDays(view,anchor)} today={today} events={events} onOpen={open} onSlot={(iso,at)=>schedule(iso,at)} onDay={iso=>{setAnchor(iso);setView('day')}}/>}
   </section>
  </div>
  {day&&<Modal title={longDay(day)} className="meet-day-modal" onClose={()=>setDay(null)}>
   <ul className="meet-day-list">{events.filter(e=>localIso(new Date(e.start))===day).map(e=><li key={e.id}><button type="button" onClick={()=>{setDay(null);open(e)}}><b>{time(e.start)}</b><span>{e.title}</span><i className={'gcal-swatch '+e.state}/><small>{STATE_LABEL[e.state]}</small></button></li>)}</ul>
  </Modal>}
  {connect&&<Modal title="Connect Fathom to book meetings" sub="Every meeting you book is recorded by Fathom, and the recording comes back to the meeting and its deal." className="fathom-connect-modal" onClose={()=>setConnect(null)}>
   <FathomPanel onChange={f=>{if(f.connected){const next=connect;setConnect(null);load();if(next&&next.date)setForm(next)}}}/>
  </Modal>}
  {current&&<CallWindow key={current._id} call={current} deals={deals} busy={busy} act={act} nav={nav} onClose={()=>setOpenId(null)}/>}
  {opened&&<BookingWindow booking={opened} busy={busy} onError={setError} onResend={()=>act('resend'+opened._id,()=>api.post(`/meetings/bookings/${opened._id}/resend`),'Invitation sent again.')} onClose={()=>setBooking(null)} onEdit={()=>{const s=new Date(opened.startsAt);setBooking(null);setForm({id:opened._id,date:localIso(s),time:`${pad(s.getHours())}:${pad(s.getMinutes())}`,minutes:Math.round((new Date(opened.endsAt)-s)/60000),dealId:opened.deal?._id||'',title:opened.title,attendeeName:opened.attendeeName,attendeeEmail:opened.attendeeEmail,link:opened.link,notes:opened.notes,provider:opened.provider||'link'})}}
   onCancel={()=>{if(window.confirm(`Cancel "${opened.title}"? The seller is emailed a cancellation and it leaves your calendar, so Fathom does not join.`))act('cancel'+opened._id,()=>api.post(`/meetings/bookings/${opened._id}/cancel`),'Meeting cancelled.').then(()=>setBooking(null))}}/>}
  {form&&<BookingForm initial={form} deals={deals} onClose={()=>setForm(null)} onSaved={text=>{setForm(null);setNotice(text);load()}}/>}
 </div>;
}

// The small month in the side column: pick a day to show it.
function MiniMonth({anchor,today,onPick}){
 const [month,setMonth]=useState(anchor.slice(0,7));
 useEffect(()=>{setMonth(anchor.slice(0,7))},[anchor]);
 const [y,m]=month.split('-').map(Number),step=d=>{const x=new Date(y,m-1+d,1);setMonth(`${x.getFullYear()}-${pad(x.getMonth()+1)}`)};
 return <div className="gcal-mini"><div className="gcal-mini-head"><b>{new Date(y,m-1,1).toLocaleDateString(undefined,{month:'long',year:'numeric'})}</b><span><button type="button" aria-label="Previous month" onClick={()=>step(-1)}><ChevronLeft size={15}/></button><button type="button" aria-label="Next month" onClick={()=>step(1)}><ChevronRight size={15}/></button></span></div>
  <div className="gcal-mini-grid">{DOW.map(d=><span key={d} className="dow">{d[0]}</span>)}{monthCells(month).map(c=><button type="button" key={c.iso} className={(c.inMonth?'':'other ')+(c.iso===today?'today ':'')+(c.iso===anchor?'on':'')} onClick={()=>onPick(c.iso)}>{c.day}</button>)}</div></div>;
}

// Day and week views: the hour grid (scrolls inside, opens at 8 AM), events placed by time and length, side by side
// when they overlap, the red line at the current time; a click on an empty half hour books a meeting then.
function TimeGrid({days,today,events,onOpen,onSlot,onDay}){
 const scroller=useRef(null),[now,setNow]=useState(()=>new Date());
 useLayoutEffect(()=>{if(scroller.current)scroller.current.scrollTop=HOUR*8-8},[days.length]);
 useEffect(()=>{const t=setInterval(()=>setNow(new Date()),60000);return()=>clearInterval(t)},[]);
 const nowTop=(now.getHours()*60+now.getMinutes())/60*HOUR;
 const slot=(iso,e)=>{if(e.target!==e.currentTarget)return;const y=e.nativeEvent.offsetY,mins=Math.max(0,Math.min(23*60+30,Math.floor(y/HOUR*2)*30));
  const when=new Date(`${iso}T${pad(Math.floor(mins/60))}:${pad(mins%60)}`);if(when<new Date(Date.now()-30*60000))return;onSlot(iso,`${pad(Math.floor(mins/60))}:${pad(mins%60)}`)};
 return <div className={'gcal-time '+(days.length===1?'day':'week')} style={{'--cols':days.length,'--hour':HOUR+'px'}}>
  <div className="gcal-dayhead"><span className="gcal-gutter"/>{days.map(iso=>{const d=new Date(iso+'T12:00:00');return <button type="button" key={iso} className={'gcal-dayname'+(iso===today?' today':'')} onClick={()=>onDay(iso)} title="Show this day"><small>{d.toLocaleDateString(undefined,{weekday:'short'}).toUpperCase()}</small><b>{d.getDate()}</b></button>})}</div>
  <div className="gcal-scroll" ref={scroller}>
   <div className="gcal-hours">{Array.from({length:24},(_,h)=><span key={h} style={{top:h*HOUR}}>{hourLabel(h)}</span>)}</div>
   {days.map(iso=><div key={iso} className={'gcal-col'+(iso<today?' past':'')} onClick={e=>slot(iso,e)} title={iso>=today?'Click a time to book a meeting':undefined}>
    {dayEvents(events,iso).map(e=><button type="button" key={e.id} className={'gcal-event '+e.state} style={{top:e.top/60*HOUR,height:Math.max(18,e.height/60*HOUR-2),left:`calc(${e.col/e.cols*100}% + 2px)`,width:`calc(${100/e.cols}% - 6px)`}}
      onClick={()=>onOpen(e)} title={`${time(e.start)}–${time(e.end)} ${e.title} · ${STATE_LABEL[e.state]}`}>
     {e.height<50?<span className="gcal-ev-line"><b>{e.title}</b>, {time(e.start)}</span>:<><b className="gcal-ev-title">{e.title}</b><small>{time(e.start)} – {time(e.end)}</small></>}{e.kind==='booking'&&<EventMark state={e.state}/>}</button>)}
    {iso===today&&<i className="gcal-now" style={{top:nowTop}}/>}
   </div>)}
  </div>
 </div>;
}

const EventMark=({state})=>state==='recorded'?<CheckCircle2 size={12} className="gcal-mark"/>:state==='missed'?<AlertTriangle size={12} className="gcal-mark"/>:<CircleDot size={12} className="gcal-mark"/>;

function MonthView({anchor,today,events,onOpen,onMore,onAdd}){
 const cells=monthCells(anchor.slice(0,7)),byDay=new Map();
 for(const e of events){const iso=localIso(new Date(e.start));if(!byDay.has(iso))byDay.set(iso,[]);byDay.get(iso).push(e)}
 return <div className="gcal-month" style={{'--weeks':cells.length/7}}>
  {DOW.map(d=><div className="gcal-mdow" key={d}>{d}</div>)}
  {cells.map(c=>{const list=byDay.get(c.iso)||[];return <div key={c.iso} className={'gcal-mday'+(c.inMonth?'':' other')+(c.iso===today?' today':'')} onDoubleClick={()=>c.iso>=today&&onAdd(c.iso)}>
   <span className="gcal-mnum">{c.day}{c.iso>=today&&<button type="button" className="gcal-madd" aria-label={`Schedule a meeting on ${longDay(c.iso)}`} onClick={()=>onAdd(c.iso)}><Plus size={12}/></button>}</span>
   {list.slice(0,CHIPS).map(e=><button type="button" key={e.id} className={'gcal-chip '+e.state} onClick={()=>onOpen(e)} title={`${time(e.start)} ${e.title} · ${STATE_LABEL[e.state]}`}><i className={'gcal-swatch '+e.state}/><b>{time(e.start)}</b> <span>{e.title}</span></button>)}
   {list.length>CHIPS&&<button type="button" className="gcal-more" onClick={()=>onMore(c.iso)}>{list.length-CHIPS} more</button>}
  </div>})}
 </div>;
}

// A booked meeting: when, with whom, the link and notes, and, once Fathom has recorded it, the recording's summary.
function BookingWindow({booking,busy,onClose,onEdit,onCancel,onError,onResend}){
 const s=new Date(booking.startsAt),e=new Date(booking.endsAt),call=booking.call;
 const tone={recorded:'good',missed:'amber',waiting:'info'}[booking.recording]||'info';
 const details=<dl className="booking-facts"><dt>With</dt><dd>{booking.attendeeName?`${booking.attendeeName} · `:''}{booking.attendeeEmail}</dd>
  <dt>Length</dt><dd>{Math.round((e-s)/60000)} minutes</dd>
  <dt>Fathom</dt><dd>{booking.recording==='recorded'?'Recorded. The recording is filed to the deal.':booking.recording==='missed'?'No recording arrived. Check that the call was on your calendar and that Fathom\'s automatic recording is on.':'Fathom joins the call from your calendar and records it.'}</dd>
  <dt>Invitation</dt><dd>{!booking.invite?'Not emailed':booking.invite.status==='failed'?<span className="invite-failed"><b>Not delivered</b><Notice tone="error">The invitation was not delivered: {booking.invite.error}</Notice>
    <Button kind="outline" loading={busy==='resend'+booking._id} onClick={onResend}><RefreshCcw size={14}/> Send again</Button></span>
   :booking.invite.by?`Sent to the seller by ${booking.invite.by}, which keeps it on your calendar`:booking.invite.status==='queued'?'Sending…':'Sent to the seller and to you, with a calendar file'}</dd>
  {booking.provider&&booking.provider!=='link'&&<><dt>Call</dt><dd>{booking.providerName}, made by DealHack</dd></>}
  {booking.link&&<><dt>Link</dt><dd className="booking-link"><a className="plain-link" href={booking.link} target="_blank" rel="noopener noreferrer">{booking.provider&&booking.provider!=='link'?`Join on ${booking.providerName}`:booking.link} <ExternalLink size={12}/></a></dd></>}
  {booking.notes&&<><dt>Notes</dt><dd className="booking-notes">{booking.notes}</dd></>}</dl>;
 return <Modal title={booking.title} className="meet-modal booking-modal" onClose={onClose}
  sub={<>{s.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'})} · {time(booking.startsAt)}–{time(booking.endsAt)} <StatePill tone={tone}>{STATE_LABEL[booking.recording]||'Booked'}</StatePill>{booking.deal&&<StatePill tone="good">{booking.deal.code} {booking.deal.company}</StatePill>}</>}
  foot={<div className="meet-actions">{booking.link&&booking.recording!=='recorded'&&<a className="btn" href={booking.link} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/> Join the call</a>}
   {call?.shareUrl&&<a className="btn outline" href={call.shareUrl} target="_blank" rel="noopener noreferrer"><Video size={15}/> Open in Fathom</a>}
   <Button kind="outline" onClick={()=>downloadFile(`/meetings/bookings/${booking._id}/ics`,'meeting.ics').catch(x=>onError(x.message))}><Download size={15}/> Add to my calendar</Button>
   <span className="grow"/>
   {booking.recording!=='recorded'&&<Button kind="outline" onClick={onEdit}><Pencil size={15}/> Change</Button>}
   <Button kind="ghost" loading={busy==='cancel'+booking._id} onClick={onCancel}><XCircle size={15}/> Cancel meeting</Button></div>}>
  {call?<Tabs tabs={[{key:'recording',label:'Fathom recording',content:<Summary text={call.summary}/>},{key:'details',label:'Details',content:details}]}/>:details}
 </Modal>;
}

// New or changed booking: the seller (from a deal, or a prospect) and the time; Fathom only, no call-link field (D74).
// The invitation goes to the seller and a copy to the broker's calendar.
function BookingForm({initial,deals,onClose,onSaved}){
 const [f,setF]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState(''),[calls,setCalls]=useState(null);
 const set=(k,v)=>setF(x=>({...x,[k]:v}));
 // The call service (D81, D83): DealHack makes the meeting with a service set up for the company; a new booking starts
 // on the one used last. Google Meet or Teams not yet connected is connected right here, in a popup that reports back.
 const loadCalls=pick=>api.get('/connections/calls').then(r=>{setCalls(r);if(!initial.id)setF(x=>({...x,provider:pick&&r.choices.includes(pick)?pick:x.provider&&r.choices.includes(x.provider)?x.provider:defaultCall(r,localStorage.getItem('booking.call')||'')}))}).catch(()=>setCalls({choices:[]}));
 useEffect(()=>{loadCalls();const done=e=>{if(e.origin!==window.location.origin||e.data?.type!=='dealhack-call-connected')return;
   if(e.data.error)setError(e.data.error);else loadCalls(e.data.provider)};window.addEventListener('message',done);return()=>window.removeEventListener('message',done)},[]);
 const connect=async key=>{setError('');try{const r=await api.get(`/connections/${key}/start?popup=1`);if(!window.open(r.url,'dealhack-connect','width=520,height=680'))window.location.assign(r.url)}catch(e){setError(e.message)}};
 const provider=f.provider||'',pasted=needsLink(provider),options=callOptions(calls),chosen=options.find(o=>o.key===provider),setup=!f.id&&setupMessage(calls);
 const pickDeal=id=>{const d=deals.find(x=>x._id===id);setF(x=>({...x,dealId:id,...(d?{attendeeName:d.sellerName||x.attendeeName,attendeeEmail:d.sellerEmail||x.attendeeEmail,title:x.title||`Call with ${d.sellerName||d.companyName}`}:{})}))};
 const linkOk=fathomLink(f.link),missing=[!f.attendeeEmail.trim()&&"the seller's email",!f.title.trim()&&'a title',!f.date&&'the date',!f.time&&'the start time',pasted&&!linkOk&&'the call link',!f.id&&!provider&&calls&&'a call service',!f.id&&chosen?.connect&&`your ${provider==='google'?'Google':'Microsoft'} connection`].filter(Boolean);
 const save=async close=>{setBusy(true);setError('');try{
   const startsAt=new Date(`${f.date}T${f.time}`).toISOString();
   const body={title:f.title,attendeeName:f.attendeeName,attendeeEmail:f.attendeeEmail,startsAt,minutes:Number(f.minutes),notes:f.notes,...(pasted?{link:f.link.trim()}:{})};
   if(f.id)await api.patch(`/meetings/bookings/${f.id}`,body);else{await api.post('/meetings/bookings',{...body,provider,dealId:f.dealId||null});localStorage.setItem('booking.call',provider)}
   close();onSaved(f.id?'Meeting changed; the seller and your calendar get the new details.':bookedNote(provider))}
  catch(e){setError(e.message)}finally{setBusy(false)}};
 return <Modal title={f.id?'Change the meeting':'Schedule a meeting'} sub={<span className="fathom-note"><Video size={13}/> {pasted?'Recorded by Fathom. The invitation with the call link goes to the seller and to your calendar.':provider?`${CALL_NAMES[provider]} makes the meeting and its link; Fathom records it.`:'DealHack makes the meeting; Fathom records it.'}</span>} className="booking-form-modal" onClose={onClose}
  foot={close=><>{missing.length>0&&<small className="booking-missing">Add {missing.join(', ').replace(/, ([^,]*)$/,' and $1')} to book.</small>}<span className="grow"/><Button kind="outline" onClick={close}>Close</Button><Button loading={busy} disabled={missing.length>0} onClick={()=>save(close)}><CalendarPlus size={15}/> {f.id?'Save changes':'Book meeting'}</Button></>}>
  {error&&<Notice tone="error">{error}</Notice>}
  <div className="form-grid booking-grid">
   {!f.id&&<label className="formfield wide"><span className="fieldlabel">Deal</span><select value={f.dealId} onChange={e=>pickDeal(e.target.value)}><option value="">No deal yet (a prospect)</option>{deals.map(d=><option key={d._id} value={d._id}>{d.code} {d.companyName}</option>)}</select></label>}
   <label className="formfield"><span className="fieldlabel">Seller's name</span><input value={f.attendeeName} onChange={e=>set('attendeeName',e.target.value)}/></label>
   <label className="formfield"><span className="fieldlabel">Seller's email <b>*</b></span><input type="email" value={f.attendeeEmail} onChange={e=>set('attendeeEmail',e.target.value)} required/></label>
   <label className="formfield wide"><span className="fieldlabel">Title <b>*</b></span><input value={f.title} onChange={e=>set('title',e.target.value)} placeholder="e.g. Valuation call" required/></label>
   <label className="formfield"><span className="fieldlabel">Date <b>*</b></span><input type="date" value={f.date} onChange={e=>set('date',e.target.value)} required/></label>
   <div className="booking-time"><label className="formfield"><span className="fieldlabel">Start <b>*</b></span><input type="time" value={f.time} onChange={e=>set('time',e.target.value)} required/></label>
    <label className="formfield"><span className="fieldlabel">Length</span><select value={f.minutes} onChange={e=>set('minutes',e.target.value)}>{[15,30,45,60,90,120].map(m=><option key={m} value={m}>{m} min</option>)}</select></label></div>
   <div className="formfield wide booking-call" role="radiogroup" aria-label="Call"><span className="fieldlabel">Call</span>
    {f.id?<span className="booking-call-fixed">{CALL_NAMES[provider]||'Pasted link'}{!pasted&&<small className="muted"> · to use another service, cancel and book again</small>}</span>
     :setup?<Notice tone="info" inline>{setup}</Notice>
     :options.length>1?<div className="seg-control">{options.map(o=><label key={o.key} className={'seg-option'+(provider===o.key?' on':'')} ><input type="radio" name="booking-call" value={o.key} checked={provider===o.key} onChange={()=>set('provider',o.key)}/>{o.label}</label>)}</div>
     :options.length===1&&<span className="booking-call-fixed">{options[0].label}</span>}
    {!f.id&&chosen?.connect&&<div className="booking-connect"><span>Connect your {provider==='google'?'Google':'Microsoft 365'} account once to book on {chosen.label}.</span><Button kind="outline" onClick={()=>connect(provider)}>Connect {provider==='google'?'Google':'Microsoft'}</Button></div>}</div>
   {pasted&&<div className="formfield wide booking-link-field"><label className="fieldlabel" htmlFor="booking-link">Call link (Zoom, Google Meet or Teams) <b>*</b></label>
    <div className="booking-link-row"><input id="booking-link" value={f.link} onChange={e=>set('link',e.target.value)} placeholder="Paste the link, e.g. https://meet.google.com/abc-defg-hij" aria-invalid={!!f.link.trim()&&!linkOk}/>
     {f.link.trim()&&linkOk&&<a className="btn ghost" href={f.link.trim()} target="_blank" rel="noopener noreferrer" title="Open the call to check the link"><ExternalLink size={14}/> Test</a>}</div>
    {f.link.trim()&&!linkOk?<small className="field-error">Fathom records Zoom, Google Meet and Teams calls only. Paste the link of one of those.</small>
     :<small className="muted booking-link-help">No link yet? Start a meeting in a new tab, copy its link and paste it here: {NEW_MEETING.map((m,i)=><React.Fragment key={m.name}>{i?' · ':''}<a className="plain-link" href={m.url} target="_blank" rel="noopener noreferrer">New {m.name} meeting <ExternalLink size={11}/></a></React.Fragment>)}</small>}</div>}
   <label className="formfield wide"><span className="fieldlabel">Notes for the seller</span><textarea rows={3} value={f.notes} onChange={e=>set('notes',e.target.value)} placeholder="What to prepare, e.g. the last three years' P&L"/></label>
  </div>
 </Modal>;
}

// One call: its summary and people in tabs; filing actions in the foot.
function CallWindow({call,deals,busy,act,nav,onClose}){
 const others=deals.filter(d=>d._id!==call.deal?._id),seller=new Set((call.sellerSide||[]).map(p=>p.email));
 const fileTo=id=>id&&act(call._id,()=>api.post(`/meetings/${call._id}/file`,{dealId:id}),call.deal?'Call moved to the deal.':'Call added to the deal.');
 const pick=<label className="meet-add"><FolderInput size={15}/><select aria-label={call.deal?'Move to another deal':'Add to a deal'} value="" disabled={!!busy} onChange={e=>fileTo(e.target.value)}><option value="">{call.deal?'Move to another deal…':'Add to deal…'}</option>{others.map(d=><option key={d._id} value={d._id}>{d.code} {d.companyName}</option>)}</select></label>;
 return <Modal title={call.title} className="meet-modal" onClose={onClose}
  sub={<>{call.startedAt?`${new Date(call.startedAt).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'})} · ${time(call.startedAt)}${call.endedAt?`–${time(call.endedAt)}`:''}`:''} <StatePill tone={call.deal?'good':'amber'}>{call.deal?`In ${call.deal.code} ${call.deal.company}`:'No deal yet'}</StatePill></>}
  foot={<div className="meet-actions">
   {call.shareUrl&&<a className="btn outline" href={call.shareUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/> Open in Fathom</a>}
   {call.deal?<><Link className="btn outline" to={`/deals/${call.deal._id}`}>Open deal</Link>{others.length>0&&pick}
     <Button kind="ghost" loading={busy===call._id+'u'} onClick={()=>act(call._id+'u',()=>api.post(`/meetings/${call._id}/unfile`),'Call removed from the deal.')}><FolderMinus size={15}/> Remove from deal</Button></>
    :<><Button onClick={()=>nav('/deals/new',{state:{fromCall:call}})}><FolderPlus size={15}/> Create deal folder</Button>{others.length>0&&pick}
     <Button kind="ghost" loading={busy===call._id+'x'} onClick={()=>act(call._id+'x',()=>api.post(`/meetings/${call._id}/dismiss`),'Hidden: not a seller call.')}><EyeOff size={15}/> Not a seller call</Button></>}
  </div>}>
  <Tabs tabs={[{key:'summary',label:'Summary',content:<Summary text={call.summary}/>},
   {key:'people',label:`People (${(call.externals||[]).length})`,content:<ul className="meet-people">{(call.externals||[]).map(p=><li key={p.email}><span><b>{p.name||p.email}</b><small>{p.email}</small></span><StatePill tone={seller.has(p.email)?'good':'muted'}>{seller.has(p.email)?'Outside attendee':'Your team'}</StatePill></li>)}</ul>}]}/>
 </Modal>;
}

function Summary({text}){
 const blocks=summaryBlocks(text);
 if(!blocks.length)return <p className="muted">Fathom has not sent a summary for this call yet.</p>;
 return <div className="meet-summary-doc">{blocks.map((b,i)=>{const parts=b.parts.map((p,j)=>p.href?<a key={j} href={p.href} target="_blank" rel="noopener noreferrer" title="Play this moment in Fathom">{p.text}</a>:<React.Fragment key={j}>{p.text}</React.Fragment>);
  return b.type==='heading'?<h4 key={i}>{parts}</h4>:<p key={i} className={b.type==='item'?`meet-item d${b.depth}`:''}>{parts}</p>})}</div>;
}

// Preferences > Connections: the broker's own Fathom API key (never shown again once saved), the automatic-folder
// switch and the team's email domains (colleagues there are never taken for the seller).
export function FathomPanel({onChange}){
 const [state,setState]=useState(null),[key,setKey]=useState(''),[team,setTeam]=useState(''),[busy,setBusy]=useState(''),[msg,setMsg]=useState(null);
 const take=f=>{setState(f);setTeam((f.teamDomains||[]).join(', '));onChange?.(f)};
 useEffect(()=>{api.get('/connections/fathom').then(r=>take(r.fathom)).catch(e=>setMsg({tone:'error',text:e.message}))},[]);
 const run=async(k,fn,text)=>{setBusy(k);setMsg(null);try{const r=await fn();take(r.fathom);setMsg(text?{tone:'success',text}:null);return true}catch(e){setMsg({tone:'error',text:e.message});return false}finally{setBusy('')}};
 if(!state)return msg?<Notice tone={msg.tone}>{msg.text}</Notice>:null;
 const domains=team.split(/[\s,;]+/).map(d=>d.trim()).filter(Boolean);
 return <div className="panel form-panel"><div className="panel-heading"><div><span className="eyebrow">CONNECTIONS</span><h3>Fathom</h3><small>Your calls come in and are filed to the seller's deal.</small></div><StatePill tone={state.connected?'good':'amber'}>{state.connected?'Connected':'Not connected'}</StatePill></div>
  {msg&&<Notice tone={msg.tone} onClose={()=>setMsg(null)}>{msg.text}</Notice>}
  {!state.connected?<form className="mfa-row" onSubmit={e=>{e.preventDefault();run('save',()=>api.put('/connections/fathom',{apiKey:key}),'Fathom connected. Import your recent calls from the Meetings page.').then(ok=>{if(ok)setKey('')})}}>
   <label className="formfield" style={{flex:'1 1 320px'}}><span className="fieldlabel">Fathom API key</span><input type="password" autoComplete="off" value={key} onChange={e=>setKey(e.target.value)} placeholder="Fathom > Settings > API Access > Generate API key"/></label>
   <Button type="submit" loading={busy==='save'} disabled={!key.trim()}>Connect</Button></form>
  :<><p className="muted small-line">{state.webhook?'New calls arrive automatically.':'New calls are checked every 10 minutes.'}{state.lastSyncedAt?` Last checked ${dateTime(state.lastSyncedAt)}.`:''}</p>
   {state.lastError&&<Notice tone="warn">{state.lastError}</Notice>}
   <label className="checkbox-row"><input type="checkbox" checked={state.autoCreate} disabled={!!busy} onChange={e=>run('auto',()=>api.patch('/connections/fathom',{autoCreate:e.target.checked}))}/> Make a deal folder for each new seller call</label>
   <form className="mfa-row" onSubmit={e=>{e.preventDefault();run('team',()=>api.patch('/connections/fathom',{teamDomains:domains}),'Team domains saved.')}}>
    <label className="formfield" style={{flex:'1 1 320px'}}><span className="fieldlabel">Your team's email domains</span><input value={team} onChange={e=>setTeam(e.target.value)} placeholder="e.g. websiteclosers.com, mybrokerage.com"/><small className="muted">Calls with colleagues are never filed.</small></label>
    <Button type="submit" kind="outline" loading={busy==='team'}>Save domains</Button></form>
   <div className="mfa-row"><Link className="btn outline" to="/meetings"><Video size={15}/> Open Meetings</Link><Button kind="outline" loading={busy==='off'} onClick={()=>{if(window.confirm('Disconnect Fathom? Calls already imported stay in DealHack.'))run('off',()=>api.del('/connections/fathom'),'Fathom disconnected.')}}>Disconnect</Button></div></>}
 </div>;
}

// Preferences > Calls (D81): the call services a booking can make its meeting with. Zoom is the company's account
// (an administrator sets it up); Google Meet and Teams are the broker's own accounts, connected here.
export function CallsPanel(){
 const [state,setState]=useState(null),[busy,setBusy]=useState(''),[msg,setMsg]=useState(null);
 useEffect(()=>{api.get('/connections/calls').then(setState).catch(e=>setMsg({tone:'error',text:e.message}));
  const back=new URLSearchParams(window.location.search),done=back.get('connected'),failed=back.get('connectError');
  if(done||failed){setMsg(done?{tone:'success',text:`${CALL_NAMES[done]||'The account'} connected. Choose it when you book a meeting.`}:{tone:'error',text:failed});
   window.history.replaceState(null,'',window.location.pathname)}},[]);
 const connect=async provider=>{setBusy(provider);setMsg(null);try{const r=await api.get(`/connections/${provider}/start`);window.location.assign(r.url)}catch(e){setMsg({tone:'error',text:e.message});setBusy('')}};
 const disconnect=async provider=>{if(!window.confirm(`Disconnect ${CALL_NAMES[provider]}? Meetings already booked stay as they are.`))return;
  setBusy(provider);setMsg(null);try{setState(await api.del(`/connections/${provider}`))}catch(e){setMsg({tone:'error',text:e.message})}finally{setBusy('')}};
 if(!state)return msg?<Notice tone={msg.tone}>{msg.text}</Notice>:null;
 const row=(key,label,body,action)=><li className="call-row" key={key}><div><b>{label}</b><small className="muted">{body}</small></div>{action}</li>;
 return <div className="panel form-panel calls-panel"><div className="panel-heading"><div><span className="eyebrow">CONNECTIONS</span><h3>Calls</h3><small>DealHack makes the call when you book a meeting.</small></div></div>
  {msg&&<Notice tone={msg.tone} onClose={()=>setMsg(null)}>{msg.text}</Notice>}
  <ul className="call-list">
   {row('zoom','Zoom',state.zoom.ready?'Company account.':'The owner sets it up in Owner > Call services.',
    <StatePill tone={state.zoom.ready?'good':'muted'}>{state.zoom.ready?'Ready':'Not set up'}</StatePill>)}
   {['google','microsoft'].map(key=>{const s=state[key],name=key==='google'?'Google Meet':'Microsoft Teams';
    if(!s.available)return row(key,name,'The owner sets it up in Owner > Call services.',<StatePill tone="muted">Not set up</StatePill>);
    return row(key,name,s.ready?`${s.account}${s.error?` · ${s.error}`:''}`:`Your ${key==='google'?'Google':'Microsoft 365'} account.`,
     s.ready?<Button kind="outline" loading={busy===key} onClick={()=>disconnect(key)}>Disconnect</Button>:<Button loading={busy===key} onClick={()=>connect(key)}>Connect</Button>)})}
   {state.pasteAllowed&&row('link','Paste a link','A link you made yourself.',<StatePill tone="good">Ready</StatePill>)}
  </ul>
 </div>;
}
