import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import "./listenbrainz";

createRoot(document.getElementById("root") as HTMLElement).render(<App />);
