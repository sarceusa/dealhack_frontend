import React,{useEffect,useRef,useState} from 'react';import Modal from '../components/Modal.jsx';import {api} from '../lib/api.js';import {Button,Notice,TextField,Count,StatePill,StaleBanner,SaveState,UnsavedBanner} from '../components/UI.jsx';import {useSaver,useUnsavedGuard,useAutosave} from '../lib/save.js';import {CheckCircle2,FileText,Info,Sparkles,LoaderCircle,CircleAlert,RefreshCcw,ListChecks,Type,ArrowRight} from 'lucide-react';import {usePart,StepTabs,Pane,ActionDock,AttentionList,HowTo,StepTrack,StepAlert} from '../components/StepKit.jsx';
import {DEFAULT_SECTIONS,listingSections,writerNotice,generateLabel,editTargets,editSource,applyPreview,writerToast} from '../lib/listingWriter.js';
const KEYS=DEFAULT_SECTIONS.map(s=>s.key);
const sectionLabel=s=>s.key==='intro'?'Intro (opening paragraph, no heading)':s.key==='sbaFinancing'?'SBA Financing (where applicable)':s.label;
// The "Ask AI to change" card at the top of the right rail (as the interview editor's AI): the AI's version of one part,
// checked by the server, previewed; Apply puts it in the editor (which autosaves) and says so in a notification.
function AskAi({deal,l,setL,sections,disabled,notify}){const [target,setTarget]=useState('marketplace'),[instruction,setInstruction]=useState(''),[result,setResult]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(false);
 const targets=editTargets(sections);
 async function ask(){setError('');setResult(null);setLoading(true);try{setResult(await api.post(`/deals/${deal._id}/listings/ai-edit`,{target,instruction,text:editSource(l,target)}))}catch(e){setError(e.message)}finally{setLoading(false)}}
 function apply(){setL(x=>applyPreview(x,result.target,result.preview));setResult(null);setInstruction('');notify({tone:'success',text:'Change applied to the draft. It saves automatically.'})}
 const shown=result&&(result.target==='titles'?['websiteTitle','bbsTitle','bbsSubtitle'].map(k=>result.preview[k]).filter(Boolean).join('\n'):Object.values(result.preview)[0]);
 return <section className="rail-card ai-box ai-rail" data-testid="listing-ai-box"><h4><Sparkles size={15}/> Ask AI to change</h4>
  <div className="ai-box-form"><label className="field"><span>Part to change</span><select value={target} onChange={e=>{setTarget(e.target.value);setResult(null)}} disabled={disabled}>{targets.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
   <TextField label="What should change?" rows={3} wide value={instruction} onChange={setInstruction} maxLength={500} disabled={disabled} placeholder="For example: shorten the second paragraph, or lead with the repeat customers"/>
   <div className="ai-box-actions"><Button kind="outline" onClick={ask} loading={loading} disabled={disabled||!instruction.trim()}><Sparkles size={14}/> Preview change</Button></div></div>
  {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
  {result&&<div className="ai-box-preview" role="status"><span className="eyebrow">PREVIEW · {targets.find(t=>t.value===result.target)?.label}</span><p className="vv-text">{shown}</p>
   {result.warnings?.length>0&&<div className="lc-issues warn"><b>Check after applying</b><ul>{result.warnings.map(w=><li key={w}>{w}</li>)}</ul></div>}
   <div className="ai-box-actions"><Button onClick={apply}>Apply to the draft</Button><Button kind="ghost" onClick={()=>setResult(null)}>Discard</Button></div></div>}
 </section>}
function RelaunchCompare({data}){return <div className="subsection relaunch-compare" data-testid="relaunch-compare"><span className="eyebrow">RELAUNCH #{data.launch}</span><h4>Editorial comparison with the previous launch</h4><p className="muted">Relaunch copy must be materially re-worded (below 60% similar) and use only figures found in the verified sources.</p><table className="mini-table"><thead><tr><th>Item</th><th>Previous launch</th><th>This draft</th><th></th></tr></thead><tbody>{data.rows.map(r=><tr key={r.item}><td>{r.item}</td><td>{r.before||'—'}</td><td>{r.after||'—'}</td><td><StatePill tone={r.ok?"good":"error"}>{r.ok?'OK':'Change'}</StatePill></td></tr>)}</tbody></table>{data.unsupported?.length>0&&<small className="muted">Not found in the verified sources: {data.unsupported.join(', ')}</small>}</div>}
export default function Listings({deal,updateFrom,saveAction,busy,go}){const [l,setL]=useState(()=>({...deal.listings,overview:{...deal.listings.overview}})),[problems,setProblems]=useState(deal.listings.issues||[]);const change=(key,v)=>setL(x=>({...x,[key]:v}));const overview=(key,v)=>setL(x=>({...x,overview:{...x.overview,[key]:v}}));useEffect(()=>{setL({...deal.listings,overview:{...deal.listings.overview}});setProblems(deal.listings.issues||[])},[deal.listings.number,deal.listings.status==='approved',deal.listings.writer?.finishedAt]);const [autoState,runAuto]=useSaver();const writer=deal.listings.writer||{},writing=['queued','running'].includes(writer.state),sections=listingSections(deal.listings);
 const [toast,setToast]=useState(null),lastState=useRef(writer.state);useEffect(()=>{const t=writerToast(lastState.current,writer);lastState.current=writer.state;if(t)setToast(t)},[writer.state]);
 useEffect(()=>{if(!writing)return;const t=setInterval(()=>{api.get(`/deals/${deal._id}`).then(r=>updateFrom({deal:r.deal})).catch(()=>{})},4000);return()=>clearInterval(t)},[deal._id,writing]);
 const editable=deal.listings.status!=='approved'&&deal.validity?.cim?.state==='current'&&!writing;const sp=v=>String(v||'').replace(/\s+/g,' ').trim();const pick=x=>JSON.stringify({m:String(x.marketplace||'').split('\r\n').join('\n').trim(),o:KEYS.map(k=>String(x.overview?.[k]||'').trim()),w:sp(x.websiteTitle),b:sp(x.bbsTitle)||sp(x.websiteTitle&&deal.listings.bbsTitle),s:sp(x.bbsSubtitle)});const dirty=editable&&pick(l)!==pick(deal.listings);useUnsavedGuard(dirty);useAutosave({dirty,enabled:editable,delay:2000,deps:[l],save:()=>runAuto(async()=>{const result=await api.patch(`/deals/${deal._id}/listings`,l);updateFrom(result);setProblems(result.deal?.listings?.issues||[])})});async function reopen(){if(!window.confirm('Start a new draft from the approved listing? The approved version stays in use until you approve the new one.'))return;await saveAction(async()=>{const r=await api.post(`/deals/${deal._id}/listings/reopen`);updateFrom(r)})}async function save(){const r=await saveAction(async()=>{const result=await api.patch(`/deals/${deal._id}/listings`,l);updateFrom(result);setProblems(result.deal?.listings?.issues||[]);if(!result.notice)setToast({tone:'success',text:'Draft saved.'});return result});return r}async function generate(){await saveAction(async()=>{if(dirty){const saved=await api.patch(`/deals/${deal._id}/listings`,l);updateFrom(saved)}const url=`/deals/${deal._id}/listings/generate`;try{updateFrom(await api.post(url,{}))}catch(e){if(!e.data?.confirm)throw e;if(!window.confirm(e.message))return;updateFrom(await api.post(url,{replace:true}))}})}
 async function approve(){await saveAction(async()=>{try{if(dirty){const saved=await api.patch(`/deals/${deal._id}/listings`,l);updateFrom(saved)}const r=await api.post(`/deals/${deal._id}/listings/approve`);updateFrom(r);setProblems([])}catch(e){if(e.data?.issues)setProblems(e.data.issues);throw e}})}
 const approved=deal.listings.status==='approved';const cimStale=deal.validity?.cim?.state==='stale';
 const mkt=l.marketplace||'',mktLen=mkt.length,paras=mkt.split(/\n\s*\n/).filter(p=>p.trim()).length;
 const required=sections.filter(s=>s.required),filled=required.filter(s=>String(l.overview?.[s.key]||'').trim()).length;
 const notice=writerNotice(writer,{aiDraft:deal.listings.aiDraft&&!dirty}),canGenerate=!approved&&deal.validity?.cim?.state==='current'&&!writing;
 const titleBad=(l.websiteTitle||'').length>140||(l.bbsTitle||'').length>70||(l.bbsSubtitle||'').length>70;
 const [part,setPart]=usePart(['marketplace','overview','titles','versions'],'marketplace'),[comparing,setComparing]=useState(false);
 const tabs=[
  {key:'marketplace',label:'Marketplace (A)',mark:!mkt.trim()||mktLen>4000?{tone:'bad'}:{tone:'good'}},
  {key:'overview',label:'Company Overview (B)',mark:{tone:filled===required.length?'good':'muted',text:filled===required.length?undefined:`${filled}/${required.length}`}},
  {key:'titles',label:'Titles',mark:titleBad||!(l.websiteTitle||'').trim()?{tone:'bad'}:{tone:'good'}},
  {key:'versions',label:'Versions'}];
 const reasons=[];
 if(cimStale)reasons.push({text:'Approved CIM is out of date',onClick:()=>go(3)});
 if(!mkt.trim())reasons.push({text:'Write the marketplace description',onClick:()=>setPart('marketplace')});
 if(mktLen>4000)reasons.push({text:'Marketplace text over 4,000 characters',onClick:()=>setPart('marketplace')});
 if(titleBad||!(l.websiteTitle||'').trim())reasons.push({text:'Fix the listing titles',onClick:()=>setPart('titles')});
 if(problems.length)reasons.push({text:`${problems.length} listing check${problems.length>1?'s':''} failing`,onClick:()=>setPart('marketplace')});
 const limit=(v,max)=><Count value={(v||'').length} max={max}/>;
 // Concept 09: the step bar (title, version, actions), the tabs, then the document and the rail (progress, checks, titles).
 const cimOk=deal.cim?.status==='approved'&&!cimStale,drafted=!!deal.listings.number&&!writing;
 const track=[{label:'CIM approved',state:cimStale?'bad':cimOk?'done':'current'},
  {label:'AI draft',state:writing?'current':['blocked','failed'].includes(writer.state)?'bad':drafted||approved?'done':cimOk?'current':'todo'},
  {label:'Your review',state:approved?'done':drafted?'current':'todo'},{label:'Approved',state:approved?'done':'todo'}];
 const titleRows=[['Website',l.websiteTitle,140],['BBS title',l.bbsTitle,70],['BBS subtitle',l.bbsSubtitle,70]];
 // A finished AI draft is a status, shown as a chip beside the version; only work in progress or a failure gets a banner.
 const quietAi=!approved&&!!notice&&!notice.busy&&notice.tone==='info';
 return <div className="stack listing-doc"><div className="panel form-panel step-panel listing-step">
  <ActionDock lead={<><h3>Listing content</h3><StatePill tone={approved?'good':'amber'}>{approved?`Approved v${deal.listings.number}`:`Draft v${deal.listings.number||1}`}</StatePill>{quietAi&&<span data-testid="listing-writer" title={notice.text||'The AI wrote this draft from the approved CIM. Review and edit it before approval.'}><StatePill tone="info"><Sparkles size={12}/> AI draft</StatePill></span>}</>}
   status={<>{dirty&&<small className="dock-note">Saving automatically…</small>}<SaveState state={autoState}/></>}
   reasons={approved?[]:reasons} ready={approved?'Approved — next: admin launch':'Ready to approve'}>
   {canGenerate&&<Button kind="outline" onClick={generate} loading={busy}>{['failed','blocked'].includes(writer.state)?<RefreshCcw size={15}/>:<Sparkles size={15}/>} {generateLabel(l,writer)}</Button>}
   {approved?<Button kind="outline" onClick={reopen} loading={busy}>Reopen as new draft</Button>:<Button kind="outline" onClick={save} loading={busy} disabled={writing}>Save draft</Button>}
   {approved?<Button onClick={()=>go(5)}>CONTINUE TO ADMIN LAUNCH <ArrowRight size={16}/></Button>
   :<Button onClick={approve} loading={busy} disabled={writing}><CheckCircle2 size={16}/> APPROVE LISTING CONTENT</Button>}
  </ActionDock>
  <div className="step-tabsbar"><StepTabs tabs={tabs} part={part} onChange={setPart}/></div>
  {toast&&<Notice tone={toast.tone} toast onClose={()=>setToast(null)}>{toast.text}</Notice>}
  <div className="step-workspace">
   <div className="step-main">
    <AttentionList><StaleBanner entry={deal.validity?.cim} label="The approved CIM" go={go}/>{!cimStale&&approved&&<StaleBanner entry={deal.validity?.listing} label="The approved listing content"/>}</AttentionList>
    {notice&&!quietAi&&!(approved&&notice.tone==='info'&&!notice.busy)&&<StepAlert tone={notice.tone} busy={notice.busy} title={notice.title} testId="listing-writer">{notice.text}{notice.tone==='error'&&canGenerate?' Press Try again above when it is fixed.':''}</StepAlert>}
    <Pane show={part==='marketplace'}><div className="doc-sheet listing-sheet">
     <h4 className="pane-title">Marketplace Content — BizBuySell & third-party websites</h4><TextField label="Marketplace description" rows={16} value={l.marketplace} onChange={v=>change('marketplace',v)} maxLength={4000} wide disabled={writing}/></div>
     {comparing&&deal.listings.relaunchCompare&&<Modal title="Comparison with the previous launch" sub="Relaunch copy must be materially re-worded (below 60% similar) and use only figures found in the verified sources." className="relaunch-modal" onClose={()=>setComparing(false)}><RelaunchCompare data={deal.listings.relaunchCompare}/></Modal>}
    </Pane>
    <Pane show={part==='overview'}><div className="doc-sheet"><h4 className="pane-title">Company Overview — brokerage website</h4><p className="muted">Written differently from the Marketplace description (it must be less than 40% similar). Sections marked * are required; the others are used when they apply.</p>
     <div className="overview-grid">{sections.map(s=><div key={s.key} className={['intro','summary','brokerTakeaways'].includes(s.key)?'ov-wide':''}><TextField label={sectionLabel(s)} required={s.required} value={l.overview?.[s.key]||''} onChange={v=>overview(s.key,v)} rows={4} wide disabled={writing}/><small className="muted ov-count">{(l.overview?.[s.key]||'').length} characters</small></div>)}</div></div></Pane>
    <Pane show={part==='titles'}><div className="doc-sheet"><h4 className="pane-title">Administrative listing titles</h4>
     <div className="title-fields">
    <TextField label="Website listing title" wide value={l.websiteTitle||''} onChange={v=>change('websiteTitle',v)} disabled={writing} hint={<>{limit(l.websiteTitle,140)} characters</>}/>
    <TextField label="BBS main title" value={l.bbsTitle||''} onChange={v=>change('bbsTitle',v)} disabled={writing} hint={l.bbsTitle?<>{limit(l.bbsTitle,70)} characters</>:'Leave blank to derive it from the website title'}/>
    <TextField label="BBS subtitle" value={l.bbsSubtitle||''} onChange={v=>change('bbsSubtitle',v)} disabled={writing} hint={<>{limit(l.bbsSubtitle,70)} characters</>}/></div></div></Pane>
    <Pane show={part==='versions'}><div className="doc-sheet"><ListingVersions deal={deal}/></div></Pane>
   </div>
   <aside className="step-rail" aria-label="Ask AI, progress and checks">
    {editable&&part!=='versions'&&<AskAi deal={deal} l={l} setL={setL} sections={sections} disabled={busy} notify={setToast}/>}
    {deal.listings.relaunchCompare&&(()=>{const rc=deal.listings.relaunchCompare,toChange=(rc.rows||[]).filter(r=>!r.ok).length;return <section className={'rail-card relaunch-card'+(toChange?' warn':'')}><h4>Relaunch #{rc.launch}</h4><p>{toChange?`${toChange} item${toChange===1?'':'s'} still too close to the previous launch.`:'The copy differs enough from the previous launch.'}</p><Button kind="outline" onClick={()=>setComparing(true)}>Compare with the previous launch</Button></section>})()}
    <section className="rail-card rail-track"><h4>Progress</h4><StepTrack items={track}/>
     {approved&&<p className="track-result" role="status">Approved version {deal.listings.number}. BBS tier: <b>{deal.listings.tier}</b> ({deal.listings.tierReason}). Editing again starts a new draft version.</p>}</section>
    <section className="rail-card listing-checks"><h4><ListChecks size={15}/> Checks</h4>
     <div className={'lc-row '+(mktLen>4000?'bad':mktLen?'ok':'')}><span>Characters</span><b>{mktLen.toLocaleString()} / 4,000</b></div>
    <i className="lc-meter"><b style={{width:`${Math.min(100,mktLen/40)}%`}} className={mktLen>4000?'bad':''}/></i>
    <div className="lc-row"><span>Paragraphs</span><b>{paras}</b></div>
    <ul className="lc-rules"><li>Paragraphs only — no bullets or headings</li><li>No company name, website, owner or identifying product names</li><li>Only figures found in the verified sources</li></ul>
    {problems.length>0&&<div className="lc-issues bad"><b>Fix before approval</b><ul>{problems.map(p=><li key={p}>{p}</li>)}</ul></div>}
    {deal.listings.warnings?.length>0&&<div className="lc-issues warn"><b>Confirm before approval</b><ul>{deal.listings.warnings.map(p=><li key={p}>{p}</li>)}</ul></div>}
    {!problems.length&&!deal.listings.warnings?.length&&mktLen>0&&<div className="lc-issues ok">No issues found at the last save.</div>}
    </section>
    <HowTo>When the CIM is approved, the AI writes a first draft from it: the Marketplace description, the three titles and the Company Overview, without the company's name, website or owner. Review and edit everything; "Ask AI to change…" rewrites one part for you to preview and apply. Saving runs the listing checks: 4,000-character limit, paragraphs without headings, title limits, anonymity, figures found in the verified sources, and an Overview worded differently from the Marketplace text. Changes save automatically while the draft is open.</HowTo>
   </aside>
  </div>
 </div></div>
}

// Every saved listing version, newest first; any version opens read-only.
function ListingVersions({deal}){const [rows,setRows]=useState(null),[open,setOpen]=useState(null),[error,setError]=useState('');
 useEffect(()=>{api.get(`/deals/${deal._id}/listings/versions`).then(r=>setRows(r.versions)).catch(e=>setError(e.message))},[deal._id,deal.listings.number,deal.listings.status,deal.updatedAt]);
 const show=n=>api.get(`/deals/${deal._id}/listings/versions/${n}`).then(setOpen).catch(e=>setError(e.message));
 if(error)return <Notice tone="error">{error}</Notice>;if(!rows?.length)return null;
 return <div className="subsection"><h4>Listing versions</h4><table className="mini-table"><thead><tr><th>Version</th><th>Status</th><th>Website title</th><th>Characters</th><th>Approved</th><th></th></tr></thead><tbody>{rows.map(v=><tr key={v.number}><td>v{v.number}</td><td><StatePill tone={v.status==='approved'?'good':'muted'}>{v.status}</StatePill></td><td>{v.websiteTitle||'—'}</td><td>{v.characters.toLocaleString()}</td><td>{v.approvedAt?`${new Date(v.approvedAt).toLocaleDateString()} · ${v.approvedBy||''}`:'—'}</td><td><Button kind="ghost" onClick={()=>show(v.number)}>Open</Button></td></tr>)}</tbody></table>
 {open&&<Modal className="listing-version-modal" title={`Listing version ${open.number} · ${open.status}`} sub="Read-only" onClose={()=>setOpen(null)} foot={close=><><span className="grow"/><Button kind="outline" onClick={close}>Close</Button></>}><div className="listing-version"><div className="vv-titles"><b>{open.websiteTitle||'Untitled listing'}</b><small>{[open.bbsTitle,open.bbsSubtitle].filter(Boolean).join(' · ')}</small></div>{open.marketplace&&<p className="vv-text">{open.marketplace}</p>}<dl className="version-fields">{listingSections(deal.listings).map(({key:k,label})=>open.overview?.[k]?<div key={k}><dt>{label}</dt><dd>{open.overview[k]}</dd></div>:null)}</dl></div></Modal>}</div>}
