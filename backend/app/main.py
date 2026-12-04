import mimetypes
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from app.db import USE_POSTGRES, init_database
from app.routers import auth, inquiries, products

# Vercel 的執行環境沒有系統 mime.types，Python 不認得 .webp，會回 application/octet-stream
# 導致瀏覽器不顯示圖片；在這裡明確註冊
mimetypes.add_type("image/webp", ".webp")

ROOT_DIR = Path(__file__).resolve().parents[2]
FRONTEND_DIR = ROOT_DIR / "frontend"
SPA_INDEX = FRONTEND_DIR / "index.html"

# SPA 前端路由：這些網址都回傳同一份 index.html，由前端 router 決定顯示哪個畫面
SPA_ROUTES = ["/", "/inquiry", "/admin"]
# 舊版 MPA 網址導向新路由，避免舊連結失效
LEGACY_PAGES = {"/index.html": "/", "/inquiry.html": "/inquiry", "/admin.html": "/admin"}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_database()
    yield


app = FastAPI(
    title="Aero 產品平台 API",
    version="2.0.0",
    lifespan=lifespan,
)

# 前後端同源部署，不需要開放跨網域；保留 CORS 但不允許帶憑證
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(products.router)
app.include_router(inquiries.router)
app.include_router(auth.router)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "database_mode": "postgresql" if USE_POSTGRES else "memory_fallback",
    }


def _spa_index():
    # no-cache：重新部署後，瀏覽器會拿到最新的 index.html
    return FileResponse(SPA_INDEX, headers={"Cache-Control": "no-cache"})


for _path in SPA_ROUTES:
    app.add_api_route(_path, _spa_index, methods=["GET"], include_in_schema=False)

for _old, _new in LEGACY_PAGES.items():
    app.add_api_route(
        _old,
        (lambda target: lambda: RedirectResponse(url=target, status_code=301))(_new),
        methods=["GET"],
        include_in_schema=False,
    )

app.mount("/", StaticFiles(directory=str(FRONTEND_DIR)), name="frontend")
