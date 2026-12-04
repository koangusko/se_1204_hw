from typing import Literal, Optional
from pydantic import BaseModel, Field

InquiryStatus = Literal["待處理", "報價中", "已回覆", "已結案"]


class ProductOut(BaseModel):
    id: str
    name: str
    category: str
    price: int
    specs: str
    image_url: str
    is_active: bool


class ProductUpdate(BaseModel):
    price: Optional[int] = Field(default=None, ge=0)
    is_active: Optional[bool] = None


class InquiryCreate(BaseModel):
    customer_name: str = Field(..., min_length=1, max_length=100)
    company: str = Field(..., min_length=1, max_length=120)
    email: str = Field(..., min_length=3, max_length=120, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    product_id: str
    quantity: int = Field(..., ge=1, le=10000)
    # 舊版前端會送 estimated_total；為了相容仍接受，但後端一律自行重算，不採用此值
    estimated_total: Optional[int] = None
    notes: str = Field(default="", max_length=1000)


class InquiryReplyUpdate(BaseModel):
    status: InquiryStatus
    admin_reply: str = Field(default="", max_length=2000)


class InquiryPublicOut(BaseModel):
    """公開的詢價追蹤清單：不含客戶 email。"""
    id: int
    customer_name: str
    company: str
    product_id: str
    product_name: str = ""
    quantity: int
    estimated_total: int
    status: str
    admin_reply: str
    created_at: str


class InquiryOut(InquiryPublicOut):
    """管理員與送出者本人看到的完整資料。"""
    email: str
    notes: str


class LoginRequest(BaseModel):
    username: str
    password: str


class UserOut(BaseModel):
    username: str
    display_name: str
    role: str


class LoginOut(UserOut):
    token: str
