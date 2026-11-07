"""Contrato integrado do MVP, substituindo contratos históricos incompatíveis."""
from datetime import timedelta

from django.utils import timezone

from administrativo.models import Disponibilidade, Escalacao
from tests import fabricas as f
from tests.base import BaseAPITest, ComWhatsAppFalso, issue


@issue("mvp-backend", "s2-be-01")
class CicloMensalTest(ComWhatsAppFalso, BaseAPITest):
    def test_criacao_unicidade_e_permissoes(self):
        url = "/api/escalas-mes/"
        self.assertStatus(self.cliente(self.coord).post(url, {"ano": 2027, "mes": 1}), 403)
        c = self.cliente(self.padre)
        r = c.post(url, {"ano": 2027, "mes": 1})
        self.assertStatus(r, 201)
        self.assertEqual(r.data["status_calendario"], "EM_ELABORACAO")
        self.assertStatus(c.post(url, {"ano": 2027, "mes": 1}), 409)
        self.assertStatus(c.post(url, {"ano": 2027, "mes": 13}), 400)
        self.assertEqual(len(c.get(url, {"ano": 2027, "mes": 1}).data), 1)

    def test_calendario_vazio_e_trava(self):
        c = self.cliente(self.padre)
        mes = c.post("/api/escalas-mes/", {"ano": 2027, "mes": 1}).data["id"]
        url = f"/api/escalas-mes/{mes}/homologar-calendario/"
        self.assertEqual(c.post(url).data["code"], "sem_missas")
        missa = c.post("/api/missas/", {
            "escala_mes": mes, "nome": "Missa", "data": "2027-01-03T08:00:00-03:00",
            "cor_liturgica": "VERDE", "tipo_missa": "DOMINICAL",
            "vagas": [{"pastoral_id": self.cor.pk, "vagas": 2}],
        }, format="json")
        self.assertStatus(missa, 201)
        self.assertStatus(c.post(url), 200)
        self.assertStatus(c.post(url), 200)
        self.assertStatus(c.patch(f"/api/missas/{missa.data['id']}/", {"nome": "Outra"}), 409)
        self.assertStatus(self.cliente(self.coord).get("/api/missas/"), 403)

    def test_ciclo_disponibilidade_escala_publicacao(self):
        c = self.cliente(self.padre)
        m = f.membro("Ana", self.cor)
        mes = c.post("/api/escalas-mes/", {"ano": 2027, "mes": 1}).data["id"]
        base = f"/api/escalas-mes/{mes}/"
        missa = c.post("/api/missas/", {
            "escala_mes": mes, "nome": "Missa", "data": "2027-01-03T08:00:00-03:00",
            "cor_liturgica": "VERDE", "tipo_missa": "COMUM",
            "vagas": [{"pastoral_id": self.cor.pk, "vagas": 1}],
        }, format="json").data["id"]
        c.post(base + "homologar-calendario/")
        self.assertStatus(c.post(base + "abrir-coleta/", {
            "fim_coleta": (timezone.now() + timedelta(days=2)).isoformat(),
        }), 200)
        from administrativo.models import EscalaMes
        from administrativo.services.magic_link import gerar_token
        token = gerar_token(m, EscalaMes.objects.get(pk=mes))
        pub = self.cliente()
        url = f"/api/publico/disponibilidade/{token}/"
        self.assertStatus(pub.put(url, {"missas": [missa]}, format="json"), 200)
        self.assertTrue(Disponibilidade.objects.filter(membro=m, missa_id=missa).exists())
        from freezegun import freeze_time
        with freeze_time(timezone.now() + timedelta(days=3)):
            self.assertStatus(c.post(base + "gerar-escala-previa/"), 200)
        self.assertTrue(Escalacao.objects.filter(membro=m, missa_id=missa).exists())
        self.assertStatus(self.cliente(self.coord).post(base + "publicar/"), 403)
        self.assertStatus(self.cliente(self.coord).post(base + "enviar-para-aprovacao/"), 200)
        self.assertStatus(c.post(base + "publicar/"), 200)
        self.assertStatus(pub.get(url), 410)
        pdf = c.get(base + "pdf/")
        self.assertEqual(pdf["Content-Type"], "application/pdf")
        self.assertTrue(pdf.content.startswith(b"%PDF"))


@issue("mvp-backend")
class SchemaCalendarioTest(BaseAPITest):
    def test_schema_valido_contem_rotas_calendario(self):
        from drf_spectacular.generators import SchemaGenerator
        from drf_spectacular.validation import validate_schema
        schema = SchemaGenerator().get_schema(public=True)
        validate_schema(schema)
        for caminho in ("/api/escalas-mes/", "/api/missas/ultima-hora/", "/api/horarios-semanais/",
                        "/api/publico/disponibilidade/{token}/", "/api/publico/ciencia/{token}/", "/api/dashboard/"):
            self.assertIn(caminho, schema["paths"])
        self.assertStatus(self.cliente().get("/api/schema/"), 200)
