import React,{useEffect,useLayoutEffect,useState,createContext,useContext} from 'react';import {Routes,Route,Navigate,Link,useNavigate,useLocation,useParams,useSearchParams} from 'react-router-dom';
import {LogOut,ShieldCheck,Menu,Bell,Search,Settings,ChevronDown} from 'lucide-react';
import {api} from './lib/api.js';import {Loading} from './components/UI.jsx';import {BottomSlot} from './components/BottomBar.jsx';import Avatar from './components/Avatar.jsx';import CommandMenu from './components/CommandMenu.jsx';
import {whoAmI} from './lib/whoAmI.js';
import {menuFor,homeFor,activeTool,DEAL_TOOLS,ADMIN_PAGES,OWNER_PAGES,toolHref,getLastDeal,setLastDeal,LAST_DEAL_EVENT} from './lib/menus.js';
import Login from './pages/Login.jsx';import Dashboard from './pages/Dashboard.jsx';import CreateDeal from './pages/CreateDeal.jsx';import DealWorkspace from './pages/DealWorkspace.jsx';import SellerPortal from './pages/SellerPortal.jsx';import Management from './pages/Management.jsx';import ListingExamples from './pages/ListingExamples.jsx';import Notifications,{NOTIFY_EVENT} from './pages/Notifications.jsx';import SettingsPage from './pages/Settings.jsx';import Meetings from './pages/Meetings.jsx';import Folders from './pages/Folders.jsx';import Owner from './pages/Owner.jsx';import MyDeals from './pages/MyDeals.jsx';import ComingSoon from './pages/ComingSoon.jsx';import Documents from './pages/Documents.jsx';import DealChat from './pages/DealChat.jsx';import VoiceNotes from './pages/VoiceNotes.jsx';import {ForgotPassword,ResetPassword} from './pages/AuthPages.jsx';import Walkthrough from './pages/Walkthrough.jsx';import DealSwitcher from './components/DealSwitcher.jsx';
const AuthContext=createContext(null);export const useAuth=()=>useContext(AuthContext);
// The top bar's breadcrumb slot: a deal page renders its own trail (deal › step or tool) into it with a portal.
const CrumbSlot=createContext(null);export const useCrumbSlot=()=>useContext(CrumbSlot);
// The right end of the header, for a deal page's step dots and Tools menu (one header row, like the breadcrumb slot).
const TopSlot=createContext(null);export const useTopSlot=()=>useContext(TopSlot);
// Sidebar: the prototype's role menus (lib/menus.js), each group collapsible. Search opens the search / jump menu, as
// do Ctrl+K and ⌘K. The menu is navigation only; the server enforces roles.
const MOD_KEY=typeof navigator!=='undefined'&&/Mac|iPhone|iPad/.test(navigator.userAgent)?'⌘':'Ctrl ';
function Shell({children}){const {user,logout}=useAuth(),[open,setOpen]=useState(false),[search,setSearch]=useState(false),[crumbSlot,setCrumbSlot]=useState(null),[topSlot,setTopSlot]=useState(null),[bottomSlot,setBottomSlot]=useState(null),loc=useLocation(),nav=useNavigate();useEffect(()=>setOpen(false),[loc.pathname]);
 useEffect(()=>{const on=e=>{if((e.metaKey||e.ctrlKey)&&!e.altKey&&!e.shiftKey&&(e.key||'').toLowerCase()==='k'){e.preventDefault();setSearch(v=>!v)}};window.addEventListener('keydown',on);return()=>window.removeEventListener('keydown',on)},[]);
 // The bottom bar's height (0 with no bar): the pages that fill the screen end above it.
 useLayoutEffect(()=>{if(!bottomSlot||typeof ResizeObserver==='undefined')return;const root=document.documentElement,set=()=>root.style.setProperty('--bar-h',`${bottomSlot.offsetHeight}px`);
  const ro=new ResizeObserver(set);ro.observe(bottomSlot);set();return()=>{ro.disconnect();root.style.removeProperty('--bar-h')}},[bottomSlot]);
 const groups=menuFor(user.role),current=activeTool(loc.pathname,loc.search);
 const isActive=item=>item.exact||item.to==='/deals'?loc.pathname===item.to:loc.pathname===item.to||loc.pathname.startsWith(item.to+'/');
 const dealPage=/^\/deals\/(?!new$)[^/]+$/.test(loc.pathname);const crumb=groups.flatMap(g=>g.items||[]).find(isActive)?.name||DEAL_TOOLS.find(t=>t.key===current)?.name||(loc.pathname.startsWith('/deals/')?'Deal workspace':loc.pathname==='/settings'?'Settings':loc.pathname==='/listing-examples'?'Listing examples':'Overview');
 return <div className="app-shell"><aside className={'side '+(open?'show':'')}>
  <Link to={homeFor(user.role)} className="side-brand"><span className="side-mark">D</span><span className="side-brand-text"><b>DealHack</b>{user.brand&&<small>{user.brand}</small>}</span></Link>
  <button type="button" className="side-search" onClick={()=>{setOpen(false);setSearch(true)}}><Search size={15}/><span>Search</span><kbd>{MOD_KEY}K</kbd></button>
  {groups.map(g=>g.tools?<DealTools key={g.group} label={g.group} current={current}/>:<details className="nav-group" key={g.group} open><summary className="nav-label"><span>{g.group}</span><ChevronDown size={13}/></summary><nav className="nav-list" aria-label={g.group}>{g.items.map(item=>{const Icon=item.icon,on=isActive(item);return <Link key={item.to} to={item.to} className={'nav-item'+(on?' active':'')} aria-current={on?'page':undefined}><Icon size={16}/><span>{item.name}</span></Link>})}</nav></details>)}
  <div className="side-foot">
   <div className="side-user"><Avatar name={user.name} id={user._id||user.email} size={26} round/><span className="side-user-text"><strong>{user.name}</strong><small>{user.role}{user.brand?` · ${user.brand}`:''}</small></span><Link to="/settings" className="iconbtn" title="Preferences" aria-label="Preferences"><Settings size={16}/></Link><button type="button" className="iconbtn" title="Sign out" aria-label="Sign out" onClick={async()=>{await logout();nav('/login')}}><LogOut size={16}/></button></div></div>
 </aside>{open&&<button className="overlay" aria-label="Close navigation" onClick={()=>setOpen(false)}/>}
 <div className="main-area"><header className="topbar"><div className="top-left"><button className="iconbtn mobile-menu" onClick={()=>setOpen(true)} aria-label="Open navigation"><Menu size={18}/></button><nav className="breadcrumbs" aria-label="Breadcrumb">{dealPage?<><Link to="/deals" className="crumb-link">{user.role==='broker'?'My deals':'All deals'}</Link><span className="crumb-slot" ref={setCrumbSlot}/></>:<b>{crumb}</b>}</nav></div><div className="top-right">{dealPage&&<span className="top-slot" ref={setTopSlot}/>}<span className={'environment'+(user?.workspace?.live?' live':'')}>{user?.workspace?.label||'Development workspace'}</span><BellButton/></div></header><main className="main-content"><CrumbSlot.Provider value={crumbSlot}><TopSlot.Provider value={topSlot}><BottomSlot.Provider value={bottomSlot}>{children}</BottomSlot.Provider></TopSlot.Provider></CrumbSlot.Provider></main><div className="bottom-slot" ref={setBottomSlot}/></div>
 <CommandMenu open={search} onClose={()=>setSearch(false)} role={user.role}/></div>}

// Broker "More tools": tools for the current deal (the last one opened). No picker here: tool pages carry a
// small Deal switcher in their header, and with no current deal a tool opens the deal list to choose one.
function DealTools({label,current}){const [deal,setDeal]=useState(getLastDeal);
 useEffect(()=>{const on=e=>setDeal(e.detail);window.addEventListener(LAST_DEAL_EVENT,on);return()=>window.removeEventListener(LAST_DEAL_EVENT,on)},[]);
 return <details className="nav-group" open={!!current||undefined}><summary className="nav-label"><span>{label}</span><ChevronDown size={13}/></summary>
  <small className="nav-hint">{deal?<>For <b>{deal.name}</b></>:'Open a deal first; each tool works on one deal.'}</small>
  <nav className="nav-list" aria-label={label}>{DEAL_TOOLS.map(t=>{const Icon=t.icon,on=current===t.key;return <Link key={t.key} to={toolHref(t,deal?.id)} className={'nav-item'+(on?' active':'')} aria-current={on?'page':undefined}><Icon size={16}/><span>{t.name}</span></Link>})}</nav></details>}

// /admin/:tab and /owner/:tab: an existing console page, or the ComingSoon page for an unbuilt prototype entry.
function ConsolePage({pages,base,kicker,Component}){const {tab}=useParams();const page=pages.find(p=>p.key===tab);if(!page)return <Navigate to={base} replace/>;
 const group=page.group||kicker;return page.soon?<ComingSoon kicker={group} title={page.name} description={page.soon}/>:<Component page={{...page,group}}/>}
function ToolPage(){const {tool}=useParams(),[params]=useSearchParams(),nav=useNavigate();if(tool==='documents')return <Documents dealId={params.get('deal')}/>;if(tool==='chat')return <DealChat dealId={params.get('deal')}/>;if(tool==='voice')return <VoiceNotes dealId={params.get('deal')}/>;const t=DEAL_TOOLS.find(x=>x.key===tool&&x.soon);const last=getLastDeal();const deal=last&&last.id===params.get('deal')?last:null;
 if(!t)return <Navigate to="/deals" replace/>;return <ComingSoon kicker={deal?`MORE TOOLS · ${deal.name}`:'MORE TOOLS'} title={t.name} description={t.soon} deal={deal} action={<DealSwitcher value={params.get('deal')} onChange={id=>nav(`/tools/${tool}?deal=${id}`)}/>}/>}
export default function App(){const [user,setUser]=useState(undefined);useEffect(()=>{whoAmI(api.get).then(setUser)},[]);
 async function logout(){await api.post('/auth/logout').catch(()=>{});setUser(null)}
 if(user===undefined)return <Loading/>;
 const staff=user&&(user.role==='admin'||user.role==='owner'),owner=user?.role==='owner',home=user?homeFor(user.role):'/login';
 return <AuthContext.Provider value={{user,setUser,logout}}><Routes><Route path="/seller/:token" element={<SellerPortal/>}/><Route path="/login" element={user?<Navigate to={home}/>:<Login/>}/><Route path="/forgot-password" element={<ForgotPassword/>}/><Route path="/reset-password/:uid/:token" element={<ResetPassword/>}/><Route path="/*" element={user?<Shell><Routes>
  <Route path="/dashboard" element={<Dashboard/>}/><Route path="/deals" element={<MyDeals/>}/><Route path="/deals/new" element={<CreateDeal/>}/><Route path="/deals/:dealId" element={<DealWorkspace/>}/><Route path="/tools/:tool" element={<ToolPage/>}/><Route path="/walkthrough" element={<Walkthrough/>}/>
  <Route path="/admin" element={<Navigate to="/admin/queue" replace/>}/><Route path="/admin/:tab" element={staff?<ConsolePage pages={ADMIN_PAGES} base="/admin" kicker="PRODUCTION" Component={Management}/>:<Navigate to={home}/>}/><Route path="/management" element={<Navigate to="/admin/queue" replace/>}/>
  <Route path="/owner" element={<Navigate to="/owner/approvals" replace/>}/><Route path="/owner/:tab" element={owner?<ConsolePage pages={OWNER_PAGES} base="/owner" kicker="EXECUTIVE" Component={Owner}/>:<Navigate to={home}/>}/>
  <Route path="/listing-examples" element={<ListingExamples/>}/><Route path="/notifications" element={<Notifications/>}/><Route path="/settings" element={<SettingsPage/>}/><Route path="/meetings" element={<Meetings/>}/><Route path="/folders" element={<Folders/>}/><Route path="*" element={<Navigate to={home}/>}/>
 </Routes></Shell>:<Navigate to="/login"/>}/></Routes></AuthContext.Provider>;
}

// Unread count in the top bar; refreshed every minute, on navigation, and when the Notifications page changes it.
function BellButton(){const [unread,setUnread]=useState(0),loc=useLocation();
 useEffect(()=>{let live=true;const load=()=>api.get('/notifications').then(r=>live&&setUnread(r.unread)).catch(()=>{});load();const t=setInterval(load,60000);const on=e=>setUnread(e.detail);window.addEventListener(NOTIFY_EVENT,on);return()=>{live=false;clearInterval(t);window.removeEventListener(NOTIFY_EVENT,on)}},[loc.pathname]);
 return <Link to="/notifications" className="iconbtn bell" aria-label={unread?`${unread} unread notifications`:'Notifications'} title="Notifications"><Bell size={17}/>{unread>0&&<b className="bell-count">{unread>99?'99+':unread}</b>}</Link>}
