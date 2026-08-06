from app.exceptions.common import NotFoundError


class NotificationNotFoundError(NotFoundError):
    detail = "Notification not found."
