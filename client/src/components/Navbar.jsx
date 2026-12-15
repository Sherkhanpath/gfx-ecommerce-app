import { useEffect, useState } from "react";
import { cloudinaryUrl } from "../utils/cloudinaryUrl.js";
import { useLocation, Link, NavLink, useNavigate } from "react-router-dom";
import { ChevronDown, Heart, Search, ShoppingCart, X } from "lucide-react";
import { SELECTED_DEVICE_EVENT, loadSelectedDevice, saveSelectedDevice } from "../data/devices.js";
import { BRAND_NAME, LOGO_SRC } from "../config.js";
import ProfileMenu from "./ProfileMenu.jsx";
import SearchOverlay from "./SearchOverlay.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { useWishlist } from "../context/WishlistContext.jsx";
import useRequireLogin from "../hooks/useRequireLogin.js";
import { getCategories } from "../services/sectionService.js";

// Sticky top bar: search, account, wishlist and cart
export default function Navbar() {
  const { t, lang } = useLanguage();
  const [searchOpen, setSearchOpen] = useState(false);
  const { count: cartCount, openDrawer } = useCart();
  const { count: wishCount } = useWishlist();
  const requireLogin = useRequireLogin();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // Category: every section that has Active products (loaded each time the list opens, so new sections appear by themselves)
  const [catOpen, setCatOpen] = useState(false);
  const [categoryMenu, setCategoryMenu] = useState({ status: "loading", items: [] });
  useEffect(() => {
    if (!catOpen) return;
    let active = true;
    setCategoryMenu({ status: "loading", items: [] });
    getCategories().then(
      (items) => { if (active) setCategoryMenu({ status: "ready", items: Array.isArray(items) ? items : [] }); },
      () => { if (active) setCategoryMenu({ status: "error", items: [] }); },
    );
    const onDown = (e) => !e.target.closest("[data-cat]") && setCatOpen(false);
    const onKey = (e) => e.key === "Escape" && setCatOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      active = false;
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [catOpen]);
  const catTitle = (c) => (lang === "hi" && c.titleHi ? c.titleHi : c.titleEn);
  const catItems = categoryMenu.items.map((c) => (
    <li key={c.key} role="option" aria-selected={pathname === `/category/${c.key}`}>
      <Link to={`/category/${c.key}`} onClick={() => setCatOpen(false)} className="block rounded-lg px-3 py-2 text-sm text-gray-700 hover:text-[#E8731A]">
        {catTitle(c)}
      </Link>
    </li>
  ));
  if (catItems.length === 0) {
    const message = categoryMenu.status === "loading" ? "Loading..."
      : categoryMenu.status === "error" ? "Could not load categories" : "No categories available";
    catItems.push(<li key="category-status" role="presentation" className="px-3 py-2 text-sm text-gray-600"><span role="status">{t(message)}</span></li>);
  }
  const catBtn = (extra) => (
    <button type="button" aria-haspopup="listbox" aria-expanded={catOpen} onClick={() => setCatOpen((open) => !open)} className={`flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${catOpen || pathname.startsWith("/category/") ? "text-[#E8731A]" : "text-gray-700 hover:text-[#E8731A]"} ${extra}`}>
      {t("Category")}
      <ChevronDown size={14} className={`transition ${catOpen ? "rotate-180" : ""}`} />
    </button>
  );

  // Device Cover: one selected device + model, kept in localStorage
  const [device, setDevice] = useState(loadSelectedDevice);
  // The Device Cover page updates storage and fires this event
  useEffect(() => {
    const sync = () => setDevice(loadSelectedDevice());
    window.addEventListener(SELECTED_DEVICE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SELECTED_DEVICE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  // Chip "x": clear storage and, on the Device Cover page, the URL params too
  const clearDevice = () => {
    saveSelectedDevice();
    if (pathname === "/device-cover") navigate("/device-cover", { replace: true });
  };
  const coversUrl = device ? `/device-cover?brand=${device.brand.id}&model=${device.model.id}` : "/device-cover";

  // Small count badge on an icon
  const badge = (n) =>
    n > 0 && (
      <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-badge px-1 text-[10px] font-bold text-white">
        {n}
      </span>
    );

  // Ctrl/Cmd + K opens the search, like the "Quick search" hint says
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Rounded-square icon button used on the right of the pill
  const iconBtn = "relative flex h-9 w-9 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-700 transition hover:bg-gray-100 hover:text-diwali";
  // Text link: the open page is orange with a small underline dot
  const navLink = ({ isActive }) =>
    `relative whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${isActive ? "text-[#E8731A]" : "text-gray-700 hover:text-[#E8731A]"}`;
  const links = [{ to: "/", label: "Home", end: true }, { to: coversUrl, label: "Device Cover", match: "/device-cover" }];

  return (
    <header className="sticky top-0 z-40 px-3 pt-3">
      <div className="mx-auto max-w-6xl rounded-3xl border border-gray-200 bg-white px-3 py-2 shadow-[0_8px_30px_rgba(0,0,0,0.08)] sm:rounded-full sm:px-4">
        <div className="flex items-center gap-2 sm:gap-3">
          <Link to="/" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="flex shrink-0 items-center gap-2" aria-label={BRAND_NAME}>
            <img src={cloudinaryUrl(LOGO_SRC, 400)} alt="" width={40} height={40} loading="eager" decoding="async" className="h-10 w-10 rounded-xl object-cover" />
            <span className="hidden text-base font-extrabold tracking-tight text-maroon xl:block">{BRAND_NAME}</span>
          </Link>

          {/* Links (desktop) */}
          <nav aria-label="Main" className="ml-1 hidden items-center gap-0.5 md:flex">
            {links.map((l) =>
              l.match ? (
                <Link key={l.label} to={l.to} className={navLink({ isActive: pathname === l.match })}>{t(l.label)}</Link>
              ) : (
                <NavLink key={l.label} to={l.to} end={l.end} className={navLink}>{t(l.label)}</NavLink>
              )
            )}
            <div data-cat className="relative">
              {catBtn("")}
              {catOpen && (
                <ul role="listbox" aria-label={t("Category")} className="absolute left-0 top-full z-50 mt-2 max-h-80 min-w-[12rem] overflow-y-auto rounded-2xl border border-gray-200 bg-white p-1.5 shadow-lg">
                  {catItems}
                </ul>
              )}
            </div>
          </nav>

          {device && (
            <span className="hidden max-w-[10rem] items-center gap-1 rounded-full bg-gray-100 py-1 pl-2.5 pr-1 text-xs font-medium lg:flex">
              <span className="truncate">{device.model.name}</span>
              <button aria-label={t("Clear selected device")} onClick={clearDevice} className="rounded-full p-0.5 hover:bg-gray-200">
                <X size={14} />
              </button>
            </span>
          )}

          {/* Quick search field */}
          <button
            type="button"
            aria-label={t("Search")}
            onClick={() => setSearchOpen(true)}
            className="ml-auto flex h-9 min-w-0 flex-1 items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 text-left text-sm text-gray-500 transition hover:bg-gray-100 md:max-w-[15rem] lg:max-w-xs"
          >
            <Search size={16} className="shrink-0" />
            <span className="min-w-0 flex-1 truncate">{t("Quick search...")}</span>
            <kbd className="hidden shrink-0 rounded-md border border-gray-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-gray-500 sm:block">Ctrl K</kbd>
          </button>

          {/* Icon buttons */}
          <div className="flex shrink-0 items-center gap-1.5 text-gray-700">
            <div className={iconBtn}><ProfileMenu /></div>
            <button aria-label={t("Wishlist")} className={iconBtn} onClick={() => requireLogin() && navigate("/wishlist")}>
              <Heart size={18} />
              {badge(wishCount)}
            </button>
            <button aria-label={t("Cart")} className={iconBtn} onClick={() => requireLogin() && openDrawer()}>
              <ShoppingCart size={18} />
              {badge(cartCount)}
            </button>
          </div>
        </div>

        {/* Links (phones): one scrollable row inside the pill */}
        <nav aria-label="Main" className="mt-1.5 flex items-center justify-between gap-0.5 overflow-x-auto border-t border-gray-100 pt-1.5 md:hidden [&>a]:!px-2 [&>a]:!text-xs">
          {links.map((l) =>
            l.match ? (
              <Link key={l.label} to={l.to} className={navLink({ isActive: pathname === l.match })}>{t(l.label)}</Link>
            ) : (
              <NavLink key={l.label} to={l.to} end={l.end} className={navLink}>{t(l.label)}</NavLink>
            )
          )}
          <span data-cat className="md:hidden">{catBtn("!px-2 !text-xs")}</span>
        </nav>
        {/* Category (phones): expandable list under the links */}
        {catOpen && <ul data-cat role="listbox" aria-label={t("Category")} className="mt-1 max-h-56 overflow-y-auto border-t border-gray-100 pt-1 md:hidden">{catItems}</ul>}
      </div>
      {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}
    </header>
  );
}
