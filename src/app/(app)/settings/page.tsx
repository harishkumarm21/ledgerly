import { requireUser } from "@/lib/auth/current-user";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { describeDevice } from "@/lib/user-agent";
import { formatDay } from "@/lib/dates";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DeleteAccountForm, LogoutOthersButton, PasswordForm, ProfileForm } from "./forms";

export const metadata = { title: "Settings · Ledgerly" };

export default async function SettingsPage() {
  const user = await requireUser();
  const current = await getSession();
  const sessions = await prisma.session.findMany({
    where: { userId: user.id, expireAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    select: { id: true, userAgent: true, createdAt: true },
  });

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Settings</h1>

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>{user.email}{user.emailVerified ? " · verified" : " · not verified"}</CardDescription>
        </CardHeader>
        <CardContent><ProfileForm name={user.name} currency={user.currency} /></CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
          <CardDescription>Changing it signs you out on every other device.</CardDescription>
        </CardHeader>
        <CardContent><PasswordForm /></CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Signed-in devices</CardTitle>
          <CardDescription>{sessions.length} active session(s)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="divide-y text-sm">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2">
                <span>{describeDevice(s.userAgent)}</span>
                <span className="text-muted-foreground">
                  {s.id === current?.id ? <b className="text-foreground">This device</b> : `Since ${formatDay(s.createdAt)}`}
                </span>
              </li>
            ))}
          </ul>
          <LogoutOthersButton disabled={sessions.length <= 1} />
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-destructive">Delete account</CardTitle>
          <CardDescription>Permanently removes your account, accounts, transactions, categories and budgets. This can&apos;t be undone.</CardDescription>
        </CardHeader>
        <CardContent><DeleteAccountForm email={user.email} /></CardContent>
      </Card>
    </div>
  );
}
