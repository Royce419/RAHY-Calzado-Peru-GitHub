export const TEAM_FILE_MAX_BYTES = 20 * 1024 * 1024;
export const TEAM_MESSAGE_MAX_LENGTH = 2000;
export const TEAM_FILE_EXTENSIONS = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "jpg", "jpeg", "png", "webp", "gif", "zip", "mp3", "m4a", "wav", "mp4", "webm"];

export type TeamSharedItem = {
  id: string; authorName: string; message: string; createdAt: string;
  fileName: string; fileSize: number;
};

export function teamFileName(name: string) {
  return (name.split(/[\\/]/).pop() || "").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "").trim();
}

export function validateTeamFile(file: {name: string; size: number}) {
  const name = teamFileName(file.name);
  if (!name || name.length > 180) return "El nombre del archivo debe tener entre 1 y 180 caracteres.";
  const extension = name.split(".").pop()?.toLowerCase() || "";
  if (!name.includes(".") || !TEAM_FILE_EXTENSIONS.includes(extension)) return "Formato no admitido. Envía documentos, imágenes, audio, video o archivos ZIP.";
  if (!Number.isSafeInteger(file.size) || file.size < 1) return "El archivo está vacío.";
  if (file.size > TEAM_FILE_MAX_BYTES) return "El archivo supera el límite de 20 MB.";
  return "";
}

export function teamFileSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.ceil(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
