import React,{useState} from 'react';
import {FileUp,FileText,LoaderCircle,Plus,X} from 'lucide-react';
import {PRIOR,PROFITS,TTM,YTD,addbackResults,choosePeriod,empty,monthName,nextPeriod,recentMonths} from '../lib/financialForm.js';

// Financials in one place (D112): drop any files, or type what is known; either is enough and nothing is asked twice. Used on
// page 1 (Create Deal) and on the CIM page when there are no figures yet. `form` and its rules: lib/financialForm.js.
export const FINANCIAL_FILES='.pdf,.xlsx,.xls,.csv,.docx,.txt,.png,.jpg,.jpeg';

// Amounts as the broker types them: thousands separators appear when the field is left; (5,000) is negative.
export function AmountInput({value,onChange,label,placeholder='—'}){
 const [focus,setFocus]=useState(false);
 const raw=value==null?'':String(value);
 const n=Number(raw.replace(/,/g,''));
 const shown=!focus&&raw!==''&&Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:2}):raw;
 return <input className="fin-num" type="text" inputMode="decimal" aria-label={label} value={shown} placeholder={placeholder}
  onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)} onChange={e=>{const v=e.target.value.replace(/[^\d.,()\-]/g,'');onChange(v===''?null:v)}}/>;
}

export function FileDrop({onFiles,busy=''}){
 const [over,setOver]=useState(false);
 return <label className={'fin-drop'+(over?' over':'')+(busy?' busy':'')} onDragOver={e=>{e.preventDefault();setOver(true)}} onDragLeave={()=>setOver(false)} onDrop={e=>{e.preventDefault();setOver(false);if(!busy)onFiles([...e.dataTransfer.files])}}>
  <input type="file" hidden multiple accept={FINANCIAL_FILES} disabled={!!busy} onChange={e=>{const list=[...(e.target.files||[])];e.target.value='';onFiles(list)}}/>
  {busy?<LoaderCircle size={20} className="spinner"/>:<FileUp size={20}/>}<b>{busy||'Drop any financial files here, or choose them'}</b>
  <small>P&L, tax return, SDE worksheet, bookkeeping export, scan or photo</small></label>;
}

export default function FinancialInput({form,onForm,files=[],onFiles,onRemove,busy=''}){
 const now=new Date(),months=recentMonths(),{rows,addbacks}=form;
 const setRow=(i,more)=>onForm({...form,rows:rows.map((r,j)=>j===i?{...r,...more}:r)});
 const setAddback=(i,more)=>onForm({...form,addbacks:addbacks.map((a,j)=>j===i?{...a,...more}:a)});
 const month=(i,key,label)=><select aria-label={label} value={rows[i][key]} onChange={e=>setRow(i,{[key]:e.target.value})}>{months.map(m=><option key={m} value={m}>{monthName(m)}</option>)}</select>;
 const name=p=>p===TTM?'last 12 months':p===YTD?'a few months':p===PRIOR?'an earlier few months':p;
 const beside=(i,p)=>rows.some((r,j)=>j!==i&&r.period===p); // one line has the latest few months, another one an earlier few
 return <div className="fin-input" data-testid="fin-input">
  <FileDrop onFiles={onFiles} busy={busy}/>
  {files.length>0&&<ul className="fin-picked">{files.map((f,i)=><li key={i}><FileText size={14}/><span>{f.name}</span><button type="button" className="plain-link" onClick={()=>onRemove(f)}>Remove</button></li>)}</ul>}
  <p className="fin-or">or type what you know, and leave the rest blank</p>
  <div className="fin-lines">
   <div className="fin-line fin-line-head" aria-hidden="true"><span>Period</span><span>Revenue ($)</span><span>Profit ($)</span><span>Type of profit</span><span/></div>
   {rows.map((r,i)=><div className="fin-line" key={i}>
    <select aria-label="Period" value={r.period} onChange={e=>setRow(i,choosePeriod(r,e.target.value,now))}>{Array.from({length:8},(_,n)=>String(now.getFullYear()-1-n)).map(y=><option key={y} value={y}>{y}</option>)}<option value={TTM}>Last 12 months</option>{!beside(i,YTD)&&<option value={YTD}>A few months</option>}{(r.period===PRIOR||beside(i,YTD)&&!beside(i,PRIOR))&&<option value={PRIOR}>An earlier few months</option>}</select>
    <AmountInput label={`Revenue ${name(r.period)}`} value={r.revenue} placeholder="" onChange={v=>setRow(i,{revenue:v})}/>
    <AmountInput label={`Profit ${name(r.period)}`} value={r.profit} placeholder="" onChange={v=>setRow(i,{profit:v})}/>
    <select aria-label="Type of profit" value={r.kind} onChange={e=>setRow(i,{kind:e.target.value})}>{PROFITS.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
    {rows.length>1?<button type="button" className="fin-del" aria-label={`Remove ${name(r.period)}`} onClick={()=>onForm({...form,rows:rows.filter((_,j)=>j!==i)})}><X size={14}/></button>:<span/>}
    {r.period===TTM&&<label className="fin-months"><span>12 months up to</span>{month(i,'end','Last month')}</label>}
    {(r.period===YTD||r.period===PRIOR)&&<div className="fin-months"><span>From</span>{month(i,'start','First month')}<span>to</span>{month(i,'end','Last month')}</div>}</div>)}
  </div>
  {addbacks.length>0&&<div className="fin-lines fin-adds"><div className="fin-line fin-add fin-line-head" aria-hidden="true"><span>Add-back (personal or one-time cost)</span><span>Amount ($)</span><span>{rows.length>1?'Period':''}</span><span/></div>
   {addbacks.map((a,i)=><div className="fin-line fin-add" key={i}><input type="text" aria-label="Add-back" value={a.description} placeholder="Owner's car" onChange={e=>setAddback(i,{description:e.target.value})}/>
    <AmountInput label="Add-back amount" value={a.amount} placeholder="" onChange={v=>setAddback(i,{amount:v})}/>
    {rows.length>1?<select aria-label="Add-back period" value={a.period||rows[0].period} onChange={e=>setAddback(i,{period:e.target.value})}>{rows.map((r,n)=><option key={n} value={r.period}>{name(r.period)}</option>)}</select>:<span/>}
    <button type="button" className="fin-del" aria-label="Remove add-back" onClick={()=>onForm({...form,addbacks:addbacks.filter((_,j)=>j!==i)})}><X size={14}/></button></div>)}</div>}
  <div className="fin-more-links"><button type="button" className="plain-link" onClick={()=>onForm({...form,rows:[...rows,nextPeriod(form,now)]})}><Plus size={13}/> Add a period</button>
   <button type="button" className="plain-link" onClick={()=>onForm({...form,addbacks:[...addbacks,{description:'',amount:null,period:(rows.find(r=>!empty(r.profit))||rows[0]).period}]})}><Plus size={13}/> Add an add-back</button></div>
  {addbackResults(form).map(t=><p className="fin-result" key={t}>{t}</p>)}
 </div>;
}
