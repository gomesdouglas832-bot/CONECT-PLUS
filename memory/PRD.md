# Conect+ — CRM Analítico de Pós-Vendas

## Problem Statement (original)
Criar um CRM analítico de pós-vendas chamado **Conect+** com cores preto e verde. Landing page com planos (Básico, Master, Plus). Dashboard com KPIs (orçamentos, novos clientes, aniversariantes, marcos de 6m/1ano/5anos, tiers Bronze/Prata/Ouro), funil de vendas (Novo → Em Atendimento → Orçamento Feito → Ganho/Perdido), agenda de visitas (Orçamento Técnico, Manutenção de Câmeras, Infraestrutura), histórico de disparos WhatsApp, mensagens automáticas via IA para aniversários e marcos de parceria. Notificações realtime com sino.

## User Choices
- Auth: JWT customizado (email/senha)
- WhatsApp: MOCKED (sem envio real, registra no histórico)
- Landing: planos Básico/Master/Plus
- Notificações: polling 10s
- IA: Claude Sonnet 4.5 via Emergent Universal Key

## Architecture
- **Backend**: FastAPI + MongoDB (motor) + JWT (PyJWT + bcrypt) + emergentintegrations (Claude Sonnet 4.5)
- **Frontend**: React 19 + React Router 7 + Tailwind + Lucide + Sonner (toasts)
- **Auth**: Bearer token in `localStorage` (`conect_token`) + httpOnly cookie fallback

## Implemented (2026-02)
- ✅ Landing page (`/`) — hero + features + fluxo + planos + footer CTA
- ✅ Auth: register, login, logout, /me — JWT 7d
- ✅ Dashboard `/dashboard` — KPIs, funil, tiers, aniversariantes, marcos, próximas visitas
- ✅ Leads `/leads` — CRUD + Kanban drag-drop entre status
- ✅ Agenda `/agenda` — visitas agrupadas por dia, criar/editar status
- ✅ Disparos `/disparos` — histórico MOCKED + geração de mensagem IA
- ✅ Notificações — sino com badge, polling 10s, marcar como lida
- ✅ Admin auto-seed: admin@conectplus.com / admin123
- ✅ Backend: 16/16 tests pass

## Backlog (P1/P2)
- P1: Editar visita inline, drag-drop na agenda, busca real no input do topo
- P1: Integração real WhatsApp (Twilio) quando o usuário fornecer credenciais
- P2: Multi-usuário/equipe, permissões por role
- P2: Exportar relatórios (CSV/PDF)
- P2: Templates de mensagens salvos, agendamento de disparos
- P2: Integração com Google Calendar / iCal
- P2: Modo claro opcional

## Next Tasks
- Aguardar feedback do usuário sobre fluxos prioritários
- Possível integração de planos com Stripe se virar SaaS comercial
