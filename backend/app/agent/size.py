"""How big a course may be when its author leaves the size to us."""

from typing import NamedTuple

# The most we would write for a part the author left open. These bound what a
# free course can cost, so raise them with care.
OPEN_UNITS = 5
OPEN_LESSONS_PER_UNIT = 4


class SizeLimits(NamedTuple):
    units: int
    lessons_per_unit: int

    @property
    def lessons(self) -> int:
        return self.units * self.lessons_per_unit


def size_limits(num_units: int | None, lessons_per_unit: int | None) -> SizeLimits:
    """The most a course may hold. None means the author left it to us."""
    return SizeLimits(
        num_units or OPEN_UNITS, lessons_per_unit or OPEN_LESSONS_PER_UNIT
    )
