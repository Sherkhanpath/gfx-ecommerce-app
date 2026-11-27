import { useCallback, useEffect, useState } from "react";
import { getModules } from "../services/moduleService.js";

// Admin-created modules. `modules` is [] until loaded (or if the request fails); `loaded` says it finished.
export default function useModules() {
  const [modules, setModules] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const reload = useCallback(
    () =>
      getModules()
        .then((m) => setModules(Array.isArray(m) ? m : []))
        .catch(() => {})
        .finally(() => setLoaded(true)),
    []
  );
  useEffect(() => {
    reload();
  }, [reload]);
  return { modules, loaded, reload };
}
