from rest_framework.views import APIView
from rest_framework.response import Response
from apps.core.permissions import IsGestionnaireOrAdmin
from .services import chat_with_tools


class ChatQueryView(APIView):
    permission_classes = [IsGestionnaireOrAdmin]

    def post(self, request):
        message = request.data.get("message", "").strip()
        if not message:
            return Response({"error": "Message requis."}, status=400)

        llm_response = chat_with_tools(message)

        return Response({
            "message": message,
            "response": llm_response,
        })
