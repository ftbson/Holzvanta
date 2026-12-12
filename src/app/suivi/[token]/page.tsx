"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type TrackedOrder = {
  id: string;
  createdAt: string;
  firstName: string;
  lastName: string;
  items: { title: string; quantity: number; unitPrice: number }[];
  subtotal: number;
  shippingCost: number;
  grandTotal: number;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  trackingNumber: string | null;
  proofStatus: string | null;
};

const labels: Record<string, string> = {
  pending: "Zahlung ausstehend",
  proof_submitted: "Zahlungsnachweis eingereicht",
  paid: "Zahlung bestätigt",
  rejected: "Zahlungsnachweis abgelehnt",
  processing: "In Bearbeitung",
  shipped: "Versendet",
  delivered: "Zugestellt",
  cancelled: "Storniert",
};

export default function TrackingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [history, setHistory] = useState<
    { id: string; field: string; toValue: string; createdAt: string }[]
  >([]);
  const [error, setError] = useState("");

  useEffect(() => {
    params
      .then(({ token }) => fetch(`/api/orders/track/${token}`, { cache: "no-store" }))
      .then(async (response) => {
        if (!response.ok) throw new Error((await response.json()).error);
        return response.json();
      })
      .then((data) => {
        setOrder(data.order);
        setHistory(data.history);
      })
      .catch((reason) =>
        setError(
          reason instanceof Error
            ? reason.message
            : "Die Bestellung konnte nicht geladen werden.",
        ),
      );
  }, [params]);

  if (error) {
    return (
      <main className="cart-page">
        <div className="cart-container">
          <p className="checkout-message" role="alert">{error}</p>
        </div>
      </main>
    );
  }
  if (!order) {
    return (
      <main className="cart-page">
        <div className="cart-container">
          <p>Ihre Bestellung wird geladen...</p>
        </div>
      </main>
    );
  }

  const euro = (value: number) =>
    new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(
      value,
    );

  return (
    <main className="cart-page">
      <div className="cart-container">
        <h1 className="cart-page-title">Auftragsverfolgung</h1>
        <section className="bank-transfer-details">
          <p><strong>Bestellnummer</strong> {order.id}</p>
          <p>
            <strong>Bestelldatum</strong>{" "}
            {new Date(order.createdAt).toLocaleString("de-DE")}
          </p>
          <p><strong>Zahlungsart</strong> Banküberweisung</p>
          <p><strong>Zahlungsstatus</strong> {labels[order.paymentStatus] || order.paymentStatus}</p>
          <p><strong>Auftragsstatus</strong> {labels[order.status] || order.status}</p>
          {order.trackingNumber && (
            <p><strong>Sendungsnummer</strong> {order.trackingNumber}</p>
          )}
        </section>
        <section className="bank-transfer-details">
          <strong>Artikel</strong>
          {order.items.map((item, index) => (
            <p key={`${item.title}-${index}`}>
              {item.quantity} × {item.title} — {euro(item.unitPrice)} je Stück
            </p>
          ))}
          <p><span>Zwischensumme</span> {euro(order.subtotal)}</p>
          <p><span>Versand</span> {euro(order.shippingCost)}</p>
          <p><strong>Gesamtbetrag</strong> {euro(order.grandTotal)}</p>
        </section>
        {history.length > 0 && (
          <section className="bank-transfer-details">
            <strong>Historie</strong>
            {history.map((entry) => (
              <p key={entry.id}>
                {new Date(entry.createdAt).toLocaleString("de-DE")} —{" "}
                {labels[entry.toValue] || entry.toValue}
              </p>
            ))}
          </section>
        )}
        <Link href="/boutique" className="btn-continue">
          Weiter einkaufen
        </Link>
      </div>
    </main>
  );
}
