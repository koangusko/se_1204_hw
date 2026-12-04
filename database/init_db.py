"""在本機 PostgreSQL 建立 aero_platform 資料庫（使用 Neon 時不需要執行）。

連線字串從環境變數 ADMIN_DATABASE_URL 讀取，不寫在程式碼裡，例如：
    ADMIN_DATABASE_URL="postgresql://postgres:<密碼>@127.0.0.1:5433/postgres" python database/init_db.py
"""
import os
import sys

import psycopg


def main():
    conn_str = os.getenv("ADMIN_DATABASE_URL", "").strip()
    if not conn_str:
        print("[ERROR] 請先設定環境變數 ADMIN_DATABASE_URL（指向本機 PostgreSQL 的 postgres 資料庫）。")
        sys.exit(1)

    conn = psycopg.connect(conn_str, autocommit=True, connect_timeout=5)
    with conn.cursor() as cur:
        cur.execute("SELECT 1 FROM pg_database WHERE datname = %s", ("aero_platform",))
        if not cur.fetchone():
            cur.execute("CREATE DATABASE aero_platform")
            print("[OK] Created database aero_platform")
        else:
            print("[OK] Database aero_platform already exists")
    conn.close()


if __name__ == "__main__":
    main()
