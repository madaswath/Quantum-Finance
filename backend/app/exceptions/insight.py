from app.exceptions.common import NotFoundError


class InsightNotFoundError(NotFoundError):
    detail = "Insight not found."
