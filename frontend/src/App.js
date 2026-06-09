import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider, useAuth } from "./lib/auth";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import AppLayout from "./pages/AppLayout";
import Dashboard from "./pages/Dashboard";
import Leads from "./pages/Leads";
import Agenda from "./pages/Agenda";
import Disparos from "./pages/Disparos";
import Equipe from "./pages/Equipe";
import Planos from "./pages/Planos";
import PendingApproval from "./pages/PendingApproval";
import "./index.css";

function Protected({ children, adminOnly = false }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-[#050505] flex items-center justify-center text-zinc-500">Carregando...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.status === "pending") return <PendingApproval />;
  if (adminOnly && user.role !== "admin") return <Navigate to="/dashboard" replace />;
  return children;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster theme="dark" position="top-right" richColors />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/" element={<Protected><AppLayout /></Protected>}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="leads" element={<Leads />} />
            <Route path="agenda" element={<Agenda />} />
            <Route path="disparos" element={<Protected adminOnly><Disparos /></Protected>} />
            <Route path="equipe" element={<Equipe />} />
            <Route path="planos" element={<Planos />} />
            <Route path="payment-status" element={<Planos />} />
          </Route>
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
