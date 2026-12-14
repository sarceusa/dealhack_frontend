// Free stock photos (Unsplash, D52): the same minimum sizes as the server (collateral/images.MIN_SIZE), so a photo too
// small for the slot is marked before the broker adds it.
export const MIN_SIZE={cover:[1000,900],page:[700,800]};

export function fitsSlot(photo,slot){
 const [w,h]=MIN_SIZE[slot==='cover'?'cover':'page'];
 return Number(photo?.width)>=w&&Number(photo?.height)>=h;
}
