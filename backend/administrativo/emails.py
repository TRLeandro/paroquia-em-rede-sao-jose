"""E-mails de senha: link para o usuário criar ou redefinir a própria senha."""

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode


def link_definir_senha(usuario):
    uid = urlsafe_base64_encode(force_bytes(usuario.pk))
    token = default_token_generator.make_token(usuario)
    return f"{settings.FRONTEND_URL.rstrip('/')}/definir-senha?uid={uid}&token={token}"


def enviar_recuperacao_de_senha(usuario):
    send_mail(
        subject="Paróquia em Rede: recuperação de senha",
        message=(
            f"Olá, {usuario.pessoa.nome_completo}.\n\n"
            "Recebemos um pedido para redefinir a sua senha. Para criar uma nova senha, acesse:\n"
            f"{link_definir_senha(usuario)}\n\n"
            "Se você não fez esse pedido, ignore este e-mail."
        ),
        from_email=None,
        recipient_list=[usuario.email],
    )


def enviar_boas_vindas_coordenador(usuario):
    send_mail(
        subject="Paróquia em Rede: você agora é Coordenador",
        message=(
            f"Olá, {usuario.pessoa.nome_completo}.\n\n"
            f"Você foi promovido a Coordenador da pastoral {usuario.pastoral}. "
            "Para acessar o sistema, crie a sua senha em:\n"
            f"{link_definir_senha(usuario)}\n"
        ),
        from_email=None,
        recipient_list=[usuario.email],
    )
