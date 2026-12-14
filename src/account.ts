import { loadClerkJSScript, loadClerkUIScript } from '@clerk/shared/loadClerkJsScript'
import type { BrowserClerk, ClerkUIConstructor } from '@clerk/shared/types'

type ClerkWindow=Window & {
  Clerk:BrowserClerk
  __internal_ClerkUICtor:ClerkUIConstructor
}

export type Account={headers:()=>Promise<Record<string,string>>,signedIn:boolean}
const guest:Account={headers:async()=>({}),signedIn:false}

export async function account():Promise<Account|null>{
  const config=await fetch('/api/config',{signal:AbortSignal.timeout(6000),cache:'no-store'})
  if(!config.ok)throw new Error('Configuration unavailable')
  // A static Vite preview has no authentication or save API.
  if(config.headers.get('Content-Type')?.includes('text/html'))return null
  const {publishableKey}=await config.json()
  if(!publishableKey)return guest
  const button=document.querySelector<HTMLButtonElement>('#sign-in')!
  const profile=document.querySelector<HTMLDivElement>('#user-button')!
  try{
    const scripts={publishableKey,scriptLoadTimeout:6000}
    await Promise.all([loadClerkJSScript(scripts),loadClerkUIScript(scripts)])
    const {Clerk:clerk,__internal_ClerkUICtor:ClerkUI}=window as unknown as ClerkWindow
    await clerk.load({
      ui:{ClerkUI},afterSignOutUrl:'/',telemetry:false,
      appearance:{variables:{colorPrimary:'#1a5949',fontFamily:'Manrope, sans-serif',borderRadius:'1rem'}},
    })
    const id=clerk.session?.id
    if(id){
      profile.hidden=false
      clerk.mountUserButton(profile)
    }else{
      button.hidden=false
      button.onclick=()=>clerk.openSignIn()
    }
    // Each open scene is bound to one session. Re-open on sign-in, sign-out
    // or an account switch before any new owner's data can be saved.
    clerk.addListener(({session})=>{
      if(session?.id!==id)location.reload()
    })
    return {
      signedIn:!!id,
      async headers():Promise<Record<string,string>>{
        const session=clerk.session
        if(session?.id!==id)throw new Error('Session changed')
        if(!session)return {}
        const token=await session.getToken()
        if(!token || clerk.session?.id!==id)throw new Error('Sign in again')
        return {Authorization:'Bearer '+token}
      },
    }
  }catch{
    button.hidden=false
    button.querySelector('span')!.textContent='Retry sign in'
    button.title='Sign in unavailable. Reload to retry.'
    button.onclick=()=>location.reload()
    // Only access the independent guest habitat if Clerk is unavailable.
    return guest
  }
}
