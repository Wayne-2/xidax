"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fetchAdminUserStats } from "@/lib/admin-api";
import { adminSignOut, hasAdminSession } from "@/lib/admin-auth";
import AdminAdmins from "@/components/admin/AdminAdmins";
import AdminGiveaway from "@/components/admin/AdminGiveaway";
import AdminOrders from "@/components/admin/AdminOrders";
import AdminPayments from "@/components/admin/AdminPayments";
import AdminProducts from "@/components/admin/AdminProducts";
import AdminCatalog from "@/components/admin/AdminCatalog";
import AdminSettings from "@/components/admin/AdminSettings";
import AdminUsers from "@/components/admin/AdminUsers";
import AdminCustomBuilds from "@/components/admin/AdminCustomBuilds";
import AdminPromos from "@/components/admin/AdminPromos";
import AdminReviews from "@/components/admin/AdminReviews";

type Tab =
  | "orders"
  | "payments"
  | "users"
  | "admins"
  | "products"
  | "laptops"
  | "consoles"
  | "giveaway"
  | "custom-builds"
  | "promos"
  | "reviews"
  | "settings";

const TABS: { id: Tab; label: string }[] = [
  { id: "orders", label: "Orders" },
  { id: "payments", label: "Payments" },
  { id: "users", label: "Users" },
  { id: "admins", label: "Admins" },
  { id: "products", label: "Prebuilds" },
  { id: "laptops", label: "Laptops" },
  { id: "consoles", label: "Monitors" },
  { id: "giveaway", label: "Giveaway" },
  { id: "custom-builds", label: "Custom builds" },
  { id: "promos", label: "Promos" },
  { id: "reviews", label: "Reviews" },
  { id: "settings", label: "Settings" },
];

export default function AdminDashboard({
  initialTab = "orders",
}: {
  initialTab?: Tab;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [checking, setChecking] = useState(true);
  const [denied, setDenied] = useState(true);
  const [denyReason, setDenyReason] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // The admin guard itself is the source of truth. A single lightweight probe
  // verifies that the current Firebase ID token is on the D1 allowlist.
  useEffect(() => {
    let cancelled = false;

    async function check() {
      // The dedicated admin login sets this flag. Without it, go to the
      // admin sign-in page even if a storefront Firebase session exists.
      if (!hasAdminSession()) {
        router.replace("/admin/login");
        return;
      }

      try {
        await fetchAdminUserStats();
        if (!cancelled) {
          setDenied(false);
          setDenyReason("");
        }
      } catch (error) {
        if (cancelled) return;

        const status = (error as { status?: number }).status;

        // Fail closed: any failure denies access. The API is the real gate,
        // so an unreachable/errored verification must never grant access.
        setDenied(true);

        if (status === 401) {
          window.localStorage.removeItem("genericpcs.admin.session");
          router.replace("/admin/login");
          setDenyReason("You need to sign in to access the admin dashboard.");
        } else if (status === 403) {
          setDenyReason(
            "Your account is not on the admin allowlist. Ask an existing admin to add your email."
          );
        } else {
          setDenyReason(
            "We could not verify your admin access. Check your connection and try again."
          );
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    }

    void check();

    return () => {
      cancelled = true;
    };
  }, []);

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f0f4fa]">
        <p className="text-sm text-[#5c5e66]">Loading admin…</p>
      </div>
    );
  }

  if (denied) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f0f4fa] p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#dce3ee] bg-white p-8 text-center shadow-card">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-500/10 text-red-600">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-6 w-6" aria-hidden="true">
              <path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h1 className="mt-5 text-xl font-bold text-[#2e3338]">Admin access required</h1>
          <p className="mt-2 text-sm text-[#5c5e66]">{denyReason}</p>
          <div className="mt-6 flex flex-col gap-2">
            <Link
              href="/admin/login"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-[#5865F2] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#4752C4]"
            >
              Go to admin sign in
            </Link>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[#d2dbe8] bg-white px-5 text-sm font-semibold text-[#5c5e66] transition-colors hover:border-[#5865F2]/50"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f0f4fa] text-[#2e3338]">
      <div className="mx-auto flex max-w-[1400px]">
        <aside className="hidden w-60 shrink-0 flex-col border-r border-[#dce3ee] bg-white px-4 py-6 md:flex">
          <Link href="/" className="px-2 text-lg font-extrabold tracking-tight">
            Generic<span className="text-[#5865F2]">PCs</span>
          </Link>
          <p className="mt-1 px-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#80848e]">
            Admin console
          </p>
          <nav className="mt-8 space-y-1">
            <NavButton active={tab === "orders"} onClick={() => setTab("orders")} label="Orders" icon={<path d="M6 2h9l5 5v15H6zM14 2v6h6M9 13h6M9 17h6" strokeLinecap="round" strokeLinejoin="round" />} />
            <NavButton active={tab === "payments"} onClick={() => setTab("payments")} label="Payments" icon={<><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M2 10h20M6 14h4" strokeLinecap="round" /></>} />
            <NavButton active={tab === "users"} onClick={() => setTab("users")} label="Users" icon={<><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3 3 0 0 1 0 6M18 20c0-2 0-3.5-1-4.6" strokeLinecap="round" /></>} />
            <NavButton active={tab === "admins"} onClick={() => setTab("admins")} label="Admins" icon={<><circle cx="12" cy="8" r="3.2" /><path d="M5 20c0-3.3 3.1-6 7-6s7 2.7 7 6" strokeLinecap="round" /><path d="m16 4 1.5 1.5L20 3" strokeLinecap="round" strokeLinejoin="round" /></>} />
            <NavButton active={tab === "products"} onClick={() => setTab("products")} label="Prebuilds" icon={<><path d="m3 7 9-4 9 4-9 4-9-4Z" strokeLinejoin="round" /><path d="M3 7v10l9 4 9-4V7M12 11v10" strokeLinejoin="round" /></>} />
            <NavButton active={tab === "laptops"} onClick={() => setTab("laptops")} label="Laptops" icon={<><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M2 20h20" strokeLinecap="round" /></>} />
            <NavButton active={tab === "consoles"} onClick={() => setTab("consoles")} label="Monitors" icon={<><rect x="3" y="3" width="18" height="14" rx="2" /><path d="M8 21h8M12 17v4" strokeLinecap="round" /></>} />
            <NavButton
              active={tab === "giveaway"}
              onClick={() => setTab("giveaway")}
              label="Giveaway"
              icon={<path d="M4 8h16v9H4z M12 8v9" strokeLinecap="round" strokeLinejoin="round" />}
            />
            <NavButton
              active={tab === "custom-builds"}
              onClick={() => setTab("custom-builds")}
              label="Custom builds"
              icon={<><path d="M14.7 6.3a4 4 0 0 0-5.66 5.66L3 18l3 3 6.04-6.04a4 4 0 0 0 5.66-5.66l-3 3-2.7-2.7z" strokeLinecap="round" strokeLinejoin="round" /></>}
            />
            <NavButton
              active={tab === "promos"}
              onClick={() => setTab("promos")}
              label="Promos"
              icon={<><path d="M20.59 13.41 11 3H4v7l9.59 9.59a2 2 0 0 0 2.82 0l4.18-4.18a2 2 0 0 0 0-2.82Z" strokeLinecap="round" strokeLinejoin="round" /><circle cx="7.5" cy="7.5" r="1" /></>}
            />
            <NavButton
              active={tab === "reviews"}
              onClick={() => setTab("reviews")}
              label="Reviews"
              icon={<><path d="M12 3.5l2.7 5.5 6 .9-4.4 4.3 1 6-5.3-2.8-5.3 2.8 1-6-4.4-4.3 6-.9L12 3.5z" strokeLinejoin="round" /></>}
            />
            <NavButton
              active={tab === "settings"}
              onClick={() => setTab("settings")}
              label="Settings"
              icon={<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .3 1.7 1.7 0 0 0-.82 1.46V21a2 2 0 0 1-4 0v-.09a1.7 1.7 0 0 0-.67-1.31 1.7 1.7 0 0 0-1-.3 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.3-1 1.7 1.7 0 0 0-1.46-.82H3a2 2 0 0 1 0-4h.09a1.7 1.7 0 0 0 1.31-.67 1.7 1.7 0 0 0 .3-1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.3 1.7 1.7 0 0 0 .82-1.46V3a2 2 0 0 1 4 0v.09a1.7 1.7 0 0 0 .67 1.31 1.7 1.7 0 0 0 1 .3 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 .3 1 1.7 1.7 0 0 0 1.46.82H21a2 2 0 0 1 0 4h-.09a1.7 1.7 0 0 0-1.31.67 1.7 1.7 0 0 0-.3 1Z" /></>}
            />
          </nav>
          <div className="mt-auto">
            <Link
              href="/"
              className="block rounded-xl px-3 py-2.5 text-sm font-medium text-[#5c5e66] transition-colors hover:bg-[#f0f4fa]"
            >
              ← Back to store
            </Link>
            <button
              type="button"
              onClick={async () => {
                await adminSignOut();
                router.replace("/admin/login");
              }}
              className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#5c5e66] transition-colors hover:bg-[#f0f4fa]"
            >
              Sign out
            </button>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {/* Mobile top bar with hamburger */}
          <div className="sticky top-0 z-30 flex items-center justify-between border-b border-[#dce3ee] bg-white px-4 py-3 md:hidden">
            <Link href="/" className="text-lg font-extrabold tracking-tight">
              Generic<span className="text-[#5865F2]">PCs</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="rounded-md p-1.5 transition-colors hover:bg-[#f0f4fa]"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-6 w-6" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-6 w-6" aria-hidden="true">
                  <path d="M3 6h18M3 12h18M3 18h18" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>
          </div>

          {/* Mobile dropdown menu — same styling as the sidebar */}
          {mobileMenuOpen && (
            <div className="border-b border-[#dce3ee] bg-white px-4 py-4 md:hidden">
              <nav className="space-y-1">
                <NavButton active={tab === "orders"} onClick={() => { setTab("orders"); setMobileMenuOpen(false); }} label="Orders" icon={<path d="M6 2h9l5 5v15H6zM14 2v6h6M9 13h6M9 17h6" strokeLinecap="round" strokeLinejoin="round" />} />
                <NavButton active={tab === "payments"} onClick={() => { setTab("payments"); setMobileMenuOpen(false); }} label="Payments" icon={<><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M2 10h20M6 14h4" strokeLinecap="round" /></>} />
                <NavButton active={tab === "users"} onClick={() => { setTab("users"); setMobileMenuOpen(false); }} label="Users" icon={<><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3 3 0 0 1 0 6M18 20c0-2 0-3.5-1-4.6" strokeLinecap="round" /></>} />
                <NavButton active={tab === "admins"} onClick={() => { setTab("admins"); setMobileMenuOpen(false); }} label="Admins" icon={<><circle cx="12" cy="8" r="3.2" /><path d="M5 20c0-3.3 3.1-6 7-6s7 2.7 7 6" strokeLinecap="round" /><path d="m16 4 1.5 1.5L20 3" strokeLinecap="round" strokeLinejoin="round" /></>} />
                <NavButton active={tab === "products"} onClick={() => { setTab("products"); setMobileMenuOpen(false); }} label="Prebuilds" icon={<><path d="m3 7 9-4 9 4-9 4-9-4Z" strokeLinejoin="round" /><path d="M3 7v10l9 4 9-4V7M12 11v10" strokeLinejoin="round" /></>} />
                <NavButton active={tab === "laptops"} onClick={() => { setTab("laptops"); setMobileMenuOpen(false); }} label="Laptops" icon={<><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M2 20h20" strokeLinecap="round" /></>} />
                <NavButton active={tab === "consoles"} onClick={() => { setTab("consoles"); setMobileMenuOpen(false); }} label="Monitors" icon={<><rect x="3" y="3" width="18" height="14" rx="2" /><path d="M8 21h8M12 17v4" strokeLinecap="round" /></>} />
                <NavButton active={tab === "giveaway"} onClick={() => { setTab("giveaway"); setMobileMenuOpen(false); }} label="Giveaway" icon={<path d="M4 8h16v9H4z M12 8v9" strokeLinecap="round" strokeLinejoin="round" />} />
                <NavButton active={tab === "custom-builds"} onClick={() => { setTab("custom-builds"); setMobileMenuOpen(false); }} label="Custom builds" icon={<><path d="M14.7 6.3a4 4 0 0 0-5.66 5.66L3 18l3 3 6.04-6.04a4 4 0 0 0 5.66-5.66l-3 3-2.7-2.7z" strokeLinecap="round" strokeLinejoin="round" /></>} />
                <NavButton active={tab === "promos"} onClick={() => { setTab("promos"); setMobileMenuOpen(false); }} label="Promos" icon={<><path d="M20.59 13.41 11 3H4v7l9.59 9.59a2 2 0 0 0 2.82 0l4.18-4.18a2 2 0 0 0 0-2.82Z" strokeLinecap="round" strokeLinejoin="round" /><circle cx="7.5" cy="7.5" r="1" /></>} />
                <NavButton active={tab === "reviews"} onClick={() => { setTab("reviews"); setMobileMenuOpen(false); }} label="Reviews" icon={<><path d="M12 3.5l2.7 5.5 6 .9-4.4 4.3 1 6-5.3-2.8-5.3 2.8 1-6-4.4-4.3 6-.9L12 3.5z" strokeLinejoin="round" /></>} />
                <NavButton active={tab === "settings"} onClick={() => { setTab("settings"); setMobileMenuOpen(false); }} label="Settings" icon={<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .3 1.7 1.7 0 0 0-.82 1.46V21a2 2 0 0 1-4 0v-.09a1.7 1.7 0 0 0-.67-1.31 1.7 1.7 0 0 0-1-.3 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.3-1 1.7 1.7 0 0 0-1.46-.82H3a2 2 0 0 1 0-4h.09a1.7 1.7 0 0 0 1.31-.67 1.7 1.7 0 0 0 .3-1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.3 1.7 1.7 0 0 0 .82-1.46V3a2 2 0 0 1 4 0v.09a1.7 1.7 0 0 0 .67 1.31 1.7 1.7 0 0 0 1 .3 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 .3 1 1.7 1.7 0 0 0 1.46.82H21a2 2 0 0 1 0 4h-.09a1.7 1.7 0 0 0-1.31.67 1.7 1.7 0 0 0-.3 1Z" /></>} />
              </nav>
              <div className="mt-3 space-y-1 border-t border-[#dce3ee] pt-3">
                <Link
                  href="/"
                  className="block rounded-xl px-3 py-2.5 text-sm font-medium text-[#5c5e66] transition-colors hover:bg-[#f0f4fa]"
                >
                  ← Back to store
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await adminSignOut();
                    router.replace("/admin/login");
                  }}
                  className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#5c5e66] transition-colors hover:bg-[#f0f4fa]"
                >
                  Sign out
                </button>
              </div>
            </div>
          )}

          <main className="p-4 sm:p-8">
          {tab === "orders" && <AdminOrders />}
          {tab === "payments" && <AdminPayments />}
          {tab === "users" && <AdminUsers />}
          {tab === "admins" && <AdminAdmins />}
          {tab === "products" && <AdminProducts />}
          {tab === "laptops" && <AdminCatalog kind="laptops" />}
          {tab === "consoles" && <AdminCatalog kind="consoles" />}
          {tab === "giveaway" && <AdminGiveaway />}
          {tab === "custom-builds" && <AdminCustomBuilds />}
          {tab === "promos" && <AdminPromos />}
          {tab === "reviews" && <AdminReviews />}
          {tab === "settings" && <AdminSettings />}
          </main>
        </div>
      </div>
    </div>
  );
}

function NavButton({
  active,
  onClick,
  label,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
        active
          ? "bg-[#5865F2]/10 text-[#4752C4]"
          : "text-[#5c5e66] hover:bg-[#f0f4fa]"
      }`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-5 w-5" aria-hidden="true">
        {icon}
      </svg>
      {label}
    </button>
  );
}