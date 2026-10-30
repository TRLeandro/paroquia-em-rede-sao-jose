"""#S1-BE-01 — Setup da Arquitetura Django REST, PostgreSQL, Docker e drf-spectacular.

Critérios de aceite:
- Acesso à rota /api/docs/ exibe a interface gráfica do Swagger.
- Conexão com o banco PostgreSQL testada via migrate.
Checklist: CORS para http://localhost:4200; OpenAPI em /api/schema/; .env.example.
"""

from pathlib import Path

from django.conf import settings
from django.test import SimpleTestCase

from ..base import issue

BACKEND = Path(settings.BASE_DIR) if hasattr(settings, "BASE_DIR") else Path.cwd()


@issue("s1-be-01", "api")
class SetupTest(SimpleTestCase):
    def test_swagger_em_api_docs(self):
        r = self.client.get("/api/docs/")
        self.assertEqual(r.status_code, 200)
        self.assertIn(b"swagger", r.content.lower())

    def test_schema_openapi_em_api_schema(self):
        r = self.client.get("/api/schema/")
        self.assertEqual(r.status_code, 200)
        self.assertIn(b"openapi", r.content)

    def test_cors_libera_o_frontend_angular(self):
        r = self.client.options("/api/docs/", HTTP_ORIGIN="http://localhost:4200",
                                HTTP_ACCESS_CONTROL_REQUEST_METHOD="GET")
        self.assertEqual(r.headers.get("Access-Control-Allow-Origin"), "http://localhost:4200")

    def test_cors_bloqueia_origem_desconhecida(self):
        r = self.client.options("/api/docs/", HTTP_ORIGIN="http://site-malicioso.com",
                                HTTP_ACCESS_CONTROL_REQUEST_METHOD="GET")
        self.assertIsNone(r.headers.get("Access-Control-Allow-Origin"))

    def test_banco_configurado_e_postgresql(self):
        engine = settings.DATABASES["default"]["ENGINE"]
        self.assertIn("postgresql", engine, "a issue pede PostgreSQL 16 (docker-compose)")

    def test_env_example_existe(self):
        self.assertTrue((BACKEND / ".env.example").exists(), f"{BACKEND / '.env.example'} não encontrado")

    def test_docker_compose_existe(self):
        raiz = BACKEND.parent
        self.assertTrue(
            any((p / n).exists() for p in (BACKEND, raiz) for n in ("docker-compose.yml", "compose.yml")),
            "docker-compose.yml com PostgreSQL não encontrado",
        )
