/** Administración de cuentas bancarias empresariales. */

import { useState } from "react";

import { useRdvUrbAuth } from "../../../core/auth/hooks/useRdvUrbAuth.js";
import { rdvUrbApiError } from "../../../core/http/rdvUrbApiClient.js";

import useRdvUrbCompanyRecords from "./useRdvUrbCompanyRecords.js";

import {
    rdvUrbCompanyBankAccountService,
} from "../services/rdvUrbCompanyDataService.js";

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


export default function useRdvUrbBankAccounts(companyId, readOnly, onDirty) {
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
        onDirty(true);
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
        onDirty(false);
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


    function toggleCard(value) {
        onDirty(true);
        setClearCard(value);
        setForm(current => ({ ...current, card_number: "" }));
    }

    return {
        records, loading, error, success, saving, canWrite, canDelete,
        form, editingId, showForm, change, reset, create, edit, save, remove,
        cardLastFour, clearCard, toggleCard,
    };
}
