/* oxlint-disable react/set-state-in-effect -- This provider synchronizes local state with authenticated remote project data. */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createProject, getProjects } from "../services/api";
import { useAuth } from "./AuthProvider";

const ProjectContext = createContext(null);
const SELECTED_PROJECT_KEY = "squawk.selected-project-id";

function projectId(project) {
  return project.id || project._id;
}

export function ProjectProvider({ children }) {
  const { token, isAuthenticated, isReady } = useAuth();
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectIdState] = useState(
    () => localStorage.getItem(SELECTED_PROJECT_KEY) || ""
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const refreshProjects = useCallback(async () => {
    if (!token) return [];

    setIsLoading(true);
    setError("");
    try {
      const data = await getProjects(token);
      const nextProjects = data.projects || [];
      setProjects(nextProjects);

      const storedId = localStorage.getItem(SELECTED_PROJECT_KEY);
      const hasStoredProject = nextProjects.some((project) => projectId(project) === storedId);
      const nextId = hasStoredProject ? storedId : projectId(nextProjects[0]) || "";

      setSelectedProjectIdState(nextId);
      if (nextId) localStorage.setItem(SELECTED_PROJECT_KEY, nextId);
      else localStorage.removeItem(SELECTED_PROJECT_KEY);

      return nextProjects;
    } catch (requestError) {
      setError(requestError.message);
      throw requestError;
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  // This effect synchronizes project state with the authenticated session.
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => {
    if (!isReady) return;
    if (!isAuthenticated) {
      setProjects([]);
      setSelectedProjectIdState("");
      return;
    }

    refreshProjects().catch(() => {});
  }, [isReady, isAuthenticated, refreshProjects]);

  function selectProject(id) {
    setSelectedProjectIdState(id);
    if (id) localStorage.setItem(SELECTED_PROJECT_KEY, id);
    else localStorage.removeItem(SELECTED_PROJECT_KEY);
  }

  const addProject = useCallback(async (name) => {
    const data = await createProject(token, { name });
    const createdProject = data.project;
    await refreshProjects();
    selectProject(projectId(createdProject));
    return data;
  }, [token, refreshProjects]);

  const selectedProject = projects.find((project) => projectId(project) === selectedProjectId) || null;

  const value = useMemo(
    () => ({
      projects,
      selectedProject,
      selectedProjectId,
      isLoading,
      error,
      selectProject,
      refreshProjects,
      addProject,
    }),
    [projects, selectedProject, selectedProjectId, isLoading, error, refreshProjects, addProject]
  );

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

// oxlint-disable-next-line react/only-export-components
export function useProjects() {
  const context = useContext(ProjectContext);
  if (!context) throw new Error("useProjects must be used inside ProjectProvider");
  return context;
}

// oxlint-disable-next-line react/only-export-components
export { projectId };
