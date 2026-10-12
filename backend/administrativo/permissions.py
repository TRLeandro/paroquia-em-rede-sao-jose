"""Permissões DRF por perfil (#S1-BE-02)."""

from rest_framework.permissions import BasePermission

from .models import Perfil


def _perfis(user):
    if not (user and getattr(user, "is_authenticated", False)):
        return ()
    return getattr(user, "perfis", None) or ()


class IsPadreOrAdmin(BasePermission):
    """Libera apenas quem tem perfil Pároco ou Administrador."""

    message = "Apenas o Pároco ou o Administrador pode realizar esta ação."

    def has_permission(self, request, view):
        perfis = _perfis(request.user)
        return Perfil.PAROCO in perfis or Perfil.ADMINISTRADOR in perfis


class IsCoordenadorOfPastoral(BasePermission):
    """Libera o Coordenador apenas para objetos da pastoral que ele coordena.

    O objeto precisa ter ``pastoral_id`` (ex.: Membro, EscalaMes).
    """

    message = "Você só pode gerenciar dados da pastoral que coordena."

    def _pastoral_coordenada(self, user):
        if Perfil.COORDENADOR not in _perfis(user):
            return None
        return getattr(user, "pastoral_id", None)

    def has_permission(self, request, view):
        return self._pastoral_coordenada(request.user) is not None

    def has_object_permission(self, request, view, obj):
        pastoral_id = self._pastoral_coordenada(request.user)
        return pastoral_id is not None and getattr(obj, "pastoral_id", None) == pastoral_id
