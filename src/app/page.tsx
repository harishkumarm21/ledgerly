import { prisma } from "@/lib/prisma";

export default async function Home() {
  const count = await prisma.user.count();
  return (
    <main className="flex flex-col min-h-screen items-center justify-center gap-3">
      <p className="text-xl">Ledgerly DB ✅ users: {count}</p>
    </main>
  );
}
