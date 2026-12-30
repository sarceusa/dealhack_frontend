import BottomBar from '../components/BottomBar.jsx';
import Tabs from '../components/Tabs.jsx';
import React,{useEffect,useRef,useState} from 'react';
import {Plus,FileUp,FileText,CheckCircle2,AlertTriangle,Info,X,RotateCcw,Loader2,ArrowRight,RefreshCw} from 'lucide-react';
import {maxStep} from '../lib/menus.js';
import {api,uploadFile,downloadFile,money} from '../lib/api.js';
import {useSaver,useUnsavedGuard,useAutosave} from '../lib/save.js';
import {Button,Notice,TextField,StatePill,SaveState,StaleBanner} from '../components/UI.jsx';
import {AttentionList,HowTo} from '../components/StepKit.jsx';
import {AmountInput,FINANCIAL_FILES} from '../components/FinancialInput.jsx';
import {PRIOR,TTM,YTD,RESULTS,DETAIL,DETAIL_KEYS,blankRow,chartData,changed,empty,hasFigure,headerProblem,isPart,isTtm,isYear,mergeAddbacks,mergeRows,monthName,newWarnings,payload,periodLabel,periodTitle,readingNow,recentMonths,sortRows,sourcesOf,confirmButton,withFigure} from '../lib/financialForm.js';

// Financials (D109), in three parts: drop any documents, check the figures found (or type them), read what is worth checking.
// One button confirms them and creates the CIM. One result for one period is enough; nothing else is required.
const CURRENCIES=['USD','CAD','EUR','GBP','AUD','MXN'];
const THIS_YEAR=new Date().getFullYear(),MONTHS=recentMonths();
const YEAR_CHOICES=Array.from({length:16},(_,i)=>THIS_YEAR-i);
const FILE_STATE={reading:['info','Reading…'],read:['good','Read'],kept:['','Not used yet'],nothing:['amber','No figures found'],failed:['error','Not read']};
const fromReview=r=>({currency:r?.currency||'USD',fxRate:r?.fxRate??'',fxAsOf:r?.fxAsOf||'',fxSource:r?.fxSource||''});

export default function FinancialReview({deal,updateFrom,go}){
 const review=deal.financialReview||{},validity=deal.validity||{},reads=deal.financialReads||{};
 const [rows,setRows]=useState(()=>mergeRows(deal.financials));
 const [addbacks,setAddbacks]=useState(()=>mergeAddbacks(review.addbacks));
 const [settings,setSettings]=useState(()=>fromReview(review));
 const [error,setError]=useState(''),[message,setMessage]=useState('');
 const [detail,setDetail]=useState(()=>(deal.financials||[]).some(r=>DETAIL_KEYS.some(k=>r[k]!=null)));
 const [saveState,runSave]=useSaver();
 const edits=JSON.stringify([rows,addbacks,settings]),now=useRef(edits),sent=useRef(null);now.current=edits;
 // A new version from the server (save, a file read, approval) replaces the page's figures, unless the broker typed on while
 // it was being saved: those edits stay and are saved next.
 useEffect(()=>{const typedOn=sent.current!==null&&sent.current!==now.current;sent.current=null;if(typedOn)return;
  setRows(cur=>mergeRows(deal.financials,cur));setAddbacks(cur=>mergeAddbacks(review.addbacks,cur));setSettings(fromReview(review))},[review.version,review.updatedAt,review.approvedAt]);
 const files=deal.files||[],finFiles=files.filter(f=>f.category==='financial');
 const currency=settings.currency||'USD';
 const period=r=>(review.periods||[]).find(p=>String(p.year)===periodLabel(r));
 const setRow=(i,changes)=>setRows(x=>x.map((r,j)=>j===i?{...r,...changes}:r));
 const setFigure=(i,k,v)=>setRows(x=>x.map((r,j)=>j===i?withFigure(r,k,v):r));
 const setAddback=(i,k,v)=>setAddbacks(x=>x.map((a,j)=>j===i?{...a,[k]:v}:a));
 const reload=async()=>{sent.current=null;updateFrom({deal:(await api.get(`/deals/${deal._id}`)).deal})};
 const act=async fn=>{setError('');setMessage('');try{const r=await runSave(fn);if(r)updateFrom(r);return r}catch(e){sent.current=null;setError(e.message);if(e.status===409)await reload().catch(()=>{});return null}};
 const problem=headerProblem(rows);
 const send=()=>{sent.current=now.current;return api.patch(`/deals/${deal._id}/financials`,payload(rows,addbacks,settings,review.updatedAt))};
 const save=()=>problem?undefined:act(send);
 const dirty=changed(rows,addbacks,settings,{rows:deal.financials,addbacks:review.addbacks,settings:fromReview(review)});
 const saving=['saving','retry'].includes(saveState.status);

 // Documents: several at once. Each is stored, then read in the background; the page asks until all are read.
 const [uploading,setUploading]=useState(0),[dragging,setDragging]=useState(false);
 const reading=readingNow(reads),locked=reading>0||uploading>0;
 const upload=async list=>{const chosen=[...(list||[])];if(!chosen.length||locked)return;setError('');setMessage('');
  if(dirty&&!problem&&!review.approvedAt&&!await act(send))return;
  setUploading(chosen.length);const failed=[],said=[];
  for(const [i,file] of chosen.entries()){try{const r=await uploadFile(`/deals/${deal._id}/files`,file,'financial',{more:i<chosen.length-1?'1':''});updateFrom({deal:r.deal});if(r.notice)said.push(r.notice)}catch(e){failed.push(`${file.name}: ${e.message}`)}}
  setUploading(0);if(failed.length)setError(failed.join(' '));if(said.length)setMessage(said.join(' '))};
 const readAgain=f=>act(()=>api.post(`/deals/${deal._id}/financials/read/${f._id}`));
 const polling=useRef(updateFrom);polling.current=updateFrom;
 useEffect(()=>{if(!reading||uploading)return;const t=setInterval(()=>{api.get(`/deals/${deal._id}`).then(r=>polling.current({deal:r.deal})).catch(()=>{})},2500);return ()=>clearInterval(t)},[reading,uploading,deal._id]);

 // Autosave only while the figures are not in use (editing figures in use is a deliberate save that makes the CIM out of
 // date), only once every heading is complete, and never while a file is being read.
 const inUse=!!review.approvedAt&&review.status==='approved';useUnsavedGuard(dirty);
 useAutosave({dirty:dirty&&!problem,enabled:!review.approvedAt&&!locked,delay:2500,save,deps:[rows,addbacks,settings]});

 const fiscal=rows.filter(isYear).map(r=>Number(r.year)).filter(Boolean);
 const nextYear=()=>{const taken=new Set(fiscal);if(!fiscal.length)return THIS_YEAR-1;const up=Math.max(...fiscal)+1;if(up<THIS_YEAR&&!taken.has(up))return up;let y=Math.min(...fiscal)-1;while(taken.has(y))y--;return y};
 const add=year=>setRows(x=>sortRows([...x,blankRow(year)]));

 const warnings=review.warnings||[],entered=rows.some(hasFigure),button=confirmButton(deal),periodOptions=rows.filter(hasFigure).map(r=>[periodLabel(r),periodTitle(r)]);
 // One click: save what is on the page, then confirm it. A point the broker has not seen yet is shown first.
 const use=async()=>{let seen=warnings;
  if(dirty){const r=await act(send);if(!r)return;const fresh=newWarnings(seen,r.deal?.financialReview?.warnings);seen=r.deal?.financialReview?.warnings||[];
   if(fresh.length){setMessage(`Saved. ${fresh.length===1?'One new point is':`${fresh.length} new points are`} worth checking below. Choose the button again to go on.`);return}}
  const r=await act(()=>api.post(`/deals/${deal._id}/financials/approve`,{acknowledgeWarnings:true}));
  if(r&&go&&button.createsCim&&maxStep(r.deal)>=3)go(3)};
 const requireReview=()=>{const reason=window.prompt('Why do these financials need another review? (shown in the audit trail)');if(!reason||!reason.trim())return;act(()=>api.post(`/deals/${deal._id}/financials/require-review`,{reason}))};
 const takeOther=w=>setRows(x=>x.map(r=>periodLabel(r)===String(w.period)?withFigure(r,w.metric,w.value):r));

 const cell=(i,k)=>{const r=rows[i],from=r.sources?.[k]?.note;return <td key={i} title={from||undefined}><AmountInput value={r[k]} label={`${k} ${periodTitle(r)}`} onChange={v=>setFigure(i,k,v)}/></td>};
 const usedRow=(label,key)=>rows.some(r=>period(r)?.[key]!=null)&&<tr className="fin-calc"><th>{label}<small>Used in the CIM, with the ticked add-backs</small></th>{rows.map((r,i)=>{const v=period(r)?.[key];return <td key={i}>{v==null?'—':money(v,currency)}</td>})}</tr>;
 const months=(value,onChange,label)=><select value={value||''} onChange={e=>onChange(e.target.value||null)} aria-label={label}><option value="">Month…</option>{[...new Set([...(value&&!MONTHS.includes(value)?[value]:[]),...MONTHS])].map(m=><option key={m} value={m}>{monthName(m)}</option>)}</select>;

 return <div className="fin-review">
  <AttentionList><StaleBanner entry={validity.finReview} label="The financials"/>{error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}{message&&<Notice tone="info" onClose={()=>setMessage('')}>{message}</Notice>}</AttentionList>

  {inUse&&!dirty?<div className="fin-ok"><CheckCircle2 size={18}/><span>These financials are in use for the CIM{review.usedAutomatically?' and were put in automatically':review.approvedBy?`, confirmed by ${review.approvedBy}`:''}.{!button.createsCim&&` ${button.note}`}</span><Button kind="outline" onClick={requireReview}><RotateCcw size={15}/> Require re-review</Button></div>
   :<p className="fin-intro">Use whatever you have: a P&L, a tax return, an SDE worksheet, a bookkeeping export, or one figure you type. <b>One result for one period is enough.</b></p>}

  <section className="fin-panel fin-files" data-testid="fin-files">
   <div className="fin-panel-head"><div><h4><i className="fin-n">1</i> Documents</h4><small className="muted">DealHack reads them and fills in the figures below. Figures you typed are never replaced.</small></div></div>
   <div className="fin-files-body">
    <label className={'fin-drop'+(dragging?' over':'')+(locked?' busy':'')} onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);upload(e.dataTransfer.files)}}>
     <input type="file" hidden multiple accept={FINANCIAL_FILES} disabled={locked} onChange={e=>{const list=[...(e.target.files||[])];e.target.value='';upload(list)}}/>
     {locked?<Loader2 size={18} className="spinner"/>:<FileUp size={18}/>}<b>{uploading?'Uploading…':reading?'Reading your files…':'Drop files here or choose them'}</b><small>PDF, Excel, CSV, Word, or a photo or scan. Several at once.</small></label>
    {finFiles.length>0&&<ul className="fin-docs">{finFiles.map(f=>{const s=reads[f._id],[tone,label]=FILE_STATE[s?.state]||['','Saved'];return <li key={f._id}><div className="fin-doc"><button type="button" onClick={()=>downloadFile(`/deals/${deal._id}/files/${f._id}`,f.name)} title={`Download ${f.name}`}><FileText size={14}/><span>{f.name}</span></button><StatePill tone={tone}>{label}</StatePill>{s?.state!=='reading'&&<button type="button" className="plain-link" disabled={locked||saving} title={s?.state==='read'?'Replaces what was read from this file. Figures you typed stay.':undefined} onClick={()=>readAgain(f)}><RefreshCw size={12}/> {s?.state==='read'?'Read again':'Read this file'}</button>}</div>{s?.notice&&s.state!=='kept'&&<small>{s.notice}</small>}</li>})}</ul>}
   </div>
  </section>

  <div className="fin-body"><div className="fin-layout">
   <div className="fin-main">
    <fieldset className="fin-lock" disabled={locked}>
     <Tabs tabs={[{key:'periods',label:'Figures',content:<section className="fin-panel">
      <div className="fin-panel-head"><div><h4><i className="fin-n">2</i> Figures</h4><small className="muted">Leave blank what you do not have. Negatives: -25000 or (25,000).</small></div>
       <div className="fin-head-tools"><SaveState state={saveState}/><Button kind="outline" onClick={()=>add(nextYear())}><Plus size={14}/> Year</Button><Button kind="outline" onClick={()=>add(TTM)} disabled={rows.some(isTtm)} title="Trailing twelve months"><Plus size={14}/> TTM</Button><Button kind="outline" onClick={()=>add(rows.some(r=>periodLabel(r)===YTD)?PRIOR:YTD)} disabled={rows.filter(isPart).length>1} title="A few months of results (two parts fit: the latest months, and an earlier few)"><Plus size={14}/> Part of a year</Button></div></div>
      {problem&&<p className="fin-problem"><AlertTriangle size={14}/> {problem}. Not saved yet.</p>}
      <div className="fin-grid-wrap"><table className="fin-grid" style={{minWidth:(innerWidth<620?110:180)+rows.length*130}}>
       <thead><tr><th>Line item</th>{rows.map((r,i)=><th key={r._id||periodLabel(r)||i}><div className="fin-period">
        {isTtm(r)?<label><span>TTM ending</span>{months(r.ttmEnd,v=>setRow(i,{ttmEnd:v}),'TTM ending month')}</label>
         :isPart(r)?<div className="fin-ytd"><label><span>From</span>{months(r.ytdStart,v=>setRow(i,{ytdStart:v}),'First month')}</label><label><span>To</span>{months(r.ytdEnd,v=>setRow(i,{ytdEnd:v}),'Last month')}</label></div>
         :<select value={r.year||''} onChange={e=>setRows(x=>sortRows(x.map((row,j)=>j===i?{...row,year:Number(e.target.value)||''}:row)))} aria-label="Fiscal year"><option value="">Year…</option>{[...new Set([...(r.year&&!YEAR_CHOICES.includes(Number(r.year))?[Number(r.year)]:[]),...YEAR_CHOICES])].map(y=><option key={y} value={y} disabled={y!==Number(r.year)&&fiscal.includes(y)}>FY {y}</option>)}</select>}
        <button type="button" className="fin-del" title="Remove this period" aria-label={`Remove ${periodTitle(r)||'period'}`} onClick={()=>setRows(x=>x.filter((_,j)=>j!==i))}><X size={13}/></button></div></th>)}</tr></thead>
       <tbody>
        {RESULTS.map(([k,label])=><tr key={k}><th>{label}</th>{rows.map((_,i)=>cell(i,k))}</tr>)}
        {usedRow('SDE','adjustedSde')}{usedRow('EBITDA','adjustedEbitda')}
        <tr className="fin-more"><th colSpan={rows.length+1}><button type="button" className="plain-link" aria-expanded={detail} onClick={()=>setDetail(d=>!d)}>{detail?'Hide':'Show'} more detail (optional)</button><small>For a detailed P&L, an EBITDA / SDE reconciliation and a working-capital page in the CIM.</small></th></tr>
        {detail&&DETAIL.map(([heading,lines])=><React.Fragment key={heading}><tr className="fin-sub"><th colSpan={rows.length+1}>{heading}</th></tr>{lines.map(([k,label])=><tr key={k}><th>{label}</th>{rows.map((_,i)=>cell(i,k))}</tr>)}</React.Fragment>)}
        {rows.some(r=>sourcesOf(r).length>0)&&<tr className="fin-src"><th>Where from</th>{rows.map((r,i)=><td key={i}>{sourcesOf(r).map(s=><small key={s}>{s}</small>)}</td>)}</tr>}
       </tbody></table></div>
     </section>},
      {key:'addbacks',label:`Add-backs (${addbacks.length})`,content:<section className="fin-panel">
      <div className="fin-panel-head"><div><h4>Add-backs</h4><small className="muted">Owner, one-time or non-business costs. Only ticked ones are added; do not tick what the stated earnings already include.</small></div>
       <Button kind="outline" disabled={!entered} title={entered?undefined:'Enter a figure first'} onClick={()=>setAddbacks(x=>[...x,{period:periodOptions.at(-1)?.[0]||'',description:'',amount:'',appliesTo:'sde',evidenceFileId:'',accepted:true}])}><Plus size={14}/> Add</Button></div>
      {!addbacks.length?<p className="muted fin-note">None.</p>
      :<div className="fin-grid-wrap"><table className="mini-table fin-addbacks"><thead><tr><th>Add it</th><th>Description</th><th>Period</th><th>Amount</th><th>Affects</th><th>Document (optional)</th><th/></tr></thead><tbody>{addbacks.map((a,i)=><tr key={a._id||i}>
       <td><input type="checkbox" checked={!!a.accepted} onChange={e=>setAddback(i,'accepted',e.target.checked)} aria-label={`Add ${a.description||'this add-back'} to earnings`}/></td>
       <td><input value={a.description||''} onChange={e=>setAddback(i,'description',e.target.value)} placeholder="Owner health insurance" aria-label="Add-back description"/></td>
       <td><select value={a.period||''} onChange={e=>setAddback(i,'period',e.target.value)} aria-label="Add-back period"><option value="">Period…</option>{periodOptions.map(([y,title])=><option key={y} value={y}>{title}</option>)}</select></td>
       <td><AmountInput value={a.amount} label="Add-back amount" onChange={v=>setAddback(i,'amount',v??'')}/></td>
       <td><select value={a.appliesTo||'sde'} onChange={e=>setAddback(i,'appliesTo',e.target.value)} aria-label="Affects"><option value="sde">SDE only</option><option value="ebitda">EBITDA</option><option value="both">Both</option></select></td>
       <td><select value={a.evidenceFileId||''} onChange={e=>setAddback(i,'evidenceFileId',e.target.value)} aria-label="Supporting document"><option value="">None</option>{files.map(f=><option key={f._id} value={f._id}>{f.name}</option>)}</select></td>
       <td><button type="button" className="fin-del" aria-label="Remove add-back" onClick={()=>setAddbacks(x=>x.filter((_,j)=>j!==i))}><X size={13}/></button></td></tr>)}</tbody></table></div>}
     </section>},
      {key:'settings',label:`Currency${currency!=='USD'?` (${currency})`:''}`,content:<section className="fin-panel">
      <div className="fin-panel-head"><div><h4>Currency</h4><small className="muted">Only needed when the statements are not in US dollars.</small></div></div>
      <div className="fin-settings"><label className="fin-currency"><span>Statement currency</span><select value={currency} onChange={e=>setSettings(s=>({...s,currency:e.target.value}))}>{CURRENCIES.map(c=><option key={c}>{c}</option>)}</select></label></div>
      {currency!=='USD'&&<div className="fx-grid"><TextField label={`USD per 1 ${currency}`} type="number" value={settings.fxRate} onChange={v=>setSettings(s=>({...s,fxRate:v}))} required/><TextField label="Rate as of" type="date" value={settings.fxAsOf} onChange={v=>setSettings(s=>({...s,fxAsOf:v}))} required/><TextField label="Rate source" value={settings.fxSource} onChange={v=>setSettings(s=>({...s,fxSource:v}))} placeholder="e.g. Bank of Canada daily rate" required/></div>}
     </section>}]}/>
    </fieldset>
   </div>
   <aside className="fin-side">
    <section className="fin-panel fin-check-list" data-testid="fin-warnings">
     <div className="fin-panel-head"><div><h4><i className="fin-n">3</i> Worth checking</h4><small className="muted">None of this stops you.</small></div></div>
     {!entered?<p className="muted fin-note">Nothing yet: add a document or a figure.</p>:!warnings.length?<p className="fin-clear"><CheckCircle2 size={14}/> Nothing to check.</p>
      :<ul>{warnings.map(w=><li key={w.text} className={['conflict','difference','check'].includes(w.code)?'strong':''}><Info size={14}/><span>{w.text}{w.code==='difference'&&<button type="button" className="plain-link" disabled={locked} onClick={()=>takeOther(w)}>Use {money(w.value,currency)} instead</button>}</span></li>)}</ul>}
    </section>
    <FinancialChart rows={rows} periods={review.periods||[]} currency={currency}/>
   </aside>
  </div></div>

  {(!inUse||dirty)?<BottomBar data-testid="fin-use" info={<span>{!entered?'Add a document or type one figure to go on.':review.reasons?.length&&!dirty?review.reasons.join(' '):<>{warnings.length>0&&button.createsCim&&`You confirm these figures and the ${warnings.length} point${warnings.length===1?'':'s'} worth checking. `}{button.note}</>}</span>}>
   {inUse&&<Button kind="outline" onClick={()=>act(send)} disabled={!!problem||saving||locked}>Save without using</Button>}
   {!button.createsCim&&!review.staleFrom&&!inUse?go&&<Button kind={entered?undefined:'outline'} onClick={()=>go(2)}>Go to the interview <ArrowRight size={16}/></Button>:<Button onClick={use} loading={saving} disabled={!entered||!!problem||locked||(!dirty&&!!review.reasons?.length)}>{button.label} <ArrowRight size={16}/></Button>}</BottomBar>
   :go&&(button.createsCim?maxStep(deal)>=3:true)&&<BottomBar data-testid="fin-use" info={<span>{button.createsCim?'The CIM uses these figures.':button.note}</span>}>{button.createsCim?<Button onClick={()=>go(3)}>Go to the CIM <ArrowRight size={16}/></Button>:<Button onClick={()=>go(2)}>Go to the interview <ArrowRight size={16}/></Button>}</BottomBar>}
  <HowTo>Drop the documents you have, look over the figures and the points worth checking. Changes save by themselves, and the CIM is created from them once the interview is complete. A later change to the figures makes the CIM built from them out of date.</HowTo>
 </div>
}

// Amount cell: shows 1,800,000 when not editing; sends the plain number string (the server also accepts commas
// and (negatives)). Blank stays blank, meaning unknown.
// Revenue and SDE per period: grouped bars on one dollar axis (both are amounts in the same currency, so no second
// scale). Fiscal years first, the TTM last. The earnings are the first of SDE, EBITDA, NOI and net income there is.
// Values show on hover; the period table is the table view. Colors: validated categorical slots 1 and 2.
function niceMax(v){if(v<=0)return 1;const p=10**Math.floor(Math.log10(v));return Math.ceil(v/p/(v/p>5?2:1))*p*(v/p>5?2:1)}
function FinancialChart({rows,periods,currency}){const [hover,setHover]=useState(null);
 const {name,data}=chartData(rows,periods),SERIES=[['revenue','Revenue','#257de0'],['earned',name,'#f47230']];
 if(!data.length)return null;
 const W=300,H=200,L=44,B=24,T=10,plotW=W-L-8,plotH=H-B-T;const max=niceMax(Math.max(...data.flatMap(d=>[d.revenue||0,d.earned||0])));
 const min=Math.min(0,...data.flatMap(d=>[d.revenue??0,d.earned??0]));const span=max-min;const y=v=>T+plotH*(max-v)/span;const zero=y(0);
 const group=plotW/data.length,bar=Math.max(6,Math.min(26,(group-14)/2));const ticks=[0,.5,1].map(t=>min+span*t);
 const fmt=v=>v==null?'—':money(v,currency);const short=v=>Math.abs(v)>=1e6?`${(v/1e6).toFixed(1)}M`:Math.abs(v)>=1e3?`${Math.round(v/1e3)}k`:String(Math.round(v));
 return <figure className="fin-chart fin-panel"><figcaption><b>Revenue & {name}</b><span className="fin-legend">{SERIES.map(([k,l,c])=><span key={k}><i style={{background:c}}/>{l}</span>)}</span></figcaption>
  <div className="fin-chart-wrap"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Revenue and ${name} by period: ${data.map(d=>`${d.year} revenue ${fmt(d.revenue)}; ${name} ${fmt(d.earned)}`).join('; ')}`}>
   {ticks.map((t,i)=><g key={i}><line x1={L} x2={W-8} y1={y(t)} y2={y(t)} stroke="#e8eef2" strokeWidth="1"/><text x={L-6} y={y(t)+4} textAnchor="end" className="fin-axis">{short(t)}</text></g>)}
   <line x1={L} x2={W-8} y1={zero} y2={zero} stroke="#b7c4cd" strokeWidth="1"/>
   {data.map((d,i)=>{const cx=L+group*i+group/2;return <g key={d.year}>
    {SERIES.map(([k,l,c],s)=>{const v=d[k];if(v==null)return null;const x=cx-bar-1+s*(bar+2),top=Math.min(y(v),zero),h=Math.max(1,Math.abs(y(v)-zero)),r=Math.min(4,h/2),up=v>=0;
     const path=up?`M${x},${top+h} V${top+r} Q${x},${top} ${x+r},${top} H${x+bar-r} Q${x+bar},${top} ${x+bar},${top+r} V${top+h} Z`:`M${x},${top} V${top+h-r} Q${x},${top+h} ${x+r},${top+h} H${x+bar-r} Q${x+bar},${top+h} ${x+bar},${top+h-r} V${top} Z`;
     return <path key={k} d={path} fill={c} opacity={hover&&hover.year!==d.year?0.45:1}/>})}
    <rect x={cx-group/2} y={T} width={group} height={plotH} fill="transparent" onMouseEnter={()=>setHover({...d,x:cx})} onMouseLeave={()=>setHover(null)}/>
    <text x={cx} y={H-7} textAnchor="middle" className="fin-axis">{d.year}</text></g>})}
  </svg>{hover&&<div className="fin-tip" style={{left:`${hover.x/W*100}%`}}><b>{hover.year}</b>{SERIES.map(([k,l,c])=><span key={k}><i style={{background:c}}/>{l} <b>{fmt(hover[k])}</b></span>)}</div>}</div></figure>}
