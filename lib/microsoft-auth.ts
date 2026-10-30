export function microsoftConfig(){
 const clientId=process.env.MICROSOFT_CLIENT_ID?.trim(),clientSecret=process.env.MICROSOFT_CLIENT_SECRET?.trim();
 return clientId&&clientSecret?{clientId,clientSecret,redirectUri:process.env.MICROSOFT_REDIRECT_URI?.trim()||'https://rahy-peru.com/api/customer/microsoft/callback'}:null;
}
export async function exchangeMicrosoftCode(code:string,verifier:string){
 const config=microsoftConfig();if(!config)throw new Error('Microsoft unavailable');
 const response=await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:config.clientId,client_secret:config.clientSecret,redirect_uri:config.redirectUri,grant_type:'authorization_code',code_verifier:verifier,scope:'openid email profile'}),signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw new Error('Microsoft token rejected');
 const token=await response.json();if(typeof token.access_token!=='string'||token.token_type?.toLowerCase()!=='bearer')throw new Error('Invalid Microsoft token');
 const identity=await fetch('https://graph.microsoft.com/oidc/userinfo',{headers:{Authorization:`Bearer ${token.access_token}`},cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!identity.ok)throw new Error('Microsoft profile rejected');
 const profile=await identity.json();
 if(typeof profile.sub!=='string'||!profile.sub||profile.sub.length>255)throw new Error('Invalid Microsoft subject');
 // Microsoft email claims aren't proof of mailbox ownership. Never use them
 // to link an existing customer without our separate email-code verification.
 return {sub:profile.sub,name:typeof profile.name==='string'?profile.name.trim().slice(0,120):'',email:typeof profile.email==='string'&&profile.email.length<=160&&/^\S+@\S+\.\S+$/.test(profile.email)?profile.email.toLowerCase():''};
}
