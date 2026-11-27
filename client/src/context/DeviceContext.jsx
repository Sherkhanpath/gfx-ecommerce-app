import { createContext, useContext, useState } from "react";

const DeviceContext = createContext(null);
const KEY = "selectedDevice";

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
};

// Selected phone ({ brand, model } or null), saved in localStorage; also controls the selector modal
export function DeviceProvider({ children }) {
  const [device, setDeviceState] = useState(load);
  const [selectorOpen, setSelectorOpen] = useState(false);

  const setDevice = (d) => {
    setDeviceState(d);
    try {
      d ? localStorage.setItem(KEY, JSON.stringify(d)) : localStorage.removeItem(KEY);
    } catch {}
  };

  const value = {
    device,
    setDevice,
    clearDevice: () => setDevice(null),
    selectorOpen,
    openSelector: () => setSelectorOpen(true),
    closeSelector: () => setSelectorOpen(false),
  };
  return <DeviceContext.Provider value={value}>{children}</DeviceContext.Provider>;
}

export const useDevice = () => useContext(DeviceContext);
