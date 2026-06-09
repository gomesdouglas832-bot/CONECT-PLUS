import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "../lib/auth";
import api from "../lib/api";
import { LayoutDashboard, Users, Calendar, MessageCircle, LogOut, Bell, Search } from "lucide-react";

const NAV = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard", testid: "nav-dashboard" },
  { to: "/leads", icon: Users, label: "Leads & Funil", testid: "nav-leads" },
  { to: "/agenda", icon: Calendar, label: "Agenda", testid: "nav-agenda" },
  { to: "/disparos", icon: MessageCircle, label: "Disparos WhatsApp", testid: "nav-disparos" },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notes, setNotes] = useState({ items: [], unread: 0 });
  const [open, setOpen] = useState(false);

  const loadNotes = useCallback(async () => {
    try {
      const { data } = await api.get("/notifications");
      setNotes(data);
    } catch {}
  }, []);

  useEffect(() => {
    loadNotes();
    const t = setInterval(loadNotes, 10000); // polling 10s
    return () => clearInterval(t);
  }, [loadNotes]);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const markAllRead = async () => {
    await api.post("/notifications/read-all");
    loadNotes();
  };

  return (
    <div className="min-h-screen bg-[#050505] flex text-white">
      {/* SIDEBAR */}
      <aside className="w-64 border-r border-zinc-900 bg-[#080808] hidden md:flex flex-col">
        <Link to="/dashboard" className="flex items-center gap-2 px-6 h-20 border-b border-zinc-900" data-testid="sidebar-logo">
          <div className="w-9 h-9 bg-emerald-500 rounded-md flex items-center justify-center font-heading font-bold text-black">C</div>
          <span className="font-heading font-bold text-lg">Conect<span className="text-emerald-500">+</span></span>
        </Link>
        <nav className="flex-1 py-6 space-y-1 px-3">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} data-testid={n.testid}
              className={({isActive}) => `flex items-center gap-3 px-4 py-2.5 rounded-md text-sm transition ${isActive ? "bg-emerald-500/10 text-emerald-400 border-l-2 border-emerald-500" : "text-zinc-400 hover:bg-white/5 hover:text-white"}`}>
              <n.icon className="w-4 h-4" strokeWidth={1.5} /> {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-zinc-900 p-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-semibold text-sm">
              {user?.nome?.[0]?.toUpperCase() || "U"}
            </div>
            <div className="text-xs flex-1 min-w-0">
              <div className="font-medium truncate" data-testid="user-name">{user?.nome}</div>
              <div className="text-zinc-500 truncate">{user?.cargo_funcao}</div>
            </div>
          </div>
          <button onClick={handleLogout} data-testid="logout-btn" className="w-full flex items-center gap-2 text-xs text-zinc-400 hover:text-red-400 transition px-2 py-2">
            <LogOut className="w-3.5 h-3.5" /> Sair
          </button>
        </div>
      </aside>

      {/* MAIN */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* TOP */}
        <header className="h-20 border-b border-zinc-900 glass px-6 lg:px-10 flex items-center justify-between sticky top-0 z-40">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <Search className="w-4 h-4 text-zinc-500" />
            <input placeholder="Buscar leads, visitas..." className="bg-transparent outline-none text-sm flex-1 placeholder:text-zinc-600" data-testid="search-input" />
          </div>
          <div className="flex items-center gap-2 relative">
            <button onClick={() => setOpen(!open)} data-testid="notifications-bell"
              className="relative w-10 h-10 rounded-md border border-zinc-800 hover:border-emerald-500 flex items-center justify-center transition">
              <Bell className={`w-4 h-4 text-zinc-300 ${notes.unread > 0 ? "bell-shake text-emerald-400" : ""}`} strokeWidth={1.5} />
              {notes.unread > 0 && (
                <span data-testid="notifications-badge" className="absolute -top-1 -right-1 bg-emerald-500 text-black text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center font-mono">
                  {notes.unread}
                </span>
              )}
            </button>
            {open && (
              <div className="absolute right-0 top-12 w-96 bg-[#0A0A0A] border border-zinc-800 rounded-md shadow-2xl z-50" data-testid="notifications-panel">
                <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-900">
                  <span className="font-heading font-semibold">Notificações</span>
                  <button onClick={markAllRead} className="text-xs text-emerald-500 hover:underline" data-testid="mark-all-read">Marcar todas como lidas</button>
                </div>
                <div className="max-h-96 overflow-y-auto">
                  {notes.items.length === 0 ? (
                    <div className="p-8 text-center text-sm text-zinc-500">Nenhuma notificação</div>
                  ) : notes.items.map(n => (
                    <div key={n.id} className={`px-4 py-3 border-b border-zinc-900 last:border-0 ${!n.lida ? "bg-emerald-500/5" : ""}`}>
                      <div className="font-medium text-sm">{n.titulo}</div>
                      <div className="text-xs text-zinc-400 mt-0.5">{n.mensagem}</div>
                      <div className="text-[10px] text-zinc-600 mt-1 font-mono">{new Date(n.criado_em).toLocaleString("pt-BR")}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-10 overflow-x-hidden">
          <Outlet context={{ refreshNotes: loadNotes }} />
        </main>
      </div>
    </div>
  );
}
