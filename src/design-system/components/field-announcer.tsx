/**
 * Extension point that lets an outer layer (voice guidance) hear what happens in
 * the DS fields: focus, selection, toggles and errors. The DS only publishes the
 * events; it knows nothing about speech. Without a provider nothing happens.
 *
 * Privacy: `SensitiveFields` marks a whole subtree (e.g. the clinical visit) and
 * the `sensitive` prop marks one field. Typed values are never published; for
 * sensitive fields the selected option is not published either.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { createContext, useContext, useMemo, type ReactElement, type ReactNode } from 'react';

export type FieldAnnouncement =
  | {
      readonly kind: 'focus';
      readonly label: string;
      readonly required: boolean;
      readonly hint?: string | null;
      readonly format?: string | null;
    }
  | {
      readonly kind: 'select';
      readonly label: string;
      /** null when the field is sensitive: the option is never published. */
      readonly option: string | null;
    }
  | { readonly kind: 'toggle'; readonly label: string; readonly checked: boolean }
  | { readonly kind: 'error'; readonly label: string; readonly message: string };

export type FieldAnnouncer = (announcement: FieldAnnouncement) => void;

const AnnouncerContext = createContext<FieldAnnouncer | null>(null);
const SensitiveContext = createContext(false);

export const FieldAnnouncerProvider = ({
  announce,
  children,
}: {
  readonly announce: FieldAnnouncer | null;
  readonly children: ReactNode;
}): ReactElement => (
  <AnnouncerContext.Provider value={announce}>{children}</AnnouncerContext.Provider>
);

/** Every field inside is treated as sensitive: options and values are never published. */
export const SensitiveFields = ({ children }: { readonly children: ReactNode }): ReactElement => (
  <SensitiveContext.Provider value={true}>{children}</SensitiveContext.Provider>
);

export type FieldEvents = {
  readonly focus: (input: {
    readonly label: string;
    readonly required?: boolean;
    readonly hint?: string | null;
    readonly format?: string | null;
  }) => void;
  readonly select: (label: string, option: string) => void;
  readonly toggle: (label: string, checked: boolean) => void;
  readonly error: (label: string, message: string | null | undefined) => void;
};

/** Helpers the DS fields call; each is a no-op when no announcer is mounted. */
export const useFieldEvents = (sensitive = false): FieldEvents => {
  const announce = useContext(AnnouncerContext);
  const scopeSensitive = useContext(SensitiveContext);
  const isSensitive = sensitive || scopeSensitive;
  return useMemo(
    () => ({
      // Un campo sensible solo lee su etiqueta: la ayuda puede incluir datos personales.
      focus: ({ label, required = false, hint, format }) =>
        announce?.({
          kind: 'focus',
          label,
          required,
          hint: isSensitive ? null : hint,
          format: isSensitive ? null : format,
        }),
      select: (label, option) =>
        announce?.({ kind: 'select', label, option: isSensitive ? null : option }),
      toggle: (label, checked) => announce?.({ kind: 'toggle', label, checked }),
      error: (label, message) => {
        if (message) {
          announce?.({ kind: 'error', label, message });
        }
      },
    }),
    [announce, isSensitive],
  );
};
