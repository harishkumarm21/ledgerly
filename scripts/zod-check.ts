import { z } from "zod";
import { registerSchema } from "../src/lib/validations/auth";

const bad = registerSchema.safeParse({
  name: "A", email: "nope", password: "123", confirmPassword: "123",
});
if (!bad.success) console.log("❌", z.flattenError(bad.error).fieldErrors);

const good = registerSchema.safeParse({
  name: "Harish", email: "  Harish@Mail.COM ", password: "password123", confirmPassword: "password123",
});
if (good.success) console.log("✅", good.data);