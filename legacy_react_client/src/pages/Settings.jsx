import React,{useEffect,useState} from 'react';
import {api} from '../lib/api.js';
import {Button,Notice,Loading,SectionHead,TextField,Field,StatePill} from '../components/UI.jsx';
import BottomBar from '../components/BottomBar.jsx';
import QuestionHabits from '../components/QuestionHabits.jsx';
import {useAuth} from '../App.jsx';import {MfaPanel} from './AuthPages.jsx';import {FathomPanel,CallsPanel} from './Meetings.jsx';

// Personal settings: name, time zone and how notices reach you. Two-factor sign-in is set up below.
export default function Settings(){
 const {setUser}=useAuth(),[data,setData]=useState(null),[form,setForm]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const take=r=>{setData(r);setForm(r.settings);setUser(r.user)};
 useEffect(()=>{api.get('/settings').then(take).catch(e=>setError(e.message))},[]);
 if(!form)return error?<Notice tone="error" inline>{error}</Notice>:<Loading/>;
 const save=async e=>{e.preventDefault();setBusy(true);setError('');setNotice('');try{take(await api.patch('/settings',form));setNotice('Settings saved.')}catch(err){setError(err.message)}finally{setBusy(false)}};
 const u=data.user;
 return <div className="settings-page"><SectionHead kicker="ACCOUNT" title="Settings"/>
  {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}{notice&&<Notice tone="success" toast onClose={()=>setNotice('')}>{notice}</Notice>}
  <div className={'settings-cols three'+(u.role==='owner'?' no-connections':'')}><div className="settings-col">
  <form id="settings-form" className="panel form-panel" onSubmit={save}><div className="form-grid">
   <TextField label="Full name" required value={form.fullName} onChange={v=>setForm({...form,fullName:v})}/>
   <TextField label="Email" value={u.email} disabled onChange={()=>{}}/>
   <Field label="Time zone"><select value={form.timezone} onChange={e=>setForm({...form,timezone:e.target.value})}>{data.timezones.map(z=><option key={z} value={z}>{z}</option>)}</select></Field>
   <Field label="Notifications"><select value={form.notifyPref} onChange={e=>setForm({...form,notifyPref:e.target.value})}>{data.notifyOptions.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></Field>
  </div><div className="page-bottom"><span>Role: <b>{u.role}</b> · {u.brands.join(', ')||'No brand'} · MFA <StatePill tone={u.mfaEnabled?'good':'amber'}>{u.mfaEnabled?'On':'Off'}</StatePill></span></div></form></div>
 <div className="settings-col"><MfaPanel user={u} onUser={nu=>{setData(d=>({...d,user:nu}));setUser(nu)}}/></div>
 {u.role!=='owner'&&<div className="settings-col"><QuestionHabits/><FathomPanel/><CallsPanel/></div>}</div>
 <BottomBar><Button type="submit" form="settings-form" loading={busy}>Save settings</Button></BottomBar>
 </div>}
