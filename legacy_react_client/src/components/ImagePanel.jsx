import React,{useState} from 'react';
import {ImagePlus,Check,Image as ImageIcon} from 'lucide-react';
import {api,uploadFile} from '../lib/api.js';
import {Button,Notice} from './UI.jsx';
import {placedPage,placementValue,takesPicture} from '../lib/cimPages.js';

// CIM images (IMG-01/02): company-supplied or authorized pictures on the cover or a page, each with its source and
// a private licence note (never printed in the CIM). Placing an image changes the CIM inputs; "Apply images" saves
// the current pages as a new version with the pictures.
const SOURCES=[['company_supplied','Company supplied'],['licensed','Licensed'],['other','Other, authorized']];


function ImageRow({deal,file,pages,onSaved,setError}){
 // A placement made by page number on a page that has a key shows (and saves) as that page's key.
 const shown=use=>{const n=placedPage(pages,use);return n?placementValue(pages,n-1):(use||'')};
 const [f,setF]=useState({use:shown(file.cimUse),source:file.source||'',license:file.license||''}),[busy,setBusy]=useState(false),[broken,setBroken]=useState(false);
 const dirty=f.use!==shown(file.cimUse)||f.source!==(file.source||'')||f.license!==(file.license||'');
 const save=async()=>{setBusy(true);setError('');try{onSaved(await api.patch(`/deals/${deal._id}/files/${file._id}/image`,f))}catch(e){setError(e.message)}finally{setBusy(false)}};
 const on=placedPage(pages,file.cimUse);
 const label=file.cimUse==='cover'?'On cover':on?`On page ${on}`:file.cimUse?'Page removed':'';
 return <li className="img-row">
  {broken?<span className="img-thumb img-missing"><ImageIcon size={20}/></span>:<img className="img-thumb" loading="lazy" src={`/api/deals/${deal._id}/files/${file._id}`} alt={file.name} onError={()=>setBroken(true)}/>}
  <div className="img-fields">
   <b title={file.name}>{file.name}{label&&<span className="img-placed">{label}</span>}</b>
   <div className="img-controls"><select aria-label={`Where ${file.name} appears`} value={f.use} onChange={e=>setF({...f,use:e.target.value})}><option value="">Not used</option><option value="cover">Cover</option>{pages.map((p,i)=>takesPicture(p)&&<option key={i} value={placementValue(pages,i)}>Page {i+1}{p.title?` · ${p.title}`:''}</option>)}</select>
   <select aria-label="Image source" value={f.source} onChange={e=>setF({...f,source:e.target.value})}><option value="">Source…</option>{SOURCES.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
   <input aria-label="Licence or permission note" value={f.license} maxLength={120} onChange={e=>setF({...f,license:e.target.value})} placeholder="Licence / permission (private)"/>
   <Button kind={dirty?'primary':'outline'} onClick={save} loading={busy} disabled={!dirty||(!!f.use&&!f.source)} title={f.use&&!f.source?'Choose where the picture came from':''}><Check size={14}/> Save</Button></div>
  </div></li>;
}

export default function ImagePanel({deal,pages,updateFrom,onApply,applying}){
 const [error,setError]=useState(''),[uploading,setUploading]=useState(false);
 // Only pictures uploaded for the CIM; the app's own rendered page previews (…_CIM_v3_p2.png) are never listed.
 const images=(deal.files||[]).filter(f=>f.category==='image'&&!/_CIM_vd+_pd+.png$/.test(f.name||''));
 const placed=images.filter(f=>f.cimUse);
 const upload=async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;setUploading(true);setError('');try{updateFrom(await uploadFile(`/deals/${deal._id}/files`,file,'image'))}catch(err){setError(err.message)}finally{setUploading(false)}};
 return <div className="img-panel">
  {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}
  <p className="muted small-line">Company-supplied or licensed pictures only. The source and licence note stay private and are never printed. Cover needs about 1000×900 px, a text page 700×800 px. A picture stays with its page when pages move. Free stock search needs an image provider (not connected).</p>
  {images.length===0&&<p className="img-empty">No pictures uploaded yet. Upload a company photo or logo to use on the cover or a page.</p>}
  {images.length>0&&<ul className="img-list">{images.map(f=><ImageRow key={f._id+(f.cimUse||'')+(f.source||'')} deal={deal} file={f} pages={pages} onSaved={updateFrom} setError={setError}/>)}</ul>}
  <div className="img-actions">
   <label className={'btn outline'+(uploading?' disabled':'')}><ImagePlus size={14}/> {uploading?'Uploading…':'Upload image'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={upload} disabled={uploading}/></label>
   {onApply&&<Button kind="outline" onClick={onApply} loading={applying}>Apply images ({placed.length}) as a new version</Button>}
  </div>
 </div>;
}
