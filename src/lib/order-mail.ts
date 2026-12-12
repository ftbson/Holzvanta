import { sendMail } from "@/lib/mail";
import { formatPrice } from "@/lib/format-price";

type MailItem = { title: string; quantity: number; unitPrice: number };

type BankDetails = { accountName: string; iban: string; bic: string };

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export async function sendOrderConfirmation(options: {
  email: string;
  customerName: string;
  orderId: string;
  createdAt: string;
  items: MailItem[];
  total: number;
  bankDetails: BankDetails;
  trackingUrl: string;
}) {
  const date = new Intl.DateTimeFormat("de-DE", {
    dateStyle: "long",
  }).format(new Date(options.createdAt));
  const itemText = options.items
    .map(
      (item) =>
        `${item.quantity} × ${item.title} — ${formatPrice(item.unitPrice)} je Stück`,
    )
    .join("\n");
  const itemHtml = options.items
    .map(
      (item) =>
        `<li>${escapeHtml(item.title)} — ${item.quantity} × ${formatPrice(item.unitPrice)} je Stück</li>`,
    )
    .join("");

  const text = `Guten Tag ${options.customerName},

vielen Dank für Ihre Bestellung bei Holzvanta!

Ihre Bestellung wurde erfolgreich aufgenommen.

Bestellnummer: ${options.orderId}
Bestelldatum: ${date}

Artikel:
${itemText}

Gesamtbetrag: ${formatPrice(options.total)}
Zahlungsart: Banküberweisung

Bankverbindung:
Kontoinhaber: ${options.bankDetails.accountName}
IBAN: ${options.bankDetails.iban}
BIC: ${options.bankDetails.bic}

Verwendungszweck: ${options.orderId}

Sobald Ihre Zahlung eingegangen und überprüft wurde, werden wir Ihre Bestellung bearbeiten.

Sie können den Status Ihrer Bestellung jederzeit über diesen Link verfolgen:
${options.trackingUrl}

Vielen Dank für Ihr Vertrauen!
Ihr Holzvanta-Team`;

  const html = `<p>Guten Tag ${escapeHtml(options.customerName)},</p>
<p><strong>vielen Dank für Ihre Bestellung bei Holzvanta!</strong></p>
<p>Ihre Bestellung wurde erfolgreich aufgenommen.</p>
<p><strong>Bestellnummer:</strong> ${escapeHtml(options.orderId)}<br><strong>Bestelldatum:</strong> ${escapeHtml(date)}</p>
<p><strong>Artikel:</strong></p><ul>${itemHtml}</ul>
<p><strong>Gesamtbetrag:</strong> ${formatPrice(options.total)}<br><strong>Zahlungsart:</strong> Banküberweisung</p>
<p><strong>Bankverbindung:</strong><br>Kontoinhaber: ${escapeHtml(options.bankDetails.accountName)}<br>IBAN: ${escapeHtml(options.bankDetails.iban)}<br>BIC: ${escapeHtml(options.bankDetails.bic)}<br><strong>Verwendungszweck:</strong> ${escapeHtml(options.orderId)}</p>
<p>Sobald Ihre Zahlung eingegangen und überprüft wurde, werden wir Ihre Bestellung bearbeiten.</p>
<p><a href="${escapeHtml(options.trackingUrl)}">Status Ihrer Bestellung verfolgen</a></p>
<p>Vielen Dank für Ihr Vertrauen!<br>Ihr Holzvanta-Team</p>`;

  return sendMail({
    to: options.email,
    subject: "Vielen Dank für Ihre Bestellung bei Holzvanta!",
    text,
    html,
  });
}

export async function sendOrderStatusUpdate(options: {
  email: string;
  customerName: string;
  orderId: string;
  subject: string;
  message: string;
  trackingUrl: string;
}) {
  const text = `Guten Tag ${options.customerName},

${options.message}

Bestellnummer: ${options.orderId}

Sie können den aktuellen Status über diesen Link verfolgen:
${options.trackingUrl}

Ihr Holzvanta-Team`;
  const html = `<p>Guten Tag ${escapeHtml(options.customerName)},</p><p>${escapeHtml(options.message)}</p><p><strong>Bestellnummer:</strong> ${escapeHtml(options.orderId)}</p><p><a href="${escapeHtml(options.trackingUrl)}">Status Ihrer Bestellung verfolgen</a></p><p>Ihr Holzvanta-Team</p>`;
  return sendMail({
    to: options.email,
    subject: options.subject,
    text,
    html,
  });
}
