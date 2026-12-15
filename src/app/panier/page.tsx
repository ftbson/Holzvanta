"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "@/context/CartContext";
import { formatPrice } from "@/lib/format-price";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("Failed to copy:", error);
    }
  };

  return (
    <button
      type="button"
      className={`copy-btn ${copied ? "copied" : ""}`}
      onClick={handleCopy}
      aria-label={copied ? `${label} copié` : `Copier ${label}`}
      title={copied ? "Copié !" : `Copier ${label}`}
    >
      <i className={copied ? "fa-solid fa-check" : "fa-regular fa-copy"}></i>
    </button>
  );
}

type Customer = {
  firstName: string;
  lastName: string;
  country: string;
  streetAddress: string;
  whatsapp: string;
  email: string;
};

type BankTransferDetails = {
  enabled: boolean;
  accountName?: string;
  iban?: string;
  bic?: string;
};

type PaymentMethod = "bank_transfer";
type CreatedOrder = {
  orderId: string;
  grandTotal: number;
  trackingToken: string;
  bankDetails: BankTransferDetails;
};

const emptyCustomer: Customer = {
  firstName: "",
  lastName: "",
  country: "Deutschland",
  streetAddress: "",
  whatsapp: "",
  email: "",
};

export default function CartPage() {
  const { cart, removeFromCart, updateQuantity, subtotal, clearCart } =
    useCart();
  const [customer, setCustomer] = useState<Customer>(emptyCustomer);
  const [bankTransferDetails, setBankTransferDetails] =
    useState<BankTransferDetails | null>(null);
  const [paymentMethod] = useState<PaymentMethod>("bank_transfer");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [createdOrder, setCreatedOrder] = useState<CreatedOrder | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofLoading, setProofLoading] = useState(false);
  const [proofMessage, setProofMessage] = useState("");
  const shippingCost = subtotal > 150 || cart.length === 0 ? 0 : 15;
  const grandTotal = subtotal + shippingCost;

  useEffect(() => {
    fetch("/api/bank-transfer")
      .then(async (response) => {
        if (!response.ok)
          throw new Error("Die Bankverbindung konnte nicht abgerufen werden.");
        setBankTransferDetails(await response.json());
      })
      .catch(() => setBankTransferDetails({ enabled: false }));
  }, []);

  const updateCustomer = (field: keyof Customer, value: string) =>
    setCustomer((current) => ({ ...current, [field]: value }));

  const checkout = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const idempotencyKey =
        globalThis.crypto?.randomUUID?.() ||
        `order-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const response = await fetch("/api/checkout/bank-transfer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-idempotency-key": idempotencyKey,
        },
        body: JSON.stringify({
          customer,
          items: cart.map(({ id, quantity }) => ({ id, quantity })),
        }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.error || "Ihre Bestellung konnte nicht abgeschlossen werden.",
        );
      setCreatedOrder(data);
      setMessage(
        `Ihre Bestellung ${data.orderId} wurde erfolgreich registriert.`,
      );
      clearCart();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Ihre Bestellung konnte nicht abgeschlossen werden.",
      );
    } finally {
      setLoading(false);
    }
  };

  const uploadProof = async () => {
    if (!createdOrder || !proofFile) {
      setProofMessage("Bitte wählen Sie eine Datei aus.");
      return;
    }
    setProofLoading(true);
    setProofMessage("");
    try {
      const form = new FormData();
      form.set("trackingToken", createdOrder.trackingToken);
      form.set("file", proofFile);
      const response = await fetch(
        `/api/orders/${encodeURIComponent(createdOrder.orderId)}/proof`,
        { method: "POST", body: form },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setProofMessage(data.message);
    } catch (error) {
      setProofMessage(
        error instanceof Error
          ? error.message
          : "Der Zahlungsnachweis konnte nicht übermittelt werden.",
      );
    } finally {
      setProofLoading(false);
    }
  };

  return (
    <main className="cart-page">
      <div className="cart-container">
        <h1 className="cart-page-title">Ihr Warenkorb</h1>
        {createdOrder ? (
          <div className="empty-cart">
            <h2>Vielen Dank für Ihre Bestellung</h2>
            <p>
              Ihre Bestellung <strong>{createdOrder.orderId}</strong> wurde
              registriert.
            </p>
            <div className="bank-transfer-details">
              <strong>Bankverbindung</strong>
              <p>
                <span>Kontoinhaber</span>{" "}
                {createdOrder.bankDetails.accountName || "—"}
                {createdOrder.bankDetails.accountName && (
                  <CopyButton
                    text={createdOrder.bankDetails.accountName}
                    label="Kontoinhaber"
                  />
                )}
              </p>
              <p>
                <span>IBAN</span>{" "}
                {createdOrder.bankDetails.iban || "—"}
                {createdOrder.bankDetails.iban && (
                  <CopyButton text={createdOrder.bankDetails.iban} label="IBAN" />
                )}
              </p>
              {createdOrder.bankDetails.bic && (
                <p>
                  <span>BIC</span>{" "}
                  {createdOrder.bankDetails.bic}
                  <CopyButton text={createdOrder.bankDetails.bic} label="BIC" />
                </p>
              )}
              <p><span>Betrag</span> {formatPrice(createdOrder.grandTotal)}</p>
              <p>
                <span>Verwendungszweck</span>{" "}
                {createdOrder.orderId}
                <CopyButton text={createdOrder.orderId} label="Bestellnummer" />
              </p>
            </div>
            <section className="checkout-customer">
              <h2>Zahlungsnachweis senden</h2>
              <p>PDF, JPG, JPEG oder PNG, maximal 5 MB.</p>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                onChange={(event) => setProofFile(event.target.files?.[0] || null)}
              />
              <button
                type="button"
                className="btn-checkout"
                onClick={() => void uploadProof()}
                disabled={proofLoading || !proofFile}
              >
                {proofLoading ? "Wird gesendet..." : "Nachweis senden"}
              </button>
              {proofMessage && <p className="checkout-message">{proofMessage}</p>}
            </section>
            <Link href={`/suivi/${createdOrder.trackingToken}`} className="btn-primary-cart">
              Status meiner Bestellung verfolgen
            </Link>
          </div>
        ) : cart.length === 0 ? (
          <div className="empty-cart">
            {message && <p className="checkout-message">{message}</p>}
            <i className="fa-solid fa-basket-shopping empty-icon"></i>
            <h2>Ihr Warenkorb ist noch leer</h2>
            <p>
              Entdecken Sie unser Sortiment an holzvanta, Pellets und Öfen für
              Ihr Zuhause.
            </p>
            <Link href="/boutique" className="btn-primary-cart">
              Zum Sortiment
            </Link>
          </div>
        ) : (
          <form className="cart-layout" onSubmit={checkout}>
            <div className="cart-items-section">
              <div className="cart-items-header">
                <span>Artikel</span>
                <span>Stückpreis</span>
                <span>Menge</span>
                <span>Gesamt</span>
                <span></span>
              </div>
              {cart.map((item) => (
                <div key={item.id} className="cart-item-row">
                  <div className="cart-item-info">
                    <div className="cart-item-image">
                      <Image
                        src={item.image}
                        alt={item.title}
                        fill
                        sizes="80px"
                      />
                    </div>
                    <div>
                      <p className="cart-item-category">{item.category}</p>
                      <h4 className="cart-item-title">{item.title}</h4>
                    </div>
                  </div>
                  <div className="cart-item-price">
                    {formatPrice(item.price)}
                  </div>
                  <div className="cart-item-quantity">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                    >
                      -
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                    >
                      +
                    </button>
                  </div>
                  <div className="cart-item-total">
                    {formatPrice(item.price * item.quantity)}
                  </div>
                  <button
                    type="button"
                    className="btn-remove"
                    onClick={() => removeFromCart(item.id)}
                    aria-label={`${item.title} aus dem Warenkorb entfernen`}
                  >
                    <i className="fa-solid fa-trash"></i>
                  </button>
                </div>
              ))}
              <div className="cart-actions-bottom">
                <button type="button" className="btn-clear" onClick={clearCart}>
                  Alle Artikel entfernen
                </button>
                <Link href="/boutique" className="btn-continue">
                  <i className="fa-solid fa-arrow-left"></i> Weiter einkaufen
                </Link>
              </div>
              <section className="checkout-customer">
                <h2>Lieferdaten</h2>
                <div className="checkout-fields">
                  {(
                    [
                      ["firstName", "Vorname"],
                      ["lastName", "Nachname"],
                      ["email", "E-Mail-Adresse"],
                      ["whatsapp", "Telefon oder WhatsApp"],
                      ["streetAddress", "Lieferadresse"],
                      ["country", "Lieferland"],
                    ] as [keyof Customer, string][]
                  ).map(([field, label]) => (
                    <label key={field}>
                      {label}
                      <input
                        required
                        type={field === "email" ? "email" : "text"}
                        value={customer[field]}
                        onChange={(event) =>
                          updateCustomer(field, event.target.value)
                        }
                      />
                    </label>
                  ))}
                </div>
              </section>
            </div>
            <div className="cart-summary-card">
              <h3>Bestellübersicht</h3>
              <div className="summary-row">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <div className="summary-row">
                <span>Versandkosten</span>
                <span>
                  {shippingCost === 0 ? "Kostenlos" : formatPrice(shippingCost)}
                </span>
              </div>
              <div className="summary-divider"></div>
              <div className="summary-row total">
                <span>Gesamtbetrag (inkl. Steuern)</span>
                <span>{formatPrice(grandTotal)}</span>
              </div>
              <div className="payment-options">
                <label>
                  <input
                    type="radio"
                    name="payment-method"
                    value="bank_transfer"
                    checked={paymentMethod === "bank_transfer"}
                    disabled={!bankTransferDetails?.enabled}
                  />
                  Banküberweisung
                  {!bankTransferDetails?.enabled &&
                    " (derzeit nicht verfügbar)"}
                </label>
              </div>
              {bankTransferDetails?.enabled ? (
                <div className="bank-transfer-details" role="status">
                  <strong>Bankverbindung</strong>
                  {bankTransferDetails.accountName && (
                    <p>
                      <span>Kontoinhaber</span>{" "}
                      {bankTransferDetails.accountName}
                      <CopyButton
                        text={bankTransferDetails.accountName}
                        label="Kontoinhaber"
                      />
                    </p>
                  )}
                  {bankTransferDetails.iban && (
                    <p>
                      <span>IBAN</span>{" "}
                      {bankTransferDetails.iban}
                      <CopyButton text={bankTransferDetails.iban} label="IBAN" />
                    </p>
                  )}
                  {bankTransferDetails.bic && (
                    <p>
                      <span>BIC</span>{" "}
                      {bankTransferDetails.bic}
                      <CopyButton text={bankTransferDetails.bic} label="BIC" />
                    </p>
                  )}
                  <p className="bank-transfer-reference">
                    Geben Sie bei der Überweisung die Bestellnummer an. Ihre
                    Bestellung wird bearbeitet, sobald die Zahlung eingegangen
                    ist.
                  </p>
                </div>
              ) : (
                <p className="checkout-message">
                  {bankTransferDetails === null
                    ? "Bankverbindung wird abgerufen ..."
                    : "Die Banküberweisung ist noch nicht eingerichtet. Kontaktieren Sie uns, um Ihre Bestellung abzuschließen."}
                </p>
              )}
              {message && <p className="checkout-message">{message}</p>}
              <button
                className="btn-checkout"
                type="submit"
                disabled={
                  loading ||
                  !bankTransferDetails?.enabled
                }
              >
                {loading ? "Wird bearbeitet ..." : "Bestellung aufgeben"}
                <i className="fa-solid fa-arrow-right"></i>
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
