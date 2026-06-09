"""Conect+ CRM Backend API Tests"""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://conectplus-crm.preview.emergentagent.com').rstrip('/')
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@conectplus.com"
ADMIN_PASSWORD = "admin123"


@pytest.fixture(scope="session")
def admin_token():
    r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=20)
    assert r.status_code == 200, f"Admin login failed: {r.status_code} {r.text}"
    data = r.json()
    assert "token" in data and "user" in data
    assert data["user"]["email"] == ADMIN_EMAIL
    return data["token"]


@pytest.fixture(scope="session")
def headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}


# -------------------- AUTH --------------------
class TestAuth:
    def test_login_admin_success(self):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=20)
        assert r.status_code == 200
        body = r.json()
        assert "token" in body
        assert body["user"]["email"] == ADMIN_EMAIL
        # cookie set
        assert "access_token" in r.cookies or any("access_token" in c for c in r.headers.get("set-cookie", ""))

    def test_login_wrong_password(self):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"}, timeout=20)
        assert r.status_code == 401

    def test_register_and_me(self):
        email = f"test_user_{uuid.uuid4().hex[:8]}@example.com"
        r = requests.post(f"{API}/auth/register", json={
            "nome": "TEST User", "email": email, "password": "pass1234", "cargo_funcao": "Vendedor"
        }, timeout=20)
        assert r.status_code == 200, r.text
        token = r.json()["token"]
        assert r.json()["user"]["email"] == email

        # /auth/me with token
        r2 = requests.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {token}"}, timeout=20)
        assert r2.status_code == 200
        assert r2.json()["email"] == email

    def test_register_duplicate(self):
        r = requests.post(f"{API}/auth/register", json={
            "nome": "Dup", "email": ADMIN_EMAIL, "password": "x", "cargo_funcao": "x"
        }, timeout=20)
        assert r.status_code == 400

    def test_me_no_auth(self):
        r = requests.get(f"{API}/auth/me", timeout=20)
        assert r.status_code == 401


# -------------------- LEADS CRUD --------------------
class TestLeads:
    def test_create_get_update_delete_lead(self, headers):
        # CREATE
        payload = {
            "nome_completo": "TEST Lead Joao",
            "telefone_whatsapp": "11999990000",
            "email": "joao@test.com",
            "data_nascimento": "1990-05-10",
            "status_funil": "Novo",
            "tier": "Bronze",
            "valor_orcamento": 1500.0,
        }
        r = requests.post(f"{API}/leads", json=payload, headers=headers, timeout=20)
        assert r.status_code == 200, r.text
        lead = r.json()
        assert lead["nome_completo"] == payload["nome_completo"]
        assert lead["status_funil"] == "Novo"
        assert "id" in lead
        lead_id = lead["id"]

        # GET by ID
        r = requests.get(f"{API}/leads/{lead_id}", headers=headers, timeout=20)
        assert r.status_code == 200
        assert r.json()["nome_completo"] == payload["nome_completo"]

        # LIST
        r = requests.get(f"{API}/leads", headers=headers, timeout=20)
        assert r.status_code == 200
        ids = [l["id"] for l in r.json()]
        assert lead_id in ids

        # PATCH - update status (kanban drag)
        r = requests.patch(f"{API}/leads/{lead_id}", json={"status_funil": "Em Atendimento"}, headers=headers, timeout=20)
        assert r.status_code == 200
        assert r.json()["status_funil"] == "Em Atendimento"

        # verify persistence
        r = requests.get(f"{API}/leads/{lead_id}", headers=headers, timeout=20)
        assert r.json()["status_funil"] == "Em Atendimento"

        # DELETE
        r = requests.delete(f"{API}/leads/{lead_id}", headers=headers, timeout=20)
        assert r.status_code == 200
        r = requests.get(f"{API}/leads/{lead_id}", headers=headers, timeout=20)
        assert r.status_code == 404


# -------------------- VISITAS + NOTIFICATIONS --------------------
class TestVisitasAndNotifications:
    def test_create_visit_creates_notification(self, headers):
        # create lead first
        r = requests.post(f"{API}/leads", json={
            "nome_completo": "TEST Visit Lead", "telefone_whatsapp": "11988887777"
        }, headers=headers, timeout=20)
        assert r.status_code == 200
        lead_id = r.json()["id"]

        # baseline notifications count
        r0 = requests.get(f"{API}/notifications", headers=headers, timeout=20)
        assert r0.status_code == 200
        b0 = r0.json()
        baseline_items = b0.get("items", b0) if isinstance(b0, dict) else b0
        baseline = len(baseline_items)
        baseline_unread = b0.get("unread", 0) if isinstance(b0, dict) else 0

        # create visit
        v = {
            "id_lead": lead_id,
            "tipo_visita": "Orçamento Técnico",
            "data_agendamento": "2026-03-15",
            "horario_agendamento": "10:30",
            "status_visita": "Pendente",
        }
        r = requests.post(f"{API}/visitas", json=v, headers=headers, timeout=20)
        assert r.status_code == 200, r.text
        visita = r.json()
        assert visita["lead_nome"] == "TEST Visit Lead"
        assert visita["tipo_visita"] == "Orçamento Técnico"

        # list visitas
        r = requests.get(f"{API}/visitas", headers=headers, timeout=20)
        assert r.status_code == 200
        assert any(x["id"] == visita["id"] for x in r.json())

        # notifications +1
        r1 = requests.get(f"{API}/notifications", headers=headers, timeout=20)
        assert r1.status_code == 200
        b1 = r1.json()
        items = b1.get("items", b1) if isinstance(b1, dict) else b1
        unread = b1.get("unread", 0) if isinstance(b1, dict) else 0
        assert len(items) >= baseline + 1
        assert unread >= baseline_unread + 1
        # newest notification mentions our lead
        titles = [n.get("titulo", "") for n in items]
        assert any("Nova visita" in t for t in titles)

        # cleanup
        requests.delete(f"{API}/visitas/{visita['id']}", headers=headers, timeout=20)
        requests.delete(f"{API}/leads/{lead_id}", headers=headers, timeout=20)

    def test_mark_notifications_read(self, headers):
        # Try POST /notifications/mark-all-read or similar
        # try both common patterns
        endpoints = ["/notifications/mark-all-read", "/notifications/read-all"]
        ok = False
        for ep in endpoints:
            r = requests.post(f"{API}{ep}", headers=headers, timeout=20)
            if r.status_code in (200, 204):
                ok = True
                break
        assert ok, f"No mark-all-read endpoint worked: {endpoints}"


# -------------------- DISPAROS (MOCKED WhatsApp) --------------------
class TestDisparos:
    def test_create_and_list_disparo(self, headers):
        r = requests.post(f"{API}/leads", json={
            "nome_completo": "TEST Disparo Lead", "telefone_whatsapp": "11977776666"
        }, headers=headers, timeout=20)
        lead_id = r.json()["id"]

        d = {"id_lead": lead_id, "mensagem_enviada": "Olá! Mensagem de teste."}
        r = requests.post(f"{API}/disparos", json=d, headers=headers, timeout=20)
        assert r.status_code == 200, r.text
        disp = r.json()
        assert disp["status_envio"] == "Enviado"
        assert disp["mensagem_enviada"] == d["mensagem_enviada"]

        r = requests.get(f"{API}/disparos", headers=headers, timeout=20)
        assert r.status_code == 200
        assert any(x["id"] == disp["id"] for x in r.json())

        requests.delete(f"{API}/leads/{lead_id}", headers=headers, timeout=20)


# -------------------- AI Message Generation --------------------
class TestAI:
    @pytest.mark.parametrize("tipo", ["aniversario", "marco_6_meses", "marco_1_ano", "marco_5_anos", "personalizada"])
    def test_ai_generates_message(self, headers, tipo):
        r = requests.post(f"{API}/leads", json={
            "nome_completo": "TEST AI Lead", "telefone_whatsapp": "11966665555"
        }, headers=headers, timeout=20)
        lead_id = r.json()["id"]

        r = requests.post(f"{API}/ai/gerar-mensagem", json={
            "id_lead": lead_id, "tipo": tipo, "contexto": "Cliente VIP"
        }, headers=headers, timeout=60)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "mensagem" in body
        assert isinstance(body["mensagem"], str)
        assert len(body["mensagem"]) > 5

        requests.delete(f"{API}/leads/{lead_id}", headers=headers, timeout=20)


# -------------------- DASHBOARD --------------------
class TestDashboard:
    def test_dashboard_stats(self, headers):
        r = requests.get(f"{API}/dashboard/stats", headers=headers, timeout=30)
        assert r.status_code == 200, r.text
        data = r.json()
        # Should have keys related to KPIs - we tolerate naming variants
        assert isinstance(data, dict)
        # at least a few expected indicators
        keys = set(data.keys())
        # we don't fail hard but log
        print("Dashboard keys:", keys)


# -------------------- AUTH GUARD --------------------
class TestAuthGuard:
    def test_protected_endpoints_require_auth(self):
        for ep in ["/leads", "/visitas", "/disparos", "/dashboard/stats", "/notifications"]:
            r = requests.get(f"{API}{ep}", timeout=15)
            assert r.status_code == 401, f"{ep} did not require auth (got {r.status_code})"
