/**
 * Campo de entrada reutilizable del Design System.
 */

export default function RdvInput({
  id,
  ref,
  compact = false,
  label,
  error,
  helperText,
  className = "",
  ...props
}) {
  const descriptionId = error || helperText
    ? `${id}-description`
    : undefined;

  if (compact) return <input id={id} ref={ref} aria-invalid={Boolean(error)} className={className} {...props} />;

  return (
    <div className="space-y-2">
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-medium text-text"
        >
          {label}
        </label>
      )}

      <input
        ref={ref}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={descriptionId}
        className={`
          min-h-11
          w-full
          rounded-xl
          border
          bg-surface
          px-3.5
          text-sm
          text-text
          outline-none
          transition
          placeholder:text-text-muted
          ${
            error
              ? "border-danger focus:ring-danger"
              : "border-border focus:border-primary focus:ring-primary"
          }
          focus:ring-2
          
          disabled:cursor-not-allowed
          disabled:bg-surface-muted
          ${className}
        `}
        {...props}
      />

      {(error || helperText) && (
        <p
          id={descriptionId}
          className={`text-xs ${
            error
              ? "text-danger"
              : "text-text-muted"
          }`}
        >
          {error || helperText}
        </p>
      )}
    </div>
  );
}