import {useEffect,useRef,useState} from 'react';
// Transactional save with one automatic retry (prototype G1.6.2): the server applies a save completely or not
// at all, so a request that failed for a transient reason (network, 5xx) is sent once more after a short pause.
// Validation errors (4xx) are not retried: they need the user to change something.
const transient=e=>!e?.status||e.status>=500;
export function useSaver(){
 const [state,setState]=useState({status:'idle'});const busy=useRef(false);
 const run=async(action)=>{if(busy.current)return;busy.current=true;setState({status:'saving'});
  try{const result=await action();setState({status:'saved',at:Date.now()});return result}
  catch(e){if(!transient(e)){setState({status:'failed',error:e.message});throw e}
   setState({status:'retry',error:e.message});await new Promise(r=>setTimeout(r,1500));
   try{const result=await action();setState({status:'saved',at:Date.now()});return result}
   catch(e2){setState({status:'failed',error:e2.message});throw e2}}
  finally{busy.current=false}};
 return [state,run];
}

// Warn before the tab is closed or reloaded while there are unsaved changes. (In-app navigation is covered by
// autosave on the editors; the browser shows its own wording for this prompt.)
export function useUnsavedGuard(dirty){
 useEffect(()=>{if(!dirty)return;const warn=e=>{e.preventDefault();e.returnValue='';return ''};
  window.addEventListener('beforeunload',warn);return ()=>window.removeEventListener('beforeunload',warn)},[dirty]);
}

// Save `delay` ms after the last change while `dirty` and `enabled`. `deps` are the values being edited, so every
// keystroke restarts the timer. Errors stay in the saver state (shown by SaveState / UnsavedBanner).
export function useAutosave({dirty,enabled=true,delay=1500,save,deps=[]}){
 const saveRef=useRef(save);saveRef.current=save;
 useEffect(()=>{if(!dirty||!enabled)return;const t=setTimeout(()=>{Promise.resolve(saveRef.current()).catch(()=>{})},delay);return ()=>clearTimeout(t)},[dirty,enabled,delay,...deps]);
}
