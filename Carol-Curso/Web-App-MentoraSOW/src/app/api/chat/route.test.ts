import { POST } from "./route"
import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { prisma } from "@/lib/prisma"
import OpenAI from "openai"

jest.mock("next-auth", () => ({
    getServerSession: jest.fn(),
}))

jest.mock("@/lib/auth", () => ({
    authOptions: {},
}))

jest.mock("@/lib/prisma", () => ({
    prisma: {
        user: {
            findUnique: jest.fn(),
        },
    },
}))

const mockCreate = jest.fn();

jest.mock("openai", () => {
    return jest.fn().mockImplementation(() => ({
        chat: {
            completions: {
                // Must be an inline mock because jest.mock is hoisted
                create: (...args: any[]) => mockCreate(...args),
            },
        },
    }))
})

// Define a helper to create mock request
function createMockRequest(body: any = {}): Request {
    return {
        json: async () => body,
    } as Request
}

beforeEach(() => {
    jest.spyOn(NextResponse, "json").mockImplementation((body, init) => {
        return {
            status: init?.status || 200,
            json: async () => body,
        } as any
    })
})

afterEach(() => {
    jest.restoreAllMocks()
    jest.clearAllMocks()
})

describe("API Route - /api/chat", () => {
    it("should return 401 if unauthorized", async () => {
        (getServerSession as jest.Mock).mockResolvedValueOnce(null)
        const req = createMockRequest()

        const response = await POST(req)
        expect(response.status).toBe(401)
        expect(await response.json()).toEqual({ error: "Unauthorized" })
    })

    it("should return 400 if message is missing", async () => {
        (getServerSession as jest.Mock).mockResolvedValueOnce({
            user: { email: "test@example.com" },
        })
        const req = createMockRequest({ history: [], sphere: "sphere1" }) // Missing message

        const response = await POST(req)
        expect(response.status).toBe(400)
        expect(await response.json()).toEqual({ error: "Message required" })
    })

    it("should return 404 if user is not found", async () => {
        (getServerSession as jest.Mock).mockResolvedValueOnce({
            user: { email: "test@example.com" },
        })
        const req = createMockRequest({ message: "Hello", history: [], sphere: "sphere1" })

        // Mock Prisma returning null to simulate user not found
        ;(prisma.user.findUnique as jest.Mock).mockResolvedValueOnce(null)

        const response = await POST(req)
        expect(response.status).toBe(404)
        expect(await response.json()).toEqual({ error: "User not found" })
    })

    it("should return 500 if an internal server error occurs (Prisma throws)", async () => {
        (getServerSession as jest.Mock).mockResolvedValueOnce({
            user: { email: "test@example.com" },
        })
        const req = createMockRequest({ message: "Hello", history: [], sphere: "sphere1" })

        // Mock Prisma throwing an error
        ;(prisma.user.findUnique as jest.Mock).mockRejectedValueOnce(new Error("Database connection error"))

        const response = await POST(req)
        expect(response.status).toBe(500)
        expect(await response.json()).toEqual({ error: "Internal Server Error" })
    })

    it("should process correctly on happy path", async () => {
        (getServerSession as jest.Mock).mockResolvedValueOnce({
            user: { email: "test@example.com" },
        })
        const req = createMockRequest({ message: "Hello", history: [], sphere: "sphere1" })

        ;(prisma.user.findUnique as jest.Mock).mockResolvedValueOnce({
            id: "user_1",
            email: "test@example.com",
            reports: [
                { stageId: 1, report: "Report context" }
            ],
        })

        mockCreate.mockResolvedValueOnce({
            choices: [{
                message: {
                    content: JSON.stringify({
                        reply: "Hi there!",
                        suggestions: ["Q1", "Q2"]
                    })
                }
            }]
        })

        const response = await POST(req)
        expect(response.status).toBe(200)
        expect(await response.json()).toEqual({
            reply: "Hi there!",
            suggestions: ["Q1", "Q2"]
        })
    })
})
