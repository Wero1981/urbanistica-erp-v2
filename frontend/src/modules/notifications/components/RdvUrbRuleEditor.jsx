import { useState } from "react";
import { Settings, Users, CalendarClock, RotateCcw } from "lucide-react";
import { RDV_URB_ROLES } from "../../../core/permissions/RDV_URB_ROLES.js";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";
import RdvUrbDrawer from "../../../shared/components/workspace/RdvUrbDrawer.jsx";
import RdvUrbButton from "../../../shared/components/workspace/RdvUrbButton.jsx";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";
import { rdvUrbNotificationService as api } from "../services/rdvUrbNotificationService.js";
import { rdvUrbRuleDraft, rdvUrbRulePayload, RDV_URB_DAYS } from "../utils/rdvUrbRuleSettings.js";
import { RDV_URB_FREQUENCIES, RDV_URB_PRIORITIES, rdvUrbOptions } from "../utils/rdvUrbNotifications.js";

export default function RdvUrbRuleEditor({ rule, company, close, saved }) {
  const local = Boolean(company);
  const original = rdvUrbRuleDraft(rule, local);
  const [draft, setDraft] = useState(original);
  const payload = rdvUrbRulePayload(draft);
  const initial = rdvUrbRulePayload(original);
  const changes = Object.fromEntries(Object.entries(payload).filter(([key, value]) =>
    JSON.stringify(value) !== JSON.stringify(initial[key])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function change({ target }) {
    setDraft({ ...draft, [target.name]: target.value });
  }
  function select(name, label, options) {
    if (!(name in draft)) return null;
    return <label className="grid min-w-0 gap-1">{label}
      <RdvSelect value={String(draft[name])} name={name} onChange={change}
        options={[...(local ? [{ value: "", label: "Heredar" }] : []), ...rdvUrbOptions(options)]}/>
    </label>;
  }
  async function save(restore = false) {
    if (restore && !window.confirm("¿Restaurar los valores globales para esta regla?")) return;
    if (!restore && draft.recipient_roles?.length === 0) return setError("Seleccione al menos un rol.");
    setBusy(true);
    try {
      if (restore) await api.restore(company.id, rule.code);
      else await api.save(company?.id, rule.code, changes);
      saved(restore ? "Se restauró la configuración global." : "Configuración guardada.");
    } catch (err) {
      setError(rdvUrbApiError(err));
      setBusy(false);
    }
  }
  return <RdvUrbDrawer label="Configurar alerta" onCancel={() => !busy && close()}>
    <form className="flex min-h-full flex-col gap-4" onSubmit={event => { event.preventDefault(); save(); }}>
      <RdvSectionHeading icon={Settings}>Configurar alerta</RdvSectionHeading>
      <div><h3 className="font-semibold">{rule.name}</h3>
        <p className="text-text-muted">{rule.module_label} · {company?.name || "Configuración global"}</p></div>
      {local && <p className="rounded bg-primary-soft p-3">Los campos vacíos o marcados como «Heredar» utilizan la configuración global.</p>}
      {rule.is_protected && <p className="rounded bg-warning-soft p-3 text-warning">Regla protegida. Siempre activa, crítica y exclusiva para administradores.</p>}
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        {select("is_active", "Estado", { true: "Activa", false: "Inactiva" })}
        {select("priority", "Prioridad", RDV_URB_PRIORITIES)}
        {select("frequency", "Frecuencia", RDV_URB_FREQUENCIES)}
        {"threshold" in draft && <RdvInput label="Intentos en 5 minutos" id="threshold" name="threshold" type="number"
          min="1" required value={draft.threshold} onChange={change}/>}
      </fieldset>
      {"info_days" in draft && <>
        <RdvSectionHeading icon={CalendarClock}>Días de anticipación</RdvSectionHeading>
        <div className="grid gap-2 sm:grid-cols-3">
          {Object.entries(RDV_URB_DAYS).map(([name, label]) => <RdvInput key={name} id={name} name={name} label={label}
            type="number" min="0" max="32767" disabled={busy} value={draft[name]} placeholder={local ? "Heredar" : "Sin aviso"} onChange={change}/>)}
        </div>
        <p className="text-text-muted">Los días deben ir de mayor a menor. La prioridad se calcula según la vigencia.</p>
      </>}
      <RdvSectionHeading icon={Users}>Destinatarios</RdvSectionHeading>
      <div className="flex flex-wrap gap-3">{Object.entries(RDV_URB_ROLES).map(([code, label]) =>
        <label key={code} className="flex items-center gap-2">
          <input type="checkbox" className="accent-primary" disabled={busy || !draft.recipient_roles}
            checked={(draft.recipient_roles ?? rule.recipient_roles).includes(code)}
            onChange={event => setDraft({ ...draft, recipient_roles: event.target.checked
              ? [...draft.recipient_roles, code] : draft.recipient_roles.filter(value => value !== code) })}/>
          {label}
        </label>)}</div>
      <p className="text-text-muted">Los roles se definen globalmente y requieren acceso al módulo.</p>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <div className="sticky bottom-0 mt-auto flex flex-wrap justify-end gap-2 border-t border-border bg-surface py-3">
        {local && Object.keys(rule.overrides).length > 0 && <RdvUrbButton className="mr-auto" variant="secondary" disabled={busy} onClick={() => save(true)}>
          <RotateCcw size={14}/>Restaurar global
        </RdvUrbButton>}
        <RdvUrbButton disabled={busy} variant="secondary" onClick={close}>Cancelar</RdvUrbButton>
        <RdvUrbButton disabled={busy || !Object.keys(changes).length} type="submit">{busy ? "Guardando…" : "Guardar cambios"}</RdvUrbButton>
      </div>
    </form>
  </RdvUrbDrawer>;
}
