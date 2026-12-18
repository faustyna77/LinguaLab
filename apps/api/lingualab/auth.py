from functools import lru_cache
from urllib.parse import urlsplit
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from .config import settings

bearer = HTTPBearer(auto_error=False)


@lru_cache
def jwks():
    return jwt.PyJWKClient(settings().neon_auth_base_url.rstrip("/") + "/.well-known/jwks.json", timeout=10)


def identity(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)) -> str:
    if not credentials:
        raise HTTPException(401, "Zaloguj się, aby kontynuować.")
    cfg = settings()
    try:
        if cfg.auth_mode == "local":
            claims = jwt.decode(credentials.credentials, cfg.local_auth_secret, algorithms=["HS256"],
                                issuer="lingualab-local", audience="lingualab-local",
                                options={"require": ["exp", "sub", "iss", "aud"]})
        else:
            origin = urlsplit(cfg.neon_auth_base_url)
            issuer = f"{origin.scheme}://{origin.netloc}"
            key = jwks().get_signing_key_from_jwt(credentials.credentials)
            claims = jwt.decode(credentials.credentials, key.key, algorithms=["EdDSA"],
                                issuer=issuer, audience=issuer,
                                options={"require": ["exp", "sub", "iss", "aud"]})
        user = claims["sub"]
        if not isinstance(user, str) or not user or len(user) > 255:
            raise ValueError("invalid sub")
        return user
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(401, "Sesja wygasła lub jest nieprawidłowa.") from None
