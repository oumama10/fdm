class SecurityHeadersMiddleware:
    """
    Adds security-related HTTP response headers that Django does not set by
    default. Applied to every response regardless of status code.

    Headers set:
      X-Content-Type-Options   — prevents MIME-type sniffing
      Referrer-Policy          — limits referrer leakage on cross-origin nav
      Permissions-Policy       — disables unused browser features
      Content-Security-Policy  — restricts resource origins to 'self';
                                  unsafe-inline is required for Tailwind's
                                  runtime style injection in the SPA build
    """

    _CSP = (
        "default-src 'self'; "
        "script-src 'self'; "
        "style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data: blob:; "
        "font-src 'self' data:; "
        "connect-src 'self'; "
        "frame-ancestors 'none';"
    )

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        response.setdefault("X-Content-Type-Options", "nosniff")
        response.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.setdefault("Permissions-Policy", "geolocation=(), microphone=(), camera=()")
        response.setdefault("Content-Security-Policy", self._CSP)
        return response
