import {LayoutDashboard,BriefcaseBusiness,Plus,ChartNoAxesColumn,Gauge,Search,FolderOpen,MessagesSquare,Mic,CircleHelp,Mail,Bell,Settings,Activity,ClipboardList,CalendarDays,Users,RefreshCcw,Palette,BookOpen,Layers,ShieldCheck,Sparkles,DollarSign,HeartPulse,FileCheck2,Video,FileSpreadsheet,Rocket} from 'lucide-react';

// Sidebar menus copied from the G1.6.2 prototype's PAGES (same groups, names and order per role).
// `soon` pages have no implementation yet and open the shared ComingSoon page; the description is the
// prototype's own page subtitle.
const LAST_DEAL_KEY='dh:lastDeal';
export const LAST_DEAL_EVENT='dh:lastdeal';
export function getLastDeal(){try{return JSON.parse(localStorage.getItem(LAST_DEAL_KEY))||null}catch{return null}}
export function setLastDeal(deal){if(!deal?._id)return;const v={id:deal._id,name:deal.companyName};localStorage.setItem(LAST_DEAL_KEY,JSON.stringify(v));window.dispatchEvent(new CustomEvent(LAST_DEAL_EVENT,{detail:v}))}
// Deal walkthrough: the step each deal was last viewed at, so the walkthrough resumes there.
export function getLastStep(dealId){const n=Number(localStorage.getItem('dh:lastStep:'+dealId));return n>=1&&n<=6?n:null}
export function setLastStep(dealId,step){if(dealId&&step>=1&&step<=6)localStorage.setItem('dh:lastStep:'+dealId,String(step))}
// Step locking: a step opens only when every step before it is done (deal.progress.step is the first step with
// something not done; a stale approval sends it back too). Step 6 also stays open while a relaunch is under way,
// because a relaunch is confirmed there.
export function maxStep(deal){return Math.min(6,Math.max(1,deal?.progress?.step||6))}
export function stepOpen(deal,n){return n<=maxStep(deal)||(n===6&&(deal?.relaunches?.length||0)>0)}
export function lockReason(deal,n){const m=maxStep(deal);return `Step ${n} opens after step ${m} is done. Next: ${deal?.progress?.nextAction||'finish the current step'}`}
export function resumeStep(deal){const last=getLastStep(deal._id);return last&&stepOpen(deal,last)?last:maxStep(deal)}

// Broker "More tools": each works on one deal. `view` opens a DealWorkspace tool, `step` a walkthrough step,
// `soon` a ComingSoon page under /tools/:tool.
export const DEAL_TOOLS=[
 {key:'financials',name:'Financial dashboard',icon:ChartNoAxesColumn,view:'financials'},
 {key:'completeness',name:'Completeness score',icon:Gauge,view:'completeness'},
 {key:'research',name:'Research & context',icon:Search,view:'research'},
 {key:'documents',name:'Documents',icon:FolderOpen,page:true},
 {key:'chat',name:'Deal AI chat',icon:MessagesSquare,page:true},
 {key:'voice',name:'Voice notes',icon:Mic,page:true},
 {key:'qna',name:'Buyer Q&A pack',icon:CircleHelp,view:'qa'},
 {key:'delivery',name:'Delivery & history',icon:Mail,view:'delivery'},
];
export function toolHref(tool,dealId){if(!dealId)return `/deals?pick=${tool.key}`;if(tool.soon||tool.page)return `/tools/${tool.key}?deal=${dealId}`;if(tool.step)return `/deals/${dealId}?step=${tool.step}`;return `/deals/${dealId}?step=2&view=${tool.view}`}

// Administrator pages under /admin/:tab. `tab` names the existing Management tab; `soon` marks an unbuilt page.
export const ADMIN_PAGES=[
 {key:'overview',name:'Production overview',icon:LayoutDashboard,tab:'overview'},
 {key:'queue',name:'Work queue',icon:Activity,tab:'queue'},
 {key:'registry',name:'Deal registry',icon:BriefcaseBusiness,tab:'registry'},
 {key:'listings',name:'Listing instructions',icon:ClipboardList,tab:'listings'},
 {key:'calendars',name:'Listing calendars',icon:CalendarDays,tab:'calendar'},
 {key:'deliveries',name:'Deliveries & email',icon:Mail,tab:'emails'},
 {key:'users',name:'Brokers & access',icon:Users,tab:'users',group:'OPERATIONS'},
 {key:'corrections',name:'Correction requests',icon:RefreshCcw,tab:'corrections',group:'OPERATIONS'},
 {key:'brands',name:'Brand settings',icon:Palette,tab:'brands',group:'OPERATIONS'},
 {key:'report',name:'Monthly report',icon:FileSpreadsheet,tab:'report',group:'OPERATIONS'},
];
// Owner pages under /owner/:tab. `tab` names the existing Owner console section.
export const OWNER_PAGES=[
 {key:'overview',name:'Global overview',icon:LayoutDashboard,tab:'overview'},
 {key:'review',name:'Deal workflow review',icon:Layers,tab:'audit'},
 {key:'approvals',name:'Approvals',icon:ShieldCheck,tab:'approvals'},
 {key:'quality',name:'Quality benchmarks',icon:Sparkles,tab:'quality'},
 {key:'learning',name:'Corrections & learning',icon:RefreshCcw,tab:'learning'},
 {key:'costs',name:'Model & cost controls',icon:DollarSign,tab:'costs'},
 {key:'report',name:'Monthly report',icon:FileSpreadsheet,tab:'report'},
 {key:'health',name:'System health',icon:HeartPulse,tab:'health'},
 {key:'calls',name:'Call services',icon:Video,tab:'calls'},
 {key:'decisions',name:'Open decisions',icon:CircleHelp,tab:'decisions',group:'GOVERNANCE'},
 {key:'rules',name:'Client workflow rules',icon:ClipboardList,tab:'rules',group:'GOVERNANCE'},
 {key:'requirements',name:'SOW requirements ledger',icon:FileCheck2,tab:'requirements',group:'GOVERNANCE'},
 {key:'launch',name:'Launch readiness',icon:Rocket,tab:'launch',group:'GOVERNANCE'},
];

const pageItems=(base,pages,group)=>pages.filter(p=>(p.group||null)===group).map(p=>({to:`${base}/${p.key}`,name:p.name,icon:p.icon}));
const notifications={to:'/notifications',name:'Notifications',icon:Bell};
export const MENUS={
 broker:[
  {group:'WORKFLOW',items:[{to:'/dashboard',name:'Home',icon:LayoutDashboard},{to:'/deals',name:'My deals',icon:BriefcaseBusiness,exact:true},{to:'/deals/new',name:'Create New Deal',icon:Plus},{to:'/meetings',name:'Meetings',icon:Video},{to:'/folders',name:'Deal folders',icon:FolderOpen},{to:'/walkthrough',name:'Deal walkthrough',icon:Layers}]},
  {group:'MORE TOOLS',tools:true},
  {group:'ACCOUNT',items:[notifications,{to:'/settings',name:'Preferences',icon:Settings}]},
 ],
 admin:[
  {group:'PRODUCTION',items:pageItems('/admin',ADMIN_PAGES,null)},
  {group:'OPERATIONS',items:[...pageItems('/admin',ADMIN_PAGES,'OPERATIONS'),{to:'/folders',name:'Deal folders',icon:FolderOpen},{to:'/listing-examples',name:'Listing examples',icon:BookOpen}]},
  {group:'ACCOUNT',items:[notifications]},
 ],
 owner:[
  {group:'EXECUTIVE',items:pageItems('/owner',OWNER_PAGES,null)},
  {group:'ACCOUNTS & BRANDS',items:[{to:'/admin/users',name:'Users & roles',icon:Users},{to:'/admin/brands',name:'Brands & organizations',icon:Palette}]},
  {group:'GOVERNANCE',items:[...pageItems('/owner',OWNER_PAGES,'GOVERNANCE'),notifications]},
 ],
};
export const menuFor=role=>MENUS[role]||MENUS.broker;
export const homeFor=role=>role==='admin'?'/admin/queue':role==='owner'?'/owner/approvals':'/dashboard';
// Highlights the More-tools entry for the current deal page (?view=), else null.
export function activeTool(pathname,search){if(pathname.startsWith('/tools/'))return pathname.split('/')[2];if(!/^\/deals\/(?!new$)[^/]+$/.test(pathname))return null;const p=new URLSearchParams(search),view=p.get('view');
 if(view)return DEAL_TOOLS.find(t=>t.view===view)?.key||null;return null}
