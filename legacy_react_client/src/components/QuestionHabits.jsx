import React,{useEffect,useState} from 'react';
import {api} from '../lib/api.js';
import {habitText} from '../lib/questionHabits.js';
import {Button,Notice,StatePill} from './UI.jsx';

// Preferences: what DealHack learned from the interviews this broker sent or completed (D123), one group per industry.
// Each line has one button that forgets it; the next interview then uses the standard list again.
export default function QuestionHabits(){
 const [data,setData]=useState(null),[busy,setBusy]=useState(''),[msg,setMsg]=useState(null);
 useEffect(()=>{api.get('/settings/questions').then(setData).catch(e=>setMsg({tone:'error',text:e.message}))},[]);
 if(!data)return msg?<Notice tone="error" inline>{msg.text}</Notice>:null;
 const forget=async(industry,item)=>{setBusy(industry+item.kind+item.key);setMsg(null);try{setData(await api.post('/settings/questions',{industry,kind:item.kind,key:item.key}));setMsg({tone:'success',text:`Done. Your next ${industry} interview uses this.`})}catch(e){setMsg({tone:'error',text:e.message})}finally{setBusy('')}};
 return <section className="panel form-panel habits" data-testid="question-habits"><div className="panel-heading"><h3>My interview questions</h3></div>
  {msg&&<Notice tone={msg.tone} toast onClose={()=>setMsg(null)}>{msg.text}</Notice>}
  <p className="muted habits-how">Learned from your own interviews, for each industry: what you add, reword, move or make optional in {data.addDeals} deals is used in the next one, and a question you remove in {data.removeDeals} deals in a row is left out.</p>
  {!data.groups.length&&<p className="muted">Nothing learned yet.</p>}
  {data.groups.map(g=><div key={g.industry} className="habit-group"><h4>{g.industry}</h4><ul>{g.items.map(item=>{const t=habitText(item),id=g.industry+item.kind+item.key;return <li key={id}>
   <StatePill tone={item.kind==='added'?'good':item.kind==='removed'?'amber':'muted'}>{t.label}</StatePill><div><b>{t.text}</b><small className="muted">{t.note}</small></div>
   <Button kind="outline" onClick={()=>forget(g.industry,item)} loading={busy===id} disabled={!!busy}>{t.action}</Button></li>})}</ul></div>)}
 </section>}
