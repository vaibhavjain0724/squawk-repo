import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./components/AuthProvider";
import AppShell from "./components/AppShell";
import { ProjectProvider } from "./components/ProjectProvider";
import { ProtectedRoute, PublicOnlyRoute } from "./components/RouteGuards";
import IssueDetail from "./pages/IssueDetail";
import Issues from "./pages/Issues";
import Login from "./pages/Login";
import Overview from "./pages/Overview";
import Projects from "./pages/Projects";
import Signup from "./pages/Signup";
import Tutorials from "./pages/Tutorials";
import DemoPlayground from "./pages/DemoPlayground";
import Analytics from "./pages/Analytics";
import DeveloperDashboard from "./pages/DeveloperDashboard";

function HomeRedirect() {
  const { isReady, isAuthenticated } = useAuth();
  if (!isReady) return <div className="route-loading">Loading Squawk…</div>;
  return <Navigate to={isAuthenticated ? "/dashboard" : "/login"} replace />;
}

function App() {
  return (
    <AuthProvider>
      <ProjectProvider>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/dashboard" element={<Overview />} />
              <Route path="/issues" element={<Issues />} />
              <Route path="/issues/:issueId" element={<IssueDetail />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/tutorials" element={<Tutorials />} />
              <Route path="/demo" element={<DemoPlayground />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/developer" element={<DeveloperDashboard />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ProjectProvider>
    </AuthProvider>
  );
}

export default App;
