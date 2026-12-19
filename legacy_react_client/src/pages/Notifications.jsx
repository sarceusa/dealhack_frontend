import {useFitPaged} from '../lib/usePaged.js';
import Pagination from '../components/Pagination.jsx';
import React,{useEffect,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {CheckCheck} from 'lucide-react';
import {api} from '../lib/api.js';
import {Button,Notice,Loading,StatePill,SectionHead,Empty} from '../components/UI.jsx';

// In-app notices created from deal events. Opening one marks it read and goes to the step it concerns.
export const NOTIFY_EVENT='dealhack:notifications';
const TONE={good:'good',amber:'amber',error:'error'};
export default function Notifications(){
 const nav=useNavigate(),[data,setData]=useState(null),[error,setError]=useState(''),[onlyUnread,setOnlyUnread]=useState(false);
 const take=r=>{setData(r);window.dispatchEvent(new CustomEvent(NOTIFY_EVENT,{detail:r.unread}))};
 useEffect(()=>{api.get('/notifications').then(take).catch(e=>setError(e.message))},[]);
 const read=body=>api.post('/notifications/read',body).then(take).catch(e=>setError(e.message));
 const open=async n=>{if(!n.read)await read({ids:[n._id]});if(n.link)nav(n.link)};
 const items=(data?.items||[]).filter(n=>!onlyUnread||!n.read),pg=useFitPaged(items);
 return <><SectionHead kicker="INBOX" title="Notifications" subtitle="Seller activity, approvals and launch events on your deals. Your own actions are not listed." action={<div className="tool-actions"><label className="checkbox-row"><input type="checkbox" checked={onlyUnread} onChange={e=>setOnlyUnread(e.target.checked)}/> Unread only</label><Button kind="outline" disabled={!data?.unread} onClick={()=>read({all:true})}><CheckCheck size={15}/> Mark all read</Button></div>}/>
  {error&&<Notice tone="error">{error}</Notice>}
  {!data?<Loading/>:<div className="panel form-panel inbox-list">{items.length?<div className="notice-rows" ref={pg.ref} style={pg.style}>{pg.rows.map(n=><button key={n._id} className={'notice-row '+(n.read?'':'unread')} onClick={()=>open(n)}><i className={'dot '+(TONE[n.tone]||'')}/><div><strong className="clamp1" title={n.title}>{n.title}</strong><small className="clamp1" title={n.detail}>{n.detail}</small></div><span>{new Date(n.createdAt).toLocaleString()}</span>{!n.read&&<StatePill tone="amber">New</StatePill>}</button>)}</div>:<Empty title={onlyUnread?'No unread notifications':'No notifications yet'} body="You will be told here when a seller opens or submits an interview, and about approvals and launches."/>}<Pagination {...pg} onChange={pg.setPage}/></div>}
 </>}
