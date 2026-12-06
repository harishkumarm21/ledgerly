import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { getCategory } from "@/lib/data/categories";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CategoryForm } from "../../category-form";

export const metadata = { title: "Edit category · Ledgerly" };

export default async function EditCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const category = await getCategory(user.id, id);
  if (!category) notFound();

  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle className="text-xl">Edit category</CardTitle>
      </CardHeader>
      <CardContent>
        <CategoryForm
          category={{ id: category.id, name: category.name, type: category.type, color: category.color, icon: category.icon }}
        />
      </CardContent>
    </Card>
  );
}
