from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from app.models import ProductOut, ProductUpdate
from app.security import get_optional_user, require_admin
from app.services import product_service

router = APIRouter(prefix="/api/products", tags=["products"])


@router.get("", response_model=List[ProductOut])
def get_products(
    active_only: bool = Query(default=True),
    category: Optional[str] = Query(default=None),
    keyword: Optional[str] = Query(default=None),
    user: Optional[dict] = Depends(get_optional_user),
):
    # 只有管理員能看到已下架商品；其他人即使傳 active_only=false 也只會拿到上架中的商品
    is_admin = bool(user and user["role"] == "admin")
    return product_service.list_products(
        active_only=active_only or not is_admin,
        category=category,
        keyword=keyword,
    )


@router.patch("/{product_id}", response_model=ProductOut)
def patch_product(product_id: str, payload: ProductUpdate, _admin: dict = Depends(require_admin)):
    updated = product_service.edit_product(
        product_id=product_id,
        price=payload.price,
        is_active=payload.is_active,
    )
    if not updated:
        raise HTTPException(status_code=404, detail="找不到該產品")
    return updated
