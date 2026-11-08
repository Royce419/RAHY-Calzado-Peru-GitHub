import {randomUUID} from "node:crypto";
import {isAdminRequest} from "../../../../lib/admin-auth";
import {staffFromRequest} from "../../../../lib/staff-auth";
import {ownerRequest} from "../../../../lib/owner-request";
import {checkMutationRequest, readFormBody, RequestBodyError} from "../../../../lib/request-security";
import {TEAM_MESSAGE_MAX_LENGTH, teamFileName, validateTeamFile} from "../../../../lib/team-files";
import {findTeamFile, listTeamFiles, saveTeamFile, ensureTeamFilesTable} from "../../../../db/team-files";
import {readTeamFile, removeTeamFile, storeTeamFile} from "../../../../lib/team-file-storage";

export const dynamic = "force-dynamic";
const headers = {"Cache-Control": "private, no-store"};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function failure(error: string, status: number) {return Response.json({error}, {status, headers});}

export async function GET(request: Request) {
  try {
    if (!await isAdminRequest(request)) return failure("Acceso exclusivo del equipo. Inicia sesión de nuevo.", 403);
    const url = new URL(request.url);
    if (url.searchParams.has("download")) {
      const id = url.searchParams.get("download") || "";
      if (!uuid.test(id)) return failure("Archivo inválido.", 400);
      const file = await findTeamFile(id);
      if (!file?.file_key) return failure("Archivo no encontrado.", 404);
      const object = await readTeamFile(file.file_key);
      if (!object?.stream) return failure("El archivo ya no está disponible.", 404);
      const name = encodeURIComponent(teamFileName(file.file_name)).replace(/['()*]/g, char => `%${char.charCodeAt(0).toString(16)}`);
      return new Response(object.stream, {headers: {...headers,
        "Content-Type": "application/octet-stream", "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Content-Disposition": `attachment; filename="archivo-equipo"; filename*=UTF-8''${name}`,
      }});
    }
    const before = url.searchParams.get("before");
    if (before !== null && !uuid.test(before)) return failure("Página inválida.", 400);
    return Response.json(await listTeamFiles(before), {headers});
  } catch {return failure("No se pudo consultar el espacio del equipo. Inténtalo de nuevo.", 503);}
}

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  let uploadedKey = "";
  try {
    if (!await isAdminRequest(request)) return failure("Acceso exclusivo del equipo. Inicia sesión de nuevo.", 403);
    const staff = await staffFromRequest(request);
    const authorName = staff?.name || (await ownerRequest(request) ? "Propietario" : "Administración");
    const form = await readFormBody(request);
    const value = form.get("message");
    const message = typeof value === "string" ? value.trim() : "";
    if (message.length > TEAM_MESSAGE_MAX_LENGTH) return failure("El mensaje supera los 2000 caracteres.", 400);
    const valueFile = form.get("file");
    if (valueFile !== null && !(valueFile instanceof File)) return failure("Archivo inválido.", 400);
    const file = valueFile instanceof File && valueFile.name ? valueFile : null;
    if (!message && !file) return failure("Escribe un mensaje o selecciona un archivo.", 400);
    if (file) {
      const error = validateTeamFile(file);
      if (error) return failure(error, 400);
    }
    // Check the schema before uploading; clean up private storage if recording fails.
    await ensureTeamFilesTable();
    const id = randomUUID();
    const fileKey = file ? `team-files/${id}` : "";
    if (file) {await storeTeamFile(fileKey, file); uploadedKey = fileKey;}
    const item = await saveTeamFile({id, authorName: authorName.slice(0, 120), message,
      fileName: file ? teamFileName(file.name) : "", fileKey, fileSize: file?.size || 0});
    uploadedKey = "";
    return Response.json({item}, {status: 201, headers});
  } catch (error) {
    if (uploadedKey) await removeTeamFile(uploadedKey).catch(() => {});
    if (error instanceof RequestBodyError) return failure("El envío supera el límite permitido o tardó demasiado.", 413);
    if (error instanceof TypeError || error instanceof SyntaxError) return failure("No se pudo leer el envío. Vuelve a seleccionar el archivo.", 400);
    return failure("No se pudo compartir. Comprueba la conexión y el almacenamiento privado.", 503);
  }
}
