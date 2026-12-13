export class MonitorDeFila {
  private timer?: ReturnType<typeof setInterval>;
  private ultimoTamanho = 0;

  constructor(private readonly lerTamanho: () => Promise<number>) {}

  iniciar(intervaloMs = 5000): void {
    this.timer = setInterval(async () => {
      this.ultimoTamanho = await this.lerTamanho();
    }, intervaloMs);
  }

  parar(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }

  get tamanho(): number {
    return this.ultimoTamanho;
  }
}
