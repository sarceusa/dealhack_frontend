import React from 'react';
import {StatePill} from './UI.jsx';
import {dateTime} from '../lib/api.js';

// The deal's one status (backend deals/status.py), named as in the client's workflow: Interview Generated … CIM Ready for
// Review, CIM Approved, Listing Content Approved, Launched; Interview Not Sent and Re-send Required in red. With
// `detail`, the line under it says what is happening and when (e.g. "Sending to the client…", the acceptance time).
export default function DealStatus({status, detail = false}) {
  if (!status) return null;
  const note = [status.detail, status.at ? dateTime(status.at) : ''].filter(Boolean).join(' · ');
  return <span className="deal-status" title={note || undefined} data-testid="deal-status">
    <StatePill tone={status.tone}>{status.label}</StatePill>{detail && note && <small>{note}</small>}
  </span>;
}
