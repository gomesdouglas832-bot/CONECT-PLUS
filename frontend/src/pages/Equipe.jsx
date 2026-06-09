import { useEffect, useState } from "react";
import api from "../lib/api";
import { useAuth } from "../lib/auth";
import { Check, X, Shield, UserCheck, UserX, Crown } from "lucide-react";
import { toast } from "sonner";

const statusColor = (s) => s === "aprovado" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
  : s === "pending" ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
  : "bg-red-500/10 text-red-400 border-red-500/30";

export default function Equipe() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const isAdmin = me?.role === "admin";

  const load = async () => { const { data } = await api.get("/users"); setUsers(data); };
  useEffect(() => { load(); }, []);

  const update = async (id, patch) => {
    try { await api.patch(`/users/${id}`, patch); toast.success("Atualizado"); load(); }
    catch (e) { toast.error(e?.response?.data?.detail || "Falha"); }
  };

  const remove = async (id) => {
    if (!window.confirm("Excluir este usuário definitivamente?")) return;
    try { await api.delete(`/users/${id}`); toast.success("Removido"); load(); }
    catch (e) { toast.error(e?.response?.data?.detail || "Falha"); }
  };

  const pending = users.filter(u => u.status === "pending");
  const aprovados = users.filter(u => u.status === "aprovado");
  const suspensos = users.filter(u => u.status === "suspenso");

  return (
    <div data-testid="equipe-page">
      <div className="mb-8">
        <span className="text-xs text-emerald-500 uppercase font-mono tracking-widest">/ Time</span>
        <h1 className="font-heading text-4xl font-semibold tracking-tight mt-2">Equipe</h1>
        <p className="text-zinc-400 mt-2">{isAdmin ? "Aprove cadastros, defina papéis e gerencie acesso." : "Veja seus colegas de equipe."}</p>
      </div>

      {isAdmin && pending.length > 0 && (
        <div className="mb-8 bg-amber-500/5 border border-amber-500/30 rounded-lg p-6" data-testid="pending-section">
          <h2 className="font-heading text-xl font-medium mb-4 flex items-center gap-2"><UserCheck className="w-5 h-5 text-amber-400" /> Aguardando aprovação ({pending.length})</h2>
          <div className="space-y-2">
            {pending.map(u => (
              <div key={u.id} className="bg-black/40 border border-amber-500/20 rounded-md p-4 flex flex-wrap items-center gap-4" data-testid={`user-${u.id}`}>
                <div className="flex-1 min-w-[200px]">
                  <div className="font-medium">{u.nome}</div>
                  <div className="text-xs text-zinc-500">{u.email} · {u.cargo_funcao}</div>
                </div>
                <select onChange={(e) => update(u.id, { role: e.target.value })} defaultValue={u.role || "vendedor"}
                  data-testid={`role-${u.id}`}
                  className="bg-black border border-zinc-800 rounded-md px-3 py-2 text-sm">
                  <option value="vendedor">Vendedor</option>
                  <option value="admin">Administrador</option>
                </select>
                <button onClick={() => update(u.id, { status: "aprovado" })} data-testid={`approve-${u.id}`}
                  className="bg-emerald-500 hover:bg-emerald-400 text-black px-4 py-2 rounded-md text-sm font-semibold flex items-center gap-2">
                  <Check className="w-4 h-4" /> Aprovar
                </button>
                <button onClick={() => remove(u.id)} data-testid={`reject-${u.id}`}
                  className="bg-transparent border border-red-500/40 hover:bg-red-500/10 text-red-400 px-3 py-2 rounded-md text-sm flex items-center gap-2">
                  <X className="w-4 h-4" /> Rejeitar
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-[#0A0A0A] border border-zinc-900 rounded-lg p-6 mb-6">
        <h2 className="font-heading text-xl font-medium mb-4 flex items-center gap-2"><Shield className="w-5 h-5 text-emerald-500" /> Aprovados ({aprovados.length})</h2>
        <div className="space-y-2">
          {aprovados.map(u => (
            <div key={u.id} className="bg-black/40 rounded-md p-4 flex flex-wrap items-center gap-4" data-testid={`approved-${u.id}`}>
              <div className="w-10 h-10 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-semibold">
                {u.nome?.[0]?.toUpperCase() || "U"}
              </div>
              <div className="flex-1 min-w-[200px]">
                <div className="font-medium flex items-center gap-2">
                  {u.nome}
                  {u.role === "admin" && <Crown className="w-3.5 h-3.5 text-yellow-400" />}
                </div>
                <div className="text-xs text-zinc-500">{u.email || ""} · {u.cargo_funcao}</div>
              </div>
              <span className={`text-[10px] uppercase border rounded px-2 py-0.5 ${statusColor(u.status)}`}>{u.status}</span>
              <span className="text-xs text-zinc-500 font-mono uppercase">{u.role || "vendedor"}</span>
              {isAdmin && u.id !== me.id && (
                <>
                  <select onChange={(e) => update(u.id, { role: e.target.value })} defaultValue={u.role || "vendedor"}
                    data-testid={`role-select-${u.id}`}
                    className="bg-black border border-zinc-800 rounded-md px-3 py-1.5 text-sm">
                    <option value="vendedor">Vendedor</option>
                    <option value="admin">Administrador</option>
                  </select>
                  <button onClick={() => update(u.id, { status: "suspenso" })} data-testid={`suspend-${u.id}`}
                    className="bg-transparent border border-red-500/40 hover:bg-red-500/10 text-red-400 px-3 py-1.5 rounded-md text-xs flex items-center gap-1">
                    <UserX className="w-3.5 h-3.5" /> Suspender
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      {isAdmin && suspensos.length > 0 && (
        <div className="bg-[#0A0A0A] border border-zinc-900 rounded-lg p-6">
          <h2 className="font-heading text-xl font-medium mb-4 flex items-center gap-2 text-zinc-400"><UserX className="w-5 h-5" /> Suspensos ({suspensos.length})</h2>
          <div className="space-y-2">
            {suspensos.map(u => (
              <div key={u.id} className="bg-black/40 rounded-md p-4 flex flex-wrap items-center gap-4 opacity-60" data-testid={`suspended-${u.id}`}>
                <div className="flex-1 min-w-[200px]">
                  <div className="font-medium">{u.nome}</div>
                  <div className="text-xs text-zinc-500">{u.email} · {u.cargo_funcao}</div>
                </div>
                <button onClick={() => update(u.id, { status: "aprovado" })} data-testid={`reactivate-${u.id}`}
                  className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-md text-sm flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Reativar
                </button>
                <button onClick={() => remove(u.id)} data-testid={`delete-${u.id}`}
                  className="text-xs text-zinc-500 hover:text-red-400 px-2 py-1">Excluir
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
