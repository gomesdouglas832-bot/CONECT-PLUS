"""Conect+ CRM Iteration 2 backend tests: approval flow, payments, vendedor in visitas, role guards."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@conectplus.com"
ADMIN_PASSWORD = "admin123"


# -------------------- Fixtures --------------------
@pytest.fixture(scope="session")
def admin_token():
    r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=20)
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture(scope="session")
def admin_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}


@pytest.fixture(scope="session")
def admin_me(admin_headers):
    r = requests.get(f"{API}/auth/me", headers=admin_headers, timeout=20)
    assert r.status_code == 200
    return r.json()


# -------------------- 1. Admin login returns full fields --------------------
class TestAdminFields:
    def test_admin_login_returns_role_status_trial(self):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=20)
        assert r.status_code == 200
        u = r.json()["user"]
        assert u["role"] == "admin"
        assert u["status"] == "aprovado"
        assert u.get("trial_expira_em"), "trial_expira_em should be populated"


# -------------------- 2. Register pending + login blocked --------------------
class TestRegistrationApproval:
    def test_register_creates_pending_vendedor_and_blocks_login(self, admin_headers):
        email = f"test_pending_{uuid.uuid4().hex[:8]}@example.com"
        password = "pass1234"
        r = requests.post(f"{API}/auth/register", json={
            "nome": "TEST Pending", "email": email, "password": password
        }, timeout=20)
        assert r.status_code == 200, r.text
        u = r.json()["user"]
        assert u["status"] == "pending", f"new user should be pending, got {u.get('status')}"
        assert u["role"] == "vendedor"

        # Login attempt should fail with 403
        r2 = requests.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=20)
        assert r2.status_code == 403
        assert "aprovação" in r2.json().get("detail", "").lower() or "aguardando" in r2.json().get("detail", "").lower()

        # Admin approves
        user_id = u["id"]
        r3 = requests.patch(f"{API}/users/{user_id}",
                            json={"status": "aprovado"}, headers=admin_headers, timeout=20)
        assert r3.status_code == 200, r3.text
        assert r3.json()["status"] == "aprovado"

        # Now login works
        r4 = requests.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=20)
        assert r4.status_code == 200, r4.text
        assert r4.json()["user"]["status"] == "aprovado"

        # cleanup
        requests.delete(f"{API}/users/{user_id}", headers=admin_headers, timeout=20)

    def test_admin_cannot_demote_or_suspend_self(self, admin_headers, admin_me):
        my_id = admin_me["id"]
        r = requests.patch(f"{API}/users/{my_id}", json={"role": "vendedor"}, headers=admin_headers, timeout=20)
        assert r.status_code == 400
        r = requests.patch(f"{API}/users/{my_id}", json={"status": "suspenso"}, headers=admin_headers, timeout=20)
        assert r.status_code == 400


# -------------------- 3. Payments --------------------
class TestPayments:
    def test_get_plans_returns_three(self, admin_headers):
        r = requests.get(f"{API}/payments/plans", headers=admin_headers, timeout=20)
        assert r.status_code == 200, r.text
        plans = r.json()
        assert isinstance(plans, list)
        ids = {p["id"]: p for p in plans}
        assert {"basico", "master", "plus"}.issubset(ids.keys())
        assert ids["basico"]["preco"] == 47.90
        assert ids["master"]["preco"] == 198.97
        assert ids["plus"]["preco"] == 349.90
        for p in plans:
            assert p["currency"] == "brl"

    def test_checkout_master_returns_url_and_creates_transaction(self, admin_headers):
        r = requests.post(f"{API}/payments/checkout", json={
            "plano": "master", "origin_url": BASE_URL
        }, headers=admin_headers, timeout=60)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "url" in body and body["url"].startswith("http")
        assert "session_id" in body and body["session_id"]
        sid = body["session_id"]

        # Status endpoint
        rs = requests.get(f"{API}/payments/status/{sid}", headers=admin_headers, timeout=60)
        assert rs.status_code == 200, rs.text
        sdata = rs.json()
        assert "status" in sdata and "payment_status" in sdata

    def test_checkout_invalid_plan_400(self, admin_headers):
        r = requests.post(f"{API}/payments/checkout", json={
            "plano": "ouro", "origin_url": BASE_URL
        }, headers=admin_headers, timeout=20)
        # Pydantic Literal rejects with 422
        assert r.status_code in (400, 422)


# -------------------- 4. Visitas with vendedor_id --------------------
class TestVisitasVendedor:
    def test_create_visit_with_vendedor_id_stores_name(self, admin_headers, admin_me):
        # create lead
        r = requests.post(f"{API}/leads", json={
            "nome_completo": "TEST Vendedor Lead", "telefone_whatsapp": "11955554444"
        }, headers=admin_headers, timeout=20)
        assert r.status_code == 200
        lead_id = r.json()["id"]

        # create visit with vendedor_id = admin
        v = {
            "id_lead": lead_id,
            "tipo_visita": "Infraestrutura",
            "data_agendamento": "2026-04-10",
            "horario_agendamento": "14:00",
            "vendedor_id": admin_me["id"],
        }
        r = requests.post(f"{API}/visitas", json=v, headers=admin_headers, timeout=20)
        assert r.status_code == 200, r.text
        visita = r.json()
        assert visita["vendedor_id"] == admin_me["id"]
        assert visita["vendedor_nome"] == admin_me["nome"]
        vid = visita["id"]

        # PATCH - update date, time, status
        upd = {"data_agendamento": "2026-05-20", "horario_agendamento": "16:30", "status_visita": "Realizada"}
        r = requests.patch(f"{API}/visitas/{vid}", json=upd, headers=admin_headers, timeout=20)
        assert r.status_code == 200, r.text
        u = r.json()
        assert u["data_agendamento"] == "2026-05-20"
        assert u["horario_agendamento"] == "16:30"
        assert u["status_visita"] == "Realizada"

        # cleanup
        requests.delete(f"{API}/visitas/{vid}", headers=admin_headers, timeout=20)
        requests.delete(f"{API}/leads/{lead_id}", headers=admin_headers, timeout=20)


# -------------------- 5. Role guard on disparos --------------------
class TestDisparosAdminGuard:
    def test_non_admin_blocked_from_disparos(self, admin_headers):
        # create new user, approve, login as vendedor
        email = f"test_vend_{uuid.uuid4().hex[:8]}@example.com"
        password = "pass1234"
        r = requests.post(f"{API}/auth/register", json={
            "nome": "TEST Vendedor", "email": email, "password": password
        }, timeout=20)
        assert r.status_code == 200
        uid = r.json()["user"]["id"]
        # approve
        requests.patch(f"{API}/users/{uid}", json={"status": "aprovado"}, headers=admin_headers, timeout=20)
        # login
        r = requests.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=20)
        assert r.status_code == 200
        vtoken = r.json()["token"]
        vheaders = {"Authorization": f"Bearer {vtoken}", "Content-Type": "application/json"}

        # GET disparos -> 403
        r = requests.get(f"{API}/disparos", headers=vheaders, timeout=20)
        assert r.status_code == 403

        # POST disparo -> 403
        # need a lead first (team-wide so vendedor can create)
        r2 = requests.post(f"{API}/leads", json={
            "nome_completo": "TEST Vend Lead", "telefone_whatsapp": "11944443333"
        }, headers=vheaders, timeout=20)
        assert r2.status_code == 200
        lid = r2.json()["id"]
        r3 = requests.post(f"{API}/disparos", json={"id_lead": lid, "mensagem_enviada": "x"},
                           headers=vheaders, timeout=20)
        assert r3.status_code == 403

        # cleanup
        requests.delete(f"{API}/leads/{lid}", headers=admin_headers, timeout=20)
        requests.delete(f"{API}/users/{uid}", headers=admin_headers, timeout=20)


# -------------------- 6. Team-wide leads/visitas --------------------
class TestTeamWide:
    def test_approved_user_sees_admin_leads(self, admin_headers):
        # admin creates lead
        r = requests.post(f"{API}/leads", json={
            "nome_completo": "TEST Team Lead", "telefone_whatsapp": "11933332222"
        }, headers=admin_headers, timeout=20)
        lid = r.json()["id"]

        # create second user
        email = f"test_team_{uuid.uuid4().hex[:8]}@example.com"
        password = "pass1234"
        rr = requests.post(f"{API}/auth/register", json={
            "nome": "TEST Team U", "email": email, "password": password
        }, timeout=20)
        uid = rr.json()["user"]["id"]
        requests.patch(f"{API}/users/{uid}", json={"status": "aprovado"}, headers=admin_headers, timeout=20)
        r = requests.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=20)
        vh = {"Authorization": f"Bearer {r.json()['token']}", "Content-Type": "application/json"}

        # vendedor sees admin's lead
        r = requests.get(f"{API}/leads", headers=vh, timeout=20)
        assert r.status_code == 200
        assert any(l["id"] == lid for l in r.json()), "team-wide leads not visible to vendedor"

        # cleanup
        requests.delete(f"{API}/leads/{lid}", headers=admin_headers, timeout=20)
        requests.delete(f"{API}/users/{uid}", headers=admin_headers, timeout=20)
