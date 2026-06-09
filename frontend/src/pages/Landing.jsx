import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, ChevronRight, Activity } from "lucide-react";

const PLANS = [
  {
    nome: "Básico",
    preco: "R$ 47,90",
    destaque: false,
    descricao: "Para quem está começando",
    features: ["Até 200 leads", "Funil de vendas", "Agenda de visitas", "1 usuário", "Suporte por e-mail"],
  },
  {
    nome: "Master",
    preco: "R$ 198,97",
    destaque: true,
    descricao: "O mais escolhido por times de pós-vendas",
    features: ["Leads ilimitados", "Funil + Kanban completo", "Disparos WhatsApp ilimitados", "Mensagens IA personalizadas", "Aniversariantes & marcos", "Notificações em tempo real", "Até 5 usuários"],
  },
  {
    nome: "Plus",
    preco: "R$ 349,90",
    destaque: false,
    descricao: "Para operações de alta performance",
    features: ["Tudo do Master", "Usuários ilimitados", "API & integrações", "BI avançado", "Gerente de sucesso dedicado", "SLA prioritário"],
  },
];

const FEATURES = [
  {
    img: "https://customer-assets.emergentagent.com/job_conectplus-crm/artifacts/brgozf89_imagem4.png",
    titulo: "Dashboard Analítico em tempo real",
    desc: "Acompanhe orçamentos, faturamento, satisfação e taxa de conversão em um painel completo de pós-venda. Visualize tendências, status de atendimentos e principais motivos com gráficos interativos que se atualizam automaticamente.",
    tag: "Dashboard",
  },
  {
    img: "https://customer-assets.emergentagent.com/job_conectplus-crm/artifacts/sgh4m3cx_imagem1.png",
    titulo: "Mensagens automáticas pelo WhatsApp",
    desc: "Celebre cada marco com seus clientes. A IA gera mensagens personalizadas de aniversário, 6 meses, 1 ano e 5 anos de parceria — enviadas direto no WhatsApp com um clique.",
    tag: "WhatsApp",
  },
  {
    img: "https://customer-assets.emergentagent.com/job_conectplus-crm/artifacts/lr61y7u8_imagem3.png",
    titulo: "Aniversariantes & Marcos da parceria",
    desc: "Nunca mais esqueça uma data importante. O sistema identifica automaticamente aniversariantes do dia e clientes que completam 6 meses, 1 ano ou 5 anos com você. Tudo organizado, pronto para ação.",
    tag: "Datas",
  },
  {
    img: "https://customer-assets.emergentagent.com/job_conectplus-crm/artifacts/ihukokd1_imagem2.png",
    titulo: "Notificações nativas em tempo real",
    desc: "Sino com badge, som de alerta e notificações no sistema operacional. Sua equipe sabe na hora quando um novo agendamento entra ou quando um cliente está fazendo aniversário — sem precisar dar F5.",
    tag: "Realtime",
  },
];
];

export default function Landing() {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="min-h-screen bg-[#050505] text-white overflow-x-hidden">
      {/* HEADER */}
      <header className={`fixed top-0 inset-x-0 z-50 transition-all ${scrolled ? "glass border-b border-white/5" : ""}`}>
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-20 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2" data-testid="logo-link">
            <div className="w-9 h-9 bg-emerald-500 rounded-md flex items-center justify-center font-heading font-bold text-black text-lg">C</div>
            <span className="font-heading font-bold text-xl tracking-tight">Conect<span className="text-emerald-500">+</span></span>
          </Link>
          <nav className="hidden md:flex items-center gap-8 text-sm text-zinc-400">
            <a href="#features" className="hover:text-white transition" data-testid="nav-features">Recursos</a>
            <a href="#planos" className="hover:text-white transition" data-testid="nav-planos">Planos</a>
            <a href="#fluxo" className="hover:text-white transition" data-testid="nav-fluxo">Como funciona</a>
          </nav>
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/login")} className="text-sm text-zinc-300 hover:text-white px-4 py-2" data-testid="nav-login-btn">Entrar</button>
            <button onClick={() => navigate("/register")} className="bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-semibold px-5 py-2.5 rounded-md transition" data-testid="nav-register-btn">
              Começar agora
            </button>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative pt-32 pb-24 px-6 lg:px-10">
        <div className="absolute inset-0 -z-0 opacity-40">
          <img src="https://images.unsplash.com/photo-1515703944563-dbcfbf121b3d?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2NzV8MHwxfHNlYXJjaHwxfHxtb2Rlcm4lMjBvZmZpY2UlMjBkYXJrfGVufDB8fHx8MTc4MTAxNTk0N3ww&ixlib=rb-4.1.0&q=85" alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#050505]/50 via-[#050505]/80 to-[#050505]"></div>
        </div>
        <div className="relative max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 animate-fade-up">
            <div className="inline-flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 rounded-full px-4 py-1.5 text-xs text-emerald-400 mb-6">
              <Activity className="w-3.5 h-3.5" /> CRM Analítico de Pós-Vendas
            </div>
            <h1 className="font-heading text-5xl sm:text-6xl lg:text-7xl tracking-tighter font-semibold leading-[1.05] mb-6">
              Transforme cada<br/>cliente em uma <span className="text-emerald-500">conexão</span> duradoura.
            </h1>
            <p className="text-lg text-zinc-400 max-w-xl mb-10 leading-relaxed">
              O Conect+ é o painel de comando que sua equipe de pós-vendas precisa: funil de vendas, agenda inteligente, disparos automatizados e mensagens com IA para celebrar cada marco.
            </p>
            <div className="flex flex-wrap gap-4">
              <button onClick={() => navigate("/register")} data-testid="hero-cta-start" className="group bg-emerald-500 hover:bg-emerald-400 text-black font-semibold px-7 py-3.5 rounded-md transition flex items-center gap-2">
                Começar gratuitamente <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition" />
              </button>
              <button onClick={() => navigate("/login")} data-testid="hero-cta-login" className="border border-zinc-800 hover:border-emerald-500 text-white px-7 py-3.5 rounded-md transition">
                Já tenho conta
              </button>
            </div>
            <div className="mt-12 flex items-center gap-8 text-sm text-zinc-500">
              <div><span className="font-mono text-2xl text-white">+2.4k</span><br/>clientes ativos</div>
              <div className="w-px h-12 bg-zinc-800"></div>
              <div><span className="font-mono text-2xl text-emerald-500">98%</span><br/>satisfação</div>
              <div className="w-px h-12 bg-zinc-800"></div>
              <div><span className="font-mono text-2xl text-white">24/7</span><br/>suporte real</div>
            </div>
          </div>
          <div className="lg:col-span-5 relative">
            <div className="relative bg-[#0A0A0A] border border-zinc-800 rounded-xl p-6 green-glow">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs text-zinc-500 font-mono uppercase">Dashboard preview</span>
                <span className="flex items-center gap-1 text-xs text-emerald-500"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"/> live</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-black/50 border border-zinc-900 rounded-md p-4">
                  <div className="text-xs text-zinc-500 mb-1">Novos clientes</div>
                  <div className="font-mono text-3xl text-white">42</div>
                  <div className="text-xs text-emerald-500">+18% mês</div>
                </div>
                <div className="bg-black/50 border border-zinc-900 rounded-md p-4">
                  <div className="text-xs text-zinc-500 mb-1">Faturamento</div>
                  <div className="font-mono text-3xl text-white">R$ 87k</div>
                  <div className="text-xs text-emerald-500">+24%</div>
                </div>
                <div className="bg-black/50 border border-zinc-900 rounded-md p-4">
                  <div className="text-xs text-zinc-500 mb-1">Conversão</div>
                  <div className="font-mono text-3xl text-emerald-500">68%</div>
                </div>
                <div className="bg-black/50 border border-zinc-900 rounded-md p-4">
                  <div className="text-xs text-zinc-500 mb-1">Aniversariantes</div>
                  <div className="font-mono text-3xl text-white">7</div>
                  <div className="text-xs text-amber-400">hoje</div>
                </div>
              </div>
              <div className="mt-3 bg-black/50 border border-zinc-900 rounded-md p-4">
                <div className="text-xs text-zinc-500 mb-3">Funil de Vendas</div>
                <div className="flex gap-1 h-10">
                  <div className="bg-zinc-700 rounded-sm" style={{width:"22%"}}></div>
                  <div className="bg-zinc-600 rounded-sm" style={{width:"18%"}}></div>
                  <div className="bg-emerald-700 rounded-sm" style={{width:"24%"}}></div>
                  <div className="bg-emerald-500 rounded-sm" style={{width:"28%"}}></div>
                  <div className="bg-red-900 rounded-sm" style={{width:"8%"}}></div>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-4 -right-4 bg-emerald-500 text-black text-xs font-bold px-3 py-1.5 rounded-md font-mono">REAL-TIME</div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="relative py-24 px-6 lg:px-10">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-16">
            <div className="lg:col-span-5">
              <span className="text-xs text-emerald-500 uppercase font-mono tracking-widest">/ Recursos</span>
              <h2 className="font-heading text-4xl lg:text-5xl tracking-tight font-semibold mt-3">Todo o ciclo de pós-vendas em um só lugar.</h2>
            </div>
            <div className="lg:col-span-6 lg:col-start-7 text-zinc-400 text-lg leading-relaxed">
              Do primeiro contato ao quinto aniversário de parceria, o Conect+ acompanha, automatiza e celebra cada momento — com a precisão que sua operação merece.
            </div>
          </div>

          <div className="space-y-24 mt-8">
            {FEATURES.map((f, i) => {
              const reverse = i % 2 === 1;
              return (
                <div key={i} className={`grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center ${reverse ? "lg:[&>*:first-child]:order-2" : ""}`} data-testid={`feature-${i}`}>
                  <div className="lg:col-span-6 relative">
                    <div className="absolute -inset-4 bg-emerald-500/10 blur-3xl rounded-full opacity-30 pointer-events-none"></div>
                    <img src={f.img} alt={f.titulo} className="relative w-full rounded-2xl border border-zinc-800 shadow-2xl shadow-emerald-500/5" loading="lazy" />
                  </div>
                  <div className="lg:col-span-6">
                    <span className="inline-block text-xs text-emerald-500 uppercase font-mono tracking-widest mb-4 px-3 py-1 bg-emerald-500/10 border border-emerald-500/30 rounded-full">/ {f.tag}</span>
                    <h3 className="font-heading text-3xl lg:text-4xl font-semibold tracking-tight mb-5 leading-tight">{f.titulo}</h3>
                    <p className="text-zinc-400 text-lg leading-relaxed">{f.desc}</p>
                    <button onClick={() => navigate("/register")} data-testid={`feature-cta-${i}`} className="mt-6 text-sm text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-2 group">
                      Experimentar agora <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FLUXO */}
      <section id="fluxo" className="py-24 px-6 lg:px-10 bg-[#070707] border-y border-zinc-900">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5">
            <span className="text-xs text-emerald-500 uppercase font-mono tracking-widest">/ Engrenagem automatizada</span>
            <h2 className="font-heading text-4xl lg:text-5xl tracking-tight font-semibold mt-3 mb-6">Cada lead vira uma jornada automatizada.</h2>
            <img src="https://images.unsplash.com/photo-1672380135241-c024f7fbfa13?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1Nzl8MHwxfHNlYXJjaHwyfHxidXNpbmVzcyUyMGhhbmRzaGFrZXxlbnwwfHx8fDE3ODEwMTU5NDd8MA&ixlib=rb-4.1.0&q=85" alt="" className="rounded-lg w-full h-72 object-cover border border-zinc-900" />
          </div>
          <div className="lg:col-span-6 lg:col-start-7 space-y-6">
            {["Entrada do Lead pela landing ou cadastro manual","Agendamento de visita técnica registrado","Sino + notificação nativa no painel","Disparo automático no WhatsApp confirmando","Acompanhamento e marcos celebrados com IA"].map((s, i) => (
              <div key={i} className="flex gap-5 items-start">
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/40 flex items-center justify-center text-emerald-500 font-mono text-sm shrink-0">0{i+1}</div>
                <div>
                  <div className="font-heading text-lg font-medium">{s}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PLANOS */}
      <section id="planos" className="py-24 px-6 lg:px-10">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <span className="text-xs text-emerald-500 uppercase font-mono tracking-widest">/ Planos</span>
            <h2 className="font-heading text-4xl lg:text-5xl tracking-tight font-semibold mt-3 mb-3">Escolha o plano da sua operação.</h2>
            <p className="text-zinc-400 max-w-2xl mx-auto">7 dias grátis em qualquer plano. Sem cartão. Sem amarras.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PLANS.map((p, i) => (
              <div key={i} data-testid={`plan-${p.nome.toLowerCase()}`} className={`relative bg-[#0A0A0A] border rounded-xl p-8 flex flex-col ${p.destaque ? "border-emerald-500 green-glow" : "border-zinc-800"}`}>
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
                <button onClick={() => navigate("/register")} data-testid={`plan-cta-${p.nome.toLowerCase()}`} className={`w-full py-3 rounded-md font-semibold transition ${p.destaque ? "bg-emerald-500 hover:bg-emerald-400 text-black" : "border border-zinc-700 hover:border-emerald-500 text-white"}`}>
                  Começar com {p.nome}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER CTA */}
      <section className="py-20 px-6 lg:px-10 border-t border-zinc-900">
        <div className="max-w-5xl mx-auto text-center">
          <h2 className="font-heading text-4xl lg:text-5xl tracking-tight font-semibold mb-6">Pronto para conectar?</h2>
          <p className="text-zinc-400 mb-8 max-w-xl mx-auto">Junte-se a equipes que tratam pós-venda como o início do próximo contrato.</p>
          <button onClick={() => navigate("/register")} data-testid="footer-cta" className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold px-8 py-4 rounded-md text-lg transition">
            Criar minha conta
          </button>
        </div>
      </section>

      <footer className="border-t border-zinc-900 py-8 px-6 lg:px-10 text-center text-sm text-zinc-600">
        © 2026 Conect<span className="text-emerald-500">+</span> — CRM Analítico de Pós-Vendas
      </footer>
    </div>
  );
}
