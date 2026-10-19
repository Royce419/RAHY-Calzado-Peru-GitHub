import TrackingPage from "../../seguimiento-pedido/TrackingPage";

export default async function SeguimientoPorDni({params}:{params:Promise<{dni:string}>}) {
  const {dni}=await params;
  const initialDni=dni.replace(/\D/g,"").slice(0,8);
  return <TrackingPage key={initialDni} initialDni={initialDni}/>;
}
