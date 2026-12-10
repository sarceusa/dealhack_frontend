import React,{useEffect,useState,createContext,useContext} from 'react';import {Routes,Route,Navigate,Link,useNavigate,useLocation,useParams,useSearchParams} from 'react-router-dom';
import {LogOut,ShieldCheck,Menu,Bell} from 'lucide-react';
import {api} from './lib/api.js';import {Loading} from './components/UI.jsx';
import {menuFor,homeFor,activeTool,DEAL_TOOLS,ADMIN_PAGES,OWNER_PAGES,toolHref,getLastDeal,setLastDeal,LAST_DEAL_EVENT} from './lib/menus.js';
import Login from './pages/Login.jsx';import Dashboard from './pages/Dashboard.jsx';import CreateDeal from './pages/CreateDeal.jsx';import DealWorkspace from './pages/DealWorkspace.jsx';import SellerPortal from './pages/SellerPortal.jsx';import Management from './pages/Management.jsx';import ListingExamples from './pages/ListingExamples.jsx';import Notifications,{NOTIFY_EVENT} from './pages/Notifications.jsx';import SettingsPage from './pages/Settings.jsx';import Owner from './pages/Owner.jsx';import MyDeals from './pages/MyDeals.jsx';import ComingSoon from './pages/ComingSoon.jsx';import Documents from './pages/Documents.jsx';import {ForgotPassword,ResetPassword} from './pages/AuthPages.jsx';import Walkthrough from './pages/Walkthrough.jsx';import DealSwitcher from './components/DealSwitcher.jsx';
const AuthContext=createContext(null);export const useAuth=()=>useContext(AuthContext);
// Sidebar: the prototype's role menus (lib/menus.js). The menu is navigation only; the server enforces roles.
function Shell({children}){const {user,logout}=useAuth(),[open,setOpen]=useState(false),loc=useLocation(),nav=useNavigate();useEffect(()=>setOpen(false),[loc.pathname]);
 const groups=menuFor(user.role),current=activeTool(loc.pathname,loc.search);
 const isActive=item=>item.exact||item.to==='/deals'?loc.pathname===item.to:loc.pathname===item.to||loc.pathname.startsWith(item.to+'/');
 const crumb=groups.flatMap(g=>g.items||[]).find(isActive)?.name||DEAL_TOOLS.find(t=>t.key===current)?.name||(loc.pathname.startsWith('/deals/')?'Deal workspace':loc.pathname==='/settings'?'Settings':loc.pathname==='/listing-examples'?'Listing examples':'Overview');
 return <div className="app-shell"><aside className={'side '+(open?'show':'')}><Link to={homeFor(user.role)} className="brand"><span className="brandmark">D</span><span>DealHack<span className="brand-dot">.</span><small>BROKER PLATFORM</small></span></Link><div className="side-badge"><div className="side-avatar">{user.name?.slice(0,1)}</div><div><strong>{user.name}</strong><small>{user.role.toUpperCase()} · {user.brand}</small></div></div>
  {groups.map(g=>g.tools?<DealTools key={g.group} label={g.group} current={current}/>:<div className="side-group" key={g.group}><div className="side-label">{g.group}</div><nav className="side-links">{g.items.map(item=>{const Icon=item.icon;return <Link key={item.to} to={item.to} className={isActive(item)?'active':''} aria-current={isActive(item)?'page':undefined}><Icon size={18}/>{item.name}</Link>})}</nav></div>)}
  <div className="side-bottom"><div className="side-note"><ShieldCheck size={17}/><span><b>Integration status</b><small>{user.integrations?.ai?.configured?`AI drafting is connected (${user.integrations.ai.model}). Email and Sheets require setup.`:'AI, email, and Sheets require setup.'} Stored deal data is real.</small></span></div><button className="signout" onClick={async()=>{await logout();nav('/login')}}><LogOut size={17}/> Sign out</button></div></aside>{open&&<button className="overlay" aria-label="Close navigation" onClick={()=>setOpen(false)}/>}<div className="main-area"><header className="topbar"><div className="top-left"><button className="iconbtn mobile-menu" onClick={()=>setOpen(true)} aria-label="Open navigation"><Menu size={22}/></button><span className="breadcrumbs">DealHack <b>/</b> {crumb}</span></div><div className="top-right"><span className="environment">Development workspace</span><BellButton/><Link to="/settings" className="user-bubble" title="Account settings" aria-label="Account settings">{user.name?.slice(0,1)}</Link></div></header><main className="main-content">{children}</main></div></div>}

// Broker "More tools": tools for the current deal (the last one opened). No picker here: tool pages carry a
// small Deal switcher in their header, and with no current deal a tool opens the deal list to choose one.
function DealTools({label,current}){const [deal,setDeal]=useState(getLastDeal);
 useEffect(()=>{const on=e=>setDeal(e.detail);window.addEventListener(LAST_DEAL_EVENT,on);return()=>window.removeEventListener(LAST_DEAL_EVENT,on)},[]);
 return <details className="side-group side-more" open={!!current||undefined}><summary className="side-label">{label}</summary>
  <small className="side-hint">{deal?<>For <b>{deal.name}</b></>:'Open a deal first; each tool works on one deal.'}</small>
  <nav className="side-links">{DEAL_TOOLS.map(t=>{const Icon=t.icon;return <Link key={t.key} to={toolHref(t,deal?.id)} className={current===t.key?'active':''} aria-current={current===t.key?'page':undefined}><Icon size={18}/>{t.name}</Link>})}</nav></details>}

// /admin/:tab and /owner/:tab: an existing console page, or the ComingSoon page for an unbuilt prototype entry.
function ConsolePage({pages,base,kicker,Component}){const {tab}=useParams();const page=pages.find(p=>p.key===tab);if(!page)return <Navigate to={base} replace/>;
 const group=page.group||kicker;return page.soon?<ComingSoon kicker={group} title={page.name} description={page.soon}/>:<Component page={{...page,group}}/>}
function ToolPage(){const {tool}=useParams(),[params]=useSearchParams(),nav=useNavigate();if(tool==='documents')return <Documents dealId={params.get('deal')}/>;const t=DEAL_TOOLS.find(x=>x.key===tool&&x.soon);const last=getLastDeal();const deal=last&&last.id===params.get('deal')?last:null;
 if(!t)return <Navigate to="/deals" replace/>;return <ComingSoon kicker={deal?`MORE TOOLS · ${deal.name}`:'MORE TOOLS'} title={t.name} description={t.soon} deal={deal} action={<DealSwitcher value={params.get('deal')} onChange={id=>nav(`/tools/${tool}?deal=${id}`)}/>}/>}
export default function App(){const [user,setUser]=useState(undefined);useEffect(()=>{api.get('/auth/me').then(r=>setUser(r.user)).catch(()=>setUser(null))},[]);
 async function logout(){await api.post('/auth/logout').catch(()=>{});setUser(null)}
 if(user===undefined)return <Loading/>;
 const staff=user&&(user.role==='admin'||user.role==='owner'),owner=user?.role==='owner',home=user?homeFor(user.role):'/login';
 return <AuthContext.Provider value={{user,setUser,logout}}><Routes><Route path="/seller/:token" element={<SellerPortal/>}/><Route path="/login" element={user?<Navigate to={home}/>:<Login/>}/><Route path="/forgot-password" element={<ForgotPassword/>}/><Route path="/reset-password/:uid/:token" element={<ResetPassword/>}/><Route path="/*" element={user?<Shell><Routes>
  <Route path="/dashboard" element={<Dashboard/>}/><Route path="/deals" element={<MyDeals/>}/><Route path="/deals/new" element={<CreateDeal/>}/><Route path="/deals/:dealId" element={<DealWorkspace/>}/><Route path="/tools/:tool" element={<ToolPage/>}/><Route path="/walkthrough" element={<Walkthrough/>}/>
  <Route path="/admin" element={<Navigate to="/admin/queue" replace/>}/><Route path="/admin/:tab" element={staff?<ConsolePage pages={ADMIN_PAGES} base="/admin" kicker="PRODUCTION" Component={Management}/>:<Navigate to={home}/>}/><Route path="/management" element={<Navigate to="/admin/queue" replace/>}/>
  <Route path="/owner" element={<Navigate to="/owner/approvals" replace/>}/><Route path="/owner/:tab" element={owner?<ConsolePage pages={OWNER_PAGES} base="/owner" kicker="EXECUTIVE" Component={Owner}/>:<Navigate to={home}/>}/>
  <Route path="/listing-examples" element={<ListingExamples/>}/><Route path="/notifications" element={<Notifications/>}/><Route path="/settings" element={<SettingsPage/>}/><Route path="*" element={<Navigate to={home}/>}/>
 </Routes></Shell>:<Navigate to="/login"/>}/></Routes></AuthContext.Provider>;
}

// Unread count in the top bar; refreshed every minute, on navigation, and when the Notifications page changes it.
function BellButton(){const [unread,setUnread]=useState(0),loc=useLocation();
 useEffect(()=>{let live=true;const load=()=>api.get('/notifications').then(r=>live&&setUnread(r.unread)).catch(()=>{});load();const t=setInterval(load,60000);const on=e=>setUnread(e.detail);window.addEventListener(NOTIFY_EVENT,on);return()=>{live=false;clearInterval(t);window.removeEventListener(NOTIFY_EVENT,on)}},[loc.pathname]);
 return <Link to="/notifications" className="iconbtn bell" aria-label={unread?`${unread} unread notifications`:'Notifications'} title="Notifications"><Bell size={19}/>{unread>0&&<b className="bell-count">{unread>99?'99+':unread}</b>}</Link>}
