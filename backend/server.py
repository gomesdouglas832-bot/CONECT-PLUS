from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import logging
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta, date
from typing import List, Optional, Literal
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr

# -------------------- Setup --------------------
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGORITHM = "HS256"
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

app = FastAPI(title="Conect+ CRM")
api = APIRouter(prefix="/api")

# -------------------- Auth Utils --------------------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))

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
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")

def set_auth_cookie(response: Response, token: str):
    response.set_cookie(key="access_token", value=token, httponly=True, secure=True, samesite="none", max_age=604800, path="/")

# -------------------- Models --------------------
class RegisterIn(BaseModel):
    nome: str
    email: EmailStr
    password: str
    cargo_funcao: Optional[str] = "Operador"

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class LeadIn(BaseModel):
    nome_completo: str
    telefone_whatsapp: str
    email: Optional[str] = None
    endereco_obra_campo: Optional[str] = ""
    data_nascimento: Optional[str] = None  # YYYY-MM-DD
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
    data_agendamento: str  # YYYY-MM-DD
    horario_agendamento: str  # HH:MM
    status_visita: Literal["Pendente", "Realizada", "Cancelada"] = "Pendente"
    observacoes_campo: Optional[str] = ""

class VisitaUpdate(BaseModel):
    tipo_visita: Optional[str] = None
    data_agendamento: Optional[str] = None
    horario_agendamento: Optional[str] = None
    status_visita: Optional[str] = None
    observacoes_campo: Optional[str] = None

class DisparoIn(BaseModel):
    id_lead: str
    mensagem_enviada: str

class AIMessageIn(BaseModel):
    id_lead: str
    tipo: Literal["aniversario", "marco_6_meses", "marco_1_ano", "marco_5_anos", "confirmacao_visita", "personalizada"]
    contexto: Optional[str] = ""

# -------------------- Auth Routes --------------------
@api.post("/auth/register")
async def register(data: RegisterIn, response: Response):
    email = data.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="E-mail já cadastrado")
    user = {
        "id": str(uuid.uuid4()),
        "nome": data.nome,
        "email": email,
        "password_hash": hash_password(data.password),
        "cargo_funcao": data.cargo_funcao or "Operador",
        "role": "user",
        "data_criacao": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(user)
    token = create_access_token(user["id"], email)
    set_auth_cookie(response, token)
    user.pop("password_hash", None)
    user.pop("_id", None)
    return {"user": user, "token": token}

@api.post("/auth/login")
async def login(data: LoginIn, response: Response):
    email = data.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Credenciais inválidas")
    token = create_access_token(user["id"], email)
    set_auth_cookie(response, token)
    user.pop("password_hash", None)
    user.pop("_id", None)
    return {"user": user, "token": token}

@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}

@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user

# -------------------- Leads --------------------
@api.post("/leads")
async def create_lead(data: LeadIn, user: dict = Depends(get_current_user)):
    lead = data.model_dump()
    lead["id"] = str(uuid.uuid4())
    lead["id_usuario"] = user["id"]
    lead["data_cadastro"] = datetime.now(timezone.utc).isoformat()
    await db.leads.insert_one(lead)
    lead.pop("_id", None)
    return lead

@api.get("/leads")
async def list_leads(user: dict = Depends(get_current_user), status: Optional[str] = None):
    q = {"id_usuario": user["id"]}
    if status:
        q["status_funil"] = status
    leads = await db.leads.find(q, {"_id": 0}).sort("data_cadastro", -1).to_list(1000)
    return leads

@api.get("/leads/{lead_id}")
async def get_lead(lead_id: str, user: dict = Depends(get_current_user)):
    lead = await db.leads.find_one({"id": lead_id, "id_usuario": user["id"]}, {"_id": 0})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead não encontrado")
    return lead

@api.patch("/leads/{lead_id}")
async def update_lead(lead_id: str, data: LeadUpdate, user: dict = Depends(get_current_user)):
    upd = {k: v for k, v in data.model_dump().items() if v is not None}
    if not upd:
        raise HTTPException(status_code=400, detail="Nada para atualizar")
    res = await db.leads.update_one({"id": lead_id, "id_usuario": user["id"]}, {"$set": upd})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Lead não encontrado")
    lead = await db.leads.find_one({"id": lead_id}, {"_id": 0})
    return lead

@api.delete("/leads/{lead_id}")
async def delete_lead(lead_id: str, user: dict = Depends(get_current_user)):
    await db.leads.delete_one({"id": lead_id, "id_usuario": user["id"]})
    return {"ok": True}

# -------------------- Visitas --------------------
@api.post("/visitas")
async def create_visita(data: VisitaIn, user: dict = Depends(get_current_user)):
    lead = await db.leads.find_one({"id": data.id_lead, "id_usuario": user["id"]})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead não encontrado")
    visita = data.model_dump()
    visita["id"] = str(uuid.uuid4())
    visita["id_usuario"] = user["id"]
    visita["lead_nome"] = lead["nome_completo"]
    visita["criado_em"] = datetime.now(timezone.utc).isoformat()
    await db.visitas.insert_one(visita)
    # Notificação (sino)
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()),
        "id_usuario": user["id"],
        "tipo": "visita",
        "id_lead": data.id_lead,
        "lead_nome": lead["nome_completo"],
        "telefone": lead.get("telefone_whatsapp"),
        "extra": {
            "tipo_visita": data.tipo_visita,
            "data_agendamento": data.data_agendamento,
            "horario_agendamento": data.horario_agendamento,
            "observacoes": data.observacoes_campo or "",
        },
        "event_key": f"visita-{visita['id']}",
        "titulo": "Nova visita agendada",
        "mensagem": f"{lead['nome_completo']} - {data.tipo_visita} em {data.data_agendamento} às {data.horario_agendamento}",
        "lida": False,
        "criado_em": datetime.now(timezone.utc).isoformat(),
    })
    visita.pop("_id", None)
    return visita

@api.get("/visitas")
async def list_visitas(user: dict = Depends(get_current_user)):
    visitas = await db.visitas.find({"id_usuario": user["id"]}, {"_id": 0}).sort("data_agendamento", 1).to_list(1000)
    return visitas

@api.patch("/visitas/{visita_id}")
async def update_visita(visita_id: str, data: VisitaUpdate, user: dict = Depends(get_current_user)):
    upd = {k: v for k, v in data.model_dump().items() if v is not None}
    if not upd:
        raise HTTPException(status_code=400, detail="Nada para atualizar")
    res = await db.visitas.update_one({"id": visita_id, "id_usuario": user["id"]}, {"$set": upd})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Visita não encontrada")
    return await db.visitas.find_one({"id": visita_id}, {"_id": 0})

@api.delete("/visitas/{visita_id}")
async def delete_visita(visita_id: str, user: dict = Depends(get_current_user)):
    await db.visitas.delete_one({"id": visita_id, "id_usuario": user["id"]})
    return {"ok": True}

# -------------------- Disparos --------------------
@api.post("/disparos")
async def create_disparo(data: DisparoIn, user: dict = Depends(get_current_user)):
    lead = await db.leads.find_one({"id": data.id_lead, "id_usuario": user["id"]})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead não encontrado")
    disparo = {
        "id": str(uuid.uuid4()),
        "id_lead": data.id_lead,
        "id_usuario": user["id"],
        "lead_nome": lead["nome_completo"],
        "telefone": lead.get("telefone_whatsapp", ""),
        "mensagem_enviada": data.mensagem_enviada,
        "status_envio": "Enviado",  # MOCKED
        "data_hora_envio": datetime.now(timezone.utc).isoformat(),
    }
    await db.disparos.insert_one(disparo)
    disparo.pop("_id", None)
    return disparo

@api.get("/disparos")
async def list_disparos(user: dict = Depends(get_current_user)):
    return await db.disparos.find({"id_usuario": user["id"]}, {"_id": 0}).sort("data_hora_envio", -1).to_list(500)

# -------------------- AI Message Generation --------------------
@api.post("/ai/gerar-mensagem")
async def gerar_mensagem(data: AIMessageIn, user: dict = Depends(get_current_user)):
    lead = await db.leads.find_one({"id": data.id_lead, "id_usuario": user["id"]})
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
        # Fallback
        fallbacks = {
            "aniversario": f"Olá {lead['nome_completo']}! 🎉 A equipe Conect+ deseja a você um feliz aniversário! Que este novo ano seja repleto de conquistas.",
            "marco_6_meses": f"Olá {lead['nome_completo']}! ✨ Hoje completamos 6 meses de parceria. A Conect+ agradece pela confiança!",
            "marco_1_ano": f"Olá {lead['nome_completo']}! 🥂 Comemoramos 1 ano de parceria hoje. Obrigado por confiar na Conect+!",
            "marco_5_anos": f"Olá {lead['nome_completo']}! 🏆 5 anos de parceria! A Conect+ tem muito orgulho de ter você conosco.",
            "confirmacao_visita": f"Olá {lead['nome_completo']}! Confirmamos sua visita técnica. Equipe Conect+.",
            "personalizada": f"Olá {lead['nome_completo']}! Equipe Conect+.",
        }
        return {"mensagem": fallbacks.get(data.tipo, fallbacks["personalizada"])}

# -------------------- Dashboard / Analytics --------------------
def _months_between(iso_date: str) -> int:
    try:
        d = datetime.fromisoformat(iso_date.replace("Z", "+00:00"))
        now = datetime.now(timezone.utc)
        return (now.year - d.year) * 12 + (now.month - d.month)
    except Exception:
        return 0

def _is_birthday_today(data_nasc: Optional[str]) -> bool:
    if not data_nasc:
        return False
    try:
        d = datetime.strptime(data_nasc, "%Y-%m-%d")
        today = datetime.now()
        return d.month == today.month and d.day == today.day
    except Exception:
        return False

def _milestone(months: int) -> Optional[str]:
    if months == 6: return "6 meses"
    if months == 12: return "1 ano"
    if months == 60: return "5 anos"
    return None

@api.get("/dashboard/stats")
async def dashboard_stats(user: dict = Depends(get_current_user)):
    leads = await db.leads.find({"id_usuario": user["id"]}, {"_id": 0}).to_list(5000)
    visitas = await db.visitas.find({"id_usuario": user["id"]}, {"_id": 0}).to_list(5000)

    now = datetime.now(timezone.utc)
    first_day_month = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    novos_clientes_mes = 0
    orcamentos_feitos = 0
    ganhos = 0
    perdidos = 0
    em_andamento = 0
    faturamento_mes = 0.0
    aniversariantes = []
    marcos = []
    tier_count = {"Bronze": 0, "Prata": 0, "Ouro": 0}
    funil = {"Novo": 0, "Em Atendimento": 0, "Orçamento Feito": 0, "Ganho": 0, "Perdido": 0}

    for l in leads:
        try:
            dc = datetime.fromisoformat(l["data_cadastro"].replace("Z", "+00:00"))
            if dc >= first_day_month:
                novos_clientes_mes += 1
        except Exception:
            pass

        status = l.get("status_funil", "Novo")
        funil[status] = funil.get(status, 0) + 1
        if status in ("Orçamento Feito", "Ganho", "Perdido"):
            orcamentos_feitos += 1
        if status == "Ganho":
            ganhos += 1
            faturamento_mes += float(l.get("valor_orcamento") or 0)
        elif status == "Perdido":
            perdidos += 1
        elif status in ("Novo", "Em Atendimento", "Orçamento Feito"):
            em_andamento += 1

        tier = l.get("tier", "Bronze")
        tier_count[tier] = tier_count.get(tier, 0) + 1

        if _is_birthday_today(l.get("data_nascimento")):
            aniversariantes.append({"id": l["id"], "nome": l["nome_completo"], "telefone": l.get("telefone_whatsapp")})

        m = _milestone(_months_between(l.get("data_cadastro", "")))
        if m:
            marcos.append({"id": l["id"], "nome": l["nome_completo"], "marco": m, "telefone": l.get("telefone_whatsapp")})

    taxa_conversao = round((ganhos / orcamentos_feitos) * 100, 1) if orcamentos_feitos else 0

    # Próximas visitas
    proximas = sorted(
        [v for v in visitas if v.get("status_visita") == "Pendente"],
        key=lambda v: (v.get("data_agendamento", ""), v.get("horario_agendamento", "")),
    )[:5]

    return {
        "novos_clientes_mes": novos_clientes_mes,
        "orcamentos_feitos": orcamentos_feitos,
        "ganhos": ganhos,
        "perdidos": perdidos,
        "em_andamento": em_andamento,
        "faturamento_mes": faturamento_mes,
        "taxa_conversao": taxa_conversao,
        "aniversariantes": aniversariantes,
        "marcos": marcos,
        "tier_count": tier_count,
        "funil": funil,
        "proximas_visitas": proximas,
        "total_leads": len(leads),
    }

# -------------------- Notifications --------------------
async def _ensure_event_notifications(user_id: str):
    """Cria notificações idempotentes para aniversários e marcos do dia."""
    today_str = datetime.now().strftime("%Y-%m-%d")
    mes_atual = datetime.now().strftime("%Y-%m")
    leads = await db.leads.find({"id_usuario": user_id}, {"_id": 0}).to_list(5000)
    for l in leads:
        if _is_birthday_today(l.get("data_nascimento")):
            event_key = f"aniversario-{l['id']}-{today_str}"
            if not await db.notifications.find_one({"id_usuario": user_id, "event_key": event_key}):
                await db.notifications.insert_one({
                    "id": str(uuid.uuid4()),
                    "id_usuario": user_id,
                    "tipo": "aniversario",
                    "id_lead": l["id"],
                    "lead_nome": l["nome_completo"],
                    "telefone": l.get("telefone_whatsapp"),
                    "extra": {"data_nascimento": l.get("data_nascimento")},
                    "event_key": event_key,
                    "titulo": "🎂 Aniversariante hoje",
                    "mensagem": f"{l['nome_completo']} está fazendo aniversário hoje!",
                    "lida": False,
                    "criado_em": datetime.now(timezone.utc).isoformat(),
                })
        m = _milestone(_months_between(l.get("data_cadastro", "")))
        if m:
            tipo_marco = {"6 meses": "marco_6_meses", "1 ano": "marco_1_ano", "5 anos": "marco_5_anos"}[m]
            event_key = f"{tipo_marco}-{l['id']}-{mes_atual}"
            if not await db.notifications.find_one({"id_usuario": user_id, "event_key": event_key}):
                await db.notifications.insert_one({
                    "id": str(uuid.uuid4()),
                    "id_usuario": user_id,
                    "tipo": tipo_marco,
                    "id_lead": l["id"],
                    "lead_nome": l["nome_completo"],
                    "telefone": l.get("telefone_whatsapp"),
                    "extra": {"marco": m, "data_cadastro": l.get("data_cadastro")},
                    "event_key": event_key,
                    "titulo": f"🎉 Marco de {m}",
                    "mensagem": f"{l['nome_completo']} está completando {m} de parceria com a Conect+!",
                    "lida": False,
                    "criado_em": datetime.now(timezone.utc).isoformat(),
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

# -------------------- Startup --------------------
@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.leads.create_index("id_usuario")
    await db.visitas.create_index("id_usuario")
    await db.disparos.create_index("id_usuario")
    await db.notifications.create_index("id_usuario")
    await db.notifications.create_index([("id_usuario", 1), ("event_key", 1)], unique=False)
    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@conectplus.com").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "nome": "Marcos Douglas",
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "cargo_funcao": "Gestor de Operações",
            "role": "admin",
            "data_criacao": datetime.now(timezone.utc).isoformat(),
        })
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})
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
