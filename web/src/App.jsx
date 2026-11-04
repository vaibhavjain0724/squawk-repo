import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<div>Signup coming soon</div>} />
      <Route path="/dashboard" element={<div>Dashboard coming soon</div>} />
    </Routes>
  );
}

export default App;