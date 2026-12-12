// app/admin/page.tsx
"use client";

import { useState, useEffect } from "react";
import "./admin.css";

interface Order {
  id: string;
  firstName: string;
  lastName: string;
  country: string;
  streetAddress: string;
  whatsapp: string;
  email: string;
  subtotal: number;
  shippingCost: number;
  grandTotal: number;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  createdAt: string;
  trackingNumber?: string | null;
}

interface AdminNotification {
  id: string;
  type: string;
  orderId: string;
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}

interface AnalyticsSummary {
  totalVisits: number;
  byCountry: { country: string; visits: number }[];
}

interface BankTransferSettings {
  accountName: string;
  iban: string;
  bic: string;
  enabled: boolean;
}

export default function AdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [analyticsError, setAnalyticsError] = useState("");
  const [bankTransferSettings, setBankTransferSettings] =
    useState<BankTransferSettings>({
      accountName: "",
      iban: "",
      bic: "",
      enabled: false,
    });
  const [savingBankTransfer, setSavingBankTransfer] = useState(false);
  const [bankTransferMessage, setBankTransferMessage] = useState("");
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [orderStatusError, setOrderStatusError] = useState("");
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    fetch("/api/admin/check")
      .then((response) => {
        if (!response.ok) {
          setIsAuthenticated(false);
          return;
        }

        setIsAuthenticated(true);
        fetch("/api/orders")
          .then(async (ordersResponse) => {
            if (ordersResponse.ok) setOrders(await ordersResponse.json());
          })
          .catch(() => undefined);
        fetch("/api/admin/notifications")
          .then(async (response) => {
            if (response.ok) {
              const data = await response.json();
              setNotifications(data.notifications);
              setUnreadCount(data.unreadCount);
            }
          })
          .catch(() => undefined);
        fetch("/api/admin/bank-transfer")
          .then(async (settingsResponse) => {
            if (settingsResponse.ok)
              setBankTransferSettings(await settingsResponse.json());
            else
              setBankTransferMessage(
                "Impossible de charger les coordonnées bancaires.",
              );
          })
          .catch(() =>
            setBankTransferMessage(
              "Impossible de charger les coordonnées bancaires.",
            ),
          );
      })
      .catch(() => setIsAuthenticated(false));
  }, []);

  useEffect(() => {
    if (isAuthenticated !== true) return;

    let active = true;
    const loadAnalytics = async () => {
      try {
        const response = await fetch("/api/analytics");
        if (!response.ok)
          throw new Error("Impossible de charger les statistiques de visite.");
        const data: AnalyticsSummary = await response.json();
        if (active) {
          setAnalytics(data);
          setAnalyticsError("");
        }
      } catch (error) {
        if (active)
          setAnalyticsError(
            error instanceof Error
              ? error.message
              : "Impossible de charger les statistiques de visite.",
          );
      }
    };

    void loadAnalytics();
    const interval = window.setInterval(() => void loadAnalytics(), 30_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated !== true) return;
    const interval = window.setInterval(
      () => void loadNotifications(),
      15_000,
    );
    return () => window.clearInterval(interval);
  }, [isAuthenticated]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      if (res.ok) {
        setIsAuthenticated(true);
        loadOrders();
        loadBankTransferSettings();
        loadNotifications();
      } else {
        const data = await res.json();
        setLoginError(data.error || "Échec de la connexion");
      }
    } catch {
      setLoginError("Une erreur est survenue.");
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    setIsAuthenticated(false);
  };

  const loadOrders = async () => {
    setLoadingOrders(true);
    try {
      const res = await fetch("/api/orders");
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
      }
    } catch (err) {
      console.error("Erreur lors du chargement des commandes :", err);
    } finally {
      setLoadingOrders(false);
    }
  };

  const loadNotifications = async () => {
    try {
      const response = await fetch("/api/admin/notifications");
      if (response.ok) {
        const data = await response.json();
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount);
      }
    } catch {
      // Les notifications restent disponibles au prochain rafraîchissement.
    }
  };

  const markNotificationRead = async (id?: string) => {
    await fetch("/api/admin/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(id ? { id } : { all: true }),
    });
    await loadNotifications();
  };

  const updateOrderStatus = async (
    orderId: string,
    status?: string,
    paymentStatus?: string,
    trackingNumber?: string,
  ) => {
    setUpdatingOrderId(orderId);
    setOrderStatusError("");
    try {
      const response = await fetch("/api/admin/orders/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          ...(status ? { status } : {}),
          ...(paymentStatus ? { paymentStatus } : {}),
          ...(trackingNumber !== undefined ? { trackingNumber } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Modification impossible.");
      setOrders((current) => current.map((order) =>
        order.id === orderId
          ? {
              ...order,
              status: data.status,
              paymentStatus: data.paymentStatus,
              trackingNumber: data.trackingNumber,
            }
          : order,
      ));
    } catch (error) {
      setOrderStatusError(error instanceof Error ? error.message : "Modification impossible.");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const loadBankTransferSettings = async () => {
    try {
      const response = await fetch("/api/admin/bank-transfer");
      if (!response.ok)
        throw new Error("Impossible de charger les coordonnées bancaires.");
      setBankTransferSettings(await response.json());
    } catch (error) {
      setBankTransferMessage(
        error instanceof Error
          ? error.message
          : "Impossible de charger les coordonnées bancaires.",
      );
    }
  };

  const saveBankTransferSettings = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingBankTransfer(true);
    setBankTransferMessage("");
    try {
      const response = await fetch("/api/admin/bank-transfer", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bankTransferSettings),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Enregistrement impossible.");
      setBankTransferSettings(data);
      setBankTransferMessage("Coordonnées bancaires enregistrées.");
    } catch (error) {
      setBankTransferMessage(
        error instanceof Error ? error.message : "Enregistrement impossible.",
      );
    } finally {
      setSavingBankTransfer(false);
    }
  };


  if (isAuthenticated === null) {
    return (
      <div className="admin-loading">
        <p>Chargement...</p>
      </div>
    );
  }

  // ÉCRAN DE CONNEXION
  if (!isAuthenticated) {
    return (
      <main className="admin-login-wrapper">
        <div className="admin-login-card">
          <div className="admin-login-header">
            <i className="fa-solid fa-lock admin-login-icon"></i>
            <h1 className="admin-login-title">Connexion Admin</h1>
            <p className="admin-login-subtitle">Administration holzvanta</p>
          </div>

          {loginError && <div className="admin-login-error">{loginError}</div>}

          <form onSubmit={handleLogin} className="admin-login-form">
            <div className="admin-form-group">
              <label htmlFor="username">Nom d&apos;utilisateur</label>
              <input
                id="username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Admin"
              />
            </div>

            <div className="admin-form-group">
              <label htmlFor="password">Mot de passe</label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <button type="submit" className="admin-btn-primary">
              Se connecter
            </button>
          </form>
        </div>
      </main>
    );
  }

  // TABLEAU DE BORD ADMIN
  return (
    <main className="admin-container">
      <div className="admin-header">
        <div>
          <h1 className="admin-header-title">Commandes</h1>
          <p className="admin-header-desc">
            Aperçu de toutes les commandes clients reçues
          </p>
        </div>

        <button onClick={handleLogout} className="admin-btn-logout">
          <i className="fa-solid fa-right-from-bracket"></i> Se déconnecter
        </button>
      </div>

      <section className="admin-payment-settings">
        <h2>Origine des visiteurs</h2>
        <p className="admin-analytics-description">
          Nombre cumulé de pages consultées et répartition par pays. Les
          statistiques sont actualisées toutes les 30 secondes ; aucune adresse
          IP ni identité de visiteur n&apos;est conservée.
        </p>
        {analyticsError ? (
          <p className="admin-payment-message" role="alert">
            {analyticsError}
          </p>
        ) : analytics ? (
          <div className="admin-analytics-dashboard">
            <div className="admin-analytics-total">
              <i className="fa-solid fa-eye" aria-hidden="true"></i>
              <span>VISITES TOTALES</span>
              <strong>{analytics.totalVisits.toLocaleString("fr-FR")}</strong>
            </div>
            <div className="admin-analytics-origins">
              <h3>
                <i className="fa-solid fa-earth-europe" aria-hidden="true"></i>{" "}
                Origine des visiteurs
              </h3>
              <div className="admin-analytics-country-header">
                <span>País / Código</span>
                <span>Visites</span>
              </div>
              {analytics.byCountry.length === 0 ? (
                <p>Aucune visite enregistrée pour le moment.</p>
              ) : (
                <details className="admin-analytics-country-details">
                  <summary>Pays / code <span>{analytics.byCountry.length} pays</span></summary>
                  <div className="admin-analytics-country-header"><span>Pays / code</span><span>Visites</span></div>
                  <ul className="admin-analytics-countries">
                  {analytics.byCountry.map(({ country, visits }) => (
                    <li key={country}>
                      <span>
                        <i
                          className="fa-solid fa-location-dot"
                          aria-hidden="true"
                        ></i>
                        {country === "UNKNOWN" ? "Pays inconnu" : country}
                      </span>
                      <strong>{visits.toLocaleString("fr-FR")}</strong>
                    </li>
                  ))}
                  </ul>
                </details>
              )}
            </div>
          </div>
        ) : (
          <p>Chargement des statistiques...</p>
        )}
      </section>

      <section className="admin-payment-settings">
        <h2>Paramétrage du virement bancaire</h2>
        <form onSubmit={saveBankTransferSettings}>
          <label>
            Nom du bénéficiaire
            <input
              required={bankTransferSettings.enabled}
              value={bankTransferSettings.accountName}
              onChange={(event) =>
                setBankTransferSettings((current) => ({
                  ...current,
                  accountName: event.target.value,
                }))
              }
              maxLength={120}
            />
          </label>
          <label>
            IBAN
            <input
              required={bankTransferSettings.enabled}
              value={bankTransferSettings.iban}
              onChange={(event) =>
                setBankTransferSettings((current) => ({
                  ...current,
                  iban: event.target.value,
                }))
              }
              maxLength={34}
              autoComplete="off"
            />
          </label>
          <label>
            BIC (facultatif)
            <input
              value={bankTransferSettings.bic}
              onChange={(event) =>
                setBankTransferSettings((current) => ({
                  ...current,
                  bic: event.target.value,
                }))
              }
              maxLength={11}
              autoComplete="off"
            />
          </label>
          <label className="admin-payment-enabled">
            <input
              type="checkbox"
              checked={bankTransferSettings.enabled}
              onChange={(event) =>
                setBankTransferSettings((current) => ({
                  ...current,
                  enabled: event.target.checked,
                }))
              }
            />
            Activer le virement bancaire au paiement
          </label>
          <button
            type="submit"
            className="admin-btn-primary"
            disabled={savingBankTransfer}
          >
            {savingBankTransfer
              ? "Enregistrement..."
              : "Enregistrer le virement"}
          </button>
        </form>
        {bankTransferMessage && (
          <p className="admin-payment-message" role="status">
            {bankTransferMessage}
          </p>
        )}
      </section>

      <section className="admin-payment-settings">
        <div className="admin-header">
          <h2>Notifications <span className="admin-badge admin-badge-pending">{unreadCount} non lues</span></h2>
          {unreadCount > 0 && (
            <button type="button" className="admin-btn-primary" onClick={() => void markNotificationRead()}>
              Tout marquer comme lu
            </button>
          )}
        </div>
        {notifications.length === 0 ? (
          <p>Aucune notification disponible.</p>
        ) : (
          <div>
            {notifications.slice(0, 20).map((notification) => (
              <article key={notification.id} className={notification.readAt ? "admin-notification" : "admin-notification unread"}>
                <strong>
                  {notification.type === "payment_proof"
                    ? "Preuve de paiement reçue"
                    : notification.type === "new_order"
                      ? "Nouvelle commande reçue"
                      : notification.title}
                </strong>
                <p>{notification.message}</p>
                <small>{new Date(notification.createdAt).toLocaleString("fr-FR")}</small>
                <div>
                  {notification.orderId && (
                    <a href={`/admin#order-${notification.orderId}`} onClick={() => void loadOrders()}>
                      Ouvrir la commande
                    </a>
                  )}
                  {notification.type === "payment_proof" && (
                    <a href={`/api/admin/orders/${encodeURIComponent(notification.orderId)}/proof`} target="_blank" rel="noopener noreferrer">
                      Ouvrir la preuve
                    </a>
                  )}
                  {!notification.readAt && (
                    <button type="button" onClick={() => void markNotificationRead(notification.id)}>
                      Marquer comme lue
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {loadingOrders ? (
        <p className="admin-loading">Chargement des commandes...</p>
      ) : orders.length === 0 ? (
        <div className="admin-empty-state">Aucune commande disponible.</div>
      ) : (
        <div className="admin-table-wrapper">
          {orderStatusError && <p className="admin-payment-message" role="alert">{orderStatusError}</p>}
          <table className="admin-table">
            <thead>
              <tr>
                <th>N° de commande</th>
                <th>Client</th>
                <th>Adresse de livraison</th>
                <th>Contact</th>
                <th>Montant total</th>
                <th>Paiement</th>
                <th>Date</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} id={`order-${order.id}`}>
                  <td className="admin-order-id" data-label="N° de commande">{order.id}</td>
                  <td data-label="Client">
                    <strong>
                      {order.firstName} {order.lastName}
                    </strong>
                    <br />
                    <span className="admin-customer-sub">{order.country}</span>
                  </td>
                  <td data-label="Adresse">{order.streetAddress}</td>
                  <td data-label="Contact">
                    <a
                      href={`https://wa.me/${order.whatsapp.replace(/[^0-9]/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="admin-whatsapp-link"
                    >
                      <i className="fa-brands fa-whatsapp"></i> {order.whatsapp}
                    </a>
                    <br />
                    <span className="admin-customer-sub">{order.email}</span>
                  </td>
                  <td className="admin-price" data-label="Montant total">
                    € {order.grandTotal.toFixed(2)}
                  </td>
                  <td data-label="Paiement">
                    <strong>Virement bancaire</strong>
                    <br />
                    <span
                      className={`admin-badge admin-badge-${order.paymentStatus}`}
                    >
                      {order.paymentStatus === "paid"
                        ? "Paiement confirmé"
                        : order.paymentStatus === "proof_submitted"
                          ? "Preuve envoyée"
                          : order.paymentStatus === "rejected"
                            ? "Preuve refusée"
                            : "Paiement en attente"}
                    </span>
                    <br />
                    {order.paymentStatus !== "pending" && (
                      <a
                        href={`/api/admin/orders/${encodeURIComponent(order.id)}/proof`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Consulter la preuve
                      </a>
                    )}
                    <select
                      className="admin-order-status"
                      aria-label={`Statut du paiement de la commande ${order.id}`}
                      value={order.paymentStatus}
                      disabled={updatingOrderId === order.id}
                      onChange={(event) =>
                        void updateOrderStatus(
                          order.id,
                          undefined,
                          event.target.value,
                        )
                      }
                    >
                      <option value="pending">Paiement en attente</option>
                      <option value="proof_submitted">Preuve envoyée</option>
                      <option value="paid">Paiement confirmé</option>
                      <option value="rejected">Preuve refusée</option>
                    </select>
                  </td>
                  <td data-label="Date">
                    {new Date(order.createdAt).toLocaleDateString("fr-CH")}
                  </td>
                  <td data-label="Statut">
                    <select
                      className="admin-order-status"
                      aria-label={`Statut de la commande ${order.id}`}
                      value={order.status}
                      disabled={updatingOrderId === order.id}
                      onChange={(event) => void updateOrderStatus(order.id, event.target.value)}
                    >
                      <option value="pending">En attente</option>
                      <option value="processing">En préparation</option>
                      <option value="shipped">Expédiée</option>
                      <option value="delivered">Livrée</option>
                      <option value="cancelled">Annulée</option>
                    </select>
                    <input
                      className="admin-order-status"
                      aria-label={`Numéro de suivi de la commande ${order.id}`}
                      placeholder="Numéro de suivi"
                      defaultValue={order.trackingNumber || ""}
                      onBlur={(event) =>
                        void updateOrderStatus(
                          order.id,
                          undefined,
                          undefined,
                          event.target.value,
                        )
                      }
                    />
                    {updatingOrderId === order.id && <span className="admin-customer-sub">Enregistrement...</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
