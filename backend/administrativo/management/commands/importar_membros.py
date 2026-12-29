"""Importa membros em lote a partir de um CSV local, sem gravar data de nascimento fictícia.

Uso:
  python manage.py importar_membros <arquivo.csv> --pastoral "Coroinhas" --simular
  python manage.py importar_membros <arquivo.csv> --pastoral "Coroinhas"
  python manage.py importar_membros <arquivo.csv> --pastoral "Coroinhas" --pendente
"""

import csv
import re
import unicodedata
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from administrativo.models import Membro, Pastoral, StatusAprovacao

_PADRAO_TELEFONE = re.compile(r"(?:\+?55\s*)?(?:\(?\d{2}\)?[\s.-]*)?\d{4,5}[\s.-]*\d{4}")
_COLUNAS_NOME = {"nome", "nome_completo"}
_COLUNAS_TELEFONE = {"telefone", "numero", "celular"}


def _normalizar_espacos(valor):
    return re.sub(r"\s+", " ", valor or "").strip()


def _normalizar_chave(valor):
    texto = unicodedata.normalize("NFKD", _normalizar_espacos(valor))
    sem_acentos = "".join(c for c in texto if not unicodedata.combining(c))
    return sem_acentos.casefold().replace(" ", "_")


def extrair_telefone(valor):
    """Extrai o primeiro telefone brasileiro válido do texto.

    Retorna ``(digitos, aviso)``, onde ``aviso`` é ``None``, ``"multiplos_numeros"``
    ou ``"sem_telefone"``.
    """
    texto = _normalizar_espacos(valor)
    if not texto:
        return "", "sem_telefone"

    candidatos = []
    for match in _PADRAO_TELEFONE.findall(texto):
        digitos = re.sub(r"\D", "", match)
        if 10 <= len(digitos) <= 13:
            candidatos.append(digitos)

    if not candidatos:
        return "", "sem_telefone"
    if len(candidatos) > 1:
        return candidatos[0][:20], "multiplos_numeros"
    return candidatos[0][:20], None


def _detectar_delimitador(amostra):
    for linha in amostra.splitlines():
        if linha.strip():
            return ";" if ";" in linha and "," not in linha else ","
    return ","


class Command(BaseCommand):
    help = "Importa membros em lote a partir de um CSV local (nome e telefone), sem disparar WhatsApp."

    def add_arguments(self, parser):
        parser.add_argument("arquivo", help="Caminho do arquivo CSV (UTF-8 ou UTF-8 com BOM).")
        parser.add_argument("--pastoral", required=True, help="Nome da pastoral já cadastrada.")
        parser.add_argument("--simular", action="store_true", help="Só exibe a prévia, sem gravar no banco.")
        parser.add_argument(
            "--pendente",
            action="store_true",
            help="Cria os membros com status PENDENTE em vez de APROVADO.",
        )

    def handle(self, *args, arquivo, pastoral, simular=False, pendente=False, **options):
        caminho = Path(arquivo)
        if not caminho.is_file():
            raise CommandError(f"Arquivo não encontrado: {caminho}")

        pastoral_obj = Pastoral.objects.filter(nome__iexact=pastoral.strip()).first()
        if not pastoral_obj:
            disponiveis = ", ".join(Pastoral.objects.order_by("nome").values_list("nome", flat=True))
            detalhe = f" Pastorais disponíveis: {disponiveis}." if disponiveis else " Nenhuma pastoral cadastrada."
            raise CommandError(f"Pastoral '{pastoral}' não encontrada.{detalhe}")

        conteudo = caminho.read_text(encoding="utf-8-sig")
        delimitador = _detectar_delimitador(conteudo)
        leitor = csv.reader(conteudo.splitlines(), delimiter=delimitador)

        cabecalho = None
        linha_inicio = 0
        for indice, linha in enumerate(leitor, start=1):
            if any(c.strip() for c in linha):
                cabecalho = [_normalizar_chave(c) for c in linha]
                linha_inicio = indice
                break

        if not cabecalho:
            raise CommandError("O arquivo CSV está vazio.")

        idx_nome = next((i for i, col in enumerate(cabecalho) if col in _COLUNAS_NOME), None)
        if idx_nome is None:
            raise CommandError("Cabeçalho inválido: informe uma coluna 'nome' (ou 'nome_completo').")
        idx_telefone = next((i for i, col in enumerate(cabecalho) if col in _COLUNAS_TELEFONE), None)

        existentes = {
            _normalizar_espacos(n).casefold()
            for n in Membro.objects.filter(pastoral=pastoral_obj).values_list("nome_completo", flat=True)
        }
        vistos_no_arquivo = set()
        para_criar = []
        ja_existentes = 0
        duplicados_arquivo = 0
        avisos = 0

        for numero_linha, linha in enumerate(leitor, start=linha_inicio + 1):
            if not any(c.strip() for c in linha):
                continue

            nome = _normalizar_espacos(linha[idx_nome] if idx_nome < len(linha) else "")
            if not nome:
                avisos += 1
                self.stdout.write(self.style.WARNING(f"Linha {numero_linha}: nome vazio; ignorada."))
                continue
            if len(nome) > 150:
                raise CommandError(f"Linha {numero_linha}: nome excede 150 caracteres.")

            chave_nome = nome.casefold()
            if chave_nome in vistos_no_arquivo:
                duplicados_arquivo += 1
                avisos += 1
                self.stdout.write(
                    self.style.WARNING(f"Linha {numero_linha}: '{nome}' duplicado no arquivo; ignorado.")
                )
                continue
            vistos_no_arquivo.add(chave_nome)

            if chave_nome in existentes:
                ja_existentes += 1
                self.stdout.write(f"  já existe: {nome}")
                continue

            tel_bruto = linha[idx_telefone] if idx_telefone is not None and idx_telefone < len(linha) else ""
            telefone, aviso_tel = extrair_telefone(tel_bruto)
            if aviso_tel == "multiplos_numeros":
                avisos += 1
                self.stdout.write(
                    self.style.WARNING(
                        f"Linha {numero_linha} ({nome}): múltiplos números encontrados; usando o primeiro ({telefone})."
                    )
                )
            elif aviso_tel == "sem_telefone":
                avisos += 1
                self.stdout.write(
                    self.style.WARNING(f"Linha {numero_linha} ({nome}): sem telefone válido; importado vazio.")
                )

            para_criar.append((nome, telefone))

        status = StatusAprovacao.PENDENTE if pendente else StatusAprovacao.APROVADO
        if simular:
            for nome, telefone in para_criar:
                detalhe_tel = telefone or "sem telefone"
                self.stdout.write(f"  criaria: {nome} ({detalhe_tel}) [{status}]")
            self.stdout.write(
                self.style.SUCCESS(
                    f"Simulação concluída: {len(para_criar)} seriam criados, "
                    f"{ja_existentes} já existentes, {duplicados_arquivo} duplicados no arquivo, {avisos} aviso(s)."
                )
            )
            return

        with transaction.atomic():
            for nome, telefone in para_criar:
                Membro.objects.create(
                    nome_completo=nome,
                    telefone=telefone,
                    data_nascimento=None,
                    pastoral=pastoral_obj,
                    status_aprovacao=status,
                    ativo=True,
                    data_consentimento_lgpd=None,
                )

        self.stdout.write(
            self.style.SUCCESS(
                f"Importação concluída em '{pastoral_obj.nome}': {len(para_criar)} criado(s), "
                f"{ja_existentes} já existentes, {duplicados_arquivo} duplicados no arquivo, {avisos} aviso(s)."
            )
        )
