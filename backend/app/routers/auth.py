"""Authentication and user profile endpoints."""

from datetime import datetime, timezone
import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.database import db_session
from app.schemas import (
    AuthResponse,
    UpdateProfileRequest,
    UserLoginRequest,
    UserRegisterRequest,
    UserResponse,
)
from app.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _row_to_user(row: sqlite3.Row | dict[str, Any]) -> UserResponse:
    return UserResponse(
        id=row["id"],
        full_name=row["full_name"],
        email=row["email"],
        target_role=row["target_role"],
        experience_level=row["experience_level"],
        created_at=row["created_at"],
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegisterRequest) -> AuthResponse:
    """Register a new user account and return an access token."""
    now_iso = datetime.now(timezone.utc).isoformat()
    password_hash = hash_password(payload.password)

    with db_session() as conn:
        existing = conn.execute(
            "SELECT id FROM users WHERE email = ?",
            (payload.email,),
        ).fetchone()
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists.",
            )

        cursor = conn.execute(
            """
            INSERT INTO users (full_name, email, password_hash, target_role, experience_level, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                payload.full_name.strip(),
                payload.email,
                password_hash,
                payload.target_role.strip(),
                payload.experience_level.strip(),
                now_iso,
            ),
        )
        user_id = cursor.lastrowid
        row = conn.execute(
            "SELECT id, full_name, email, target_role, experience_level, created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()

    token = create_access_token(user_id=row["id"], email=row["email"])
    return AuthResponse(access_token=token, user=_row_to_user(row))


@router.post("/login", response_model=AuthResponse)
def login(payload: UserLoginRequest) -> AuthResponse:
    """Authenticate user credentials and return a JWT access token."""
    with db_session() as conn:
        row = conn.execute(
            """
            SELECT id, full_name, email, password_hash, target_role, experience_level, created_at
            FROM users WHERE email = ?
            """,
            (payload.email,),
        ).fetchone()

    if row is None or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_access_token(user_id=row["id"], email=row["email"])
    return AuthResponse(access_token=token, user=_row_to_user(row))


@router.get("/me", response_model=UserResponse)
def get_me(current_user: dict[str, Any] = Depends(get_current_user)) -> UserResponse:
    """Return the currently authenticated user's profile."""
    return _row_to_user(current_user)


@router.patch("/me", response_model=UserResponse)
def update_me(
    payload: UpdateProfileRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> UserResponse:
    """Update the authenticated user's profile preferences."""
    full_name = payload.full_name.strip() if payload.full_name else current_user["full_name"]
    target_role = (
        payload.target_role.strip() if payload.target_role else current_user["target_role"]
    )
    experience_level = (
        payload.experience_level.strip()
        if payload.experience_level
        else current_user["experience_level"]
    )

    with db_session() as conn:
        conn.execute(
            """
            UPDATE users
            SET full_name = ?, target_role = ?, experience_level = ?
            WHERE id = ?
            """,
            (full_name, target_role, experience_level, current_user["id"]),
        )
        row = conn.execute(
            "SELECT id, full_name, email, target_role, experience_level, created_at FROM users WHERE id = ?",
            (current_user["id"],),
        ).fetchone()

    return _row_to_user(row)
