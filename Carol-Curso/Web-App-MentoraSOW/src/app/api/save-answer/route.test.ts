import { POST } from "./route";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";

// Mock next-auth
jest.mock("next-auth", () => ({
  getServerSession: jest.fn(),
}));

// Mock prisma
jest.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
    },
    userAnswer: {
      upsert: jest.fn(),
    },
  },
}));

// Mock authOptions
jest.mock("@/lib/auth", () => ({
  authOptions: {},
}));

// Mock NextResponse
jest.mock("next/server", () => ({
  NextResponse: {
    json: jest.fn((body, init) => {
      return {
        body,
        status: init?.status || 200,
      };
    }),
  },
}));

function createMockRequest(body: any) {
  return {
    json: jest.fn().mockResolvedValue(body),
  } as unknown as Request;
}

describe("POST /api/save-answer", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should return 401 if unauthorized", async () => {
    (getServerSession as jest.Mock).mockResolvedValue(null);

    const req = createMockRequest({ stageId: "stage-1", answers: { q1: "a1" } });

    const res = await POST(req) as any;
    expect(res.status).toBe(401);
  });

  it("should return 400 if empty or malformed payload is provided", async () => {
    (getServerSession as jest.Mock).mockResolvedValue({
      user: { email: "test@example.com" },
    });

    const req1 = createMockRequest({ answers: { q1: "a1" } }); // Missing stageId
    const res1 = await POST(req1) as any;
    expect(res1.status).toBe(400);
    expect(res1.body).toEqual({ error: "Missing fields" });

    const req2 = createMockRequest({ stageId: "stage-1" }); // Missing answers
    const res2 = await POST(req2) as any;
    expect(res2.status).toBe(400);
    expect(res2.body).toEqual({ error: "Missing fields" });

    const req3 = createMockRequest({}); // Empty payload
    const res3 = await POST(req3) as any;
    expect(res3.status).toBe(400);
    expect(res3.body).toEqual({ error: "Missing fields" });

    const req4 = createMockRequest(null); // Malformed payload (null)
    const res4 = await POST(req4) as any;
    expect(res4.status).toBe(400);
    expect(res4.body).toEqual({ error: "Missing fields" });
  });

  it("should return 404 if user is not found", async () => {
    (getServerSession as jest.Mock).mockResolvedValue({
      user: { email: "test@example.com" },
    });

    // Mock prisma.user.findUnique to return null
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

    const req = createMockRequest({ stageId: "stage-1", answers: { q1: "a1" } });

    const res = await POST(req) as any;
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "User not found" });
  });

  it("should return 200 and save answer if valid request", async () => {
    (getServerSession as jest.Mock).mockResolvedValue({
      user: { email: "test@example.com" },
    });

    // Mock prisma.user.findUnique to return a user
    const mockUser = { id: "user-id-123", email: "test@example.com" };
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser);

    // Mock prisma.userAnswer.upsert to return the saved answer
    const mockSavedAnswer = { id: "answer-id", userId: "user-id-123", stageId: "stage-1", answers: JSON.stringify({ q1: "a1" }) };
    (prisma.userAnswer.upsert as jest.Mock).mockResolvedValue(mockSavedAnswer);

    const req = createMockRequest({ stageId: "stage-1", answers: { q1: "a1" } });

    const res = await POST(req) as any;
    expect(res.status).toBe(200);
    expect(res.body).toEqual(mockSavedAnswer);

    // Verify upsert was called with correct arguments
    expect(prisma.userAnswer.upsert).toHaveBeenCalledWith({
      where: {
        userId_stageId: {
          userId: mockUser.id,
          stageId: "stage-1",
        },
      },
      update: {
        answers: JSON.stringify({ q1: "a1" }),
      },
      create: {
        userId: mockUser.id,
        stageId: "stage-1",
        answers: JSON.stringify({ q1: "a1" }),
      },
    });
  });

  it("should return 500 if an internal server error occurs", async () => {
    (getServerSession as jest.Mock).mockResolvedValue({
      user: { email: "test@example.com" },
    });

    // Mock prisma.user.findUnique to throw an error
    (prisma.user.findUnique as jest.Mock).mockRejectedValue(new Error("Database error"));

    const req = createMockRequest({ stageId: "stage-1", answers: { q1: "a1" } });

    const res = await POST(req) as any;
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Internal Server Error" });
  });
});
