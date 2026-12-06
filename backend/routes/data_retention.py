"""Retencion de datos: cron diario y panel del superadmin."""
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Depends, Request
from pydantic import BaseModel
import asyncio

from db import db
from auth_utils import get_current_user
from audit import log_audit
from data_retention import (
    run_retention_cycle, retention_info, count_company_data, plan_action, purge_enabled,
)
from routes.billing import _cron_authorized

router = APIRouter(prefix="/superadmin/data-retention", tags=["Retencion de datos"])
cron_router = APIRouter(prefix="/cron", tags=["Cron"])
_tasks: set = set()


def _require_superadmin(user: dict):
    if user["role"] != "superadmin":
        raise HTTPException(status_code=403, detail="Acceso denegado")


@cron_router.post("/data-retention")
async def cron_data_retention(request: Request):
    # Cron endpoints must ack 2xx immediately; enqueue/background the actual work.
    if not _cron_authorized(request):
        raise HTTPException(status_code=401, detail="Unauthorized")
    task = asyncio.create_task(run_retention_cycle())
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)
    return {"ok": True}


@router.get("")
async def overview(user: dict = Depends(get_current_user)):
    _require_superadmin(user)
    now = datetime.now(timezone.utc)
    enabled = await purge_enabled()
    rows = []
    query = {"billing_state": "suspended", "is_courtesy": {"$ne": True}}
    async for c in db.companies.find(query).sort("suspended_at", 1):
        info = retention_info(c, now)
        if not info:
            continue
        admin = await db.users.find_one({"company_id": c["_id"], "role": "admin", "is_active": True}, {"email": 1})
        notices = c.get("retention_notices") or {}
        marker = c.get("suspended_at")
        rows.append({
            "company_id": str(c["_id"]), "name": c.get("name"), "admin_email": (admin or {}).get("email"),
            "suspended_at": marker, "suspended_reason": c.get("suspended_reason"),
            **info,
            "next_action": plan_action(c, now, enabled),
            "day25_sent_at": notices.get("day25_at") if notices.get("day25") == marker else None,
            "day83_sent_at": notices.get("day83_at") if notices.get("day83") == marker else None,
            "purged_at": c.get("data_purged_at") if info["purged"] else None,
            "purged_summary": c.get("data_purged_summary") if info["purged"] else None,
            "records_to_delete": None if info["purged"] else await count_company_data(c["_id"]),
        })
    return {"enabled": enabled, "companies": rows}


@router.post("/simulate")
async def simulate(user: dict = Depends(get_current_user)):
    """Simulacion: devuelve lo que haria el ciclo de hoy, sin enviar correos ni borrar."""
    _require_superadmin(user)
    return {"actions": await run_retention_cycle(dry_run=True)}


class PurgeSettings(BaseModel):
    enabled: bool


@router.put("/settings")
async def update_settings(body: PurgeSettings, request: Request, user: dict = Depends(get_current_user)):
    _require_superadmin(user)
    await db.system_settings.update_one(
        {"_id": "data_purge"},
        {"$set": {"enabled": body.enabled, "updated_at": datetime.now(timezone.utc).isoformat(),
                  "updated_by": user.get("email")}},
        upsert=True,
    )
    await log_audit("data_purge_toggle", actor_id=str(user["_id"]), actor_email=user.get("email"),
                    actor_role=user["role"], metadata={"enabled": body.enabled}, request=request)
    return {"enabled": body.enabled}
