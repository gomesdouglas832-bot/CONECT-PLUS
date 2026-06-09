import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../lib/api";
import { Plus, X, Trash2, Edit } from "lucide-react";
import { toast } from "sonner";

const STATUSES = ["Novo", "Em Atendimento", "Orçamento Feito", "Ganho", "Perdido"];
const TIERS = ["Bronze", "Prata", "Ouro"];
const emptyLead = { nome_completo: "", telefone_whatsapp: "", email: "", endereco_obra_campo: "", data_nascimento: "", status_funil: "Novo", tier: "Bronze", observacoes: "", valor_orcamento: 0 };

export default function Leads() {
  const [searchParams] = useSearchParams();
  const filterStatus = searchParams.get("status");
  const [leads, setLeads] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyLead);
  const [dragging, setDragging] = useState(null);

  const load = async () => { const { data } = await api.get("/leads"); setLeads(data); };
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form, valor_orcamento: parseFloat(form.valor_orcamento) || 0 };
      if (editing) await api.patch(`/leads/${editing}`, payload);
      else await api.post("/leads", payload);
      toast.success(editing ? "Lead atualizado" : "Lead cadastrado");
      setOpen(false); setEditing(null); setForm(emptyLead);
      load();
    } catch { toast.error("Falha ao salvar"); }
  };

  const remove = async (id) => {
    if (!window.confirm("Excluir este lead?")) return;
    await api.delete(`/leads/${id}`); toast.success("Removido"); load();
  };

  const openEdit = (l) => { setEditing(l.id); setForm({ ...emptyLead, ...l }); setOpen(true); };

  const onDrop = async (status) => {
    if (!dragging) return;
    const lead = leads.find(l => l.id === dragging);
    if (lead && lead.status_funil !== status) {
      await api.patch(`/leads/${dragging}`, { status_funil: status });
      load();
      toast.success(`Movido para ${status}`);
    }
    setDragging(null);
  };

  const tierBadge = (t) => {
    const c = t === "Ouro" ? "text-yellow-400 border-yellow-400/40" : t === "Prata" ? "text-zinc-300 border-zinc-400/40" : "text-amber-700 border-amber-700/40";
    return <span className={`text-[10px] uppercase font-mono px-1.5 py-0.5 border rounded ${c}`}>{t}</span>;
  };

  const visibleStatuses = filterStatus ? STATUSES.filter(s => s === filterStatus) : STATUSES;

  return (
    <div data-testid="leads-page">
      <div className="flex items-center justify-between mb-8">
        <div>
          <span className="text-xs text-emerald-500 uppercase font-mono tracking-widest">/ Pipeline</span>
          <h1 className="font-heading text-4xl font-semibold tracking-tight mt-2">Leads & Funil</h1>
          <p className="text-zinc-400 mt-2">
            {filterStatus ? <>Filtrando: <span className="text-emerald-400">{filterStatus}</span> · <a href="/leads" className="text-zinc-300 underline hover:text-white">Limpar</a></> : "Arraste os cards entre as colunas para mover no funil."}
          </p>
        </div>
        <button onClick={() => { setEditing(null); setForm(emptyLead); setOpen(true); }} data-testid="new-lead-btn"
          className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold px-5 py-2.5 rounded-md flex items-center gap-2 transition">
          <Plus className="w-4 h-4" /> Novo Lead
        </button>
      </div>

      <div className={`grid grid-cols-1 md:grid-cols-3 ${filterStatus ? "" : "xl:grid-cols-5"} gap-4`}>
        {visibleStatuses.map(s => {
          const colLeads = leads.filter(l => l.status_funil === s);
          const color = s === "Ganho" ? "border-emerald-500/40" : s === "Perdido" ? "border-red-500/40" : "border-zinc-800";
          return (
            <div key={s} className={`bg-[#0A0A0A] border ${color} rounded-lg p-3 min-h-[400px]`}
              onDragOver={(e) => e.preventDefault()} onDrop={() => onDrop(s)} data-testid={`column-${s}`}>
              <div className="flex items-center justify-between mb-3 px-1">
                <span className="text-sm font-heading font-medium">{s}</span>
                <span className="font-mono text-xs text-zinc-500">{colLeads.length}</span>
              </div>
              <div className="space-y-2">
                {colLeads.map(l => (
                  <div key={l.id} draggable onDragStart={() => setDragging(l.id)} onDragEnd={() => setDragging(null)}
                    data-testid={`lead-card-${l.id}`}
                    className="bg-black/60 border border-zinc-900 hover:border-emerald-500/50 rounded-md p-3 cursor-move transition group">
                    <div className="flex items-start justify-between mb-1">
                      <div className="font-medium text-sm">{l.nome_completo}</div>
                      {tierBadge(l.tier)}
                    </div>
                    <div className="text-[11px] text-zinc-500 font-mono">{l.telefone_whatsapp}</div>
                    {l.valor_orcamento > 0 && <div className="text-xs text-emerald-400 font-mono mt-1">R$ {Number(l.valor_orcamento).toLocaleString("pt-BR")}</div>}
                    {l.criado_por_nome && <div className="text-[10px] text-zinc-600 mt-1">por {l.criado_por_nome}</div>}
                    <div className="opacity-0 group-hover:opacity-100 transition flex gap-1 mt-2">
                      <button onClick={() => openEdit(l)} data-testid={`edit-lead-${l.id}`} className="text-xs text-zinc-400 hover:text-emerald-400 p-1"><Edit className="w-3 h-3" /></button>
                      <button onClick={() => remove(l.id)} data-testid={`delete-lead-${l.id}`} className="text-xs text-zinc-400 hover:text-red-400 p-1"><Trash2 className="w-3 h-3" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {open && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="bg-[#0A0A0A] border border-zinc-800 rounded-lg p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()} data-testid="lead-modal">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-heading text-2xl font-semibold">{editing ? "Editar Lead" : "Novo Lead"}</h3>
              <button onClick={() => setOpen(false)} data-testid="close-modal"><X className="w-5 h-5 text-zinc-500 hover:text-white" /></button>
            </div>
            <form onSubmit={save} className="space-y-4">
              <input required placeholder="Nome completo *" value={form.nome_completo} onChange={(e) => setForm({...form, nome_completo: e.target.value})} data-testid="form-nome"
                className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5" />
              <input required placeholder="WhatsApp * (5511999999999)" value={form.telefone_whatsapp} onChange={(e) => setForm({...form, telefone_whatsapp: e.target.value})} data-testid="form-telefone"
                className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5" />
              <input type="email" placeholder="E-mail" value={form.email || ""} onChange={(e) => setForm({...form, email: e.target.value})} data-testid="form-email"
                className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5" />
              <input placeholder="Endereço da obra/campo" value={form.endereco_obra_campo || ""} onChange={(e) => setForm({...form, endereco_obra_campo: e.target.value})} data-testid="form-endereco"
                className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5" />
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Data de nascimento</label>
                <input type="date" value={form.data_nascimento || ""} onChange={(e) => setForm({...form, data_nascimento: e.target.value})} data-testid="form-nascimento"
                  className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select value={form.status_funil} onChange={(e) => setForm({...form, status_funil: e.target.value})} data-testid="form-status"
                  className="bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5">
                  {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <select value={form.tier} onChange={(e) => setForm({...form, tier: e.target.value})} data-testid="form-tier"
                  className="bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5">
                  {TIERS.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <input type="number" step="0.01" placeholder="Valor do orçamento (R$)" value={form.valor_orcamento} onChange={(e) => setForm({...form, valor_orcamento: e.target.value})} data-testid="form-valor"
                className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5" />
              <textarea rows={3} placeholder="Observações" value={form.observacoes || ""} onChange={(e) => setForm({...form, observacoes: e.target.value})} data-testid="form-obs"
                className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5"></textarea>
              <button type="submit" data-testid="form-submit" className="w-full bg-emerald-500 hover:bg-emerald-400 text-black font-semibold py-3 rounded-md transition">
                {editing ? "Salvar alterações" : "Cadastrar lead"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
