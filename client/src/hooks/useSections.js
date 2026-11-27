import { useEffect, useState } from "react";
import { getSections } from "../services/sectionService.js";

const ALL_ON = { top: true, nameVibe: true, deal: true, all: true, reels: true, coupleCase: true, nameCase: true };

// Loads the home module switches. `sections` is null until they arrive; if the request fails everything stays visible.
export default function useSections() {
  const [sections, setSections] = useState(null);
  useEffect(() => {
    getSections()
      .then(setSections)
      .catch(() => setSections(ALL_ON));
  }, []);
  return sections;
}
