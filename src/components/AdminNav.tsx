import Link from "next/link";
import Wordmark from "./Wordmark";

export default function AdminNav() {
  return (
    <header className="sticky top-0 z-30 border-b border-ink-100/80 bg-white/85 backdrop-blur supports-[backdrop-filter]:bg-white/70">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link href="/admin" className="flex items-center gap-3">
          <Wordmark size="sm" />
        </Link>
        <nav className="flex items-center gap-1">
          <Link href="/admin" className="px-3 py-1.5 text-sm text-ink-700 hover:text-ink-900 rounded-md hover:bg-ink-50 transition">
            Dashboard
          </Link>
          <Link href="/admin/new" className="px-3 py-1.5 text-sm text-ink-700 hover:text-ink-900 rounded-md hover:bg-ink-50 transition">
            New invitation
          </Link>
          <form action="/api/admin/logout" method="POST" className="ml-2">
            <button className="px-3 py-1.5 text-xs text-ink-500 hover:text-ink-900 rounded-md transition">
              Sign out
            </button>
          </form>
        </nav>
      </div>
    </header>
  );
}
