"""Endpoints do ciclo mensal do MVP."""

from calendar import monthrange
from collections import defaultdict
from datetime import date, datetime, timedelta

from django.db import IntegrityError, transaction
from django.db.models import Count, Exists, OuterRef, Prefetch, Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.cache import patch_cache_control
from drf_spectacular.utils import OpenApiParameter, OpenApiTypes, extend_schema, extend_schema_view, inline_serializer
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import APIException, NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .calendario_serializers import (
    CalendarioLiturgicoFiltroSerializer,
    CelebracaoLiturgicaSerializer,
    CienciaMembroSerializer,
    CienciaRespostaSerializer,
    ColetaSerializer,
    DashboardRespostaSerializer,
    DefinirFuncaoSerializer,
    DisponibilidadeRespostaSerializer,
    EscalacaoSerializer,
    EscalaMesSerializer,
    EscalaRespostaSerializer,
    FiltroSerializer,
    FuncaoPastoralSerializer,
    GeracaoRespostaSerializer,
    HorarioSerializer,
    ImportarCalendarioSerializer,
    MissaSerializer,
    SelecoesSerializer,
    UltimaHoraSerializer,
)
from .excecoes import conferir_versao
from .models import (
    CelebracaoLiturgica,
    Disponibilidade,
    Escalacao,
    EscalaMes,
    FuncaoPastoral,
    HorarioSemanal,
    Membro,
    Missa,
    ModeloMensagem,
    Pastoral,
    VagasPastoral,
)
from .permissions import PermissaoDaAcao
from .services.acessos import alcance, carregar_acessos_requisicao, exigir, filtrar, pastorais_para_escolha
from .services.calendario_liturgico import (
    ArquivoInvalido,
    importar,
    ler_ics,
    padroes_do_periodo,
    previa,
    resumo_anos,
)
from .services.escala import ALGORITMOS, gerar_previa
from .services.magic_link import TokenExpirado, TokenInvalido, ler_token, validar_token
from .services.mensagens import MENSAGENS, VARIAVEL, padrao_mensagem, renderizar
from .services.pdf import gerar_pdf
from .services.whatsapp_manual import payload_link_coleta


def erro(detail, code="estado_invalido", status=400):
    exc = APIException(detail, code=code)
    exc.status_code = status
    raise exc


def filtros(request):
    s = FiltroSerializer(data=request.query_params.dict())
    s.is_valid(raise_exception=True)
    return s.validated_data


def escopo(request):
    codigo = request.codigo_acesso
    pastoral = filtros(request).get("pastoral")
    exigir(request.user, codigo, pastoral)
    ids = alcance(request.user, codigo)
    return {pastoral} if pastoral else ids


def exigir_participacao(mes, pastoral):
    if pastoral and not mes.missas.filter(vagas__pastoral_id__in=pastoral).exists():
        raise PermissionDenied("A pastoral não participa deste mês.")


def exigir_missa_pastoral(missa, pastoral):
    if pastoral and not missa.vagas.filter(pastoral_id__in=pastoral).exists():
        raise PermissionDenied("A pastoral não participa desta missa.")


def editavel(mes):
    if mes.status_calendario != "EM_ELABORACAO":
        erro("O calendário está homologado ou encerrado.", "calendario_homologado", 409)


def montagem(mes):
    if mes.status_escala not in ("EM_MONTAGEM",):
        erro("A escala deve estar em montagem.")


def membro_ativo(pk):
    membro = Membro.objects.filter(pk=pk, ativo=True, status_aprovacao="APROVADO", data_consentimento_lgpd__isnull=False).first()
    if membro is None:
        raise NotFound("Membro inativo, não homologado ou sem o termo LGPD aceito.")
    return membro


def enfileirar(nome, *args):
    from . import tasks

    transaction.on_commit(lambda: getattr(tasks, nome).delay(*args))


@extend_schema_view(list=extend_schema(parameters=[FiltroSerializer]))
class EscalaMesViewSet(viewsets.GenericViewSet):
    queryset = EscalaMes.objects.all()
    serializer_class = EscalaMesSerializer
    permission_classes = [PermissaoDaAcao]

    def list(self, request):
        qs = self.get_queryset()
        for campo, valor in filtros(request).items():
            if campo in ("ano", "mes"):
                qs = qs.filter(**{campo: valor})
        return Response(self.get_serializer(qs, many=True).data)

    @transaction.atomic
    def create(self, request):
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                mes = s.save()
        except IntegrityError:
            erro("Já existe uma escala para este mês e ano.", "mes_existente", 409)
        return Response(self.get_serializer(mes).data, status=201)

    def mes_bloqueado(self):
        return get_object_or_404(EscalaMes.objects.select_for_update(), pk=self.kwargs["pk"])

    @extend_schema(request=None, responses=GeracaoRespostaSerializer)
    @action(detail=True, methods=["post"], url_path="gerar-missas")
    @transaction.atomic
    def gerar_missas(self, request, pk=None):
        mes = self.mes_bloqueado()
        editavel(mes)
        mantidas = []
        dias = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
        ultimo = monthrange(mes.ano, mes.mes)[1]
        # Celebração padrão de cada dia (calendário importado): define nome e cor da missa gerada.
        padroes = padroes_do_periodo(date(mes.ano, mes.mes, 1), date(mes.ano, mes.mes, ultimo) + timedelta(days=1))
        horarios_por_dia = defaultdict(list)
        for horario in HorarioSemanal.objects.select_related("comunidade").prefetch_related("vagas"):
            if horario.comunidade_id and not horario.comunidade.ativa:
                continue
            horarios_por_dia[horario.dia_semana].append(horario)
        existentes = set(mes.missas.values_list("data", "comunidade_id"))
        novas_missas, vagas_por_missa = [], []
        for dia in range(1, ultimo + 1):
            data = date(mes.ano, mes.mes, dia)
            for horario in horarios_por_dia.get((data.weekday() + 1) % 7, ()):
                instante = timezone.make_aware(datetime.combine(data, horario.hora))
                chave = (instante, horario.comunidade_id)
                if chave in existentes:
                    rotulo = f"{dias[horario.dia_semana]} {horario.hora:%H:%M}"
                    if horario.comunidade_id:
                        rotulo = f"{rotulo} {horario.comunidade.sigla}"
                    mantidas.append(rotulo)
                    continue
                existentes.add(chave)
                dia_liturgico = data + timedelta(days=1) if data.weekday() == 5 and horario.tipo_missa == "DOMINICAL" else data
                cel = padroes.get(dia_liturgico)
                novas_missas.append(
                    Missa(
                        escala_mes=mes,
                        nome=cel.nome if cel else horario.nome,
                        data=instante,
                        tipo_missa="SOLENE" if cel and cel.tipo_missa == "SOLENE" else horario.tipo_missa,
                        cor_liturgica=cel.cor_liturgica if cel else horario.cor_liturgica,
                        celebracao=cel,
                        comunidade_id=horario.comunidade_id,
                    )
                )
                vagas_por_missa.append(list(horario.vagas.all()))
        if novas_missas:
            criadas = Missa.objects.bulk_create(novas_missas)
            novas_vagas = [
                VagasPastoral(missa=missa, pastoral_id=v.pastoral_id, vagas=v.vagas)
                for missa, vagas in zip(criadas, vagas_por_missa)
                for v in vagas
            ]
            if novas_vagas:
                VagasPastoral.objects.bulk_create(novas_vagas)
        return Response({"criadas": len(novas_missas), "mantidas": mantidas})

    @extend_schema(request=None)
    @action(detail=True, methods=["post"], url_path="homologar-calendario")
    @transaction.atomic
    def homologar(self, request, pk=None):
        mes = self.mes_bloqueado()
        if not mes.missas.exists():
            erro("O mês não tem missas.", "sem_missas")
        if mes.status_calendario not in ("EM_ELABORACAO", "HOMOLOGADO"):
            erro("Calendário fora do fluxo de homologação.")
        if mes.status_calendario != "HOMOLOGADO":
            mes.status_calendario = "HOMOLOGADO"
            mes.save()
        return Response(self.get_serializer(mes).data)

    @extend_schema(
        parameters=[OpenApiParameter("pastoral", int, required=False)],
        responses={200: inline_serializer("LinksColetaResposta", {
            "escala_mes_id": serializers.IntegerField(),
            "ano": serializers.IntegerField(),
            "mes": serializers.IntegerField(),
            "fim_coleta": serializers.DateTimeField(),
            "membros": inline_serializer("LinkColetaMembro", {
                "membro_id": serializers.IntegerField(),
                "nome": serializers.CharField(),
                "pastoral_id": serializers.IntegerField(),
                "pastoral_nome": serializers.CharField(),
                "menor": serializers.BooleanField(),
                "destinatario_nome": serializers.CharField(),
                "destinatario_telefone": serializers.CharField(allow_blank=True),
                "para_responsavel": serializers.BooleanField(),
                "sem_telefone": serializers.BooleanField(),
                "link": serializers.CharField(),
                "mensagem": serializers.CharField(),
                "wa_url": serializers.CharField(allow_blank=True),
                "respondeu": serializers.BooleanField(),
            }, many=True),
        })},
    )
    @action(detail=True, methods=["get"], url_path="links-coleta")
    def links_coleta(self, request, pk=None):
        pastoral = escopo(request)
        mes = self.get_object()
        if mes.status_escala != "EM_COLETA" or not mes.fim_coleta or timezone.now() >= mes.fim_coleta:
            erro("A coleta deste mês não está aberta.", "coleta_fechada")
        membros_qs = (
            Membro.objects.filter(
                ativo=True,
                status_aprovacao="APROVADO",
                data_consentimento_lgpd__isnull=False,
                pastoral__vagas__missa__escala_mes=mes,
                pastoral__vagas__vagas__gt=0,
            )
            .select_related("pastoral", "responsavel")
            .distinct()
            .order_by("nome_completo")
        )
        membros_qs = filtrar(membros_qs, request.user, "disponibilidades.consultar", campo="pastoral_id")
        if pastoral is not None:
            membros_qs = membros_qs.filter(pastoral_id__in=pastoral)
        membros = list(membros_qs)
        respondidos = set(
            Disponibilidade.objects.filter(missa__escala_mes=mes, membro__in=membros).values_list("membro_id", flat=True)
        )
        response = Response({
            "escala_mes_id": mes.pk,
            "ano": mes.ano,
            "mes": mes.mes,
            "fim_coleta": mes.fim_coleta,
            "membros": [payload_link_coleta(m, mes, m.pk in respondidos) for m in membros],
        })
        patch_cache_control(response, no_store=True, private=True)
        return response

    @extend_schema(request=ColetaSerializer)
    @action(detail=True, methods=["post"], url_path="abrir-coleta")
    @transaction.atomic
    def abrir_coleta(self, request, pk=None):
        mes = self.mes_bloqueado()
        if mes.status_calendario != "HOMOLOGADO" or mes.status_escala != "RASCUNHO":
            erro("Exige calendário homologado e escala em rascunho.")
        s = ColetaSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        mes.inicio_coleta = timezone.now()
        mes.fim_coleta = s.validated_data["fim_coleta"]
        mes.status_escala = "EM_COLETA"
        mes.save()
        enfileirar("enviar_coleta", mes.pk)
        return Response(self.get_serializer(mes).data)

    @extend_schema(request=inline_serializer(
        "GerarPrevia", {"algoritmo": serializers.ChoiceField(choices=sorted(ALGORITMOS), required=False)}))
    @action(detail=True, methods=["post"], url_path="gerar-escala-previa")
    @transaction.atomic
    def previa(self, request, pk=None):
        """Preenche as vagas vazias. ``algoritmo``: RODIZIO (padrão, quem serviu menos) ou FIFO (quem respondeu antes)."""
        pastoral = escopo(request)
        mes = self.mes_bloqueado()
        exigir_participacao(mes, pastoral)
        algoritmo = str((request.data or {}).get("algoritmo") or "RODIZIO").upper()
        if algoritmo not in ALGORITMOS:
            erro("Algoritmo desconhecido.", "algoritmo_invalido")
        if mes.status_calendario != "HOMOLOGADO" or mes.status_escala not in ("EM_COLETA", "EM_MONTAGEM"):
            erro("Exige calendário homologado e coleta iniciada.")
        if mes.status_escala == "EM_COLETA" and (not mes.fim_coleta or timezone.now() < mes.fim_coleta):
            erro("Aguarde o fim da coleta para gerar a prévia.", "coleta_aberta")
        gerar_previa(mes, pastoral, algoritmo)
        mes.status_escala = "EM_MONTAGEM"
        mes.save()
        return Response(self.get_serializer(mes).data)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"], url_path="excluir-escala")
    @transaction.atomic
    def excluir_escala(self, request, pk=None):
        """Apaga só a escala do mês: os servidores escalados nas missas do calendário.

        Missas, disponibilidades e convocações de última hora continuam; a escala volta para
        a montagem (ou para o rascunho, se a coleta nem tinha começado).
        """
        mes = self.mes_bloqueado()
        Escalacao.objects.filter(missa__escala_mes=mes, convocacao_direta=False).delete()
        if mes.status_escala in ("AGUARDANDO_APROVACAO", "PUBLICADA"):
            mes.status_escala = "EM_MONTAGEM"
            mes.save()
        return Response(self.get_serializer(mes).data)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"], url_path="excluir-missas")
    @transaction.atomic
    def excluir_missas(self, request, pk=None):
        """Apaga todas as missas do mês e, com elas, escalas, disponibilidades e convocações.

        O mês volta ao início: calendário em elaboração e escala em rascunho.
        """
        mes = self.mes_bloqueado()
        mes.missas.all().delete()
        mes.status_calendario = "EM_ELABORACAO"
        mes.status_escala = "RASCUNHO"
        mes.inicio_coleta = None
        mes.fim_coleta = None
        mes.save()
        return Response(self.get_serializer(mes).data)

    @extend_schema(parameters=[FiltroSerializer], responses=EscalaRespostaSerializer)
    @action(detail=True, methods=["get"], url_path="escala")
    def escala(self, request, pk=None):
        pastoral = escopo(request)
        mes = self.get_object()
        exigir_participacao(mes, pastoral)
        return Response(
            EscalaRespostaSerializer({"status_escala": mes.status_escala, "missas": montar_escala(mes, pastoral, request.user)}).data
        )

    @extend_schema(request=None)
    @action(detail=True, methods=["post"], url_path="enviar-para-aprovacao")
    @transaction.atomic
    def enviar_aprovacao(self, request, pk=None):
        pastoral = escopo(request)
        mes = self.mes_bloqueado()
        exigir_participacao(mes, pastoral)
        montagem(mes)
        mes.status_escala = "AGUARDANDO_APROVACAO"
        mes.save()
        return Response(self.get_serializer(mes).data)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"], url_path="publicar")
    @transaction.atomic
    def publicar(self, request, pk=None):
        mes = self.mes_bloqueado()
        # Pároco e Admin também montam a escala: publicam direto da montagem ou depois do
        # envio do Coordenador. O Coordenador nunca publica (exigir_global acima).
        if mes.status_escala not in ("EM_MONTAGEM", "AGUARDANDO_APROVACAO"):
            erro("A escala precisa estar em montagem para ser publicada.")
        mes.status_escala = "PUBLICADA"
        mes.save()
        enfileirar("enviar_pdfs", mes.pk)
        return Response(self.get_serializer(mes).data)

    @extend_schema(parameters=[FiltroSerializer], responses={(200, "application/pdf"): OpenApiTypes.BINARY})
    @action(detail=True, methods=["get"], url_path="pdf")
    def pdf(self, request, pk=None):
        pastoral = escopo(request)
        comunidade_id = filtros(request).get("comunidade")
        mes = self.get_object()
        exigir_participacao(mes, pastoral)
        response = HttpResponse(gerar_pdf(mes, pastoral, comunidade_id=comunidade_id), content_type="application/pdf")
        response["Content-Disposition"] = f'attachment; filename="escala-{mes.ano}-{mes.mes:02d}.pdf"'
        return response


def montar_escala(mes, pastoral, usuario=None):
    """Escala do mês com número fixo de consultas (antes eram ~6 por missa)."""
    missas = list(
        mes.missas.select_related("comunidade").prefetch_related(
            Prefetch("vagas", queryset=VagasPastoral.objects.select_related("pastoral").order_by("pk")),
        )
    )
    ids = [m.pk for m in missas]
    escalados, disponiveis = defaultdict(set), defaultdict(set)
    ultima_hora, funcoes = set(), {}
    for missa_id, membro_id, direta, funcao_id, funcao in Escalacao.objects.filter(missa_id__in=ids).values_list(
        "missa_id", "membro_id", "convocacao_direta", "funcao_id", "funcao__nome"
    ):
        escalados[missa_id].add(membro_id)
        funcoes[(missa_id, membro_id)] = (funcao_id, funcao)
        if direta:
            ultima_hora.add(missa_id)
    # Na missa de última hora, a resposta do membro ao link é a ciência da convocação.
    respostas = {}
    for missa_id, membro_id, data in Disponibilidade.objects.filter(missa_id__in=ids).values_list("missa_id", "membro_id", "data_resposta"):
        disponiveis[missa_id].add(membro_id)
        respostas[(missa_id, membro_id)] = data
    aptos = Membro.objects.filter(ativo=True, status_aprovacao="APROVADO", data_consentimento_lgpd__isnull=False)
    if pastoral:
        aptos = aptos.filter(pastoral_id__in=pastoral)
    por_pastoral = defaultdict(list)
    for pk, nome, pastoral_id in aptos.order_by("nome_completo").values_list("pk", "nome_completo", "pastoral_id"):
        por_pastoral[pastoral_id].append((pk, nome, pastoral_id))

    resultado = []
    for missa in missas:
        todas = list(missa.vagas.all())
        vagas = [v for v in todas if not pastoral or v.pastoral_id in pastoral]
        if pastoral and not vagas:
            continue
        pastorais_da_missa = {v.pastoral_id for v in todas}
        membros = sorted(
            (m for p in pastorais_da_missa for m in por_pastoral.get(p, [])),
            key=lambda m: (m[1], m[0]),
        )
        item = {
            "id": missa.pk,
            "nome": missa.nome,
            "data": missa.data,
            "tipo_missa": missa.tipo_missa,
            "comunidade_id": missa.comunidade_id,
            "comunidade_nome": missa.comunidade.nome if missa.comunidade_id else None,
            "comunidade_sigla": missa.comunidade.sigla if missa.comunidade_id else None,
            "vagas": [{"pastoral_id": v.pastoral_id, "pastoral_nome": v.pastoral.nome, "vagas": v.vagas} for v in vagas],
            "ultima_hora": missa.pk in ultima_hora,
            "escalados": [],
            "disponiveis": [],
            "outros": [],
        }
        for pk, nome, pastoral_do_membro in membros:
            grupo = "escalados" if pk in escalados[missa.pk] else "disponiveis" if pk in disponiveis[missa.pk] else "outros"
            if usuario is not None:
                if grupo == "disponiveis" and not usuario.pode("disponibilidades.consultar", pastoral_do_membro):
                    continue
                if grupo == "outros" and not usuario.pode("escalas.adicionar", pastoral_do_membro):
                    continue
            membro = {"membro_id": pk, "nome": nome, "pastoral_id": pastoral_do_membro}
            if grupo == "escalados":
                membro["funcao_id"], membro["funcao"] = funcoes.get((missa.pk, pk), (None, None))
                if missa.pk in ultima_hora and (usuario is None or usuario.pode("convocacoes.consultar_ciencias", pastoral_do_membro)):
                    membro["confirmado_em"] = respostas.get((missa.pk, pk))
            item[grupo].append(membro)
        resultado.append(item)
    return resultado


class HorarioViewSet(viewsets.ModelViewSet):
    permission_classes = [PermissaoDaAcao]
    queryset = HorarioSemanal.objects.select_related("comunidade").all()
    serializer_class = HorarioSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)


class MissaViewSet(viewsets.GenericViewSet):
    permission_classes = [PermissaoDaAcao]
    queryset = Missa.objects.select_related("comunidade").annotate(
        ultima_hora=Exists(Escalacao.objects.filter(missa=OuterRef("pk"), convocacao_direta=True)),
    )
    serializer_class = MissaSerializer

    @extend_schema(parameters=[FiltroSerializer])
    def list(self, request):
        qs = self.get_queryset()
        f = filtros(request)
        if "escala_mes" in f:
            qs = qs.filter(escala_mes_id=f["escala_mes"])
        if "pastoral" in f:
            qs = qs.filter(vagas__pastoral_id=f["pastoral"])
        if "comunidade" in f:
            qs = qs.filter(comunidade_id=f["comunidade"])
        return Response(self.get_serializer(qs, many=True).data)

    @transaction.atomic
    def create(self, request):
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        mes = EscalaMes.objects.select_for_update().get(pk=s.validated_data["escala_mes"].pk)
        editavel(mes)
        missa = s.save()
        return Response(self.get_serializer(missa).data, status=201)

    @transaction.atomic
    def partial_update(self, request, pk=None):
        missa = self.get_object()
        mes = EscalaMes.objects.select_for_update().get(pk=missa.escala_mes_id)
        editavel(mes)
        s = self.get_serializer(missa, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        destino = s.validated_data.get("escala_mes", mes)
        if destino.pk != mes.pk:
            erro("Não é permitido transferir uma missa para outro mês.", "mes_invalido")
        return Response(self.get_serializer(s.save()).data)

    @transaction.atomic
    def destroy(self, request, pk=None):
        missa = self.get_object()
        # Excluir uma missa vale mesmo com o calendário homologado (cancelamento de última hora):
        # a trava serializa com as outras ações do mês, e escalas e disponibilidades saem junto.
        EscalaMes.objects.select_for_update().get(pk=missa.escala_mes_id)
        missa.delete()
        return Response(status=204)

    @extend_schema(request=EscalacaoSerializer, responses={201: None})
    @action(detail=True, methods=["post"], url_path="escalacoes")
    @transaction.atomic
    def escalar(self, request, pk=None):
        pastoral = escopo(request)
        missa = self.get_object()
        exigir_missa_pastoral(missa, pastoral)
        mes = EscalaMes.objects.select_for_update().get(pk=missa.escala_mes_id)
        montagem(mes)
        s = EscalacaoSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        membro = membro_ativo(s.validated_data["membro_id"])
        if pastoral and membro.pastoral_id not in pastoral:
            raise PermissionDenied("Membro fora da sua pastoral.")
        if not missa.vagas.filter(pastoral=membro.pastoral, vagas__gt=0).exists():
            erro("A pastoral não participa desta missa.")
        Escalacao.objects.get_or_create(missa=missa, membro=membro)
        return Response(status=201)

    @extend_schema(responses={204: None})
    @action(detail=True, methods=["delete"], url_path=r"escalacoes/(?P<membro_id>\d+)")
    @transaction.atomic
    def remover(self, request, pk=None, membro_id=None):
        pastoral = escopo(request)
        missa = self.get_object()
        exigir_missa_pastoral(missa, pastoral)
        montagem(EscalaMes.objects.select_for_update().get(pk=missa.escala_mes_id))
        membro = get_object_or_404(Membro, pk=membro_id)
        if pastoral and membro.pastoral_id not in pastoral:
            raise PermissionDenied("Membro fora da sua pastoral.")
        get_object_or_404(Escalacao, missa=missa, membro=membro).delete()
        return Response(status=204)

    @extend_schema(request=DefinirFuncaoSerializer, responses={204: None})
    @action(detail=True, methods=["patch"], url_path=r"escalacoes/(?P<membro_id>\d+)/funcao")
    @transaction.atomic
    def definir_funcao(self, request, pk=None, membro_id=None):
        """Pároco, Admin ou Coordenador (da pastoral do servidor) define a função dele nesta missa."""
        pastoral = escopo(request)
        missa = self.get_object()
        escalacao = get_object_or_404(Escalacao.objects.select_related("membro"), missa=missa, membro_id=membro_id)
        if pastoral and escalacao.membro.pastoral_id not in pastoral:
            raise PermissionDenied("Membro fora da sua pastoral.")
        if EscalaMes.objects.select_for_update().get(pk=missa.escala_mes_id).status_escala == "PUBLICADA":
            # Publicada: os servidores já receberam a convocação. Para mudar, exclua a escala e gere outra.
            erro("A escala já foi publicada: exclua a escala para alterar as funções.", "escala_publicada")
        s = DefinirFuncaoSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        funcao = None
        if s.validated_data["funcao_id"] is not None:
            funcao = FuncaoPastoral.objects.filter(
                pk=s.validated_data["funcao_id"], pastoral_id=escalacao.membro.pastoral_id, ativa=True
            ).first()
            if funcao is None:
                erro("Função não pertence à pastoral do servidor.", "funcao_invalida")
            if not funcao.vale_para(missa.tipo_missa):
                erro("Essa função não é usada nessa categoria de missa.", "funcao_invalida")
        escalacao.funcao = funcao
        escalacao.save(update_fields=["funcao", "data_atualizacao"])
        return Response(status=204)

    @extend_schema(request=UltimaHoraSerializer, responses={201: MissaSerializer})
    @action(detail=False, methods=["post"], url_path="ultima-hora")
    @transaction.atomic
    def ultima_hora(self, request):
        s = UltimaHoraSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        mes = EscalaMes.objects.select_for_update().get(pk=s.validated_data["escala_mes"].pk)
        if mes.status_calendario != "HOMOLOGADO":
            erro("Homologue o calendário antes de convocar.")
        ids = s.validated_data.pop("membros")
        funcoes = s.validated_data.pop("funcoes", None) or {}
        membros = [membro_ativo(pk) for pk in set(ids)]
        missa = s.save()
        for membro in membros:
            if not missa.vagas.filter(pastoral=membro.pastoral, vagas__gt=0).exists():
                erro("Todos os convocados devem pertencer às pastorais com vagas.")
            funcao = None
            if membro.pk in funcoes:
                funcao = FuncaoPastoral.objects.filter(
                    pk=funcoes[membro.pk], pastoral_id=membro.pastoral_id, ativa=True).first()
                if funcao is None:
                    erro("Função não pertence à pastoral do servidor.", "funcao_invalida")
                if not funcao.vale_para(missa.tipo_missa):
                    erro("Essa função não é usada nessa categoria de missa.", "funcao_invalida")
            escalacao = Escalacao.objects.create(
                missa=missa, membro=membro, convocacao_direta=True, funcao=funcao)
            enfileirar("enviar_ciencia", escalacao.pk)
        missa.ultima_hora = True
        return Response(MissaSerializer(missa).data, status=201)

    @extend_schema(responses=CienciaMembroSerializer(many=True))
    @action(detail=True, methods=["get"], url_path="ciencias")
    def ciencias(self, request, pk=None):
        missa = self.get_object()
        pastoral = escopo(request)
        escalacoes = missa.escalacoes.select_related("membro", "funcao")
        if pastoral is not None:
            escalacoes = escalacoes.filter(membro__pastoral_id__in=pastoral)
        respostas = dict(missa.disponibilidades.values_list("membro_id", "data_resposta"))
        return Response(
            CienciaMembroSerializer(
                [
                    {"membro_id": e.membro_id, "nome": e.membro.nome_completo, "confirmado_em": respostas.get(e.membro_id),
                     "funcao": e.funcao.nome if e.funcao else None}
                    for e in escalacoes
                ],
                many=True,
            ).data
        )


@extend_schema_view(
    get=extend_schema(responses=DisponibilidadeRespostaSerializer),
    put=extend_schema(request=SelecoesSerializer, responses=DisponibilidadeRespostaSerializer),
)
class DisponibilidadePublicaView(APIView):
    throttle_scope = "publico"
    permission_classes = [AllowAny]
    authentication_classes = []

    def contexto(self, token):
        try:
            membro_id, mes_id = validar_token(token)
        except TokenInvalido:
            erro("Link inválido.", "link_invalido", 404)
        except TokenExpirado:
            erro("Prazo encerrado.", "prazo_encerrado", 410)
        membro = Membro.objects.filter(pk=membro_id, ativo=True, status_aprovacao="APROVADO", data_consentimento_lgpd__isnull=False).first()
        if not membro:
            erro("Link inválido.", "link_invalido", 404)
        mes = EscalaMes.objects.select_for_update().get(pk=mes_id)
        if mes.status_escala != "EM_COLETA" or timezone.now() >= mes.fim_coleta:
            erro("Prazo encerrado.", "prazo_encerrado", 410)
        missas = mes.missas.select_related("comunidade").filter(vagas__pastoral_id=membro.pastoral_id, vagas__vagas__gt=0)
        # Convocação direta não participa da coleta; durante EM_COLETA não existe prévia.
        missas = missas.filter(escalacoes__isnull=True)
        return membro, mes, missas

    def resposta(self, membro, mes, missas):
        return Response(
            DisponibilidadeRespostaSerializer(
                {
                    "membro_nome": membro.nome_completo,
                    "pastoral_nome": membro.pastoral.nome,
                    "mes": mes.mes,
                    "ano": mes.ano,
                    "fim_coleta": mes.fim_coleta,
                    "missas": [
                        {
                            "id": m.pk,
                            "nome": m.nome,
                            "data": m.data,
                            "tipo_missa": m.tipo_missa,
                            "comunidade_id": m.comunidade_id,
                            "comunidade_nome": m.comunidade.nome if m.comunidade_id else None,
                            "comunidade_sigla": m.comunidade.sigla if m.comunidade_id else None,
                        }
                        for m in missas
                    ],
                    "selecionadas": list(
                        Disponibilidade.objects.filter(membro=membro, missa__in=missas).values_list("missa_id", flat=True)
                    ),
                }
            ).data
        )

    @transaction.atomic
    def get(self, request, token):
        return self.resposta(*self.contexto(token))

    @transaction.atomic
    def put(self, request, token):
        membro, mes, missas = self.contexto(token)
        s = SelecoesSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        ids = set(s.validated_data["missas"])
        if not ids <= set(missas.values_list("pk", flat=True)):
            erro("Seleção fora das missas permitidas.", "missas_invalidas")
        atuais = set(Disponibilidade.objects.filter(membro=membro, missa__in=missas).values_list("missa_id", flat=True))
        mudou = atuais != ids
        Disponibilidade.objects.filter(membro=membro, missa__in=missas).exclude(missa_id__in=ids).delete()
        for pk in ids:
            d, criada = Disponibilidade.objects.get_or_create(membro=membro, missa_id=pk)
            if mudou and not criada:
                d.data_resposta = timezone.now()
                d.save()
        return self.resposta(membro, mes, missas)


@extend_schema_view(
    get=extend_schema(responses=CienciaRespostaSerializer), post=extend_schema(request=None, responses=CienciaRespostaSerializer)
)
class CienciaPublicaView(APIView):
    throttle_scope = "publico"
    permission_classes = [AllowAny]
    authentication_classes = []

    def contexto(self, token):
        try:
            dados = ler_token(token, "ciencia")
            e = (
                Escalacao.objects.select_related("membro", "missa", "missa__comunidade")
                .filter(
                    pk=dados["escalacao"],
                    membro_id=dados["membro"],
                    missa_id=dados["missa"],
                    membro__ativo=True,
                    membro__status_aprovacao="APROVADO",
                    membro__data_consentimento_lgpd__isnull=False,
                )
                .first()
            )
        except (TokenInvalido, KeyError, TypeError, ValueError):
            e = None
        if not e:
            erro("Link inválido.", "link_invalido", 404)
        if timezone.now() >= e.missa.data:
            erro("Prazo encerrado.", "prazo_encerrado", 410)
        return e

    def resposta(self, e):
        d = Disponibilidade.objects.filter(membro=e.membro, missa=e.missa).first()
        return Response(
            CienciaRespostaSerializer(
                {
                    "membro_nome": e.membro.nome_completo,
                    "missa": {
                        "nome": e.missa.nome,
                        "data": e.missa.data,
                        "comunidade_id": e.missa.comunidade_id,
                        "comunidade_nome": e.missa.comunidade.nome if e.missa.comunidade_id else None,
                        "comunidade_sigla": e.missa.comunidade.sigla if e.missa.comunidade_id else None,
                    },
                    "confirmado_em": d.data_resposta if d else None,
                }
            ).data
        )

    def get(self, request, token):
        return self.resposta(self.contexto(token))

    @transaction.atomic
    def post(self, request, token):
        e = self.contexto(token)
        Disponibilidade.objects.get_or_create(membro=e.membro, missa=e.missa)
        return self.resposta(e)


class DashboardView(APIView):
    permission_classes = [PermissaoDaAcao]

    @extend_schema(parameters=[FiltroSerializer], responses=DashboardRespostaSerializer)
    def get(self, request):
        pastoral = escopo(request)
        f = filtros(request)
        agora = timezone.localdate()
        mes = EscalaMes.objects.filter(ano=f.get("ano", agora.year), mes=f.get("mes", agora.month)).first()
        pastorais = Pastoral.objects.all()
        if pastoral:
            pastorais = pastorais.filter(pk__in=pastoral)
        contagens = pastorais.annotate(total=Count("membros", filter=Q(membros__ativo=True, membros__status_aprovacao="APROVADO")))
        missas = montar_escala(mes, pastoral) if mes else []
        respostas = Disponibilidade.objects.filter(missa__escala_mes=mes)
        convocados = Membro.objects.filter(
            ativo=True,
            status_aprovacao="APROVADO",
            data_consentimento_lgpd__isnull=False,
            pastoral__vagas__missa__escala_mes=mes,
            pastoral__vagas__vagas__gt=0,
        )
        if pastoral:
            respostas = respostas.filter(membro__pastoral_id__in=pastoral)
            convocados = convocados.filter(pastoral_id__in=pastoral)
        # Escalados por (missa, pastoral) numa consulta só.
        preenchidas = (
            {
                (r["missa_id"], r["membro__pastoral_id"]): r["n"]
                for r in Escalacao.objects.filter(missa__escala_mes=mes).values("missa_id", "membro__pastoral_id").annotate(n=Count("pk"))
            }
            if mes
            else {}
        )
        abertas = sum(
            1 for missa in missas if any(preenchidas.get((missa["id"], v["pastoral_id"]), 0) < v["vagas"] for v in missa["vagas"])
        )
        return Response(
            {
                "membros_por_pastoral": [{"pastoral_id": p.pk, "pastoral_nome": p.nome, "total": p.total} for p in contagens],
                "status_escala": mes.status_escala if mes else None,
                "status_calendario": mes.status_calendario if mes else None,
                "disponibilidades_respondidas": respostas.values("membro_id").distinct().count(),
                "total_convocados": convocados.distinct().count(),
                "missas_com_vagas_abertas": abertas,
            }
        )


class PastoraisEscolhaView(APIView):
    @extend_schema(responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        carregar_acessos_requisicao(request.user)
        ids = pastorais_para_escolha(request.user)
        if ids is not None and not ids:
            raise PermissionDenied("Você não possui permissão para esta ação.")
        pastorais = Pastoral.objects.order_by("nome")
        if ids is not None:
            pastorais = pastorais.filter(pk__in=ids)
        return Response([{"id": p.pk, "nome": p.nome} for p in pastorais])


class FuncoesEscolhaView(APIView):
    permission_classes = [PermissaoDaAcao]

    @extend_schema(responses={200: FuncaoPastoralSerializer(many=True)})
    def get(self, request):
        funcoes = filtrar(
            FuncaoPastoral.objects.select_related("pastoral").filter(ativa=True),
            request.user,
            request.codigo_acesso,
            campo="pastoral_id",
        ).annotate(total_escalacoes=Count("escalacoes")).order_by("pastoral__nome", "nome")
        return Response(FuncaoPastoralSerializer(funcoes, many=True).data)


class FuncaoPastoralViewSet(viewsets.ModelViewSet):
    """Funções por pastoral: todos os perfis administrativos consultam; só o Administrador cadastra."""

    queryset = FuncaoPastoral.objects.select_related("pastoral")
    serializer_class = FuncaoPastoralSerializer
    permission_classes = [PermissaoDaAcao]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]
    pagination_class = None

    def get_queryset(self):
        # Funções excluídas que já estavam em escalas ficam arquivadas: fora das listas e da edição.
        qs = (
            filtrar(super().get_queryset().filter(ativa=True), self.request.user, self.request.codigo_acesso)
            .annotate(total_escalacoes=Count("escalacoes"))
            .order_by("pastoral__nome", "nome")
        )
        pastoral = self.request.query_params.get("pastoral")
        if pastoral:
            if not pastoral.isdigit():
                raise ValidationError("Pastoral inválida.")
            exigir(self.request.user, self.request.codigo_acesso, int(pastoral))
            qs = qs.filter(pastoral_id=int(pastoral))
        return qs

    def perform_create(self, serializer):
        exigir(self.request.user, "funcoes.cadastrar", serializer.validated_data["pastoral"].pk)
        serializer.save()

    def perform_update(self, serializer):
        exigir(self.request.user, "funcoes.editar", serializer.instance.pastoral_id)
        conferir_versao(self.request.data, serializer.instance)
        serializer.save()

    @extend_schema(responses={204: None})
    def destroy(self, request, *args, **kwargs):
        """Apaga a função; se ela já foi usada em escalas, só arquiva para preservar o histórico."""
        funcao = self.get_object()
        if funcao.escalacoes.exists():
            funcao.ativa = False
            funcao.save(update_fields=["ativa", "data_atualizacao"])
        else:
            funcao.delete()
        return Response(status=204)


EXEMPLO_MENSAGEM = {
    "nome": "Ana Souza",
    "mes": "dezembro de 2026",
    "prazo": "28/11 às 23:59",
    "missa": "Missa Dominical",
    "data": "07/12",
    "hora": "19:00",
    "funcao": "Turíbulo",
    "link": "https://paroquiaemrede.com.br/x/abc123",
}


def _mensagem(chave):
    info = MENSAGENS[chave]
    padrao = padrao_mensagem(chave)
    salvo = ModeloMensagem.objects.filter(chave=chave).values_list("texto", flat=True).first()
    return {
        "chave": chave,
        "titulo": info["titulo"],
        "descricao": info["descricao"],
        "variaveis": [{"nome": k, "descricao": v} for k, v in info["variaveis"].items()],
        "padrao": padrao,
        "texto": salvo or padrao,
        "alterada": bool(salvo),
        "exemplo": renderizar(chave, **EXEMPLO_MENSAGEM),
    }


class MensagensView(APIView):
    """GET /api/mensagens/: modelos das mensagens de WhatsApp (só Administrador)."""

    permission_classes = [PermissaoDaAcao]

    @extend_schema(responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        return Response([_mensagem(chave) for chave in MENSAGENS])


class MensagemView(APIView):
    """PUT /api/mensagens/<chave>/ {texto}: altera; DELETE: volta ao texto padrão."""

    permission_classes = [PermissaoDaAcao]

    def _validar(self, request, chave):
        if chave not in MENSAGENS:
            raise NotFound("Mensagem não encontrada.")

    @extend_schema(request=OpenApiTypes.OBJECT, responses={200: OpenApiTypes.OBJECT})
    def put(self, request, chave):
        self._validar(request, chave)
        texto = str((request.data or {}).get("texto", "")).strip()
        if not texto:
            erro("Escreva o texto da mensagem.", "texto_vazio")
        if len(texto) > 1000:
            erro("A mensagem pode ter no máximo 1000 caracteres.", "texto_longo")
        padrao = padrao_mensagem(chave)
        if "{link}" in padrao and "{link}" not in texto:
            erro("Mantenha {link} no texto: sem ele a pessoa não consegue responder.", "sem_link")
        desconhecidas = sorted({v for v in VARIAVEL.findall(texto)} - set(MENSAGENS[chave]["variaveis"]))
        if desconhecidas:
            erro("Variável desconhecida: " + ", ".join("{" + v + "}" for v in desconhecidas) + ".", "variavel_desconhecida")
        if texto == padrao:
            ModeloMensagem.objects.filter(chave=chave).delete()
        else:
            ModeloMensagem.objects.update_or_create(chave=chave, defaults={"texto": texto})
        return Response(_mensagem(chave))

    @extend_schema(responses={200: OpenApiTypes.OBJECT})
    def delete(self, request, chave):
        self._validar(request, chave)
        ModeloMensagem.objects.filter(chave=chave).delete()
        return Response(_mensagem(chave))


class CalendarioLiturgicoView(APIView):
    """GET /api/calendario-liturgico/?ano=&mes=: celebrações do período (Pároco e Administrador)."""

    permission_classes = [PermissaoDaAcao]

    @extend_schema(parameters=[CalendarioLiturgicoFiltroSerializer], responses=CelebracaoLiturgicaSerializer(many=True))
    def get(self, request):
        f = CalendarioLiturgicoFiltroSerializer(data=request.query_params.dict())
        f.is_valid(raise_exception=True)
        qs = CelebracaoLiturgica.objects.filter(data__year=f.validated_data["ano"])
        if "mes" in f.validated_data:
            qs = qs.filter(data__month=f.validated_data["mes"])
        return Response(CelebracaoLiturgicaSerializer(qs, many=True).data)


class CalendarioLiturgicoAnosView(APIView):
    """GET /api/calendario-liturgico/anos/: anos importados (só Administrador)."""

    permission_classes = [PermissaoDaAcao]

    @extend_schema(responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        return Response(resumo_anos())


class ImportarCalendarioView(APIView):
    permission_classes = [PermissaoDaAcao]
    """POST /api/calendario-liturgico/importar/ (multipart: arquivo, confirmar).

    Sem ``confirmar`` devolve só a prévia; com ``confirmar=true`` substitui as celebrações do ano,
    mantendo as que já estão em missas. Só o Administrador.
    """

    permission_classes = [PermissaoDaAcao]

    @extend_schema(request={"multipart/form-data": ImportarCalendarioSerializer}, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        s = ImportarCalendarioSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        try:
            relatorio = {}
            itens = ler_ics(s.validated_data["arquivo"].read(), relatorio)
        except ArquivoInvalido as exc:
            erro(str(exc), "arquivo_invalido")
        if not s.validated_data["confirmar"]:
            return Response(previa(itens, relatorio))
        return Response(importar(itens))
