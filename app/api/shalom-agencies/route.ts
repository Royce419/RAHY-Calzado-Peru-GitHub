type GooglePlace = {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  googleMapsUri?: string;
};

export type ShalomAgencyResult = {
  id: string;
  name: string;
  address: string;
  mapsUrl: string;
};

export async function GET(request: Request) {
  const destination = new URL(request.url).searchParams.get("q")?.trim().slice(0, 100) || "";
  if (destination.length < 3)
    return Response.json({ error: "Escribe al menos 3 caracteres del destino." }, { status: 400 });

  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey)
    return Response.json({ error: "El buscador de agencias todavía no está configurado." }, { status: 503 });

  const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.googleMapsUri",
    },
    body: JSON.stringify({
      textQuery: `Agencia Shalom en ${destination}, Perú`,
      languageCode: "es",
      regionCode: "PE",
      maxResultCount: 8,
    }),
    next: { revalidate: 86400 },
  });

  const payload = await response.json().catch(() => ({})) as { places?: GooglePlace[]; error?: { message?: string } };
  if (!response.ok) {
    console.error("Google Places agency search failed", { status: response.status, error: payload.error?.message });
    return Response.json({ error: "No pudimos consultar Google Maps en este momento." }, { status: 502 });
  }

  const agencies: ShalomAgencyResult[] = (payload.places || [])
    .filter((place) => /shalom/i.test(place.displayName?.text || ""))
    .map((place) => ({
      id: place.id || place.formattedAddress || crypto.randomUUID(),
      name: place.displayName?.text || "Agencia Shalom",
      address: place.formattedAddress || "",
      mapsUrl: place.googleMapsUri || "",
    }))
    .filter((place) => Boolean(place.address));

  return Response.json({ agencies });
}
