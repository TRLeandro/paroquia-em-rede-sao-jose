from django.contrib import admin

from .models import CelebracaoLiturgica, FuncaoPastoral, Pastoral, Pessoa, Usuario


@admin.register(Pessoa)
class PessoaAdmin(admin.ModelAdmin):
    def get_queryset(self, request):
        return super().get_queryset(request).exclude(usuario__is_superuser=True)

    def has_change_permission(self, request, obj=None):
        return bool(obj is None or not Usuario.objects.filter(pessoa=obj, is_superuser=True).exists())

    def has_delete_permission(self, request, obj=None):
        return bool(obj is None or not Usuario.objects.filter(pessoa=obj, is_superuser=True).exists())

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
    list_display = ["email", "pessoa", "conta_ativa", "last_login"]
    readonly_fields = ["pessoa", "email", "conta_ativa", "last_login"]
    fields = readonly_fields

    def get_queryset(self, request):
        return super().get_queryset(request).filter(is_superuser=False)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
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
