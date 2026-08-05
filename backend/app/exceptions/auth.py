from app.exceptions.common import ConflictError, ForbiddenError, NotFoundError, UnauthorizedError, ValidationError


class DuplicateEmailError(ConflictError):
    detail = "User with this email already registered"


class UserNotFoundError(NotFoundError):
    detail = "User not found"


class InvalidOTPError(ValidationError):
    detail = "Invalid OTP code"


class OTPExpiredError(ValidationError):
    detail = "OTP code has expired"


class AccountAlreadyActiveError(ValidationError):
    detail = "Account is already active"


class InvalidCredentialsError(UnauthorizedError):
    detail = "Incorrect email or password"


class AccountDeactivatedError(ForbiddenError):
    detail = "Your account has been deactivated by an administrator."


class InvalidTokenError(UnauthorizedError):
    detail = "Could not validate credentials"


class MissingTokenError(UnauthorizedError):
    detail = "Authorization token is missing or invalid"
