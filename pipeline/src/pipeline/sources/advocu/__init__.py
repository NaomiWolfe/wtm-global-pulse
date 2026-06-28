"""Advocu source adapter. Single swap point for the 2027 source change.

To replace Advocu, swap this entire package — keep the public surface
(``iter_member_profiles`` yielding ``Member``-shaped objects) intact.
"""

from .client import iter_member_profiles
from .model import Member

__all__ = ["Member", "iter_member_profiles"]
