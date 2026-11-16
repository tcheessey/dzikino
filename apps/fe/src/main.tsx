import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Screening } from "./playback/Screening";
import "./style.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Screening />
  </StrictMode>,
);
