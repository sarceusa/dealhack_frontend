import React,{useEffect,useImperativeHandle,useRef,useState} from 'react';
import {Plus,X} from 'lucide-react';
import {parseRows,rowsAnswer,addColumn,removeColumn,columnNames,MAX_COLUMNS} from '../lib/tableData.js';

// The broker's grid for a table or chart block, like a table in Word: column headings and rows to type in. A save
// sends the headings (a blank one as "Column N") and the rows with something in them (JSON); a blank row stays on
// the page until it is typed in or removed. An answer that changes elsewhere (the seller, a Word import) replaces it.
// minColumns: a chart needs its category column and one series.
// word (the broker's page): a plain table, as in Word: no buttons in it; Tab in the last cell adds a row, and the
// ribbon's Table menu inserts and deletes rows and columns at the cell last used (ref: insertRow, insertColumn,
// deleteRow, deleteColumn).
const withBlank=(rows,width)=>rows.length?rows:[Array(width).fill('')];
export default function DataGrid({columns,answer,onChange,label,minColumns=1,firstHint,word=false,ref}){
 const [heads,setHeads]=useState(columns),[rows,setRows]=useState(()=>withBlank(parseRows(answer,columns.length),columns.length));
 const sent=useRef({columns:columnNames(columns).join('\u0000'),answer:answer||''});
 useEffect(()=>{
  const key=columnNames(columns).join('\u0000');
  if(key!==sent.current.columns){sent.current.columns=key;setHeads(columns)}
  if((answer||'')!==sent.current.answer){sent.current.answer=answer||'';setRows(withBlank(parseRows(answer,columns.length),columns.length))}
 },[columns,answer]);
 const width=heads.length,grid=rows.map(r=>Array.from({length:width},(_,i)=>r[i]??''));
 const send=(nextHeads,nextRows)=>{const names=columnNames(nextHeads),value=rowsAnswer(nextRows);
  sent.current={columns:names.join('\u0000'),answer:value};setHeads(nextHeads);setRows(nextRows);onChange({columns:names,answer:value})};
 const setCell=(ri,ci,value)=>send(heads,grid.map((r,x)=>x===ri?r.map((c,y)=>y===ci?value:c):r));
 const dropColumn=ci=>{if(grid.some(r=>r[ci]?.trim())&&!window.confirm(`Remove the column "${columnNames(heads)[ci]}" and its values?`))return;
  const next=removeColumn(heads,grid,ci);send(next.columns,next.rows)};
 const moreColumns=()=>{const next=addColumn(heads,grid);send(next.columns,next.rows)};
 const dropRow=ri=>{const next=grid.filter((_,x)=>x!==ri);send(heads,withBlank(next,width))};
 // The cell last used (a heading counts as row 1), and a cell to put the cursor in once the grid has re-rendered.
 const at=useRef({ri:-1,ci:-1}),box=useRef(null),[focusCell,setFocusCell]=useState(null);
 useEffect(()=>{if(!focusCell)return;box.current?.querySelector(`[data-cell="${focusCell.ri}:${focusCell.ci}"]`)?.focus();setFocusCell(null)},[focusCell]);
 const cell=()=>({ri:at.current.ri<0||at.current.ri>=grid.length?grid.length-1:at.current.ri,ci:at.current.ci<0||at.current.ci>=width?width-1:at.current.ci});
 const insertRow=()=>{const {ri}=cell(),next=[...grid];next.splice(ri+1,0,Array(width).fill(''));setRows(next);setFocusCell({ri:ri+1,ci:0})};
 const insertColumn=()=>{if(width>=MAX_COLUMNS)return;const {ci}=cell(),h=[...heads];h.splice(ci+1,0,'');send(h,grid.map(r=>{const x=[...r];x.splice(ci+1,0,'');return x}));setFocusCell({ri:-1,ci:ci+1})};
 const deleteRow=()=>{const {ri}=cell();if(grid[ri]?.some(c=>c.trim())&&!window.confirm(`Delete row ${ri+1} and its values?`))return;dropRow(ri);at.current={ri:Math.max(0,ri-1),ci:0}};
 const deleteColumn=()=>{if(width<=minColumns)return;const {ci}=cell();dropColumn(ci);at.current={ri:at.current.ri,ci:Math.max(0,ci-1)}};
 useImperativeHandle(ref,()=>({insertRow,insertColumn,deleteRow,deleteColumn}));
 const lastTab=(e,ri,ci)=>{if(!word||e.key!=='Tab'||e.shiftKey||ri!==grid.length-1||ci!==width-1)return;e.preventDefault();setRows([...grid,Array(width).fill('')]);setFocusCell({ri:grid.length,ci:0})};
 return <div className={'data-grid'+(word?' word':'')} role="group" aria-label={label} ref={box}>
  <div className="data-grid-scroll"><table>
   <thead><tr>{heads.map((h,ci)=><th key={ci}><span className="data-grid-head">
    <input value={h} placeholder={`Column ${ci+1}`} aria-label={`${label}: heading ${ci+1}`} title={ci===0&&firstHint?firstHint:undefined} data-cell={`-1:${ci}`} onFocus={()=>{at.current={ri:0,ci}}} onChange={e=>send(heads.map((x,y)=>y===ci?e.target.value.slice(0,80):x),grid)}/>
    {!word&&width>minColumns&&<button type="button" title="Remove this column" aria-label={`Remove column ${ci+1}`} onClick={()=>dropColumn(ci)}><X size={11}/></button>}
   </span></th>)}{!word&&<th className="data-grid-tools">{width<MAX_COLUMNS&&<button type="button" title="Add a column" aria-label="Add a column" onClick={moreColumns}><Plus size={12}/></button>}</th>}</tr></thead>
   <tbody>{grid.map((r,ri)=><tr key={ri}>{r.map((value,ci)=><td key={ci}><input value={value} aria-label={`${label}: ${columnNames(heads)[ci]}, row ${ri+1}`} data-cell={`${ri}:${ci}`} onFocus={()=>{at.current={ri,ci}}} onKeyDown={e=>lastTab(e,ri,ci)} onChange={e=>setCell(ri,ci,e.target.value)}/></td>)}
    {!word&&<td className="data-grid-tools"><button type="button" title="Remove this row" aria-label={`Remove row ${ri+1}`} disabled={grid.length===1&&!r.some(c=>c.trim())} onClick={()=>dropRow(ri)}><X size={11}/></button></td>}</tr>)}</tbody>
  </table></div>
  {!word&&<button type="button" className="plain-link data-grid-add" onClick={()=>setRows([...grid,Array(width).fill('')])}>+ Add row</button>}
 </div>;
}
