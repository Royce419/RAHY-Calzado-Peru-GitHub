import TrackingPage from "./TrackingPage";

export default async function SeguimientoPedido({searchParams}:{searchParams:Promise<{dni?:string|string[]}>}) {
  const {dni}=await searchParams;
  const initialDni=(typeof dni==="string"?dni:"").replace(/\D/g,"").slice(0,8);
  return <TrackingPage key={initialDni} initialDni={initialDni}/>;
}
