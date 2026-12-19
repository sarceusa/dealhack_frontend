import React,{useEffect,useId,useRef} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';

// A modal: a native <dialog> opened when it mounts (focus stays inside it, Esc closes it), put on the page body so a
// read-only fieldset around the page does not disable its buttons. Esc, the × and foot's close() all close it and
// call onClose; the parent then stops rendering it. It is not closed in an effect cleanup (React's development double
// run would close it at once); unmounting removes it.
// foot: nodes, or close => nodes for buttons that close it.
// canClose (optional): asked before the window closes (✕, Esc or a footer button); false keeps it open.
export default function Modal({title,sub,className='',foot,onClose,canClose,children}){
 const ref=useRef(null),id=useId();
 useEffect(()=>{const d=ref.current;if(d&&!d.open)d.showModal()},[]);
 const close=()=>{if(canClose&&!canClose())return;ref.current?.close()};
 return createPortal(<dialog ref={ref} className={'modal '+className} aria-labelledby={id} onClose={onClose} onCancel={e=>{if(canClose&&!canClose())e.preventDefault()}}>
  <header className="modal-head"><div><h3 id={id}>{title}</h3>{sub&&<p>{sub}</p>}</div>
   <button type="button" className="iconbtn" aria-label="Close" title="Close" onClick={close}><X size={16}/></button></header>
  <div className="modal-body">{children}</div>
  {foot&&<footer className="modal-foot">{typeof foot==='function'?foot(close):foot}</footer>}
 </dialog>,document.body);
}
