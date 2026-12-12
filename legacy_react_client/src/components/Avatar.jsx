import React from 'react';

// Initials avatar. Its colour is fixed by the record's id, so a deal or a person always has the same colour wherever
// it appears and the colour never depends on list order.
const TONES=[['#E8EEFD','#2F55C4'],['#E6F4EC','#1D7348'],['#FDF0E1','#9A5300'],['#F3E8FB','#7A3EB1'],['#E2F2F5','#16707F'],['#FCE9EC','#B23552'],['#EEF0F3','#4A5260'],['#EFF4E0','#566A10']];
export function initials(name){const w=String(name||'').trim().split(/\s+/).filter(Boolean);return ((w[0]?.[0]||'')+(w[1]?.[0]||'')).toUpperCase()||'?'}
function tone(key){let h=0;for(const c of String(key||''))h=(h*31+c.charCodeAt(0))>>>0;return TONES[h%TONES.length]}
export default function Avatar({name,id,size=28,round=false}){const [bg,fg]=tone(id||name);
 return <span className={'avatar'+(round?' round':'')} style={{width:size,height:size,background:bg,color:fg,fontSize:Math.round(size*.4)}} aria-hidden="true">{initials(name)}</span>}
