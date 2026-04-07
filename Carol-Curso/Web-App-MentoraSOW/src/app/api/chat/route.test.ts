// Must define env variables before anything else
process.env.OPENAI_API_KEY = "test-key";

import { describe, expect, it, mock, beforeEach, afterEach, spyOn } from "bun:test";

// Mock dependencies BEFORE any imports that might use them
const mockCreateCompletion = mock(() => Promise.resolve({
    choices: [{
        message: {
            content: JSON.stringify({
                reply: "Mocked reply",
                suggestions: ["Mocked suggestion 1", "Mocked suggestion 2"]
            })
        }
    }]
}));

mock.module("openai", () => {
    return {
        default: class OpenAI {
            chat = {
                completions: {
                    create: mockCreateCompletion
                }
            };
        }
    };
});

const mockGetServerSession = mock(() => Promise.resolve({ user: { email: "test@example.com" } }));
mock.module("next-auth", () => ({
    getServerSession: mockGetServerSession
}));

const mockFindUnique = mock(() => Promise.resolve({
    id: "user1",
    email: "test@example.com",
    reports: [
        { stageId: 1, report: "Report 1" },
        { stageId: 2, report: "Report 2" }
    ]
}));
mock.module("@/lib/prisma", () => ({
    prisma: {
        user: {
            findUnique: mockFindUnique
        }
    }
}));

describe("POST /api/chat", () => {
    let POST: any;

    beforeEach(async () => {
        // Dynamic import to ensure mocks take effect before module evaluation
        const route = await import("./route");
        POST = route.POST;

        mockGetServerSession.mockClear();
        mockFindUnique.mockClear();
        mockCreateCompletion.mockClear();
    });

    afterEach(() => {
        // Reset specific mock implementations to their defaults for the next test if we changed them
        mockGetServerSession.mockImplementation(() => Promise.resolve({ user: { email: "test@example.com" } }));
        mockFindUnique.mockImplementation(() => Promise.resolve({
            id: "user1",
            email: "test@example.com",
            reports: []
        }));
        mockCreateCompletion.mockImplementation(() => Promise.resolve({
            choices: [{
                message: {
                    content: JSON.stringify({ reply: "Mocked reply", suggestions: ["Suggestion 1"] })
                }
            }]
        }));
    });

    it("should return 401 if unauthorized (no session)", async () => {
        mockGetServerSession.mockImplementation(() => Promise.resolve(null));
        const req = new Request("http://localhost/api/chat", {
            method: "POST",
            body: JSON.stringify({ message: "hello" })
        });
        const response = await POST(req);
        expect(response.status).toBe(401);
        const data = await response.json();
        expect(data).toEqual({ error: "Unauthorized" });
    });

    it("should return 401 if unauthorized (no email)", async () => {
        mockGetServerSession.mockImplementation(() => Promise.resolve({ user: {} }));
        const req = new Request("http://localhost/api/chat", {
            method: "POST",
            body: JSON.stringify({ message: "hello" })
        });
        const response = await POST(req);
        expect(response.status).toBe(401);
        const data = await response.json();
        expect(data).toEqual({ error: "Unauthorized" });
    });

    it("should return 400 if message is missing", async () => {
        const req = new Request("http://localhost/api/chat", {
            method: "POST",
            body: JSON.stringify({})
        });
        const response = await POST(req);
        expect(response.status).toBe(400);
        const data = await response.json();
        expect(data).toEqual({ error: "Message required" });
    });

    it("should return 404 if user not found", async () => {
        mockFindUnique.mockImplementation(() => Promise.resolve(null));
        const req = new Request("http://localhost/api/chat", {
            method: "POST",
            body: JSON.stringify({ message: "hello" })
        });
        const response = await POST(req);
        expect(response.status).toBe(404);
        const data = await response.json();
        expect(data).toEqual({ error: "User not found" });
    });

    it("should return successful response with default sphere and valid JSON", async () => {
        const req = new Request("http://localhost/api/chat", {
            method: "POST",
            body: JSON.stringify({ message: "hello" })
        });
        const response = await POST(req);
        expect(response.status).toBe(200);
        const data = await response.json();
        expect(data).toEqual({
            reply: "Mocked reply",
            suggestions: ["Suggestion 1"]
        });
        expect(mockCreateCompletion).toHaveBeenCalled();
    });

    it("should handle graceful fallback if JSON parsing fails from OpenAI", async () => {
        mockCreateCompletion.mockImplementation(() => Promise.resolve({
            choices: [{
                message: {
                    content: "Raw text without json formatting"
                }
            }]
        }));
        const req = new Request("http://localhost/api/chat", {
            method: "POST",
            body: JSON.stringify({ message: "hello" })
        });
        const response = await POST(req);
        expect(response.status).toBe(200);
        const data = await response.json();
        expect(data).toEqual({
            reply: "Raw text without json formatting",
            suggestions: []
        });
    });

    it("should handle graceful fallback if content is null", async () => {
        mockCreateCompletion.mockImplementation(() => Promise.resolve({
            choices: [{
                message: {
                    content: null
                }
            }]
        }));
        const req = new Request("http://localhost/api/chat", {
            method: "POST",
            body: JSON.stringify({ message: "hello" })
        });
        const response = await POST(req);
        expect(response.status).toBe(200);
        const data = await response.json();
        expect(data).toEqual({
            reply: "Erro ao processar resposta.",
            suggestions: []
        });
    });

    it("should return 500 on unhandled exceptions (e.g. Prisma or OpenAI error)", async () => {
        mockFindUnique.mockImplementation(() => Promise.reject(new Error("Database error")));
        const req = new Request("http://localhost/api/chat", {
            method: "POST",
            body: JSON.stringify({ message: "hello" })
        });
        const response = await POST(req);
        expect(response.status).toBe(500);
        const data = await response.json();
        expect(data).toEqual({ error: "Internal Server Error" });
    });
});
