"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createUserAction,
  deleteUserAction,
  updateUserRoleAction,
  resetUserPasswordAction,
  generateApiTokenAction,
} from "@/app/settings/actions";
import type { PublicUser } from "@/lib/db/repo/users";
import type { UserRole } from "@/lib/db/schema";
import { timeAgo } from "@/lib/format";
import { useToast } from "@/components/Toast";
import { TrashIcon } from "@/components/icons";
import SectionCard from "./SectionCard";

const ROLE_LABELS: Record<UserRole, string> = { admin: "Admin", viewer: "Viewer" };

export default function UsersSection({ users, currentUserId }: { users: PublicUser[]; currentUserId: string }) {
  const [, startTransition] = useTransition();
  const router = useRouter();

  function refresh() {
    startTransition(() => router.refresh());
  }

  return (
    <SectionCard title="Users">
      <p className="text-[12.5px] text-text-muted mb-3">
        Admins see every tab. Viewers are limited to Feed CVE, Writeups, and Tracked CVEs.
      </p>

      <div className="flex flex-col gap-2 mb-4">
        {users.map((user) => (
          <UserRow key={user.id} user={user} isSelf={user.id === currentUserId} onChanged={refresh} />
        ))}
      </div>

      <AddUserForm onAdded={refresh} />
    </SectionCard>
  );
}

function UserRow({
  user,
  isSelf,
  onChanged,
}: {
  user: PublicUser;
  isSelf: boolean;
  onChanged: () => void;
}) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [token, setToken] = useState<string | null>(null);

  async function handleRoleChange(role: UserRole) {
    setBusy(true);
    const result = await updateUserRoleAction(user.id, role);
    setBusy(false);
    if (!result.ok) {
      showToast(result.error ?? "Failed to update role.", "error");
      return;
    }
    showToast(`${user.username} is now ${ROLE_LABELS[role]}.`);
    onChanged();
  }

  async function handleDelete() {
    setBusy(true);
    const result = await deleteUserAction(user.id);
    setBusy(false);
    if (!result.ok) {
      showToast(result.error ?? "Failed to delete user.", "error");
      return;
    }
    showToast(`Deleted ${user.username}.`);
    onChanged();
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const result = await resetUserPasswordAction(user.id, newPassword);
    setBusy(false);
    if (!result.ok) {
      showToast(result.error ?? "Failed to reset password.", "error");
      return;
    }
    setShowReset(false);
    setNewPassword("");
    showToast(`Password reset for ${user.username}.`);
  }

  async function handleGenerateToken() {
    setBusy(true);
    const result = await generateApiTokenAction(user.id);
    setBusy(false);
    if (!result.ok || !result.token) {
      showToast(result.error ?? "Failed to generate token.", "error");
      return;
    }
    setToken(result.token);
  }

  return (
    <div className="border border-border rounded-[4px] p-3 bg-elevated flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-text-primary truncate">{user.username}</span>
            {isSelf && <span className="text-[10px] uppercase text-text-faint">you</span>}
          </div>
          <div className="text-[11px] text-text-muted mt-0.5">created {timeAgo(user.createdAt)}</div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            value={user.role}
            onChange={(e) => handleRoleChange(e.target.value as UserRole)}
            disabled={busy}
            className="bg-panel border border-border rounded-[4px] px-2 py-1 text-[12px] text-text-primary focus:outline-none focus:border-accent disabled:opacity-50"
          >
            <option value="admin">Admin</option>
            <option value="viewer">Viewer</option>
          </select>
          <button
            type="button"
            onClick={() => setShowReset((v) => !v)}
            disabled={busy}
            className="text-[11.5px] text-text-secondary hover:text-accent disabled:opacity-50"
          >
            Reset password
          </button>
          <button
            type="button"
            onClick={handleGenerateToken}
            disabled={busy}
            className="text-[11.5px] text-text-secondary hover:text-accent disabled:opacity-50"
          >
            API token
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={busy || isSelf}
            className="text-text-faint hover:text-critical disabled:opacity-30 disabled:hover:text-text-faint transition-colors"
            aria-label={`Delete ${user.username}`}
          >
            <TrashIcon width={14} height={14} />
          </button>
        </div>
      </div>

      {showReset && (
        <form onSubmit={handleResetPassword} className="flex gap-2">
          <input
            type="password"
            autoFocus
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="flex-1 bg-panel border border-border rounded-[4px] px-2.5 py-1.5 text-[12.5px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={busy || newPassword.length < 8}
            className="px-3 py-1.5 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12px] font-semibold disabled:opacity-50"
          >
            Save
          </button>
        </form>
      )}

      {token && (
        <div className="flex flex-col gap-1">
          <p className="text-[11px] text-text-faint">
            Shown once — copy it now. Use as <code className="font-mono">Authorization: Bearer &lt;token&gt;</code>.
          </p>
          <div className="flex gap-2">
            <code className="flex-1 font-mono text-[11px] text-text-secondary bg-panel border border-border rounded-[3px] px-2 py-1.5 truncate">
              {token}
            </code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(token);
                showToast("Copied.");
              }}
              className="text-[11.5px] text-accent hover:underline shrink-0"
            >
              Copy
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function AddUserForm({ onAdded }: { onAdded: () => void }) {
  const { showToast } = useToast();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("viewer");
  const [adding, setAdding] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    const result = await createUserAction(username, password, role);
    setAdding(false);
    if (!result.ok) {
      showToast(result.error ?? "Failed to create user.", "error");
      return;
    }
    setUsername("");
    setPassword("");
    setRole("viewer");
    showToast(`Created ${username}.`);
    onAdded();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
      <input
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder="Username"
        className="flex-1 bg-elevated border border-border rounded-[4px] px-2.5 py-2 text-[12.5px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
      />
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password (min 8 chars)"
        className="flex-1 bg-elevated border border-border rounded-[4px] px-2.5 py-2 text-[12.5px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
      />
      <select
        value={role}
        onChange={(e) => setRole(e.target.value as UserRole)}
        className="bg-elevated border border-border rounded-[4px] px-2.5 py-2 text-[12.5px] text-text-primary focus:outline-none focus:border-accent"
      >
        <option value="viewer">Viewer</option>
        <option value="admin">Admin</option>
      </select>
      <button
        type="submit"
        disabled={adding || !username.trim() || password.length < 8}
        className="px-3.5 py-2 rounded-[4px] bg-accent-solid text-[#0d0f12] text-[12.5px] font-semibold disabled:opacity-50 active:scale-95 transition-transform disabled:active:scale-100"
      >
        {adding ? "Adding…" : "Add User"}
      </button>
    </form>
  );
}
