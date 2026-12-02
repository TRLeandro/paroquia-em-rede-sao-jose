"""S3-BE-01: coleta editável até o prazo, isolada por membro e finalidade."""
from datetime import timedelta

from django.utils import timezone
from freezegun import freeze_time

from administrativo.models import Disponibilidade
from administrativo.services.magic_link import gerar_token
from tests import fabricas as f
from tests.base import BaseAPITest, ComWhatsAppFalso, issue


@issue("s3-be-01")
@freeze_time("2026-10-12 12:00:00")
class MagicLinkTest(ComWhatsAppFalso, BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(status=f.CAL_PUBLICADO)
        self.m1 = f.missa(self.cal, f.quando(2026, 11, 1, 8))
        self.m2 = f.missa(self.cal, f.quando(2026, 11, 8, 8))
        self.membro = f.membro("Ana", self.cor)
        self.cal.status_escala = "EM_COLETA"
        self.cal.inicio_coleta = timezone.now()
        self.cal.fim_coleta = timezone.now() + timedelta(days=7)
        self.cal.save()
        self.token = gerar_token(self.membro, self.cal)
        self.url = f"/api/publico/disponibilidade/{self.token}/"
        self.pub = self.cliente()

    def salvar(self, ids):
        return self.pub.put(self.url, {"missas": ids}, format="json")

    def test_formulario_contrato(self):
        r = self.pub.get(self.url)
        self.assertStatus(r, 200)
        self.assertEqual(set(r.data), {"membro_nome", "pastoral_nome", "mes", "ano", "fim_coleta", "missas", "selecionadas"})
        self.assertEqual(r.data["membro_nome"], "Ana")
        self.assertEqual([m["id"] for m in r.data["missas"]], [self.m1.pk, self.m2.pk])
        self.assertEqual(
            set(r.data["missas"][0]),
            {"id", "nome", "data", "tipo_missa", "comunidade_id", "comunidade_nome", "comunidade_sigla"},
        )

    def test_salva_selecionadas(self):
        r = self.salvar([self.m1.pk])
        self.assertStatus(r, 200)
        self.assertEqual(r.data["selecionadas"], [self.m1.pk])
        self.assertEqual(Disponibilidade.objects.get().membro_id, self.membro.pk)

    def test_edita_respostas(self):
        self.salvar([self.m1.pk])
        self.assertEqual(self.salvar([self.m2.pk]).data["selecionadas"], [self.m2.pk])
        self.assertEqual(self.salvar([]).data["selecionadas"], [])
        self.assertFalse(Disponibilidade.objects.exists())

    def test_idempotencia_e_fifo(self):
        self.salvar([self.m1.pk])
        instante = Disponibilidade.objects.get().data_resposta
        with freeze_time("2026-10-13 12:00:00"):
            self.salvar([self.m1.pk])
        self.assertEqual(Disponibilidade.objects.count(), 1)
        self.assertEqual(Disponibilidade.objects.get().data_resposta, instante)

    def test_token_invalido(self):
        for token in ("falso", self.token + "x"):
            r = self.pub.get(f"/api/publico/disponibilidade/{token}/")
            self.assertStatus(r, 404)
            self.assertEqual(r.data["code"], "link_invalido")

    def test_prazo_explicito_superior_cinco_dias(self):
        with freeze_time("2026-10-18 12:00:00"):
            self.assertStatus(self.pub.get(self.url), 200)
        with freeze_time("2026-10-19 12:00:00"):
            for r in (self.pub.get(self.url), self.salvar([self.m1.pk])):
                self.assertStatus(r, 410)
                self.assertEqual(r.data["code"], "prazo_encerrado")

    def test_fecha_ao_montar_ou_publicar(self):
        for estado in ("EM_MONTAGEM", "AGUARDANDO_APROVACAO", "PUBLICADA"):
            self.cal.status_escala = estado
            self.cal.save()
            self.assertStatus(self.pub.get(self.url), 410)
            self.assertStatus(self.salvar([self.m1.pk]), 410)

    def test_missa_outro_mes_rejeitada_atomicamente(self):
        outro = f.missa(f.calendario(2026, 12), f.quando(2026, 12, 1))
        self.assertStatus(self.salvar([self.m1.pk, outro.pk]), 400)
        self.assertFalse(Disponibilidade.objects.exists())

    def test_missa_sem_vagas_da_pastoral(self):
        self.m1.vagas.filter(pastoral=self.cor).delete()
        self.assertStatus(self.salvar([self.m1.pk]), 400)
        self.assertNotIn(self.m1.pk, [m["id"] for m in self.pub.get(self.url).data["missas"]])

    def test_isolamento_entre_membros(self):
        outro = f.membro("Outro", self.cor, telefone="+5563988887777")
        url = f"/api/publico/disponibilidade/{gerar_token(outro, self.cal)}/"
        self.pub.put(url, {"missas": [self.m1.pk]}, format="json")
        self.assertEqual(self.pub.get(self.url).data["selecionadas"], [])
        self.assertNotIn("+5563988887777", str(self.pub.get(self.url).data))

    def test_inativos_pendentes(self):
        for ativo, status in ((False, "APROVADO"), (True, "PENDENTE")):
            self.membro.ativo, self.membro.status_aprovacao = ativo, status
            self.membro.save()
            self.assertStatus(self.salvar([self.m1.pk]), 404)

    def test_token_nao_autentica_admin(self):
        self.pub.credentials(HTTP_AUTHORIZATION=f"Bearer {self.token}")
        self.assertStatus(self.pub.get("/api/membros/"), 401)

    def test_finalidades_separadas(self):
        self.assertStatus(self.pub.get(f"/api/publico/ciencia/{self.token}/"), 404)

    def test_lista_invalida(self):
        self.assertStatus(self.pub.put(self.url, {"missas": "abc"}, format="json"), 400)

    def test_abrir_coleta_notifica_so_aptos(self):
        f.membro("Pendente", self.cor, status=f.PENDENTE)
        f.membro("Inativo", self.cor, ativo=False)
        f.membro("Sem vagas", f.pastoral("Leitores"))
        self.cal.status_escala = "RASCUNHO"
        self.cal.save()
        r = self.cliente(self.padre).post(f"/api/escalas-mes/{self.cal.pk}/abrir-coleta/", {
            "fim_coleta": "2026-10-19T12:00:00Z"})
        self.assertStatus(r, 200)
        self.assertEqual(self.whats.telefones(), [self.membro.telefone])
        self.assertIn("/d/", self.whats.enviadas[0]["texto"])

    def test_coordenador_nao_abre_coleta(self):
        self.assertStatus(self.cliente(self.coord).post(f"/api/escalas-mes/{self.cal.pk}/abrir-coleta/", {}), 403)

    def test_json_publico_usa_fuso_sao_paulo(self):
        r = self.pub.get(self.url).json()
        self.assertTrue(r["missas"][0]["data"].endswith("-03:00"))
        self.assertTrue(r["fim_coleta"].endswith("-03:00"))

    def test_convocacao_direta_nao_entra_coleta(self):
        f.escalacao(self.m1, self.membro)
        self.assertNotIn(self.m1.pk, [m["id"] for m in self.pub.get(self.url).data["missas"]])
        self.assertStatus(self.salvar([self.m1.pk]), 400)

    def test_alteracao_da_selecao_atualiza_fifo(self):
        self.salvar([self.m1.pk])
        with freeze_time("2026-10-13 12:00:00"):
            self.salvar([self.m1.pk, self.m2.pk])
            d = Disponibilidade.objects.get(membro=self.membro, missa=self.m1)
            self.assertEqual(d.data_resposta, timezone.now())
