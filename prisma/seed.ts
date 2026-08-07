import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const categories = [
  ["food-drink", "Food & Drink", "#e5763f"],
  ["transport", "Transport", "#3e7cb1"],
  ["shopping", "Shopping", "#9a67ab"],
  ["bills", "Bills", "#d6a84b"],
  ["entertainment", "Entertainment", "#db5f82"],
  ["health", "Health", "#43a581"],
  ["travel", "Travel", "#287d8e"],
  ["fees-interest", "Fees & Interest", "#a86a48"],
  ["other", "Other", "#7d807f"],
  ["uncategorized", "Uncategorized", "#a5a7a6"],
] as const;

async function main() {
  for (const [slug, name, color] of categories) {
    const category = await prisma.category.upsert({
      where: { slug },
      update: { name, color },
      create: { slug, name, color, isSystem: slug === "uncategorized" },
    });

    await prisma.ledgerAccount.upsert({
      where: { code: `expense:${slug}` },
      update: { name, categoryId: category.id },
      create: {
        code: `expense:${slug}`,
        name,
        type: "EXPENSE",
        categoryId: category.id,
      },
    });
  }
}

main()
  .finally(async () => prisma.$disconnect());
