import React from 'react';
import Pagination from './Pagination.jsx';
import {useFitPaged} from '../lib/usePaged.js';

// A table that shows a page of rows at a time, with the pager under it, so a long list never makes a long page. The
// page holds as many rows as fit the screen (D73) unless `size` sets it; a short last page keeps a full page's
// height, so the pager stays where it was.
export default function PagedTable({items,head,row,className='mini-table',size,min}){
 const pg=useFitPaged(items,{fixed:size,min});
 return <><div ref={pg.ref} style={pg.style} className="paged-area"><table className={className}>{head}<tbody>{pg.rows.map(row)}</tbody></table></div>
  <Pagination {...pg} onChange={pg.setPage}/></>;
}
