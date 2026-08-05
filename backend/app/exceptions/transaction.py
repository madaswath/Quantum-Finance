from app.exceptions.common import NotFoundError, ValidationError


class TransactionNotFoundError(NotFoundError):
    detail = "Transaction not found"


class CategorizationRuleNotFoundError(NotFoundError):
    detail = "Categorization rule not found"


class NoFieldsToUpdateError(ValidationError):
    detail = "No fields provided to update"
