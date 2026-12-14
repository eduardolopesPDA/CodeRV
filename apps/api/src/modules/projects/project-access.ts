import type { NextFunction, Response } from "express";
import type { Project } from "@prisma/client";
import type { AuthenticatedRequest } from "../auth/auth.middleware";
import { getUserProject } from "./projects.service";

export interface ProjectRequest extends AuthenticatedRequest {
  /** O projeto do parâmetro da rota, já conferido como do usuário logado. */
  project?: Project;
}

/**
 * IDOR (CLAUDE.md): toda rota com projeto no caminho passa por aqui. A consulta filtra pelo dono
 * e, se o projeto for de outra pessoa ou não existir, responde 404 (não 403, para não confirmar
 * que ele existe). Use depois do requireAuth.
 */
export function requireOwnedProject(param: string) {
  return async (req: ProjectRequest, res: Response, next: NextFunction) => {
    const project = await getUserProject(req.params[param], req.userId!);
    if (!project) return res.status(404).json({ error: "NOT_FOUND" });
    req.project = project;
    next();
  };
}
