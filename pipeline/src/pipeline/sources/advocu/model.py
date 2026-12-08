from datetime import UTC, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

ONBOARDED_TAG = "Technovation WTM"
# Opt-in consent: only members carrying this Advocu tag appear on the public map.
MAP_OPT_IN_TAG = "Ambassador Map"


class _Socials(BaseModel):
    model_config = ConfigDict(extra="ignore")
    linkedin: str | None = None
    twitter: str | None = None
    github: str | None = None


class _MemberData(BaseModel):
    model_config = ConfigDict(extra="ignore")
    firstName: str
    lastName: str
    email: str
    bio: str | None = None
    bio_plain_text: str | None = None
    country: str
    city: str | None = None
    # Undocumented beyond "-" in the Advocu API docs; optional. Disambiguates
    # duplicate city names (e.g. Brunswick, Georgia vs. Brunswick, Virginia).
    cityState: str | None = None
    technicalSkills: list[str] = Field(default_factory=list)
    socials: _Socials = Field(default_factory=_Socials)


class Member(BaseModel):
    """Typed view over an Advocu MemberProfile, with ``avatar`` joined in from ``/users``.

    Yielded by ``AdvocuClient.member_profiles``. Downstream consumers see a
    Pythonic object (``member.userId``, ``member.data.firstName``,
    ``member.avatar``) rather than a raw dict. The 2027 source-swap need only
    yield objects of the same shape.
    """

    model_config = ConfigDict(extra="allow")  # preserve unknown fields for raw upserts
    userId: str
    memberSince: str | None = None
    offboardDate: datetime | None = None
    avatar: str | None = None
    data: _MemberData
    tags: list[str] = Field(default_factory=list)

    @field_validator("offboardDate")
    @classmethod
    def ensure_tz_aware(cls, v: datetime | None) -> datetime | None:
        """Ensure parsed datetimes are timezone-aware (defaulting to UTC)."""
        if v is not None and v.tzinfo is None:
            return v.replace(tzinfo=UTC)
        return v

    @property
    def is_offboarded(self) -> bool:
        if ONBOARDED_TAG not in self.tags:
            return True

        if not self.offboardDate:
            return False

        return self.offboardDate <= datetime.now(UTC)

    @property
    def has_map_opt_in(self) -> bool:
        """True when the member has opted in to appearing on the public map."""
        return MAP_OPT_IN_TAG in self.tags
