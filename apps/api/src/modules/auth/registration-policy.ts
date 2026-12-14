// Quem pode criar conta. REGISTRATION_ALLOWED_EMAILS aceita uma lista de e-mails separada por
// vírgula, ou "*" para cadastro aberto. Sem a variável, o cadastro continua aberto fora de produção
// (dev e testes, como sempre foi) e fica fechado em produção: cada conta gasta créditos de IA, então
// publicar sem pensar nisso não pode abrir o cadastro para qualquer pessoa.
export type RegistrationPolicy = { open: true } | { open: false; emails: Set<string> };

export function parseRegistrationPolicy(value: string | undefined, nodeEnv: string | undefined): RegistrationPolicy {
  const entries = (value ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (entries.includes("*")) return { open: true };
  if (entries.length === 0) return nodeEnv === "production" ? { open: false, emails: new Set() } : { open: true };
  return { open: false, emails: new Set(entries) };
}

export function canRegister(policy: RegistrationPolicy, email: string): boolean {
  return policy.open || policy.emails.has(email.trim().toLowerCase());
}
