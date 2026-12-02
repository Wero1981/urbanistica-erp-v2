/** Administración de cuentas bancarias empresariales. */

import { useState } from "react";

import { useRdvUrbAuth } from "../../../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbApiError } from "../../../../../core/http/rdvUrbApiClient.js";

import useRdvUrbCompanyRecords from "../../../hooks/useRdvUrbCompanyRecords.js";

import {
    rdvUrbCompanyBankAccountService,
} from "../../../services/rdvUrbCompanyDataService.js";

import RdvDataTable from "../../../../../shared/components/tables/RdvDataTable.jsx";
import RdvForm from "../../../../../shared/components/ui/RdvForm.jsx";
import RdvFormField from "../../../../../shared/components/ui/RdvFormField.jsx";
import RdvInput from "../../../../../shared/components/ui/RdvInput.jsx";
import RdvTextarea from "../../../../../shared/components/ui/RdvTextarea.jsx";


/** Estado inicial de una cuenta bancaria. */
const RDV_URB_EMPTY_BANK_ACCOUNT = {
    bank_name: "",
    account_holder: "",
    account_number: "",
    clabe: "",
    card_number: "",
    currency: "MXN",
    alias: "",
    notes: "",
};


/** Oculta los dígitos de un identificador bancario. */
function rdvUrbMaskBankNumber(value) {
    if (!value) return "—";

    return `•••• ${String(value).slice(-4)}`;
}


/**
 * Administra las cuentas bancarias de la empresa activa.
 *
 * @param {Object} props
 * @param {number|string} props.companyId - Empresa activa.
 * @param {() => void} props.onComplete - Finaliza la captura.
 * @param {() => void} props.onCancel - Regresa a la ficha.
 */
export default function RdvUrbCompanyBankAccountsForm({
    companyId,
    onComplete,
    onCancel,
    readOnly = false,
}) {
    const { role } = useRdvUrbAuth();

    const {
        records,
        loading,
        error,
        setError,
        reload,
    } = useRdvUrbCompanyRecords(
        companyId,
        rdvUrbCompanyBankAccountService,
    );

    const [form, setForm] = useState(
        RDV_URB_EMPTY_BANK_ACCOUNT,
    );

    const [editingId, setEditingId] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [saving, setSaving] = useState(false);
    const [success, setSuccess] = useState("");
    const [cardLastFour, setCardLastFour] = useState("");
    const [clearCard, setClearCard] = useState(false);

    const canWrite = !readOnly && (
        role === "administrador" ||
        role === "capturista"
    );

    const canDelete = !readOnly && role === "administrador";


    /** Actualiza el estado del formulario. */
    function change(event) {
        const { name, value } = event.target;

        let normalizedValue = value;

        if (
            ["account_number", "clabe", "card_number"].includes(name)
        ) {
            normalizedValue = value.replace(/[^0-9]/g, "");
        }

        if (name === "currency") {
            normalizedValue = value.toUpperCase();
        }

        setForm((current) => ({
            ...current,
            [name]: normalizedValue,
        }));
    }


    /** Limpia y cierra el formulario. */
    function reset() {
        setForm({ ...RDV_URB_EMPTY_BANK_ACCOUNT });
        setEditingId(null);
        setCardLastFour("");
        setClearCard(false);
        setShowForm(false);
        setError("");
    }


    /** Prepara el registro de una nueva cuenta. */
    function create() {
        reset();
        setSuccess("");
        setShowForm(true);
    }


    /** Carga una cuenta existente para editarla. */
    function edit(record) {
        setEditingId(record.id);

        setForm({
            bank_name: record.bank_name ?? "",
            account_holder: record.account_holder ?? "",
            account_number: record.account_number ?? "",
            clabe: record.clabe ?? "",
            card_number: "",
            currency: record.currency ?? "MXN",
            alias: record.alias ?? "",
            notes: record.notes ?? "",
        });

        setCardLastFour(record.card_last_four ?? "");
        setClearCard(false);
        setSuccess("");
        setError("");
        setShowForm(true);
    }


    /** Registra o actualiza una cuenta bancaria. */
    async function save() {
        if (!canWrite || saving) return;

        setSaving(true);
        setError("");
        setSuccess("");

        try {
            const payload = { ...form };

            // Si no se captura otra tarjeta, conserva la existente.
            if (!payload.card_number) {
                delete payload.card_number;
            }

            // Elimina la referencia de tarjeta si se solicita.
            if (clearCard) {
                payload.card_number = "";
            }

            if (editingId !== null) {
                await rdvUrbCompanyBankAccountService.update(
                    companyId,
                    editingId,
                    payload,
                );
            } else {
                await rdvUrbCompanyBankAccountService.create(
                    companyId,
                    payload,
                );
            }

            reset();

            setSuccess(
                editingId !== null
                    ? "Cuenta bancaria actualizada correctamente."
                    : "Cuenta bancaria registrada correctamente.",
            );

            await reload();

        } catch (requestError) {
            setError(rdvUrbApiError(requestError));

        } finally {
            // Evita conservar el número completo después de la petición.
            setForm((current) => ({
                ...current,
                card_number: "",
            }));

            setSaving(false);
        }
    }


    /** Realiza la baja lógica de una cuenta bancaria. */
    async function remove(id) {
        if (!canDelete || saving) return;

        if (
            !window.confirm(
                "¿Desea dar de baja esta cuenta bancaria?",
            )
        ) {
            return;
        }

        setSaving(true);
        setError("");
        setSuccess("");

        try {
            await rdvUrbCompanyBankAccountService.remove(
                companyId,
                id,
            );

            if (editingId === id) {
                reset();
            }

            setSuccess("Cuenta bancaria dada de baja correctamente.");

            await reload();

        } catch (requestError) {
            setError(rdvUrbApiError(requestError));

        } finally {
            setSaving(false);
        }
    }


    /** Columnas de la tabla de cuentas bancarias. */
    const columns = [
        {
            key: "bank_name",
            header: "Banco",
        },
        {
            key: "alias",
            header: "Identificador",
            render: (record) => record.alias || "—",
        },
        {
            key: "account_holder",
            header: "Titular",
        },
        {
            key: "account_number",
            header: "Cuenta",
            render: (record) =>
                rdvUrbMaskBankNumber(record.account_number),
        },
        {
            key: "clabe",
            header: "CLABE",
            render: (record) =>
                rdvUrbMaskBankNumber(record.clabe),
        },
        {
            key: "card_last_four",
            header: "Tarjeta",
            render: (record) =>
                rdvUrbMaskBankNumber(record.card_last_four),
        },
        {
            key: "currency",
            header: "Moneda",
        },
        {
            key: "actions",
            header: "Acciones",
            render: (record) => (
                <div className="flex gap-2">

                    {canWrite && (
                        <button
                            type="button"
                            disabled={saving}
                            onClick={() => edit(record)}
                            className="rounded-lg border px-3 py-1.5 text-sm"
                        >
                            Editar
                        </button>
                    )}

                    {canDelete && (
                        <button
                            type="button"
                            disabled={saving}
                            onClick={() => remove(record.id)}
                            className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700"
                        >
                            Eliminar
                        </button>
                    )}

                </div>
            ),
        },
    ];


    return (
        <div className="space-y-8">

            <RdvDataTable
                columns={columns}
                data={records}
                caption="Cuentas bancarias registradas"
                loading={loading}
                error={error}
                emptyTitle="No hay cuentas bancarias registradas"
                emptyDescription="Agregue una cuenta bancaria de la empresa."
                toolbar={
                    canWrite && (
                        <button
                            type="button"
                            onClick={create}
                            disabled={saving}
                            className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white"
                        >
                            Agregar cuenta bancaria
                        </button>
                    )
                }
            />

            {success && (
                <p
                    role="status"
                    className="rounded-xl bg-green-50 p-4 text-green-700"
                >
                    {success}
                </p>
            )}

            {showForm && canWrite && (
                <RdvForm
                    title={
                        editingId !== null
                            ? "Editar cuenta bancaria"
                            : "Agregar cuenta bancaria"
                    }
                    description="Capture la información bancaria de la empresa."
                    onSubmit={save}
                    onCancel={reset}
                    saving={saving}
                    submitLabel={
                        editingId !== null
                            ? "Guardar cambios"
                            : "Registrar cuenta"
                    }
                >

                    <div className="grid gap-6 md:grid-cols-2">

                        {/* Institución bancaria */}
                        <RdvFormField
                            id="bank-name"
                            label="Institución bancaria"
                            required
                        >
                            <RdvInput
                                id="bank-name"
                                name="bank_name"
                                value={form.bank_name}
                                onChange={change}
                                maxLength={150}
                                disabled={saving}
                                required
                            />
                        </RdvFormField>


                        {/* Titular */}
                        <RdvFormField
                            id="bank-account-holder"
                            label="Titular de la cuenta"
                            required
                        >
                            <RdvInput
                                id="bank-account-holder"
                                name="account_holder"
                                value={form.account_holder}
                                onChange={change}
                                maxLength={200}
                                disabled={saving}
                                required
                            />
                        </RdvFormField>


                        {/* Número de cuenta */}
                        <RdvFormField
                            id="bank-account-number"
                            label="Número de cuenta"
                            required
                        >
                            <RdvInput
                                id="bank-account-number"
                                name="account_number"
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]+"
                                maxLength={30}
                                value={form.account_number}
                                onChange={change}
                                autoComplete="off"
                                disabled={saving}
                                required
                            />
                        </RdvFormField>


                        {/* CLABE interbancaria */}
                        <RdvFormField
                            id="bank-clabe"
                            label="CLABE interbancaria"
                        >
                            <RdvInput
                                id="bank-clabe"
                                name="clabe"
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]{18}"
                                maxLength={18}
                                value={form.clabe}
                                onChange={change}
                                autoComplete="off"
                                disabled={saving}
                                placeholder="18 dígitos"
                            />
                        </RdvFormField>


                        {/* Tarjeta bancaria */}
                        <RdvFormField
                            id="bank-card-number"
                            label="Número de tarjeta (opcional)"
                        >
                            <RdvInput
                                id="bank-card-number"
                                name="card_number"
                                type="password"
                                inputMode="numeric"
                                pattern="[0-9]{13,19}"
                                maxLength={19}
                                value={form.card_number}
                                onChange={change}
                                autoComplete="off"
                                disabled={saving || clearCard}
                                placeholder="Número de tarjeta"
                            />

                            <p className="mt-2 text-xs text-slate-500">
                                Solo se conservarán los últimos cuatro dígitos.
                            </p>

                            {cardLastFour && (
                                <div className="mt-3 space-y-2">

                                    <p className="text-sm text-slate-600">
                                        Tarjeta registrada: •••• {cardLastFour}
                                    </p>

                                    <label className="flex items-center gap-2 text-sm">
                                        <input
                                            type="checkbox"
                                            checked={clearCard}
                                            disabled={saving}
                                            onChange={(event) => {
                                                setClearCard(event.target.checked);

                                                setForm((current) => ({
                                                    ...current,
                                                    card_number: "",
                                                }));
                                            }}
                                        />

                                        Eliminar referencia de tarjeta
                                    </label>

                                </div>
                            )}
                        </RdvFormField>


                        {/* Moneda */}
                        <RdvFormField
                            id="bank-currency"
                            label="Moneda"
                            required
                        >
                            <RdvInput
                                id="bank-currency"
                                name="currency"
                                value={form.currency}
                                onChange={change}
                                maxLength={3}
                                pattern="[A-Z]{3}"
                                disabled={saving}
                                placeholder="MXN"
                                required
                            />
                        </RdvFormField>


                        {/* Identificador interno */}
                        <RdvFormField
                            id="bank-alias"
                            label="Nombre identificador"
                        >
                            <RdvInput
                                id="bank-alias"
                                name="alias"
                                value={form.alias}
                                onChange={change}
                                maxLength={100}
                                disabled={saving}
                                placeholder="Ej. Cuenta de operaciones"
                            />
                        </RdvFormField>


                        {/* Observaciones */}
                        <div className="md:col-span-2">

                            <RdvFormField
                                id="bank-notes"
                                label="Observaciones"
                            >
                                <RdvTextarea
                                    id="bank-notes"
                                    name="notes"
                                    value={form.notes}
                                    onChange={change}
                                    disabled={saving}
                                    rows={3}
                                />
                            </RdvFormField>

                        </div>

                    </div>

                </RdvForm>
            )}

            {!readOnly && <div className="flex justify-end gap-3 border-t border-slate-200 pt-6">

                <button
                    type="button"
                    onClick={onCancel}
                    disabled={saving}
                    className="rounded-xl border px-5 py-2.5 text-sm"
                >
                    Volver
                </button>

                <button
                    type="button"
                    onClick={onComplete}
                    disabled={saving || showForm}
                    className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
                >
                    Finalizar
                </button>

            </div>}

        </div>
    );
}
