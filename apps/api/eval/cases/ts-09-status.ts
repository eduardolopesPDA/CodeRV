type Evento = "pago" | "enviado" | "cancelado" | "estornado";

export function proximoStatus(evento: Evento): string {
  let status = "pendente";
  switch (evento) {
    case "pago":
      status = "em_preparo";
    case "enviado":
      status = "em_transito";
      break;
    case "cancelado":
    // falls through
    case "estornado":
      status = "encerrado";
      break;
  }
  return status;
}
