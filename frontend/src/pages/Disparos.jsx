import { useEffect, useState } from "react";
import api from "../lib/api";
import { Plus, X, Send, Sparkles, MessageCircle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

const TIPOS_IA = [
  { value: "aniversario", label: "Aniversário" },
  { value: "marco_6_meses", label: "Marco 6 meses" },
  { value: "marco_1_ano", label: "Marco 1 ano" },
  { value: "marco_5_anos", label: "Marco 5 anos" },
  { value: "confirmacao_visita", label: "Confirmação de visita" },
  { value: "personalizada", label: "Personalizada (com contexto)" },
];

export default function Disparos() {
  const [disparos, setDisparos] = useState([]);
  const [leads, setLeads] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ id_lead: "", mensagem_enviada: "" });
  const [tipoIA, setTipoIA] = useState("personalizada");
  const [contexto, setContexto] = useState("");
  const [generating, setGenerating] = useState(false);

  const load = async () => {
    const [d, l] = await Promise.all([api.get("/disparos"), api.get("/leads")]);
    setDisparos(d.data); setLeads(l.data);
  };
  useEffect(() => { load(); }, []);

  const gerarIA = async () => {
    if (!form.id_lead) return toast.error("Selecione um cliente");
    setGenerating(true);
    try {
      const { data } = await api.post("/ai/gerar-mensagem", { id_lead: form.id_lead, tipo: tipoIA, contexto });
      setForm({ ...form, mensagem_enviada: data.mensagem });
      toast.success("Mensagem gerada!");
    } catch { toast.error("Falha ao gerar mensagem"); }
    finally { setGenerating(false); }
  };

  const enviar = async (e) => {
    e.preventDefault();
    try {
      await api.post("/disparos", form);
      toast.success("Mensagem enviada!");
      setOpen(false);
      setForm({ id_lead: "", mensagem_enviada: "" });
      setContexto("");
      load();
    } catch { toast.error("Falha ao enviar"); }
  };

  return (
    <div data-testid="disparos-page">
      <div className="flex items-center justify-between mb-8">
        <div>
          <span className="text-xs text-emerald-500 uppercase font-mono tracking-widest">/ Central Zap</span>
          <h1 className="font-heading text-4xl font-semibold tracking-tight mt-2">Disparos WhatsApp</h1>
          <p className="text-zinc-400 mt-2">Histórico de mensagens — mensagens são <span className="text-amber-400">MOCKED</span> para MVP.</p>
        </div>
        <button onClick={() => setOpen(true)} data-testid="new-disparo-btn"
          className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold px-5 py-2.5 rounded-md flex items-center gap-2 transition">
          <Plus className="w-4 h-4" /> Novo Disparo
        </button>
      </div>

      {disparos.length === 0 ? (
        <div className="bg-[#0A0A0A] border border-zinc-900 rounded-lg p-12 text-center text-zinc-500" data-testid="empty-disparos">
          <MessageCircle className="w-12 h-12 mx-auto mb-4 opacity-30" />
          Nenhum disparo registrado.
        </div>
      ) : (
        <div className="bg-[#0A0A0A] border border-zinc-900 rounded-lg divide-y divide-zinc-900">
          {disparos.map(d => (
            <div key={d.id} className="p-5 flex gap-4" data-testid={`disparo-${d.id}`}>
              <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <MessageCircle className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <div>
                    <span className="font-medium">{d.lead_nome}</span>
                    <span className="text-xs text-zinc-500 ml-2 font-mono">{d.telefone}</span>
                  </div>
                  <span className="flex items-center gap-1 text-xs text-emerald-500"><CheckCircle2 className="w-3 h-3" /> {d.status_envio}</span>
                </div>
                <div className="text-sm text-zinc-300 whitespace-pre-wrap">{d.mensagem_enviada}</div>
                <div className="text-[11px] text-zinc-600 font-mono mt-2">{new Date(d.data_hora_envio).toLocaleString("pt-BR")}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="bg-[#0A0A0A] border border-zinc-800 rounded-lg p-6 w-full max-w-xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()} data-testid="disparo-modal">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-heading text-2xl font-semibold">Novo disparo</h3>
              <button onClick={() => setOpen(false)}><X className="w-5 h-5 text-zinc-500 hover:text-white" /></button>
            </div>
            <form onSubmit={enviar} className="space-y-4">
              <select required value={form.id_lead} onChange={(e) => setForm({...form, id_lead: e.target.value})} data-testid="disparo-form-lead"
                className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5">
                <option value="">Selecionar cliente *</option>
                {leads.map(l => <option key={l.id} value={l.id}>{l.nome_completo} — {l.telefone_whatsapp}</option>)}
              </select>

              <div className="bg-black/50 border border-emerald-500/20 rounded-md p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm text-emerald-400"><Sparkles className="w-4 h-4" /> Gerar com IA (Claude Sonnet 4.5)</div>
                <select value={tipoIA} onChange={(e) => setTipoIA(e.target.value)} data-testid="disparo-tipo-ia"
                  className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2 text-sm">
                  {TIPOS_IA.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
                {(tipoIA === "personalizada" || tipoIA === "confirmacao_visita") && (
                  <input value={contexto} onChange={(e) => setContexto(e.target.value)} placeholder="Contexto adicional (opcional)" data-testid="disparo-contexto"
                    className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2 text-sm" />
                )}
                <button type="button" onClick={gerarIA} disabled={generating || !form.id_lead} data-testid="disparo-gerar-ia"
                  className="w-full bg-emerald-500/10 border border-emerald-500/40 hover:bg-emerald-500 hover:text-black text-emerald-400 disabled:opacity-50 py-2 rounded-md text-sm font-medium transition flex items-center justify-center gap-2">
                  <Sparkles className="w-3.5 h-3.5" /> {generating ? "Gerando..." : "Gerar mensagem com IA"}
                </button>
              </div>

              <textarea required rows={5} placeholder="Mensagem a enviar *" value={form.mensagem_enviada} onChange={(e) => setForm({...form, mensagem_enviada: e.target.value})} data-testid="disparo-mensagem"
                className="w-full bg-black border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-2.5"></textarea>
              <button type="submit" data-testid="disparo-submit" className="w-full bg-emerald-500 hover:bg-emerald-400 text-black font-semibold py-3 rounded-md transition flex items-center justify-center gap-2">
                <Send className="w-4 h-4" /> Enviar mensagem
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
