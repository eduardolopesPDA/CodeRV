import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Menu as MenuIcon } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { Logo } from "./Logo";

export function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  // Remonta só ao trocar de página ou de projeto ("/projects/<id>"), não ao trocar de aba dentro
  // do projeto: com a chave igual ao caminho inteiro, cada aba remontava tudo, inclusive as
  // próprias abas, e o foco do teclado se perdia.
  const pageKey = location.pathname.split("/").slice(0, 3).join("/");
  const firstRender = useRef(true);

  // Ao trocar de página, o foco vai para o título dela (o leitor de tela anuncia a página nova).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const main = mainRef.current;
    if (!main) return;
    const focus = (target: HTMLElement) => {
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    };
    const heading = main.querySelector<HTMLElement>("h1");
    if (heading) return focus(heading);
    // A página ainda está carregando: foca o main já e passa para o título quando ele aparecer.
    focus(main);
    const observer = new MutationObserver(() => {
      const appeared = main.querySelector<HTMLElement>("h1");
      if (!appeared) return;
      observer.disconnect();
      if (document.activeElement === main) focus(appeared);
    });
    observer.observe(main, { childList: true, subtree: true });
    const timeout = window.setTimeout(() => observer.disconnect(), 2000);
    return () => {
      observer.disconnect();
      window.clearTimeout(timeout);
    };
  }, [pageKey]);

  return (
    <div className="flex min-h-screen bg-bg">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-papaya-500 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-carbon-950"
      >
        Pular para o conteúdo
      </a>
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-bg/85 px-4 py-3 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Abrir menu"
            className="rounded-field border border-line bg-surface p-2 text-muted transition-colors hover:text-ink"
          >
            <MenuIcon className="h-4 w-4" />
          </button>
          <Logo to="/projects" />
        </header>

        <main
          key={pageKey}
          ref={mainRef}
          id="conteudo"
          className="min-w-0 flex-1 animate-fade-in outline-none"
        >
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
