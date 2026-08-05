from app.exceptions.common import ForbiddenError, InternalServiceError


class PremiumRequiredError(ForbiddenError):
    detail = "Premium subscription required to access AI Fiduciary Advisor insights."


class AIServiceError(InternalServiceError):
    def __init__(self, message: str):
        super().__init__(message)


class AIConfigurationError(InternalServiceError):
    detail = "GROQ_API_KEY not configured in env"
