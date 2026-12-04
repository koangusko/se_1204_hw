from typing import List, Optional, Union
from fastapi import APIRouter, Depends, HTTPException
from app.models import InquiryCreate, InquiryOut, InquiryPublicOut, InquiryReplyUpdate
from app.security import get_optional_user, require_admin
from app.services import inquiry_service

router = APIRouter(prefix="/api/inquiries", tags=["inquiries"])


@router.get("", response_model=Union[List[InquiryOut], List[InquiryPublicOut]])
def get_inquiries(user: Optional[dict] = Depends(get_optional_user)):
    rows = inquiry_service.list_inquiries()
    if user and user["role"] == "admin":
        return [InquiryOut(**r) for r in rows]
    # 非管理員只拿到不含 email、備註的公開欄位
    return [InquiryPublicOut(**r) for r in rows]


@router.post("", response_model=InquiryOut, status_code=201)
def post_inquiry(payload: InquiryCreate):
    try:
        return inquiry_service.create_inquiry(payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.patch("/{inquiry_id}", response_model=InquiryOut)
def patch_inquiry(inquiry_id: int, payload: InquiryReplyUpdate, _admin: dict = Depends(require_admin)):
    updated = inquiry_service.reply_inquiry(
        inquiry_id=inquiry_id,
        status=payload.status,
        admin_reply=payload.admin_reply,
    )
    if not updated:
        raise HTTPException(status_code=404, detail="找不到該筆詢價單")
    return updated
