import {useFillHeight} from '../lib/usePaged.js';
import React from 'react';import {Link} from 'react-router-dom';
import DealStatus from './DealStatus.jsx';import {StatePill} from './UI.jsx';import Avatar from './Avatar.jsx';import {dateTime,money} from '../lib/api.js';

// Deal records, one row per deal (Home and My deals). Built only from the fields GET /deals already sends. Each row is
// one link that opens the deal (or, from the More-tools picker, the chosen tool); the header row is decoration only.
// Every deal is listed (no pages): the table scrolls inside itself, in the room left on the screen. With fill={false}
// (Home, which lists only the recent deals under other panels) it is as tall as its rows and only the page scrolls (D100).
export default function DealTable({deals,href,fill=true}){const room=useFillHeight();return <><div className={fill?'records fill':'records'} ref={fill?room.ref:undefined} style={fill?room.style:undefined}>
 <div className="records-head" aria-hidden="true"><span>Deal</span><span>Status</span><span>Step</span><span>Next action</span><span className="rec-broker">Broker</span><span className="rec-price">Asking price</span><span className="rec-date">Updated</span></div>
 {deals.map(d=>{const fix=d.progress?.attention?.length||0;return <Link className="record-row" key={d._id} to={href(d)}>
  <span className="rec-deal"><Avatar name={d.companyName} id={d._id}/><span className="rec-name"><strong>{d.companyName}</strong><small>{[d.businessType||'Unspecified industry',d.code].filter(Boolean).join(' · ')}</small></span></span>
  <span className="rec-status"><DealStatus status={d.status}/>{fix>0&&<StatePill tone="error">{fix} to fix</StatePill>}</span>
  <span className="rec-step">{d.progress&&<><span>Step {d.progress.step} of {d.progress.stepCount}</span><i title={`${d.progress.percent}% of approvals current`}><b style={{width:`${d.progress.percent}%`}}/></i></>}</span>
  <span className="rec-next">{d.progress?.nextAction&&<>Next: {d.progress.nextAction}</>}</span>
  <span className="rec-broker"><span>{d.brokerName}</span><small>{d.brand}</small></span>
  <span className="rec-price">{d.openPrice?'Open price':money(d.askingPrice)}</span>
  <span className="rec-date" title={dateTime(d.updatedAt)}>{new Date(d.updatedAt).toLocaleDateString()}<small>{new Date(d.updatedAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}</small></span>
 </Link>})}
</div></>}
