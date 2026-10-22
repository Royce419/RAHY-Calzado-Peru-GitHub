/**
 * FUNCIÓN PRINCIPAL: Interfaz de acceso y registro de clientes que se muestra desde la tienda.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import {readApiJson} from "../lib/read-api-json";
import Link from "next/link";
import {FormEvent,useEffect,useState} from "react";
type Customer={name:string;email:string;isOwner?:boolean};type Mode="login"|"register"|"recover"|"reset";
export default function CustomerAccount({initialOpen=false}:{initialOpen?:boolean}={}){
 const [showPassword,setShowPassword]=useState(false),[open,setOpen]=useState(initialOpen),[mode,setMode]=useState<Mode>("login"),[customer,setCustomer]=useState<Customer|null>(null),[error,setError]=useState(""),[notice,setNotice]=useState(""),[working,setWorking]=useState(false),[recoveryEmail,setRecoveryEmail]=useState("");
 useEffect(()=>{
  const openAccount=()=>setOpen(true);
  window.addEventListener("rahy:open-account",openAccount);
  return ()=>window.removeEventListener("rahy:open-account",openAccount);
 },[]);
 useEffect(()=>{
  if(!open)return;
  const closeOnEscape=(event:KeyboardEvent)=>{if(event.key==="Escape")setOpen(false)};
  window.addEventListener("keydown",closeOnEscape);
  return ()=>window.removeEventListener("keydown",closeOnEscape);
 },[open]);
 useEffect(()=>{fetch("/api/customer/me",{cache:"no-store"}).then(async r=>{const data=await readApiJson(r);if(!r.ok)throw new Error(data.error||"No pudimos consultar tu cuenta.");return data;}).then(r=>{setCustomer(r.customer||null);window.dispatchEvent(new CustomEvent("rahy:customer-changed",{detail:{customer:r.customer||null}}))}).catch(()=>setError("No pudimos consultar tu sesión. Inténtalo nuevamente en unos minutos."))},[]);
 function changeMode(next:Mode){if(working)return;setShowPassword(false);setMode(next);setError("");setNotice("")}
 async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();setWorking(true);setError("");setNotice("");const form=event.currentTarget,data=Object.fromEntries(new FormData(form));try{
  if(mode==="recover"||mode==="reset"){const response=await fetch("/api/customer/password",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...data,email:mode==="reset"?recoveryEmail:data.email,action:mode==="recover"?"request":"reset"})}),result=await readApiJson(response);if(!response.ok)throw new Error(result.error||"No se pudo recuperar la cuenta.");setNotice(result.message);if(mode==="recover"){setRecoveryEmail(String(data.email).trim().toLowerCase());setMode("reset")}else setMode("login");form.reset();return}
  const response=await fetch("/api/customer/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...data,action:mode})}),result=await readApiJson(response);if(!response.ok)throw new Error(result.error||"No se pudo ingresar.");setCustomer(result.customer);window.dispatchEvent(new CustomEvent("rahy:customer-changed",{detail:{customer:result.customer||null}}));form.reset();
 }catch(cause){setError(cause instanceof Error?cause.message:"No se pudo continuar.")}finally{setWorking(false)}}
 async function logout(){
  if(working)return;
  setWorking(true);setError("");
  try{
   const response=await fetch("/api/customer/me",{method:"DELETE"});
   const result=await readApiJson(response);
   if(!response.ok)throw new Error(result.error||"No se pudo cerrar tu sesión. Inténtalo nuevamente.");
   setCustomer(null);setMode("login");setShowPassword(false);setNotice("");
   window.dispatchEvent(new CustomEvent("rahy:customer-changed",{detail:{customer:null}}));
  }catch(cause){setError(cause instanceof Error?cause.message:"No se pudo cerrar tu sesión. Inténtalo nuevamente.");}
  finally{setWorking(false);}
 }
 return <><button type="button" className="accountButton" aria-label="Mi cuenta" onClick={()=>setOpen(true)}><span aria-hidden="true">●</span>{customer&&<i/>}</button>{open&&<div className="accountOverlay" onMouseDown={e=>{if(e.target===e.currentTarget)setOpen(false)}}><aside className="accountDrawer accountRefresh" role="dialog" aria-modal="true" aria-labelledby="accountTitle"><button className="accountClose" onClick={()=>setOpen(false)} aria-label="Cerrar">×</button><div className="accountBrand"><b>RAHY</b><span/>MI CUENTA</div>{customer?<div className="accountLogged"><small>BIENVENIDO A RAHY PERÚ</small><h2 id="accountTitle">Hola, {customer.name.split(" ")[0]}</h2><p>{customer.email}</p>{customer.isOwner&&<Link prefetch={false} href="/administrador">ADMINISTRADOR <b>→</b></Link>}<Link href="/mis-pedidos">MIS PEDIDOS <b>→</b></Link><Link href="/admin-pedidos/seguridad">DISPOSITIVOS Y SESIONES <b>→</b></Link><button onClick={logout} disabled={working}>{working?"CERRANDO SESIÓN…":"CERRAR SESIÓN"}</button>{error&&<p className="accountError" role="alert">{error}</p>}</div>:<><small className="accountEyebrow">TU CUENTA · RAHY PERÚ</small><h2 id="accountTitle">{mode==="recover"||mode==="reset"?"Recupera tu acceso":mode==="register"?"Tu próximo paso empieza aquí":"Qué bueno verte de nuevo"}</h2><p className="accountIntro">{mode==="recover"?"Te enviaremos un código de 6 números a tu correo.":mode==="reset"?`Escribe el código enviado a ${recoveryEmail}. Vence en 10 minutos. Revisa también spam.`:mode==="register"?"Crea tu cuenta para comprar y seguir tus pedidos en un solo lugar.":"Ingresa a tu cuenta y sigue encontrando el calzado que va contigo."}</p>{(mode==="login"||mode==="register")&&<div className="accountTabs"><button className={mode==="login"?"active":""} onClick={()=>changeMode("login")}>INICIAR SESIÓN</button><button className={mode==="register"?"active":""} onClick={()=>changeMode("register")}>CREAR CUENTA</button></div>}<form onSubmit={submit}>{mode==="register"&&<><label>NOMBRE COMPLETO *<input name="fullName" placeholder="Tus nombres y apellidos" required autoComplete="name"/></label><div className="accountTwo"><label>DNI *<input name="dni" inputMode="numeric" pattern="\d{8}" maxLength={8} required/></label><label>TELÉFONO *<input name="phone" autoComplete="tel" placeholder="999 999 999" inputMode="tel" required/></label></div></>}{mode!=="reset"&&<label>CORREO ELECTRÓNICO *<input name="email" type="email" placeholder="tucorreo@gmail.com" required autoComplete={mode==="recover"?"email":"username"}/></label>}{mode==="reset"&&<label>CÓDIGO DE 6 NÚMEROS *<input name="code" inputMode="numeric" pattern="\d{6}" autoComplete="one-time-code" maxLength={6} required/></label>}{mode!=="recover"&&<label>{mode==="reset"?"NUEVA CONTRASEÑA *":"CONTRASEÑA *"}<span className="accountPassword"><input name="password" type={showPassword?"text":"password"} placeholder={mode==="login"?"Ingresa tu contraseña":"Mínimo 8 caracteres"} minLength={8} required autoComplete={mode==="login"?"current-password":"new-password"}/><button type="button" aria-label={showPassword?"Ocultar contraseña":"Mostrar contraseña"} aria-pressed={showPassword} onClick={()=>setShowPassword(!showPassword)}>{showPassword?"Ocultar":"Ver"}</button></span></label>}{error&&<p className="accountError" role="alert">{error}</p>}{notice&&<p className="accountNotice" role="status">{notice}</p>}<button className="accountSubmit" disabled={working}>{working?"PROCESANDO…":mode==="login"?"INICIAR SESIÓN":mode==="register"?"CREAR MI CUENTA":mode==="recover"?"ENVIAR CÓDIGO":"CAMBIAR CONTRASEÑA"}</button>{mode==="login"&&<button type="button" className="forgotPassword" onClick={()=>changeMode("recover")}>¿OLVIDASTE TU CONTRASEÑA?</button>}{mode==="reset"&&<button type="button" className="forgotPassword" disabled={working} onClick={()=>changeMode("recover")}>SOLICITAR OTRO CÓDIGO O CAMBIAR CORREO</button>}{(mode==="recover"||mode==="reset")&&<button type="button" className="forgotPassword" onClick={()=>changeMode("login")}>VOLVER A INICIAR SESIÓN</button>}</form><div className="accountFootnote"><span aria-hidden="true">✓</span> Tus pedidos, siempre a mano.</div></>}</aside></div>}</>;
}
