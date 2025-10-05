import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import App from "./App.jsx";
import SocialPageRoute from "./pages/SocialPageRoute.jsx";
import "bootstrap/dist/css/bootstrap.min.css";
import "./styles.scss";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/gamerlounge" element={<SocialPageRoute />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);