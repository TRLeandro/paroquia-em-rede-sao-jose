"""Identidade institucional White-Label, validação WCAG AA e processamento seguro de logotipo."""

import hashlib
import re
from io import BytesIO

from django.conf import settings
from django.db import transaction
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework.exceptions import ValidationError

from ..models import Comunidade, ConfiguracaoInstituicao, ModeloPdf

MAX_LOGO_BYTES = 256 * 1024
MAX_DIMENSAO_ORIGEM = 4096
MAX_DIMENSAO_LOGO = 512
COR_HEX_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")

FORMATOS_LOGO = {
    "PNG": ("PNG", "image/png"),
    "JPEG": ("JPEG", "image/jpeg"),
    "WEBP": ("WEBP", "image/webp"),
}

PADROES_FATIMA = {
    "sistema_nome": "Paróquia em Rede",
    "nome_curto": "Santuário N. Sra. de Fátima",
    "nome_completo": "Santuário Nossa Senhora de Fátima",
    "secretaria_label": "secretaria do Santuário",
    "secretaria_contato": "(63) 3218-8500",
    "lgpd_armazenamento_texto": (
        "Em servidores da Microsoft nos Estados Unidos. "
        "São apagados em até 90 dias depois que você sai da pastoral ou revoga o aceite."
    ),
    "cor_primaria": "#16305A",
    "pdf_modelo": ModeloPdf.PADRAO,
}

CAMPOS_IDENTIDADE = (
    "sistema_nome",
    "nome_curto",
    "nome_completo",
    "secretaria_label",
    "secretaria_contato",
    "lgpd_armazenamento_texto",
    "cor_primaria",
    "pdf_modelo",
)


def _canal_linear(valor_8bit: int) -> float:
    srgb = valor_8bit / 255.0
    if srgb <= 0.04045:
        return srgb / 12.92
    return ((srgb + 0.055) / 1.055) ** 2.4


def calcular_contraste_branco(cor_hex: str) -> float:
    """Razão de contraste WCAG 2.1 entre ``cor_hex`` (#RRGGBB) e #FFFFFF."""
    if not isinstance(cor_hex, str) or not COR_HEX_RE.match(cor_hex.strip()):
        raise ValidationError("Informe uma cor hexadecimal no formato #RRGGBB.")
    hex_limpo = cor_hex.strip().lstrip("#")
    r = _canal_linear(int(hex_limpo[0:2], 16))
    g = _canal_linear(int(hex_limpo[2:4], 16))
    b = _canal_linear(int(hex_limpo[4:6], 16))
    luminancia = 0.2126 * r + 0.7152 * g + 0.0722 * b
    return 1.05 / (luminancia + 0.05)


def validar_cor_primaria(valor: str) -> str:
    if not isinstance(valor, str) or not COR_HEX_RE.match(valor.strip()):
        raise ValidationError("Informe a cor primária no formato #RRGGBB.")
    cor = valor.strip().upper()
    contraste = calcular_contraste_branco(cor)
    if contraste < 4.5:
        raise ValidationError(
            f"A cor {cor} possui contraste {contraste:.2f}:1 contra fundo branco; o mínimo WCAG AA é 4,5:1."
        )
    return cor


def configuracao_padrao() -> dict:
    """Lê os fallbacks de ambiente (settings.PAROQUIA_*) sem consultar o banco."""
    cor_env = str(getattr(settings, "PAROQUIA_COR_PRIMARIA", "") or "").strip()
    if COR_HEX_RE.match(cor_env):
        try:
            cor_env = validar_cor_primaria(cor_env)
        except ValidationError:
            cor_env = PADROES_FATIMA["cor_primaria"]
    else:
        cor_env = PADROES_FATIMA["cor_primaria"]

    modelo_env = str(getattr(settings, "PAROQUIA_PDF_MODELO", "") or "").strip()
    if modelo_env not in ModeloPdf.values:
        modelo_env = PADROES_FATIMA["pdf_modelo"]

    mapeamento = {
        "sistema_nome": getattr(settings, "PAROQUIA_SISTEMA_NOME", ""),
        "nome_curto": getattr(settings, "PAROQUIA_NOME_CURTO", ""),
        "nome_completo": getattr(settings, "PAROQUIA_NOME_COMPLETO", ""),
        "secretaria_label": getattr(settings, "PAROQUIA_SECRETARIA_LABEL", ""),
        "secretaria_contato": getattr(settings, "PAROQUIA_SECRETARIA_CONTATO", ""),
        "lgpd_armazenamento_texto": getattr(settings, "PAROQUIA_LGPD_ARMAZENAMENTO", ""),
    }
    resultado = {
        campo: (str(valor).strip() if valor is not None else "") or PADROES_FATIMA[campo]
        for campo, valor in mapeamento.items()
    }
    resultado["cor_primaria"] = cor_env
    resultado["pdf_modelo"] = modelo_env
    return resultado


def obter_configuracao(incluir_logo_bytes: bool = False) -> dict:
    """Consolida banco -> variáveis PAROQUIA_* -> padrões originais do Santuário de Fátima."""
    registro = ConfiguracaoInstituicao.objects.filter(singleton=True).first()
    padroes = configuracao_padrao()
    dados = {}
    for campo in CAMPOS_IDENTIDADE:
        valor_banco = (getattr(registro, campo, "") or "").strip() if registro else ""
        dados[campo] = valor_banco or padroes[campo]

    tem_logo = bool(registro and registro.logo_bytes and registro.logo_content_type and registro.logo_etag)
    dados["tem_logo"] = tem_logo
    dados["logo_url"] = f"/api/publico/instituicao/logo/?v={registro.logo_etag}" if tem_logo else ""
    dados["usa_comunidades"] = Comunidade.objects.filter(ativa=True).exists()
    dados["version"] = registro.version if registro else 0

    if incluir_logo_bytes:
        dados["logo_bytes"] = bytes(registro.logo_bytes) if tem_logo else None
        dados["logo_content_type"] = registro.logo_content_type if tem_logo else ""
        dados["logo_etag"] = registro.logo_etag if tem_logo else ""

    return dados


@transaction.atomic
def obter_ou_criar_bloqueado() -> ConfiguracaoInstituicao:
    registro = ConfiguracaoInstituicao.objects.select_for_update().filter(singleton=True).first()
    if registro is None:
        registro = ConfiguracaoInstituicao.objects.create(singleton=True)
        registro = ConfiguracaoInstituicao.objects.select_for_update().get(pk=registro.pk)
    return registro


def processar_logo(arquivo) -> tuple[bytes, str, str]:
    """Valida e re-encoda PNG/JPEG/WEBP com Pillow removendo EXIF/metadados."""
    if arquivo is None:
        raise ValidationError({"arquivo": "Selecione uma imagem PNG, JPG ou WebP."})
    if getattr(arquivo, "size", 0) > MAX_LOGO_BYTES:
        raise ValidationError({"arquivo": "A imagem deve ter no máximo 256 KB."})

    raw = arquivo.read(MAX_LOGO_BYTES + 1)
    if not raw:
        raise ValidationError({"arquivo": "O arquivo enviado está vazio."})
    if len(raw) > MAX_LOGO_BYTES:
        raise ValidationError({"arquivo": "A imagem deve ter no máximo 256 KB."})

    try:
        with Image.open(BytesIO(raw)) as img_verificacao:
            formato = (img_verificacao.format or "").upper()
            if formato not in FORMATOS_LOGO:
                raise ValidationError({"arquivo": "Formato não suportado. Envie PNG, JPG ou WebP."})
            largura, altura = img_verificacao.size
            if largura <= 0 or altura <= 0 or largura > MAX_DIMENSAO_ORIGEM or altura > MAX_DIMENSAO_ORIGEM:
                raise ValidationError({"arquivo": "Dimensões de imagem inválidas ou grandes demais (máximo 4096x4096)."})
            img_verificacao.verify()

        with Image.open(BytesIO(raw)) as img_origem:
            img = ImageOps.exif_transpose(img_origem)
            img.load()
            if img.width > MAX_DIMENSAO_LOGO or img.height > MAX_DIMENSAO_LOGO:
                img.thumbnail((MAX_DIMENSAO_LOGO, MAX_DIMENSAO_LOGO), Image.Resampling.LANCZOS)

            pil_fmt, content_type = FORMATOS_LOGO[formato]
            if pil_fmt == "JPEG":
                if img.mode in ("RGBA", "LA", "P"):
                    rgba = img.convert("RGBA")
                    fundo = Image.new("RGB", rgba.size, (255, 255, 255))
                    fundo.paste(rgba, mask=rgba.split()[-1])
                    img = fundo
                elif img.mode != "RGB":
                    img = img.convert("RGB")
            elif img.mode not in ("RGB", "RGBA"):
                img = img.convert("RGBA" if "A" in img.getbands() else "RGB")

            # Cria cópia limpa apenas dos pixels (sem EXIF, comentários, ICC ou chunks auxiliares).
            limpa = Image.new(img.mode, img.size)
            limpa.putdata(list(img.getdata()))

            saida = BytesIO()
            if pil_fmt == "PNG":
                limpa.save(saida, format="PNG", optimize=True)
            elif pil_fmt == "JPEG":
                limpa.save(saida, format="JPEG", quality=88, optimize=True)
            else:
                limpa.save(saida, format="WEBP", quality=88, method=4)
    except ValidationError:
        raise
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValidationError({"arquivo": "Arquivo de imagem inválido ou corrompido."}) from exc

    dados_limpos = saida.getvalue()
    if len(dados_limpos) > MAX_LOGO_BYTES:
        raise ValidationError({"arquivo": "A imagem processada excedeu 256 KB. Use uma imagem menor."})

    etag = hashlib.sha256(dados_limpos).hexdigest()
    return dados_limpos, content_type, etag
