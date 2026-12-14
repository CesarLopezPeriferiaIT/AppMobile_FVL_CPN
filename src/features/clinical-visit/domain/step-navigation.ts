/**
 * Backward navigation rules for the clinical visit wizard, derived from the
 * session history the rules engine already keeps (`sesion.historial`).
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { DatosClinicos, ValorClinico } from '../../rules-engine/domain/engine/tipos';

type HistoryStep = { readonly pantalla: string };

/** True when the screen was already evaluated and is part of the session history. */
export const isScreenCompleted = (historial: readonly HistoryStep[], screenId: string): boolean =>
  historial.some((step) => step.pantalla === screenId);

/**
 * Screen the user returns to with "Anterior" or the system back gesture.
 * - Completed screen: the step evaluated right before it.
 * - Pending screen (the current one): the last evaluated step.
 * - First step: `null`, meaning backward navigation leaves the visit.
 */
export const resolvePreviousScreen = (
  historial: readonly HistoryStep[],
  screenId: string,
): string | null => {
  const index = historial.findIndex((step) => step.pantalla === screenId);
  if (index === -1) {
    return historial.length > 0 ? historial[historial.length - 1].pantalla : null;
  }
  return index > 0 ? historial[index - 1].pantalla : null;
};

const sameValue = (a: ValorClinico, b: ValorClinico): boolean =>
  Array.isArray(a) || Array.isArray(b) ? JSON.stringify(a) === JSON.stringify(b) : a === b;

/** True when any field of the screen differs from what is already stored in the session. */
export const hasUnsavedChanges = (
  fieldKeys: readonly string[],
  current: DatosClinicos,
  saved: DatosClinicos,
): boolean => fieldKeys.some((key) => !sameValue(current[key], saved[key]));

/** Keeps only the values that belong to the given screen fields. */
export const pickScreenData = (
  fieldKeys: readonly string[],
  data: DatosClinicos,
): DatosClinicos => {
  const keys = new Set(fieldKeys);
  return Object.fromEntries(Object.entries(data).filter(([key]) => keys.has(key)));
};
