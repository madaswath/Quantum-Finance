from app.exceptions.common import NotFoundError, ValidationError


class ProfileNotFoundError(NotFoundError):
    detail = "UserProfile not found"


class InsufficientBalanceError(ValidationError):
    def __init__(self, tier: str, cost: int, balance):
        super().__init__(
            f"Insufficient wallet balance. Subscription to {tier} costs ₹{cost}, "
            f"but your balance is ₹{balance}."
        )
