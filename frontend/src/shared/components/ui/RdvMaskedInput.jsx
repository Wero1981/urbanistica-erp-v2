import { useLayoutEffect, useRef, useState } from "react";
import RdvInput from "./RdvInput.jsx";

import {
  rdvUrbGetInputFormat,
  rdvUrbInputMessage,
  rdvUrbEditMaskedValue,
  rdvUrbDeleteMaskedValue,
  rdvUrbCanCapture,
} from "../../utils/rdvUrbInputFormats.js";
/** La máscara es visual; el formulario recibe cadenas normalizadas. */
export default function RdvMaskedInput({
  mask, value = "", name, onChange, onBlur, onKeyDown, ref, personType,
  maxLength, min, max, required = false, error, compact = false, type, pattern,
  validationMessage, ...props
}) {
  const [touched, setTouched] = useState(false);
  const inputRef = useRef(null);
  const selection = useRef(null);
  const config = rdvUrbGetInputFormat(mask, name);
  const rawValue = String(value ?? "");
  const display = config.format ? config.format(rawValue) : rawValue;
  const message = validationMessage ?? rdvUrbInputMessage(rawValue, config, { required, maxLength, min, max, personType });

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.setCustomValidity(message);
    if (selection.current !== null && input === document.activeElement) {
      if (["text", "tel", "password"].includes(input.type)) input.setSelectionRange(selection.current, selection.current);
      selection.current = null;
    }
    // Los teclados táctiles borran mediante beforeinput, sin emitir keydown.
    function beforeInput(event) {
      if (props.readOnly || !config.format || !["deleteContentBackward", "deleteContentForward"].includes(event.inputType)) return;
      event.preventDefault();
      const edited = rdvUrbDeleteMaskedValue(input.value, input.selectionStart, input.selectionEnd, event.inputType === "deleteContentBackward");
      change(edited.text, edited.cursor, event);
    }
    input.addEventListener("beforeinput", beforeInput);
    return () => input.removeEventListener("beforeinput", beforeInput);
  });

    /**
     * Procesa la captura, aplica restricciones y conserva
     * la posición del cursor.
     */
    function change(text, cursor, event) {
    const edited = rdvUrbEditMaskedValue(
        text,
        cursor,
        config
    );

    const target = event.currentTarget;

    const options = {
        required,
        maxLength,
        min,
        max,
        personType,
    };

    // Impide introducir valores que excedan los límites.
    if (!rdvUrbCanCapture(edited.value, config, options)) {
        target.value = display;

        const position = Math.max(
        0,
        Math.min(
            display.length,
            cursor - Math.max(0, text.length - display.length)
        )
        );

        if (["text", "tel", "password"].includes(target.type)) {
        target.setSelectionRange(position, position);
        }

        target.setCustomValidity(message);

        return;
    }

    selection.current = edited.cursor;

    target.value = edited.display;

    target.setCustomValidity(
        validationMessage ??
        rdvUrbInputMessage(edited.value, config, options)
    );

    if (["text", "tel", "password"].includes(target.type)) {
        target.setSelectionRange(
        edited.cursor,
        edited.cursor
        );
    }

    const normalizedTarget = new Proxy(target, {
        get: (element, key) =>
        key === "value"
            ? edited.value
            : Reflect.get(element, key, element),
    });

    onChange?.({
        ...event,
        target: normalizedTarget,
        currentTarget: normalizedTarget,
    });
    }

  return <RdvInput {...props} compact={compact} name={name}
    ref={element => {
      inputRef.current = element;
      if (typeof ref === "function") return ref(element);
      if (ref) ref.current = element;
    }}
    type={config.type ?? (config.mask === "text" ? type : "text") ?? "text"}
    inputMode={config.inputMode ?? props.inputMode}
    autoComplete={props.autoComplete ?? (config.mask === "card" ? "off" : undefined)}
    required={required} value={display}
    maxLength={config.mask === "text" ? maxLength : undefined}
    pattern={config.format ? undefined : pattern}
    min={config.mask === "text" ? min : undefined} max={config.mask === "text" ? max : undefined}
    error={error || (touched ? message : "")}
    onChange={event => change(event.target.value, event.target.selectionStart ?? event.target.value.length, event)}
    onBlur={event => { setTouched(true); onBlur?.(event); }}
    onKeyDown={event => {
      onKeyDown?.(event);
      if (props.readOnly || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || !config.format || !["Backspace", "Delete"].includes(event.key)) return;
      event.preventDefault();
      const edited = rdvUrbDeleteMaskedValue(display, event.currentTarget.selectionStart, event.currentTarget.selectionEnd, event.key === "Backspace");
      change(edited.text, edited.cursor, event);
    }}/>;
}
