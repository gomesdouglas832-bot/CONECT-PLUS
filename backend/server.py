from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import logging
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGORITHM = "HS256"
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')
STRIPE_API_KEY = os.environ.get('STRIPE_API_KEY', 'sk_test_emergent')

# Server-side defined plans (security: never trust frontend price)
PLANS = {
    "basico": {"nome": "Básico", "preco": 47.90, "currency": "brl"},
    "master": {"nome": "Master", "preco": 198.97, "currency": "brl"},
    "plus":   {"nome": "Plus",   "preco": 349.90, "currency": "brl"},
}

app = FastAPI(title="Conect+ CRM")
api = APIRouter(prefix="/api")

# -------------------- Auth Utils --------------------
def hash_password(p: str) -> str:
    return bcrypt.hashpw(p.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(p: str, h: str) -> bool:
    return bcrypt.checkpw(p.encode("utf-8"), h.encode("utf-8"))

def create_access_token(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email, "exp": datetime.now(timezone.utc) + timedelta(days=7), "type": "access"}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Não autenticado")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(status_code=401, detail="Usuário não encontrado")
        if user.get("status") == "suspenso":
            raise HTTPException(status_code=403, detail="Conta suspensa")
        if user.get("status") == "pending":
            raise HTTPException(status_code=403, detail="Conta aguardando aprovação do administrador")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")

def require_admin(user: dict):
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Acesso restrito a administradores")

def set_auth_cookie(response: Response, token: str):
    response.set_cookie(key="access_token", value=token, httponly=True, secure=True, samesite="none", max_age=604800, path="/")

# -------------------- Models --------------------
class RegisterIn(BaseModel):
    nome: str
    email: EmailStr
    password: str
    cargo_funcao: Optional[str] = "Vendedor"

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class LeadIn(BaseModel):
    nome_completo: str
    telefone_whatsapp: str
    email: Optional[str] = None
    endereco_obra_campo: Optional[str] = ""
    data_nascimento: Optional[str] = None
    status_funil: Literal["Novo", "Em Atendimento", "Orçamento Feito", "Ganho", "Perdido"] = "Novo"
    tier: Literal["Bronze", "Prata", "Ouro"] = "Bronze"
    observacoes: Optional[str] = ""
    valor_orcamento: Optional[float] = 0

class LeadUpdate(BaseModel):
    nome_completo: Optional[str] = None
    telefone_whatsapp: Optional[str] = None
    email: Optional[str] = None
    endereco_obra_campo: Optional[str] = None
    data_nascimento: Optional[str] = None
    status_funil: Optional[str] = None
    tier: Optional[str] = None
    observacoes: Optional[str] = None
    valor_orcamento: Optional[float] = None

class VisitaIn(BaseModel):
    id_lead: str
    tipo_visita: Literal["Orçamento Técnico", "Manutenção de Câmeras", "Infraestrutura", "Pós-Venda"]
    data_agendamento: str
    horario_agendamento: str
    status_visita: Literal["Pendente", "Realizada", "Cancelada"] = "Pendente"
    observacoes_campo: Optional[str] = ""
    vendedor_id: Optional[str] = None

class VisitaUpdate(BaseModel):
    tipo_visita: Optional[str] = None
    data_agendamento: Optional[str] = None
    horario_agendamento: Optional[str] = None
    status_visita: Optional[str] = None
    observacoes_campo: Optional[str] = None
    vendedor_id: Optional[str] = None

class DisparoIn(BaseModel):
    id_lead: str
    mensagem_enviada: str

class AIMessageIn(BaseModel):
    id_lead: str
    tipo: Literal["aniversario", "marco_6_meses", "marco_1_ano", "marco_5_anos", "confirmacao_visita", "personalizada"]
    contexto: Optional[str] = ""

class UserUpdateIn(BaseModel):
    status: Optional[Literal["aprovado", "pending", "suspenso"]] = None
    role: Optional[Literal["admin", "vendedor"]] = None
    cargo_funcao: Optional[str] = None

class CheckoutIn(BaseModel):
    plano: Literal["basico", "master", "plus"]
    origin_url: str

# -------------------- Auth Routes --------------------
@api.post("/auth/register")
async def register(data: RegisterIn, response: Response):
    email = data.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="E-mail já cadastrado")

    # First user becomes admin and is auto-approved; others start as pending vendedor
    user_count = await db.users.count_documents({})
    is_first = user_count == 0
    now = datetime.now(timezone.utc)

    user = {
        "id": str(uuid.uuid4()),
        "nome": data.nome,
        "email": email,
        "password_hash": hash_password(data.password),
        "cargo_funcao": data.cargo_funcao or ("Gestor" if is_first else "Vendedor"),
        "role": "admin" if is_first else "vendedor",
        "status": "aprovado" if is_first else "pending",
        "trial_inicio": now.isoformat(),
        "trial_expira_em": (now + timedelta(days=7)).isoformat(),
        "assinatura_ativa": False,
        "assinatura_expira_em": None,
        "plano": None,
        "data_criacao": now.isoformat(),
    }
    await db.users.insert_one(user)
    token = create_access_token(user["id"], email)
    set_auth_cookie(response, token)
    user.pop("password_hash", None); user.pop("_id", None)
    return {"user": user, "token": token}

@api.post("/auth/login")
async def login(data: LoginIn, response: Response):
    email = data.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Credenciais inválidas")
    if user.get("status") == "suspenso":
        raise HTTPException(status_code=403, detail="Conta suspensa. Contate o administrador.")
    if user.get("status") == "pending":
        raise HTTPException(status_code=403, detail="Sua conta está aguardando aprovação do administrador.")
    token = create_access_token(user["id"], email)
    set_auth_cookie(response, token)
    user.pop("password_hash", None); user.pop("_id", None)
    return {"user": user, "token": token}

@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}

@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user

# -------------------- Users (Admin) --------------------
@api.get("/users")
async def list_users(user: dict = Depends(get_current_user)):
    # All approved users can list team for vendedor selection; only admin sees pending/suspended
    if user.get("role") == "admin":
        users = await db.users.find({}, {"_id": 0, "password_hash": 0}).sort("data_criacao", -1).to_list(500)
    else:
        users = await db.users.find({"status": "aprovado"}, {"_id": 0, "password_hash": 0, "email": 0, "trial_inicio": 0, "trial_expira_em": 0, "assinatura_ativa": 0}).to_list(500)
    return users

@api.patch("/users/{user_id}")
async def update_user(user_id: str, data: UserUpdateIn, user: dict = Depends(get_current_user)):
    require_admin(user)
    upd = {k: v for k, v in data.model_dump().items() if v is not None}
    if not upd:
        raise HTTPException(status_code=400, detail="Nada para atualizar")
    if user_id == user["id"] and data.role and data.role != "admin":
        raise HTTPException(status_code=400, detail="Você não pode rebaixar a si mesmo")
    if user_id == user["id"] and data.status and data.status != "aprovado":
        raise HTTPException(status_code=400, detail="Você não pode suspender a si mesmo")
    res = await db.users.update_one({"id": user_id}, {"$set": upd})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    return await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})

@api.delete("/users/{user_id}")
async def delete_user(user_id: str, user: dict = Depends(get_current_user)):
    require_admin(user)
    if user_id == user["id"]:
        raise HTTPException(status_code=400, detail="Você não pode excluir a si mesmo")
    await db.users.delete_one({"id": user_id})
    return {"ok": True}

# -------------------- Leads (TEAM-WIDE) --------------------
@api.post("/leads")
async def create_lead(data: LeadIn, user: dict = Depends(get_current_user)):
    lead = data.model_dump()
    lead["id"] = str(uuid.uuid4())
    lead["criado_por"] = user["id"]
    lead["criado_por_nome"] = user["nome"]
    lead["data_cadastro"] = datetime.now(timezone.utc).isoformat()
    await db.leads.insert_one(lead)
    lead.pop("_id", None)
    return lead

@api.get("/leads")
async def list_leads(user: dict = Depends(get_current_user), status: Optional[str] = None):
    q = {}
    if status:
        q["status_funil"] = status
    leads = await db.leads.find(q, {"_id": 0}).sort("data_cadastro", -1).to_list(2000)
    return leads

@api.get("/leads/{lead_id}")
async def get_lead(lead_id: str, user: dict = Depends(get_current_user)):
    lead = await db.leads.find_one({"id": lead_id}, {"_id": 0})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead não encontrado")
    return lead

@api.patch("/leads/{lead_id}")
async def update_lead(lead_id: str, data: LeadUpdate, user: dict = Depends(get_current_user)):
    upd = {k: v for k, v in data.model_dump().items() if v is not None}
    if not upd:
        raise HTTPException(status_code=400, detail="Nada para atualizar")
    res = await db.leads.update_one({"id": lead_id}, {"$set": upd})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Lead não encontrado")
    return await db.leads.find_one({"id": lead_id}, {"_id": 0})

@api.delete("/leads/{lead_id}")
async def delete_lead(lead_id: str, user: dict = Depends(get_current_user)):
    await db.leads.delete_one({"id": lead_id})
    return {"ok": True}

# -------------------- Visitas (TEAM-WIDE) --------------------
async def _resolve_vendedor(vendedor_id: Optional[str], fallback: dict) -> tuple:
    if vendedor_id:
        v = await db.users.find_one({"id": vendedor_id}, {"_id": 0, "nome": 1})
        if v:
            return vendedor_id, v["nome"]
    return fallback["id"], fallback["nome"]

@api.post("/visitas")
async def create_visita(data: VisitaIn, user: dict = Depends(get_current_user)):
    lead = await db.leads.find_one({"id": data.id_lead})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead não encontrado")
    visita = data.model_dump()
    visita["id"] = str(uuid.uuid4())
    visita["criado_por"] = user["id"]
    visita["lead_nome"] = lead["nome_completo"]
    visita["vendedor_id"], visita["vendedor_nome"] = await _resolve_vendedor(data.vendedor_id, user)
    visita["criado_em"] = datetime.now(timezone.utc).isoformat()
    await db.visitas.insert_one(visita)
    # Notify everyone in the team (admins primarily)
    admins = await db.users.find({"role": "admin", "status": "aprovado"}, {"_id": 0, "id": 1}).to_list(50)
    for adm in admins:
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()),
            "id_usuario": adm["id"],
            "tipo": "visita",
            "id_lead": data.id_lead,
            "lead_nome": lead["nome_completo"],
            "telefone": lead.get("telefone_whatsapp"),
            "extra": {
                "tipo_visita": data.tipo_visita,
                "data_agendamento": data.data_agendamento,
                "horario_agendamento": data.horario_agendamento,
                "observacoes": data.observacoes_campo or "",
                "vendedor_nome": visita["vendedor_nome"],
            },
            "event_key": f"visita-{visita['id']}-{adm['id']}",
            "titulo": "Nova visita agendada",
            "mensagem": f"{lead['nome_completo']} - {data.tipo_visita} em {data.data_agendamento} às {data.horario_agendamento} ({visita['vendedor_nome']})",
            "lida": False,
            "criado_em": datetime.now(timezone.utc).isoformat(),
        })
    visita.pop("_id", None)
    return visita

@api.get("/visitas")
async def list_visitas(user: dict = Depends(get_current_user)):
    return await db.visitas.find({}, {"_id": 0}).sort("data_agendamento", 1).to_list(2000)

@api.patch("/visitas/{visita_id}")
async def update_visita(visita_id: str, data: VisitaUpdate, user: dict = Depends(get_current_user)):
    upd = {k: v for k, v in data.model_dump().items() if v is not None}
    if not upd:
        raise HTTPException(status_code=400, detail="Nada para atualizar")
    if "vendedor_id" in upd:
        v = await db.users.find_one({"id": upd["vendedor_id"]}, {"_id": 0, "nome": 1})
        if v: upd["vendedor_nome"] = v["nome"]
    res = await db.visitas.update_one({"id": visita_id}, {"$set": upd})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Visita não encontrada")
    return await db.visitas.find_one({"id": visita_id}, {"_id": 0})

@api.delete("/visitas/{visita_id}")
async def delete_visita(visita_id: str, user: dict = Depends(get_current_user)):
    await db.visitas.delete_one({"id": visita_id})
    return {"ok": True}

# -------------------- Disparos (admin only) --------------------
@api.post("/disparos")
async def create_disparo(data: DisparoIn, user: dict = Depends(get_current_user)):
    require_admin(user)
    lead = await db.leads.find_one({"id": data.id_lead})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead não encontrado")
    disparo = {
        "id": str(uuid.uuid4()),
        "id_lead": data.id_lead,
        "criado_por": user["id"],
        "lead_nome": lead["nome_completo"],
        "telefone": lead.get("telefone_whatsapp", ""),
        "mensagem_enviada": data.mensagem_enviada,
        "status_envio": "Enviado",
        "data_hora_envio": datetime.now(timezone.utc).isoformat(),
    }
    await db.disparos.insert_one(disparo)
    disparo.pop("_id", None)
    return disparo

@api.get("/disparos")
async def list_disparos(user: dict = Depends(get_current_user)):
    require_admin(user)
    return await db.disparos.find({}, {"_id": 0}).sort("data_hora_envio", -1).to_list(500)

# -------------------- AI --------------------
@api.post("/ai/gerar-mensagem")
async def gerar_mensagem(data: AIMessageIn, user: dict = Depends(get_current_user)):
    lead = await db.leads.find_one({"id": data.id_lead})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead não encontrado")

    prompts = {
        "aniversario": f"Crie uma mensagem curta de WhatsApp (máximo 3 linhas, em português brasileiro) parabenizando {lead['nome_completo']} pelo aniversário, em nome da empresa Conect+. Tom profissional, caloroso e amigável. Inclua um emoji discreto. NÃO use markdown.",
        "marco_6_meses": f"Crie uma mensagem curta de WhatsApp celebrando 6 meses de parceria com o cliente {lead['nome_completo']}, em nome da Conect+. Agradeça pela confiança. Máximo 3 linhas, profissional, com um emoji discreto. NÃO use markdown.",
        "marco_1_ano": f"Crie uma mensagem curta de WhatsApp celebrando 1 ANO de parceria com o cliente {lead['nome_completo']}, em nome da Conect+. Comemore o marco. Máximo 3 linhas, profissional, com um emoji discreto. NÃO use markdown.",
        "marco_5_anos": f"Crie uma mensagem curta de WhatsApp celebrando 5 ANOS de parceria com o cliente {lead['nome_completo']}, em nome da Conect+. Demonstre gratidão. Máximo 3 linhas, profissional, com um emoji discreto. NÃO use markdown.",
        "confirmacao_visita": f"Crie uma mensagem curta de WhatsApp confirmando uma visita técnica agendada com {lead['nome_completo']}, em nome da Conect+. Máximo 2 linhas, objetivo. NÃO use markdown. Contexto: {data.contexto}",
        "personalizada": f"Crie uma mensagem curta e profissional de WhatsApp para {lead['nome_completo']} em nome da Conect+. Contexto: {data.contexto}. Máximo 3 linhas. NÃO use markdown.",
    }
    prompt = prompts.get(data.tipo, prompts["personalizada"])
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"conect-{user['id']}-{uuid.uuid4()}",
            system_message="Você é um assistente de comunicação da Conect+, empresa de tecnologia. Escreva mensagens de WhatsApp curtas, profissionais e calorosas em português brasileiro. Sem markdown.",
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        resp = await chat.send_message(UserMessage(text=prompt))
        return {"mensagem": str(resp).strip()}
    except Exception as e:
        logger.error(f"AI error: {e}")
        fallbacks = {
            "aniversario": f"Olá {lead['nome_completo']}! 🎉 A equipe Conect+ deseja a você um feliz aniversário!",
            "marco_6_meses": f"Olá {lead['nome_completo']}! ✨ Hoje completamos 6 meses de parceria. Obrigado!",
            "marco_1_ano": f"Olá {lead['nome_completo']}! 🥂 1 ano de parceria. Obrigado por confiar na Conect+!",
            "marco_5_anos": f"Olá {lead['nome_completo']}! 🏆 5 anos de parceria. Muito obrigado!",
            "confirmacao_visita": f"Olá {lead['nome_completo']}! Confirmamos sua visita técnica. Equipe Conect+.",
            "personalizada": f"Olá {lead['nome_completo']}! Equipe Conect+.",
        }
        return {"mensagem": fallbacks.get(data.tipo, fallbacks["personalizada"])}

# -------------------- Dashboard --------------------
def _months_between(iso_date: str) -> int:
    try:
        d = datetime.fromisoformat(iso_date.replace("Z", "+00:00"))
        now = datetime.now(timezone.utc)
        return (now.year - d.year) * 12 + (now.month - d.month)
    except Exception:
        return 0

def _is_birthday_today(data_nasc: Optional[str]) -> bool:
    if not data_nasc: return False
    try:
        d = datetime.strptime(data_nasc, "%Y-%m-%d")
        t = datetime.now()
        return d.month == t.month and d.day == t.day
    except Exception:
        return False

def _milestone(months: int) -> Optional[str]:
    if months == 6: return "6 meses"
    if months == 12: return "1 ano"
    if months == 60: return "5 anos"
    return None

@api.get("/dashboard/stats")
async def dashboard_stats(user: dict = Depends(get_current_user)):
    leads = await db.leads.find({}, {"_id": 0}).to_list(5000)
    visitas = await db.visitas.find({}, {"_id": 0}).to_list(5000)
    now = datetime.now(timezone.utc)
    first_day = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    novos = 0; orc = 0; ganhos = 0; perd = 0; em_and = 0; fat = 0.0
    ani = []; marcos = []
    tier_count = {"Bronze": 0, "Prata": 0, "Ouro": 0}
    funil = {"Novo": 0, "Em Atendimento": 0, "Orçamento Feito": 0, "Ganho": 0, "Perdido": 0}

    for l in leads:
        try:
            dc = datetime.fromisoformat(l["data_cadastro"].replace("Z", "+00:00"))
            if dc >= first_day: novos += 1
        except Exception: pass
        s = l.get("status_funil", "Novo")
        funil[s] = funil.get(s, 0) + 1
        if s in ("Orçamento Feito", "Ganho", "Perdido"): orc += 1
        if s == "Ganho":
            ganhos += 1
            fat += float(l.get("valor_orcamento") or 0)
        elif s == "Perdido": perd += 1
        elif s in ("Novo", "Em Atendimento", "Orçamento Feito"): em_and += 1
        t = l.get("tier", "Bronze")
        tier_count[t] = tier_count.get(t, 0) + 1
        if _is_birthday_today(l.get("data_nascimento")):
            ani.append({"id": l["id"], "nome": l["nome_completo"], "telefone": l.get("telefone_whatsapp")})
        m = _milestone(_months_between(l.get("data_cadastro", "")))
        if m:
            marcos.append({"id": l["id"], "nome": l["nome_completo"], "marco": m, "telefone": l.get("telefone_whatsapp")})

    taxa = round((ganhos / orc) * 100, 1) if orc else 0
    prox = sorted([v for v in visitas if v.get("status_visita") == "Pendente"],
                  key=lambda v: (v.get("data_agendamento", ""), v.get("horario_agendamento", "")))[:5]

    return {
        "novos_clientes_mes": novos, "orcamentos_feitos": orc, "ganhos": ganhos, "perdidos": perd,
        "em_andamento": em_and, "faturamento_mes": fat, "taxa_conversao": taxa,
        "aniversariantes": ani, "marcos": marcos, "tier_count": tier_count, "funil": funil,
        "proximas_visitas": prox, "total_leads": len(leads),
    }

# -------------------- Notifications --------------------
async def _ensure_event_notifications(user_id: str):
    today = datetime.now().strftime("%Y-%m-%d")
    mes = datetime.now().strftime("%Y-%m")
    leads = await db.leads.find({}, {"_id": 0}).to_list(5000)
    for l in leads:
        if _is_birthday_today(l.get("data_nascimento")):
            ek = f"aniversario-{l['id']}-{today}"
            if not await db.notifications.find_one({"id_usuario": user_id, "event_key": ek}):
                await db.notifications.insert_one({
                    "id": str(uuid.uuid4()), "id_usuario": user_id, "tipo": "aniversario",
                    "id_lead": l["id"], "lead_nome": l["nome_completo"], "telefone": l.get("telefone_whatsapp"),
                    "extra": {"data_nascimento": l.get("data_nascimento")}, "event_key": ek,
                    "titulo": "🎂 Aniversariante hoje",
                    "mensagem": f"{l['nome_completo']} está fazendo aniversário hoje!",
                    "lida": False, "criado_em": datetime.now(timezone.utc).isoformat(),
                })
        m = _milestone(_months_between(l.get("data_cadastro", "")))
        if m:
            tipo_marco = {"6 meses": "marco_6_meses", "1 ano": "marco_1_ano", "5 anos": "marco_5_anos"}[m]
            ek = f"{tipo_marco}-{l['id']}-{mes}"
            if not await db.notifications.find_one({"id_usuario": user_id, "event_key": ek}):
                await db.notifications.insert_one({
                    "id": str(uuid.uuid4()), "id_usuario": user_id, "tipo": tipo_marco,
                    "id_lead": l["id"], "lead_nome": l["nome_completo"], "telefone": l.get("telefone_whatsapp"),
                    "extra": {"marco": m, "data_cadastro": l.get("data_cadastro")}, "event_key": ek,
                    "titulo": f"🎉 Marco de {m}",
                    "mensagem": f"{l['nome_completo']} está completando {m} de parceria com a Conect+!",
                    "lida": False, "criado_em": datetime.now(timezone.utc).isoformat(),
                })

@api.get("/notifications")
async def list_notifications(user: dict = Depends(get_current_user)):
    await _ensure_event_notifications(user["id"])
    notes = await db.notifications.find({"id_usuario": user["id"]}, {"_id": 0}).sort("criado_em", -1).limit(50).to_list(50)
    unread = sum(1 for n in notes if not n.get("lida"))
    return {"items": notes, "unread": unread}

@api.post("/notifications/{note_id}/read")
async def mark_read(note_id: str, user: dict = Depends(get_current_user)):
    await db.notifications.update_one({"id": note_id, "id_usuario": user["id"]}, {"$set": {"lida": True}})
    return {"ok": True}

@api.post("/notifications/read-all")
async def read_all(user: dict = Depends(get_current_user)):
    await db.notifications.update_many({"id_usuario": user["id"]}, {"$set": {"lida": True}})
    return {"ok": True}

# -------------------- Payments (Stripe Checkout) --------------------
@api.get("/payments/plans")
async def list_plans(user: dict = Depends(get_current_user)):
    out = []
    for k, p in PLANS.items():
        out.append({"id": k, **p})
    return out

@api.post("/payments/checkout")
async def create_checkout(data: CheckoutIn, request: Request, user: dict = Depends(get_current_user)):
    if data.plano not in PLANS:
        raise HTTPException(status_code=400, detail="Plano inválido")
    plan = PLANS[data.plano]
    try:
        from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionRequest
        host_url = data.origin_url.rstrip("/")
        webhook_url = f"{str(request.base_url).rstrip('/')}/api/webhook/stripe"
        sc = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
        success_url = f"{host_url}/payment-status?session_id={{CHECKOUT_SESSION_ID}}"
        cancel_url = f"{host_url}/planos"
        req = CheckoutSessionRequest(
            amount=float(plan["preco"]),
            currency=plan["currency"],
            success_url=success_url,
            cancel_url=cancel_url,
            metadata={"user_id": user["id"], "plano": data.plano, "email": user["email"]},
        )
        session = await sc.create_checkout_session(req)
        await db.payment_transactions.insert_one({
            "id": str(uuid.uuid4()),
            "session_id": session.session_id,
            "user_id": user["id"],
            "user_email": user["email"],
            "plano": data.plano,
            "amount": plan["preco"],
            "currency": plan["currency"],
            "status": "iniciado",
            "payment_status": "pending",
            "metadata": {"plano": data.plano},
            "criado_em": datetime.now(timezone.utc).isoformat(),
        })
        return {"url": session.url, "session_id": session.session_id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Stripe checkout error: {e}")
        raise HTTPException(status_code=500, detail=f"Falha ao criar checkout: {str(e)}")

@api.get("/payments/status/{session_id}")
async def payment_status(session_id: str, request: Request, user: dict = Depends(get_current_user)):
    try:
        from emergentintegrations.payments.stripe.checkout import StripeCheckout
        webhook_url = f"{str(request.base_url).rstrip('/')}/api/webhook/stripe"
        sc = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
        status = await sc.get_checkout_status(session_id)
        tx = await db.payment_transactions.find_one({"session_id": session_id})
        if tx and tx.get("payment_status") != status.payment_status:
            await db.payment_transactions.update_one(
                {"session_id": session_id},
                {"$set": {"status": status.status, "payment_status": status.payment_status,
                          "atualizado_em": datetime.now(timezone.utc).isoformat()}}
            )
            # Only on first paid transition, activate subscription
            if status.payment_status == "paid" and tx.get("payment_status") != "paid":
                plano = tx.get("plano")
                now = datetime.now(timezone.utc)
                await db.users.update_one(
                    {"id": tx["user_id"]},
                    {"$set": {
                        "assinatura_ativa": True,
                        "plano": plano,
                        "assinatura_expira_em": (now + timedelta(days=30)).isoformat(),
                        "trial_expira_em": None,
                    }}
                )
        return {
            "status": status.status,
            "payment_status": status.payment_status,
            "amount_total": status.amount_total,
            "currency": status.currency,
        }
    except Exception as e:
        logger.error(f"Payment status error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api.post("/payments/cancel-subscription")
async def cancel_subscription(user: dict = Depends(get_current_user)):
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"assinatura_ativa": False, "plano": None,
                  "assinatura_expira_em": None, "cancelado_em": datetime.now(timezone.utc).isoformat()}}
    )
    return {"ok": True, "mensagem": "Assinatura cancelada. Você manterá acesso até o fim do período pago."}

@api.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    try:
        from emergentintegrations.payments.stripe.checkout import StripeCheckout
        body = await request.body()
        sig = request.headers.get("Stripe-Signature", "")
        webhook_url = f"{str(request.base_url).rstrip('/')}/api/webhook/stripe"
        sc = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
        ev = await sc.handle_webhook(body, sig)
        if ev.payment_status == "paid":
            tx = await db.payment_transactions.find_one({"session_id": ev.session_id})
            if tx and tx.get("payment_status") != "paid":
                await db.payment_transactions.update_one(
                    {"session_id": ev.session_id},
                    {"$set": {"payment_status": "paid", "status": "complete"}}
                )
                plano = (ev.metadata or {}).get("plano") or tx.get("plano")
                uid = (ev.metadata or {}).get("user_id") or tx.get("user_id")
                if uid:
                    now = datetime.now(timezone.utc)
                    await db.users.update_one(
                        {"id": uid},
                        {"$set": {"assinatura_ativa": True, "plano": plano,
                                  "assinatura_expira_em": (now + timedelta(days=30)).isoformat(),
                                  "trial_expira_em": None}}
                    )
        return {"ok": True}
    except Exception as e:
        logger.error(f"Webhook err: {e}")
        return {"ok": False}

# -------------------- Startup --------------------
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.leads.create_index("data_cadastro")
    await db.visitas.create_index("data_agendamento")
    await db.disparos.create_index("data_hora_envio")
    await db.notifications.create_index("id_usuario")
    await db.payment_transactions.create_index("session_id", unique=True)
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@conectplus.com").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    now = datetime.now(timezone.utc)
    if not existing:
        await db.users.insert_one({
            "id": str(uuid.uuid4()), "nome": "Marcos Douglas", "email": admin_email,
            "password_hash": hash_password(admin_password),
            "cargo_funcao": "Gestor de Operações", "role": "admin", "status": "aprovado",
            "trial_inicio": now.isoformat(),
            "trial_expira_em": (now + timedelta(days=7)).isoformat(),
            "assinatura_ativa": False, "assinatura_expira_em": None, "plano": None,
            "data_criacao": now.isoformat(),
        })
    else:
        # Ensure admin role/status and trial fields exist (idempotent)
        update = {"role": "admin", "status": "aprovado"}
        if not existing.get("trial_inicio"):
            update["trial_inicio"] = now.isoformat()
            update["trial_expira_em"] = (now + timedelta(days=7)).isoformat()
        if not verify_password(admin_password, existing["password_hash"]):
            update["password_hash"] = hash_password(admin_password)
        await db.users.update_one({"email": admin_email}, {"$set": update})
    # Backfill any users missing status/role
    await db.users.update_many({"status": {"$exists": False}}, {"$set": {"status": "aprovado"}})
    await db.users.update_many({"role": {"$nin": ["admin", "vendedor"]}}, {"$set": {"role": "vendedor"}})
    logger.info("Conect+ backend ready")

@app.on_event("shutdown")
async def shutdown():
    client.close()

app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
