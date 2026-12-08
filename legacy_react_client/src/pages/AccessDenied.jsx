import React from 'react';import {Link} from 'react-router-dom';import {ShieldX} from 'lucide-react';
import {SectionHead} from '../components/UI.jsx';

// Shown when a deal or page is outside the user's access (the server answers 403 or 404, and never says which).
export default function AccessDenied(){return <><SectionHead kicker="ACCESS" title="You don't have access to this" subtitle="It does not exist, or it belongs to a brand or broker you are not assigned to."/>
 <div className="panel coming-soon"><ShieldX size={28}/><div><strong>Nothing to show</strong><p>If you think you should see this deal, ask a brand administrator to check your access.</p><p><Link className="plain-link" to="/deals">Go to My deals</Link></p></div></div></>}
