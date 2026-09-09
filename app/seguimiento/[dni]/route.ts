import { NextRequest, NextResponse } from "next/server";

export function GET(request: NextRequest, context: { params: Promise<{ dni: string }> }) {
  return context.params.then(({ dni }) => {
    const normalizedDni = dni.replace(/\D/g, "").slice(0, 8);
    const destination = new URL("/seguimiento-pedido", request.url);
    if (normalizedDni.length === 8) destination.searchParams.set("dni", normalizedDni);
    return NextResponse.redirect(destination, 307);
  });
}
