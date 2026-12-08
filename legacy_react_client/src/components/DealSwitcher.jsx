import React,{useEffect,useState} from 'react';import {api} from '../lib/api.js';

// Small "Deal" switcher for tool page headers (prototype dealSwitcher). Replaces the sidebar deal picker:
// tools work on the current deal, and this changes it without leaving the tool.
export default function DealSwitcher({value,onChange}){const [deals,setDeals]=useState([]);
 useEffect(()=>{api.get('/deals').then(r=>setDeals(r.deals)).catch(()=>{})},[]);
 if(deals.length<2)return null;
 return <label className="deal-switcher"><span>Deal</span><select value={value||''} onChange={e=>onChange(e.target.value)} aria-label="Switch deal">{!value&&<option value="" disabled>Choose a deal…</option>}{deals.map(d=><option key={d._id} value={d._id}>{d.companyName}</option>)}</select></label>}
