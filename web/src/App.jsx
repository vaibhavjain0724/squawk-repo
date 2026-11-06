import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell";
import Login from "./pages/Login";
import Overview from "./pages/Overview";
import Signup from "./pages/Signup";

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      <Route element={<AppShell />}>
        <Route path="/dashboard" element={<Overview />} />
      </Route>
    </Routes>
  );
}

export default App;