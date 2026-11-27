import { useEffect, useRef, useState } from "react";

// true for ~ms after mount and again whenever `deps` change (fake loading, data is local)
export function useFakeLoading(deps = [], ms = 800) {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => setLoading(false), ms);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return loading;
}

// Gray shimmer placeholder shaped like a product card
export function SkeletonCard({ wide = false }) {
  return (
    <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-gray-100" aria-hidden="true">
      <div className={`skeleton aspect-[3/4]`} />
      <div className="space-y-2 p-3">
        <div className="skeleton h-4 w-full rounded" />
        <div className="skeleton h-4 w-2/3 rounded" />
        <div className="skeleton h-5 w-1/3 rounded" />
      </div>
    </div>
  );
}

// Fades its children up the first time they scroll into view (IntersectionObserver)
export function Reveal({ children, className = "" }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return setShown(true);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      // Any visible part counts: a very tall section can never show 10% of its height at once
      { threshold: 0 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={`${className} ${shown ? "animate-fade-up" : "opacity-0"}`}>
      {children}
    </div>
  );
}
