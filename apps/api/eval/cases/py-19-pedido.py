from dataclasses import dataclass, field
from decimal import Decimal


@dataclass(frozen=True)
class ItemPedido:
    descricao: str
    preco_unitario: Decimal
    quantidade: int = 1

    def subtotal(self) -> Decimal:
        return self.preco_unitario * self.quantidade


@dataclass
class Pedido:
    itens: list[ItemPedido] = field(default_factory=list)

    def total(self) -> Decimal:
        return sum((item.subtotal() for item in self.itens), Decimal("0"))
