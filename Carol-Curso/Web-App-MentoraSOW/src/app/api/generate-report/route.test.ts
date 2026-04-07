import { expect, test, describe, mock, beforeEach, afterEach, beforeAll } from "bun:test";

// Mock openai globally BEFORE it's imported by route.ts
const mockOpenAICreate = mock(() =>
  Promise.resolve({
    choices: [
      {
        message: {
          content: "Mocked Generated Report",
        },
      },
    ],
  })
);

mock.module("openai", () => {
  return {
    default: class OpenAI {
      constructor() {}
      chat = {
        completions: {
          create: mockOpenAICreate,
        },
      };
    }
  };
});

mock.module("next-auth", () => ({
  getServerSession: mock(() => Promise.resolve(null)),
}));

mock.module("@/lib/auth", () => ({
  authOptions: {},
}));

const mockPrismaUserFindUnique = mock(() => Promise.resolve(null));
const mockPrismaUserReportUpsert = mock(() => Promise.resolve(null));

mock.module("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: mockPrismaUserFindUnique,
    },
    userReport: {
      upsert: mockPrismaUserReportUpsert,
    },
  },
}));

process.env.OPENAI_API_KEY = "test-key";

// Defer importing POST to ensure mocks are applied first
let POST: any;

describe("POST /api/generate-report", () => {
  let getServerSessionMock: any;
  let consoleErrorMock: any;

  beforeAll(async () => {
    // Dynamic import inside beforeAll ensures all mock.modules are registered
    const route = await import("./route");
    POST = route.POST;
  });

  beforeEach(async () => {
    const nextAuth = await import("next-auth");
    getServerSessionMock = nextAuth.getServerSession as any;

    getServerSessionMock.mockClear();
    mockPrismaUserFindUnique.mockClear();
    mockPrismaUserReportUpsert.mockClear();
    mockOpenAICreate.mockClear();

    consoleErrorMock = mock(() => {});
    console.error = consoleErrorMock;
  });

  afterEach(() => {
      consoleErrorMock.mockRestore();
  });

  const createRequest = (body: any) => {
    return new Request("http://localhost:3000/api/generate-report", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  };

  test("Unauthorized (401) - No session", async () => {
    getServerSessionMock.mockResolvedValueOnce(null);

    const request = createRequest({ stageId: 1, answers: { "1": "test" } });
    const response = await POST(request);

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error).toBe("Unauthorized");
  });

  test("Unauthorized (401) - Session without email", async () => {
    getServerSessionMock.mockResolvedValueOnce({ user: {} });

    const request = createRequest({ stageId: 1, answers: { "1": "test" } });
    const response = await POST(request);

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.error).toBe("Unauthorized");
  });

  test("Bad Request (400) - Missing stageId", async () => {
    getServerSessionMock.mockResolvedValueOnce({
      user: { email: "test@example.com" },
    });

    const request = createRequest({ answers: { "1": "test" } });
    const response = await POST(request);

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe("stageId and answers required");
  });

  test("Bad Request (400) - Missing answers", async () => {
    getServerSessionMock.mockResolvedValueOnce({
      user: { email: "test@example.com" },
    });

    const request = createRequest({ stageId: 1 });
    const response = await POST(request);

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe("stageId and answers required");
  });

  test("User Not Found (404)", async () => {
    getServerSessionMock.mockResolvedValueOnce({
      user: { email: "test@example.com" },
    });
    mockPrismaUserFindUnique.mockResolvedValueOnce(null);

    const request = createRequest({ stageId: 1, answers: { "1": "test" } });
    const response = await POST(request);

    expect(response.status).toBe(404);
    const data = await response.json();
    expect(data.error).toBe("User not found");
    expect(mockPrismaUserFindUnique).toHaveBeenCalledTimes(1);
    expect(mockPrismaUserFindUnique).toHaveBeenCalledWith({
      where: { email: "test@example.com" },
      include: { reports: true },
    });
  });

  test("Happy Path (200) - Generates and saves report", async () => {
    getServerSessionMock.mockResolvedValueOnce({
      user: { email: "test@example.com" },
    });
    mockPrismaUserFindUnique.mockResolvedValueOnce({
      id: "user123",
      email: "test@example.com",
      reports: [],
    });
    mockOpenAICreate.mockResolvedValueOnce({
      choices: [{ message: { content: "Mocked Report Content" } }],
    });
    mockPrismaUserReportUpsert.mockResolvedValueOnce({});

    const request = createRequest({ stageId: 1, answers: { "1": "test answer" } });
    const response = await POST(request);

    if (response.status !== 200) {
        console.log("Failed response data:", await response.clone().json());
        console.log("Console Error calls:", consoleErrorMock.mock.calls);
    }

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.report).toBe("Mocked Report Content");

    expect(mockPrismaUserFindUnique).toHaveBeenCalledTimes(1);
    expect(mockOpenAICreate).toHaveBeenCalledTimes(1);
    expect(mockPrismaUserReportUpsert).toHaveBeenCalledTimes(1);
    expect(mockPrismaUserReportUpsert).toHaveBeenCalledWith({
      where: {
        userId_stageId: {
          userId: "user123",
          stageId: 1,
        },
      },
      update: {
        report: "Mocked Report Content",
      },
      create: {
        userId: "user123",
        stageId: 1,
        report: "Mocked Report Content",
      },
    });
  });

  test("Internal Server Error (500)", async () => {
    getServerSessionMock.mockResolvedValueOnce({
      user: { email: "test@example.com" },
    });
    mockPrismaUserFindUnique.mockRejectedValueOnce(new Error("Database error"));

    const request = createRequest({ stageId: 1, answers: { "1": "test" } });
    const response = await POST(request);

    expect(response.status).toBe(500);
    const data = await response.json();
    expect(data.error).toBe("Internal Server Error");
    expect(consoleErrorMock).toHaveBeenCalled();
  });
});
