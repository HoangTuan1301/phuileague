import { integer, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const payment = pgSchema("payment");

export const payments = payment.table("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id").notNull(),
  userId: uuid("user_id").notNull(),
  amount: integer("amount").notNull(),
  method: text("method", { enum: ["VNPAY", "DEMO"] }).notNull(),
  status: text("status", { enum: ["PENDING", "SUCCESS", "FAILED"] }).notNull().default("PENDING"),
  txnRef: text("txn_ref").notNull().unique(),
  providerTxnNo: text("provider_txn_no"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  paidAt: timestamp("paid_at", { withTimezone: true }),
});
