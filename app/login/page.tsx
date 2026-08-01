"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { account, getMyProfile } from "@/lib/appwrite";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      // log out of any previous session before signing in (optional but safe)
      try {
        await account.deleteSession("current");
      } catch {
        /* no previous session, ignore */
      }

      await account.createEmailPasswordSession(email, password);
      const authUser = await account.get();
      const profile = await getMyProfile(authUser.$id);

      if (!profile) {
        setError("Logged in but no profile is linked to this account. Contact the Super Admin.");
        setLoading(false);
        return;
      }

      if (profile.role === "employee") router.replace("/employee");
      else if (profile.role === "hr") router.replace("/hr");
      else router.replace("/admin");
    } catch (err: any) {
      setError(err?.message || "Login failed. Check your credentials.");
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-brand-500 text-white flex items-center justify-center text-xl font-bold">
            Q
          </div>
          <h1 className="text-2xl font-bold">Qaid</h1>
          <p className="text-ink/50 text-sm mt-1">Employee attendance tracking system</p>
        </div>

        <form onSubmit={handleLogin} className="card p-6 space-y-4">
          <div>
            <label className="label">Email</label>
            <input
              type="email"
              required
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
            />
          </div>
          <div>
            <label className="label">Password</label>
            <input
              type="password"
              required
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          {error && (
            <div className="text-sm text-danger bg-danger/10 border border-danger/20 rounded-xl px-3 py-2">
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="text-center text-xs text-ink/40 mt-6">
          Accounts are created by the Super Admin only
        </p>
      </div>
    </main>
  );
}
