import { useState } from "react";
import { Eye, EyeOff, UserRound } from "lucide-react";
import { RDV_URB_ROLES } from "../../../core/permissions/RDV_URB_ROLES.js";
import useRdvUrbPendingChanges from "../../../shared/hooks/useRdvUrbPendingChanges.js";
import RdvForm from "../../../shared/components/ui/RdvForm.jsx";
import RdvFormField from "../../../shared/components/ui/RdvFormField.jsx";
import RdvInput from "../../../shared/components/ui/RdvInput.jsx";
import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";
import RdvSectionHeading from "../../../shared/components/ui/RdvSectionHeading.jsx";
import RdvUrbDrawer from "../../../shared/components/workspace/RdvUrbDrawer.jsx";
import RdvUrbFormGrid from "../../../shared/components/workspace/RdvUrbFormGrid.jsx";

const roles = Object.entries(RDV_URB_ROLES).map(([value, label]) => ({ value, label }));

export default function RdvUrbUserForm({ modulesByRole, record, saving, error, onSave, onCancel }) {
  const title = record ? "Editar usuario" : "Nuevo usuario";
  const [role, setRole] = useState(record?.role ?? "");
  const [dirty, setDirty] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const canLeave = useRdvUrbPendingChanges(dirty, saving);
  function cancel() {
    if (canLeave()) onCancel();
  }
  function submit(event) {
    const data = new FormData(event.currentTarget);
    const values = Object.fromEntries(data);
    if (!values.password) delete values.password;
    if (record) {
      for (const key of Object.keys(values)) {
        if (values[key] === record[key]) delete values[key];
      }
    }
    onSave(values);
  }
  return <RdvUrbDrawer label={title} onCancel={cancel}>
    <RdvForm title={<RdvSectionHeading as="span" icon={UserRound}>{title}</RdvSectionHeading>}
      saving={saving} onCancel={cancel} onSubmit={submit} submitLabel={record ? "Guardar cambios" : "Crear usuario"}>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <fieldset disabled={saving} onChange={() => setDirty(true)} className="min-w-0">
        <RdvUrbFormGrid>
          <RdvInput id="user-username" name="username" label="Usuario" defaultValue={record?.username} required maxLength={150} autoComplete="off"/>
          <RdvInput id="user-email" name="email" label="Correo electrónico" type="email" defaultValue={record?.email} required maxLength={254}/>
          <RdvInput id="user-first-name" name="first_name" label="Nombre" defaultValue={record?.first_name} maxLength={150}/>
          <RdvInput id="user-last-name" name="last_name" label="Apellidos" defaultValue={record?.last_name} maxLength={150}/>
          <RdvFormField id="user-role" label="Rol global" required>
            <RdvSelect id="user-role" name="role" value={role} onChange={event => setRole(event.target.value)}
              required options={[{ value: "", label: "Seleccione un rol" }, ...roles]}/>
          </RdvFormField>
          <div className="relative">
            <RdvInput id="user-password" name="password" label={record ? "Nueva contraseña (opcional)" : "Contraseña"}
              type={!record && showPassword ? "text" : "password"} autoComplete="new-password" required={!record}
              className={record ? "" : "pr-10!"}/>
            {!record && <button type="button" aria-controls="user-password"
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              title={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              onClick={() => setShowPassword(visible => !visible)}
              className="absolute right-px bottom-px flex h-7 w-8 items-center justify-center rounded text-primary hover:bg-primary-soft focus-visible:-outline-offset-2">
              {showPassword ? <EyeOff size={16}/> : <Eye size={16}/>}
            </button>}
          </div>
        </RdvUrbFormGrid>
        <div role="status">
          {role && <p className="mt-3 rounded-md bg-primary-soft px-3 py-2 text-text">
            <strong className="block font-semibold">Módulos visibles</strong>
            {modulesByRole[role]}
          </p>}
        </div>
      </fieldset>
    </RdvForm>
  </RdvUrbDrawer>;
}
