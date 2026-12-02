/**
 * FUNCIÓN PRINCIPAL: Generación y validación de códigos temporales de autenticación adicional.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { createCipheriv,createDecipheriv,createHash,createHmac,randomBytes,timingSafeEqual } from "node:crypto";
const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function key(){return createHash("sha256").update(process.env.CUSTOMER_SESSION_SECRET||process.env.ADMIN_PASSWORD||"").digest()}
export function totpSecret(){const bytes=randomBytes(20);let bits="";for(const byte of bytes)bits+=byte.toString(2).padStart(8,"0");let out="";for(let i=0;i<bits.length;i+=5)out+=alphabet[parseInt(bits.slice(i,i+5).padEnd(5,"0"),2)];return out}
function decode(secret:string){let bits="";for(const char of secret.replace(/=+$/,"")){const index=alphabet.indexOf(char.toUpperCase());if(index<0)throw new Error("Secret inválido");bits+=index.toString(2).padStart(5,"0")}const bytes=[];for(let i=0;i+8<=bits.length;i+=8)bytes.push(parseInt(bits.slice(i,i+8),2));return Buffer.from(bytes)}
function token(secret:string,counter:number){const buffer=Buffer.alloc(8);buffer.writeBigUInt64BE(BigInt(counter));const digest=createHmac("sha1",decode(secret)).update(buffer).digest(),offset=digest[digest.length-1]&15;return String((digest.readUInt32BE(offset)&0x7fffffff)%1_000_000).padStart(6,"0")}
export function verifyTotp(secret:string,value:string){if(!/^\d{6}$/.test(value))return false;const counter=Math.floor(Date.now()/30000);return [-1,0,1].some(delta=>{const expected=Buffer.from(token(secret,counter+delta));const actual=Buffer.from(value);return expected.length===actual.length&&timingSafeEqual(expected,actual)})}
export function encryptTotp(secret:string){const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",key(),iv),data=Buffer.concat([cipher.update(secret,"utf8"),cipher.final()]);return `${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${data.toString("base64url")}`}
export function decryptTotp(value:string){const [iv,tag,data]=value.split(".");const decipher=createDecipheriv("aes-256-gcm",key(),Buffer.from(iv,"base64url"),{authTagLength:16});decipher.setAuthTag(Buffer.from(tag,"base64url"));return Buffer.concat([decipher.update(Buffer.from(data,"base64url")),decipher.final()]).toString("utf8")}
export function recoveryHash(code:string){return createHmac("sha256",key()).update(code.toUpperCase()).digest("hex")}
