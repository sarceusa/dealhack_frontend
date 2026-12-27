// Who is signed in, asked once when the app opens. A server error or a lost connection says nothing about the session, so it
// is asked again a few times; showing the sign-in page at the first hiccup made a signed-in broker look signed out.
export async function whoAmI(get,wait=ms=>new Promise(r=>setTimeout(r,ms))){
 for(let tries=1;;tries++){
  try{return (await get('/auth/me')).user||null}
  catch(e){if(tries>=4||(e.status&&e.status<500))return null;await wait(500*tries)}
 }
}
