import { createBrowserRouter, Navigate } from "react-router-dom";
import { LoginPage } from "@/features/auth/LoginPage";
import { RegisterPage } from "@/features/auth/RegisterPage";
import { ProjectsPage } from "@/features/projects/ProjectsPage";
import { ProjectLayout } from "@/features/projects/ProjectLayout";
import { ContextPage } from "@/features/projects/ContextPage";
import { AnalysisPage } from "@/features/analysis/AnalysisPage";
import { HistoryPage } from "@/features/analysis/HistoryPage";
import { SpecsPage } from "@/features/specs/SpecsPage";
import { AnalysisDetailPage } from "@/features/analysis/AnalysisDetailPage";
import { NotFoundPage } from "@/features/NotFoundPage";
import { PublicOnlyRoute, ProtectedRoute } from "./guards";

export const router = createBrowserRouter([
  {
    element: <PublicOnlyRoute />,
    children: [
      { path: "/login", element: <LoginPage /> },
      { path: "/register", element: <RegisterPage /> },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: "/",
        element: <Navigate to="/projects" replace />,
      },
      { path: "/projects", element: <ProjectsPage /> },
      {
        path: "/projects/:projectId",
        element: <ProjectLayout />,
        children: [
          { index: true, element: <Navigate to="revisao" replace /> },
          { path: "revisao", element: <AnalysisPage /> },
          { path: "historico", element: <HistoryPage /> },
          { path: "historico/:analysisId", element: <AnalysisDetailPage /> },
          { path: "specs", element: <SpecsPage /> },
          { path: "contexto", element: <ContextPage /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
