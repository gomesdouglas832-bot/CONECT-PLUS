import { Link } from "react-router-dom";
import { Clock, Mail } from "lucide-react";
import { useAuth } from "../lib/auth";

export default function PendingApproval() {
  const { logout } = useAuth();
  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center px-6" data-testid="pending-page">
      <div className="max-w-md w-full text-center">
        <Link to="/" className="inline-flex items-center gap-2 mb-12">
          <div className="w-10 h-10 bg-emerald-500 rounded-md flex items-center justify-center font-heading font-bold text-black text-xl">C</div>
          <span className="font-heading font-bold text-2xl">Conect<span className="text-emerald-500">+</span></span>
        </Link>
        <div className="bg-[#0A0A0A] border border-amber-500/30 rounded-lg p-8">
          <Clock className="w-12 h-12 text-amber-400 mx-auto mb-4" strokeWidth={1.5} />
          <h1 className="font-heading text-2xl font-semibold mb-3">Aguardando aprovação</h1>
          <p className="text-zinc-400 mb-6 leading-relaxed">
            Seu cadastro foi recebido! Um administrador precisa aprovar seu acesso antes que você possa usar o sistema.
          </p>
          <div className="bg-black/40 border border-zinc-800 rounded-md p-4 text-sm text-zinc-400 flex items-start gap-3">
            <Mail className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            <span>Você será notificado por e-mail assim que sua conta for liberada.</span>
          </div>
          <button onClick={() => logout().then(() => (window.location.href = "/"))} data-testid="pending-logout"
            className="mt-6 text-sm text-zinc-500 hover:text-white transition">
            Sair
          </button>
        </div>
      </div>
    </div>
  );
}
