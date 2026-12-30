import React, { useEffect, useState } from 'react';
import { SupportSettings } from './SupportSettings';
import { createSupportApi } from '../lib/support-api.mjs';
import type { Api, Session } from '../lib/support-api.mjs';

type Props={
  apiOrigin:string;
  frontendOrigin:string;
  // These values must come from the real authenticated identity-provider
  // integration. The current legacy portal must never supply them.
  session:{sessionId:string;tenantId:string}|null;
  getSession:()=>Session|null|Promise<Session|null>;
};

function BoundPanel({apiOrigin,frontendOrigin,session,getSession}:Props & {session:NonNullable<Props['session']>}) {
  const [api,setApi]=useState<Api|null>(null);
  const [unavailable,setUnavailable]=useState(false);
  useEffect(()=>{
    let client:Api|undefined;
    setApi(null);setUnavailable(false);
    try{
      client=createSupportApi({apiOrigin,frontendOrigin,tenantId:session.tenantId,sessionId:session.sessionId,getSession});
      setApi(client);
    }catch{setUnavailable(true);}
    return ()=>client?.dispose();
  },[apiOrigin,frontendOrigin,session.tenantId,session.sessionId,getSession]);
  if(!api)return <p role="status">{unavailable?'Secure support is unavailable on this frontend.':'Preparing secure support…'}</p>;
  return <SupportSettings api={api}/>;
}

// Mount only inside the actual secure frontend after verified sign-in. Remount
// on tenant/session/origin change so credentials and prior advisory UI disappear.
// The backend still authorizes every request; this is not an access boundary.
export function SecureSupportPanel(props:Props){
  const s=props.session;
  if(!s)return <section aria-label="AI support"><h2>AI Support</h2><p>Sign in securely as an authorized HOA administrator to configure live support. Standard guides do not require AI credentials.</p></section>;
  return <BoundPanel key={JSON.stringify([props.apiOrigin,props.frontendOrigin,s.sessionId,s.tenantId])} {...props} session={s}/>;
}
