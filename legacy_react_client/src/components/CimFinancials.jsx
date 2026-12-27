import React,{useState} from 'react';
import {ArrowRight,ChartNoAxesColumn,LoaderCircle} from 'lucide-react';
import {Button,Notice} from './UI.jsx';
import BottomBar from './BottomBar.jsx';
import FinancialInput from './FinancialInput.jsx';
import {api,money,uploadFile} from '../lib/api.js';
import {chartData,shortForm,typedFinancials,typedProblem} from '../lib/financialForm.js';

// Step 3 before the first CIM: the financials, settled right here (D112). A file is read and the CIM starts by itself; typed
// figures start it with the button, since only the broker knows when they have finished typing. The button is in the bar at
// the bottom of the screen (D113).
export default function CimFinancials({deal,finance,complete,updateFrom,openFinancials}){
 const [form,setForm]=useState(()=>shortForm()),[busy,setBusy]=useState(''),[error,setError]=useState('');
 const url=`/deals/${deal._id}`,after=complete?'':' The CIM starts once the interview is complete too.';
 const run=async(what,fn)=>{setBusy(what);setError('');try{await fn()}catch(e){setError(e.message)}finally{setBusy('')}};
 const use=async()=>updateFrom(await api.post(`${url}/financials/approve`,{acknowledgeWarnings:true}));
 const upload=list=>list.length&&run('upload',async()=>{const failed=[];
  for(const [i,file] of list.entries()){try{updateFrom({deal:(await uploadFile(`${url}/files`,file,'financial',{more:i<list.length-1?'1':''})).deal})}catch(e){failed.push(`${file.name}: ${e.message}`)}}
  if(failed.length)throw new Error(failed.join(' '))});
 const typed=typedFinancials(form),problem=typedProblem(form);
 const save=()=>problem?setError(problem):run('save',async()=>{updateFrom(await api.patch(`${url}/financials`,typed));if(complete)await use()});
 const head=(title,text)=><header><ChartNoAxesColumn size={17}/><div><b>{title}</b>{text&&<p>{text}</p>}</div></header>;
 let body,main=null;
 if(finance.state==='reading')body=<header><LoaderCircle size={17} className="spinner"/><div><b>Reading {finance.reading.join(', ')}…</b><p>{complete?'The CIM starts by itself when this is done.':'This page updates by itself.'+after}</p></div></header>;
 else if(finance.state==='ready'){const {name,data}=chartData(deal.financials||[],deal.financialReview?.periods),checks=(deal.financialReview?.warnings||[]).length,cur=deal.financialReview?.currency||'USD';
  body=<>{head('The figures for the CIM',complete?'':'They are saved.'+after)}
   <table className="cim-fin-table"><thead><tr><th/>{data.map(d=><th key={d.year}>{d.year}</th>)}</tr></thead><tbody>
    {data.some(d=>d.revenue!=null)&&<tr><th>Revenue</th>{data.map(d=><td key={d.year}>{d.revenue==null?'—':money(d.revenue,cur)}</td>)}</tr>}
    {data.some(d=>d.earned!=null)&&<tr><th>{name}</th>{data.map(d=><td key={d.year}>{d.earned==null?'—':money(d.earned,cur)}</td>)}</tr>}</tbody></table>
   <footer><button type="button" className="plain-link" onClick={openFinancials}>{checks?`${checks} worth checking: look or change`:'Look or change'}</button></footer></>;
  main=complete&&<Button onClick={()=>run('use',use)} loading={busy==='use'}>CREATE CIM WITH THESE FIGURES <ArrowRight size={15}/></Button>}
 else if(finance.state==='blocked'){body=head('One thing to fix in the financials',finance.reasons.join(' '));main=<Button onClick={openFinancials}>Open financials <ArrowRight size={15}/></Button>}
 else {body=<>{head('Add the financials',`One figure for one period is enough.${after}`)}
  {finance.unread?.map(t=><p className="cim-fin-unread" key={t}>{t}</p>)}
  <FinancialInput form={form} onForm={setForm} onFiles={upload} busy={busy==='upload'?'Uploading…':''}/></>;
  main=<Button onClick={save} disabled={!typed||!!busy} loading={busy==='save'}>{complete?<>CREATE CIM WITH THESE FIGURES <ArrowRight size={15}/></>:'Save the figures'}</Button>}
 return <section className="cim-fin" data-testid="cim-financials" data-state={finance.state}>{error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}{body}{main&&<BottomBar label="Financials for the CIM">{main}</BottomBar>}</section>;
}
