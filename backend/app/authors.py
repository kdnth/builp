"""Who made a course, as everyone sees it.

An author row appears the first time we see a person sign in. It starts with
their first name only, because the name on an account was never meant to be
public, and they can change it. `verified` follows ADMIN_EMAILS and is only
ever set from a signed token, so typing someone else's name earns no badge.
"""

import re
import unicodedata

from fastapi import Depends
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import AuthenticatedUser, get_current_user, is_admin
from app.config import Settings, get_settings
from app.database import get_db
from app.models import Author

MAX_NAME_LENGTH = 40
# Some scripts need these two invisible characters between letters.
_JOINERS = "\u200c\u200d"


def clean_name(name: str) -> str:
    """Drop symbols, which could fake the badge, and invisible characters."""
    kept = "".join(
        " " if char.isspace() else char
        for char in name
        if char.isspace()
        or char in _JOINERS
        or unicodedata.category(char)[0] not in "CS"
    )
    return re.sub(" +", " ", kept).strip(" " + _JOINERS)


def _first_name(account_name: str | None) -> str | None:
    if not account_name or "@" in account_name:
        return None
    words = clean_name(account_name).split(" ")
    return words[0][:MAX_NAME_LENGTH] or None


def remember_author(db: Session, user: AuthenticatedUser, settings: Settings) -> Author:
    verified = is_admin(user, settings)
    author = db.get(Author, user.id)
    if author is None:
        author = Author(user_id=user.id, name=_first_name(user.name), verified=verified)
        db.add(author)
        try:
            db.commit()
        except IntegrityError:
            # Another request from the same person got here first.
            db.rollback()
            author = db.get_one(Author, user.id)
    if author.verified != verified:
        author.verified = verified
        db.commit()
    return author


def get_current_author(
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> Author:
    return remember_author(db, user, settings)
