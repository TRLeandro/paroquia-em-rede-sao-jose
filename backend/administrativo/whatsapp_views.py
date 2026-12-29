"""Situação e reconexão do WhatsApp do sistema."""
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .permissions import PermissaoDaAcao
from .services import conexao_whatsapp, whatsapp


class WhatsAppStatusView(APIView):
    """GET /api/whatsapp/status/ (Pároco e Admin). ?atualizar=1 consulta a Evolution na hora."""

    permission_classes = [PermissaoDaAcao]

    @extend_schema(responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        modo_atual = whatsapp.modo_whatsapp()
        dados = conexao_whatsapp.estado_atual()
        if dados is None or request.query_params.get("atualizar") == "1" or dados.get("modo") != modo_atual:
            dados = conexao_whatsapp.verificar()
        return Response({**dados, "modo": dados.get("modo", modo_atual)})


class WhatsAppReconectarView(APIView):
    """POST /api/whatsapp/reconectar/ (só Admin): devolve o QR Code para parear o celular do sistema."""

    permission_classes = [PermissaoDaAcao]

    @extend_schema(request=None, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        dados = conexao_whatsapp.verificar()
        if dados["conectado"]:
            return Response({**dados, "qrcode": "", "codigo": ""})
        try:
            pareamento = whatsapp.get_cliente().conectar()
        except whatsapp.WhatsAppIndisponivel as erro:
            return Response({"detail": str(erro)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response({**dados, **pareamento})
