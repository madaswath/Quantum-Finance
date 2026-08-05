class AppError(Exception):
    """Base application exception mapped to HTTP responses by FastAPI handlers."""

    status_code: int = 400
    detail: str = "An error occurred"

    def __init__(self, detail: str | None = None):
        if detail is not None:
            self.detail = detail
        super().__init__(self.detail)


class NotFoundError(AppError):
    status_code = 404


class ValidationError(AppError):
    status_code = 400


class ForbiddenError(AppError):
    status_code = 403


class UnauthorizedError(AppError):
    status_code = 401


class ConflictError(AppError):
    status_code = 409


class InternalServiceError(AppError):
    status_code = 500
