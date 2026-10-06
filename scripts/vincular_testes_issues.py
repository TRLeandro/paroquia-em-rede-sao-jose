#!/usr/bin/env python3
"""Vincula os testes de `backend/tests/` às issues [Backend] do GitHub.

Para cada issue `#SX-BE-YY`, escreve (ou atualiza) no corpo dela uma seção
"🧪 Testes automatizados" com: status no CI, quantidade de testes, arquivos,
comando para rodar e a lista completa dos testes (com link para a linha).

A seção fica entre marcadores HTML, então rodar de novo só a substitui —
o resto do texto da issue não é tocado.

Uso:
    python scripts/vincular_testes_issues.py --dry-run     # só mostra o que faria (não precisa de token)
    python scripts/vincular_testes_issues.py               # aplica (usa GITHUB_TOKEN, GH_TOKEN ou `gh auth token`)

No GitHub roda sozinho pelo workflow `.github/workflows/vincular-testes.yml`
a cada push na develop que mexa nos testes.
"""

import argparse
import ast
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request
from collections import defaultdict
from pathlib import Path

REPO_PADRAO = "TRLeandro/Paroquia-Em-Rede"
INICIO = "<!-- testes-automatizados:inicio -->"
FIM = "<!-- testes-automatizados:fim -->"
RE_ISSUE_BE = re.compile(r"^s\d-be-\d{2}$")
RE_TITULO = re.compile(r"#(S\d-BE-\d{2})\b", re.IGNORECASE)


# --------------------------------------------------------------------------- leitura dos testes
def _decoradores(no):
    """Devolve (etiquetas, motivo_de_pulo) a partir dos decoradores de uma classe/função."""
    tags, pulo = set(), None
    for d in no.decorator_list:
        if not isinstance(d, ast.Call) or not isinstance(d.func, ast.Name):
            continue
        nome = d.func.id
        args = [a.value for a in d.args if isinstance(a, ast.Constant) and isinstance(a.value, str)]
        if nome == "issue":
            tags.update(a.lower() for a in args)
        elif nome in ("conflito", "lacuna"):
            pulo = f"{nome.upper()}: {args[0] if args else ''}".strip()
    return tags, pulo


def coletar_testes(pasta_testes: Path):
    """Mapeia etiqueta -> lista de testes {arquivo, linha, nome, pulo}."""
    por_tag = defaultdict(list)
    for arq in sorted(pasta_testes.rglob("test_*.py")):
        arvore = ast.parse(arq.read_text(encoding="utf-8"), filename=str(arq))
        rel = arq.relative_to(pasta_testes).as_posix()
        for classe in (n for n in arvore.body if isinstance(n, ast.ClassDef)):
            tags_c, pulo_c = _decoradores(classe)
            for f in classe.body:
                if not isinstance(f, (ast.FunctionDef, ast.AsyncFunctionDef)) or not f.name.startswith("test_"):
                    continue
                tags_f, pulo_f = _decoradores(f)
                teste = {
                    "arquivo": rel,
                    "linha": f.lineno,
                    "nome": f"{classe.name}.{f.name}",
                    "pulo": pulo_f or pulo_c,
                }
                for t in tags_c | tags_f:
                    por_tag[t].append(teste)
    return por_tag


def ler_entregues(arquivo: Path):
    if not arquivo.exists():
        return set()
    linhas = (l.strip() for l in arquivo.read_text(encoding="utf-8").splitlines())
    return {l.lower() for l in linhas if l and not l.startswith("#")}


# --------------------------------------------------------------------------- texto da seção
def montar_secao(tag, testes, entregue, repo, ref):
    base = f"https://github.com/{repo}/blob/{ref}/backend/tests"
    ativos = [t for t in testes if not t["pulo"]]
    pulados = len(testes) - len(ativos)
    arquivos = sorted({t["arquivo"] for t in testes})

    status = (
        "✅ **Entregue** — o CI bloqueia o merge se algum destes testes falhar"
        if entregue
        else "⏳ **Em aberto** — os testes rodam no CI só como informação (não bloqueiam)"
    )
    qtd = f"{len(testes)}" + (f" ({len(ativos)} ativos · {pulados} pulados de propósito)" if pulados else "")
    links_arq = " · ".join(f"[`{a}`]({base}/{a})" for a in arquivos)

    linhas_lista = []
    for t in sorted(testes, key=lambda x: (x["arquivo"], x["linha"])):
        link = f"[`{t['arquivo']}#L{t['linha']}`]({base}/{t['arquivo']}#L{t['linha']})"
        nome = f"`{t['nome']}`"
        if t["pulo"]:
            nome = f"⏸️ {nome}<br><sub>{t['pulo']}</sub>"
        linhas_lista.append(f"| {nome} | {link} |")

    return "\n".join([
        INICIO,
        "## 🧪 Testes automatizados",
        "",
        "> Seção gerada por `scripts/vincular_testes_issues.py` — não edite à mão (é sobrescrita a cada push na develop).",
        "",
        "| | |",
        "|---|---|",
        f"| **Etiqueta** | `{tag}` |",
        f"| **Status** | {status} |",
        f"| **Testes** | {qtd} |",
        f"| **Arquivos** | {links_arq} |",
        "",
        "**Como rodar:**",
        "```bash",
        "cd backend",
        f"python manage.py test tests --tag={tag}",
        "```",
        "",
        f"**Pronto quando:** todos os testes ativos passam e o PR desta issue adiciona `{tag}` em "
        f"[`backend/tests/issues-entregues.txt`]({base}/issues-entregues.txt) — a partir daí o CI passa a bloquear o merge.",
        "",
        f"<details><summary>Ver os {len(testes)} testes</summary>",
        "",
        "| Teste | Onde |",
        "|---|---|",
        *linhas_lista,
        "",
        "</details>",
        FIM,
    ])


def aplicar_secao(corpo, secao):
    corpo = corpo or ""
    if INICIO in corpo and FIM in corpo:
        antes, resto = corpo.split(INICIO, 1)
        _, depois = resto.split(FIM, 1)
        return f"{antes}{secao}{depois}"
    return f"{corpo.rstrip()}\n\n---\n\n{secao}\n"


# --------------------------------------------------------------------------- GitHub
def obter_token():
    for var in ("GITHUB_TOKEN", "GH_TOKEN"):
        if os.environ.get(var):
            return os.environ[var]
    try:
        return subprocess.run(["gh", "auth", "token"], capture_output=True, text=True, check=True).stdout.strip()
    except (FileNotFoundError, subprocess.CalledProcessError):
        return None


def api(url, token, dados=None, metodo="GET"):
    req = urllib.request.Request(url, method=metodo, data=json.dumps(dados).encode() if dados is not None else None)
    req.add_header("Authorization", f"Bearer {token}")
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("X-GitHub-Api-Version", "2022-11-28")
    if dados is not None:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req) as r:
            return json.loads(r.read() or b"null"), r.status
    except urllib.error.HTTPError as e:
        return json.loads(e.read() or b"{}"), e.code


def issues_backend(repo, token):
    """Mapeia etiqueta (s1-be-01) -> issue do GitHub, pelo título '#S1-BE-01'."""
    mapa, pagina = {}, 1
    while True:
        dados, status = api(f"https://api.github.com/repos/{repo}/issues?state=all&per_page=100&page={pagina}", token)
        if status != 200:
            sys.exit(f"❌ Não consegui listar as issues ({status}): {dados.get('message')}")
        for iss in dados:
            if "pull_request" in iss:
                continue
            m = RE_TITULO.search(iss["title"])
            if m:
                mapa[m.group(1).lower()] = iss
        if len(dados) < 100:
            return mapa
        pagina += 1


# --------------------------------------------------------------------------- main
def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--repo", default=os.environ.get("GITHUB_REPOSITORY", REPO_PADRAO))
    p.add_argument("--ref", default="develop", help="branch usada nos links para os arquivos (padrão: develop)")
    p.add_argument("--raiz", default=Path(__file__).resolve().parent.parent, type=Path, help="raiz do repositório")
    p.add_argument("--dry-run", action="store_true", help="só mostra as seções, não altera nada no GitHub")
    args = p.parse_args()

    pasta = args.raiz / "backend" / "tests"
    por_tag = coletar_testes(pasta)
    entregues = ler_entregues(pasta / "issues-entregues.txt")
    tags_issue = sorted(t for t in por_tag if RE_ISSUE_BE.match(t))
    print(f"🔎 {len(tags_issue)} issues de backend com testes em {pasta}")

    secoes = {t: montar_secao(t, por_tag[t], t in entregues, args.repo, args.ref) for t in tags_issue}

    if args.dry_run:
        for t in tags_issue:
            ativos = sum(1 for x in por_tag[t] if not x["pulo"])
            print(f"  • {t}: {len(por_tag[t])} testes ({ativos} ativos){' — ENTREGUE' if t in entregues else ''}")
        print("\n--- exemplo de seção (" + tags_issue[0] + ") ---\n")
        print(secoes[tags_issue[0]])
        return

    token = obter_token()
    if not token:
        sys.exit("❌ Sem token. Defina GITHUB_TOKEN (ou faça `gh auth login`).")

    issues = issues_backend(args.repo, token)
    alteradas = iguais = 0
    for t in tags_issue:
        iss = issues.get(t)
        if not iss:
            print(f"  ⚠️  {t}: não achei a issue '#{t.upper()}' no GitHub")
            continue
        novo = aplicar_secao(iss.get("body"), secoes[t])
        if novo == (iss.get("body") or ""):
            iguais += 1
            continue
        dados, status = api(iss["url"], token, {"body": novo}, "PATCH")
        if status == 200:
            alteradas += 1
            print(f"  ✅ #{iss['number']} {t}: {len(por_tag[t])} testes vinculados")
        else:
            print(f"  ❌ #{iss['number']} {t}: erro {status} — {dados.get('message')}")

    sem_testes = sorted(set(issues) - set(tags_issue))
    if sem_testes:
        print(f"  ℹ️  Issues de backend sem testes etiquetados: {', '.join(sem_testes)}")
    print(f"\n🎉 {alteradas} issues atualizadas, {iguais} já estavam em dia.")


if __name__ == "__main__":
    main()
