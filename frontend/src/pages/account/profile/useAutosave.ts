import { useEffect, useRef } from 'react';

/** Debounced autosave — fires `save` after `delayMs` of quiet changes. */
export function useAutosave<T>(
  value: T,
  save: (value: T) => void | Promise<void>,
  delayMs = 300,
  onError?: (error: unknown) => void,
) {
  const first = useRef(true);
  const saveRef = useRef(save);
  const errorRef = useRef(onError);
  const pendingRef = useRef(false);
  saveRef.current = save;
  errorRef.current = onError;

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pendingRef.current = true;
    const t = window.setTimeout(async () => {
      pendingRef.current = false;
      try {
        await saveRef.current(value);
      } catch (err) {
        errorRef.current?.(err);
      }
    }, delayMs);
    return () => window.clearTimeout(t);
  }, [value, delayMs]);

  // C1/M3: Warn before unload when there are unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (pendingRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);
}
