const SECRET_KEYS = ["password", "token", "hash", "otp"];
const ctx = {
  email: "a@b.com",
  password: "secret123",
  otp: "1234",
  user: { passwordHash: "$2b$..." },
};
const redact = (o: any): any =>
  Object.fromEntries(
    Object.entries(o).map(([k, v]) => [
      k,
      SECRET_KEYS.some((s) => k.toLowerCase().includes(s))
        ? "[REDACTED]"
        : v && typeof v === "object"
          ? redact(v)
          : v,
    ]),
  );
console.log(redact(ctx));
