import React,{useEffect,useRef,useState} from 'react';
import {Mic,Square} from 'lucide-react';
import {Notice} from './UI.jsx';
import {pickAudioType,audioFileName,clock} from '../lib/recorder.js';

// Records from the microphone (PORT-09) and hands the finished recording to onFile(File). Stops by itself at
// `max` seconds. Shows nothing when the browser cannot record (the page offers an upload instead).
export default function RecordButton({onFile,max=300,label='Record',disabled=false,compact=false}){
 const [state,setState]=useState('idle'),[seconds,setSeconds]=useState(0),[error,setError]=useState('');
 const rec=useRef(null),chunks=useRef([]),timer=useRef(null),stream=useRef(null);
 const supported=typeof navigator!=='undefined'&&!!navigator.mediaDevices?.getUserMedia&&typeof window.MediaRecorder!=='undefined';
 useEffect(()=>()=>{clearInterval(timer.current);stream.current?.getTracks().forEach(t=>t.stop())},[]);
 if(!supported)return null;
 const stop=()=>{if(rec.current&&rec.current.state!=='inactive')rec.current.stop()};
 const start=async()=>{setError('');try{
   stream.current=await navigator.mediaDevices.getUserMedia({audio:true});
   const type=pickAudioType(t=>window.MediaRecorder.isTypeSupported(t));
   const r=new window.MediaRecorder(stream.current,type?{mimeType:type}:undefined);chunks.current=[];
   r.ondataavailable=e=>{if(e.data.size)chunks.current.push(e.data)};
   r.onstop=()=>{clearInterval(timer.current);stream.current?.getTracks().forEach(t=>t.stop());setState('idle');
    const blob=new Blob(chunks.current,{type:r.mimeType||type||'audio/webm'});if(blob.size)onFile(new File([blob],audioFileName(blob.type),{type:blob.type}))};
   rec.current=r;r.start(1000);setSeconds(0);setState('recording');
   const began=Date.now();timer.current=setInterval(()=>{const s=Math.floor((Date.now()-began)/1000);setSeconds(s);if(s>=max)stop()},250);
  }catch(e){setError(e.name==='NotAllowedError'?'Allow the microphone in the browser to record.':'The microphone could not be started.');setState('idle')}};
 return <span className="record-wrap">{state==='recording'
  ?<button type="button" className="btn record-btn on" onClick={stop} title="Stop and save the recording"><Square size={14}/>{compact?clock(seconds):`Stop · ${clock(seconds)} / ${clock(max)}`}</button>
  :<button type="button" className={'btn record-btn'+(compact?' compact':' outline')} onClick={start} disabled={disabled} title="Record with the microphone" aria-label={label}><Mic size={15}/>{compact?'':label}</button>}
  {error&&<Notice tone="error" onClose={()=>setError('')}>{error}</Notice>}</span>;
}
