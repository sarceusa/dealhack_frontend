import React,{useEffect,useState} from 'react';
import {api} from '../lib/api.js';
import {SectionHead,Notice,Loading,Empty,StatePill,Button} from '../components/UI.jsx';
import {Search,BookOpen,ChevronLeft,ChevronRight,X,FileText} from 'lucide-react';

export default function ListingExamples(){
  const [examples,setExamples]=useState([]),[total,setTotal]=useState(null),[page,setPage]=useState(1);
  const [term,setTerm]=useState(''),[search,setSearch]=useState(''),[tier,setTier]=useState('');
  const [selected,setSelected]=useState(null),[details,setDetails]=useState(null),[error,setError]=useState('');
  const [busy,setBusy]=useState(false);const limit=12;
  useEffect(()=>{
    let ignore=false;
    setBusy(true);setError('');
    const qs=new URLSearchParams({page:String(page),limit:String(limit)});
    if(search)qs.set('q',search);if(tier)qs.set('tier',tier);
    api.get('/listing-references?'+qs.toString()).then(data=>{
      if(ignore)return;
      setExamples(data.examples||[]);setTotal(data.total);
    }).catch(err=>{if(!ignore)setError(err.message)}).finally(()=>{if(!ignore)setBusy(false)});
    return()=>{ignore=true};
  },[page,search,tier]);
  useEffect(()=>{
    if(!selected){setDetails(null);return;}
    let ignore=false;setDetails(null);
    api.get('/listing-references/'+encodeURIComponent(selected)).then(data=>{
      if(!ignore)setDetails(data.example)
    }).catch(err=>{if(!ignore)setError(err.message)});
    return()=>{ignore=true};
  },[selected]);
  const maxPage=Math.max(1,Math.ceil((total||0)/limit));
  return <>
    <SectionHead kicker="CLIENT REFERENCE LIBRARY" title="Listing Info examples" subtitle="Fifty imported Word examples for testing title rules, launch instructions, and representation wording. These are references — not live deal records."/>
    <Notice tone="info">Original wording is preserved. Dates are unconfirmed, some titles exceed current limits, and duplicate source examples remain separate for testing. No listing can be published from this library.</Notice>
    <section className="panel form-panel">
      <form className="reference-filters" onSubmit={e=>{e.preventDefault();setPage(1);setSearch(term.trim());setSelected(null)}}>
        <label className="reference-search"><Search size={17}/><input value={term} onChange={e=>setTerm(e.target.value)} placeholder="Search title, company or representation" aria-label="Search reference examples" maxLength={80}/></label>
        <select aria-label="Filter BBS tier" value={tier} onChange={e=>{setTier(e.target.value);setPage(1);setSelected(null)}}>
          <option value="">All BBS tiers</option><option value="Showcase">Showcase</option><option value="Diamond">Diamond</option>
        </select>
        <Button type="submit"><Search size={15}/> Search</Button>
      </form>
      {error&&<Notice tone="error">{error}</Notice>}
      <div className="reference-topline"><span>{total===null?'Loading':`${total} reference example${total===1?'':'s'}`}</span><span>Read-only test fixtures</span></div>
      {busy?<Loading/>:examples.length===0?<Empty title="No examples found" body="Try clearing the search or import the test fixtures into PostgreSQL."/>:<div className="reference-list">
        {examples.map(x=><button key={x.referenceId} className={'reference-row '+(x.referenceId===selected?'selected':'')} onClick={()=>setSelected(x.referenceId)}>
          <span className="reference-num">{String(x.exampleNumber).padStart(2,'0')}</span>
          <span className="reference-row-main"><strong>{x.emailSubject}</strong><small>{x.titles?.website||'No title in source'}</small></span>
          <span className="reference-tags"><StatePill tone={x.bbs?.tierFromSource==='Diamond'?'amber':'muted'}>{x.bbs?.tierFromSource||'—'}</StatePill><small>{x.validationFlags?.length||0} flag(s)</small></span>
        </button>)}
      </div>}
      <div className="reference-pagination"><button className="btn outline" disabled={page<=1||busy} onClick={()=>setPage(page-1)}><ChevronLeft size={15}/> Previous</button><small>Page {page} of {maxPage}</small><button className="btn outline" disabled={page>=maxPage||busy} onClick={()=>setPage(page+1)}>Next <ChevronRight size={15}/></button></div>
    </section>
    {selected&&<section className="panel form-panel reference-detail">
      <div className="reference-detail-head"><div><span className="eyebrow">REFERENCE {selected}</span><h2>{details?.emailSubject||'Loading example...'}</h2></div><button className="btn outline" onClick={()=>setSelected(null)}><X size={15}/> Close</button></div>
      {!details?<Loading/>:<>
        <div className="reference-meta"><span><b>Original document:</b> {details.sourceFile}</span><span><b>BBS tier:</b> {details.bbs?.tierFromSource}</span><span><b>Relaunch:</b> {details.isRelaunch?'Yes':'No'}</span></div>
        <div className="reference-fields">
          {[
            ['Publication approval',details.publication?.approvalRaw],
            ['BBS listing instruction',details.bbs?.tierInstructionRaw],
            ['Renewal instruction',details.bbs?.renewalInstructionRaw],
            ['Email blast instruction',details.blast?.instructionsRaw],
            [`Website title · ${details.titles?.websiteCharacterCount||0}/140`,details.titles?.website],
            [`BBS title · ${details.titles?.bbsCharacterCount||0}/70`,details.titles?.bbs],
            [`BBS subtitle · ${details.titles?.subtitleCharacterCount||0}/70`,details.titles?.subtitle],
            ['Website description instruction',details.descriptionInstructions?.websiteRaw],
            ['Other-sites description instruction',details.descriptionInstructions?.otherSitesRaw],
            ['Representation', [details.representation?.introRaw,details.representation?.brokerageRaw,details.representation?.brokerDescriptionRaw].filter(Boolean).join('\n')]
          ].map(([label,value])=><div key={label}><b>{label}</b><p>{value||'Not provided'}</p></div>)}
        </div>
        <h3>Source validation flags</h3>
        {!details.validationFlags?.length?<Notice tone="success">No flagged issues in extracted fields.</Notice>:<div className="reference-flags">{details.validationFlags.map((f,i)=><div key={i}><StatePill tone={f.severity==='warning'?'amber':'muted'}>{f.code}</StatePill><p>{f.detail}</p></div>)}</div>}
        <p className="reference-source">Original file SHA-256: <code>{details.sourceSha256}</code>. Fields are copied from the supplied examples; publication and calendar actions are disabled.</p>
      </>}
    </section>}
  </>
}
