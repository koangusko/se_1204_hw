"""Vercel 進入點。

Vercel 會在專案根目錄尋找名為 app 的 FastAPI 實例。
實際程式在 backend/app/ 底下，並以 `from app.xxx import ...` 互相匯入，
所以先把 backend/ 加進 sys.path，再匯入真正的 app。

本機開發照舊：cd backend && uvicorn app.main:app --reload --port 8000
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "backend"))

from app.main import app  # noqa: E402,F401
