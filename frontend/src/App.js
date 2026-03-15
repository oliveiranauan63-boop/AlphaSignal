import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useState, useEffect, createContext, useContext } from "react";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import { Toaster } from "./components/ui/sonner";
import "./App.css";

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

function App() {
  const SESSION_TTL = 30 * 60 * 1000; // 30 minutos

  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    const auth = localStorage.getItem("alphasignal_auth");
    const ts = parseInt(localStorage.getItem("alphasignal_auth_ts") || "0");
    if (auth === "true" && Date.now() - ts < SESSION_TTL) return true;
    localStorage.removeItem("alphasignal_auth");
    localStorage.removeItem("alphasignal_auth_ts");
    localStorage.removeItem("alphasignal_auth_ts");
    return false;
  });

  const login = () => {
    localStorage.setItem("alphasignal_auth", "true");
    localStorage.setItem("alphasignal_auth_ts", Date.now().toString());
    setIsAuthenticated(true);
  };

  const logout = () => {
    localStorage.removeItem("alphasignal_auth");
    localStorage.removeItem("alphasignal_auth_ts");
    setIsAuthenticated(false);
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, login, logout }}>
      <div className="dark min-h-screen bg-[#050505]">
        <BrowserRouter>
          <Routes>
            <Route
              path="/login"
              element={
                isAuthenticated ? <Navigate to="/" replace /> : <Login />
              }
            />
            <Route
              path="/"
              element={
                isAuthenticated ? <Dashboard /> : <Navigate to="/login" replace />
              }
            />
          </Routes>
        </BrowserRouter>
        <Toaster position="top-right" richColors />
      </div>
    </AuthContext.Provider>
  );
}

export default App;
