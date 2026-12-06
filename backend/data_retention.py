"""Retencion y borrado de datos clinicos tras la suspension de una optica.

Reglas: dia 0 suspension; dias 0-30 el admin exporta por su cuenta; dia 25 recordatorio;
dia 83 aviso final; dia 90 borrado definitivo de todos los datos de la cuenta (se conservan
solo pagos, historial de planes y auditoria, mas el registro minimo de la optica).
El reloj depende de `suspended_at`; los avisos y el borrado se marcan contra ese valor,
asi una reactivacion + nueva suspension reinicia el ciclo.
"""
import logging
import os
from datetime import datetime, timezone, timedelta

from db import db

logger = logging.getLogger(__name__)

EXPORT_DAYS = 30
REMIND_DAY = 25
FINAL_WARN_DAY = 83
PURGE_DAYS = 90
MIN_DAYS_AFTER_WARNING = 6

PURGE_COLLECTIONS = [
    "patients", "optical_consultations", "consultations", "eyeglass_prescriptions",
    "contact_lens_prescriptions", "scleral_prescriptions", "medical_prescriptions",
    "lens_adaptations", "rx_share_links", "appointments", "clinical_counters",
    "sales", "quotations", "products", "stock", "inventory_movements", "suppliers",
    "finance_entries", "cash_registers", "jornadas", "jornada_stock", "jornada_transfers",
    "jornada_excel_uploads", "branches", "support_tickets", "announcement_metrics",
    "reactivation_feedbacks", "sessions", "users",
]
KEPT = "pagos (payment_transactions), historial de planes (plan_history) y auditoria (audit_log)"


def _parse(iso):
    if not iso:
        return None
    try:
        dt = datetime.fromisoformat(str(iso).replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except Exception:
        return None


def company_filter(cid) -> dict:
    return {"company_id": {"$in": [cid, str(cid)]}}


def retention_info(company: dict, now: datetime | None = None) -> dict | None:
    """Datos de retencion de una optica suspendida (None si no aplica)."""
    if company.get("billing_state") != "suspended" or company.get("is_courtesy"):
        return None
    start = _parse(company.get("suspended_at"))
    if not start:
        return None
    now = now or datetime.now(timezone.utc)
    export_until = start + timedelta(days=EXPORT_DAYS)
    purge_on = start + timedelta(days=PURGE_DAYS)
    purged = company.get("data_purged_for") == company.get("suspended_at")
    return {
        "days_suspended": max((now - start).days, 0),
        "export_available": now < export_until and not purged,
        "export_until": export_until.isoformat(),
        "purge_on": purge_on.isoformat(),
        "purged": purged,
    }


def plan_action(company: dict, now: datetime, enabled: bool) -> str:
    """none | remind_25 | warn_83 | purge | paused | wait_after_warning"""
    info = retention_info(company, now)
    if not info or info["purged"]:
        return "none"
    days = info["days_suspended"]
    marker = company.get("suspended_at")
    notices = company.get("retention_notices") or {}
    warned = notices.get("day83") == marker
    if days >= PURGE_DAYS:
        if not warned:
            return "warn_83"
        if not enabled:
            return "paused"
        warned_at = _parse(notices.get("day83_at"))
        if warned_at and now - warned_at >= timedelta(days=MIN_DAYS_AFTER_WARNING):
            return "purge"
        return "wait_after_warning"
    if days >= FINAL_WARN_DAY and not warned:
        return "warn_83"
    if REMIND_DAY <= days < EXPORT_DAYS and notices.get("day25") != marker:
        return "remind_25"
    return "none"


async def purge_enabled() -> bool:
    doc = await db.system_settings.find_one({"_id": "data_purge"})
    return bool((doc or {}).get("enabled", True))


async def count_company_data(cid) -> dict:
    flt = company_filter(cid)
    return {c: await db[c].count_documents(flt) for c in PURGE_COLLECTIONS}


def _fmt_date(iso) -> str:
    dt = _parse(iso)
    return dt.strftime("%d/%m/%Y") if dt else ""


async def _notify_admin(company: dict, kind: str, info: dict) -> bool:
    from dunning import _get_company_admin, _app_url
    from email_service import queue_email, render_retention_notice
    admin = await _get_company_admin(company)
    if not admin or not admin.get("email"):
        return False
    html = render_retention_notice(
        admin_name=admin.get("name", "Administrador"), company_name=company.get("name", "tu optica"),
        kind=kind, export_until=_fmt_date(info["export_until"]), purge_on=_fmt_date(info["purge_on"]),
        pay_link=f"{_app_url()}/my-plan",
    )
    subject = ("[Cortexia] Aviso final: tus datos se eliminaran en 7 dias" if kind == "day83"
               else "[Cortexia] Recordatorio: exporta tus datos antes de que termine el plazo")
    await queue_email(admin["email"], subject, html, tag=f"retention_{kind}")
    return True


async def _release_notice(company: dict, kind: str):
    await db.companies.update_one({"_id": company["_id"]}, {"$unset": {
        f"retention_notices.{kind}": "", f"retention_notices.{kind}_at": ""}})


async def _claim_notice(company: dict, kind: str) -> bool:
    marker = company.get("suspended_at")
    res = await db.companies.update_one(
        {"_id": company["_id"], f"retention_notices.{kind}": {"$ne": marker}},
        {"$set": {f"retention_notices.{kind}": marker,
                  f"retention_notices.{kind}_at": datetime.now(timezone.utc).isoformat()}},
    )
    return res.modified_count == 1


async def purge_company(company: dict) -> dict | None:
    """Borra todos los datos de la cuenta (excepto pagos, planes y auditoria). Devuelve el resumen o None si otro proceso la tomo."""
    now = datetime.now(timezone.utc)
    stale = (now - timedelta(hours=1)).isoformat()
    claimed = await db.companies.update_one(
        {"_id": company["_id"], "data_purged_for": {"$ne": company.get("suspended_at")},
         "$or": [{"purge_lock_at": {"$exists": False}}, {"purge_lock_at": {"$lt": stale}}]},
        {"$set": {"purge_lock_at": now.isoformat()}},
    )
    if claimed.modified_count != 1:
        return None
    flt = company_filter(company["_id"])
    summary = {}
    uids = [u["_id"] async for u in db.users.find(flt, {"_id": 1})]
    if uids:
        await db.password_resets.delete_many({"user_id": {"$in": uids + [str(x) for x in uids]}})
    for coll in PURGE_COLLECTIONS:
        res = await db[coll].delete_many(flt)
        summary[coll] = res.deleted_count
    await db.companies.update_one({"_id": company["_id"]}, {
        "$set": {"data_purged_at": now.isoformat(), "data_purged_for": company.get("suspended_at"),
                 "data_purged_summary": summary, "is_active": False},
        "$unset": {"purge_lock_at": "", "logo_storage_path": "", "logo_filename": ""},
    })
    from audit import log_audit
    await log_audit("data_purge", company_id=str(company["_id"]), target_id=str(company["_id"]),
                    target_type="company", actor_role="system", metadata=summary)
    await _notify_superadmins_purge(company, summary)
    return summary


async def _notify_superadmins_purge(company: dict, summary: dict):
    try:
        from dunning import _notify_superadmins, _superadmin_alert_html
        total = sum(summary.values())
        name = company.get("name", "Optica")
        await _notify_superadmins(
            subject=f"[Cortexia] Datos ELIMINADOS: {name}",
            html=_superadmin_alert_html("Borrado de datos ejecutado", [
                f"Se eliminaron los datos de la cuenta de <strong>{name}</strong> "
                f"tras 90 dias de suspension ({total} registros).",
            ]),
            tag="data_purge", event_type="data_purge", title="Datos eliminados por retencion",
            message=f"{name}: {total} registros eliminados tras 90 dias de suspension.",
            metadata={"company_id": str(company["_id"]), "summary": summary},
        )
    except Exception as e:
        logger.warning("[retention] aviso a superadmin fallo: %s", e)


async def run_retention_cycle(now: datetime | None = None, dry_run: bool = False) -> list[dict]:
    """Ejecuta (o simula) el ciclo diario. Devuelve la accion por optica suspendida."""
    now = now or datetime.now(timezone.utc)
    enabled = await purge_enabled()
    out = []
    query = {"billing_state": "suspended", "is_courtesy": {"$ne": True}, "suspended_at": {"$nin": [None, ""]}}
    async for company in db.companies.find(query):
        action = plan_action(company, now, enabled)
        entry = {"company_id": str(company["_id"]), "name": company.get("name"), "action": action}
        if not dry_run and action in ("remind_25", "warn_83"):
            kind = "day25" if action == "remind_25" else "day83"
            try:
                if await _claim_notice(company, kind):
                    if not await _notify_admin(company, kind, retention_info(company, now)):
                        await _release_notice(company, kind)
                        entry["error"] = "sin_admin_con_correo"
            except Exception as e:
                await _release_notice(company, kind)
                logger.error("[retention] aviso %s fallo para %s: %s", kind, company["_id"], e)
        elif not dry_run and action == "purge":
            try:
                entry["summary"] = await purge_company(company)
            except Exception as e:
                logger.error("[retention] borrado fallo para %s: %s", company["_id"], e)
                entry["error"] = True
        out.append(entry)
    return out
