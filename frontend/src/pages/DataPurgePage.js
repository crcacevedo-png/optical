import React, { useState, useEffect, useCallback } from 'react';
import { api, formatApiErrorDetail } from '../context/AuthContext';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Switch } from '../components/ui/switch';
import { Input } from '../components/ui/input';
import { Loader2, FlaskConical, Trash2, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';

const ACTIONS = {
  none: { label: 'Sin acción hoy', cls: 'bg-slate-100 text-slate-600' },
  remind_25: { label: 'Enviar recordatorio día 25', cls: 'bg-sky-100 text-sky-700' },
  warn_83: { label: 'Enviar aviso final día 83', cls: 'bg-amber-100 text-amber-800' },
  purge: { label: 'Borrar datos hoy', cls: 'bg-red-100 text-red-700' },
  paused: { label: 'Borrado pausado', cls: 'bg-slate-200 text-slate-700' },
  wait_after_warning: { label: 'Esperando 6 días tras el aviso final', cls: 'bg-amber-50 text-amber-700' },
};

const fmt = (iso) => (iso ? new Date(iso).toLocaleDateString('es-GT', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const total = (obj) => Object.values(obj || {}).reduce((a, b) => a + b, 0);

export default function DataPurgePage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [sim, setSim] = useState(null);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [report, setReport] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data: d } = await api.get('/api/superadmin/data-retention');
      setData(d);
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || 'No se pudo cargar');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!/^\d{4}-\d{2}$/.test(month)) return;
    api.get('/api/superadmin/data-retention/report', { params: { month } })
      .then(({ data: d }) => setReport(d))
      .catch((e) => toast.error(formatApiErrorDetail(e.response?.data?.detail) || 'No se pudo cargar el informe'));
  }, [month]);

  const toggle = async (enabled) => {
    try {
      await api.put('/api/superadmin/data-retention/settings', { enabled });
      setData((d) => ({ ...d, enabled }));
      toast.success(enabled ? 'Borrado automático activado' : 'Borrado automático pausado');
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || 'No se pudo guardar');
    }
  };

  const simulate = async () => {
    setSimulating(true);
    try {
      const { data: d } = await api.post('/api/superadmin/data-retention/simulate');
      setSim(d.actions);
      toast.success('Simulación lista: no se envió ni se borró nada');
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail) || 'Error al simular');
    } finally {
      setSimulating(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20" data-testid="purge-loading"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;

  const rows = data?.companies || [];
  const simBy = Object.fromEntries((sim || []).map((s) => [s.company_id, s.action]));

  return (
    <div className="space-y-6" data-testid="data-purge-page">
      <div>
        <h1 className="font-heading text-2xl font-bold text-slate-900">Borrado de datos por suspensión</h1>
        <p className="text-sm text-slate-500 mt-1">
          Ópticas suspendidas: exportan por su cuenta durante 30 días, reciben avisos los días 25 y 83, y a los 90 días se eliminan
          todos los datos de la cuenta (pacientes, datos clínicos, inventario, ventas y usuarios). Solo se conservan pagos, historial de planes y auditoría.
        </p>
      </div>

      <Card className="border-slate-200/80">
        <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-medium text-slate-900">Borrado automático</p>
              <p className="text-sm text-slate-500" data-testid="purge-enabled-text">
                {data?.enabled
                  ? 'Activo: el cron diario elimina los datos a los 90 días, siempre 6 días después del aviso final.'
                  : 'Pausado: se siguen enviando avisos, pero no se elimina nada.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Switch checked={!!data?.enabled} onCheckedChange={toggle} data-testid="purge-enabled-switch" />
            <Button variant="outline" onClick={simulate} disabled={simulating} data-testid="purge-simulate-btn">
              {simulating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FlaskConical className="w-4 h-4 mr-2" />}
              Simular hoy
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-slate-200/80" data-testid="purge-report">
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-heading text-lg font-semibold text-slate-900">Informe mensual</h2>
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" data-testid="purge-report-month" />
          </div>
          {report && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  ['Suspendidas en el mes', report.suspended_count, `${report.still_suspended} siguen suspendidas`, 'report-suspended'],
                  ['Avisos enviados', report.notices.day25 + report.notices.day83, `Día 25: ${report.notices.day25} · Día 83: ${report.notices.day83}`, 'report-notices'],
                  ['Cuentas con datos eliminados', report.purged_count, 'en el mes', 'report-purged'],
                  ['Registros eliminados', report.purged_records, 'en total', 'report-records'],
                ].map(([label, value, hint, id]) => (
                  <div key={id} className="rounded-xl border border-slate-200 p-4" data-testid={id}>
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="text-2xl font-bold text-slate-900">{value}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{hint}</p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-500" data-testid="report-reasons">
                Motivo: impago {report.suspended_by_reason.payment_failed || 0} · cancelación {report.suspended_by_reason.subscription_canceled || 0}.
                Solo cuenta suspensiones vigentes o con datos ya eliminados; las ópticas reactivadas no aparecen.
              </p>
              {report.purged.length > 0 && (
                <ul className="text-sm divide-y divide-slate-100" data-testid="report-purged-list">
                  {report.purged.map((p) => (
                    <li key={p.company_id} className="py-2 flex justify-between"><span>{p.name}</span><span className="text-slate-500">{fmt(p.purged_at)} · {p.records} registros</span></li>
                  ))}
                </ul>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Card className="border-slate-200/80">
        <CardContent className="p-0 overflow-x-auto">
          {rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500" data-testid="purge-empty">No hay ópticas suspendidas.</p>
          ) : (
            <table className="w-full text-sm" data-testid="purge-table">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  {['Óptica', 'Suspendida', 'Días', 'Exporta hasta', 'Se borra el', 'Avisos', 'Datos a borrar', 'Acción'].map((h) => (
                    <th key={h} className="px-4 py-3 font-semibold whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const a = ACTIONS[simBy[r.company_id] || r.next_action] || ACTIONS.none;
                  return (
                    <tr key={r.company_id} data-testid={`purge-row-${r.company_id}`}>
                      <td className="px-4 py-3"><p className="font-medium text-slate-900">{r.name}</p><p className="text-xs text-slate-500">{r.admin_email || 'sin admin'}</p></td>
                      <td className="px-4 py-3 whitespace-nowrap">{fmt(r.suspended_at)}<p className="text-xs text-slate-500">{r.suspended_reason === 'subscription_canceled' ? 'Cancelación' : 'Impago'}</p></td>
                      <td className="px-4 py-3">{r.days_suspended}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{fmt(r.export_until)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{fmt(r.purge_on)}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">Día 25: {r.day25_sent_at ? fmt(r.day25_sent_at) : '—'}<br />Día 83: {r.day83_sent_at ? fmt(r.day83_sent_at) : '—'}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {r.purged ? <span className="text-slate-500">Eliminados ({total(r.purged_summary)})</span> : <span>{total(r.records_to_delete)} registros</span>}
                      </td>
                      <td className="px-4 py-3">
                        {r.purged
                          ? <Badge className="bg-slate-800 text-white" data-testid={`purge-status-${r.company_id}`}><Trash2 className="w-3 h-3 mr-1" />Borrado {fmt(r.purged_at)}</Badge>
                          : <Badge className={a.cls} data-testid={`purge-status-${r.company_id}`}>{a.label}</Badge>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
