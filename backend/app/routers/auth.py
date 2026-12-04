from fastapi import APIRouter, Depends, HTTPException
from app.models import LoginOut, LoginRequest, UserOut
from app.repositories import user_repo
from app.security import create_token, require_user

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=LoginOut)
def login(payload: LoginRequest):
    user = user_repo.find_user(payload.username.strip(), payload.password)
    if not user:
        raise HTTPException(status_code=401, detail="帳號或密碼錯誤")
    return {**user, "token": create_token(user)}


@router.get("/me", response_model=UserOut)
def me(user: dict = Depends(require_user)):
    """前端重新整理頁面時，用來確認手上的 token 是否仍有效。"""
    return user
