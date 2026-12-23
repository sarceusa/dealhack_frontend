// Recordings Fathom sent that DealHack did not import (D95): only the broker was on the call's calendar invitation
// (for example an event added from a calendar file, which drops the guests), so no seller could be found.
export function skippedNote(calls){
  const list=calls||[];
  if(!list.length)return '';
  return list.length===1
    ?`Not imported: "${list[0].title}". Only you were on its calendar invitation, so no seller was named. Book seller calls here.`
    :`${list.length} recorded calls not imported: only you were on their calendar invitations, so no seller was named. Book seller calls here.`;
}

// The toolbar's short form, for screens where the side panel is hidden.
export function skippedLabel(calls){
  const n=(calls||[]).length;
  return n?`${n} call${n===1?'':'s'} not imported`:'';
}
