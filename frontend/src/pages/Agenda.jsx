import { useEffect, useState } from "react";
import api from "../lib/api";
import { Plus, X, Trash2, Calendar as Cal, Clock, User } from "lucide-react";
import { toast } from "sonner";

const TIPOS = ["Orçamento Técnico", "Manutenção de Câmeras", "Infraestrutura", "Pós-Venda"];
const STATUSES = ["Pendente", "Realizada", "Cancelada"];
const emptyForm = { id_lead: "", tipo_visita: TIPOS[0], data_agendamento: "", horario_agendamento: "", observacoes_campo: "", vendedor_id: "", status_visita: "Pendente" };

export default function Agenda() {
  const [visitas, setVisitas] = useState([]);
  const [leads, setLeads] = useState([]);
  const [team, setTeam] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const load = async () => {
    const [v, l, u] = await Promise.all([api.get("/visitas"), api.get("/leads"), api.get("/users")]);
    setVisitas(v.data); setLeads(l.data); setTeam(u.data.filter(usr => usr.status === "aprovado" || !usr.status));
  };
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form, vendedor_id: form.vendedor_id || null };
      if (editing) {
        await api.patch(`/visitas/${editing}`, payload);
        toast.success("Visita atualizada");
      } else {
        await api.post("/visitas", payload);
        toast.success("Visita agendada!");
      }
      setOpen(false); setEditing(null); setForm(emptyForm); load();
    } catch (e) { toast.error("Falha ao salvar"); }
  };

  const remove = async (id) => {
    if (!window.confirm("Excluir esta visita?")) return;
    await api.delete(`/visitas/${id}`); load();
  };

  const openEdit = (v) => {
    setEditing(v.id);
    setForm({
      id_lead: v.id_lead,
      tipo_visita: v.tipo_visita,
      data_agendamento: v.data_agendamento,
      horario_agendamento: v.horario_agendamento,
      observacoes_campo: v.observacoes_campo || "",
      vendedor_id: v.vendedor_id || "",
      status_visita: v.status_visita || "Pendente",
    });
    setOpen(true);
  };

  const byDate = visitas.reduce((acc, v) => { (acc[v.data_agendamento] ||= []).push(v); return acc; }, {});
  const sortedDates = Object.keys(byDate).sort();

  const statusColor = (s) => s === "Realizada" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
    : s === "Cancelada" ? "bg-red-500/10 text-red-400 border-red-500/30"
    : "bg-amber-500/10 text-amber-400 border-amber-500/30";

  return (
    <div data-testid="agenda-page">
      <div className="flex items-center justify-between mb-8">
        <div>
          <span className="text-xs text-emerald-500 uppercase font-mono tracking-widest">/ Compromissos</span>
          <h1 className="font-heading text-4xl font-semibold tracking-tight mt-2">Agenda</h1>
          <p className="text-zinc-400 mt-2">Clique em uma visita para editar.</p>
        </div>
        <button onClick={() => { setEditing(null); setForm(emptyForm); setOpen(true); }} data-testid="new-visit-btn"
          className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold px-5 py-2.5 rounded-md flex items-center gap-2 transition">
          <Plus className="w-4 h-4" /> Agendar Visita
        </button>
      </div>

      {sortedDates.length === 0 ? (
        <div className="bg-[#0A0A0A] border border-zinc-900 rounded-lg p-12 text-center text-zinc-500" data-testid="empty-agenda">
          <Cal className="w-12 h-12 mx-auto mb-4 opacity-30" />Nenhuma visita agendada ainda.
        </div>
      ) : (
        <div className="space-y-6">
          {sortedDates.map(date => (
            <div key={date} data-testid={`day-${date}`}>
              <div className="flex items-center gap-3 mb-3">
                <Cal className="w-4 h-4 text-emerald-500" />
                <span className="font-heading font-medium text-lg">{new Date(date + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {byDate[date].sort((a,b) => a.horario_agendamento.localeCompare(b.horario_agendamento)).map(v => (
                  <button key={v.id} onClick={() => openEdit(v)} data-testid={`visit-${v.id}`}
                    className="text-left bg-[#0A0A0A] border border-zinc-900 hover:border-emerald-500/40 rounded-lg p-5 transition cursor-pointer">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="font-medium">{v.lead_nome}</div>
                        <div className="text-xs text-zinc-500">{v.tipo_visita}</div>
                      </div>
                      <span className={`text-[10px] uppercase border rounded px-2 py-0.5 ${statusColor(v.status_visita)}`}>{v.status_visita}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm font-mono text-emerald-400">
                      <Clock className="w-3.5 h-3.5" /> {v.horario_agendamento}
                    </div>
                    {v.vendedor_nome && (
                      <div className="flex items-center gap-2 text-xs text-zinc-400 mt-2">
                        <User className="w-3 h-3" /> {v.vendedor_nome}
                      </div>
                    )}
                    {v.observacoes_campo && <div className="text-xs text-zinc-500 mt-2 italic">"{v.observacoes_campo}"</div>}
                    <div className="flex gap-2 mt-4 pt-3 border-t border-zinc-900 items-center">
                      <span className="text-xs text-emerald-500">Clique para editar →</span>
                      <button onClick={(e) => { e.stopPropagation(); remove(v.id); }} data-testid={`delete-visit-${v.id}`} className="ml-auto text-zinc-500 hover:text-red-400 p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="bg-[#0A0A0A] border border-zinc-800 rounded-lg p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()} data-testid="visit-modal">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-heading text-2xl font-semibold">{editing ? "Editar visita" : "Agendar visita"}</h3>
              <button onClick={() => setOpen(false)}><X className="w-5 h-5 text-zinc-500 hover:text-white" /></button>
            </div>
            <form onSubmit={save} className="space-y-4">
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Cliente *</label>
                <select required value={form.id_lead} onChange={(e) => setForm({...form, id_lead: e.target.value})} data-testid="visit-form-lead"
                  className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5" disabled={!!editing}>
                  <option value="">Selecionar cliente</option>
                  {leads.map(l => <option key={l.id} value={l.id}>{l.nome_completo}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Tipo</label>
                <select value={form.tipo_visita} onChange={(e) => setForm({...form, tipo_visita: e.target.value})} data-testid="visit-form-tipo"
                  className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5">
                  {TIPOS.map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Vendedor responsável</label>
                <select value={form.vendedor_id} onChange={(e) => setForm({...form, vendedor_id: e.target.value})} data-testid="visit-form-vendedor"
                  className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5">
                  <option value="">— eu mesmo —</option>
                  {team.map(u => <option key={u.id} value={u.id}>{u.nome}{u.cargo_funcao ? ` · ${u.cargo_funcao}` : ""}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-zinc-500 block mb-1">Data</label>
                  <input type="date" required value={form.data_agendamento} onChange={(e) => setForm({...form, data_agendamento: e.target.value})} data-testid="visit-form-data"
                    className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5" />
                </div>
                <div>
                  <label className="text-xs text-zinc-500 block mb-1">Horário</label>
                  <input type="time" required value={form.horario_agendamento} onChange={(e) => setForm({...form, horario_agendamento: e.target.value})} data-testid="visit-form-hora"
                    className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5" />
                </div>
              </div>
              {editing && (
                <div>
                  <label className="text-xs text-zinc-500 block mb-1">Status</label>
                  <select value={form.status_visita} onChange={(e) => setForm({...form, status_visita: e.target.value})} data-testid="visit-form-status"
                    className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5">
                    {STATUSES.map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
              )}
              <textarea rows={3} placeholder="Observações de campo" value={form.observacoes_campo} onChange={(e) => setForm({...form, observacoes_campo: e.target.value})} data-testid="visit-form-obs"
                className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5"></textarea>
              <button type="submit" data-testid="visit-form-submit" className="w-full bg-emerald-500 hover:bg-emerald-400 text-black font-semibold py-3 rounded-md transition">
                {editing ? "Salvar alterações" : "Agendar"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
