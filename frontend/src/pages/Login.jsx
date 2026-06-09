import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { toast } from "sonner";

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      toast.success("Bem-vindo de volta!");
      navigate("/dashboard");
    } catch (err) {
      const d = err?.response?.data?.detail;
      toast.error(typeof d === "string" ? d : "Falha no login");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        <Link to="/" className="flex items-center gap-2 mb-12" data-testid="auth-logo">
          <div className="w-10 h-10 bg-emerald-500 rounded-md flex items-center justify-center font-heading font-bold text-black text-xl">C</div>
          <span className="font-heading font-bold text-2xl">Conect<span className="text-emerald-500">+</span></span>
        </Link>
        <h1 className="font-heading text-4xl font-semibold mb-2 tracking-tight">Entrar</h1>
        <p className="text-zinc-400 mb-10">Acesse seu painel de pós-vendas.</p>
        <form onSubmit={onSubmit} className="space-y-5">
          <div>
            <label className="text-sm text-zinc-400 mb-1.5 block">E-mail</label>
            <input
              type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              data-testid="login-email"
              className="w-full bg-[#0A0A0A] border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-3 text-white transition"
              placeholder="voce@empresa.com"
            />
          </div>
          <div>
            <label className="text-sm text-zinc-400 mb-1.5 block">Senha</label>
            <input
              type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
              data-testid="login-password"
              className="w-full bg-[#0A0A0A] border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-3 text-white transition"
              placeholder="••••••••"
            />
          </div>
          <button type="submit" disabled={loading} data-testid="login-submit" className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black font-semibold py-3 rounded-md transition">
            {loading ? "Entrando..." : "Entrar"}
          </button>
        </form>
        <p className="text-sm text-zinc-500 mt-8 text-center">
          Ainda não tem conta? <Link to="/register" className="text-emerald-500 hover:text-emerald-400" data-testid="goto-register">Criar agora</Link>
        </p>
        <div className="mt-10 p-4 border border-zinc-900 rounded-md bg-[#0A0A0A] text-xs text-zinc-500 text-center">
          <div className="text-zinc-400 mb-1">Demo</div>
          admin@conectplus.com / admin123
        </div>
      </div>
    </div>
  );
}
