import useRdvCaptureShortcuts from "../../../core/navigation/hooks/useRdvCaptureShortcuts.js";

export default function useRdvUrbPropertyShortcuts(options) {
  useRdvCaptureShortcuts({ ...options, scope: "properties" });
}
