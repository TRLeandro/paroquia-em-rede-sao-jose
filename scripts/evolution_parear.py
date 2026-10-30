"""Cria a instância da Evolution API e pareia o número do WhatsApp da paróquia.

Uso (com o compose no ar):  python scripts/evolution_parear.py
Lê EVOLUTION_API_URL, EVOLUTION_API_INSTANCE, EVOLUTION_API_KEY e EVOLUTION_NUMERO do backend/.env.
No celular: WhatsApp > Aparelhos conectados > Conectar aparelho > Conectar com número de telefone,
e digite o código exibido. Também salva o QR Code em evolution-qrcode.png como alternativa.
"""

import base64
import json
import sys
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

ENV = Path(__file__).resolve().parent.parent / "backend" / ".env"


def ler_env():
    valores = {}
    for linha in ENV.read_text(encoding="utf-8").splitlines():
        linha = linha.strip()
        if linha and not linha.startswith("#") and "=" in linha:
            chave, valor = linha.split("=", 1)
            valores[chave.strip()] = valor.strip()
    return valores


def chamar(cfg, metodo, rota, corpo=None):
    dados = json.dumps(corpo).encode() if corpo is not None else None
    req = Request(cfg["EVOLUTION_API_URL"].rstrip("/") + rota, data=dados, method=metodo,
                  headers={"Content-Type": "application/json", "apikey": cfg["EVOLUTION_API_KEY"]})
    try:
        with urlopen(req, timeout=30) as resp:
            return resp.status, json.loads(resp.read() or b"{}")
    except HTTPError as erro:
        return erro.code, json.loads(erro.read() or b"{}")


def main():
    cfg = ler_env()
    faltando = [k for k in ("EVOLUTION_API_URL", "EVOLUTION_API_INSTANCE", "EVOLUTION_API_KEY", "EVOLUTION_NUMERO")
                if not cfg.get(k)]
    if faltando:
        sys.exit(f"Faltam no backend/.env: {', '.join(faltando)}")
    instancia, numero = cfg["EVOLUTION_API_INSTANCE"], cfg["EVOLUTION_NUMERO"]

    status, resp = chamar(cfg, "POST", "/instance/create", {
        "instanceName": instancia, "integration": "WHATSAPP-BAILEYS", "number": numero, "qrcode": True,
    })
    if status >= 300 and "already" not in json.dumps(resp).lower():
        sys.exit(f"Erro ao criar a instância ({status}): {resp}")

    status, estado = chamar(cfg, "GET", f"/instance/connectionState/{instancia}")
    if estado.get("instance", {}).get("state") == "open":
        print(f"Instância '{instancia}' já está conectada.")
        return

    status, resp = chamar(cfg, "GET", f"/instance/connect/{instancia}?number={numero}")
    if status >= 300:
        sys.exit(f"Erro ao gerar o pareamento ({status}): {resp}")
    codigo = resp.get("pairingCode")
    if codigo:
        print(f"Código de pareamento para +{numero}: {codigo}")
    qr = resp.get("base64") or ""
    if qr.startswith("data:image"):
        destino = Path("evolution-qrcode.png")
        destino.write_bytes(base64.b64decode(qr.split(",", 1)[1]))
        print(f"QR Code salvo em {destino.resolve()}")
    if not codigo and not qr:
        print(f"Resposta inesperada: {resp}")


if __name__ == "__main__":
    main()
