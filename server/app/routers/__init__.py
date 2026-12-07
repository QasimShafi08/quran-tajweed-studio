from app.routers.compute import router as compute_router
from app.routers.content import router as content_router
from app.routers.system import router as system_router

__all__ = ["compute_router", "content_router", "system_router"]
