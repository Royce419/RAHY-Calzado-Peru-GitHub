import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  fullName: text("full_name").notNull(),
  dni: text("dni").notNull(),
  phone: text("phone").notNull(),
  shalomAgency: text("shalom_agency").notNull(),
  proofKey: text("proof_key").notNull(),
  proofName: text("proof_name").notNull(),
  proofType: text("proof_type").notNull(),
  itemsJson: text("items_json").notNull(),
  totalCents: integer("total_cents").notNull(),
  status: text("status").notNull().default("Pendiente"),
});
