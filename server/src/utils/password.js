/**
 * Politique de mot de passe (SEC-9) — partagée création / changement.
 * 12 caractères minimum, au moins une lettre et un chiffre.
 * Volontairement simple : pas de règle de symboles imposée (contre-productif),
 * plutôt viser la longueur. Un zxcvbn peut être branché ici plus tard.
 */
export const PASSWORD_RULE =
  '12 caractères minimum, avec au moins une lettre et un chiffre.';

export function isStrongPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 12) return false;
  if (!/[A-Za-zÀ-ÿ]/.test(pw)) return false;
  if (!/[0-9]/.test(pw)) return false;
  return true;
}
