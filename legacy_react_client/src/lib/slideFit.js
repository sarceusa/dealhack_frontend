// The CIM viewer's slide height (D96): the viewer's inner height less the notices, pager and rows shown with the slide,
// never under MIN_SLIDE (then the viewer scrolls). null until the viewer has a size.
export const MIN_SLIDE = 180;

export function slideHeight(inner, others){
  if(!(inner > 0))return null;
  const used = (others || []).reduce((sum, h) => sum + (Number(h) || 0), 0);
  return Math.max(MIN_SLIDE, Math.floor(inner - used));
}

// Measure a viewer element and set --fit-h on it (only where the viewer is a fixed-height box: container-type size).
export function fitViewer(viewer){
  if(!viewer)return;
  const style = getComputedStyle(viewer);
  if(style.containerType !== 'size'){ viewer.style.removeProperty('--fit-h'); return; }
  const inner = viewer.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  const others = [...viewer.children].filter(c => !c.classList.contains('cim-frame')).map(c => {
    const s = getComputedStyle(c);
    return s.display === 'none' || s.position === 'fixed' || s.position === 'absolute' ? 0
      : c.getBoundingClientRect().height + parseFloat(s.marginTop) + parseFloat(s.marginBottom);
  });
  const height = slideHeight(inner, others);
  if(height == null)viewer.style.removeProperty('--fit-h');
  else viewer.style.setProperty('--fit-h', `${height}px`);
}
