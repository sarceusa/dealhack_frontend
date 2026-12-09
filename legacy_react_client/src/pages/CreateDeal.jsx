import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, FileUp, Info, BriefcaseBusiness } from 'lucide-react';
import { api, uploadFile, INDUSTRIES } from '../lib/api.js';
import { Field, TextField, SelectField, Button, Notice, SectionHead } from '../components/UI.jsx';
import { useAuth } from '../App.jsx';
export default function CreateDeal() {
    const { user } = useAuth(), nav = useNavigate();
    const allowedBrands = Array.isArray(user?.brandOptions) ? user.brandOptions : [];
    const [form, setForm] = useState({ companyName: '', website: '', sellerName: '', sellerEmail: '', sellerPhone: '', brand: allowedBrands.includes(user?.brand) ? user.brand : (allowedBrands[0] || ''), businessType: 'E-commerce', description: '', initialNotes: '', askingPrice: '', earnings: '', openPrice: false, firstCall: { transcript: '', summary: '', link: '', notes: '' } }), [files, setFiles] = useState([]), [error, setError] = useState(''), [busy, setBusy] = useState(false), [notice, setNotice] = useState(''), [dups, setDups] = useState(null);
    const change = (key, val) => setForm(f => ({ ...f, [key]: val })), call = (key, val) => setForm(f => ({ ...f, firstCall: { ...f.firstCall, [key]: val } }));
    useEffect(() => { setForm(f => { const brand = allowedBrands.includes(f.brand) ? f.brand : (allowedBrands.includes(user?.brand) ? user.brand : (allowedBrands[0] || '')); return f.brand === brand ? f : { ...f, brand }; }); }, [user]);
    const picked = (e, category) => setFiles(f => [...f, ...Array.from(e.target.files || []).map(file => ({ file, category }))]);
    async function create(e, force = false) { e?.preventDefault(); if (!allowedBrands.includes(form.brand)) {
        setError('No permission to create a deal for this brand. Contact an administrator.');
        return;
    } setBusy(true); setError(''); setNotice(''); try {
        if (!force) {
            const q = new URLSearchParams({ name: form.companyName, website: form.website }).toString();
            const d = (await api.get(`/deals/duplicates?${q}`)).duplicates;
            if (d.length) {
                setDups(d);
                return;
            }
        }
        setDups(null);
        const result = await api.post('/deals', form);
        let failed = [];
        for (const f of files) {
            try {
                await uploadFile(`/deals/${result.deal._id}/files`, f.file, f.category);
            }
            catch (err) {
                failed.push(`${f.file.name}: ${err.message}`);
            }
        }
        if (failed.length)
            setNotice('Deal created. Some uploads need retrying: ' + failed.join('; '));
        nav(`/deals/${result.deal._id}?step=2`, { state: { warning: failed.join('; ') } });
    }
    catch (err) {
        setError(err.message);
    }
    finally {
        setBusy(false);
    } }
    return <><SectionHead kicker="STEP 1 · CREATE NEW DEAL" title="Create Deal & Generate Seller Interview" subtitle="Collect initial information on one page. First-call material and supporting files are optional." action={<Button kind="outline" onClick={() => nav('/dashboard')}><ArrowLeft size={15}/> Back to home</Button>}/><div className="form-page"><form className="intake-form" onSubmit={create}><div className="panel form-panel"><div className="panel-heading"><div><span className="eyebrow">DEAL ESSENTIALS</span><h3>Company & owner</h3></div><span className="tiny-pill">Required fields marked *</span></div><div className="form-grid"><TextField label="Company name" required value={form.companyName} onChange={v => change('companyName', v)}/><SelectField label="Brokerage brand" required value={form.brand} onChange={v => change('brand', v)} options={allowedBrands}/><TextField label="Seller / owner" required value={form.sellerName} onChange={v => change('sellerName', v)}/><TextField label="Seller email" required type="email" value={form.sellerEmail} onChange={v => change('sellerEmail', v)}/><TextField label="Seller phone" value={form.sellerPhone} onChange={v => change('sellerPhone', v)}/><SelectField label="Business type" required value={form.businessType} onChange={v => change('businessType', v)} options={INDUSTRIES}/><TextField label="Website (optional)" hint="ecommerce.com is enough — no https://www. needed." value={form.website} onChange={v => change('website', v)}/><Field label="Assigned broker"><input disabled value={user.name}/></Field><TextField label="What does this business do?" wide rows={4} required value={form.description} onChange={v => change('description', v)}/><TextField label="Additional information & broker instructions" wide rows={3} value={form.initialNotes} onChange={v => change('initialNotes', v)} hint="Background, call highlights, special instructions, or information to incorporate in the interview."/></div></div>
 <div className="panel form-panel"><div className="panel-heading"><div><span className="eyebrow">OPTIONAL MATERIALS</span><h3>Initial owner call & documents</h3></div><span className="tiny-pill">Skip if unavailable</span></div><div className="form-grid"><TextField label="First-call script or transcript" rows={5} value={form.firstCall.transcript} onChange={v => call('transcript', v)} placeholder="Paste call transcript or a structured call script…"/><TextField label="AI / meeting summary" rows={5} value={form.firstCall.summary} onChange={v => call('summary', v)} placeholder="Paste an available summary…"/><TextField label="Meeting link" value={form.firstCall.link} onChange={v => call('link', v)} placeholder="Zoom, Meet, Teams, or other meeting URL"/><TextField label="First-call notes" rows={3} value={form.firstCall.notes} onChange={v => call('notes', v)}/><Field label="Recording upload (optional)" wide><input type="file" accept=".mp3,.m4a,.mp4,.mov,.wav,.webm" multiple onChange={e => picked(e, 'first_call')}/></Field><Field label="Financial statements (optional)" wide hint="A P&L spreadsheet (.xlsx or .csv) with Year, Revenue, Gross Profit, SDE and EBITDA columns is read automatically; other files are stored for review."><input type="file" accept=".pdf,.xls,.xlsx,.csv" multiple onChange={e => picked(e, 'financial')}/></Field><Field label="Supporting documents (optional)" wide><input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg" multiple onChange={e => picked(e, 'supporting')}/></Field>{files.length > 0 && <div className="file-selection">{files.map((f, i) => <div key={i}><FileUp size={14}/>{f.file.name}<small>{f.category}</small><button type="button" onClick={() => setFiles(x => x.filter((_, j) => i !== j))}>Remove</button></div>)}</div>}</div></div>
 <div className="panel form-panel"><div className="panel-heading"><h3>Deal value (optional)</h3></div><div className="form-grid"><TextField label="Asking price (USD)" value={form.askingPrice} type="number" onChange={v => change('askingPrice', v)} disabled={form.openPrice}/><TextField label="Reported earnings (USD)" value={form.earnings} type="number" onChange={v => change('earnings', v)}/><label className="checkbox-row"><input type="checkbox" checked={form.openPrice} onChange={e => change('openPrice', e.target.checked)}/> Open-price listing</label></div></div>
 <Notice tone="info">This running app stores entered data and supported files in PostgreSQL/private storage. The Seller Interview is generated from the question library for the selected business type and pre-filled with what you enter here. Live website research and production AI providers are not connected yet.</Notice>
 {!allowedBrands.length && <Notice tone="error">No active brokerage brand is assigned to your account. Contact your administrator.</Notice>}
 {dups && <div className="notice warning dup-warning" role="alert"><span><b>Possible duplicate.</b> {dups.length === 1 ? 'A deal' : 'Deals'} with the same company name or website already {dups.length === 1 ? 'exists' : 'exist'}:<ul>{dups.map(d => <li key={d._id}><a href={`/deals/${d._id}`} target="_blank" rel="noreferrer">{d.code} · {d.companyName}</a> ({d.brand}, {d.brokerName}{d.website ? `, ${d.website}` : ''})</li>)}</ul><span className="dup-actions"><Button type="button" kind="outline" onClick={() => setDups(null)}>Go back and check</Button><Button type="button" loading={busy} onClick={() => create(null, true)}>Create anyway</Button></span></span></div>}{error && <Notice tone="error">{error}</Notice>}{notice && <Notice tone="info">{notice}</Notice>}<div className="form-footer"><span><Info size={15}/> First-call recordings and transcripts are optional</span><Button type="submit" disabled={!allowedBrands.length} loading={busy}>GENERATE SELLER INTERVIEW <ArrowRight size={17}/></Button></div></form><aside className="form-aside"><div className="aside-card"><span className="eyebrow">WHAT HAPPENS NEXT</span><h3>The Seller Interview</h3><p>Creating the deal prepares an editable Seller Interview. With a first-call transcript or summary it starts from that material; otherwise it starts from the intake and the industry question bank.</p><div className="aside-divider"/><span className="eyebrow">OPTIONAL NOW</span><p>Call recordings, transcripts and supporting files can also be added later from Documents.</p></div><div className="aside-card note"><Info size={18}/><p>Files are stored privately with the deal. Use test data only until production storage and email are configured.</p></div></aside></div></>;
}
