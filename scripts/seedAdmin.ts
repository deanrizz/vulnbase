import "dotenv/config";
import { randomBytes } from "node:crypto";
import { createUser, listUsers } from "@/lib/db/repo/users";
import { closeDb } from "@/lib/db";

function arg(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

async function main() {
  const existing = await listUsers();
  if (existing.some((u) => u.role === "admin")) {
    console.log("An admin account already exists — not creating another. Existing users:");
    for (const u of existing) console.log(`  ${u.username} (${u.role})`);
    return;
  }

  const username = arg("username") ?? "admin";
  const password = arg("password") ?? randomBytes(9).toString("base64url");

  await createUser(username, password, "admin");

  console.log("Created the first admin account:");
  console.log(`  username: ${username}`);
  console.log(`  password: ${password}`);
  console.log("\nLog in at /login, then change the password (or add more users) from Settings -> Users.");
}

main()
  .catch((err) => {
    console.error("[seed:admin] failed:", err);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
