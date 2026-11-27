import { createContext, useCallback, useContext, useEffect, useState } from "react";
import HI from "../i18n/hi.js";

const KEY = "lang";
const LanguageContext = createContext({ lang: "en", setLang: () => {}, t: (s) => s });

const saved = () => {
  try {
    return localStorage.getItem(KEY) === "hi" ? "hi" : "en";
  } catch {
    return "en";
  }
};

// Language = "en" | "hi". The choice is saved in localStorage.
// t("English text") returns the Hindi text when Hindi is chosen (English text is the key);
// a text with no Hindi entry stays English. t("Hello {name}", { name }) fills the {placeholders}.
export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(saved);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next) => {
    setLangState(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* storage blocked: the choice lasts until the page closes */
    }
  }, []);

  const t = useCallback(
    (text, vars) => {
      let out = lang === "hi" ? HI[text] ?? text : text;
      if (vars) for (const k in vars) out = out.replaceAll(`{${k}}`, vars[k]);
      return out;
    },
    [lang]
  );

  return <LanguageContext.Provider value={{ lang, setLang, t }}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);
