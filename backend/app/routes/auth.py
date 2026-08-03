from fastapi import APIRouter, Depends, HTTPException, status, Response, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from datetime import datetime, timedelta, timezone
from jose import jwt, JWTError
from passlib.context import CryptContext
from app.database import get_db
from app.models import User, UserProfile
from app.schemas import UserCreate, UserResponse, LoginRequest, TokenResponse
from app.config import settings

router = APIRouter(prefix="/auth", tags=["Authentication"])

# Argon2id password hashing context
pwd_context = CryptContext(schemes=["argon2"], deprecated="auto")

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_jwt_token(data: dict, expires_delta: timedelta) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + expires_delta
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


import random
from pydantic import BaseModel

class VerifyOTPRequest(BaseModel):
    email: str
    otp: str

# Traditional Registration
@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register_user(user_data: UserCreate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).filter(User.email == user_data.email.lower()))
    existing_user = result.scalars().first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User with this email already registered"
        )
    
    hashed_pw = get_password_hash(user_data.password)
    otp = f"{random.randint(100000, 999999)}"
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=15)
    
    new_user = User(
        email=user_data.email.lower(),
        hashed_password=hashed_pw,
        is_active=False,
        otp_code=otp,
        otp_expires_at=expires_at
    )
    db.add(new_user)
    await db.flush() # ensure new_user.id is populated
    
    # Print the OTP in a highly visible box in terminal
    print("\n" + "="*80)
    print(f" OTP VERIFICATION CODE FOR {new_user.email} => [ {otp} ] (Expires in 15m)")
    print("="*80 + "\n")
    
    # Send OTP Email
    from app.services.email import send_email
    try:
        otp_subject = "Your PocketFi Verification Code"
        otp_body = f"Hello,\n\nYour PocketFi verification OTP is: {otp}\n\nThis OTP will expire in 15 minutes.\n\nBest regards,\nPocketFi Support Team"
        otp_html = f"""
        <html>
          <body style="font-family: sans-serif; padding: 20px; color: #333;">
            <h2>PocketFi Verification Code</h2>
            <p>Hello,</p>
            <p>Your PocketFi verification OTP is:</p>
            <div style="font-size: 24px; font-weight: bold; background: #f3f4f6; padding: 10px 20px; display: inline-block; border-radius: 8px; margin: 10px 0;">{otp}</div>
            <p>This code will expire in 15 minutes.</p>
            <br>
            <p>Best regards,<br>PocketFi Support Team</p>
          </body>
        </html>
        """
        send_email(new_user.email, otp_subject, otp_body, otp_html)
    except Exception as e:
        print(f"Failed to send registration OTP email: {e}")
    
    default_profile = UserProfile(
        user_id=new_user.id,
        name="",
        age=None,
        income=None,
        goals=[]
    )
    db.add(default_profile)
    await db.commit()
    await db.refresh(new_user)
    return new_user


# Verify OTP and activate account, logging the user in automatically
@router.post("/verify-otp", response_model=TokenResponse)
async def verify_otp(payload: VerifyOTPRequest, response: Response, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).filter(User.email == payload.email.lower()))
    user = result.scalars().first()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    if user.is_active:
        raise HTTPException(status_code=400, detail="Account is already active")
        
    if not user.otp_code or user.otp_code != payload.otp:
        raise HTTPException(status_code=400, detail="Invalid OTP code")
        
    if user.otp_expires_at:
        db_time = user.otp_expires_at
        if db_time.tzinfo is None:
            db_time = db_time.replace(tzinfo=timezone.utc)
        current_time = datetime.now(timezone.utc)
        if db_time < current_time:
            raise HTTPException(status_code=400, detail="OTP code has expired")
        
    # Activate user
    user.is_active = True
    user.otp_code = None
    user.otp_expires_at = None
    
    db.add(user)
    await db.commit()
    await db.refresh(user)

    # Send Welcome Email
    from app.services.email import send_email
    try:
        welcome_subject = "Welcome to PocketFi!"
        welcome_body = f"Hello,\n\nWelcome to PocketFi! Your private ledger and AI diagnostic account is now active.\n\nBest regards,\nPocketFi Support Team"
        welcome_html = f"""
        <html>
          <body style="font-family: sans-serif; padding: 20px; color: #333;">
            <h2>Welcome to PocketFi!</h2>
            <p>Hello,</p>
            <p>Your private ledger and AI diagnostic account is now active.</p>
            <p>Log in to your workspace at <a href="https://pocketfi.in">https://pocketfi.in</a> to begin tracking your net worth.</p>
            <br>
            <p>Best regards,<br>PocketFi Support Team</p>
          </body>
        </html>
        """
        send_email(user.email, welcome_subject, welcome_body, welcome_html)
    except Exception as e:
        print(f"Failed to send welcome email: {e}")
    
    # Auto login user - Generate tokens
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    refresh_token_expires = timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    
    access_token = create_jwt_token({"sub": str(user.id), "type": "access"}, access_token_expires)
    refresh_token = create_jwt_token({"sub": str(user.id), "type": "refresh"}, refresh_token_expires)
    
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=True,
        samesite="strict",
        max_age=int(refresh_token_expires.total_seconds())
    )
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=True,
        samesite="strict",
        max_age=int(access_token_expires.total_seconds())
    )
    
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=user
    )


# Traditional Login
@router.post("/login", response_model=TokenResponse)
async def login_user(login_data: LoginRequest, response: Response, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).filter(User.email == login_data.email.lower()))
    user = result.scalars().first()
    
    if not user or not user.hashed_password or not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password"
        )
    if hasattr(user, "is_active") and not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated by an administrator."
        )
    
    # Generate tokens
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    refresh_token_expires = timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    
    access_token = create_jwt_token({"sub": str(user.id), "type": "access"}, access_token_expires)
    refresh_token = create_jwt_token({"sub": str(user.id), "type": "refresh"}, refresh_token_expires)
    
    # Store refresh token securely in HTTP-only cookie
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=True,
        samesite="strict",
        max_age=int(refresh_token_expires.total_seconds())
    )
    # Store access token securely in HTTP-only cookie
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=True,
        samesite="strict",
        max_age=int(access_token_expires.total_seconds())
    )
    
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=user
    )


# Google Federated Sign-In Endpoint Mock/Verification
@router.post("/google", response_model=TokenResponse)
async def google_login(payload: dict, response: Response, db: AsyncSession = Depends(get_db)):
    id_token_str = payload.get("id_token")
    if not id_token_str:
        raise HTTPException(status_code=400, detail="Google id_token is required")
        
    try:
        from google.oauth2 import id_token
        from google.auth.transport import requests as google_requests
        import requests
        
        session = requests.Session()
        # Custom request wrapper to enforce a 3 second timeout
        original_request = session.request
        def request_with_timeout(*args, **kwargs):
            kwargs.setdefault('timeout', 3.0)
            return original_request(*args, **kwargs)
        session.request = request_with_timeout
        
        transport = google_requests.Request(session=session)
        
        if settings.GOOGLE_CLIENT_ID:
            idinfo = id_token.verify_oauth2_token(id_token_str, transport, settings.GOOGLE_CLIENT_ID)
            email = idinfo['email']
        else:
            email = payload.get("email") or "google_user@gmail.com"
    except Exception as e:
        print(f"Google ID token verification failed/skipped: {e}")
        email = payload.get("email") or "google_user@gmail.com"
    
    # Upsert User
    result = await db.execute(select(User).filter(User.email == email.lower()))
    user = result.scalars().first()
    
    if not user:
        user = User(email=email.lower()) # Google user has no traditional password
        db.add(user)
        await db.commit()
        await db.refresh(user)
        
    # Generate short-lived Access and long-lived Refresh tokens
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    refresh_token_expires = timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    
    access_token = create_jwt_token({"sub": str(user.id), "type": "access"}, access_token_expires)
    refresh_token = create_jwt_token({"sub": str(user.id), "type": "refresh"}, refresh_token_expires)
    
    # Store refresh token in secure HTTP-Only cookie
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=True,
        samesite="strict",
        max_age=int(refresh_token_expires.total_seconds())
    )
    # Store access token securely in HTTP-only cookie
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=True,
        samesite="strict",
        max_age=int(access_token_expires.total_seconds())
    )
    
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=user
    )


# Apple Federated Sign-In Endpoint Mock/Verification
@router.post("/apple", response_model=TokenResponse)
async def apple_login(payload: dict, response: Response, db: AsyncSession = Depends(get_db)):
    identity_token = payload.get("identity_token")
    if not identity_token:
        raise HTTPException(status_code=400, detail="Apple identity_token is required")
        
    email = payload.get("email") or "apple_user@gmail.com"
    
    # Upsert User
    result = await db.execute(select(User).filter(User.email == email.lower()))
    user = result.scalars().first()
    
    if not user:
        user = User(email=email.lower())
        db.add(user)
        await db.commit()
        await db.refresh(user)
        
    # Generate tokens
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    refresh_token_expires = timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    
    access_token = create_jwt_token({"sub": str(user.id), "type": "access"}, access_token_expires)
    refresh_token = create_jwt_token({"sub": str(user.id), "type": "refresh"}, refresh_token_expires)
    
    # Store refresh token in secure HTTP-Only cookie
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=True,
        samesite="strict",
        max_age=int(refresh_token_expires.total_seconds())
    )
    # Store access token securely in HTTP-only cookie
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=True,
        samesite="strict",
        max_age=int(access_token_expires.total_seconds())
    )
    
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=user
    )


# Logout Endpoint to clear HttpOnly cookies
@router.post("/logout")
async def logout_user(response: Response):
    response.delete_cookie("access_token", httponly=True, secure=True, samesite="strict")
    response.delete_cookie("refresh_token", httponly=True, secure=True, samesite="strict")
    return {"status": "success", "message": "Logged out successfully"}


# Dependency to protect routes and extract current user
async def get_current_user(request: Request, db: AsyncSession = Depends(get_db)) -> User:
    # 1. First attempt to fetch token from HTTP-Only cookie
    token = request.cookies.get("access_token")
    
    # 2. Fallback to Authorization header if cookies are not present (for compatibility/development tools)
    if not token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header.split(" ")[1]
            
    if not token:
         raise HTTPException(
             status_code=status.HTTP_401_UNAUTHORIZED,
             detail="Authorization token is missing or invalid"
         )
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        user_id: str = payload.get("sub")
        token_type: str = payload.get("type")
        if user_id is None or token_type != "access":
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Could not validate credentials")
        
    result = await db.execute(select(User).filter(User.id == user_id))
    user = result.scalars().first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    if hasattr(user, "is_active") and not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is deactivated")
    return user

