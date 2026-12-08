import hashlib
import uuid
from dataclasses import dataclass
from typing import Callable, Iterable, Optional

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db

bearer_scheme = HTTPBearer(auto_error=False)

ALLOWED_ROLES = {'donor', 'patient', 'hospital', 'blood_bank', 'organizer', 'admin', 'volunteer', 'transport'}
ALLOWED_DOCUMENT_MIMES = {'application/pdf', 'image/png', 'image/jpeg', 'image/webp'}
MAX_DOCUMENT_BYTES = 5 * 1024 * 1024  # 5 MB


@dataclass
class AuthUser:
    profile_id: str
    email: str
    role: str
    roles: list[str]


def create_dev_jwt(profile_id: str, email: str, role: str) -> str:
    settings = get_settings()
    payload = {
        'sub': profile_id,
        'email': email,
        'role': role,
        'app_metadata': {'roles': [role]},
    }
    return jwt.encode(payload, settings.supabase_jwt_secret, algorithm='HS256')


def decode_supabase_jwt(token: str) -> AuthUser:
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=['HS256'],
            options={'verify_aud': False},
        )
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Invalid or expired authentication token',
        ) from exc

    sub = payload.get('sub')
    if not sub:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail='Token missing subject')

    email = payload.get('email', '')
    app_meta = payload.get('app_metadata') or {}
    user_meta = payload.get('user_metadata') or {}
    roles = app_meta.get('roles') or ([user_meta['role']] if user_meta.get('role') else [])
    primary_role = payload.get('role')
    if primary_role in ALLOWED_ROLES and primary_role not in roles:
        roles.append(primary_role)
    if not roles:
        roles = ['patient']
    return AuthUser(profile_id=str(sub), email=email, role=roles[0], roles=roles)


def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> AuthUser:
    settings = get_settings()

    if credentials and credentials.credentials:
        auth_user = decode_supabase_jwt(credentials.credentials)
    elif settings.allow_dev_auth_header and request.headers.get('X-Dev-User-Id'):
        # Explicit development-only header strictly disabled when ALLOW_DEV_AUTH_HEADER=false
        dev_id = request.headers.get('X-Dev-User-Id', '')
        dev_role = request.headers.get('X-Dev-Role', 'patient')
        if dev_role not in ALLOWED_ROLES:
            raise HTTPException(status_code=400, detail='Invalid role header')
        auth_user = AuthUser(
            profile_id=dev_id,
            email=request.headers.get('X-Dev-Email', f'{dev_role}@lifelink.demo'),
            role=dev_role,
            roles=[dev_role],
        )
    else:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Authentication credentials required',
        )

    # Enrich roles from DB user_roles table when present
    from app.models.entities import UserRole

    db_roles = (
        db.query(UserRole.role)
        .filter(UserRole.profile_id == auth_user.profile_id, UserRole.is_active.is_(True))
        .all()
    )
    if db_roles:
        merged = list(dict.fromkeys([r[0] for r in db_roles]))
        auth_user.roles = merged
        auth_user.role = merged[0]

    return auth_user


def get_optional_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Optional[AuthUser]:
    if not credentials and not request.headers.get('X-Dev-User-Id'):
        return None
    return get_current_user(request, credentials, db)


def require_roles(*allowed_roles: str) -> Callable:
    def _checker(user: AuthUser = Depends(get_current_user)) -> AuthUser:
        if not any(r in allowed_roles for r in user.roles):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f'Requires one of roles: {", ".join(allowed_roles)}',
            )
        return user

    return _checker


def validate_uploaded_document(mime_type: str, size_bytes: int, content: bytes) -> str:
    if mime_type not in ALLOWED_DOCUMENT_MIMES:
        raise HTTPException(
            status_code=400,
            detail='Unsupported document type. Allowed: PDF, PNG, JPEG, WEBP.',
        )
    if size_bytes <= 0 or size_bytes > MAX_DOCUMENT_BYTES:
        raise HTTPException(status_code=400, detail='Document size must be between 1B and 5MB.')
    return hashlib.sha256(content).hexdigest()


def new_uuid() -> str:
    return str(uuid.uuid4())
