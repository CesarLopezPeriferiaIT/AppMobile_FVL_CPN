/**
 * Labeled text field of the authentication forms, with its inline error. Built
 * on the design system TextField; `editable={false}` shows it disabled.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import type { ReactElement } from 'react';

import { TextField, type TextFieldProps } from '../../../../design-system';

export type FormFieldProps = Omit<TextFieldProps, 'label' | 'error'> & {
  readonly label: string;
  readonly error: string | null;
  // Compatibilidad con el TextInput anterior: false equivale a disabled.
  readonly editable?: boolean;
};

export const FormField = ({
  label,
  error,
  editable = true,
  disabled,
  ...input
}: FormFieldProps): ReactElement => (
  <TextField
    label={label}
    error={error}
    disabled={disabled ?? !editable}
    placeholder={label}
    autoCapitalize="none"
    autoCorrect={false}
    accessibilityLabel={label}
    {...input}
  />
);
