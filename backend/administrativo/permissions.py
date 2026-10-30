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


class IsPastoralManager(BasePermission):
    """Libera a gestão de pastorais a Admins, Párocos e Coordenadores."""

    message = "Apenas o Administrador, o Pároco ou um Coordenador pode gerenciar pastorais."

    def has_permission(self, request, view):
        perfis = _perfis(request.user)
        return any(
            perfil in perfis
            for perfil in (Perfil.ADMINISTRADOR, Perfil.PAROCO, Perfil.COORDENADOR)
        )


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


class IsAdminOrCoordenadorOfPastoral(BasePermission):
    """Libera Admins globalmente e Coordenadores apenas na própria pastoral."""

    message = "Você só pode gerenciar dados da pastoral que coordena."

    def has_permission(self, request, view):
        perfis = _perfis(request.user)
        return any(p in perfis for p in (Perfil.ADMINISTRADOR, Perfil.PAROCO, Perfil.COORDENADOR))

    def has_object_permission(self, request, view, obj):
        perfis = _perfis(request.user)
        if Perfil.ADMINISTRADOR in perfis or Perfil.PAROCO in perfis:
            return True
        return (
            Perfil.COORDENADOR in perfis
            and getattr(request.user, "pastoral_id", None) == getattr(obj, "pastoral_id", None)
        )


class PodeVisualizarMembro(BasePermission):
    """Pároco e Admin veem qualquer membro; o Coordenador só os da própria pastoral (UC 1.4, RN-06)."""

    message = "Você só pode visualizar membros da pastoral que coordena."

    def has_permission(self, request, view):
        perfis = _perfis(request.user)
        return any(p in perfis for p in (Perfil.ADMINISTRADOR, Perfil.PAROCO, Perfil.COORDENADOR))

    def has_object_permission(self, request, view, obj):
        perfis = _perfis(request.user)
        if Perfil.ADMINISTRADOR in perfis or Perfil.PAROCO in perfis:
            return True
        return getattr(request.user, "pastoral_id", None) == getattr(obj, "pastoral_id", None)


class IsAdmin(BasePermission):
    """Somente o Administrador."""

    message = "Apenas o Administrador pode realizar esta ação."

    def has_permission(self, request, view):
        return Perfil.ADMINISTRADOR in _perfis(request.user)
