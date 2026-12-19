// Deal folders on the user's own computer (D75): DealHack\<Brand>\<Code Company>\<numbered subfolder>\<file>. The same
// layout is used by the server's ZIP download (backend deals/folder_export.py), so keep the two in step.
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

// A file or folder name Windows accepts: no <>:"/\|?* or control characters, no trailing dot or space, at most 80.
export function safeName(text, max = 80) {
  let name = String(text ?? '').replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (name.length > max) name = name.slice(0, max).trim();
  name = name.replace(/[. ]+$/, '');
  if (!name) return 'Untitled';
  return RESERVED.test(name) ? `${name}_` : name;
}

export const SUBFOLDERS = [
  {key: 'calls', name: '01 Calls (Fathom)', sections: ['first_call']},
  {key: 'interview', name: '02 Seller interview', sections: ['interview']},
  {key: 'cim', name: '03 CIM', sections: ['cim']},
  {key: 'listing', name: '04 Listing', sections: ['listing']},
  {key: 'financial', name: '05 Financials', sections: ['financial']},
  {key: 'supporting', name: '06 Documents', sections: ['supporting']},
  {key: 'image', name: '07 Pictures', sections: ['image']},
  {key: 'qa', name: '08 Buyer Q&A', sections: ['qa']},
  {key: 'voice', name: '09 Voice notes', sections: ['voice']},
];

// [brand folder, deal folder] under the DealHack folder.
export function dealFolderName(deal) {
  return [safeName(deal.brand || 'DealHack'), safeName(`${deal.code} ${deal.company}`)];
}

const callText = c => [`# ${c.title}`, '', c.startedAt ? `Date: ${c.startedAt.slice(0, 10)}` : '',
  c.externals?.length ? `People: ${c.externals.map(p => p.name ? `${p.name} <${p.email}>` : p.email).join(', ')}` : '',
  c.shareUrl ? `Fathom recording: ${c.shareUrl}` : '', '', '## Summary', '', c.summary || 'No summary from Fathom yet.', '']
  .filter((line, i, all) => line !== '' || all[i - 1] !== '').join('\n');
const noteText = n => [`# ${n.name}`, '', n.link ? `Link: ${n.link}` : '', n.text || '', ''].filter(Boolean).join('\n') + '\n';

// Every entry of a deal's folder: {dir, name, source}; source is {kind:'file', fileId, size}, {kind:'text', text} or
// {kind:'url', url} (the interview's Word file). The same name twice in one folder gets " (2)".
export function folderPlan(folder) {
  const out = [], files = key => folder.sections.find(s => s.key === key)?.files || [];
  const add = (dir, name, source) => {
    const taken = new Set(out.filter(e => e.dir === dir).map(e => e.name.toLowerCase()));
    let clean = safeName(name, 120);
    const dot = clean.lastIndexOf('.'), stem = dot > 0 ? clean.slice(0, dot) : clean, ext = dot > 0 ? clean.slice(dot) : '';
    for (let n = 2; taken.has(clean.toLowerCase()); n++) clean = `${stem} (${n})${ext}`;
    out.push({dir, name: clean, source});
  };
  for (const sub of SUBFOLDERS) {
    if (sub.key === 'calls') {
      for (const c of folder.calls || []) add(sub.name, `${c.startedAt ? c.startedAt.slice(0, 10) + ' ' : ''}${c.title}.md`, {kind: 'text', text: callText(c)});
      for (const n of folder.notes || []) add(sub.name, `${n.name}.md`, {kind: 'text', text: noteText(n)});
    }
    if (sub.key === 'interview' && folder.interview) add(sub.name, `Seller Interview v${folder.interview.version}.docx`, {kind: 'url', url: folder.interview.download});
    for (const key of sub.sections) for (const f of files(key)) add(sub.name, f.name, {kind: 'file', fileId: f._id, size: f.size ?? null});
  }
  return out;
}

export const textBytes = text => new TextEncoder().encode(text).length;

// Write when the file is missing or its size differs; the interview's Word file of a version is written once.
export function needsWrite(existing, entry) {
  if (!existing) return true;
  const {source} = entry;
  if (source.kind === 'file') return source.size != null && existing.size !== source.size;
  if (source.kind === 'text') return existing.size !== textBytes(source.text);
  return false;
}
