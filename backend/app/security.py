"""簡易登入 token：HMAC-SHA256 簽章，不需額外套件。

token = base64url(payload JSON) + "." + base64url(HMAC 簽章)
payload 內含 username、role、到期時間；伺服器不需要保存 session，
Vercel 上多個 Function 實例只要共用同一把金鑰就能互相驗證。
"""
import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Optional

from fastapi import Depends, Header, HTTPException

from app.db import DATABASE_URL

TOKEN_TTL_SECONDS = 8 * 60 * 60  # 8 小時


def _load_secret() -> bytes:
    # 1. 優先使用 AUTH_SECRET
    # 2. 有資料庫時由連線字串推導：同一環境的所有實例都相同，又不會出現在程式碼裡
    # 3. 記憶體模式：每次啟動隨機產生（重啟後需要重新登入）
    explicit = os.getenv("AUTH_SECRET", "").strip()
    if explicit:
        return explicit.encode("utf-8")
    if DATABASE_URL:
        return hashlib.sha256(("aero-auth|" + DATABASE_URL).encode("utf-8")).digest()
    return secrets.token_bytes(32)


_SECRET = _load_secret()


def _b64encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64decode(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def _sign(body: str) -> str:
    return _b64encode(hmac.new(_SECRET, body.encode("ascii"), hashlib.sha256).digest())


def create_token(user: dict) -> str:
    payload = {
        "u": user["username"],
        "n": user["display_name"],
        "r": user["role"],
        "exp": int(time.time()) + TOKEN_TTL_SECONDS,
    }
    body = _b64encode(json.dumps(payload, ensure_ascii=False).encode("utf-8"))
    return f"{body}.{_sign(body)}"


def verify_token(token: str) -> Optional[dict]:
    try:
        body, signature = token.split(".", 1)
        if not hmac.compare_digest(signature, _sign(body)):
            return None
        payload = json.loads(_b64decode(body))
        if int(payload.get("exp", 0)) < time.time():
            return None
        return {"username": payload["u"], "display_name": payload["n"], "role": payload["r"]}
    except (ValueError, KeyError, TypeError):
        return None


def get_optional_user(authorization: Optional[str] = Header(default=None)) -> Optional[dict]:
    """有帶有效 token 就回傳使用者，沒帶或無效回傳 None（給公開 API 判斷權限用）。"""
    if not authorization or not authorization.startswith("Bearer "):
        return None
    return verify_token(authorization[len("Bearer "):].strip())


def require_user(user: Optional[dict] = Depends(get_optional_user)) -> dict:
    if not user:
        raise HTTPException(status_code=401, detail="請先登入")
    return user


def require_admin(user: dict = Depends(require_user)) -> dict:
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="需要管理員權限")
    return user
