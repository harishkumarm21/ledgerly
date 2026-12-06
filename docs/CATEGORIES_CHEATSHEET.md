# Categories Cheat Sheet

## 1. Files

```
src/lib/
├── category-icons.tsx      "utensils" → <Utensils/>  (DB stores a string key)
├── validations/category.ts categorySchema (create) · updateCategorySchema (no type)
└── data/categories.ts      getCategoriesWithCounts · getCategory

src/app/(app)/categories/
├── page.tsx                 Expense + Income lists, colour dot + icon + count
├── new/page.tsx · [id]/edit/page.tsx
├── category-form.tsx        name · type (create only) · colour picker · icon grid
├── category-row-actions.tsx Edit · Delete (confirm shows the impact)
└── actions.ts               createCategory · updateCategory · deleteCategory
```

## 2. Rules

| Rule | How | Why |
|---|---|---|
| Unique per user + name + type | `@@unique([userId, name, type])` → P2002 → field error | "Refund" can be income **and** expense |
| Type fixed after create | `updateCategorySchema` has no `type` | Changing it would mislabel past transactions |
| Delete keeps history | `onDelete: SetNull` on transactions | They become "Uncategorised" |
| Delete removes budgets | `onDelete: Cascade` on budgets | A budget without a category is meaningless |
| Icon whitelist | Zod `refine(v => ICON_NAMES.includes(v))` | Only known keys reach the DB |
| Colour format | Zod `regex(/^#[0-9a-fA-F]{6}$/)` | Safe to put in `style={{ backgroundColor }}` |
| Ownership | `updateMany` / `deleteMany` / `findFirst` with `{ id, userId }` | Same rule as accounts |

## 3. New patterns

| Pattern | Code |
|---|---|
| Count relations in one query | `include: { _count: { select: { transactions: true, budgets: true } } }` |
| Icon from a string | `Record<string, LucideIcon>` map + fallback `?? Tag` |
| Controlled input for live preview | `useState(color)` + `<input type="color" value onChange>` |
| Custom picker posting a value | hidden `<input name="icon" value={icon}>` + buttons that `setIcon` |
| Accessible picker | `role="radiogroup"` · `role="radio"` · `aria-checked` · `aria-label` |
| Group in JS | `categories.filter(c => c.type === "EXPENSE")` |
| Shared field definitions | `const base = {...}` spread into two `z.object`s |

## 4. Interview answers

| Question | Answer |
|---|---|
| What happens to transactions when a category is deleted? | `onDelete: SetNull` keeps them as uncategorised; budgets cascade because they're meaningless without it |
| Why can't the type be edited? | Existing transactions were recorded as income/expense under it; changing it would corrupt reports |
| How do you show usage counts efficiently? | Prisma `_count` adds a COUNT subquery in the same query, no N+1 |
| Why store icon names, not components? | The DB stores data; the UI maps the key to a component, with a fallback for unknown keys |
