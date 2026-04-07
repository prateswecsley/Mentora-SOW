import { describe, it, expect, mock } from "bun:test";

class MockPrismaClient {
  constructor() {}
}

mock.module("@prisma/client", () => ({
  PrismaClient: MockPrismaClient,
}));

// We need to import the module after mocking it to ensure the mock is used
const { prisma } = await import("./prisma");

describe("Prisma setup", () => {
  it("exports a PrismaClient instance", () => {
    expect(prisma).toBeDefined();
    expect(prisma.constructor.name).toBe("MockPrismaClient");
  });

  it("sets globalThis.prisma in non-production environments", () => {
    expect((globalThis as any).prisma).toBe(prisma);
  });
});
