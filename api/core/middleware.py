from core.utils.jurisdiction import get_request_jurisdiction


class JurisdictionMiddleware:
    """
    Attaches request.jurisdiction to every request.

    Sets request.jurisdiction via get_request_jurisdiction().
    Views can read request.jurisdiction without repeating the resolution logic.

    Does NOT enforce or gate anything. Annotation only.
    Gating remains in is_jurisdiction_active() and JurisdictionConfig.active.

    Positioned after AuthenticationMiddleware so request.user is populated.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        request.jurisdiction = get_request_jurisdiction(request)
        return self.get_response(request)
