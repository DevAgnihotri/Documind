"""Authentication and user-context API endpoints."""

from typing import Any, Dict, List

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel

from app.auth.policy import UserContext
from app.auth.security import create_access_token, decode_access_token, verify_password
from app.db.database import SessionLocal
from app.db.models import User

router = APIRouter(prefix="/api/auth", tags=["auth"])


class LoginRequest(BaseModel):
    username: str
    password: str


def get_current_user(authorization: str = Header(default="")) -> UserContext:
    """Resolve and verify the current user from Bearer token (never trust client headers)."""
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer token")
    token = authorization.removeprefix("Bearer ").strip()
    payload = decode_access_token(token)
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.username == payload.get("sub"), User.is_active == 1).first()
        if user is None:
            raise HTTPException(status_code=401, detail="User not found or inactive")
        return UserContext(
            username=user.username,
            role=user.role,
            department=user.department,
            region=user.region,
        )
    finally:
        db.close()


@router.post("/login")
def login(req: LoginRequest) -> Dict[str, Any]:
    """Authenticate user and issue a signed bearer token."""
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.username == req.username, User.is_active == 1).first()
        if user is None or not verify_password(req.password, user.password_hash):
            raise HTTPException(status_code=401, detail="Invalid username or password")
        token = create_access_token({"sub": user.username, "role": user.role, "department": user.department})
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "username": user.username,
                "full_name": user.full_name,
                "role": user.role,
                "department": user.department,
                "region": user.region,
            },
        }
    finally:
        db.close()


@router.get("/me")
def me(user: UserContext = Depends(get_current_user)) -> Dict[str, Any]:
    """Return the authenticated user's resolved RBAC/ABAC context."""
    return {
        "username": user.username,
        "role": user.role,
        "department": user.department,
        "region": user.region,
    }


@router.get("/users")
def list_demo_users(user: UserContext = Depends(get_current_user)) -> List[Dict[str, Any]]:
    """List demo users (without password hashes); restricted to admin and manager roles."""
    if user.role not in {"admin", "manager"}:
        raise HTTPException(status_code=403, detail="Insufficient permissions to list users")
    db = SessionLocal()
    try:
        users = db.query(User).all()
        return [
            {
                "username": u.username,
                "full_name": u.full_name,
                "role": u.role,
                "department": u.department,
                "region": u.region,
            }
            for u in users
        ]
    finally:
        db.close()
