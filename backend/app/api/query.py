"""Query understanding API endpoint."""

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.auth import get_current_user
from app.auth.policy import UserContext
from app.query.schemas import QueryUnderstandingResult
from app.query.understanding import understand_query

router = APIRouter(prefix="/api/query", tags=["query"])


class QueryUnderstandRequest(BaseModel):
    query: str
    use_llm: bool = False


@router.post("/understand", response_model=QueryUnderstandingResult)
def understand_query_endpoint(
    req: QueryUnderstandRequest,
    user: UserContext = Depends(get_current_user),
) -> QueryUnderstandingResult:
    """Analyze and transform a user query while preserving user permissions."""
    return understand_query(req.query, user=user, use_llm=req.use_llm)
