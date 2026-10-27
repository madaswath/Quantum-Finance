from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.services.command_service import execute_command

router = APIRouter(prefix="/commands", tags=["Commands"])


class CommandRequest(BaseModel):
    command_type: str
    payload: dict = {}


@router.post("/execute")
def run_command(
    body: CommandRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return execute_command(
        db,
        user_id=current_user["user_id"],
        command_type=body.command_type,
        payload=body.payload,
        source="command_api",
    )
