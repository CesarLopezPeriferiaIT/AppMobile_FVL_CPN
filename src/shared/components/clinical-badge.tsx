/**
 * Accessible clinical status badge pairing an explicit icon, text label, and
 * semantic color so clinical states never rely on color alone. Renders the
 * design system `Pill`.
 *
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import type { ReactElement } from 'react';

import { Pill, type NoticeTone } from '../../design-system';

type ClinicalBadgeProps = {
  readonly tone: NoticeTone;
  readonly label: string;
  readonly accessibilityHint?: string;
};

export function ClinicalBadge({
  tone,
  label,
  accessibilityHint,
}: ClinicalBadgeProps): ReactElement {
  return <Pill tone={tone} label={label} accessibilityHint={accessibilityHint} />;
}
