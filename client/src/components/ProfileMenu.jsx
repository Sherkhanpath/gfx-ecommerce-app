import { useNavigate } from "react-router-dom";
import { User } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useLanguage } from "../context/LanguageContext.jsx";

// Navbar profile icon: opens the login page for a guest, the Profile page (avatar) when logged in
export default function ProfileMenu() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  if (!user) {
    return (
      <button aria-label={t("Account")} onClick={() => navigate("/login")}>
        <User size={22} />
      </button>
    );
  }

  return (
    <button
      aria-label={t("My Profile")}
      onClick={() => navigate("/profile")}
      className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#4A0E1E] text-sm font-semibold uppercase text-white"
    >
      {user.photo ? <img src={user.photo} alt="" className="h-full w-full rounded-full object-cover" /> : user.name.charAt(0)}
    </button>
  );
}
