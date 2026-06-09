import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../lib/api";
import { useAuth } from "../lib/auth";
import { Check, CreditCard, Sparkles, X, AlertCircle, Calendar as Cal } from "lucide-react";
import { toast } from "sonner";

const PLANS = [
  { id: "basico", nome: "Básico", preco: "R$ 47,90", descricao: "Para quem está começando",
    features: ["Até 200 leads", "Funil de vendas", "Agenda de visitas", "1 usuário", "Suporte por e-mail"] },
  { id: "master", nome: "Master", preco: "R$ 198,97", destaque: true, descricao: "O mais escolhido",
    features: ["Leads ilimitados", "Funil + Kanban completo", "Disparos WhatsApp ilimitados", "Mensagens IA personalizadas", "Aniversariantes & marcos", "Até 5 usuários"] },
  { id: "plus", nome: "Plus", preco: "R$ 349,90", descricao: "Para alta performance",
    features: ["Tudo do Master", "Usuários ilimitados", "API & integrações", "BI avançado", "Gerente de sucesso", "SLA prioritário"] },
];

export default function Planos() {
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(null);
  const [pollingStatus, setPollingStatus] = useState(null);

  // Handle return from Stripe
  useEffect(() => {
    const sessionId = searchParams.get("session_id");
    if (sessionId && window.location.pathname === "/payment-status") {
      pollPaymentStatus(sessionId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pollPaymentStatus = async (sessionId, attempts = 0) => {
    if (attempts >= 6) { setPollingStatus({ ok: false, msg: "Tempo esgotado. Verifique mais tarde." }); return; }
    try {
      const { data } = await api.get(`/payments/status/${sessionId}`);
      if (data.payment_status === "paid") {
        setPollingStatus({ ok: true, msg: "Pagamento confirmado! Sua assinatura está ativa." });
        if (refresh) await refresh();
        return;
      }
      if (data.status === "expired") {
        setPollingStatus({ ok: false, msg: "Sessão expirada. Tente novamente." });
        return;
      }
      setPollingStatus({ pending: true, msg: "Processando pagamento..." });
      setTimeout(() => pollPaymentStatus(sessionId, attempts + 1), 2000);
    } catch (e) { setPollingStatus({ ok: false, msg: "Erro ao verificar pagamento." }); }
  };

  const contratar = async (plano) => {
    setLoading(plano);
    try {
      const origin = window.location.origin;
      const { data } = await api.post("/payments/checkout", { plano, origin_url: origin });
      if (data.url) window.location.href = data.url;
      else toast.error("URL de checkout não recebida");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Falha ao iniciar checkout");
      setLoading(null);
    }
  };

  const cancelar = async () => {
    if (!window.confirm("Cancelar assinatura? Você manterá acesso até o fim do período pago.")) return;
    try { await api.post("/payments/cancel-subscription"); toast.success("Assinatura cancelada"); if (refresh) await refresh(); }
    catch { toast.error("Falha ao cancelar"); }
  };

  const trialExpiresAt = user?.trial_expira_em ? new Date(user.trial_expira_em) : null;
  const trialDaysLeft = trialExpiresAt ? Math.max(0, Math.ceil((trialExpiresAt - new Date()) / (1000*60*60*24))) : 0;
  const subActive = user?.assinatura_ativa;

  if (pollingStatus) {
    return (
      <div className="max-w-2xl mx-auto mt-12" data-testid="payment-status">
        <div className={`rounded-lg border p-8 text-center ${pollingStatus.ok ? "bg-emerald-500/5 border-emerald-500/40" : pollingStatus.pending ? "bg-amber-500/5 border-amber-500/40" : "bg-red-500/5 border-red-500/40"}`}>
          {pollingStatus.ok ? <Check className="w-12 h-12 mx-auto text-emerald-500 mb-4" />
            : pollingStatus.pending ? <Sparkles className="w-12 h-12 mx-auto text-amber-400 mb-4 animate-pulse" />
            : <AlertCircle className="w-12 h-12 mx-auto text-red-500 mb-4" />}
          <h2 className="font-heading text-2xl font-semibold mb-2">{pollingStatus.ok ? "Tudo certo!" : pollingStatus.pending ? "Aguardando..." : "Algo deu errado"}</h2>
          <p className="text-zinc-400">{pollingStatus.msg}</p>
          <button onClick={() => navigate("/planos")} className="mt-6 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold px-6 py-2.5 rounded-md transition" data-testid="back-to-planos">
            Voltar aos planos
          </button>
        </div>
      </div>
    );
  }

  return (
    <div data-testid="planos-page">
      <div className="mb-8">
        <span className="text-xs text-emerald-500 uppercase font-mono tracking-widest">/ Assinatura</span>
        <h1 className="font-heading text-4xl font-semibold tracking-tight mt-2">Planos & Pagamento</h1>
        <p className="text-zinc-400 mt-2">Cobrança via Stripe (cartão de crédito). 7 dias grátis no primeiro plano.</p>
      </div>

      {/* Subscription status */}
      <div className="mb-8 bg-[#0A0A0A] border border-zinc-900 rounded-lg p-5 flex flex-wrap items-center gap-4" data-testid="subscription-status">
        <CreditCard className="w-5 h-5 text-emerald-500" />
        <div className="flex-1 min-w-[200px]">
          {subActive ? (
            <>
              <div className="font-medium">Assinatura ativa <span className="text-emerald-400 uppercase font-mono text-xs ml-2">{user.plano}</span></div>
              <div className="text-xs text-zinc-500">Próxima cobrança: {user.assinatura_expira_em ? new Date(user.assinatura_expira_em).toLocaleDateString("pt-BR") : "—"}</div>
            </>
          ) : trialDaysLeft > 0 ? (
            <>
              <div className="font-medium flex items-center gap-2"><Cal className="w-4 h-4 text-amber-400" /> Teste grátis ativo</div>
              <div className="text-xs text-zinc-500">{trialDaysLeft} {trialDaysLeft === 1 ? "dia restante" : "dias restantes"} · Cadastre o pagamento para não interromper</div>
            </>
          ) : (
            <>
              <div className="font-medium text-amber-400">Trial expirado</div>
              <div className="text-xs text-zinc-500">Escolha um plano abaixo para continuar usando o Conect+</div>
            </>
          )}
        </div>
        {subActive && (
          <button onClick={cancelar} data-testid="cancel-subscription"
            className="border border-red-500/40 hover:bg-red-500/10 text-red-400 px-4 py-2 rounded-md text-sm flex items-center gap-2">
            <X className="w-4 h-4" /> Cancelar
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {PLANS.map(p => (
          <div key={p.id} data-testid={`plan-${p.id}`}
            className={`relative bg-[#0A0A0A] border rounded-xl p-8 flex flex-col ${p.destaque ? "border-emerald-500 green-glow" : "border-zinc-800"}`}>
            {p.destaque && (
              <div className="absolute -top-3 left-8 bg-emerald-500 text-black text-xs font-bold px-3 py-1 rounded-md font-mono">MAIS POPULAR</div>
            )}
            <h3 className="font-heading text-2xl font-semibold mb-1">{p.nome}</h3>
            <p className="text-sm text-zinc-400 mb-6">{p.descricao}</p>
            <div className="mb-8">
              <span className="font-mono text-5xl font-semibold">{p.preco}</span>
              <span className="text-zinc-500 text-sm">/mês</span>
            </div>
            <ul className="space-y-3 mb-8 flex-1">
              {p.features.map((f, j) => (
                <li key={j} className="flex gap-3 text-sm text-zinc-300">
                  <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" strokeWidth={2} /> {f}
                </li>
              ))}
            </ul>
            <button onClick={() => contratar(p.id)} disabled={loading === p.id || (subActive && user.plano === p.id)}
              data-testid={`contratar-${p.id}`}
              className={`w-full py-3 rounded-md font-semibold transition disabled:opacity-50 ${p.destaque ? "bg-emerald-500 hover:bg-emerald-400 text-black" : "border border-zinc-700 hover:border-emerald-500 hover:bg-emerald-500/10 text-white"}`}>
              {subActive && user.plano === p.id ? "✓ Plano atual" : loading === p.id ? "Redirecionando..." : "Contratar"}
            </button>
          </div>
        ))}
      </div>

      <div className="mt-8 text-xs text-zinc-600 text-center">
        Pagamento processado com segurança pela Stripe. Cancele a qualquer momento.
      </div>
    </div>
  );
}
