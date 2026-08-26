export default function AdminLogin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return <main className="adminDenied" style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24}}>
    <form action="/api/admin/login" method="post" style={{width:"min(420px,100%)",padding:32,border:"1px solid #ddd",borderRadius:16,background:"white"}}>
      <small>RAHY PERÚ · ADMINISTRACIÓN</small><h1>Ingresar a pedidos</h1>
      <p>Escribe la contraseña privada configurada en Vercel.</p>
      <label style={{display:"grid",gap:8}}><b>Contraseña</b><input type="password" name="password" required autoComplete="current-password" style={{padding:14,border:"1px solid #bbb",borderRadius:8}}/></label>
      <button type="submit" style={{width:"100%",marginTop:18,padding:15,border:0,borderRadius:8,background:"#111",color:"white",fontWeight:800}}>INGRESAR</button>
    </form>
  </main>;
}
