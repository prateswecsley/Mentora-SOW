import { authOptions } from "./auth"
import { prisma } from "@/lib/prisma"
import { PrismaAdapter } from "@next-auth/prisma-adapter"
import GoogleProvider from "next-auth/providers/google"
import GitHubProvider from "next-auth/providers/github"
import EmailProvider from "next-auth/providers/email"
import CredentialsProvider from "next-auth/providers/credentials"

// Mock dependencies
jest.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
  },
}))

jest.mock("@next-auth/prisma-adapter", () => ({
  PrismaAdapter: jest.fn(() => ({})),
}))

describe("authOptions", () => {
  const originalEnv = process.env

  beforeEach(() => {
    jest.resetModules()
    process.env = {
      ...originalEnv,
      NEXTAUTH_SECRET: "test-secret",
      GOOGLE_CLIENT_ID: "google-id",
      GOOGLE_CLIENT_SECRET: "google-secret",
      GITHUB_ID: "github-id",
      GITHUB_SECRET: "github-secret",
      EMAIL_SERVER: "smtp://test",
      EMAIL_FROM: "test@example.com",
    }

    // Clear mock calls
    jest.clearAllMocks()
  })

  afterAll(() => {
    process.env = originalEnv
  })

  it("should configure the Prisma adapter", () => {
    // Adapter is instantiated on module load, not dynamically, so we just check it is defined
    expect(authOptions.adapter).toBeDefined()
  })

  it("should configure the session strategy to jwt", () => {
    expect(authOptions.session?.strategy).toBe("jwt")
  })

  it("should configure custom sign in page", () => {
    expect(authOptions.pages?.signIn).toBe("/auth/signin")
  })

  it("should configure exactly 4 providers", () => {
    expect(authOptions.providers).toHaveLength(4)

    const providerIds = authOptions.providers.map(p => {
      // Different providers might expose id in different ways.
      // Often it's a function or an object with an id property.
      return typeof p === 'function' ? p({} as any).id : p.id
    })

    expect(providerIds).toContain("google")
    expect(providerIds).toContain("github")
    expect(providerIds).toContain("email")
    expect(providerIds).toContain("credentials")
  })

  describe("callbacks", () => {
    describe("jwt", () => {
      it("should return the token with sub set to user id if user is passed in", async () => {
        const token = { name: "test" }
        const user = { id: "user-123", name: "test-user" }

        // Ensure jwt callback exists before calling
        expect(authOptions.callbacks?.jwt).toBeDefined()
        if (authOptions.callbacks?.jwt) {
          const result = await authOptions.callbacks.jwt({ token, user } as any)
          expect(result).toEqual({ sub: "user-123" })
        }
      })

      it("should return the token unchanged if user is not passed in", async () => {
        const token = { sub: "existing-sub" }

        expect(authOptions.callbacks?.jwt).toBeDefined()
        if (authOptions.callbacks?.jwt) {
          const result = await authOptions.callbacks.jwt({ token, user: undefined } as any)
          expect(result).toEqual(token)
        }
      })
    })

    describe("session", () => {
      it("should fetch user from DB and populate session if token has sub", async () => {
        const session = { user: { name: "old-name", email: "test@test.com" }, expires: "1" }
        const token = { sub: "user-123" }

        const mockUserFromDb = {
          id: "user-123",
          name: "fresh-name",
          image: "https://example.com/image.jpg"
        };

        (prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUserFromDb)

        expect(authOptions.callbacks?.session).toBeDefined()
        if (authOptions.callbacks?.session) {
          const result = await authOptions.callbacks.session({ session, token } as any)

          expect(prisma.user.findUnique).toHaveBeenCalledWith({
            where: { id: "user-123" }
          })

          expect(result.user).toBeDefined()
          if (result.user) {
            // we use any here to test the dynamic property
            expect((result.user as any).id).toBe("user-123")
            expect(result.user.name).toBe("fresh-name")
            expect(result.user.image).toBe("https://example.com/image.jpg")
          }
        }
      })

      it("should return session unchanged if token has no sub", async () => {
        const session = { user: { name: "old-name" }, expires: "1" }
        const token = { } // no sub

        expect(authOptions.callbacks?.session).toBeDefined()
        if (authOptions.callbacks?.session) {
          const result = await authOptions.callbacks.session({ session, token } as any)

          expect(prisma.user.findUnique).not.toHaveBeenCalled()
          expect(result).toEqual(session)
        }
      })

      it("should return session unchanged if user is not found in DB", async () => {
        const session = { user: { name: "old-name" }, expires: "1" }
        const token = { sub: "non-existent-user" };

        (prisma.user.findUnique as jest.Mock).mockResolvedValue(null)

        expect(authOptions.callbacks?.session).toBeDefined()
        if (authOptions.callbacks?.session) {
          const result = await authOptions.callbacks.session({ session, token } as any)

          expect(result).toEqual(session)
        }
      })
    })
  })
})