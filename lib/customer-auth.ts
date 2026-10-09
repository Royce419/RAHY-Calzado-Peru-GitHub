/**
 * FUNCIÓN PRINCIPAL: Contraseñas, cookies y verificación de sesiones de clientes.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { createDeviceSession, deviceSessionFromRequest, SESSION_COOKIES } from "./device-sessions";

export const CUSTOMER_COOKIE=SESSION_COOKIES.customer;
const MAX_AGE=60*60*24*7;

export function hashCustomerPassword(password:string,salt=randomBytes(16).toString("hex")){return {salt,hash:scryptSync(password,salt,64).toString("hex")};}
export function validCustomerPassword(password:string,salt:string,expected:string){try{const actual=scryptSync(password,salt,64);const stored=Buffer.from(expected,"hex");return actual.length===stored.length&&timingSafeEqual(actual,stored);}catch{return false;}}
export function customerSessionValue(id:string,maxAge=MAX_AGE,request?:Request,verifiedPasswordHash?:string){return createDeviceSession("customer",id,maxAge,request,verifiedPasswordHash);}
export async function customerIdFromRequest(request:Request){return (await deviceSessionFromRequest(request,"customer"))?.subject||null;}
export async function requireCustomerIdFromRequest(request:Request){const customerId=await customerIdFromRequest(request);if(!customerId)throw new Error("Debes iniciar sesión o crear tu cuenta antes de comprar.");return customerId;}
export const customerCookieOptions={httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict" as const,path:"/",maxAge:MAX_AGE};
