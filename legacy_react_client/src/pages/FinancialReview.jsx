import Tabs from '../components/Tabs.jsx';
import React,{useEffect,useState} from 'react';
import {Plus,FileUp,FileText,CheckCircle2,AlertTriangle,X,RotateCcw,Loader2,ArrowRight} from 'lucide-react';
import {maxStep} from '../lib/menus.js';
import {api,uploadFile,downloadFile,money} from '../lib/api.js';
import {useSaver,useUnsavedGuard,useAutosave} from '../lib/save.js';
import {Button,Notice,TextField,StatePill,SaveState,StaleBanner} from '../components/UI.jsx';
import {AttentionList,HowTo} from '../components/StepKit.jsx';

// Financial dashboard (FIN-01 / prototype renderFinancials): two historical years and the TTM where available,
// a status strip, the list of what blocks approval, one compact period table, add-backs with evidence, material
// conflicts, and the newer-business exception. Blank is unknown (never $0); negatives are allowed.
// Three entry rows: Revenue, Gross profit and SDE / EBITDA (stored as sde). Components saved by older versions
// (COGS, net income, ...) stay in the row data and are saved unchanged; they are no longer shown.
const CURRENCIES=['USD','CAD','EUR','GBP','AUD','MXN'];
const FLOW=['Documents Missing','Needs Review','Discrepancies Found','Ready for Approval','Approved'];
const FLOW_STEP={missing:0,documents_missing:0,needs_review:1,discrepancies:2,ready:3,approved:4};
const TTM='TTM';
const NOW=new Date(),THIS_YEAR=NOW.getFullYear();
const LAST_MONTH=(()=>{const d=new Date(NOW.getFullYear(),NOW.getMonth()-1,1);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`})();
const monthName=m=>{const [y,mo]=m.split('-').map(Number);return new Date(y,mo-1,1).toLocaleDateString('en-US',{month:'short',year:'numeric'})};
const TTM_MONTHS=Array.from({length:24},(_,i)=>{const d=new Date(NOW.getFullYear(),NOW.getMonth()-1-i,1);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`});
const YEAR_CHOICES=Array.from({length:16},(_,i)=>THIS_YEAR-i);
const blankRow=year=>({year,ttmEnd:year===TTM?LAST_MONTH:null,revenue:null,cogs:null,sourceFileId:null,grossProfit:null,sde:null,ebitda:null,netIncome:null,interest:null,taxes:null,da:null,ownerComp:null,payroll:null,marketing:null,fulfillment:null,occupancy:null,otherOpex:null,receivables:null,inventory:null,payables:null,sourceNote:'',brokerVerified:false});
const fromReview=r=>({currency:r?.currency||'USD',fxRate:r?.fxRate??'',fxAsOf:r?.fxAsOf||'',fxSource:r?.fxSource||'',newerBusiness:!!r?.newerBusiness,newerBusinessNote:r?.newerBusinessNote||''});
const isTtm=r=>String(r.year).toUpperCase()===TTM;
const periodLabel=r=>isTtm(r)?'TTM':String(r.year||'');
const periodOrder=y=>String(y).toUpperCase()===TTM?1e5:Number(y)||0;
const empty=v=>v==null||v==='';

// A period is stored only once it has a figure. Until then its column lives on the page only, so the prototype's
// default periods (two fiscal years + TTM) are ready to type into and an empty column never disappears on save.
// The optional detail of a period (D91): the CIM draws a detailed P&L, an EBITDA / SDE reconciliation and a working-capital page
// only from what is entered here.
const DETAIL=[['Cost of goods and result',[['cogs','Cost of goods sold'],['netIncome','Net income'],['interest','Interest'],['taxes','Taxes'],['da','Depreciation & amortization'],['ownerComp','Owner compensation']]],
 ['Operating costs (without interest, taxes and depreciation)',[['payroll','Payroll'],['marketing','Marketing'],['fulfillment','Fulfillment & shipping'],['occupancy','Rent & occupancy'],['otherOpex','Other operating costs']]],
 ['Balances at the end of the period',[['receivables','Accounts receivable'],['inventory','Inventory'],['payables','Accounts payable']]]];
const DETAIL_KEYS=DETAIL.flatMap(([,lines])=>lines.map(([k])=>k));
const FIGURES=['revenue','grossProfit','ebitda','sde',...DETAIL_KEYS];
const hasFigure=r=>FIGURES.some(k=>!empty(r[k]));
const sortRows=list=>[...list].sort((a,b)=>periodOrder(a.year)-periodOrder(b.year));
const defaultRows=()=>[THIS_YEAR-2,THIS_YEAR-1,TTM].map(blankRow);
const initialRows=saved=>saved?.length?saved.map(r=>({...r})):defaultRows();
function mergeRows(saved,current){
 const server=(saved||[]).map(r=>({...r}));
 const pending=(current||[]).filter(r=>!hasFigure(r)&&!server.some(x=>periodLabel(x)===periodLabel(r)));
 const all=sortRows([...server,...pending]);
 return all.length?all:defaultRows();
}

// Why the period headers cannot be saved yet (null when every column is valid).
function headerProblem(rows){
 const seen=new Set();
 for(const r of rows){
  if(isTtm(r)){if(!/^\d{4}-\d{2}$/.test(r.ttmEnd||''))return 'Choose the month the TTM ends';}
  else if(!/^\d{4}$/.test(String(r.year||'')))return 'Choose the fiscal year of each column';
  const key=periodLabel(r);if(seen.has(key))return `${key} is entered twice`;seen.add(key);
 }
 return null;
}

export default function FinancialReview({deal,updateFrom,go}){
 const review=deal.financialReview||{},validity=deal.validity||{};
 const [rows,setRows]=useState(()=>initialRows(deal.financials));
 const [addbacks,setAddbacks]=useState(()=>(review.addbacks||[]).map(a=>({...a})));
 const [settings,setSettings]=useState(()=>fromReview(review));
 const [notes,setNotes]=useState({}),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [detail,setDetail]=useState(()=>(deal.financials||[]).some(r=>DETAIL_KEYS.some(k=>r[k]!=null)));
 const [saveState,runSave]=useSaver();
 // A new financial version from the server (save, import, approval) replaces the local edits.
 useEffect(()=>{setRows(cur=>mergeRows(deal.financials,cur));setAddbacks((review.addbacks||[]).map(a=>({...a})));setSettings(fromReview(review))},[review.version,review.updatedAt,review.approvedAt]);
 const files=(deal.files||[]);
 const currency=settings.currency||'USD';
 const period=y=>(review.periods||[]).find(p=>String(p.year)===String(y));
 const setRow=(i,k,v)=>setRows(x=>x.map((r,j)=>j===i?{...r,[k]:v}:r));
 const setAddback=(i,k,v)=>setAddbacks(x=>x.map((a,j)=>j===i?{...a,[k]:v}:a));
 const payload=()=>({financials:rows.filter(hasFigure),addbacks:addbacks.map(a=>({period:a.period,description:a.description,amount:a.amount,appliesTo:a.appliesTo,evidenceFileId:a.evidenceFileId,accepted:!!a.accepted})),...settings});
 const act=async(fn,ok)=>{setError('');setMessage('');try{const r=await runSave(fn);if(r){updateFrom(r);if(ok)setMessage(ok)}}catch(e){setError(e.message)}};
 const problem=headerProblem(rows);
 const save=()=>problem?undefined:act(()=>api.patch(`/deals/${deal._id}/financials`,payload()));
 const [ack,setAck]=useState(false);const periodCount=new Set(rows.map(periodLabel).filter(Boolean)).size;
 const needsAck=!!review.newerBusiness&&periodCount<3;
 const approve=()=>act(()=>api.post(`/deals/${deal._id}/financials/approve`,{acknowledgeNewer:ack}));
 const requireReview=()=>{const reason=window.prompt('Why do these approved financials need another review? (shown in the audit trail)');if(!reason||!reason.trim())return;act(()=>api.post(`/deals/${deal._id}/financials/require-review`,{reason}),'Sent back for review. Approve the new version once it is checked.')};
 const resolve=c=>act(()=>api.post(`/deals/${deal._id}/financials/conflicts/${c._id}/resolve`,{note:notes[c._id]||''}));
 const [uploading,setUploading]=useState(false),[dragging,setDragging]=useState(false);
 const upload=async file=>{if(!file)return;setError('');setUploading(true);try{const r=await uploadFile(`/deals/${deal._id}/files`,file,'financial');updateFrom(r);setMessage(r.notice||'Financial statement uploaded.')}catch(e){setError(e.message)}finally{setUploading(false)}};
 const dirty=JSON.stringify(rows.filter(hasFigure))!==JSON.stringify(deal.financials||[])||JSON.stringify(addbacks.map(({_id,evidenceName,...a})=>a))!==JSON.stringify((review.addbacks||[]).map(({_id,evidenceName,...a})=>a))||JSON.stringify(settings)!==JSON.stringify(fromReview(review));
 // Autosave only while the review is not approved (editing approved figures is a deliberate save that makes the
 // approval stale) and only once every column header is complete, so a half-chosen period is never sent.
 const autosave=!review.approvedAt;useUnsavedGuard(dirty);
 useAutosave({dirty:dirty&&!problem,enabled:autosave,delay:2500,save,deps:[rows,addbacks,settings]});

 const hasTtm=rows.some(isTtm);
 const fiscal=rows.filter(r=>!isTtm(r)).map(r=>Number(r.year)).filter(Boolean);
 const nextYear=()=>{const taken=new Set(fiscal);if(!fiscal.length)return THIS_YEAR-1;const up=Math.max(...fiscal)+1;if(up<THIS_YEAR&&!taken.has(up))return up;let y=Math.min(...fiscal)-1;while(taken.has(y))y--;return y};

 const addYear=()=>setRows(x=>sortRows([...x,blankRow(nextYear())]));
 const addTtm=()=>setRows(x=>[...x,blankRow(TTM)]);

 const finFiles=files.filter(f=>f.category==='financial');
 const periods=rows.map(r=>period(isTtm(r)?TTM:r.year));
 const step=FLOW_STEP[review.status]??0;
 const approved=review.status==='approved'&&!dirty;
 const reasons=review.status==='approved'?[]:(review.reasons?.length?review.reasons:(review.status==='ready'?[]:[review.label||'Enter the financials']));
 const periodOptions=rows.map(periodLabel).filter(Boolean);
 const tone=approved?'good':step===2?'error':step===3?'good':'amber';

 const amount=(i,k,required)=>{const v=rows[i][k];const missing=required(rows[i])&&empty(v);
  return <td key={i} className={missing?'missing':''}><AmountInput value={v} label={`${k} ${periodLabel(rows[i])}`} placeholder={missing?'not entered':'—'} onChange={v=>setRow(i,k,v)}/></td>};
 const calcRow=(label,formula,key)=><tr key={key} className="fin-calc"><th>{label}<small>{formula}</small></th>{periods.map((p,i)=><td key={i}>{p?.[key]==null?<span className="fin-notcalc" title="Not calculated — enter SDE / EBITDA (and save)">Not calculated</span>:money(p[key],currency)}</td>)}</tr>;
 // SDE / EBITDA: shows a legacy EBITDA-only value; typing always writes sde.
 const earnings=i=>{const r=rows[i],p=periods[i];const v=empty(r.sde)?r.ebitda:r.sde;const missing=!empty(r.revenue)&&empty(v)&&p?.calculatedSde==null&&p?.calculatedEbitda==null;
  return <td key={i} className={missing?'missing':''}><AmountInput value={v} label={`SDE / EBITDA ${periodLabel(r)}`} placeholder={missing?'not entered':'—'} onChange={v=>setRow(i,'sde',v)}/></td>};

 return <div className="fin-review">
  <AttentionList><StaleBanner entry={validity.finReview} label="The financial review"/>{error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}{message&&<Notice tone="success" onClose={()=>setMessage('')}>{message}</Notice>}</AttentionList>

  <section className="fin-reviewbar">
   <div className="fin-reviewbar-top">
    <div className="fin-reviewbar-status"><StatePill tone={tone}>{review.label||'Not started'}</StatePill>{review.version?<small className="muted">v{review.version}{review.approvedVersion&&review.approvedVersion!==review.version?` · last approved v${review.approvedVersion}`:''}</small>:null}<SaveState state={saveState}/></div>
    <ol className="fin-flow" aria-label="Financial review status">{FLOW.map((label,i)=><li key={label} className={i<step||approved&&i===4?'done':i===step?'current':''}>{label}</li>)}</ol>
    <div className="fin-reviewbar-actions">
     {needsAck&&review.status==='ready'&&<label className="checkbox-row"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/> Approve as a newer business</label>}
     {!autosave&&dirty&&<Button kind="outline" onClick={save} loading={saveState.status==='saving'} disabled={!!problem}>Save changes</Button>}
     {review.status==='approved'?<Button kind="outline" onClick={requireReview}><RotateCcw size={15}/> Require re-review</Button>
      :review.status==='ready'&&<Button kind="approve" onClick={approve} disabled={dirty||(needsAck&&!ack)}><CheckCircle2 size={16}/> Approve financial review</Button>}
    </div>
   </div>
  </section>

  {approved?<div className="fin-ok"><CheckCircle2 size={18}/><span>Financial information is complete and approved for CIM production.</span>{go&&maxStep(deal)>=3&&<Button kind="outline" onClick={()=>go(3)}>Go to step 3 · Review & approve CIM <ArrowRight size={15}/></Button>}</div>
   :reasons.length>0&&<div className="fin-blockers"><b><AlertTriangle size={15}/> Financial items blocking CIM production</b><ul>{reasons.map((r,i)=><li key={i}>{r}</li>)}</ul></div>}

  <div className="fin-body"><div className="fin-layout">
   <div className="fin-main">
     <Tabs tabs={[{key:'periods',label:'Period figures',content:<>
    <section className="fin-panel">
     <div className="fin-panel-head"><div><h4>Period figures</h4><small className="muted">Blank = not entered, never $0. Negatives: -25000 or (25,000).</small></div>
      <div className="fin-head-tools"><Button kind="outline" onClick={addYear}><Plus size={14}/> Year</Button><Button kind="outline" onClick={addTtm} disabled={hasTtm} title={hasTtm?'Only one TTM period':'Trailing twelve months'}><Plus size={14}/> TTM</Button></div></div>

     <>
      {problem&&<p className="fin-problem"><AlertTriangle size={14}/> {problem} — not saved yet.</p>}
      {rows.some(r=>String(r.sourceNote||'').startsWith('Sample extraction'))&&<p className="fin-problem"><AlertTriangle size={14}/> Sample figures (fictional) from an old test button — replace them with the statement's figures; they cannot be approved.</p>}
      <div className="fin-grid-wrap"><table className="fin-grid" style={{minWidth:(innerWidth<620?110:180)+rows.length*120}}>
       <thead><tr><th>Line item</th>{rows.map((r,i)=><th key={r._id||i}><div className="fin-period">
        {isTtm(r)?<select value={r.ttmEnd||''} onChange={e=>setRow(i,'ttmEnd',e.target.value||null)} aria-label="TTM ending month"><option value="">TTM · month…</option>{[...new Set([...(r.ttmEnd&&!TTM_MONTHS.includes(r.ttmEnd)?[r.ttmEnd]:[]),...TTM_MONTHS])].map(m=><option key={m} value={m}>TTM · {monthName(m)}</option>)}</select>
         :<select value={r.year||''} onChange={e=>setRows(x=>sortRows(x.map((row,j)=>j===i?{...row,year:Number(e.target.value)||''}:row)))} aria-label="Fiscal year"><option value="">Year…</option>{[...new Set([...(r.year&&!YEAR_CHOICES.includes(Number(r.year))?[Number(r.year)]:[]),...YEAR_CHOICES])].map(y=><option key={y} value={y} disabled={y!==Number(r.year)&&fiscal.includes(y)}>FY {y}</option>)}</select>}
        <button type="button" className="fin-del" title="Remove this period" aria-label={`Remove ${periodLabel(r)||'period'}`} onClick={()=>setRows(x=>x.filter((_,j)=>j!==i))}><X size={13}/></button></div></th>)}</tr></thead>
       <tbody>
        <tr><th>Revenue</th>{rows.map((_,i)=>amount(i,'revenue',()=>true))}</tr>
        <tr><th>Gross profit</th>{rows.map((_,i)=>amount(i,'grossProfit',()=>false))}</tr>
        <tr><th>SDE / EBITDA</th>{rows.map((_,i)=>earnings(i))}</tr>
        <tr className="fin-more"><th colSpan={rows.length+1}><button type="button" className="plain-link" aria-expanded={detail} onClick={()=>setDetail(d=>!d)}>{detail?'Hide':'Show'} detailed P&L and balances (optional)</button><small>For a detailed P&L, an EBITDA / SDE reconciliation and a working-capital page in the CIM.</small></th></tr>
        {detail&&DETAIL.map(([heading,lines])=><React.Fragment key={heading}><tr className="fin-sub"><th colSpan={rows.length+1}>{heading}</th></tr>{lines.map(([k,label])=><tr key={k}><th>{label}</th>{rows.map((_,i)=>amount(i,k,()=>false))}</tr>)}</React.Fragment>)}
        <tr className="fin-src"><th>Source document</th>{rows.map((r,i)=><td key={i}>
         <select value={r.sourceFileId||''} onChange={e=>setRow(i,'sourceFileId',e.target.value||null)} aria-label="Source statement"><option value="">— select —</option>{finFiles.map(f=><option key={f._id} value={f._id}>{f.name}</option>)}</select>
         <input className={empty((r.sourceNote||'').trim())?'missing':''} value={r.sourceNote||''} onChange={e=>setRow(i,'sourceNote',e.target.value)} placeholder="Page / note" aria-label="Page or note"/>
         <label className={'fin-check'+(r.brokerVerified?' on':'')}><input type="checkbox" checked={!!r.brokerVerified} onChange={e=>setRow(i,'brokerVerified',e.target.checked)}/> Verified</label></td>)}</tr>
        {calcRow('Adjusted SDE / EBITDA','SDE / EBITDA + approved add-backs','adjustedSde')}
       </tbody></table></div>
     </>
    </section>
     </>},
      {key:'settings',label:`Currency & periods${currency!=='USD'?` (${currency})`:''}`,content:<section className="fin-panel">
     <div className="fin-panel-head"><div><h4>Currency & periods</h4><small className="muted">The statements' currency (converted to USD for the CIM) and why fewer than three periods are available.</small></div></div>
     <div className="fin-settings">
      <label className="fin-currency"><span>Statement currency</span><select value={currency} onChange={e=>setSettings(s=>({...s,currency:e.target.value}))}>{CURRENCIES.map(c=><option key={c}>{c}</option>)}</select></label>
      <label className="checkbox-row"><input type="checkbox" checked={settings.newerBusiness} onChange={e=>setSettings(s=>({...s,newerBusiness:e.target.checked}))}/> Newer business — fewer than three periods are available</label>
     </div>
     {currency!=='USD'&&<div className="fx-grid"><TextField label={`USD per 1 ${currency}`} type="number" value={settings.fxRate} onChange={v=>setSettings(s=>({...s,fxRate:v}))} required/><TextField label="Rate as of" type="date" value={settings.fxAsOf} onChange={v=>setSettings(s=>({...s,fxAsOf:v}))} required/><TextField label="Rate source" value={settings.fxSource} onChange={v=>setSettings(s=>({...s,fxSource:v}))} placeholder="e.g. Bank of Canada daily rate" required/></div>}
     {settings.newerBusiness&&<TextField label="Why fewer periods are available" rows={2} value={settings.newerBusinessNote} onChange={v=>setSettings(s=>({...s,newerBusinessNote:v}))} required/>}
    </section>},
      {key:'addbacks',label:`Add-backs & adjustments (${addbacks.length})`,content:<>
    <section className="fin-panel">
     <div className="fin-panel-head"><div><h4>Add-backs & adjustments</h4><small className="muted">Approved items with evidence flow into SDE / EBITDA.</small></div>
      <Button kind="outline" disabled={!rows.some(hasFigure)} onClick={()=>setAddbacks(x=>[...x,{period:periodOptions[periodOptions.length-1]||'',description:'',amount:'',appliesTo:'sde',evidenceFileId:'',accepted:false}])}><Plus size={14}/> Add</Button></div>
     {!addbacks.length?<p className="muted fin-note">No adjustments recorded.</p>
     :<div className="fin-grid-wrap"><table className="mini-table fin-addbacks"><thead><tr><th>Description</th><th>Period</th><th>Amount</th><th>Affects</th><th>Evidence</th><th>Approved</th><th/></tr></thead><tbody>{addbacks.map((a,i)=><tr key={a._id||i}>
      <td><input value={a.description||''} onChange={e=>setAddback(i,'description',e.target.value)} placeholder="Owner health insurance"/></td>
      <td><select value={a.period||''} onChange={e=>setAddback(i,'period',e.target.value)}><option value="">Period…</option>{periodOptions.map(y=><option key={y} value={y}>{y}</option>)}</select></td>
      <td><AmountInput value={a.amount} label="Add-back amount" onChange={v=>setAddback(i,'amount',v??'')}/></td>
      <td><select value={a.appliesTo||'sde'} onChange={e=>setAddback(i,'appliesTo',e.target.value)}><option value="sde">SDE only</option><option value="ebitda">EBITDA</option><option value="both">Both</option></select></td>
      <td><select value={a.evidenceFileId||''} onChange={e=>setAddback(i,'evidenceFileId',e.target.value)}><option value="">Document…</option>{files.map(f=><option key={f._id} value={f._id}>{f.name}</option>)}</select></td>
      <td><input type="checkbox" checked={!!a.accepted} onChange={e=>setAddback(i,'accepted',e.target.checked)} aria-label="Approved"/></td>
      <td><button className="fin-del" aria-label="Remove add-back" onClick={()=>setAddbacks(x=>x.filter((_,j)=>j!==i))}><X size={13}/></button></td></tr>)}</tbody></table></div>}
    </section>
     </>},
      (review.conflicts||[]).length>0&&{key:'conflicts',label:`Conflicting values (${review.conflicts.length})`,content:<>
    <section className="fin-panel">
     <div className="fin-panel-head"><div><h4>Conflicting values</h4><small className="muted">Differences over $1,000 and 1% must be resolved — never silently.</small></div></div>
     {review.conflicts.map(c=><div key={c._id} className={'conflict-row '+(c.resolved?'resolved':'')}><b>{c.year} {c.metric}</b>: reported {money(c.reported,currency)} vs calculated {money(c.calculated,currency)} {c.resolved?<StatePill tone="good">Resolved</StatePill>:<StatePill tone="error">Open</StatePill>}
      {c.resolved?<p className="muted" style={{margin:'6px 0 0'}}>{c.note}</p>:<div className="tool-actions"><input value={notes[c._id]||''} onChange={e=>setNotes(n=>({...n,[c._id]:e.target.value}))} placeholder="Which figure is correct, and why"/><Button kind="outline" onClick={()=>resolve(c)} disabled={(notes[c._id]||'').trim().length<5||dirty}>Resolve</Button></div>}</div>)}
    </section>
     </>}]}/>
   </div>

   <aside className="fin-side">
    <section className="fin-panel">
     <div className="fin-panel-head"><h4>Financial documents</h4></div>
     {finFiles.length?<ul className="fin-docs">{finFiles.map(f=><li key={f._id}><button type="button" onClick={()=>downloadFile(`/deals/${deal._id}/files/${f._id}`,f.name)} title={`Download ${f.name}`}><FileText size={14}/><span>{f.name}</span></button></li>)}</ul>:<p className="muted fin-note">No financial statements uploaded yet.</p>}
     <label className={'fin-drop'+(dragging?' over':'')+(uploading?' busy':'')} onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);upload(e.dataTransfer.files?.[0])}}>
      <input type="file" hidden accept=".pdf,.xlsx,.xls,.csv,.docx" disabled={uploading} onChange={e=>{const f=e.target.files?.[0];e.target.value='';upload(f)}}/>
      {uploading?<Loader2 size={18} className="spinner"/>:<FileUp size={18}/>}<b>{uploading?'Uploading…':'Upload statement'}</b><small>P&L, workbook or tax return (PDF, XLSX, CSV)</small></label>
    </section>
    <FinancialChart rows={rows} periods={review.periods||[]} currency={currency}/>
   </aside>
  </div></div>
  <HowTo>Upload the statements, check each period against them and tick <b>Verified</b>. Changes save automatically until the review is approved. Any later change makes the approval, and every CIM built from it, out of date.</HowTo>
 </div>
}

// Amount cell: shows 1,800,000 when not editing; sends the plain number string (the server also accepts commas
// and (negatives)). Blank stays blank, meaning unknown.
function AmountInput({value,onChange,label,placeholder='—'}){
 const [focus,setFocus]=useState(false);
 const raw=value==null?'':String(value);
 const n=Number(raw.replace(/,/g,''));
 const shown=!focus&&raw!==''&&Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:2}):raw;
 return <input className="fin-num" type="text" inputMode="decimal" aria-label={label} value={shown} placeholder={placeholder}
  onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)} onChange={e=>{const v=e.target.value.replace(/[^\d.,()\-]/g,'');onChange(v===''?null:v)}}/>;
}

// Revenue and SDE per period: grouped bars on one dollar axis (both are amounts in the same currency, so no second
// scale). Fiscal years first, the TTM last. SDE is the adjusted SDE when it can be calculated, else the reported SDE.
// Values show on hover; the period table is the table view. Colors: validated categorical slots 1 and 2.
const SERIES=[['revenue','Revenue','#257de0'],['sde','SDE','#f47230']];
function niceMax(v){if(v<=0)return 1;const p=10**Math.floor(Math.log10(v));return Math.ceil(v/p/(v/p>5?2:1))*p*(v/p>5?2:1)}
function FinancialChart({rows,periods,currency}){const [hover,setHover]=useState(null);
 const num=v=>v==null||v===''?null:Number(String(v).replace(/,/g,''));
 const data=[...rows].filter(r=>r.year).sort((a,b)=>periodOrder(a.year)-periodOrder(b.year)).map(r=>{const p=periods.find(x=>String(x.year)===String(r.year));return {year:isTtm(r)?'TTM':String(r.year),revenue:num(r.revenue),sde:p?.adjustedSde??num(r.sde)}}).filter(d=>Number.isFinite(d.revenue??0)&&Number.isFinite(d.sde??0));
 if(data.length<1||data.every(d=>d.revenue==null&&d.sde==null))return null;
 const W=300,H=200,L=44,B=24,T=10,plotW=W-L-8,plotH=H-B-T;const max=niceMax(Math.max(...data.flatMap(d=>[d.revenue||0,d.sde||0])));
 const min=Math.min(0,...data.flatMap(d=>[d.revenue??0,d.sde??0]));const span=max-min;const y=v=>T+plotH*(max-v)/span;const zero=y(0);
 const group=plotW/data.length,bar=Math.max(6,Math.min(26,(group-14)/2));const ticks=[0,.5,1].map(t=>min+span*t);
 const fmt=v=>v==null?'—':money(v,currency);const short=v=>Math.abs(v)>=1e6?`${(v/1e6).toFixed(1)}M`:Math.abs(v)>=1e3?`${Math.round(v/1e3)}k`:String(Math.round(v));
 return <figure className="fin-chart fin-panel"><figcaption><b>Revenue & SDE</b><span className="fin-legend">{SERIES.map(([k,l,c])=><span key={k}><i style={{background:c}}/>{l}</span>)}</span></figcaption>
  <div className="fin-chart-wrap"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Revenue and SDE by period: ${data.map(d=>`${d.year} revenue ${fmt(d.revenue)}, SDE ${fmt(d.sde)}`).join('; ')}`}>
   {ticks.map((t,i)=><g key={i}><line x1={L} x2={W-8} y1={y(t)} y2={y(t)} stroke="#e8eef2" strokeWidth="1"/><text x={L-6} y={y(t)+4} textAnchor="end" className="fin-axis">{short(t)}</text></g>)}
   <line x1={L} x2={W-8} y1={zero} y2={zero} stroke="#b7c4cd" strokeWidth="1"/>
   {data.map((d,i)=>{const cx=L+group*i+group/2;return <g key={d.year}>
    {SERIES.map(([k,l,c],s)=>{const v=d[k];if(v==null)return null;const x=cx-bar-1+s*(bar+2),top=Math.min(y(v),zero),h=Math.max(1,Math.abs(y(v)-zero)),r=Math.min(4,h/2),up=v>=0;
     const path=up?`M${x},${top+h} V${top+r} Q${x},${top} ${x+r},${top} H${x+bar-r} Q${x+bar},${top} ${x+bar},${top+r} V${top+h} Z`:`M${x},${top} V${top+h-r} Q${x},${top+h} ${x+r},${top+h} H${x+bar-r} Q${x+bar},${top+h} ${x+bar},${top+h-r} V${top} Z`;
     return <path key={k} d={path} fill={c} opacity={hover&&hover.year!==d.year?0.45:1}/>})}
    <rect x={cx-group/2} y={T} width={group} height={plotH} fill="transparent" onMouseEnter={()=>setHover({...d,x:cx})} onMouseLeave={()=>setHover(null)}/>
    <text x={cx} y={H-7} textAnchor="middle" className="fin-axis">{d.year}</text></g>})}
  </svg>{hover&&<div className="fin-tip" style={{left:`${hover.x/W*100}%`}}><b>{hover.year}</b>{SERIES.map(([k,l,c])=><span key={k}><i style={{background:c}}/>{l} <b>{fmt(hover[k])}</b></span>)}</div>}</div></figure>}
