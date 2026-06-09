import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useEffect, useState, useCallback, useRef } from "react";
import { useAuth } from "../lib/auth";
import api from "../lib/api";
import { playNotificationSound, requestBrowserNotificationPermission, showBrowserNotification } from "../lib/notify";
import NotificationModal from "../components/NotificationModal";
import { LayoutDashboard, Users, Calendar, MessageCircle, LogOut, Bell, Search, Cake, PartyPopper, Shield, CreditCard } from "lucide-react";

const iconForTipo = (tipo) => {
  if (tipo === "aniversario") return Cake;
  if (tipo?.startsWith("marco_")) return PartyPopper;
  return Calendar;
};

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notes, setNotes] = useState({ items: [], unread: 0 });
  const [open, setOpen] = useState(false);
  const [selectedNote, setSelectedNote] = useState(null);
  const knownIds = useRef(new Set());
  const initialized = useRef(false);

  const NAV = [
    { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard", testid: "nav-dashboard" },
    { to: "/leads", icon: Users, label: "Leads & Funil", testid: "nav-leads" },
    { to: "/agenda", icon: Calendar, label: "Agenda", testid: "nav-agenda" },
    ...(user?.role === "admin" ? [{ to: "/disparos", icon: MessageCircle, label: "Disparos WhatsApp", testid: "nav-disparos" }] : []),
    { to: "/equipe", icon: Shield, label: "Equipe", testid: "nav-equipe" },
    { to: "/planos", icon: CreditCard, label: "Planos", testid: "nav-planos" },
  ];

  const loadNotes = useCallback(async () => {
    try {
      const { data } = await api.get("/notifications");
      if (initialized.current) {
        const newOnes = (data.items || []).filter(n => !knownIds.current.has(n.id) && !n.lida);
        if (newOnes.length > 0) {
          playNotificationSound();
          newOnes.slice(0, 3).forEach(n => showBrowserNotification(n.titulo, n.mensagem));
        }
      }
      (data.items || []).forEach(n => knownIds.current.add(n.id));
      initialized.current = true;
      setNotes(data);
    } catch {}
  }, []);

  useEffect(() => {
    requestBrowserNotificationPermission();
    loadNotes();
    const t = setInterval(loadNotes, 10000);
    return () => clearInterval(t);
  }, [loadNotes]);

  const handleLogout = async () => { await logout(); navigate("/"); };

  const markAllRead = async () => { await api.post("/notifications/read-all"); loadNotes(); };

  const openNote = async (n) => {
    setSelectedNote(n);
    setOpen(false);
    if (!n.lida) {
      try { await api.post(`/notifications/${n.id}/read`); } catch {}
      loadNotes();
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] flex text-white">
      <aside className="w-64 border-r border-zinc-900 bg-[#080808] hidden md:flex flex-col">
        <Link to="/dashboard" className="flex items-center gap-2 px-6 h-20 border-b border-zinc-900" data-testid="sidebar-logo">
          <div className="w-9 h-9 bg-emerald-500 rounded-md flex items-center justify-center font-heading font-bold text-black">C</div>
          <span className="font-heading font-bold text-lg">Conect<span className="text-emerald-500">+</span></span>
        </Link>
        <nav className="flex-1 py-6 space-y-1 px-3 overflow-y-auto">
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
              <div className="font-medium truncate flex items-center gap-1" data-testid="user-name">
                {user?.nome}
                {user?.role === "admin" && <span className="text-yellow-400">★</span>}
              </div>
              <div className="text-zinc-500 truncate">{user?.cargo_funcao}</div>
            </div>
          </div>
          <button onClick={handleLogout} data-testid="logout-btn" className="w-full flex items-center gap-2 text-xs text-zinc-400 hover:text-red-400 transition px-2 py-2">
            <LogOut className="w-3.5 h-3.5" /> Sair
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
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
                  ) : notes.items.map(n => {
                    const Icon = iconForTipo(n.tipo);
                    return (
                      <button key={n.id} onClick={() => openNote(n)} data-testid={`notification-item-${n.id}`}
                        className={`w-full text-left px-4 py-3 border-b border-zinc-900 last:border-0 hover:bg-white/5 transition flex gap-3 ${!n.lida ? "bg-emerald-500/5" : ""}`}>
                        <Icon className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" strokeWidth={1.5} />
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm">{n.titulo}</div>
                          <div className="text-xs text-zinc-400 mt-0.5 truncate">{n.mensagem}</div>
                          <div className="text-[10px] text-zinc-600 mt-1 font-mono">{new Date(n.criado_em).toLocaleString("pt-BR")}</div>
                        </div>
                        {!n.lida && <span className="w-2 h-2 rounded-full bg-emerald-500 mt-2 shrink-0"></span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-10 overflow-x-hidden">
          <Outlet context={{ refreshNotes: loadNotes }} />
        </main>
      </div>

      <NotificationModal note={selectedNote} onClose={() => setSelectedNote(null)} onAfterAction={loadNotes} />
    </div>
  );
}
