/**
 * FUNCIÓN PRINCIPAL: Interfaz para gestionar integrantes del equipo y sus permisos.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import {useState, type FormEvent} from "react";
import {useRouter} from "next/navigation";

type Member = {id: string; name: string; email: string; role: string; active: boolean};
type Confirm = {type: "disable" | "enable" | "delete"; member: Member};

function roleLabel(role: string) {
  return role === "manager" ? "Encargado" : "Trabajador";
}
function initial(name: string) {
  return (name.trim()[0] || "?").toUpperCase();
}

export default function Team({members}: {members: Member[]}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<Member | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [search,setSearch]=useState("");
  const [status,setStatus]=useState("all");
  const [showPassword,setShowPassword]=useState(false);
  const visibleMembers=members.filter(member=>
    `${member.name} ${member.email}`.toLocaleLowerCase("es").includes(search.trim().toLocaleLowerCase("es")) &&
    (status==="all"||(status==="active"?member.active:!member.active))
  );
  const activeCount = members.filter((member) => member.active).length;

  async function send(body: object, success: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/owner/team", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)});
      const data = await response.json() as {error?: string};
      if (!response.ok) throw new Error(data.error || "No se pudo guardar.");
      router.refresh();
      setNotice(success);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = Object.fromEntries(new FormData(form));
    if (await send(payload, "Cuenta creada. Entrega la contraseña al trabajador.")) form.reset();
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const password = String(data.password || "");
    if (await send({action: "update", id: editing.id, name: data.name, email: data.email, role: data.role, password}, password ? "Perfil actualizado. El trabajador debe volver a iniciar sesión." : "Perfil actualizado.")) {
      setEditing(null);
    }
  }

  async function applyConfirm() {
    if (!confirm) return;
    const {type, member} = confirm;
    const ok = type === "delete"
      ? await send({action: "delete", id: member.id}, `Se eliminó el acceso de ${member.name}.`)
      : type === "disable"
        ? await send({action: "disable", id: member.id}, `Se desactivó el acceso de ${member.name}.`)
        : await send({action: "enable", id: member.id}, `Se reactivó el acceso de ${member.name}.`);
    if (ok) setConfirm(null);
  }

  return (
    <>
      <section className="ownerStats">
        <article>
          <div className="ownerMetricLabel"><span>Cuentas del equipo</span><i aria-hidden="true">♙</i></div>
          <strong>{members.length}</strong>
          <small>Trabajadores y encargados registrados</small>
        </article>
        <article>
          <div className="ownerMetricLabel"><span>Accesos activos</span><i aria-hidden="true">✓</i></div>
          <strong>{activeCount}</strong>
          <small>Pueden entrar al panel de pedidos</small>
        </article>
        <article>
          <div className="ownerMetricLabel"><span>Accesos desactivados</span><i aria-hidden="true">⊘</i></div>
          <strong>{members.length - activeCount}</strong>
          <small>Cuentas pausadas, listas para reactivar o eliminar</small>
        </article>
      </section>

      <section className="ownerSection teamCreate">
        <div className="ownerSectionHeading">
          <div>
            <p>NUEVO ACCESO</p>
            <h2>Añadir integrante</h2>
          </div>
        </div>
        <p>Completa sus datos y elige qué podrá gestionar en RAHY.</p>
        <form onSubmit={create} className="teamForm">
          <label>Nombre<input name="name" required minLength={3} maxLength={120} placeholder="Nombre y apellido" autoComplete="off" /></label>
          <label>Correo<input name="email" type="email" required placeholder="nombre@correo.com" autoComplete="off" /></label>
          <label>Contraseña inicial<span className="teamPassword"><input name="password" type={showPassword?"text":"password"} required minLength={12} maxLength={100} autoComplete="new-password" placeholder="Mínimo 12 caracteres" /><button type="button" aria-pressed={showPassword} onClick={()=>setShowPassword(!showPassword)}>{showPassword?"Ocultar":"Mostrar"}</button></span></label>
          <label>Perfil
            <select name="role" defaultValue="operator">
              <option value="operator">Trabajador</option>
              <option value="manager">Encargado</option>
            </select>
          </label>
          <div className="teamFormFooter"><span>Usará este correo para ingresar al panel.</span><button className="teamPrimary" disabled={busy} type="submit">{busy?"Guardando…":"Crear acceso"}</button></div>
        </form>
        <ul className="teamHints">
          <li><b>Trabajador:</b> consulta, registra y actualiza pedidos y pagos.</li>
          <li><b>Encargado:</b> además agrega y gestiona calzados, anula pedidos, modifica inventario y exporta datos.</li>
        </ul>
      </section>

      {error && <p className="teamAlert" role="alert">{error}</p>}
      {notice && <p className="teamNotice" role="status">{notice}</p>}

      <section className="ownerSection">
        <div className="ownerSectionHeading">
          <div>
            <p>DIRECTORIO</p>
            <h2>Cuentas del equipo</h2>
          </div>
          <span className="ownerBadge">{members.length} {members.length === 1 ? "cuenta" : "cuentas"}</span>
        </div>
        <p>Edita el perfil, pausa el acceso o retira al integrante del equipo. Al desactivar o retirar su acceso, pierde todos los permisos administrativos: registrar, agregar calzados y gestionar pedidos e inventario. Puede seguir viendo el catálogo como cliente.</p>
        <div className="teamToolbar">
          <label>Buscar integrante<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Nombre o correo" /></label>
          <label>Estado<select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Todos los accesos</option><option value="active">Activos</option><option value="inactive">Desactivados</option></select></label>
        </div>
        <p className="teamResultCount" role="status">{visibleMembers.length} de {members.length} integrantes</p>
        {visibleMembers.length > 0 && (
          <ul className="teamList">
            {visibleMembers.map((member) => (
              <li key={member.id} className={member.active ? "teamCard" : "teamCard teamCardMuted"}>
                <span className="teamAvatar" aria-hidden="true">{initial(member.name)}</span>
                <div className="teamIdentity">
                  <b>{member.name}</b>
                  <small>{member.email}</small>
                </div>
                <div className="teamMeta">
                  <span className={member.role === "manager" ? "teamPill teamPillManager" : "teamPill"}>{roleLabel(member.role)}</span>
                  <span className={member.active ? "teamStatus" : "teamStatus teamStatusOff"}>{member.active ? "Activo" : "Desactivado"}</span>
                </div>
                <div className="teamActions">
                  <button type="button" disabled={busy} onClick={() => { setEditing(member); setError(""); }}>Editar</button>
                  {member.active
                    ? <button type="button" disabled={busy} onClick={() => setConfirm({type: "disable", member})}>Desactivar</button>
                    : <button type="button" disabled={busy} onClick={() => setConfirm({type: "enable", member})}>Reactivar</button>}
                  <button type="button" className="teamDanger" disabled={busy} onClick={() => setConfirm({type: "delete", member})}>Retirar del equipo</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {members.length>0&&!visibleMembers.length&&<div className="ownerEmpty"><h3>No encontramos coincidencias</h3><p>Prueba otro nombre o cambia el estado seleccionado.</p><button className="teamPrimary" onClick={()=>{setSearch("");setStatus("all");}}>Limpiar filtros</button></div>}
        {!members.length && (
          <div className="ownerEmpty">
            <span aria-hidden="true">♙</span>
            <h3>Aún no hay trabajadores</h3>
            <p>Crea la primera cuenta para que tu equipo entre al panel de pedidos con su propio correo.</p>
          </div>
        )}
      </section>

      {editing && (
        <div className="teamOverlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setEditing(null); }}>
          <form className="teamDialog" onSubmit={saveEdit} role="dialog" aria-labelledby="teamEditTitle" aria-modal="true">
            <p>EDITAR PERFIL</p>
            <h2 id="teamEditTitle">Datos de {editing.name}</h2>
            <label>Nombre<input name="name" defaultValue={editing.name} required minLength={3} maxLength={120} /></label>
            <label>Correo<input name="email" type="email" defaultValue={editing.email} required /></label>
            <label>Perfil
              <select name="role" defaultValue={editing.role === "manager" ? "manager" : "operator"}>
                <option value="operator">Trabajador</option>
                <option value="manager">Encargado</option>
              </select>
            </label>
            <label>Nueva contraseña <span>(opcional)</span>
              <input name="password" type="password" minLength={12} maxLength={100} autoComplete="new-password" placeholder="Déjala vacía para no cambiarla" />
            </label>
            <div className="teamDialogActions">
              <button type="button" disabled={busy} onClick={() => setEditing(null)}>Cancelar</button>
              <button className="teamPrimary" disabled={busy} type="submit">Guardar cambios</button>
            </div>
          </form>
        </div>
      )}

      {confirm && (
        <div className="teamOverlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setConfirm(null); }}>
          <div className="teamDialog" role="dialog" aria-labelledby="teamConfirmTitle" aria-modal="true">
            <p>{confirm.type === "delete" ? "ELIMINAR ACCESO" : confirm.type === "disable" ? "DESACTIVAR ACCESO" : "REACTIVAR ACCESO"}</p>
            <h2 id="teamConfirmTitle">
              {confirm.type === "delete" ? `¿Eliminar a ${confirm.member.name}?` : confirm.type === "disable" ? `¿Desactivar a ${confirm.member.name}?` : `¿Reactivar a ${confirm.member.name}?`}
            </h2>
            <p className="teamConfirmCopy">
              {confirm.type === "delete"
                ? "Se cierra su sesión y se elimina su acceso administrativo. Ya no podrá registrar, agregar calzados ni gestionar pedidos o inventario. Podrá ver el catálogo como cliente. Si ya tiene una cuenta de cliente, se conserva; si no, puede registrarse en la tienda."
                : confirm.type === "disable"
                  ? "Se cierra su sesión y pierde todos los permisos administrativos. Solo podrá ver el catálogo como cliente. Su acceso al equipo queda pausado y puedes reactivarlo después."
                  : "Volverá a poder entrar al panel de pedidos con su correo y contraseña."}
            </p>
            <div className="teamDialogActions">
              <button type="button" disabled={busy} onClick={() => setConfirm(null)}>Cancelar</button>
              <button type="button" className={confirm.type === "enable" ? "teamPrimary" : "teamDanger"} disabled={busy} onClick={() => void applyConfirm()}>
                {confirm.type === "delete" ? "Eliminar acceso" : confirm.type === "disable" ? "Desactivar" : "Reactivar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
