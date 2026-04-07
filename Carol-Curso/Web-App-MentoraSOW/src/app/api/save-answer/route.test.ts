import { expect, test, mock, describe, beforeEach } from "bun:test";
import { POST } from "./route";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";

// Mock dependencies
mock.module("next-auth", () => ({
    getServerSession: mock(),
}));

mock.module("@/lib/auth", () => ({
    authOptions: {},
}));

mock.module("@/lib/prisma", () => ({
    prisma: {
        user: {
            findUnique: mock(),
        },
        userAnswer: {
            upsert: mock(),
        },
    },
}));

describe("POST /api/save-answer", () => {
    beforeEach(() => {
        (getServerSession as any).mockReset();
        (prisma.user.findUnique as any).mockReset();
        (prisma.userAnswer.upsert as any).mockReset();
    });

    const createRequest = (body: any) =>
        new Request("http://localhost/api/save-answer", {
            method: "POST",
            body: JSON.stringify(body),
        });

    test("returns 401 if no session is found", async () => {
        (getServerSession as any).mockResolvedValue(null);

        const req = createRequest({ stageId: "stage-1", answers: { q1: "a1" } });
        const res = await POST(req);

        expect(res.status).toBe(401);
        const data = await res.json();
        expect(data).toEqual({ error: "Unauthorized" });
    });

    test("returns 401 if session has no user email", async () => {
        (getServerSession as any).mockResolvedValue({ user: { name: "No Email User" } });

        const req = createRequest({ stageId: "stage-1", answers: { q1: "a1" } });
        const res = await POST(req);

        expect(res.status).toBe(401);
        const data = await res.json();
        expect(data).toEqual({ error: "Unauthorized" });
    });

    test("returns 400 if stageId is missing", async () => {
        (getServerSession as any).mockResolvedValue({ user: { email: "test@example.com" } });

        const req = createRequest({ answers: { q1: "a1" } }); // Missing stageId
        const res = await POST(req);

        expect(res.status).toBe(400);
        const data = await res.json();
        expect(data).toEqual({ error: "Missing fields" });
    });

    test("returns 400 if answers are missing", async () => {
        (getServerSession as any).mockResolvedValue({ user: { email: "test@example.com" } });

        const req = createRequest({ stageId: "stage-1" }); // Missing answers
        const res = await POST(req);

        expect(res.status).toBe(400);
        const data = await res.json();
        expect(data).toEqual({ error: "Missing fields" });
    });

    test("returns 404 if user is not found in database", async () => {
        (getServerSession as any).mockResolvedValue({ user: { email: "test@example.com" } });
        (prisma.user.findUnique as any).mockResolvedValue(null);

        const req = createRequest({ stageId: "stage-1", answers: { q1: "a1" } });
        const res = await POST(req);

        expect(prisma.user.findUnique).toHaveBeenCalledWith({
            where: { email: "test@example.com" },
        });

        expect(res.status).toBe(404);
        const data = await res.json();
        expect(data).toEqual({ error: "User not found" });
    });

    test("returns 500 if database operation fails", async () => {
        // Suppress console.error for this test as the code logs the error
        const originalConsoleError = console.error;
        console.error = mock();

        (getServerSession as any).mockResolvedValue({ user: { email: "test@example.com" } });
        (prisma.user.findUnique as any).mockRejectedValue(new Error("Database connection failed"));

        const req = createRequest({ stageId: "stage-1", answers: { q1: "a1" } });
        const res = await POST(req);

        expect(res.status).toBe(500);
        const data = await res.json();
        expect(data).toEqual({ error: "Internal Server Error" });

        // Restore original console.error
        console.error = originalConsoleError;
    });

    test("returns 200 and saved answer on success", async () => {
        (getServerSession as any).mockResolvedValue({ user: { email: "test@example.com" } });

        const mockUser = { id: "user-123", email: "test@example.com" };
        (prisma.user.findUnique as any).mockResolvedValue(mockUser);

        const mockSavedAnswer = {
            id: "answer-1",
            userId: "user-123",
            stageId: "stage-1",
            answers: JSON.stringify({ q1: "a1" }),
        };
        (prisma.userAnswer.upsert as any).mockResolvedValue(mockSavedAnswer);

        const req = createRequest({ stageId: "stage-1", answers: { q1: "a1" } });
        const res = await POST(req);

        expect(prisma.userAnswer.upsert).toHaveBeenCalledWith({
            where: {
                userId_stageId: {
                    userId: "user-123",
                    stageId: "stage-1",
                },
            },
            update: {
                answers: JSON.stringify({ q1: "a1" }),
            },
            create: {
                userId: "user-123",
                stageId: "stage-1",
                answers: JSON.stringify({ q1: "a1" }),
            },
        });

        expect(res.status).toBe(200);
        const data = await res.json();
        expect(data).toEqual(mockSavedAnswer);
    });
});
