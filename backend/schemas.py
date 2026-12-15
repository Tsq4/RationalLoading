"""使用整数分和整数评分，拒绝空白名称、越界分数与多余字段。"""

from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, model_validator


Name = Annotated[str, Field(min_length=1, max_length=60)]
Reason = Annotated[str, Field(max_length=300)]
Money = Annotated[int, Field(strict=True, ge=0, le=999_999_999)]
Hours = Annotated[int, Field(strict=True, ge=1, le=720)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class HeartScore(Input):
    score: int = Field(strict=True, ge=0, le=100)


class NewWish(HeartScore):
    name: Name
    category: str = Field(min_length=1, max_length=20)
    price_cents: Money
    reason: Reason = ""
    hours: Hours | None = None


class EditWish(Input):
    name: Name | None = None
    price_cents: Money | None = None
    reason: Reason | None = None

    @model_validator(mode="after")
    def valid_change(self):
        changes = self.model_dump(exclude_unset=True)
        if not changes or None in changes.values():
            raise ValueError("请提供要修改的名称、价格或理由")
        return self
