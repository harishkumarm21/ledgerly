import bcrypt from "bcryptjs";

async function main() {
  const a = await bcrypt.hash("password123", 10);
  const b = await bcrypt.hash("password123", 10);
  console.log("hash A:", a);
  console.log("hash B:", b);
  console.log("A === B ?", a === b);                                    // false: different salts
  console.log("compare right:", await bcrypt.compare("password123", a)); // true
  console.log("compare wrong:", await bcrypt.compare("password124", a)); // false

  console.time("cost 10"); await bcrypt.hash("x", 10); console.timeEnd("cost 10");
  console.time("cost 14"); await bcrypt.hash("x", 14); console.timeEnd("cost 14");
}
main();