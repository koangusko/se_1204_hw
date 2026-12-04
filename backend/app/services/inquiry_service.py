from typing import List, Optional
from app.repositories import inquiry_repo, product_repo

SHIPPING_FEE = 150  # 固定物流處理費（NT$）


def calculate_total(unit_price: int, quantity: int) -> int:
    """預估總金額 = 單價 x 數量 + 固定物流處理費，一律以整數計算。"""
    return int(unit_price) * int(quantity) + SHIPPING_FEE


def list_inquiries() -> List[dict]:
    return inquiry_repo.fetch_inquiries()


def create_inquiry(payload: dict) -> dict:
    product = product_repo.fetch_product_by_id(payload["product_id"])
    if not product:
        raise ValueError(f"找不到產品編號 {payload['product_id']}")
    # Bug #2：下架商品不可再被詢價（前端選單已隱藏，後端也要擋，避免直接呼叫 API 繞過）
    if not product["is_active"]:
        raise ValueError(f"產品 {payload['product_id']} 已下架，無法詢價")

    data = dict(payload)
    # Bug #1：總金額由後端依資料庫中的定價重新計算，不信任前端傳來的數字
    data["estimated_total"] = calculate_total(product["price"], payload["quantity"])
    return inquiry_repo.insert_inquiry(data)


def reply_inquiry(inquiry_id: int, status: str, admin_reply: str) -> Optional[dict]:
    return inquiry_repo.update_inquiry_reply(inquiry_id, status=status, admin_reply=admin_reply)
