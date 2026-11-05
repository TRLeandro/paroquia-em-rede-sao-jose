"""Importação do calendário litúrgico (.ics do GCatholic) e escolha da celebração padrão do dia."""
import re
from collections import Counter, defaultdict
from datetime import date

from django.db import connection, transaction
from django.db.models import Count, Max

from ..models import CelebracaoLiturgica, CorLiturgica, TipoMissa

TAMANHO_MAXIMO = 2 * 1024 * 1024  # 2 MB: o ano inteiro tem cerca de 500 KB

# Cor pelo símbolo que o GCatholic põe no início do SUMMARY.
COR_POR_SIMBOLO = {
    "\U0001F7E2": CorLiturgica.VERDE,
    "\u26AA": CorLiturgica.BRANCO,
    "\U0001F534": CorLiturgica.VERMELHO,
    "\U0001F7E3": CorLiturgica.ROXO,
}
# Gaudete e Laetare vêm como roxo no arquivo; a paróquia usa rosa.
ROSA = re.compile(r"^Domingo (III do Advento|IV da Quaresma)\b", re.IGNORECASE)
SUMARIO = re.compile(r"^(\S+)\s*(?:\[(\w)\*?\])?\s*(.*)$")
INICIO = re.compile(r"^DTSTART;VALUE=DATE:(\d{4})(\d{2})(\d{2})$", re.MULTILINE)
RESUMO = re.compile(r"^SUMMARY:(.*)$", re.MULTILINE)


class ArquivoInvalido(Exception):
    """O arquivo não é um calendário litúrgico .ics reconhecido."""


def _domingo(nome):
    return nome.lower().startswith("domingo")


def peso(grau, nome):
    """Precedência para a celebração padrão: S > F > domingo > M > dia comum > m."""
    if grau == "S":
        return 5
    if grau == "F":
        return 4
    if _domingo(nome):
        return 3.5
    if grau == "M":
        return 3
    if grau == "m":
        return 0
    return 1


def ler_ics(conteudo: bytes, relatorio=None):
    """Lê o .ics e devolve as celebrações (data, nome, cor, grau, tipo). Levanta ArquivoInvalido."""
    if len(conteudo) > TAMANHO_MAXIMO:
        raise ArquivoInvalido("O arquivo passa de 2 MB.")
    try:
        texto = conteudo.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise ArquivoInvalido("O arquivo precisa estar em UTF-8.") from exc
    # Desfaz as linhas dobradas do iCalendar (continuação começa com espaço ou tab).
    texto = re.sub(r"\r?\n[ \t]", "", texto.replace("\r\n", "\n"))
    if "BEGIN:VCALENDAR" not in texto:
        raise ArquivoInvalido("Envie o calendário litúrgico em formato .ics.")

    itens = []
    vistos = set()
    eventos = re.findall(r"BEGIN:VEVENT\n(.*?)\nEND:VEVENT", texto, re.DOTALL)
    for evento in eventos:
        inicio, resumo = INICIO.search(evento), RESUMO.search(evento)
        if not inicio or not resumo:
            continue
        m = SUMARIO.match(resumo.group(1).replace("\\,", ",").replace("\\;", ";").strip())
        cor = m and COR_POR_SIMBOLO.get(m.group(1).replace("\ufe0f", "").replace("\ufe0e", ""))
        nome = m and m.group(3).strip()
        if not cor or not nome:
            continue
        try:
            dia = date(*map(int, inicio.groups()))
        except ValueError:
            continue
        grau = m.group(2) or ""
        if grau not in ("S", "F", "M", "m"):
            grau = ""
        chave = (dia, nome[:200])
        if chave in vistos:
            continue
        vistos.add(chave)
        itens.append({
            "data": dia,
            "nome": nome[:200],
            "cor_liturgica": CorLiturgica.ROSA if ROSA.match(nome) else cor,
            "grau": grau,
            "tipo_missa": TipoMissa.SOLENE if grau == "S" else TipoMissa.DOMINICAL if dia.weekday() == 6 else TipoMissa.COMUM,
        })
    if relatorio is not None:
        relatorio.update(eventos=len(eventos), ignorados=len(eventos) - len(itens))
    if not itens:
        raise ArquivoInvalido("Nenhuma celebração encontrada no arquivo.")
    anos = {i["data"].year for i in itens}
    if len(anos) > 1:
        raise ArquivoInvalido("O arquivo deve ter o calendário de um único ano.")
    return itens


def previa(itens, relatorio=None):
    ano = itens[0]["data"].year
    por_dia = Counter(i["data"] for i in itens)
    existentes = CelebracaoLiturgica.objects.filter(data__year=ano)
    cores = {c: 0 for c in CorLiturgica.values}
    for i in itens:
        cores[i["cor_liturgica"]] += 1
    return {
        "ano": ano,
        "eventos": (relatorio or {}).get("eventos", len(itens)),
        "ignorados": (relatorio or {}).get("ignorados", 0),
        "dias": len(por_dia),
        "celebracoes": len(itens),
        "dias_com_opcoes": sum(1 for n in por_dia.values() if n > 1),
        "cores": cores,
        "ja_existe": existentes.exists(),
        "mantidas": existentes.filter(missas__isnull=False).distinct().count(),
    }


def _marcar_padrao(ano, candidatas):
    por_dia = defaultdict(list)
    for c in CelebracaoLiturgica.objects.filter(data__year=ano, pk__in=candidatas):
        por_dia[c.data].append(c)
    padroes = []
    for lista in por_dia.values():
        escolhida = max(lista, key=lambda c: peso(c.grau, c.nome))
        padroes.append(escolhida.pk)
    CelebracaoLiturgica.objects.filter(data__year=ano).exclude(pk__in=padroes).update(padrao=False)
    CelebracaoLiturgica.objects.filter(pk__in=padroes).update(padrao=True)


@transaction.atomic
def importar(itens):
    """Substitui as celebrações do ano, mantendo as que já estão em alguma missa. As missas não mudam."""
    ano = itens[0]["data"].year
    # O bloqueio existe mesmo na primeira importação, quando ainda não há linhas no ano.
    with connection.cursor() as cursor:
        cursor.execute("SELECT pg_advisory_xact_lock(%s, %s)", [20261105, ano])
    do_ano = CelebracaoLiturgica.objects.filter(data__year=ano)
    list(do_ano.select_for_update())  # trava as celebrações do ano contra importações simultâneas
    usadas = {(c.data, c.nome): c for c in do_ano.filter(missas__isnull=False).distinct()}
    do_ano.filter(missas__isnull=True).delete()
    novas = []
    candidatas = []
    for i in itens:
        mantida = usadas.get((i["data"], i["nome"]))
        if mantida:
            mantida.cor_liturgica, mantida.grau, mantida.tipo_missa = i["cor_liturgica"], i["grau"], i["tipo_missa"]
            mantida.save(update_fields=["cor_liturgica", "grau", "tipo_missa", "data_atualizacao", "version"])
            candidatas.append(mantida.pk)
        else:
            novas.append(CelebracaoLiturgica(**i))
    CelebracaoLiturgica.objects.bulk_create(novas)
    candidatas.extend(c.pk for c in novas)
    _marcar_padrao(ano, candidatas)
    return resumo_anos(ano)[0]


def resumo_anos(ano=None):
    qs = CelebracaoLiturgica.objects.all()
    if ano:
        qs = qs.filter(data__year=ano)
    por_dia = defaultdict(int)
    for linha in qs.values("data").annotate(n=Count("id")):
        por_dia[linha["data"]] = linha["n"]
    anos = defaultdict(lambda: {"dias": 0, "celebracoes": 0, "dias_com_opcoes": 0, "importado_em": None})
    for dia, n in por_dia.items():
        a = anos[dia.year]
        a["dias"] += 1
        a["celebracoes"] += n
        a["dias_com_opcoes"] += n > 1
    for linha in qs.values("data__year").annotate(ultima=Max("data_cadastro")):
        anos[linha["data__year"]]["importado_em"] = linha["ultima"]
    return [{"ano": ano_, **dados} for ano_, dados in sorted(anos.items())]


def padroes_do_periodo(inicio, fim):
    """Celebração padrão de cada dia do período, para gerar as missas."""
    return {c.data: c for c in CelebracaoLiturgica.objects.filter(data__range=(inicio, fim), padrao=True)}
