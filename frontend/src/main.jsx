import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

function formatMoney(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : "Pendiente";
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem("sakila_token") || "");
  const [currentUser, setCurrentUser] = useState(() => {
    const stored = localStorage.getItem("sakila_user");
    return stored ? JSON.parse(stored) : null;
  });
  const [activeTab, setActiveTab] = useState("customerPanel");
  const [message, setMessage] = useState(null);
  const [loginMessage, setLoginMessage] = useState(null);
  const [revokedTokenForTest, setRevokedTokenForTest] = useState("");

  const authHeaders = useMemo(() => (
    token ? { Authorization: `Bearer ${token}` } : {}
  ), [token]);

  const api = useCallback(async (path, options = {}) => {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
        ...(options.headers || {})
      }
    });

    if (response.status === 204) {
      return null;
    }

    const data = await response.json();
    if (!response.ok) {
      throw new Error(`${data.error}: ${data.message}`);
    }
    return data;
  }, [authHeaders]);

  const saveSession = useCallback((result) => {
    setToken(result.token);
    setCurrentUser(result.user);
    localStorage.setItem("sakila_token", result.token);
    localStorage.setItem("sakila_user", JSON.stringify(result.user));
    setLoginMessage(null);
    setMessage(null);
    setActiveTab(result.user.role === "ADMIN" ? "adminPanel" : "customerPanel");
  }, []);

  const clearSession = useCallback(() => {
    setToken("");
    setCurrentUser(null);
    localStorage.removeItem("sakila_token");
    localStorage.removeItem("sakila_user");
  }, []);

  const logout = async () => {
    setRevokedTokenForTest(token);
    try {
      await api("/api/auth/logout", { method: "POST" });
    } finally {
      clearSession();
    }
  };

  if (!token || !currentUser) {
    return (
      <main className="shell">
        <LoginView api={api} saveSession={saveSession} setLoginMessage={setLoginMessage} loginMessage={loginMessage} />
      </main>
    );
  }

  return (
    <main className="shell app">
      <header className="topbar panel">
        <div>
          <p className="eyebrow">Sesión activa</p>
          <h2>{currentUser.name}</h2>
          <p className="muted">{currentUser.email} | Rol: {currentUser.role}</p>
        </div>
        <button className="ghost" type="button" onClick={logout}>Cerrar sesión</button>
      </header>

      <nav className="tabs">
        <button className={activeTab === "customerPanel" ? "active" : ""} type="button" onClick={() => setActiveTab("customerPanel")}>Cliente</button>
        <button className={activeTab === "adminPanel" ? "active" : ""} type="button" disabled={currentUser.role !== "ADMIN"} onClick={() => setActiveTab("adminPanel")}>Administrador</button>
        <button className={activeTab === "evidencePanel" ? "active" : ""} type="button" onClick={() => setActiveTab("evidencePanel")}>Pruebas</button>
      </nav>

      {message && <div className={`message ${message.type === "error" ? "error" : ""}`}>{message.text}</div>}

      {activeTab === "customerPanel" && (
        <CustomerPanel api={api} setMessage={setMessage} />
      )}

      {activeTab === "adminPanel" && (
        <AdminPanel api={api} setMessage={setMessage} />
      )}

      {activeTab === "evidencePanel" && (
        <EvidencePanel api={api} token={token} revokedTokenForTest={revokedTokenForTest} />
      )}
    </main>
  );
}

function LoginView({ api, saveSession, loginMessage, setLoginMessage }) {
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [showRecoveryCode, setShowRecoveryCode] = useState(false);
  const googleButtonRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    async function loadGoogleButton(attempt = 0) {
      const response = await fetch(`${API_URL}/api/auth/google-client-id`);
      const data = await response.json();
      const clientId = data.googleClientId || "";

      if (!googleButtonRef.current || cancelled) {
        return;
      }

      if (!clientId) {
        googleButtonRef.current.innerHTML = "<button type=\"button\" disabled>Iniciar con Google</button><p class=\"muted\">Configure GOOGLE_CLIENT_ID para activar Google OAuth.</p>";
        return;
      }

      if (!window.google?.accounts?.id) {
        if (attempt < 20) {
          window.setTimeout(() => loadGoogleButton(attempt + 1), 250);
          return;
        }
        googleButtonRef.current.innerHTML = "<button type=\"button\" disabled>Iniciar con Google</button><p class=\"muted\">No se pudo cargar el script de Google.</p>";
        return;
      }

      googleButtonRef.current.innerHTML = "";
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          try {
            const result = await api("/api/auth/google", {
              method: "POST",
              body: JSON.stringify({ credential: response.credential })
            });
            saveSession(result);
          } catch (error) {
            setLoginMessage({ type: "error", text: error.message });
          }
        }
      });
      window.google.accounts.id.renderButton(googleButtonRef.current, { theme: "outline", size: "large", width: 260 });
    }

    loadGoogleButton();
    return () => {
      cancelled = true;
    };
  }, [api, saveSession, setLoginMessage]);

  async function passwordLogin(event) {
    event.preventDefault();
    try {
      const result = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: loginEmail, password: loginPassword })
      });
      saveSession(result);
    } catch (error) {
      setLoginMessage({ type: "error", text: error.message });
    }
  }

  async function requestRecovery(event) {
    event.preventDefault();
    try {
      const result = await api("/api/auth/recovery/request", {
        method: "POST",
        body: JSON.stringify({ email: recoveryEmail })
      });
      setShowRecoveryCode(true);
      setLoginMessage({ type: "info", text: result.message });
    } catch (error) {
      setLoginMessage({ type: "error", text: error.message });
    }
  }

  async function verifyRecovery(event) {
    event.preventDefault();
    try {
      const result = await api("/api/auth/recovery/verify", {
        method: "POST",
        body: JSON.stringify({ email: recoveryEmail, code: recoveryCode })
      });
      saveSession(result);
    } catch (error) {
      setLoginMessage({ type: "error", text: error.message });
    }
  }

  return (
    <section className="panel login-panel">
      <div>
        <p className="eyebrow">Sakila Rental</p>
        <h1>Alquiler y devolución de películas</h1>
        <p className="lead">Acceso con correo y contraseña, Google OAuth, recuperación de cuenta, JWT propio, roles y cierre de sesión con revocación.</p>
      </div>

      <div className="login-actions">
        <form className="login-form" onSubmit={passwordLogin}>
          <input value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} type="email" placeholder="usuario@gmail.com" autoComplete="email" required />
          <input value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} type="password" placeholder="Contraseña" autoComplete="current-password" required />
          <button type="submit">Iniciar sesión</button>
        </form>

        <div className="divider">O iniciar sesión con Google</div>
        <div ref={googleButtonRef} />

        <div className="divider">Recuperación por correo</div>
        <form className="recovery-form" onSubmit={requestRecovery}>
          <input value={recoveryEmail} onChange={(event) => setRecoveryEmail(event.target.value)} type="email" placeholder="Correo registrado" autoComplete="email" required />
          <button type="submit">Enviar código</button>
        </form>

        {showRecoveryCode && (
          <form className="recovery-form" onSubmit={verifyRecovery}>
            <input value={recoveryCode} onChange={(event) => setRecoveryCode(event.target.value)} inputMode="numeric" maxLength="6" placeholder="Código de 6 dígitos" required />
            <button type="submit">Recuperar cuenta</button>
          </form>
        )}

        <p className="muted">Demo: user@gmail.com / usuario123</p>
        {loginMessage && <p className={`login-message ${loginMessage.type === "error" ? "error" : ""}`}>{loginMessage.text}</p>}
      </div>
    </section>
  );
}

function CustomerPanel({ api, setMessage }) {
  const [search, setSearch] = useState("");
  const [films, setFilms] = useState([]);
  const [rentals, setRentals] = useState([]);

  const loadCatalog = useCallback(async (term = search) => {
    const data = await api(`/api/catalog/films?search=${encodeURIComponent(term)}`);
    setFilms(data.films);
  }, [api, search]);

  const loadMyRentals = useCallback(async () => {
    const data = await api("/api/rentals/me");
    setRentals(data.rentals);
  }, [api]);

  useEffect(() => {
    loadCatalog("");
    loadMyRentals();
  }, [loadCatalog, loadMyRentals]);

  async function rentInventory(inventoryId) {
    const result = await api("/api/rentals", {
      method: "POST",
      body: JSON.stringify({ inventoryId })
    });
    setMessage({ type: "info", text: `${result.message} Película: ${result.rental.title}` });
    await loadCatalog(search);
    await loadMyRentals();
  }

  async function returnRental(rentalId) {
    const result = await api(`/api/rentals/${rentalId}/return`, { method: "POST" });
    setMessage({ type: "info", text: `${result.message} Película: ${result.rental.title}` });
    await loadCatalog(search);
    await loadMyRentals();
  }

  return (
    <section className="panel tab-panel">
      <div className="section-title">
        <h3>Catálogo disponible</h3>
        <form className="search" onSubmit={(event) => { event.preventDefault(); loadCatalog(search); }}>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar película" />
          <button type="submit">Buscar</button>
        </form>
      </div>

      <div className="cards">
        {films.map((film) => (
          <article className="card" key={film.filmId}>
            <strong>{film.title}</strong>
            <span className="status">{film.availableCopies || 0} disponible(s)</span>
            <p>{film.description || ""}</p>
            <small>Tarifa: {formatMoney(film.rentalRate)}</small>
            <button type="button" disabled={!film.firstAvailableInventoryId} onClick={() => rentInventory(film.firstAvailableInventoryId)}>Alquilar</button>
          </article>
        ))}
      </div>

      <div className="section-title block-gap">
        <h3>Mis alquileres</h3>
        <button type="button" onClick={loadMyRentals}>Actualizar</button>
      </div>

      <DataTable
        headers={["ID", "Película", "Inventario", "Monto", "Fecha alquiler", "Devolución", "Acción"]}
        rows={rentals.map((rental) => [
          rental.rentalId,
          rental.title,
          rental.inventoryId,
          formatMoney(rental.amount),
          formatDate(rental.rentalDate),
          formatDate(rental.returnDate),
          rental.returnDate ? "" : <button type="button" onClick={() => returnRental(rental.rentalId)}>Devolver</button>
        ])}
      />
    </section>
  );
}

function AdminPanel({ api, setMessage }) {
  const [films, setFilms] = useState([]);
  const [rentals, setRentals] = useState([]);
  const [newFilm, setNewFilm] = useState({ title: "", releaseYear: "", rentalRate: "" });

  const loadAdmin = useCallback(async () => {
    const [filmData, rentalData] = await Promise.all([
      api("/api/admin/films"),
      api("/api/admin/rentals")
    ]);
    setFilms(filmData.films);
    setRentals(rentalData.rentals);
  }, [api]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  async function createFilm(event) {
    event.preventDefault();
    await api("/api/admin/films", {
      method: "POST",
      body: JSON.stringify({
        title: newFilm.title,
        releaseYear: newFilm.releaseYear,
        rentalRate: newFilm.rentalRate
      })
    });
    setNewFilm({ title: "", releaseYear: "", rentalRate: "" });
    setMessage({ type: "info", text: "Película creada correctamente." });
    await loadAdmin();
  }

  async function addCopy(filmId) {
    await api(`/api/admin/films/${filmId}/inventory`, {
      method: "POST",
      body: JSON.stringify({ copies: 1 })
    });
    setMessage({ type: "info", text: "Inventario agregado correctamente." });
    await loadAdmin();
  }

  async function toggleFilm(filmId, active) {
    await api(`/api/admin/films/${filmId}`, {
      method: "PATCH",
      body: JSON.stringify({ active: !active })
    });
    setMessage({ type: "info", text: "Película actualizada correctamente." });
    await loadAdmin();
  }

  return (
    <section className="panel tab-panel">
      <div className="section-title">
        <h3>Administración de películas</h3>
        <button type="button" onClick={loadAdmin}>Actualizar</button>
      </div>
      <form className="form-grid" onSubmit={createFilm}>
        <input value={newFilm.title} onChange={(event) => setNewFilm({ ...newFilm, title: event.target.value })} placeholder="Título" required />
        <input value={newFilm.releaseYear} onChange={(event) => setNewFilm({ ...newFilm, releaseYear: event.target.value })} placeholder="Año" type="number" />
        <input value={newFilm.rentalRate} onChange={(event) => setNewFilm({ ...newFilm, rentalRate: event.target.value })} placeholder="Tarifa" type="number" step="0.01" />
        <button type="submit">Crear película</button>
      </form>

      <DataTable
        headers={["ID", "Título", "Activa", "Total", "Disponibles", "Alquilados", "Acciones"]}
        rows={films.map((film) => [
          film.filmId,
          film.title,
          film.active ? "Sí" : "No",
          film.totalCopies || 0,
          film.availableCopies || 0,
          film.rentedCopies || 0,
          <div className="row-actions">
            <button type="button" onClick={() => addCopy(film.filmId)}>+ inventario</button>
            <button type="button" onClick={() => toggleFilm(film.filmId, Boolean(film.active))}>{film.active ? "Desactivar" : "Activar"}</button>
          </div>
        ])}
      />

      <div className="section-title block-gap">
        <h3>Alquileres registrados</h3>
      </div>
      <DataTable
        headers={["ID", "Cliente", "Película", "Inventario", "Monto", "Devolución"]}
        rows={rentals.map((rental) => [
          rental.rentalId,
          rental.customerEmail,
          rental.title,
          rental.inventoryId,
          formatMoney(rental.amount),
          formatDate(rental.returnDate)
        ])}
      />
    </section>
  );
}

function EvidencePanel({ api, revokedTokenForTest }) {
  const [output, setOutput] = useState("");

  async function runTest(path, method, overrideToken = null) {
    try {
      const headers = overrideToken === null ? {} : { Authorization: overrideToken ? `Bearer ${overrideToken}` : "" };
      const data = await api(path, { method, headers });
      setOutput(JSON.stringify(data, null, 2));
    } catch (error) {
      setOutput(error.message);
    }
  }

  return (
    <section className="panel tab-panel">
      <h3>Comprobaciones rápidas</h3>
      <div className="demo-grid">
        <button type="button" onClick={() => runTest("/api/catalog/films", "GET", "")}>Probar sin token</button>
        <button type="button" onClick={() => runTest("/api/admin/films", "GET")}>Probar rol incorrecto</button>
        <button type="button" onClick={() => revokedTokenForTest ? runTest("/api/catalog/films", "GET", revokedTokenForTest) : setOutput("Primero cierre sesión para guardar un token revocado en memoria.")}>Probar token revocado</button>
      </div>
      <pre>{output}</pre>
    </section>
  );
}

function DataTable({ headers, rows }) {
  if (!rows.length) {
    return <p className="muted">No hay registros para mostrar.</p>;
  }

  return (
    <div className="table-list">
      <table>
        <thead>
          <tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
