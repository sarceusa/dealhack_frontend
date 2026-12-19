import React,{useEffect,useState} from 'react';
import {Loader2,AlertTriangle,CheckCircle2} from 'lucide-react';
import {api,dateTime} from '../lib/api.js';
import Modal from './Modal.jsx';

const took=s=>s==null?'':s<90?`${s} s`:`${Math.round(s/60)} min`;

// PORT-06 (D62): the deal's work in progress as one small pill in the top bar (no layout jump). The stage comes
// from the work's own checkpoint; failed or blocked work says why. Checked every 4 s while work runs, else every 30 s.
export default function WorkStatus({dealId}){
 const [data,setData]=useState(null),[open,setOpen]=useState(false);
 useEffect(()=>{let live=true,timer;const tick=()=>api.get(`/deals/${dealId}/progress`).then(d=>{if(!live)return;setData(d);timer=setTimeout(tick,d.busy?4000:30000)}).catch(()=>{if(live)timer=setTimeout(tick,30000)});
  tick();return()=>{live=false;clearTimeout(timer)}},[dealId]);
 if(!data||(!data.busy&&!data.attention.length))return null;
 const first=data.active[0],n=data.attention.length;
 const text=data.busy?`${first.label}${first.stage?` · ${first.stage}`:''}${data.active.length>1?` (+${data.active.length-1} more)`:''}`:`${n} task${n===1?'':'s'} need${n===1?'s':''} attention`;
 const row=(i,icon)=><li key={i._id} className={'work-row '+i.state}>{icon}<span><b>{i.label}</b><small>{i.blocker||i.stage||(i.state==='done'?`Done ${i.finishedAt?dateTime(i.finishedAt):''}${i.seconds!=null?` · took ${took(i.seconds)}`:''}`:i.state)}</small></span></li>;
 return <><button type="button" className={'work-status '+(data.busy?'busy':'attention')} onClick={()=>setOpen(true)} title={text}>{data.busy?<Loader2 size={13} className="spinner"/>:<AlertTriangle size={13}/>}<span>{text}</span></button>
  {open&&<Modal title="Work on this deal" sub="Stages are reported by the work itself; nothing here is estimated." className="work-modal" onClose={()=>setOpen(false)}>
   {data.active.length>0&&<><h4>Running now</h4><ul className="work-list">{data.active.map(i=>row(i,<Loader2 size={15} className="spinner"/>))}</ul></>}
   {data.attention.length>0&&<><h4>Needs attention</h4><ul className="work-list">{data.attention.map(i=>row(i,<AlertTriangle size={15}/>))}</ul></>}
   {data.recent.length>0&&<><h4>Finished in the last 2 hours</h4><ul className="work-list">{data.recent.map(i=>row(i,<CheckCircle2 size={15}/>))}</ul></>}
  </Modal>}</>;
}
