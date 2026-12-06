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


def _month_bounds(month: str) -> tuple[str, str]:
    try:
        y, m = (int(x) for x in month.split("-"))
        start = datetime(y, m, 1, tzinfo=timezone.utc)
    except Exception:
        raise HTTPException(status_code=400, detail="Mes invalido (use AAAA-MM)")
    end = datetime(y + (m == 12), 1 if m == 12 else m + 1, 1, tzinfo=timezone.utc)
    return start.isoformat(), end.isoformat()


@router.get("/report")
async def monthly_report(month: str | None = None, user: dict = Depends(get_current_user)):
    """Resumen mensual: opticas suspendidas, avisos enviados y datos eliminados."""
    _require_superadmin(user)
    month = month or datetime.now(timezone.utc).strftime("%Y-%m")
    start, end = _month_bounds(month)
    in_month = {"$gte": start, "$lt": end}
    base = {"is_courtesy": {"$ne": True}}

    suspended = [c async for c in db.companies.find({**base, "suspended_at": in_month}, {"name": 1, "suspended_reason": 1, "billing_state": 1})]
    reasons = {}
    for c in suspended:
        r = c.get("suspended_reason") or "otro"
        reasons[r] = reasons.get(r, 0) + 1
    day25 = await db.companies.count_documents({**base, "retention_notices.day25_at": in_month})
    day83 = await db.companies.count_documents({**base, "retention_notices.day83_at": in_month})
    purged, by_coll = [], {}
    async for c in db.companies.find({**base, "data_purged_at": in_month}, {"name": 1, "data_purged_at": 1, "data_purged_summary": 1}):
        summ = c.get("data_purged_summary") or {}
        for k, v in summ.items():
            by_coll[k] = by_coll.get(k, 0) + v
        purged.append({"company_id": str(c["_id"]), "name": c.get("name"), "purged_at": c.get("data_purged_at"),
                       "records": sum(summ.values())})
    return {
        "month": month,
        "suspended_count": len(suspended),
        "suspended_by_reason": reasons,
        "still_suspended": sum(1 for c in suspended if c.get("billing_state") == "suspended"),
        "notices": {"day25": day25, "day83": day83},
        "purged_count": len(purged),
        "purged_records": sum(p["records"] for p in purged),
        "purged_by_collection": by_coll,
        "purged": purged,
    }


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
