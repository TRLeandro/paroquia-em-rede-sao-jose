"""Backend de e-mail que envia de verdade e também mostra a mensagem no terminal (só em DEBUG)."""

from django.conf import settings
from django.core.mail import get_connection
from django.core.mail.backends.base import BaseEmailBackend
from django.core.mail.backends.console import EmailBackend as ConsoleEmailBackend


class EspelhoTerminalEmailBackend(BaseEmailBackend):
    def __init__(self, fail_silently=False, **kwargs):
        super().__init__(fail_silently=fail_silently)
        self.real = get_connection(settings.EMAIL_BACKEND_REAL, fail_silently=fail_silently, **kwargs)
        self.console = ConsoleEmailBackend(fail_silently=True)

    def open(self):
        return self.real.open()

    def close(self):
        self.real.close()

    def send_messages(self, email_messages):
        self.console.send_messages(email_messages)
        return self.real.send_messages(email_messages)
