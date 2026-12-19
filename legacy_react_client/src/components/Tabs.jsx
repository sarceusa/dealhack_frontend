import React,{useState} from 'react';

// Sections of a page shown one at a time (no long page to scroll). tabs: [{key, label, content}]; the first is shown
// first. Every tab stays mounted (hidden), so text typed in one is kept when another is opened.
export default function Tabs({tabs,initial,className=''}){
 const shown=tabs.filter(Boolean),[tab,setTab]=useState(initial||shown[0]?.key);
 return <div className={'page-tabs '+className}>
  <div className="settings-tabs" role="tablist">{shown.map(t=><button type="button" key={t.key} role="tab" aria-selected={tab===t.key} className={'settings-tab'+(tab===t.key?' on':'')} onClick={()=>setTab(t.key)}>{t.label}</button>)}</div>
  {shown.map(t=><div key={t.key} role="tabpanel" hidden={tab!==t.key}>{t.content}</div>)}
 </div>;
}
