// Componentes do Monaco carregados sob demanda: o import de ./monaco (vários MB) só acontece
// quando um editor aparece na tela.
import { lazy } from "react";

const load = () => import("./monaco");

export const Editor = lazy(() => load().then((m) => ({ default: m.Editor })));
export const DiffEditor = lazy(() =>
  load().then((m) => ({ default: m.DiffEditor })),
);
