import { expect, test, mock, describe, beforeAll } from "bun:test";

// Must set before openai module is loaded
process.env.OPENAI_API_KEY = "dummy-key";

// We can mock the openai singleton directly
import { openai } from "@/lib/openai";
import { POST } from "./route";

mock.module("next-auth", () => ({
  getServerSession: mock(() => Promise.resolve({ user: { email: "test@example.com" } }))
}));

mock.module("@/lib/auth", () => ({
  authOptions: {}
}));

mock.module("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: mock(() => Promise.resolve({
        id: "123",
        email: "test@example.com",
        reports: [
          { stageId: 1, report: "R1" },
          { stageId: 2, report: "R2" },
          { stageId: 3, report: "R3" },
          { stageId: 4, report: "R4" },
          { stageId: 5, report: "R5" },
        ],
        answers: []
      }))
    },
    userReport: {
      upsert: mock(() => Promise.resolve())
    }
  }
}));

describe("generate-final-report POST error test", () => {
  test("should handle OpenAI error gracefully", async () => {
    // Mock the specific method to reject
    openai.chat.completions.create = mock(() => Promise.reject(new Error("OpenAI error")));

    const req = new Request("http://localhost/api/generate-final-report", {
      method: "POST"
    });

    // Call the POST handler
    const res = await POST(req);
    const json = await res.json();

    // Verify error response
    expect(res.status).toBe(500);
    expect(json).toEqual({ error: "Failed to generate report" });
  });
});
