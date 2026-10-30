import {headers} from 'next/headers';
import Link from 'next/link';
import {readAccessCookie,MICROSOFT_PROFILE_COOKIE} from '../../../lib/customer-access';
import EmailAccess from './EmailAccess';
export const dynamic='force-dynamic';
export const metadata={title:'Entrar con un código',robots:{index:false,follow:false}};
export default async function EmailAccessPage(){
 const profile=readAccessCookie<{sub:string;email?:string}>(new Request('http://localhost',{headers:await headers()}),MICROSOFT_PROFILE_COOKIE);
 return <main className="rahyLegalPage"><Link href="/mi-cuenta">← Volver a mi cuenta</Link><h1>{profile?'Completa el acceso con Microsoft':'Entrar con un código'}</h1><EmailAccess microsoft={Boolean(profile)} initialEmail={profile?.email||''}/></main>;
}
