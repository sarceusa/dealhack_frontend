import React,{useEffect,useState} from 'react';
import {ImagePlus,Check,Image as ImageIcon,Search,X} from 'lucide-react';
import {api,uploadFile} from '../lib/api.js';
import {Button,Notice} from './UI.jsx';
import {placedPage,placementValue,picturePlaces,placeName} from '../lib/cimPages.js';
import {fitsSlot} from '../lib/stock.js';
import {pictureLabel} from '../lib/pictureStatus.js';

// CIM images (IMG-01/02): company-supplied or authorized pictures on the cover or a page, each with its source and
// a private licence note (never printed in the CIM). Placing an image changes the CIM inputs; "Apply images" saves
// the current pages as a new version with the pictures. Free stock photos come from Unsplash (D52): searched on the server,
// shown here from Unsplash's image server with the photographer's credit (not printed in the CIM).
const SOURCES=[['company_supplied','Company supplied'],['licensed','Licensed'],['other','Other, authorized']];
const STOCK_SOURCE=['unsplash','Free stock (Unsplash)'];
const GENERATED_SOURCE=['generated','AI-generated image'];
const WEBSITE_SOURCE=['company_website','Company website'];  // taken from the company's own site when nothing was uploaded (D91)
const FOCUS=[['center','Keep the centre'],['top','Keep the top'],['bottom','Keep the bottom'],['left','Keep the left'],['right','Keep the right']];
const ext={target:'_blank',rel:'noopener noreferrer'};

function Credit({credit}){
 return <small className="stock-credit">Photo by <a href={credit.profileUrl} {...ext}>{credit.photographer}</a> on <a href={credit.unsplashUrl||'https://unsplash.com/'} {...ext}>Unsplash</a></small>;
}

function StockSearch({deal,updateFrom,setError,onClose}){
 const [info,setInfo]=useState(null),[q,setQ]=useState(''),[slot,setSlot]=useState('cover'),[found,setFound]=useState(null),[busy,setBusy]=useState(false),[adding,setAdding]=useState(''),[notice,setNotice]=useState('');
 const base=`/deals/${deal._id}/images/stock`;
 useEffect(()=>{let live=true;api.get(base).then(r=>{if(live){setInfo(r);setQ(r.suggested||'')}}).catch(e=>{if(live){setInfo({connected:false});setError(e.message)}});return()=>{live=false}},[base]);
 const search=async e=>{e?.preventDefault();if(!q.trim())return;setBusy(true);setError('');setNotice('');try{setFound(await api.get(`${base}?${new URLSearchParams({q:q.trim(),slot})}`))}catch(err){setError(err.message)}finally{setBusy(false)}};
 const add=async photo=>{setAdding(photo.id);setError('');try{const r=await api.post(base,{photoId:photo.id});updateFrom(r);setNotice(r.notice||'Photo added.')}catch(err){setError(err.message)}finally{setAdding('')}};
 if(!info)return <div className="stock-box"><p className="muted small-line">Loading free stock search…</p></div>;
 const unsplash=found?.unsplashUrl||info.unsplashUrl||'https://unsplash.com/';
 return <div className="stock-box">
  <div className="stock-head"><b>Find a free stock photo</b><button type="button" className="plain-link" onClick={onClose} aria-label="Close free stock search"><X size={14}/></button></div>
  <p className="muted small-line">Use the company's own pictures first. Stock photos show the industry: they must not look like the company's own premises, staff or products.</p>
  {!info.connected?<p className="stock-off">Free stock search: add an Unsplash access key (UNSPLASH_ACCESS_KEY).</p>:<>
   <form className="stock-form" onSubmit={search}>
    <input aria-label="What the photo should show" value={q} maxLength={100} onChange={e=>setQ(e.target.value)} placeholder="e.g. candle making, warehouse shelves"/>
    <select aria-label="Photo for" value={slot} onChange={e=>setSlot(e.target.value)}><option value="cover">For the cover</option><option value="page">For a page</option></select>
    <Button type="submit" loading={busy} disabled={!q.trim()}><Search size={14}/> Search</Button>
   </form>
   <small className="muted">Photos from <a href={unsplash} {...ext}>Unsplash</a>. Don't name the business, its website or the owner.</small>
   {notice&&<Notice tone="success" onClose={()=>setNotice('')}>{notice}</Notice>}
   {found&&found.results.length===0&&<p className="img-empty">No free photos found. Try other words.</p>}
   {found&&found.results.length>0&&<ul className="stock-grid">{found.results.map(p=>{const fits=fitsSlot(p,slot);return <li key={p.id} className="stock-card">
    <img src={p.thumb} alt={p.alt||`Photo by ${p.photographer}`} loading="lazy"/>
    <Credit credit={{...p,unsplashUrl:unsplash}}/>
    {!fits&&<small className="stock-small">Too small for the {slot==='cover'?'cover':'page'}</small>}
    <Button kind="outline" onClick={()=>add(p)} loading={adding===p.id} disabled={!!adding&&adding!==p.id}>Use this photo</Button>
   </li>})}</ul>}
  </>}
 </div>;
}


function ImageRow({deal,file,pages,slides,unshown,pending,onSaved,setError}){
 // A placement made by page number on a page that has a key shows (and saves) as that page's key.
 const shown=use=>{const n=placedPage(pages,use);return n?placementValue(pages,n-1)+(/#[2-4]$/.exec(use)?.[0]||''):(use||'')};
 const [f,setF]=useState({use:shown(file.cimUse),source:file.source||'',license:file.license||'',focus:file.focus||'center'}),[busy,setBusy]=useState(false),[broken,setBroken]=useState(false);
 const dirty=f.use!==shown(file.cimUse)||f.source!==(file.source||'')||f.license!==(file.license||'')||f.focus!==(file.focus||'center');
 const save=async()=>{setBusy(true);setError('');try{onSaved(await api.patch(`/deals/${deal._id}/files/${file._id}/image`,f))}catch(e){setError(e.message)}finally{setBusy(false)}};
 const on=placedPage(pages,file.cimUse),stock=file.source===STOCK_SOURCE[0]&&!!file.credit;
 // A placed picture the CIM version leaves out says why (D94): too small for the page, or no room beside the page's text.
 const hidden=on?unshown?.[file._id]:'';
 // Placed since the version was drawn (D97): not in the CIM until the images are applied, so never called "On slide n".
 const waiting=!!pending?.includes(file._id);
 const label=pictureLabel({use:file.cimUse,place:on?placeName(on,slides):'',hidden,pending:waiting});
 return <li className="img-row">
  {broken?<span className="img-thumb img-missing"><ImageIcon size={20}/></span>:<img className="img-thumb" loading="lazy" src={stock?file.credit.thumbUrl:`/api/deals/${deal._id}/files/${file._id}`} alt={file.name} onError={()=>setBroken(true)}/>}
  <div className="img-fields">
   <b title={file.name}>{file.name}{label&&<span className={'img-placed'+(hidden?' off':waiting?' wait':'')}>{label}</span>}</b>
   {hidden&&<small className="img-unshown">Not shown: {hidden}.</small>}
   {stock&&<Credit credit={file.credit}/>}
   {file.foundOn&&<small className="stock-credit">From the company's website: <a href={file.foundOn} {...ext}>{file.foundOn.replace(/^https?:\/\//,'')}</a></small>}
   <div className="img-controls"><select aria-label={`Where ${file.name} appears`} value={f.use} onChange={e=>setF({...f,use:e.target.value})}><option value="">Not used</option>{picturePlaces(pages,slides).map(([value,name])=><option key={value} value={value}>{name}</option>)}</select>
   {!!f.use&&<select aria-label={`Part of ${file.name} to keep in view`} title="Part of the picture kept in view when it is cropped" value={f.focus} onChange={e=>setF({...f,focus:e.target.value})}>{FOCUS.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>}
   {file.source===WEBSITE_SOURCE[0]?<select aria-label="Image source" value={WEBSITE_SOURCE[0]} disabled><option value={WEBSITE_SOURCE[0]}>{WEBSITE_SOURCE[1]}</option></select>
   :file.source===GENERATED_SOURCE[0]?<select aria-label="Image source" value={GENERATED_SOURCE[0]} disabled><option value={GENERATED_SOURCE[0]}>{GENERATED_SOURCE[1]}</option></select>
   :stock?<select aria-label="Image source" value={STOCK_SOURCE[0]} disabled><option value={STOCK_SOURCE[0]}>{STOCK_SOURCE[1]}</option></select>
   :<select aria-label="Image source" value={f.source} onChange={e=>setF({...f,source:e.target.value})}><option value="">Source…</option>{SOURCES.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>}
   <input aria-label="Licence or permission note" value={f.license} maxLength={120} onChange={e=>setF({...f,license:e.target.value})} placeholder="Licence / permission (private)"/>
   <Button kind={dirty?'primary':'outline'} onClick={save} loading={busy} disabled={!dirty||(!!f.use&&!f.source)} title={f.use&&!f.source?'Choose where the picture came from':''}><Check size={14}/> Save</Button></div>
  </div></li>;
}

export default function ImagePanel({deal,pages,slides=null,unshown={},pending=[],empty=[],updateFrom,onApply,applying}){
 const [error,setError]=useState(''),[uploading,setUploading]=useState(false),[stockOpen,setStockOpen]=useState(false);
 // Only pictures uploaded for the CIM; the app's own rendered page previews (…_CIM_v3_p2.png) are never listed.
 const images=(deal.files||[]).filter(f=>f.category==='image'&&!/_CIM_v\d+_p\d+\.png$/.test(f.name||''));
 const placed=images.filter(f=>f.cimUse);
 const upload=async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;setUploading(true);setError('');try{updateFrom(await uploadFile(`/deals/${deal._id}/files`,file,'image'))}catch(err){setError(err.message)}finally{setUploading(false)}};
 return <div className="img-panel">
  {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
  <p className="muted small-line">Company-supplied, licensed or free stock pictures. When none is uploaded, the CIM takes the company's own logo and pictures from its website. The source and licence note stay private and are never printed. The cover looks best with a product photo of 1,400 px or wider, or a cut-out PNG with a clear background. A page photo fills a tall panel beside the text, so it needs at least 570 × 863 px (a wide photo is cropped to that shape), and a text page shows one picture. Product and operations pages take only the company's own pictures. A picture stays with its page when pages move.</p>
  {stockOpen&&<StockSearch deal={deal} updateFrom={updateFrom} setError={setError} onClose={()=>setStockOpen(false)}/>}
  {images.length===0&&<p className="img-empty">No pictures uploaded yet. Upload a company photo or logo to use on the cover or a page.</p>}
  {images.length>0&&<ul className="img-list">{images.map(f=><ImageRow key={f._id+(f.cimUse||'')+(f.source||'')} deal={deal} file={f} pages={pages} slides={slides} unshown={unshown} pending={pending} onSaved={updateFrom} setError={setError}/>)}</ul>}
  {/* Where the CIM looked for a picture and has none, and why (D132). */}
  {empty?.length>0&&<details className="img-none"><summary>{empty.length} place{empty.length===1?' has':'s have'} no picture: why</summary><ul>{empty.map(e=><li key={e.place}><b>{e.place}</b>: {e.why}</li>)}</ul></details>}
  <div className="img-actions">
   <label className={'btn outline'+(uploading?' disabled':'')}><ImagePlus size={14}/> {uploading?'Uploading…':'Upload image'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={upload} disabled={uploading}/></label>
   {!stockOpen&&<Button kind="outline" onClick={()=>setStockOpen(true)}><Search size={14}/> Find a free stock photo</Button>}
   {onApply&&<Button kind="outline" onClick={onApply} loading={applying}>Apply images ({placed.length}) as a new version</Button>}
  </div>
 </div>;
}
