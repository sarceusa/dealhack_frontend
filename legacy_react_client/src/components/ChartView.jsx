import React,{useLayoutEffect,useRef,useState} from 'react';
import {chartModel,chartTypeOf,niceTicks,compact,PALETTE,MAX_MARKERS,CHART_WIDTH,CHART_HEIGHT,CHART_LABELS} from '../lib/chartData.js';
import {parseRows} from '../lib/tableData.js';

// A chart block drawn from its table with the Word file's layout and marks (backend/interviews/charts.py). It is drawn in
// screen pixels at the width it is given, in the Word file's proportions (2.9" x 1.8", never under MIN_HEIGHT), so its
// labels stay readable in a narrow column. Each mark names its value on hover; the table below it is its table view.
const FONT=11,MIN_HEIGHT=150,INK='#191919',INK_2='#666666',GRID='#e7e7e7',AXIS='#c2c2c2',SURFACE='#ffffff';
const pt=p=>p*96/72,css=p=>p;// points and screen pixels in drawing units (screen pixels)
const textWidth=text=>String(text).length*FONT*0.56;// the label font's average character width
function fit(text,width){text=String(text);if(textWidth(text)<=width)return text;while(text&&textWidth(text+'…')>width)text=text.slice(0,-1);return text?text+'…':''}

export default function ChartView({columns,answer,chartType,caption,emptyText='Type numbers in the rows below to draw it.'}){
 const box=useRef(null),[width,setWidth]=useState(290);
 useLayoutEffect(()=>{const el=box.current;if(!el)return;const measure=()=>{const w=Math.round(el.clientWidth);if(w>0)setWidth(w)};measure();
  if(typeof ResizeObserver==='undefined')return;const watch=new ResizeObserver(measure);watch.observe(el);return ()=>watch.disconnect()},[]);
 const type=chartTypeOf(chartType),model=chartModel(columns||[],parseRows(answer,(columns||[]).length),type);
 const name=`${CHART_LABELS[type]} chart${caption?.trim()?`: ${caption.trim()}`:''}`;
 const size={W:width,H:Math.max(MIN_HEIGHT,Math.round(width*CHART_HEIGHT/CHART_WIDTH))};
 return <div className="chart-box" ref={box}>{!model?<div className="chart-empty" role="note">{name}. {emptyText}</div>
  :<svg className="chart-view" viewBox={`0 0 ${size.W} ${size.H}`} width={size.W} height={size.H} role="img" aria-label={`${name}. The values are in the table below.`}>
   {model.type==='pie'?<Pie model={model} {...size}/>:<Axes model={model} {...size}/>}
  </svg>}</div>;
}

function Legend({names,x,y,width}){
 const swatch=css(8),gap=css(6),space=pt(9);
 let longest=Math.max(...names.map(textWidth));
 const room=width-names.length*(swatch+gap)-(names.length-1)*space;
 while(names.reduce((n,name)=>n+Math.min(textWidth(name),longest),0)>room&&longest>pt(12))longest-=pt(2);
 let left=x;
 return <g>{names.map((name,n)=>{const text=fit(name,longest),at=left;left+=swatch+gap+textWidth(text)+space;
  return <g key={n}><rect x={at} y={y} width={swatch} height={swatch} fill={PALETTE[n]}/><text x={at+swatch+gap} y={y+swatch/2} dominantBaseline="central" fontSize={FONT} fill={INK}>{text}</text></g>})}</g>;
}

function barPath(x,top,width,height,radius,up){
 const r=Math.min(radius,width/2,height),b=top+height,R=x+width;
 return up?`M${x},${b}V${top+r}A${r},${r} 0 0 1 ${x+r},${top}H${R-r}A${r},${r} 0 0 1 ${R},${top+r}V${b}Z`
  :`M${x},${top}V${b-r}A${r},${r} 0 0 0 ${x+r},${b}H${R-r}A${r},${r} 0 0 0 ${R},${b-r}V${top}Z`;
}

function Axes({model,W,H}){
 const series=model.series.slice(0,PALETTE.length),categories=model.categories,pad=pt(3),legend=series.length>=2;
 const values=series.flatMap(s=>s.values.filter(v=>v!==null));
 let low=Math.min(...values),high=Math.max(...values);
 if(model.type==='bar'){low=Math.min(low,0);high=Math.max(high,0)}// bars start at zero
 const ticks=niceTicks(low,high),labels=ticks.map(compact);
 const x0=pad+Math.max(...labels.map(textWidth))+pt(4),x1=W-pad,y0=pad+(legend?pt(12):0)+pt(4),y1=H-pad-pt(11);
 const y=v=>y1-(v-ticks[0])/(ticks[ticks.length-1]-ticks[0])*(y1-y0);
 const band=(x1-x0)/categories.length,every=Math.max(1,Math.ceil((Math.max(0,...categories.map(textWidth))+pt(4))/band));
 const baseline=model.type==='bar'&&ticks[0]<=0&&0<=ticks[ticks.length-1]?y(0):y1;
 const hover=(i,s)=>`${categories[i]||`Row ${i+1}`} · ${s.name}: ${s.texts[i]}`;
 return <g>
  {legend&&<Legend names={series.map(s=>s.name)} x={pad} y={pad} width={W-2*pad}/>}
  {ticks.map((t,n)=><g key={n}><line x1={x0} x2={x1} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={0.6}/><text x={x0-pt(3)} y={y(t)} textAnchor="end" dominantBaseline="central" fontSize={FONT} fill={INK_2}>{labels[n]}</text></g>)}
  <line x1={x0} x2={x1} y1={baseline} y2={baseline} stroke={AXIS} strokeWidth={0.8}/>
  {categories.map((c,n)=>n%every===0&&<text key={n} x={x0+band*(n+0.5)} y={y1+pt(3)} textAnchor="middle" dominantBaseline="hanging" fontSize={FONT} fill={INK_2}>{fit(c,band*every-pt(2))}</text>)}
  {model.type==='bar'?<Bars series={series} band={band} x0={x0} y={y} hover={hover}/>:<Lines series={series} band={band} x0={x0} y={y} hover={hover} count={categories.length}/>}
 </g>;
}

function Bars({series,band,x0,y,hover}){
 const gap=css(2),count=series.length,bar=Math.min((band*0.72-gap*(count-1))/count,css(24)),group=bar*count+gap*(count-1);
 return <g>{series.map((s,n)=>s.values.map((v,i)=>{
  if(v===null||v===0)return null;
  const left=x0+band*(i+0.5)-group/2+n*(bar+gap),top=y(Math.max(v,0)),bottom=y(Math.min(v,0));
  return <path key={`${n}-${i}`} className="chart-mark" d={barPath(left,top,bar,bottom-top,css(4),v>0)} fill={PALETTE[n]}><title>{hover(i,s)}</title></path>;
 }))}</g>;
}

function Lines({series,band,x0,y,hover,count}){
 const marker=css(4),ring=css(2);
 return <g>{series.map((s,n)=>{
  const points=s.values.map((v,i)=>v===null?null:[x0+band*(i+0.5),y(v)]);
  const runs=[];let run=[];
  for(const p of [...points,null]){if(p)run.push(p);else{if(run.length>1)runs.push(run);run=[]}}
  return <g key={n}>
   {runs.map((r,k)=><polyline key={k} points={r.map(p=>p.join(',')).join(' ')} fill="none" stroke={PALETTE[n]} strokeWidth={css(2)} strokeLinejoin="round" strokeLinecap="round"/>)}
   {points.map((p,i)=>p&&<g key={i} className="chart-mark">
    {count<=MAX_MARKERS&&<circle cx={p[0]} cy={p[1]} r={marker+ring/2} fill={PALETTE[n]} stroke={SURFACE} strokeWidth={ring}/>}
    <circle cx={p[0]} cy={p[1]} r={Math.max(marker*1.6,Math.min(band/2,css(10)))} fill="transparent"><title>{hover(i,s)}</title></circle>
   </g>)}
  </g>;
 })}</g>;
}

function Pie({model,W,H}){
 const slices=model.slices,total=slices.reduce((n,s)=>n+s.value,0),pad=pt(4);
 const diameter=Math.min(H-2*pad,W*0.48),r=diameter/2,cx=pad+r,cy=H/2;
 const at=angle=>[cx+r*Math.cos(angle),cy+r*Math.sin(angle)];
 const swatch=css(8),gap=css(6),row=pt(11),x=pad+diameter+pt(8),top=H/2-row*slices.length/2,right=Math.min(W-pad,x+150);// the legend: label, then its share
 let start=-Math.PI/2;
 return <g>
  {slices.length===1?<circle className="chart-mark" cx={cx} cy={cy} r={r} fill={PALETTE[0]}><title>{`${slices[0].label} · ${model.name}: ${slices[0].text}`}</title></circle>
   :slices.map((s,n)=>{const end=start+2*Math.PI*s.value/total,[ax,ay]=at(start),[bx,by]=at(end),large=end-start>Math.PI?1:0;start=end;
    return <path key={n} className="chart-mark" d={`M${cx},${cy}L${ax},${ay}A${r},${r} 0 ${large} 1 ${bx},${by}Z`} fill={PALETTE[n]} stroke={SURFACE} strokeWidth={css(2)} strokeLinejoin="round"><title>{`${s.label||`Row ${n+1}`} · ${model.name}: ${s.text}`}</title></path>})}
  {slices.map((s,n)=>{const share=100*s.value/total,label=share<1?'<1%':`${Math.round(share)}%`,mid=top+row*n+row/2;
   return <g key={n}><rect x={x} y={mid-swatch/2} width={swatch} height={swatch} fill={PALETTE[n]}/>
    <text x={x+swatch+gap} y={mid} dominantBaseline="central" fontSize={FONT} fill={INK}>{fit(s.label||`Row ${n+1}`,right-textWidth(label)-pt(4)-(x+swatch+gap))}</text>
    <text x={right} y={mid} textAnchor="end" dominantBaseline="central" fontSize={FONT} fill={INK_2}>{label}</text></g>})}
 </g>;
}
