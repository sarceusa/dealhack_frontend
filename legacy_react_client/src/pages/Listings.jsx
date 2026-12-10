import React,{useEffect,useState} from 'react';import {api} from '../lib/api.js';import {Button,Notice,TextField,Count,StatePill,StaleBanner,SaveState,UnsavedBanner} from '../components/UI.jsx';import {useSaver,useUnsavedGuard,useAutosave} from '../lib/save.js';import {CheckCircle2,FileText,Info} from 'lucide-react';import {usePart,StepTabs,Pane,ActionDock,AttentionList,HowTo} from '../components/StepKit.jsx';
const sections=[['businessModel','Business Model'],['sbaFinancing','SBA Financing (where applicable)'],['digitalMarketing','Digital Marketing & Traffic'],['operations','Operations'],['growthOpportunities','Growth Opportunities'],['brokerTakeaways','Broker Takeaways'],['summary','Summary']];
function RelaunchCompare({data}){return <div className="subsection relaunch-compare" data-testid="relaunch-compare"><span className="eyebrow">RELAUNCH #{data.launch}</span><h4>Editorial comparison with the previous launch</h4><p className="muted">Relaunch copy must be materially re-worded (below 60% similar) and use only figures found in the verified sources.</p><table className="mini-table"><thead><tr><th>Item</th><th>Previous launch</th><th>This draft</th><th></th></tr></thead><tbody>{data.rows.map(r=><tr key={r.item}><td>{r.item}</td><td>{r.before||'—'}</td><td>{r.after||'—'}</td><td><StatePill tone={r.ok?"good":"error"}>{r.ok?'OK':'Change'}</StatePill></td></tr>)}</tbody></table>{data.unsupported?.length>0&&<small className="muted">Not found in the verified sources: {data.unsupported.join(', ')}</small>}</div>}
export default function Listings({deal,updateFrom,saveAction,busy,go}){const [l,setL]=useState(()=>({...deal.listings,overview:{...deal.listings.overview}})),[problems,setProblems]=useState(deal.listings.issues||[]);const change=(key,v)=>setL(x=>({...x,[key]:v}));const overview=(key,v)=>setL(x=>({...x,overview:{...x.overview,[key]:v}}));useEffect(()=>{setL({...deal.listings,overview:{...deal.listings.overview}});setProblems(deal.listings.issues||[])},[deal.listings.number,deal.listings.status==='approved']);const [autoState,runAuto]=useSaver();const editable=deal.listings.status!=='approved'&&deal.validity?.cim?.state==='current';const sp=v=>String(v||'').replace(/\s+/g,' ').trim();const pick=x=>JSON.stringify({m:String(x.marketplace||'').split('\r\n').join('\n').trim(),o:sections.map(([k])=>String(x.overview?.[k]||'').trim()),w:sp(x.websiteTitle),b:sp(x.bbsTitle)||sp(x.websiteTitle&&deal.listings.bbsTitle),s:sp(x.bbsSubtitle)});const dirty=editable&&pick(l)!==pick(deal.listings);useUnsavedGuard(dirty);useAutosave({dirty,enabled:editable,delay:2000,deps:[l],save:()=>runAuto(async()=>{const result=await api.patch(`/deals/${deal._id}/listings`,l);updateFrom(result);setProblems(result.deal?.listings?.issues||[])})});async function reopen(){if(!window.confirm('Start a new draft from the approved listing? The approved version stays in use until you approve the new one.'))return;await saveAction(async()=>{const r=await api.post(`/deals/${deal._id}/listings/reopen`);updateFrom(r)})}async function save(){const r=await saveAction(async()=>{const result=await api.patch(`/deals/${deal._id}/listings`,l);updateFrom(result);setProblems(result.deal?.listings?.issues||[]);return result});return r}async function approve(){await saveAction(async()=>{try{const r=await api.post(`/deals/${deal._id}/listings/approve`);updateFrom(r);setProblems([])}catch(e){if(e.data?.issues)setProblems(e.data.issues);throw e}})}
 const approved=deal.listings.status==='approved';const cimStale=deal.validity?.cim?.state==='stale';
 const mkt=l.marketplace||'',mktLen=mkt.length,paras=mkt.split(/\n\s*\n/).filter(p=>p.trim()).length;
 const filled=sections.filter(([k])=>String(l.overview?.[k]||'').trim()).length;
 const titleBad=(l.websiteTitle||'').length>140||(l.bbsTitle||'').length>70||(l.bbsSubtitle||'').length>70;
 const [part,setPart]=usePart(['marketplace','overview','titles','versions'],'marketplace');
 const tabs=[
  {key:'marketplace',label:'Marketplace (A)',mark:!mkt.trim()||mktLen>4000?{tone:'bad'}:{tone:'good'}},
  {key:'overview',label:'Company Overview (B)',mark:{tone:filled===sections.length?'good':'muted',text:filled===sections.length?undefined:`${filled}/${sections.length}`}},
  {key:'titles',label:'Titles',mark:titleBad||!(l.websiteTitle||'').trim()?{tone:'bad'}:{tone:'good'}},
  {key:'versions',label:'Versions'}];
 const reasons=[];
 if(cimStale)reasons.push({text:'Approved CIM is out of date',onClick:()=>go(3)});
 if(!mkt.trim())reasons.push({text:'Write the marketplace description',onClick:()=>setPart('marketplace')});
 if(mktLen>4000)reasons.push({text:'Marketplace text over 4,000 characters',onClick:()=>setPart('marketplace')});
 if(titleBad||!(l.websiteTitle||'').trim())reasons.push({text:'Fix the listing titles',onClick:()=>setPart('titles')});
 if(problems.length)reasons.push({text:`${problems.length} listing check${problems.length>1?'s':''} failing`,onClick:()=>setPart('marketplace')});
 const limit=(v,max)=><Count value={(v||'').length} max={max}/>;
 return <div className="stack"><div className="panel form-panel step-panel">
  <div className="panel-heading"><div><span className="eyebrow">STEP 4 · TWO SEPARATE DOCUMENTS</span><h3>Listing content</h3><small>Marketplace listing and brokerage website overview use different writing formats.</small></div><div className="tool-actions"><SaveState state={autoState}/><StatePill tone={approved?'good':'amber'}>{deal.listings.status}</StatePill></div></div>
  <AttentionList><StaleBanner entry={deal.validity?.cim} label="The approved CIM" go={go}/>{!cimStale&&<StaleBanner entry={deal.validity?.listing} label="The approved listing content" go={go}/>}{approved&&<Notice tone="success">Approved version {deal.listings.number}. BBS tier: <b>{deal.listings.tier}</b> ({deal.listings.tierReason}). Editing again starts a new draft version.</Notice>}</AttentionList>
  {deal.descriptor&&<p className="muted descriptor"><b>Anonymous descriptor:</b> {deal.descriptor}</p>}
  <StepTabs tabs={tabs} part={part} onChange={setPart}/>

  <Pane show={part==='marketplace'}><div className="listing-split">
   <div><h4 className="pane-title">Marketplace Content — BizBuySell & third-party websites</h4><TextField label="Marketplace description" rows={16} value={l.marketplace} onChange={v=>change('marketplace',v)} maxLength={4000} wide/></div>
   <aside className="listing-checks"><span className="eyebrow">CHECKS</span>
    <div className={'lc-row '+(mktLen>4000?'bad':mktLen?'ok':'')}><span>Characters</span><b>{mktLen.toLocaleString()} / 4,000</b></div>
    <i className="lc-meter"><b style={{width:`${Math.min(100,mktLen/40)}%`}} className={mktLen>4000?'bad':''}/></i>
    <div className="lc-row"><span>Paragraphs</span><b>{paras}</b></div>
    <ul className="lc-rules"><li>Paragraphs only — no bullets or headings</li><li>No company name, website, owner or identifying product names</li><li>Only figures found in the verified sources</li></ul>
    {problems.length>0&&<div className="lc-issues bad"><b>Fix before approval</b><ul>{problems.map(p=><li key={p}>{p}</li>)}</ul></div>}
    {deal.listings.warnings?.length>0&&<div className="lc-issues warn"><b>Confirm before approval</b><ul>{deal.listings.warnings.map(p=><li key={p}>{p}</li>)}</ul></div>}
    {!problems.length&&!deal.listings.warnings?.length&&mktLen>0&&<div className="lc-issues ok">No issues found at the last save.</div>}
   </aside></div>
   {deal.listings.relaunchCompare&&<details className="relaunch-details" open={deal.listings.relaunchCompare.rows?.some(r=>!r.ok)}><summary>Relaunch comparison with the previous launch</summary><RelaunchCompare data={deal.listings.relaunchCompare}/></details>}
  </Pane>

  <Pane show={part==='overview'}><h4 className="pane-title">Company Overview — brokerage website</h4><p className="muted">Distinct from the marketplace copy; structure follows the provided workflow.</p>
   <div className="overview-grid">{sections.map(([key,label])=><div key={key} className={key==='summary'||key==='brokerTakeaways'?'ov-wide':''}><TextField label={label} value={l.overview?.[key]||''} onChange={v=>overview(key,v)} rows={4} wide/><small className="muted ov-count">{(l.overview?.[key]||'').length} characters</small></div>)}</div></Pane>

  <Pane show={part==='titles'}><h4 className="pane-title">Administrative listing titles</h4>
   <div className="title-fields">
    <TextField label="Website listing title" wide value={l.websiteTitle||''} onChange={v=>change('websiteTitle',v)} hint={<>{limit(l.websiteTitle,140)} characters</>}/>
    <TextField label="BBS main title" value={l.bbsTitle||''} onChange={v=>change('bbsTitle',v)} hint={l.bbsTitle?<>{limit(l.bbsTitle,70)} characters</>:'Leave blank to derive it from the website title'}/>
    <TextField label="BBS subtitle" value={l.bbsSubtitle||''} onChange={v=>change('bbsSubtitle',v)} hint={<>{limit(l.bbsSubtitle,70)} characters</>}/></div></Pane>

  <Pane show={part==='versions'}><ListingVersions deal={deal}/></Pane>

  <ActionDock status={<><StatePill tone={approved?'good':'amber'}>{approved?`Approved v${deal.listings.number}`:`Draft v${deal.listings.number||1}`}</StatePill>{dirty&&<small className="dock-note">Saving automatically…</small>}<SaveState state={autoState}/></>}
   reasons={approved?[]:reasons} ready={approved?'Approved — reopen to edit':'Ready to approve'}>
   {approved?<Button kind="outline" onClick={reopen} loading={busy}>Reopen as new draft</Button>:<Button kind="outline" onClick={save} loading={busy}>Save draft</Button>}
   <Button onClick={approve} loading={busy} disabled={approved}><CheckCircle2 size={16}/> Approve listing content</Button>
  </ActionDock>
  <HowTo>Saving runs the listing checks: 4,000-character limit, paragraphs only, title limits and an anonymity scan for the company name, website and owner. AI listing drafts are not available yet; enter or review the copy manually. Changes save automatically while the draft is open.</HowTo>
 </div></div>
}

// Every saved listing version, newest first; any version opens read-only.
function ListingVersions({deal}){const [rows,setRows]=useState(null),[open,setOpen]=useState(null),[error,setError]=useState('');
 useEffect(()=>{api.get(`/deals/${deal._id}/listings/versions`).then(r=>setRows(r.versions)).catch(e=>setError(e.message))},[deal._id,deal.listings.number,deal.listings.status,deal.updatedAt]);
 const show=n=>api.get(`/deals/${deal._id}/listings/versions/${n}`).then(setOpen).catch(e=>setError(e.message));
 if(error)return <Notice tone="error">{error}</Notice>;if(!rows?.length)return null;
 return <div className="subsection"><h4>Listing versions</h4><table className="mini-table"><thead><tr><th>Version</th><th>Status</th><th>Website title</th><th>Characters</th><th>Approved</th><th></th></tr></thead><tbody>{rows.map(v=><tr key={v.number}><td>v{v.number}</td><td><StatePill tone={v.status==='approved'?'good':'muted'}>{v.status}</StatePill></td><td>{v.websiteTitle||'—'}</td><td>{v.characters.toLocaleString()}</td><td>{v.approvedAt?`${new Date(v.approvedAt).toLocaleDateString()} · ${v.approvedBy||''}`:'—'}</td><td><Button kind="ghost" onClick={()=>show(v.number)}>Open</Button></td></tr>)}</tbody></table>
 {open&&<div className="panel version-view listing-version"><div className="panel-heading"><div className="vv-title"><h4>Version {open.number} · {open.status}</h4><StatePill tone="muted">read-only</StatePill></div><Button kind="outline" onClick={()=>setOpen(null)}>Close</Button></div><div className="vv-titles"><b>{open.websiteTitle||'Untitled listing'}</b><small>{[open.bbsTitle,open.bbsSubtitle].filter(Boolean).join(' · ')}</small></div>{open.marketplace&&<p className="vv-text">{open.marketplace}</p>}<dl className="version-fields">{sections.map(([k,label])=>open.overview?.[k]?<div key={k}><dt>{label}</dt><dd>{open.overview[k]}</dd></div>:null)}</dl></div>}</div>}
