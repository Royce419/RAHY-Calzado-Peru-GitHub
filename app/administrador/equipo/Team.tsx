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
            <h2>Crear cuenta individual</h2>
          </div>
        </div>
        <p>El trabajador entra desde Acceso administrativo con su correo y esta contraseña. No la envíes por un canal público.</p>
        <form onSubmit={create} className="teamForm">
          <label>Nombre<input name="name" required minLength={3} maxLength={120} placeholder="Nombre y apellido" autoComplete="off" /></label>
          <label>Correo<input name="email" type="email" required placeholder="nombre@correo.com" autoComplete="off" /></label>
          <label>Contraseña inicial<input name="password" type="password" required minLength={12} maxLength={100} autoComplete="new-password" placeholder="Mínimo 12 caracteres" /></label>
          <label>Perfil
            <select name="role" defaultValue="operator">
              <option value="operator">Trabajador — pedidos y pagos</option>
              <option value="manager">Encargado — inventario, anular y exportar</option>
            </select>
          </label>
          <button className="teamPrimary" disabled={busy} type="submit">Crear cuenta</button>
        </form>
        <ul className="teamHints">
          <li><b>Trabajador:</b> consulta, registra y actualiza pedidos y pagos.</li>
          <li><b>Encargado:</b> además anula pedidos, modifica inventario y exporta datos.</li>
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
        <p>Edita el perfil, pausa el acceso o elimina la cuenta. Desactivar o cambiar la contraseña cierra la sesión abierta.</p>
        {members.length > 0 && (
          <ul className="teamList">
            {members.map((member) => (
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
                  <button type="button" className="teamDanger" disabled={busy} onClick={() => setConfirm({type: "delete", member})}>Eliminar</button>
                </div>
              </li>
            ))}
          </ul>
        )}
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
                <option value="operator">Trabajador — pedidos y pagos</option>
                <option value="manager">Encargado — inventario, anular y exportar</option>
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
                ? "Se borra la cuenta. No podrá entrar otra vez hasta que crees un acceso nuevo."
                : confirm.type === "disable"
                  ? "Se cierra su sesión ahora. La cuenta queda pausada y puedes reactivarla después."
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
