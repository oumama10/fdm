from rest_framework.pagination import BasePagination, PageNumberPagination
from rest_framework.response import Response


class StandardResultsSetPagination(PageNumberPagination):
    page_size = 50
    page_size_query_param = 'page_size'
    max_page_size = 1000


class HardCapPagination(BasePagination):
    """
    Caps list-endpoint results at `max_results` without changing the response
    shape — still returns a bare JSON array, not a {count, next, previous,
    results} envelope. Set as the DRF-wide default so unbounded querysets
    can't be returned in full, while staying compatible with frontend code
    that expects raw arrays.

    Trade-off: truncation is silent — clients get no count/next/previous
    signal that more rows exist beyond the cap. Endpoints that need real
    pagination UX should set pagination_class = StandardResultsSetPagination
    explicitly instead.
    """

    max_results = 1000

    def paginate_queryset(self, queryset, request, view=None):
        return list(queryset[: self.max_results])

    def get_paginated_response(self, data):
        return Response(data)
