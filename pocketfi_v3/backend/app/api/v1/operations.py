from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.services.operation_service import get_operation, revert_operation, serialize_operation

router = APIRouter(prefix="/operations", tags=["Reversible Operations"])


@router.get("/{operation_id}")
def get_operation_status(
    operation_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    op = get_operation(db, current_user["user_id"], operation_id)
    if not op:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Operation not found.")
    db.commit()
    return serialize_operation(op)


@router.post("/{operation_id}/revert")
def revert_operation_endpoint(
    operation_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Idempotent revert within the configured undo window (default 15s)."""
    return revert_operation(db, current_user["user_id"], operation_id)
