import { X, Cake, PartyPopper, Calendar, MessageCircle, Sparkles, Send, Phone, User } from "lucide-react";
import { useState } from "react";
import api from "../lib/api";
import { toast } from "sonner";

const TIPO_LABEL = {
  visita: { icon: Calendar, label: "Nova visita agendada", color: "text-emerald-400" },
  aniversario: { icon: Cake, label: "Aniversário", color: "text-amber-400" },
  marco_6_meses: { icon: PartyPopper, label: "Marco — 6 meses de parceria", color: "text-emerald-400" },
  marco_1_ano: { icon: PartyPopper, label: "Marco — 1 ano de parceria", color: "text-emerald-400" },
  marco_5_anos: { icon: PartyPopper, label: "Marco — 5 anos de parceria", color: "text-yellow-400" },
};

export default function NotificationModal({ note, onClose, onAfterAction }) {
  const [sending, setSending] = useState(false);
  const [preview, setPreview] = useState("");

  if (!note) return null;
  const info = TIPO_LABEL[note.tipo] || { icon: MessageCircle, label: note.titulo, color: "text-emerald-400" };
  const Icon = info.icon;
  const extra = note.extra || {};

  const enviarIA = async () => {
    if (!note.id_lead) return toast.error("Notificação sem lead vinculado");
    setSending(true);
    try {
      const tipoIA = note.tipo === "visita" ? "confirmacao_visita" : note.tipo;
      const contexto = note.tipo === "visita" ? `${extra.tipo_visita} em ${extra.data_agendamento} às ${extra.horario_agendamento}` : "";
      const { data } = await api.post("/ai/gerar-mensagem", { id_lead: note.id_lead, tipo: tipoIA, contexto });
      setPreview(data.mensagem);
      await api.post("/disparos", { id_lead: note.id_lead, mensagem_enviada: data.mensagem });
      toast.success("Mensagem enviada via WhatsApp!");
      if (onAfterAction) onAfterAction();
    } catch (e) {
      toast.error("Falha ao gerar/enviar mensagem");
    } finally { setSending(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[60] flex items-center justify-center p-4" onClick={onClose} data-testid="notification-modal">
      <div className="bg-[#0A0A0A] border border-zinc-800 rounded-lg p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
              <Icon className={`w-5 h-5 ${info.color}`} strokeWidth={1.5} />
            </div>
            <div>
              <div className="text-xs text-zinc-500 uppercase font-mono tracking-widest">{info.label}</div>
              <h3 className="font-heading text-xl font-semibold">{note.titulo}</h3>
            </div>
          </div>
          <button onClick={onClose} data-testid="notification-modal-close" className="text-zinc-500 hover:text-white p-1"><X className="w-5 h-5" /></button>
        </div>

        <div className="space-y-3 bg-black/40 border border-zinc-900 rounded-md p-4 mb-5">
          {note.lead_nome && (
            <div className="flex items-center gap-3 text-sm">
              <User className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="text-zinc-400">Cliente:</span>
              <span className="font-medium">{note.lead_nome}</span>
            </div>
          )}
          {note.telefone && (
            <div className="flex items-center gap-3 text-sm">
              <Phone className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="text-zinc-400">WhatsApp:</span>
              <span className="font-mono">{note.telefone}</span>
            </div>
          )}
          {note.tipo === "visita" && (
            <>
              <div className="flex items-center gap-3 text-sm">
                <Calendar className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className="text-zinc-400">Tipo:</span>
                <span>{extra.tipo_visita}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <span className="text-zinc-400 ml-7">Data:</span>
                <span className="font-mono">{extra.data_agendamento} às {extra.horario_agendamento}</span>
              </div>
              {extra.observacoes && (
                <div className="text-xs text-zinc-500 ml-7 italic">"{extra.observacoes}"</div>
              )}
            </>
          )}
          {note.tipo === "aniversario" && extra.data_nascimento && (
            <div className="text-sm text-zinc-400 ml-7">Nascimento: <span className="font-mono text-white">{extra.data_nascimento}</span></div>
          )}
          {(note.tipo?.startsWith("marco_")) && extra.marco && (
            <div className="text-sm text-zinc-400 ml-7">Tempo de parceria: <span className="text-emerald-400 font-medium">{extra.marco}</span></div>
          )}
          <div className="text-[11px] text-zinc-600 font-mono pt-2 border-t border-zinc-900 mt-2">
            Recebido em {new Date(note.criado_em).toLocaleString("pt-BR")}
          </div>
        </div>

        {preview && (
          <div className="bg-emerald-500/5 border border-emerald-500/30 rounded-md p-3 mb-4 text-sm text-zinc-200" data-testid="ai-preview">
            <div className="text-xs text-emerald-400 mb-1 uppercase tracking-widest">Mensagem enviada</div>
            {preview}
          </div>
        )}

        {note.id_lead && note.tipo !== "visita" && (
          <button onClick={enviarIA} disabled={sending} data-testid="notification-send-ia"
            className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black font-semibold py-3 rounded-md transition flex items-center justify-center gap-2">
            <Sparkles className="w-4 h-4" /> {sending ? "Gerando e enviando..." : "Gerar e enviar mensagem com IA"}
          </button>
        )}
        {note.tipo === "visita" && note.id_lead && (
          <button onClick={enviarIA} disabled={sending} data-testid="notification-send-confirmation"
            className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black font-semibold py-3 rounded-md transition flex items-center justify-center gap-2">
            <Send className="w-4 h-4" /> {sending ? "Enviando..." : "Enviar confirmação no WhatsApp"}
          </button>
        )}
      </div>
    </div>
  );
}
