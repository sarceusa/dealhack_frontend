import React,{useCallback,useLayoutEffect,useRef} from 'react';

// The Seller Interview on screen in the design of the Word workbook (backend interviews/docx_io.py): the cover, the
// contents, a running header and footer, numbered section headings and the table header. `book` is the server's
// workbook payload (interviews.docx_io.workbook_payload), so the pages and the downloaded file say the same.

export const SUGGESTED_LABEL='SUGGESTED — PLEASE CONFIRM';

// The brand's colour for headings and table headers, and the text colour that reads on it.
export const workbookStyle=book=>({'--wb-primary':book?.primary||'#1F4E79','--wb-on-primary':book?.onPrimary||'#FFFFFF'});

const plural=(n,word)=>`${n} ${word}${n===1?'':'s'}`;

// A text box that grows with its content, like a Word table cell: fitted when its text changes and again when its
// width does (a resized window, a narrower pane), so a row is never clipped or left with blank lines. Returns the ref
// to put on the <textarea>. The box is fitted the moment it is attached, in the same commit: a row that moves to
// another page is a new box, and the seller page breaks (a parent's layout effect, which runs after its children's
// refs) must measure it at its real height. The refit after a width change waits a frame, so it never re-enters the
// ResizeObserver.
const fitHeight=(el,min)=>{el.style.height='auto';el.style.height=Math.max(min,el.scrollHeight+2)+'px'};
export function useFitHeight(value,min=0){
 const node=useRef(null),stop=useRef(null);
 useLayoutEffect(()=>{if(node.current)fitHeight(node.current,min)},[value,min]);
 return useCallback(el=>{
  stop.current?.();stop.current=null;node.current=el;
  if(!el)return;
  fitHeight(el,min);
  if(typeof ResizeObserver==='undefined')return;
  let width=el.clientWidth,frame=0;
  const observer=new ResizeObserver(()=>{if(el.clientWidth===width)return;width=el.clientWidth;cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>fitHeight(el,min))});
  observer.observe(el);stop.current=()=>{observer.disconnect();cancelAnimationFrame(frame)};
 },[min]);
}

export function Cover({book,steps}){
 return <div className="wb-cover">
  <div className="wb-band">
   <span className="wb-band-brand">{book.mark}</span>
   <span className="wb-band-eyebrow">Confidential transaction materials</span>
   <span className="wb-band-company">{book.company}</span>
   <h1 className="wb-band-title">Seller Interview Workbook</h1>
   <span className="wb-band-sub">{book.subtitle}</span>
  </div>
  {book.details?.length>0&&<dl className="wb-details">{book.details.map(d=><div key={d.label}><dt>{d.label}</dt><dd>{d.value}</dd></div>)}</dl>}
  {steps?.length>0&&<div className="wb-callout">
   <h2>How to complete this workbook</h2>
   <ol>{steps.map((step,i)=><li key={i}><b>{i+1}</b><span>{step}</span></li>)}</ol>
  </div>}
  {book.note&&<p className="wb-note">{book.note}</p>}
 </div>;
}

// sections: [{name, number, asked}] — `asked`: questions to answer (notes are not counted, as in the Word file).
// The entries are links, not buttons: they keep working when the editor's pages are read-only (a disabled fieldset).
export function Contents({book,sections,onOpen,status}){
 const total=sections.reduce((n,s)=>n+s.asked,0);
 return <div className="wb-contents">
  <span className="wb-eyebrow">{book.company}</span>
  <h1 className="wb-title">Contents</h1>
  <p className="wb-small">{plural(sections.length,'section')} · {plural(total,'question')}. Select a section to go to it.</p>
  <ol>{sections.map(s=><li key={s.name}>
   <b>{String(s.number).padStart(2,'0')}</b>
   <a href={`#section-${s.number}`} onClick={e=>{e.preventDefault();onOpen(s)}}>{s.name}</a>
   <i aria-hidden="true"/>
   <span>{status?status(s):plural(s.asked,'question')}</span>
  </li>)}</ol>
 </div>;
}

export function RunningHeader({book}){return <div className="wb-runner"><span>{book.mark}</span><span>Confidential</span></div>}

export function RunningFooter({book,page,total}){
 return <div className="wb-footer"><span>{book.company}&nbsp; / &nbsp;Seller Interview Workbook{book.version?<>&nbsp; / &nbsp;Version {book.version}</>:null}</span><span>Page {page} of {total}</span></div>;
}

// "3. Marketing": the number in the accent colour, then the title (or the editor's rename box) and any tools.
export function SectionHeading({number,intro,aside,className,children,...rest}){
 return <div className="wb-section-wrap">
  <div className={'wb-section'+(className?` ${className}`:'')} {...rest}><span className="wb-section-no">{number}.</span><div className="wb-section-title">{children}</div>{aside}</div>
  {intro&&<p className="wb-intro">{intro}</p>}
 </div>;
}

export function TableHead(){return <div className="wb-thead" role="presentation"><span>Question / Diligence Topic</span><span>Seller Response</span></div>}
