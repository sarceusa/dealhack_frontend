import React,{useCallback,useLayoutEffect,useRef} from 'react';
import {parseRows,columnNames} from '../lib/tableData.js';

// The Seller Interview on screen in the design of the Word workbook (backend interviews/docx_io.py), after the client's
// sample interviews: the title block, numbered section headings, the question table's header, the captions of the
// standalone tables, charts and pictures, and the footer. `book` is the server's workbook payload
// (interviews.docx_io.workbook_payload), so the pages and the downloaded file say the same.

export const SUGGESTED_LABEL='SUGGESTED — PLEASE CONFIRM';

// The brand's colour for headings and table headers, and the text colour that reads on it.
export const workbookStyle=book=>({'--wb-primary':book?.primary||'#1F4E79','--wb-on-primary':book?.onPrimary||'#FFFFFF'});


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

// Page 1 opens with the title block, as the client's sample interviews do (no cover, no contents page): the brand and
// "Seller Interview Workbook" at the right in the brand's colour, a rule, then how to complete the workbook in grey.
export function TitleBlock({book,steps}){
 return <header className="wb-title-block">
  <h1><span>{book.mark}</span><span>Seller Interview Workbook</span></h1>
  {steps?.length>0&&<ol className="wb-steps">{steps.map((step,i)=><li key={i}>{step}</li>)}</ol>}
 </header>;
}

// Every page's footer, centred: "{brand} | Seller Interview Workbook | {company}" (no page number, as in the samples).
export function RunningFooter({book}){
 return <div className="wb-footer">{[book.mark,'Seller Interview Workbook',book.company].filter(Boolean).join(' | ')}</div>;
}

// "3. Marketing" in the brand's colour, then the title (or the editor's rename box) and any tools.
export function SectionHeading({number,intro,aside,className,children,...rest}){
 return <div className="wb-section-wrap">
  <div className={'wb-section'+(className?` ${className}`:'')} {...rest}><span className="wb-section-no">{number}.</span><div className="wb-section-title">{children}</div>{aside}</div>
  {intro&&<p className="wb-intro">{intro}</p>}
 </div>;
}

export function TableHead(){return <div className="wb-thead" role="presentation"><span>Question / Diligence Topic</span><span>Seller Response</span></div>}

// The caption above a standalone table, chart or picture, as in the Word file: "Table 1.10 · what it shows". `label` is
// the bold number part; `children` the text (the editor's text box, or plain text); `after` any tags.
export function Caption({label,children,after}){
 return <div className="wb-caption"><b className="wb-caption-no">{label}</b>{children!=null&&children!==''&&<><span className="wb-caption-sep" aria-hidden="true">·</span><div className="wb-caption-text">{children}</div></>}{after}</div>;
}

// A chart's data as the Word file prints it under the chart: the heading row, then the rows (three empty rows when
// there are none yet).
export function DataTable({columns,answer}){
 const heads=columnNames(columns||[]);if(!heads.length)return null;
 const rows=parseRows(answer,heads.length).filter(r=>r.some(c=>c.trim()));
 const shown=rows.length?rows:Array.from({length:3},()=>Array(heads.length).fill(''));
 return <table className="wb-data-table"><thead><tr>{heads.map((h,i)=><th key={i}>{h}</th>)}</tr></thead>
  <tbody>{shown.map((r,ri)=><tr key={ri}>{r.map((c,ci)=><td key={ci}>{c}</td>)}</tr>)}</tbody></table>;
}

// "Table 1.10", "Chart 2.3", "Picture": the bold part of a block's caption.
export const captionLabel=(kind,number)=>kind==='image'?'Picture':`${kind==='chart'?'Chart':'Table'}${number?` ${number}`:''}`;
