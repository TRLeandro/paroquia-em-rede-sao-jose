"""Modelos das mensagens de WhatsApp, editáveis pelo Administrador em Configurações.

Cada mensagem tem um texto padrão aqui e, se o Administrador alterar, o texto salvo em
``ModeloMensagem``. Variáveis entre chaves ({nome}, {link}...) são trocadas no envio; o que
não for uma variável conhecida fica como está, então um texto com chaves soltas nunca quebra.
"""
import re

MENSAGENS = {
    "coleta": {
        "titulo": "Pedido de disponibilidade",
        "descricao": "Enviada quando a coleta do mês é aberta.",
        "padrao": "Paróquia em Rede: olá, {nome}! Informe sua disponibilidade para {mes} até {prazo}: {link}",
        "variaveis": {"nome": "Nome do servidor", "mes": "Mês da escala", "prazo": "Fim da coleta",
                      "link": "Link para responder"},
    },
    "convocacao": {
        "titulo": "Convocação de última hora",
        "descricao": "Enviada a cada servidor convocado para uma missa de última hora.",
        "padrao": ("Paróquia em Rede: {nome}, você foi convocado para {missa}, {data} às {hora}. "
                   "Função: {funcao}. Confirme a ciência: {link}"),
        "variaveis": {"nome": "Nome do servidor", "missa": "Título da missa", "data": "Data (dd/mm)",
                      "hora": "Horário", "funcao": "Função na missa", "link": "Link de ciência"},
    },
    "escala_pdf": {
        "titulo": "Escala publicada (PDF)",
        "descricao": "Legenda do PDF enviado a cada servidor quando a escala é publicada.",
        "padrao": "Paróquia em Rede: {nome}, segue sua escala de {mes}.",
        "variaveis": {"nome": "Nome do servidor", "mes": "Mês da escala"},
    },
    "lembrete": {
        "titulo": "Lembrete da véspera",
        "descricao": "Enviado cerca de 24 horas antes de cada missa.",
        "padrao": "Lembrete: {nome}, você serve em {missa}, {data} às {hora}. Função: {funcao}.",
        "variaveis": {"nome": "Nome do servidor", "missa": "Título da missa", "data": "Data (dd/mm)",
                      "hora": "Horário", "funcao": "Função na missa"},
    },
    "lgpd": {
        "titulo": "Termo de uso de dados (LGPD)",
        "descricao": "Enviada para o membro (ou responsável) aceitar o termo antes de entrar nas escalas.",
        "padrao": ("Paróquia em Rede: olá! Para {nome} participar das escalas, "
                   "leia e aceite o termo de uso de dados (LGPD): {link}"),
        "variaveis": {"nome": "Nome do membro", "link": "Link do termo"},
    },
}

VARIAVEL = re.compile(r"\{(\w+)\}")
MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto",
         "setembro", "outubro", "novembro", "dezembro"]


def nome_mes(mes):
    return f"{MESES[mes.mes - 1]} de {mes.ano}"


def padrao_mensagem(chave):
    from .instituicao import obter_configuracao

    texto = MENSAGENS[chave]["padrao"]
    sistema = obter_configuracao()["sistema_nome"]
    if sistema != "Paróquia em Rede" and texto.startswith("Paróquia em Rede:"):
        return f"{sistema}:{texto[len('Paróquia em Rede:'):]}"
    return texto


def texto_modelo(chave):
    from ..models import ModeloMensagem
    salvo = ModeloMensagem.objects.filter(chave=chave).values_list("texto", flat=True).first()
    return salvo or padrao_mensagem(chave)


def renderizar(chave, **contexto):
    valores = {k: "" if v is None else str(v) for k, v in contexto.items()}
    permitidas = MENSAGENS[chave]["variaveis"]
    return VARIAVEL.sub(
        lambda m: valores.get(m.group(1), m.group(0)) if m.group(1) in permitidas else m.group(0),
        texto_modelo(chave),
    )


def funcao_de(escalacao):
    return escalacao.funcao.nome if escalacao.funcao_id else "a definir"
