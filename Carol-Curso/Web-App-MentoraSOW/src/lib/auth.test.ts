import { describe, it, expect, mock, spyOn, beforeEach } from "bun:test";
import { authOptions } from "./auth";
import { prisma } from "@/lib/prisma";

// Mock prisma upsert
mock.module("@/lib/prisma", () => {
    return {
        prisma: {
            user: {
                upsert: mock(),
            }
        }
    }
});

describe("authOptions", () => {
    describe("CredentialsProvider", () => {
        let authorize: any;

        beforeEach(() => {
            const credentialsProvider = authOptions.providers.find(p => p.id === "credentials") as any;
            authorize = credentialsProvider.options.authorize;

            // Reset mock
            (prisma.user.upsert as any).mockReset();
        });

        it("should return null if no email is provided", async () => {
            const result = await authorize({ email: "" });
            expect(result).toBeNull();

            const result2 = await authorize(undefined);
            expect(result2).toBeNull();

            expect(prisma.user.upsert).not.toHaveBeenCalled();
        });

        it("should call prisma.user.upsert and return the user when email is provided", async () => {
            const mockUser = { id: "123", email: "teste@sow.com", name: "teste" };
            (prisma.user.upsert as any).mockResolvedValue(mockUser);

            const result = await authorize({ email: "teste@sow.com" });

            expect(prisma.user.upsert).toHaveBeenCalledWith({
                where: { email: "teste@sow.com" },
                update: {},
                create: {
                    email: "teste@sow.com",
                    name: "teste",
                },
            });
            expect(result).toEqual(mockUser);
        });
    });
});
