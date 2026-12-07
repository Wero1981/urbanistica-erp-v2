import { useCallback, useState } from "react";

import { rdvUrbPropertyService } from "../../properties/index.js";

import RdvSelect from "../../../shared/components/ui/RdvSelect.jsx";
import RdvFormField from "../../../shared/components/ui/RdvFormField.jsx";

import RdvUrbBusinessField from "./RdvUrbBusinessField.jsx";
import RdvUrbBusinessCapture from "./RdvUrbBusinessCapture.jsx";

import useRdvUrbBusinessQuery from "../hooks/useRdvUrbBusinessQuery.js";
import useRdvUrbBusinessMutation from "../hooks/useRdvUrbBusinessMutation.js";
import useRdvUrbBusinessTypes from "../hooks/useRdvUrbBusinessTypes.js";

import { rdvUrbBusinessService } from "../services/rdvUrbBusinessService.js";

export default function RdvUrbBusinessForm({
  company,
  record,
  onSaved,
  onCancel,
}) {
  const [values, setValues] = useState({
    name: record?.name ?? "",
    business_type: String(record?.business_type ?? ""),
    properties: record?.properties ?? [],
  });

  // Consultar los inmuebles de la empresa activa.
  const loader = useCallback(
    () => rdvUrbPropertyService.list(company.id),
    [company.id]
  );

  const properties = useRdvUrbBusinessQuery(loader);

  // Consultar el catálogo de tipos de negocios.
  const businessTypes = useRdvUrbBusinessTypes(company.id);

  const mutation = useRdvUrbBusinessMutation();

  // Preparar las opciones del selector.
  const typeOptions = [
    {
      value: "",
      label: "Seleccione un tipo de negocio",
    },
    ...(businessTypes.data ?? []).map((type) => ({
      value: String(type.id),
      label: type.name,
    })),
  ];

  // Conservar el tipo histórico si actualmente está inactivo.
  if (
    record?.business_type &&
    !typeOptions.some(
      (option) => option.value === String(record.business_type)
    )
  ) {
    typeOptions.push({
      value: String(record.business_type),
      label: record.business_type_name ?? "Tipo de negocio no disponible",
    });
  }

  const busy = mutation.busy || businessTypes.loading;

  /**
   * Guardar la información general del negocio.
   */
  function handleSubmit() {
    if (
      busy ||
      businessTypes.error ||
      !values.business_type
    ) {
      return;
    }

    const payload = {
      name: values.name,
      properties: values.properties,
    };

    // Enviar el tipo únicamente al crear o cuando se modifica.
    if (
      !record ||
      String(record.business_type) !== values.business_type
    ) {
      payload.business_type = Number(values.business_type);
    }

    mutation.run(
      () =>
        rdvUrbBusinessService.save(
          company.id,
          record?.id,
          payload
        ),
      onSaved
    );
  }

  return (
    <RdvUrbBusinessCapture
      title={record ? "Editar negocio" : "Nuevo negocio"}
      busy={busy}
      error={
        mutation.error ||
        businessTypes.error ||
        properties.error
      }
      onCancel={onCancel}
      onSubmit={handleSubmit}
    >
      <div className="grid gap-4 md:grid-cols-2">

        <RdvUrbBusinessField
          name="name"
          label="Nombre"
          values={values}
          onChange={setValues}
          required
          maxLength={200}
          disabled={busy}
        />

        <RdvFormField
          id="business-type"
          label="Tipo de negocio"
          required
        >
          <RdvSelect
            id="business-type"
            value={values.business_type}
            options={typeOptions}
            onChange={(event) =>
              setValues((previous) => ({
                ...previous,
                business_type: event.target.value,
              }))
            }
            disabled={busy || Boolean(businessTypes.error)}
            required
          />

          {businessTypes.loading && (
            <p role="status" className="text-sm">
              Cargando tipos de negocios…
            </p>
          )}

          {businessTypes.error && (
            <button
              type="button"
              onClick={businessTypes.reload}
              className="text-sm underline"
            >
              Reintentar catálogo
            </button>
          )}
        </RdvFormField>

        <p className="text-sm">
          Empresa: <strong>{company.name}</strong>
        </p>

      </div>

      <fieldset
        disabled={busy}
        className="space-y-2"
      >
        <legend className="font-medium">
          Inmuebles vinculados (opcional)
        </legend>

        {properties.loading && (
          <p role="status">
            Cargando inmuebles…
          </p>
        )}

        {properties.error && (
          <button
            type="button"
            onClick={properties.reload}
            className="underline"
          >
            Reintentar inmuebles
          </button>
        )}

        {properties.data?.map((property) => (
          <label
            key={property.id}
            className="flex items-center gap-2 text-sm"
          >
            <input
              type="checkbox"
              checked={values.properties.includes(property.id)}
              onChange={(event) =>
                setValues((previous) => ({
                  ...previous,
                  properties: event.target.checked
                    ? [...previous.properties, property.id]
                    : previous.properties.filter(
                        (id) => id !== property.id
                      ),
                }))
              }
            />

            {property.asset.name}
          </label>
        ))}

        {properties.data?.length === 0 && (
          <p className="text-sm text-slate-500">
            No hay inmuebles. Puede crear el negocio
            sin vincularlos.
          </p>
        )}

      </fieldset>
    </RdvUrbBusinessCapture>
  );
}
