"""How big a course may be when its author leaves the size to us."""

from typing import NamedTuple

# What someone gets for the part they left open when they chose the other.
# Together they are also the most lessons a course gets when both are open,
# so letting us decide never costs more than a course of 3 units of 3.
OPEN_UNITS = 3
OPEN_LESSONS_PER_UNIT = 3
# With both open, one of them may go this high while the total holds.
OPEN_MOST = 4


class SizeLimits(NamedTuple):
    units: int
    lessons_per_unit: int
    lessons: int


def size_limits(num_units: int | None, lessons_per_unit: int | None) -> SizeLimits:
    """The most a course may hold. None means the author left it to us."""
    lessons = (num_units or OPEN_UNITS) * (lessons_per_unit or OPEN_LESSONS_PER_UNIT)
    if num_units is None and lessons_per_unit is None:
        return SizeLimits(OPEN_MOST, OPEN_MOST, lessons)
    return SizeLimits(
        num_units or OPEN_UNITS, lessons_per_unit or OPEN_LESSONS_PER_UNIT, lessons
    )
