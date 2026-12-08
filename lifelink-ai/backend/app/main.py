from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.core.rate_limit import limiter
from app.routers import (
    ai_analytics_fraud,
    auth_and_donors,
    camps_notifications_admin,
    care_and_operations,
    command_and_intelligence,
    facilities_and_inventory,
    requests_and_matching,
)
from app.services.seed_service import seed_initial_data

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.app_name,
    version='1.0.0',
    description='LifeLink AI — Intelligent Blood Donation & Emergency Response Ecosystem',
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)


@app.get('/health')
def health_check():
    return {
        'status': 'healthy',
        'service': settings.app_name,
        'environment': settings.app_env,
    }


app.include_router(auth_and_donors.router, prefix='/api/v1')
app.include_router(requests_and_matching.router, prefix='/api/v1')
app.include_router(facilities_and_inventory.router, prefix='/api/v1')
app.include_router(ai_analytics_fraud.router, prefix='/api/v1')
app.include_router(camps_notifications_admin.router, prefix='/api/v1')
app.include_router(command_and_intelligence.router, prefix='/api/v1')
app.include_router(care_and_operations.router, prefix='/api/v1')
