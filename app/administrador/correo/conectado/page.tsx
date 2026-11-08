import FinishGmail from "./FinishGmail";

export const metadata = {title: "Conectar correo de ventas", robots: {index: false, follow: false}};
// Public navigation bridge: no credentials or mailbox content are rendered here.
// Completion is a separate same-origin POST authenticated as the initiating owner.
export default async function ConnectedPage({searchParams}: {searchParams: Promise<{resultado?: string}>}) {
  const result = (await searchParams).resultado;
  return <FinishGmail result={["complete", "expired", "cancelled", "failed"].includes(result || "") ? result! : "expired"} />;
}
