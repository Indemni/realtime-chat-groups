import React from "react";
import { signInDemo } from "./firebase";

export default function App() {
  const [status, setStatus] = React.useState("signing in…");
  React.useEffect(() => {
    signInDemo("owner@example.com", "password").then(
      () => { setStatus("signed in"); window.location.href = "/gamerlounge"; },
      (e) => setStatus(`sign in failed: ${e.message}`)
    );
  }, []);
  return <div style={{ padding: 20 }}>Demo {status}</div>;
}