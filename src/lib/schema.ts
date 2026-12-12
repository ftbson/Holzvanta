// lib/schema.ts
import { sqliteTable, text, real, integer } from "drizzle-orm/sqlite-core";

// Table des commandes (Orders)
export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(), // Ex: ORD-17123456789
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  country: text("country").notNull(),
  streetAddress: text("street_address").notNull(),
  whatsapp: text("whatsapp").notNull(),
  email: text("email").notNull(),
  subtotal: real("subtotal").notNull(),
  shippingCost: real("shipping_cost").notNull(),
  grandTotal: real("grand_total").notNull(),
  status: text("status").default("pending").notNull(), // pending, processing, shipped, delivered, cancelled
  paymentMethod: text("payment_method").default("bank_transfer").notNull(),
  paymentStatus: text("payment_status").default("pending").notNull(),
  itemsJson: text("items_json").notNull().default("[]"),
  trackingToken: text("tracking_token").notNull().default(""),
  trackingNumber: text("tracking_number"),
  idempotencyKey: text("idempotency_key"),
  createdAt: text("created_at").$defaultFn(() => new Date().toISOString()),
});

export const paymentProofs = sqliteTable("payment_proofs", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull(),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  contentBase64: text("content_base64").notNull(),
  status: text("status").notNull().default("submitted"),
  rejectionReason: text("rejection_reason"),
  submittedAt: text("submitted_at").$defaultFn(() => new Date().toISOString()),
});

export const adminNotifications = sqliteTable("admin_notifications", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  orderId: text("order_id").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  readAt: text("read_at"),
  createdAt: text("created_at").$defaultFn(() => new Date().toISOString()),
});

export const orderStatusHistory = sqliteTable("order_status_history", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull(),
  field: text("field").notNull(),
  fromValue: text("from_value"),
  toValue: text("to_value").notNull(),
  createdAt: text("created_at").$defaultFn(() => new Date().toISOString()),
});

export const analyticsVisits = sqliteTable("analytics_visits", {
  id: text("id").primaryKey(),
  visitDate: text("visit_date").notNull(),
  country: text("country").notNull(),
  visits: integer("visits").notNull().default(0),
});

export const bankTransferSettings = sqliteTable("bank_transfer_settings", {
  id: text("id").primaryKey(),
  accountName: text("account_name").notNull().default(""),
  iban: text("iban").notNull().default(""),
  bic: text("bic").notNull().default(""),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(false),
  updatedAt: text("updated_at").$defaultFn(() => new Date().toISOString()),
});
