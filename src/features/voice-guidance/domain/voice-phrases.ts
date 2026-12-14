/**
 * Spoken phrases (Spanish LATAM). Every phrase is built from texts the form
 * already shows (labels, hints, errors): nothing here duplicates UI copy.
 * Values typed by the user are never part of a phrase; selected options are
 * spoken only for non-sensitive fields.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

const join = (parts: readonly (string | null | undefined | false)[]): string =>
  parts
    .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
    .map((part) => part.trim().replace(/[.:]+$/, ''))
    .join('. ')
    .concat('.');

export const formIntroPhrase = (input: {
  readonly title: string;
  readonly steps?: number;
  readonly instruction?: string;
}): string =>
  join([
    input.title,
    input.steps && input.steps > 1 ? `${input.steps} pasos` : null,
    input.instruction,
  ]);

/** The clinical flow branches, so the total is unknown: "Paso 3: Signos vitales". */
export const stepPhrase = (input: {
  readonly number: number;
  readonly name: string;
  readonly total?: number;
}): string =>
  input.total
    ? join([`Paso ${input.number} de ${input.total}: ${input.name}`])
    : join([`Paso ${input.number}: ${input.name}`]);

export const fieldFocusPhrase = (input: {
  readonly label: string;
  readonly required?: boolean;
  readonly hint?: string | null;
  readonly format?: string | null;
}): string =>
  join([
    input.label,
    input.required ? 'obligatorio' : null,
    input.hint,
    input.format ? `Formato: ${input.format}` : null,
  ]);

export const selectionPhrase = (input: {
  readonly label: string;
  readonly option: string;
  readonly sensitive: boolean;
}): string =>
  input.sensitive
    ? join([input.label, 'opción seleccionada'])
    : join([input.label, `${input.option} seleccionado`]);

export const checkboxPhrase = (input: {
  readonly label: string;
  readonly checked: boolean;
}): string => join([input.label, input.checked ? 'marcado' : 'desmarcado']);

export const fieldErrorPhrase = (input: {
  readonly label: string;
  readonly message: string;
}): string => join([`Error en ${input.label}`, input.message]);

export const submitResultPhrase = (input: {
  readonly errorCount: number;
  readonly firstError?: string | null;
  readonly successMessage?: string;
}): string => {
  if (input.errorCount === 0) {
    return join([input.successMessage ?? 'Formulario enviado']);
  }
  const summary =
    input.errorCount === 1
      ? 'Hay 1 campo por corregir'
      : `Hay ${input.errorCount} campos por corregir`;
  return join([summary, input.firstError]);
};
