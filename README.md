# Aero 產品平台（SPA 重構版）

Jack（產品展示）與 Merry（客戶詢價）合併的產品平台。由課堂提供的 MPA 初始版（Week13 課堂範例2）
重構為共用 App Shell 的 SPA，修正 Bug、接上 Neon PostgreSQL，並部署到 Vercel。

## 技術架構
- **Frontend**：原生 HTML / CSS / JavaScript（ES Modules，無 Build Step），History API SPA Router
- **Backend**：Python / FastAPI（`Router -> Service -> Repository` 分層）
- **Database**：PostgreSQL on Neon（psycopg）；未設定 `DATABASE_URL` 時自動改用記憶體暫存模式
- **Deploy**：Vercel（FastAPI preset，進入點為根目錄 `main.py`）

```
├── main.py                 Vercel 進入點（轉接到 backend/app/main.py）
├── vercel.json             指定 FastAPI framework preset
├── backend/app/
│   ├── main.py             FastAPI app、SPA 路由（/、/inquiry、/admin 都回傳 index.html）
│   ├── security.py         登入 token（HMAC 簽章）與 admin 權限檢查
│   ├── routers/ services/ repositories/
│   └── db.py               Neon pooled / 直連兩種連線
├── frontend/
│   ├── index.html          唯一的 HTML：共用 Header、導覽列、User Panel
│   ├── js/router.js        SPA Router（History API）
│   ├── js/store.js         共用狀態：登入、詢價暫存清單、篩選條件
│   ├── js/api.js           fetch 包裝：自動帶 token、統一錯誤處理
│   └── js/views/           products / inquiry / admin 三個畫面
└── database/               schema.sql、seed.sql（啟動時自動執行，可重複執行）
```

## 本機啟動
```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # 填入 Neon 連線字串，或用 `neon env pull` 自動產生
cd backend
uvicorn app.main:app --reload --port 8000
```
開啟 http://127.0.0.1:8000/ ，`GET /api/health` 回傳 `"database_mode": "postgresql"` 代表已連上 Neon。

示範帳號：`jack` / `aero123`、`merry` / `aero123`（管理員）、`guest` / `guest123`（客戶）

## Bug 修復紀錄
| # | 問題 | 原因 | 修正 |
|---|---|---|---|
| 1 | 詢價試算金額錯誤（字串串接） | 輸入框的值是字串，總金額又直接採用前端送來的數字 | 前端先轉成整數再試算；後端依資料庫定價重算總金額，不採用前端數值 |
| 2 | 下架商品仍可被詢價 | 只有前端隱藏，後端建立詢價單時沒有檢查上架狀態 | 後端拒絕下架商品的詢價單；公開商品 API 一律只回傳上架商品 |
| 3 | 登入一律失敗（422） | 前端送出 `account`，後端要求 `username` | 欄位名稱改為 `username` |

## 其他改善
- **權限**：修改定價、上下架、回覆詢價需要管理員 token，後端回 401 / 403
- **XSS**：所有資料經跳脫後才放進畫面
- **個資**：公開詢價清單不顯示客戶 email 與備註
- **時間**：建立時間以台灣時間（Asia/Taipei）顯示
- **密鑰**：`.env` 不進 Git；`database/init_db.py` 改從環境變數讀取連線字串

## MPA 到 SPA
| MPA（初始版） | SPA（重構後） |
|---|---|
| 三份 HTML，各自的 Header 與顏色 | 一份 index.html，共用 App Shell |
| 換頁整頁重載，暫存清單與篩選條件遺失 | 只替換主內容區，狀態保留 |
| 網址 /index.html、/inquiry.html、/admin.html | /、/inquiry、/admin（舊網址 301 導向） |
| 重新整理即重新登入 | 登入 token 存在 localStorage，重新整理仍保持登入 |

## 部署（Vercel）
1. 在 Vercel 匯入此 GitHub Repo（Framework Preset：FastAPI，由 `vercel.json` 指定）
2. Environment Variables 設定 `DATABASE_URL`（Neon pooled）與 `DATABASE_URL_UNPOOLED`（Neon 直連）
3. Deploy 後開啟 `/api/health`，確認回傳 `postgresql`
