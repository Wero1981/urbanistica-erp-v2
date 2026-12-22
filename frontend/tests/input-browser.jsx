import { createRef, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import RdvMaskedInput from "../src/shared/components/ui/RdvMaskedInput.jsx";
import RdvUrbDateInput from "../src/shared/components/workspace/RdvUrbDateInput.jsx";
import RdvUrbField from "../src/shared/components/workspace/RdvUrbField.jsx";
import RdvUrbPercentageInput from "../src/shared/components/workspace/RdvUrbPercentageInput.jsx";

const root = createRoot(document.getElementById("root"));
const output = document.getElementById("result");
const checks = [];
const ref = createRef();
let setExternal;
let latest;

export default function RdvUrbInputHarness({ Component = RdvMaskedInput, initial = "", date = false, ...props }) {
  const [value, setValue] = useState(initial);

  useLayoutEffect(() => {
    setExternal = setValue;
    latest = value;
  }, [value]);
  return <form><Component ref={ref} id="capture" {...props} value={value} onChange={event => setValue(date ? event : event.target.value)}/></form>;
}
function mount(props) {
  flushSync(() => root.render(<RdvUrbInputHarness key={checks.length} {...props}/>));
  return document.querySelector("#capture");
}
function check(condition, message) {
  if (!condition) throw new Error(message);
  checks.push(message);
}
function input(element, text, cursor = text.length) {
  element.focus();
  flushSync(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(element, text);
    if (element.type !== "email") element.setSelectionRange(cursor, cursor);
    element.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste" }));
  });
}
function key(element, name, start, end = start) {
  element.focus();
  element.setSelectionRange(start, end);
  flushSync(() => element.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true })));
}

try {
  let element = mount({ mask: "phone" });
  check(ref.current === element, "Referencia apunta al input");
  input(element, "(442) 123-4567");
  check(latest === "4421234567" && element.value === "(442) 123-4567", "Pegado de teléfono normalizado");
  key(element, "Backspace", 6);
  check(latest === "441234567" && element.selectionStart === 3, "Borrado junto al paréntesis conserva cursor");
  flushSync(() => setExternal("4421234567"));
  element.setSelectionRange(9, 9);
  flushSync(() => element.dispatchEvent(new InputEvent("beforeinput", { bubbles: true, cancelable: true, inputType: "deleteContentForward" })));
  check(latest === "442123567", "Borrado táctil junto al guion");
  flushSync(() => setExternal("+34911234567"));
  check(element.value === "+34911234567" && element.checkValidity(), "Valor externo internacional actualiza máscara y validez");
  flushSync(() => setExternal("123"));
  check(!element.checkValidity(), "Valor externo inválido bloquea validación nativa");

  element = mount({ mask: "clabe", pattern: "[0-9]{18}", maxLength: 18 });
  input(element, "032 180 00011835971 9");
  check(latest === "032180000118359719" && element.checkValidity(), "CLABE visual no entra en conflicto con pattern ni longitud");
  input(element, "032180000118359718");
  check(!element.checkValidity(), "CLABE incorrecta bloquea formulario");

  element = mount({ mask: "currency" });
  input(element, "150000");
  check(latest === "1500.00" && element.value === "$1,500.00", "Moneda captura centavos sin punto");
  key(element, "Backspace", 0, element.value.length);
  check(latest === "" && element.value === "", "Selección completa borra moneda");
  input(element, "9999999999999999");
  check(latest === "99999999999999.99" && element.checkValidity(), "Precisión monetaria máxima");
  input(element, "10000000000000000");

  check(
    latest === "99999999999999.99" &&
    element.value === "$99,999,999,999,999.99" &&
    element.checkValidity(),
    "Rechaza importes superiores al límite monetario"
  );

  flushSync(() => setExternal("100000000000000.00"));

check(
  !element.checkValidity(),
  "Un importe externo superior al máximo bloquea el formulario"
);

flushSync(() => setExternal("99999999999999.99"));

check(
  element.checkValidity(),
  "Restaurar un importe válido recupera la validez"
);

element = mount({
  Component: RdvUrbPercentageInput,
  max: "25.50"
});

check(
  ref.current === element,
  "Referencia del porcentaje llega al input"
);

input(element, "2550");

check(
  latest === "25.50" &&
  element.value === "25.50 %" &&
  element.checkValidity(),
  "Porcentaje automático"
);

input(element, "2551");

check(
  latest === "25.50" &&
  element.value === "25.50 %" &&
  element.checkValidity(),
  "Rechaza porcentajes superiores al límite configurable"
);

flushSync(() => setExternal("25.51"));

check(
  !element.checkValidity(),
  "Porcentaje externo superior al máximo bloquea el formulario"
);

flushSync(() => setExternal("25.50"));

check(
  element.checkValidity(),
  "Restaurar porcentaje válido recupera la validez"
);

flushSync(() => setExternal("0.00"));

check(
  !element.checkValidity(),
  "Porcentaje inferior al mínimo bloquea el formulario"
);
  check(!element.checkValidity(), "Porcentaje respeta límite configurable");

  element = mount({ Component: RdvUrbDateInput, date: true, initial: "2024-02-29", min: "2024-01-01" });
  check(element.value === "29/02/2024" && element.checkValidity(), "Fecha inicial ISO");
  flushSync(() => setExternal("2026-12-21"));
  check(element.value === "21/12/2026", "Fecha actualizada externamente");
  input(element, "31042026");
  check(latest === "" && element.value === "31/04/2026" && !element.checkValidity(), "Fecha imposible opcional conserva captura e impide guardar");
  input(element, "29");
  check(element.value === "29" && !element.checkValidity(), "Fecha parcial visible");
  input(element, "29022024");
  check(latest === "2024-02-29" && element.checkValidity(), "Fecha bisiesta válida");
  input(element, "01012023");
  check(!element.checkValidity(), "Fecha respeta mínimo");
  key(element, "Backspace", 0, element.value.length);
  check(latest === "" && element.checkValidity(), "Fecha opcional vacía válida");

  element = mount({ mask: "rfc", personType: "moral" });
  input(element, "abc010101ab1");
  check(latest === "ABC010101AB1" && element.checkValidity(), "RFC normaliza mayúsculas");
  element = mount({ mask: "card" });
  input(element, "4111 1111 1111 1111");
  check(element.type === "password" && element.checkValidity(), "Tarjeta protegida y Luhn válido");
  element = mount({ Component: RdvUrbField, date: true, name: "postal_code", label: "Código postal" });
  input(element, "06000");
  check(latest === "06000" && element.checkValidity(), "Field integra máscara y conserva ceros");
  output.textContent = `PASS ${checks.length}\n${checks.join("\n")}`;
} catch (error) {
  output.textContent = `FAIL después de ${checks.length}: ${error.stack}`;
}
