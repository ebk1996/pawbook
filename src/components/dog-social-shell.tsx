import Link from "next/link";

const navItems = [
  { href: "/", label: "Home" },
  { href: "/feed", label: "Feed" },
  { href: "/discover", label: "Discover" },
  { href: "/profile", label: "Profile" },
];

type DogSocialShellProps = {
  children: React.ReactNode;
  active: "home" | "feed" | "discover" | "profile";
};

export function DogSocialShell({ children, active }: DogSocialShellProps) {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(253,186,116,0.25),_transparent_40%),linear-gradient(135deg,_#fffaf2_0%,_#fef3c7_100%)] text-slate-800">
      <header className="border-b border-orange-200/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3 text-lg font-semibold text-slate-900">
            <span className="rounded-full bg-orange-500 px-3 py-1 text-xl">🐾</span>
            Pawbook
          </Link>
          <nav className="flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50/80 p-1">
            {navItems.map((item) => {
              const isActive = active === item.label.toLowerCase();
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? "bg-orange-500 text-white shadow"
                      : "text-slate-700 hover:bg-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
