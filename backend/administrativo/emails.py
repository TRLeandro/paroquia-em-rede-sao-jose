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


def enviar_boas_vindas_usuario(usuario):
    send_mail(
        subject="Paróquia em Rede: você agora é usuário",
        message=(
            f"Olá, {usuario.pessoa.nome_completo}.\n\n"
            "Sua conta de acesso foi criada. "
            "Para acessar o sistema, crie a sua senha em:\n"
            f"{link_definir_senha(usuario)}\n"
        ),
        from_email=None,
        recipient_list=[usuario.email],
    )


def enviar_aviso_troca_email(nome, email_anterior):
    """Avisa o endereço antigo quando a gestão troca o e-mail da conta."""
    send_mail(
        subject="Paróquia em Rede: e-mail de acesso alterado",
        message=(
            f"Olá, {nome}.\n\n"
            "O e-mail de acesso da sua conta no Paróquia em Rede foi alterado pela gestão de usuários. "
            "Este endereço não recebe mais os códigos de acesso, e as sessões abertas foram encerradas.\n\n"
            "Se você não reconhece essa alteração, procure a secretaria do Santuário."
        ),
        from_email=None,
        recipient_list=[email_anterior],
    )
