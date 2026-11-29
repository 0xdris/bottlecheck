import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, NavLink, Outlet, useNavigate } from "react-router-dom";
import Home from "./pages/Home.jsx";
import Result from "./pages/Result.jsx";
import Login from "./pages/Login.jsx";
import Brewery from "./pages/Brewery.jsx";
import Admin from "./pages/Admin.jsx";
import Print from "./pages/Print.jsx";
import Logo from "./components/Logo.jsx";
import { api } from "./api.js";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Consumers: scan and see the result. Nothing else is reachable from here. */}
        <Route path="/" element={<Home />} />
        <Route path="/v/:code" element={<Result />} />

        {/* Staff: signed-in screens only. */}
        <Route path="/staff/login" element={<Login />} />
        <Route path="/staff" element={<StaffShell />}>
          <Route index element={<StaffIndex />} />
          <Route path="brewery" element={<Brewery />} />
          <Route path="admin" element={<Admin />} />
          <Route path="print/:ref" element={<Print />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

// Loads who is signed in. Sends anyone without a session to the sign-in page.
function useMe() {
  const navigate = useNavigate();
  const [me, setMe] = useState(null);
  useEffect(() => {
    api("/api/auth/me")
      .then(setMe)
      .catch(() => navigate("/staff/login", { replace: true }));
  }, [navigate]);
  return me;
}

function StaffIndex() {
  const me = useMe();
  if (!me) return null;
  return <Navigate to={me.role === "platform_admin" ? "/staff/admin" : "/staff/brewery"} replace />;
}

function StaffShell() {
  const me = useMe();
  const navigate = useNavigate();
  if (!me) return <p className="mute pad">Checking your sign-in…</p>;

  async function signOut() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    navigate("/staff/login", { replace: true });
  }

  return (
    <div className="app">
      <aside className="side">
        <Logo height={46} />
        <nav className="nav" aria-label="Staff">
          {me.role === "brewery_staff" && <NavLink to="/staff/brewery">Brewery dashboard</NavLink>}
          {me.role === "platform_admin" && <NavLink to="/staff/admin">Platform admin</NavLink>}
        </nav>
        <div className="side-foot">
          <div>{me.email}</div>
          <button className="ghost" onClick={signOut}>Sign out</button>
        </div>
      </aside>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
