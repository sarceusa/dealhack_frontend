import React from 'react';
import {Send,Upload,ArrowRight,RotateCcw,Check,LoaderCircle} from 'lucide-react';
import {dateTime} from '../lib/api.js';
import {completionBar} from '../lib/interviewRoute.js';
import {Button} from './UI.jsx';
import BottomBar from './BottomBar.jsx';

// How the interview gets completed, in two places (D116, D117). In the toolbar: how much is answered (the mark is at
// half), the save state and the one upload, with Suggest answers again after it (children). The server tells a completed
// interview from questions edited in Word. In the bottom bar: only the main buttons, SEND INTERVIEW TO CLIENT and REVIEW
// CIM; which show, and which one is black, is decided in lib/interviewRoute.js completionBar.
export function CompletionTools({route,saved,busy,off,onUpload,children}){
 const wait=off||!!busy;
 return <div className="ribbon-complete" data-testid="completion-tools">
  <span className="answered" title={route.done?undefined:`${route.count} of ${route.total} required questions answered (${route.percent}%). ${route.hint?`${route.hint}, which needs half`:'Enough for the CIM'}.`}>
   {route.done?<b className="ok"><Check size={14} strokeWidth={2.6}/> Interview completed</b>:<b>{route.summary}</b>}
   {!route.done&&<i className="answered-meter" aria-hidden="true"><b className={route.canContinue?'ok':''} style={{width:`${Math.min(100,route.percent)}%`}}/><em/></i>}
   {(route.hint||route.done)&&<small>{route.hint||route.summary}</small>}</span>
  {saved}
  {!route.done&&<label className={'btn outline'+(wait?' disabled':'')} title="Word or PDF: the completed interview, or the questions you edited in Word"><Upload size={15}/> {busy==='upload'?'Reading the file…':'Upload interview'}<input type="file" hidden accept=".docx,.pdf" disabled={wait} onChange={onUpload}/></label>}
  {children}
 </div>;
}

export default function CompletionPanel({route,send,busy,off,reopenable,onSend,onReview,onReopen}){
 const {main,buttons}=completionBar(route,send,reopenable),wait=off||!!busy,has=k=>buttons.includes(k);
 const info=send.note&&!route.done?<small className="send-note">{send.note}</small>:null;
 return <BottomBar info={info} label="Complete the interview" data-testid="completion-panel" data-main={main}>
  {has('reopen')&&<Button kind="outline" onClick={onReopen} disabled={!!busy}><RotateCcw size={15}/> Reopen to make changes</Button>}
  {has('sent')&&<span className="btn sent-button" role="status" data-testid="sent-button">{send.label} · {dateTime(send.at)}</span>}
  {has('send')&&<Button kind={main==='send'?undefined:'outline'} className="complete-send" onClick={onSend} disabled={wait||send.disabled} loading={busy==='send'}>{send.polling?<LoaderCircle className="spinner" size={15}/>:<Send size={15}/>} {send.label}</Button>}
  <Button kind={main==='review'?undefined:'outline'} className="complete-go" onClick={onReview} disabled={!route.done&&(wait||!route.canContinue)} loading={busy==='continue'}>REVIEW CIM <ArrowRight size={15}/></Button>
 </BottomBar>;
}
