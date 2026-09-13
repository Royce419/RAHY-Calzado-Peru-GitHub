/**
 * FUNCIÓN PRINCIPAL: Contraseñas, cookies y verificación de sesiones de clientes.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const CUSTOMER_COOKIE="rahy_customer_session";
const MAX_AGE=60*60*24*7;

function secret(){const value=process.env.CUSTOMER_SESSION_SECRET||process.env.ADMIN_PASSWORD||"";if(!value)throw new Error("Falta configurar el secreto de sesión del servidor.");return value;}
function signature(payload:string){return createHmac("sha256",secret()).update(payload).digest("base64url");}
export function hashCustomerPassword(password:string,salt=randomBytes(16).toString("hex")){return {salt,hash:scryptSync(password,salt,64).toString("hex")};}
export function validCustomerPassword(password:string,salt:string,expected:string){try{const actual=scryptSync(password,salt,64);const stored=Buffer.from(expected,"hex");return actual.length===stored.length&&timingSafeEqual(actual,stored);}catch{return false;}}
export function customerSessionValue(id:string){const payload=Buffer.from(JSON.stringify({id,exp:Date.now()+MAX_AGE*1000})).toString("base64url");return `${payload}.${signature(payload)}`;}
export function customerIdFromRequest(request:Request){try{const raw=(request.headers.get("cookie")||"").split(";").map(v=>v.trim()).find(v=>v.startsWith(`${CUSTOMER_COOKIE}=`))?.slice(CUSTOMER_COOKIE.length+1);if(!raw)return null;const [payload,sig]=raw.split(".");if(!payload||!sig||signature(payload)!==sig)return null;const data=JSON.parse(Buffer.from(payload,"base64url").toString()) as {id?:string;exp?:number};return data.id&&data.exp&&data.exp>Date.now()?data.id:null;}catch{return null;}}
export function requireCustomerIdFromRequest(request:Request){const customerId=customerIdFromRequest(request);if(!customerId)throw new Error("Debes iniciar sesión o crear tu cuenta antes de comprar.");return customerId;}
export const customerCookieOptions={httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict" as const,path:"/",maxAge:MAX_AGE};
