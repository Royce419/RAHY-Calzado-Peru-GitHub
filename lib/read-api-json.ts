export async function readApiJson(response: Response) {
 const text=await response.text();
 const fallback="El servicio no respondió correctamente. Inténtalo más tarde o comunícate con la tienda.";
 if(!text.trim())throw new Error(fallback);
 try {
  const data=JSON.parse(text);
  if(!data||typeof data!=="object"||Array.isArray(data))throw new Error();
  return data;
 } catch {throw new Error(fallback);}
}
