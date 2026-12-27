import React,{createContext,useContext} from 'react';
import {createPortal} from 'react-dom';

// The page's main buttons (D113): one bar fixed at the bottom of the main panel, the same on every page. Information is
// at the left, the buttons at the right, and the page's one black button is last. A page renders <BottomBar> anywhere;
// the app frame (App.jsx Shell) holds the place it is drawn in and publishes its height as --bar-h, so the page ends
// above the bar and the bar never covers anything. `above` is a message that must not be missed, over the buttons.
export const BottomSlot=createContext(null);

// The bar is drawn outside the page's read-only area, so the area's lock reaches it through this context: an owner who
// only reviews a deal can no more press the bar's buttons than the page's.
const BarLock=createContext(false);
export function LockArea({disabled,className='',children}){
 return <BarLock.Provider value={!!disabled}><fieldset className={('ro-fieldset '+className).trim()} disabled={disabled}>{children}</fieldset></BarLock.Provider>}

export default function BottomBar({info,above,children,label='Page actions',...props}){
 const slot=useContext(BottomSlot),locked=useContext(BarLock);
 if(!slot)return null;
 return createPortal(<fieldset className="bottom-bar ro-fieldset" disabled={locked} aria-label={label} {...props}>
  {above&&<div className="bar-above">{above}</div>}
  <div className="bar-row"><div className="bar-info">{info}</div><div className="bar-actions">{children}</div></div></fieldset>,slot)}
