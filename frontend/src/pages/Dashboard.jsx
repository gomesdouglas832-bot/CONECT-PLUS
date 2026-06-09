import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import { useAuth } from "../lib/auth";
import { TrendingUp, Users, DollarSign, Target, Award, Cake, PartyPopper, Calendar, Sparkles } from "lucide-react";
import { toast } from "sonner";

const fmtBRL = (n) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n || 0);

function Kpi({ icon: Icon, label, value, hint, onClick, testid }) {
  return (
    <button onClick={onClick} data-testid={testid}
      className="bg-[#0A0A0A] border border-zinc-900 hover:border-emerald-500/60 hover:bg-emerald-500/5 rounded-lg p-5 transition text-left group">
      <div className="flex items-center justify-between mb-3">
        <Icon className="w-5 h-5 text-emerald-500 group-hover:scale-110 transition" strokeWidth={1.5} />
        <span className="text-[10px] uppercase tracking-widest text-zinc-600 font-mono">{label}</span>
      </div>
      <div className="font-mono text-3xl font-semibold text-white">{value}</div>
      {hint && <div className="text-xs text-zinc-500 mt-1 group-hover:text-emerald-400 transition">{hint} →</div>}
    </button>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [sending, setSending] = useState(null);

  const load = async () => {
    try { const { data } = await api.get("/dashboard/stats"); setStats(data); } catch {}
  };
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, []);

  const enviarMensagem = async (lead_id, tipo, label) => {
    if (user?.role !== "admin") return toast.error("Apenas administradores enviam mensagens");
    setSending(`${lead_id}-${tipo}`);
    try {
      const { data } = await api.post("/ai/gerar-mensagem", { id_lead: lead_id, tipo });
      await api.post("/disparos", { id_lead: lead_id, mensagem_enviada: data.mensagem });
      toast.success(`Mensagem de ${label} enviada!`);
    } catch (e) { toast.error("Falha ao gerar/enviar mensagem"); }
    finally { setSending(null); }
  };

  if (!stats) return <div className="text-zinc-500" data-testid="dashboard-loading">Carregando...</div>;
  const tierColors = { Bronze: "text-amber-700 border-amber-700/40 bg-amber-700/10", Prata: "text-zinc-300 border-zinc-400/40 bg-zinc-400/10", Ouro: "text-yellow-400 border-yellow-400/40 bg-yellow-400/10" };

  return (
    <div className="space-y-8" data-testid="dashboard-page">
      <div>
        <span className="text-xs text-emerald-500 uppercase font-mono tracking-widest">/ Visão geral</span>
        <h1 className="font-heading text-4xl font-semibold tracking-tight mt-2">Dashboard Analítico</h1>
        <p className="text-zinc-400 mt-2">Clique nos cards para detalhar.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi icon={Users} label="Novos Clientes (mês)" value={stats.novos_clientes_mes} hint="ver todos os leads"
          onClick={() => navigate("/leads")} testid="kpi-novos-clientes" />
        <Kpi icon={Target} label="Orçamentos Feitos" value={stats.orcamentos_feitos} hint="ver lista filtrada"
          onClick={() => navigate("/leads?status=Or%C3%A7amento%20Feito")} testid="kpi-orcamentos" />
        <Kpi icon={DollarSign} label="Faturamento (mês)" value={fmtBRL(stats.faturamento_mes)} hint="ver negócios ganhos"
          onClick={() => navigate("/leads?status=Ganho")} testid="kpi-faturamento" />
        <Kpi icon={TrendingUp} label="Taxa de Conversão" value={`${stats.taxa_conversao}%`} hint="ver funil completo"
          onClick={() => navigate("/leads")} testid="kpi-conversao" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-[#0A0A0A] border border-zinc-900 rounded-lg p-6" data-testid="funnel-card">
          <h3 className="font-heading text-lg font-medium mb-5">Funil de Vendas</h3>
          <div className="space-y-3">
            {Object.entries(stats.funil).map(([k, v]) => {
              const max = Math.max(...Object.values(stats.funil), 1);
              const pct = (v / max) * 100;
              const color = k === "Ganho" ? "bg-emerald-500" : k === "Perdido" ? "bg-red-500" : k === "Orçamento Feito" ? "bg-emerald-700" : "bg-zinc-700";
              return (
                <button key={k} onClick={() => navigate(`/leads?status=${encodeURIComponent(k)}`)}
                  data-testid={`funnel-row-${k}`}
                  className="w-full flex items-center gap-4 hover:bg-white/5 px-2 -mx-2 py-1 rounded transition">
                  <div className="w-32 text-sm text-zinc-400 text-left">{k}</div>
                  <div className="flex-1 h-8 bg-zinc-900 rounded-sm overflow-hidden">
                    <div className={`h-full ${color} transition-all`} style={{ width: `${pct}%` }}></div>
                  </div>
                  <div className="font-mono text-lg w-10 text-right">{v}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-[#0A0A0A] border border-zinc-900 rounded-lg p-6" data-testid="tier-card">
          <h3 className="font-heading text-lg font-medium mb-5 flex items-center gap-2"><Award className="w-4 h-4 text-emerald-500" /> Clientes por Tier</h3>
          <div className="space-y-3">
            {Object.entries(stats.tier_count).map(([k, v]) => (
              <div key={k} className={`flex items-center justify-between border rounded-md px-4 py-3 ${tierColors[k]}`}>
                <span className="font-medium">{k}</span><span className="font-mono text-xl">{v}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-4 border-t border-zinc-900 text-xs text-zinc-500 space-y-1">
            <div className="flex justify-between"><span>Em andamento</span><span className="font-mono text-white">{stats.em_andamento}</span></div>
            <div className="flex justify-between"><span>Ganhos</span><span className="font-mono text-emerald-500">{stats.ganhos}</span></div>
            <div className="flex justify-between"><span>Perdidos</span><span className="font-mono text-red-400">{stats.perdidos}</span></div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#0A0A0A] border border-zinc-900 rounded-lg p-6" data-testid="birthdays-card">
          <h3 className="font-heading text-lg font-medium mb-5 flex items-center gap-2"><Cake className="w-4 h-4 text-amber-400" /> Aniversariantes hoje</h3>
          {stats.aniversariantes.length === 0 ? (
            <div className="text-sm text-zinc-500 py-6 text-center">Nenhum aniversariante hoje</div>
          ) : (
            <div className="space-y-2">
              {stats.aniversariantes.map(a => (
                <div key={a.id} className="flex items-center justify-between bg-black/40 rounded-md p-3" data-testid={`birthday-${a.id}`}>
                  <div>
                    <div className="font-medium">{a.nome}</div>
                    <div className="text-xs text-zinc-500 font-mono">{a.telefone}</div>
                  </div>
                  {user?.role === "admin" && (
                    <button onClick={() => enviarMensagem(a.id, "aniversario", "aniversário")} disabled={sending === `${a.id}-aniversario`}
                      data-testid={`send-birthday-${a.id}`}
                      className="text-xs bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500 hover:text-black text-emerald-400 px-3 py-1.5 rounded-md transition flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3" /> {sending === `${a.id}-aniversario` ? "Gerando..." : "Enviar IA"}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#0A0A0A] border border-zinc-900 rounded-lg p-6" data-testid="milestones-card">
          <h3 className="font-heading text-lg font-medium mb-5 flex items-center gap-2"><PartyPopper className="w-4 h-4 text-emerald-500" /> Marcos da parceria</h3>
          {stats.marcos.length === 0 ? (
            <div className="text-sm text-zinc-500 py-6 text-center">Nenhum marco hoje</div>
          ) : (
            <div className="space-y-2">
              {stats.marcos.map(m => {
                const tipo = m.marco === "6 meses" ? "marco_6_meses" : m.marco === "1 ano" ? "marco_1_ano" : "marco_5_anos";
                return (
                  <div key={m.id} className="flex items-center justify-between bg-black/40 rounded-md p-3" data-testid={`milestone-${m.id}`}>
                    <div>
                      <div className="font-medium">{m.nome}</div>
                      <div className="text-xs text-emerald-400 font-mono">{m.marco} de parceria</div>
                    </div>
                    {user?.role === "admin" && (
                      <button onClick={() => enviarMensagem(m.id, tipo, m.marco)} disabled={sending === `${m.id}-${tipo}`}
                        data-testid={`send-milestone-${m.id}`}
                        className="text-xs bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500 hover:text-black text-emerald-400 px-3 py-1.5 rounded-md transition flex items-center gap-1.5">
                        <Sparkles className="w-3 h-3" /> {sending === `${m.id}-${tipo}` ? "Gerando..." : "Celebrar"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <button onClick={() => navigate("/agenda")} data-testid="next-visits-card" className="w-full text-left bg-[#0A0A0A] border border-zinc-900 hover:border-emerald-500/40 rounded-lg p-6 transition block">
        <h3 className="font-heading text-lg font-medium mb-5 flex items-center gap-2"><Calendar className="w-4 h-4 text-emerald-500" /> Próximas Visitas <span className="text-xs text-zinc-500 ml-auto">ver agenda completa →</span></h3>
        {stats.proximas_visitas.length === 0 ? (
          <div className="text-sm text-zinc-500 py-6 text-center">Sem visitas agendadas</div>
        ) : (
          <div className="divide-y divide-zinc-900">
            {stats.proximas_visitas.map(v => (
              <div key={v.id} className="py-3 flex items-center justify-between" data-testid={`next-visit-${v.id}`}>
                <div>
                  <div className="font-medium">{v.lead_nome}</div>
                  <div className="text-xs text-zinc-500">{v.tipo_visita}{v.vendedor_nome ? ` · ${v.vendedor_nome}` : ""}</div>
                </div>
                <div className="text-right font-mono text-sm">
                  <div>{v.data_agendamento}</div>
                  <div className="text-emerald-400">{v.horario_agendamento}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </button>
    </div>
  );
}
