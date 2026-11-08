import {put, get, del} from "@vercel/blob";
import {receiptToken} from "./receipt-storage";

export function storeTeamFile(key: string, file: File) {
  return put(key, file, {access: "private", addRandomSuffix: false, contentType: "application/octet-stream",
    token: receiptToken(), abortSignal: AbortSignal.timeout(20000)});
}

export function removeTeamFile(key: string) {
  return del(key, {token: receiptToken(), abortSignal: AbortSignal.timeout(10000)});
}

export function readTeamFile(key: string) {
  if (!key.startsWith("team-files/")) throw new Error("Archivo interno inválido.");
  return get(key, {access: "private", useCache: false, token: receiptToken(), abortSignal: AbortSignal.timeout(10000)});
}
