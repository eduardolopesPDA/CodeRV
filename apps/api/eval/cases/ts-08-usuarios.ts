interface Usuario {
  id: string;
  email: string;
  gerenteId?: string;
}

export function emailDoGerente(usuarios: Usuario[], usuarioId: string): string {
  const usuario = usuarios.find((u) => u.id === usuarioId);
  const gerente = usuarios.find((u) => u.id === usuario?.gerenteId);
  return gerente!.email;
}

export function emailOuPadrao(usuarios: Usuario[], usuarioId: string): string {
  const usuario = usuarios.find((u) => u.id === usuarioId);
  return usuario?.email ?? "sem-email@empresa.com";
}
