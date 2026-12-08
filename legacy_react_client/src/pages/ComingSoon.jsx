import React from 'react';import {Link} from 'react-router-dom';import {Construction} from 'lucide-react';
import {SectionHead} from '../components/UI.jsx';

// Placeholder for prototype menu entries that have no implementation yet. Shows no data on purpose.
export default function ComingSoon({kicker,title,description,deal,action}){
 return <><SectionHead kicker={kicker} title={title} subtitle={description} action={action}/>
  <div className="panel coming-soon"><Construction size={28}/><div><strong>Not built yet — planned in Phase 4</strong>
   <p>This page is in the prototype menu, but it has no working implementation yet. Nothing on it is real data.</p>
   {deal&&<p><Link className="plain-link" to={`/deals/${deal.id}`}>Back to {deal.name}</Link></p>}</div></div></>}
