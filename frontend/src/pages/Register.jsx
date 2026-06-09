import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { toast } from "sonner";

export default function Register() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [form, setForm] = useState({ nome: "", email: "", password: "", cargo_funcao: "Gestor de Operações" });
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await register(form);
      toast.success("Conta criada! Bem-vindo.");
      navigate("/dashboard");
    } catch (err) {
      const d = err?.response?.data?.detail;
      toast.error(typeof d === "string" ? d : "Falha no cadastro");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="flex items-center gap-2 mb-10" data-testid="auth-logo">
          <div className="w-10 h-10 bg-emerald-500 rounded-md flex items-center justify-center font-heading font-bold text-black text-xl">C</div>
          <span className="font-heading font-bold text-2xl">Conect<span className="text-emerald-500">+</span></span>
        </Link>
        <h1 className="font-heading text-4xl font-semibold mb-2 tracking-tight">Criar conta</h1>
        <p className="text-zinc-400 mb-8">Comece em 30 segundos. 7 dias grátis.</p>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="text-sm text-zinc-400 mb-1.5 block">Nome completo</label>
            <input required value={form.nome} onChange={set("nome")} data-testid="register-nome"
              className="w-full bg-[#0A0A0A] border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-3" placeholder="Seu nome" />
          </div>
          <div>
            <label className="text-sm text-zinc-400 mb-1.5 block">Cargo / Função</label>
            <input value={form.cargo_funcao} onChange={set("cargo_funcao")} data-testid="register-cargo"
              className="w-full bg-[#0A0A0A] border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-3" placeholder="Gestor de Operações" />
          </div>
          <div>
            <label className="text-sm text-zinc-400 mb-1.5 block">E-mail</label>
            <input type="email" required value={form.email} onChange={set("email")} data-testid="register-email"
              className="w-full bg-[#0A0A0A] border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-3" placeholder="voce@empresa.com" />
          </div>
          <div>
            <label className="text-sm text-zinc-400 mb-1.5 block">Senha</label>
            <input type="password" required minLength={6} value={form.password} onChange={set("password")} data-testid="register-password"
              className="w-full bg-[#0A0A0A] border border-zinc-800 focus:border-emerald-500 outline-none rounded-md px-4 py-3" placeholder="Mínimo 6 caracteres" />
          </div>
          <button type="submit" disabled={loading} data-testid="register-submit"
            className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black font-semibold py-3 rounded-md transition">
            {loading ? "Criando..." : "Criar conta"}
          </button>
        </form>
        <p className="text-sm text-zinc-500 mt-6 text-center">
          Já tem conta? <Link to="/login" className="text-emerald-500 hover:text-emerald-400" data-testid="goto-login">Entrar</Link>
        </p>
      </div>
    </div>
  );
}
