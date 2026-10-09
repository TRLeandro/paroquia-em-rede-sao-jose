#!/usr/bin/env python3
"""Vincula as telas do protótipo (`docs/design/prototipo`) às issues [Frontend] do GitHub.

Para cada issue `#SX-FE-YY` listada em TELAS, escreve (ou atualiza) no corpo dela:
  - uma seção "### Protótipo" entre o Contexto e o Checklist de Tarefas, com o link
    direto da tela no GitHub Pages, o link do DESIGN.md e como propor mudanças;
  - um item no "### Checklist de Tarefas";
  - um item nos "### Critérios de Aceite".

A seção fica entre marcadores HTML e os itens terminam com <!-- prototipo -->, então
rodar de novo só os substitui (mantendo o [x] de itens já marcados). O resto do texto
da issue não é tocado.

Uso:
    python scripts/vincular_prototipo_issues.py --dry-run    # só mostra o que faria
    python scripts/vincular_prototipo_issues.py              # aplica (usa GITHUB_TOKEN, GH_TOKEN ou `gh auth token`)

No GitHub roda pelo workflow `.github/workflows/vincular-prototipo.yml`
(Actions → vincular-prototipo → Run workflow).
Para mudar a tela de uma issue, edite o dicionário TELAS abaixo.
"""

import argparse
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request

REPO_PADRAO = "DaviRSuassuna/Paroquia-Em-Rede"
INICIO = "<!-- prototipo:inicio -->"
FIM = "<!-- prototipo:fim -->"
MARCA_ITEM = "<!-- prototipo -->"
RE_TITULO = re.compile(r"#(S\d-FE-\d{2})\b", re.IGNORECASE)

CHECKLIST_PADRAO = "Seguir o protótipo da tela e os tokens do `DESIGN.md`."
CRITERIO_PADRAO = "Tela segue o protótipo no desktop e no celular."

# Etiqueta da issue -> telas (nome, âncora no protótipo), observação, item do checklist, critério.
TELAS = {
    "S1-FE-01": {
        "telas": [("Painel geral", "painel")],
        "obs": "Nesta issue, seguir só a moldura: sidebar marinho de altura total, topbar branca e "
               "cabeçalho de página. O conteúdo do painel é da #24.",
        "checklist": "Aplicar os tokens do `DESIGN.md` no Tailwind (cores, fonte Inter, espaçamentos).",
        "criterio": "Moldura (sidebar, topbar e cabeçalho de página) segue o protótipo.",
    },
    "S1-FE-02": {"telas": [("Login administrativo", "login")]},
    "S1-FE-03": {
        "telas": [("Cadastro / edição de membro", "cadastro"), ("Homologar cadastro", "homologar")],
        "obs": 'Para ver a homologação completa, escolha "Pároco" em "Simular perfil" no índice do protótipo.',
    },
    "S1-FE-04": {
        "telas": [("Gestão de membros", "membros"), ("Perfil do membro", "perfil")],
        "obs": 'O modal de aviso abre pelo card "Aviso individual a membro" no índice do protótipo.',
    },
    "S2-FE-01": {"telas": [("Calendário litúrgico", "calendario")]},
    "S2-FE-02": {"telas": [("Calendário litúrgico", "calendario")],
                 "obs": "Grade do mês com vagas e solenidades."},
    "S2-FE-03": {"telas": [("Missa de última hora", "missa-ultima-hora")]},
    "S3-FE-01": {
        "telas": [("Formulário de disponibilidade", "disponibilidade")],
        "obs": 'Tela mobile. Os botões "Estados", abaixo do celular, mostram resposta em branco, preenchida e erro.',
    },
    "S3-FE-02": {"telas": [("Escalas litúrgicas", "escalas")],
                 "obs": "Grade do mês, vagas por celebração e banco de voluntários."},
    "S3-FE-03": {"telas": [("Escalas litúrgicas", "escalas")],
                 "obs": "Revisão da escala e envio ao pároco."},
    "S4-FE-01": {
        "telas": [("Confirmação de ciência", "ciencia"), ("Escala pública do membro", "minha-escala")],
        "obs": "Telas mobile; a escala pública inclui o estado vazio.",
    },
    "S4-FE-02": {"telas": [("Relatórios e assiduidade", "relatorios"), ("Painel geral", "painel")]},
    "S4-FE-03": {
        "telas": [("Disponibilidade", "disponibilidade"), ("Confirmação de ciência", "ciencia"),
                  ("Escala pública do membro", "minha-escala")],
        "obs": "Telas mobile de referência para os testes de usabilidade.",
        "checklist": "Conferir as telas implementadas contra o protótipo.",
        "criterio": "Telas mobile seguem o protótipo.",
    },
}


# --------------------------------------------------------------------------- montagem do texto
def url_prototipo(repo):
    dono, nome = repo.split("/")
    return f"https://{dono.lower()}.github.io/{nome}/prototipo/"


def montar_secao(cfg, repo, ref):
    base = url_prototipo(repo)
    links = " e ".join(f"[{nome}]({base}#{ancora})" for nome, ancora in cfg["telas"])
    if len(cfg["telas"]) > 2:
        partes = [f"[{nome}]({base}#{ancora})" for nome, ancora in cfg["telas"]]
        links = ", ".join(partes[:-1]) + " e " + partes[-1]
    rotulo = "Telas" if len(cfg["telas"]) > 1 else "Tela"
    linha_tela = f"- {rotulo}: {links}."
    if cfg.get("obs"):
        linha_tela += f" {cfg['obs']}"
    blob = f"https://github.com/{repo}/blob/{ref}/docs/design"
    return "\n".join([
        INICIO,
        "### Protótipo",
        linha_tela,
        f"- Design system: [`docs/design/DESIGN.md`]({blob}/DESIGN.md).",
        "- Os links mostram sempre a versão mais recente. Para propor mudança no protótipo: editar "
        "`docs/design/prototipo/index.html` numa branch, testar no navegador e abrir PR para a "
        f"`develop` ([passo a passo]({blob}/README.md#como-alterar-o-protótipo)).",
        FIM,
    ])


# --------------------------------------------------------------------------- edição do corpo
def aplicar_secao(corpo, secao):
    """Substitui a seção entre marcadores ou a insere antes do Checklist de Tarefas."""
    if INICIO in corpo and FIM in corpo:
        antes, resto = corpo.split(INICIO, 1)
        _, depois = resto.split(FIM, 1)
        return antes + secao + depois
    m = re.search(r"^### Checklist de Tarefas", corpo, re.MULTILINE)
    if m:
        return corpo[:m.start()] + secao + "\n\n" + corpo[m.start():]
    return corpo.rstrip() + "\n\n" + secao + "\n"


def aplicar_item(corpo, titulo, texto, tarefa):
    """Coloca (ou atualiza) um item marcado no fim da lista da seção `### {titulo}`."""
    m = re.search(rf"^### {re.escape(titulo)}[^\n]*\n", corpo, re.MULTILINE)
    if not m:
        return corpo
    inicio = m.end()
    prox = re.search(r"^(### |<!-- )", corpo[inicio:], re.MULTILINE)
    fim = inicio + prox.start() if prox else len(corpo)
    bloco = corpo[inicio:fim]

    linhas = bloco.rstrip("\n").split("\n")
    existente = next((i for i, l in enumerate(linhas) if MARCA_ITEM in l), None)
    if tarefa:
        marcado = existente is not None and re.match(r"^- \[[xX]\]", linhas[existente])
        nova = f"- [{'x' if marcado else ' '}] {texto} {MARCA_ITEM}"
    else:
        nova = f"- {texto} {MARCA_ITEM}"
    if existente is not None:
        linhas[existente] = nova
    else:
        linhas.append(nova)
    sobra = bloco[len(bloco.rstrip("\n")):] or ("\n\n" if prox else "")
    return corpo[:inicio] + "\n".join(linhas) + sobra + corpo[fim:]


def novo_corpo(corpo, cfg, repo, ref):
    corpo = corpo.replace("\r\n", "\n")
    corpo = aplicar_secao(corpo, montar_secao(cfg, repo, ref))
    corpo = aplicar_item(corpo, "Checklist de Tarefas", cfg.get("checklist", CHECKLIST_PADRAO), tarefa=True)
    corpo = aplicar_item(corpo, "Critérios de Aceite", cfg.get("criterio", CRITERIO_PADRAO), tarefa=False)
    return corpo


# --------------------------------------------------------------------------- GitHub
def obter_token():
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if token:
        return token
    try:
        return subprocess.run(["gh", "auth", "token"], capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return None


def api(url, token, dados=None, metodo="GET"):
    req = urllib.request.Request(url, method=metodo, data=json.dumps(dados).encode() if dados is not None else None)
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("X-GitHub-Api-Version", "2022-11-28")
    try:
        with urllib.request.urlopen(req) as r:
            return json.loads(r.read().decode() or "null"), r.status
    except urllib.error.HTTPError as e:
        return {"erro": e.read().decode()}, e.code


def issues_frontend(repo, token):
    """Issues (não PRs) com etiqueta #SX-FE-YY no título."""
    achadas, pagina = [], 1
    while True:
        dados, status = api(f"https://api.github.com/repos/{repo}/issues?state=all&per_page=100&page={pagina}", token)
        if status != 200:
            sys.exit(f"Erro ao listar issues ({status}): {dados}")
        if not dados:
            break
        for iss in dados:
            if "pull_request" in iss:
                continue
            m = RE_TITULO.search(iss["title"])
            if m:
                achadas.append((m.group(1).upper(), iss))
        pagina += 1
    return achadas


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--repo", default=os.environ.get("GITHUB_REPOSITORY", REPO_PADRAO))
    p.add_argument("--ref", default="develop", help="branch usada nos links do DESIGN.md e do README")
    p.add_argument("--dry-run", action="store_true", help="só mostra o que faria")
    args = p.parse_args()

    token = obter_token()
    if not token and not args.dry_run:
        sys.exit("Sem token. Defina GITHUB_TOKEN (ou faça `gh auth login`).")

    alteradas = 0
    for tag, iss in issues_frontend(args.repo, token):
        cfg = TELAS.get(tag)
        if not cfg:
            print(f"#{iss['number']} {tag}: sem tela definida em TELAS, ignorada")
            continue
        corpo = (iss.get("body") or "").replace("\r\n", "\n")
        novo = novo_corpo(corpo, cfg, args.repo, args.ref)
        if novo == corpo:
            print(f"#{iss['number']} {tag}: já está em dia")
            continue
        alteradas += 1
        if args.dry_run:
            print(f"#{iss['number']} {tag}: seria atualizada\n{'-' * 60}\n{novo}\n{'-' * 60}")
            continue
        dados, status = api(iss["url"], token, {"body": novo}, "PATCH")
        if status != 200:
            sys.exit(f"#{iss['number']}: erro {status}: {dados}")
        print(f"#{iss['number']} {tag}: atualizada")
    print(f"{alteradas} issue(s) {'a atualizar' if args.dry_run else 'atualizada(s)'}.")


if __name__ == "__main__":
    main()
