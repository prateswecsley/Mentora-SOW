import { describe, it, expect, mock, beforeEach } from "bun:test";

const mockGetServerSession = mock(() => Promise.resolve(null));
mock.module("next-auth", () => ({
    getServerSession: mockGetServerSession
}));

mock.module("@/lib/auth", () => ({
    authOptions: {}
}));

const mockFindUnique = mock(() => Promise.resolve(null));
const mockUpsert = mock(() => Promise.resolve(null));
mock.module("@/lib/prisma", () => ({
    prisma: {
        user: {
            findUnique: mockFindUnique
        },
        userReport: {
            upsert: mockUpsert
        }
    }
}));

const mockCreateCompletion = mock(() => Promise.resolve({
    choices: [{ message: { content: "Mocked Final Report" } }]
}));

// The module imports { openai } from "@/lib/openai" which is already an instance
mock.module("@/lib/openai", () => ({
    openai: {
        chat: {
            completions: {
                create: mockCreateCompletion
            }
        }
    }
}));

const mockJsonResponse = mock((body: unknown, init?: { status?: number }) => {
    return {
        status: init?.status ?? 200,
        json: async () => body,
    };
});
mock.module("next/server", () => ({
    NextResponse: {
        json: mockJsonResponse
    }
}));

import { POST } from "./route";

describe("POST /api/generate-final-report", () => {
    beforeEach(() => {
        mockGetServerSession.mockClear();
        mockFindUnique.mockClear();
        mockUpsert.mockClear();
        mockCreateCompletion.mockClear();
        mockJsonResponse.mockClear();
    });

    it("should return 401 if unauthorized", async () => {
        mockGetServerSession.mockResolvedValueOnce(null);

        const req = new Request("http://localhost/api/generate-final-report", { method: "POST" });
        const res = await POST(req) as unknown as { status: number, json: () => Promise<unknown> };

        expect(res.status).toBe(401);
        const body = await res.json();
        expect(body).toEqual({ error: "Unauthorized" });
    });

    it("should return 404 if user not found", async () => {
        mockGetServerSession.mockResolvedValueOnce({ user: { email: "test@test.com" } });
        mockFindUnique.mockResolvedValueOnce(null);

        const req = new Request("http://localhost/api/generate-final-report", { method: "POST" });
        const res = await POST(req) as unknown as { status: number, json: () => Promise<unknown> };

        expect(res.status).toBe(404);
        const body = await res.json();
        expect(body).toEqual({ error: "User not found" });
    });

    it("should return 400 if user has incomplete stages", async () => {
        mockGetServerSession.mockResolvedValueOnce({ user: { email: "test@test.com" } });
        mockFindUnique.mockResolvedValueOnce({
            id: "user-id",
            reports: [
                { stageId: 1, report: "R1" },
                { stageId: 2, report: "R2" }
                // Missing 3, 4, 5
            ],
            answers: []
        });

        const req = new Request("http://localhost/api/generate-final-report", { method: "POST" });
        const res = await POST(req) as unknown as { status: number, json: () => Promise<{ error: string, completedStages: number[], missingStages: number[] }> };

        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.error).toBe("Você precisa completar todas as 5 etapas antes de gerar o Laudo Final");
        expect(body.completedStages).toEqual([1, 2]);
        expect(body.missingStages).toEqual([3, 4, 5]);
    });

    it("should return 200 and generate final report on success", async () => {
        mockGetServerSession.mockResolvedValueOnce({ user: { email: "test@test.com" } });
        mockFindUnique.mockResolvedValueOnce({
            id: "user-id",
            reports: [
                { stageId: 1, report: "R1" },
                { stageId: 2, report: "R2" },
                { stageId: 3, report: "R3" },
                { stageId: 4, report: "R4" },
                { stageId: 5, report: "R5" }
            ],
            answers: [
                { stageId: 1, answers: JSON.stringify({ q1: "a1" }) }
            ]
        });

        const req = new Request("http://localhost/api/generate-final-report", { method: "POST" });
        const res = await POST(req) as unknown as { status: number, json: () => Promise<{ report: string }> };

        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.report).toBe("Mocked Final Report");

        expect(mockCreateCompletion).toHaveBeenCalledTimes(1);
        expect(mockUpsert).toHaveBeenCalledTimes(1);
        expect(mockUpsert).toHaveBeenCalledWith({
            where: {
                userId_stageId: {
                    userId: "user-id",
                    stageId: 0,
                }
            },
            update: {
                report: "Mocked Final Report",
            },
            create: {
                userId: "user-id",
                stageId: 0,
                report: "Mocked Final Report",
            }
        });
    });

    it("should return 500 on internal error", async () => {
        mockGetServerSession.mockResolvedValueOnce({ user: { email: "test@test.com" } });
        mockFindUnique.mockRejectedValueOnce(new Error("DB Error"));

        const req = new Request("http://localhost/api/generate-final-report", { method: "POST" });
        const res = await POST(req) as unknown as { status: number, json: () => Promise<unknown> };

        expect(res.status).toBe(500);
        const body = await res.json();
        expect(body).toEqual({ error: "Internal Server Error" });
    });
});
