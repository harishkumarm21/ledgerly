import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CategoryForm } from "../category-form";

export const metadata = { title: "New category · Ledgerly" };

export default function NewCategoryPage() {
  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle className="text-xl">New category</CardTitle>
      </CardHeader>
      <CardContent>
        <CategoryForm />
      </CardContent>
    </Card>
  );
}
