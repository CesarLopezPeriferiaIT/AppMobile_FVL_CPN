/**
 * Spacing shared by the authentication form screens, derived from the design-system
 * spacing scale.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { tokens } from '../../../design-system';

const { space } = tokens.primitive;

// [NO DEFINIDO EN DS] 60 no es un paso de la escala: se compone como 40 + 20 para conservar el layout.
export const FORM_TOP_SPACING = space['10'] + space['5'];

export const FORM_BOTTOM_SPACING = space['6'];
