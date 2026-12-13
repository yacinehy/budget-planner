/**
 * Règle de mot de passe, identique à celle réglée dans Supabase
 * (10 caractères minimum, majuscule, minuscule et chiffre) : on prévient avant l'envoi.
 */
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_RULE = `au moins ${PASSWORD_MIN_LENGTH} caractères, avec une majuscule, une minuscule et un chiffre`;

/** Ce qui manque au mot de passe, en clair ; vide s'il respecte la règle. */
export function passwordProblems(password: string): string[] {
  const missing: string[] = [];
  if (password.length < PASSWORD_MIN_LENGTH) missing.push(`${PASSWORD_MIN_LENGTH - password.length} caractère(s)`);
  if (!/[A-Z]/.test(password)) missing.push("une majuscule");
  if (!/[a-z]/.test(password)) missing.push("une minuscule");
  if (!/\d/.test(password)) missing.push("un chiffre");
  return missing;
}

/** N'accepte qu'un chemin interne (« /… »), jamais une autre adresse : évite les redirections piégées. */
export function safeNextPath(next: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}
