import React from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {pageWindow} from '../lib/pagination.js';

// One pager bar under every list, always in the same place: "Showing 11–16 of 16" on the left, Previous, the page
// numbers and Next on the right. Lists keep the height of a full page (blank rows on a short last page), so the bar
// does not move when the page changes.
export default function Pagination({page,pages,onChange,busy=false,from,to,total}){
 if(!pages||pages<=1)return null;
 return <nav className="pagination" aria-label="Pages">
  <small className="pagination-range">{total!=null?<>Showing <b>{from}–{to}</b> of <b>{total}</b></>:`Page ${page} of ${pages}`}</small>
  <div className="pagination-pages">
   <button type="button" className="btn outline" disabled={page<=1||busy} onClick={()=>onChange(page-1)}><ChevronLeft size={15}/> Previous</button>
   {pageWindow(page,pages).map((n,i)=>n==='…'?<span key={'gap'+i} className="pagination-gap">…</span>
    :<button type="button" key={n} className={'pagination-page'+(n===page?' current':'')} aria-current={n===page?'page':undefined} disabled={busy} onClick={()=>n!==page&&onChange(n)}>{n}</button>)}
   <button type="button" className="btn outline" disabled={page>=pages||busy} onClick={()=>onChange(page+1)}>Next <ChevronRight size={15}/></button>
  </div>
 </nav>;
}
