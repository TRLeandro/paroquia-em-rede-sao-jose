"""Pastorais e funções para escolher nas telas não dependem da gestão em Configurações."""

from administrativo.catalogo_acessos import CATALOGO, DEPENDENCIAS
from administrativo.models import FuncaoPastoral, Permissao, PermissaoUsuario
from tests import fabricas as f
from tests.base import BaseAPITest


class EscolhaPastoraisFuncoesTest(BaseAPITest):
    def conta(self, email, concessoes):
        """Conta sem perfil pronto; ``concessoes`` = {codigo: lista de ids (None = todas)}."""
        conta = f.M("Usuario").objects.create_user(email=email, pessoa=f.pessoa(email.split("@")[0]), password=f.SENHA)
        for codigo, ids in concessoes.items():
            info = CATALOGO[codigo]
            permissao, _ = Permissao.objects.get_or_create(codigo=codigo, defaults=info)
            grant = PermissaoUsuario.objects.create(
                usuario=conta,
                permissao=permissao,
                permitido=True,
                todas_pastorais=info["alcance"] == "POR_PASTORAL" and ids is None,
            )
            if ids:
                grant.pastorais.set(ids)
        return conta

    def test_pastorais_consultar_nao_e_dependencia_das_telas(self):
        for codigo, info in CATALOGO.items():
            if codigo.startswith(("pastorais.", "funcoes.")):
                continue
            self.assertNotIn("pastorais.consultar", DEPENDENCIAS.get(codigo, []), codigo)
        self.assertNotIn("funcoes.consultar", DEPENDENCIAS.get("escalas.definir_funcao", []))

    def test_escolha_de_pastorais_respeita_o_alcance_da_pessoa(self):
        so_cor = self.conta("so-cor@paroquia.org", {"membros.consultar": [self.cor.pk]})
        r = self.cliente(so_cor).get("/api/pastorais/escolha/")
        self.assertStatus(r, 200)
        self.assertEqual([p["id"] for p in r.data], [self.cor.pk])
        self.assertEqual(set(r.data[0]), {"id", "nome"})
        todas = self.cliente(self.admin).get("/api/pastorais/escolha/")
        self.assertEqual({p["id"] for p in todas.data}, {self.cor.pk, self.aco.pk})

    def test_escolha_de_pastorais_negada_sem_permissao_sobre_pastorais(self):
        so_mensagens = self.conta("msg@paroquia.org", {"mensagens.consultar": None})
        self.assertProibido(self.cliente(so_mensagens).get("/api/pastorais/escolha/"))
        self.assertNaoAutenticado(self.cliente().get("/api/pastorais/escolha/"))

    def test_gestao_de_pastorais_e_funcoes_continua_exigindo_a_permissao_de_configuracoes(self):
        so_cor = self.conta("gestao@paroquia.org", {"membros.consultar": [self.cor.pk], "escalas.consultar": [self.cor.pk]})
        c = self.cliente(so_cor)
        self.assertProibido(c.get("/api/pastorais/"))
        self.assertProibido(c.get("/api/funcoes/"))
        self.assertProibido(c.get(f"/api/pastorais/{self.cor.pk}/"))

    def test_escolha_de_funcoes_exige_consultar_escala_e_filtra_pelo_alcance(self):
        FuncaoPastoral.objects.create(pastoral=self.cor, nome="Cruz")
        FuncaoPastoral.objects.create(pastoral=self.aco, nome="Missal")
        escala_cor = self.conta("escala-cor@paroquia.org", {"escalas.consultar": [self.cor.pk]})
        r = self.cliente(escala_cor).get("/api/funcoes/escolha/")
        self.assertStatus(r, 200)
        self.assertEqual([x["nome"] for x in r.data], ["Cruz"])
        sem_escala = self.conta("sem-escala@paroquia.org", {"membros.consultar": [self.cor.pk]})
        self.assertProibido(self.cliente(sem_escala).get("/api/funcoes/escolha/"))
