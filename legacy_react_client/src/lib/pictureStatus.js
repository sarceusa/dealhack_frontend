// What the Images panel says about each placed picture (D94, D97).
// The saved version's reasons stay true while the pictures on their page are unchanged (the server drops the others and
// lists changed placements as pending); unsaved page edits can change a page's layout, so then only a size reason holds.
export function liveReasons(unshown,dirty){
 const all=unshown||{};
 return dirty?Object.fromEntries(Object.entries(all).filter(([,why])=>/^too small/.test(why))):all;
}

// use: the picture's placement; place: its slide or page name, when the page still exists; hidden: why the CIM leaves it out;
// pending: placed since the version was drawn, so it is not in the CIM until the images are applied.
export function pictureLabel({use,place,hidden,pending}){
 if(use==='cover')return pending?'For the cover · not applied yet':'On cover';
 if(use==='logo')return pending?'Company logo · not applied yet':'Company logo';
 if(!use)return '';
 if(!place)return 'Page removed';
 if(hidden)return `Not shown on ${place}`;
 return pending?`For ${place} · not applied yet`:`On ${place}`;
}
