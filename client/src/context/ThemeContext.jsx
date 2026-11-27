import { createContext, useContext, useEffect, useState } from "react";

const ThemeContext = createContext(null);

const systemDark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;
const saved = () => {
  try {
    return localStorage.getItem("theme");
  } catch {
    return null;
  }
};

// Theme = "light" | "dark". Defaults to the system setting; a manual choice is saved in localStorage.
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => saved() || (systemDark() ? "dark" : "light"));

  // Mirror the theme on <html> (the index.html script already set it before first paint)
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  // Follow system changes until the user picks a theme themselves
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => !saved() && setTheme(mq.matches ? "dark" : "light");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const toggle = () =>
    setTheme((t) => {
      const next = t === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("theme", next);
      } catch {}
      return next;
    });

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
