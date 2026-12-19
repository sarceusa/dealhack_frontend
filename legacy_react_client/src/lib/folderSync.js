// Writes deal folders into the folder the user chose on their computer (D75), with the browser's File System Access
// API (Chrome and Edge). Nothing is ever deleted on the user's disk; a file is written again only when it changed.
import {SUBFOLDERS, dealFolderName, folderPlan, needsWrite} from './localFolder.js';

export const supported = () => typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';

// The folder handle is kept in IndexedDB so the same folder is used next time (the browser may ask again for access).
const DB = 'dealhack-local', STORE = 'handles', KEY = 'deal-folders';
function idb(mode, fn) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction(STORE, mode), req = fn(tx.objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    };
  });
}
export const savedRoot = () => idb('readonly', s => s.get(KEY)).catch(() => null);
const saveRoot = handle => idb('readwrite', s => s.put(handle, KEY));
export const forgetRoot = () => idb('readwrite', s => s.delete(KEY));

// granted | prompt | denied; with ask=true the browser shows its prompt (needs a click).
export async function access(handle, ask = false) {
  const opts = {mode: 'readwrite'};
  let state = await handle.queryPermission(opts);
  if (state === 'prompt' && ask) state = await handle.requestPermission(opts);
  return state;
}

// The user picks a folder; picking any folder other than one named DealHack makes "DealHack" inside it.
export async function chooseRoot() {
  const picked = await window.showDirectoryPicker({id: 'dealhack', mode: 'readwrite', startIn: 'documents'});
  const root = picked.name.toLowerCase() === 'dealhack' ? picked : await picked.getDirectoryHandle('DealHack', {create: true});
  await saveRoot(root);
  return {root, shown: picked.name.toLowerCase() === 'dealhack' ? picked.name : `${picked.name}\\DealHack`};
}

async function sizeOf(dir, name) {
  try { return {size: (await (await dir.getFileHandle(name)).getFile()).size}; } catch { return null; }
}

// One deal: its brand and deal folders, every subfolder (even empty ones), and the new or changed files.
// fetchBlob(url) returns the file's Blob (url is an /api path).
export async function syncDeal(root, folder, fetchBlob) {
  const [brandName, dealName] = dealFolderName(folder.deal);
  const deal = await (await root.getDirectoryHandle(brandName, {create: true})).getDirectoryHandle(dealName, {create: true});
  const dirs = {};
  for (const sub of SUBFOLDERS) dirs[sub.name] = await deal.getDirectoryHandle(sub.name, {create: true});
  let written = 0, skipped = 0;
  for (const entry of folderPlan(folder)) {
    const dir = dirs[entry.dir];
    if (!needsWrite(await sizeOf(dir, entry.name), entry)) { skipped++; continue; }
    const s = entry.source;
    const data = s.kind === 'text' ? new Blob([s.text], {type: 'text/markdown'})
      : await fetchBlob(s.kind === 'file' ? `/api/deals/${folder.deal._id}/files/${s.fileId}` : `/api${s.url}`);
    const out = await (await dir.getFileHandle(entry.name, {create: true})).createWritable();
    await out.write(data);
    await out.close();
    written++;
  }
  return {written, skipped, path: `${brandName}\\${dealName}`};
}

export async function fetchBlob(url) {
  const res = await fetch(url, {credentials: 'include'});
  if (!res.ok) throw new Error(`Could not download ${url.split('/').pop()} (${res.status})`);
  return res.blob();
}
