"""使用整数分和整数评分，拒绝空白名称、越界分数与多余字段。"""

from typing import Annotated, Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator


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


class Decision(Input):
    action: Literal["buy", "wait", "drop"]
    paid_cents: Money | None = None
    bought_at: AwareDatetime | None = None
    hours: Hours | None = None

    @model_validator(mode="after")
    def validate_action(self):
        if self.action == "buy":
            if self.bought_at is None or self.paid_cents is None:
                raise ValueError("购买需要实付金额与时间")
        elif self.bought_at is not None or self.paid_cents is not None:
            raise ValueError("只有购买时可以填写实付金额与时间")
        if self.action != "wait" and self.hours is not None:
            raise ValueError("只有继续等待时可以修改时长")
        return self


class Rating(Input):
    stage: Literal["d3", "d7", "m1"]
    stars: int = Field(strict=True, ge=1, le=5)
