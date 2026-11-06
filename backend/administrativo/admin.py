from django.contrib import admin

from .models import CelebracaoLiturgica, FuncaoPastoral, Pastoral, Pessoa, Usuario


@admin.register(Pessoa)
class PessoaAdmin(admin.ModelAdmin):
    list_display = ["nome_completo", "telefone", "data_nascimento", "ativo"]
    list_filter = ["ativo"]
    search_fields = ["nome_completo", "telefone"]
    readonly_fields = ["data_cadastro", "data_atualizacao", "version"]


@admin.register(Pastoral)
class PastoralAdmin(admin.ModelAdmin):
    list_display = ["nome"]
    search_fields = ["nome"]
    readonly_fields = ["data_cadastro", "data_atualizacao", "version"]


@admin.register(Usuario)
class UsuarioAdmin(admin.ModelAdmin):
    """Logins são criados pela promoção (API) ou pelo comando criar_administrador."""

    list_display = ["email", "pessoa", "perfis", "pastoral", "last_login"]
    list_filter = ["pastoral"]
    search_fields = ["email", "pessoa__nome_completo"]
    fields = ["pessoa", "email", "perfis", "pastoral", "is_superuser", "last_login",
              "data_cadastro", "data_atualizacao", "version"]
    readonly_fields = ["pessoa", "last_login", "data_cadastro", "data_atualizacao", "version"]

    def has_add_permission(self, request):
        return False


@admin.register(FuncaoPastoral)
class FuncaoPastoralAdmin(admin.ModelAdmin):
    list_display = ["nome", "pastoral", "ativa"]
    list_filter = ["pastoral", "ativa"]
    search_fields = ["nome"]


@admin.register(CelebracaoLiturgica)
class CelebracaoLiturgicaAdmin(admin.ModelAdmin):
    list_display = ["data", "nome", "cor_liturgica", "grau", "padrao"]
    list_filter = ["cor_liturgica", "grau", "padrao"]
    search_fields = ["nome"]
    date_hierarchy = "data"
