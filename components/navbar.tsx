import { cookies } from "next/headers";
import { getUser } from "@/lib/auth";
import { fetchProfile } from "@/lib/endpoints/profiles";
import { CZECH_PUBLISHED } from "@/lib/i18n/localize";
import AppSidebar, { SIDEBAR_COOKIE } from "./layout/appSidebar";

/** The app's menu: who's logged in, and whether they keep the sidebar collapsed */
const Navbar = async () => {
  const [user, jar] = await Promise.all([getUser(), cookies()]);
  const profile = user ? await fetchProfile(user.id) : null;
  return (
    <AppSidebar
      user={
        user
          ? {
              name: profile?.display_name || user.email || "",
              avatar: profile?.avatar_url || undefined,
            }
          : null
      }
      isAdmin={profile?.role === "admin"}
      isDm={profile?.role === "admin" || profile?.role === "dm"}
      showLangSwitch={CZECH_PUBLISHED}
      collapsed={jar.get(SIDEBAR_COOKIE)?.value === "collapsed"}
    />
  );
};

export default Navbar;
