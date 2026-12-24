from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.authors import MAX_NAME_LENGTH, clean_name, get_current_author
from app.database import get_db
from app.models import Author
from app.schemas.course import CourseAuthor, UpdateAuthorRequest

router = APIRouter(prefix="/api/authors", tags=["authors"])


@router.put("/me", response_model=CourseAuthor)
def rename_me(
    payload: UpdateAuthorRequest,
    db: Session = Depends(get_db),
    author: Author = Depends(get_current_author),
) -> Author:
    name = clean_name(payload.name)
    if not any(char.isalnum() for char in name) or len(name) > MAX_NAME_LENGTH:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Pick a name with letters in it, up to {MAX_NAME_LENGTH} long.",
        )
    author.name = name
    db.commit()
    return author
