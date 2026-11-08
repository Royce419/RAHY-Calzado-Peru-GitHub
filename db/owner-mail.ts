import {getDb} from "./index";
import {SALES_MAILBOX} from "../lib/sales-mail";

export const OWNER_MAIL_SCHEMA = `CREATE TABLE IF NOT EXISTS rahy_owner_mail (
 mailbox TEXT PRIMARY KEY,
 connection_id UUID NOT NULL, account_email TEXT NOT NULL,
 refresh_ciphertext TEXT NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE rahy_owner_mail DROP CONSTRAINT IF EXISTS rahy_owner_mail_mailbox_check;
ALTER TABLE rahy_owner_mail ADD CONSTRAINT rahy_owner_mail_mailbox_check CHECK(char_length(mailbox) BETWEEN 3 AND 160);
`;
let ready: Promise<void> | null = null;
export async function ensureOwnerMailTable() {
  if (!ready) ready = (async () => {
    const sql = getDb();
    if (process.env.DATABASE_SCHEMA_MODE === "provisioned") await sql`SELECT mailbox,connection_id,account_email,refresh_ciphertext,updated_at FROM rahy_owner_mail LIMIT 0`;
    else for (const statement of OWNER_MAIL_SCHEMA.split(";").filter(value => value.trim())) await sql.query(statement);
  })();
  try {await ready;} catch (error) {ready = null; throw error;}
}
export type OwnerMailConnection = {connection_id: string; account_email: string; refresh_ciphertext: string; updated_at: Date | string};
export async function ownerMailConnection() {
  await ensureOwnerMailTable(); const sql = getDb();
  const [row] = await sql`SELECT connection_id,account_email,refresh_ciphertext,updated_at FROM rahy_owner_mail WHERE mailbox=${SALES_MAILBOX} LIMIT 1`;
  return row as OwnerMailConnection | undefined;
}
export async function saveOwnerMailConnection(id: string, accountEmail: string, refreshCiphertext: string) {
  await ensureOwnerMailTable(); const sql = getDb();
  await sql`INSERT INTO rahy_owner_mail(mailbox,connection_id,account_email,refresh_ciphertext) VALUES(${SALES_MAILBOX},${id},${accountEmail},${refreshCiphertext})
    ON CONFLICT(mailbox) DO UPDATE SET connection_id=EXCLUDED.connection_id,account_email=EXCLUDED.account_email,refresh_ciphertext=EXCLUDED.refresh_ciphertext,updated_at=NOW()`;
}
export async function deleteOwnerMailConnection() {
  await ensureOwnerMailTable(); const sql = getDb();
  await sql`DELETE FROM rahy_owner_mail WHERE mailbox=${SALES_MAILBOX}`;
}
