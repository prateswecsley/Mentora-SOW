import { PATCH } from "./route";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { hash } from "bcryptjs";

// Mock dependencies
jest.mock("next-auth", () => ({
  getServerSession: jest.fn(),
}));

jest.mock("next/server", () => {
  const originalModule = jest.requireActual("next/server");
  return {
    ...originalModule,
    NextResponse: {
      json: jest.fn().mockImplementation((body, init) => {
        return {
          status: init?.status || 200,
          json: async () => body,
        };
      }),
    },
  };
});

jest.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      update: jest.fn(),
    },
  },
}));

jest.mock("bcryptjs", () => ({
  hash: jest.fn(),
}));

// Helper to create a Request object
const createRequest = (body: any) => {
  return new Request("http://localhost/api/user/profile", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
};

describe("PATCH /api/user/profile", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should return 401 if user is not authenticated", async () => {
    (getServerSession as jest.Mock).mockResolvedValueOnce(null);

    const req = createRequest({ name: "John Doe" });
    const response = await PATCH(req);
    const data = await response.json();

    expect(response.status).toBe(401);
    expect(data).toEqual({ error: "Unauthorized" });
  });

  it("should return 401 if session exists but email is missing", async () => {
    (getServerSession as jest.Mock).mockResolvedValueOnce({
      user: { name: "John Doe" }, // no email
    });

    const req = createRequest({ name: "John Doe" });
    const response = await PATCH(req);
    const data = await response.json();

    expect(response.status).toBe(401);
    expect(data).toEqual({ error: "Unauthorized" });
  });

  it("should return 400 if name is less than 2 characters", async () => {
    (getServerSession as jest.Mock).mockResolvedValueOnce({
      user: { email: "test@example.com" },
    });

    const req = createRequest({ name: "A" });
    const response = await PATCH(req);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data).toEqual({ error: "Name must be at least 2 characters" });
  });

  it("should return 400 if password is less than 6 characters", async () => {
    (getServerSession as jest.Mock).mockResolvedValueOnce({
      user: { email: "test@example.com" },
    });

    const req = createRequest({ password: "123" });
    const response = await PATCH(req);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data).toEqual({ error: "Password must be at least 6 characters" });
  });

  it("should update user name and image successfully", async () => {
    (getServerSession as jest.Mock).mockResolvedValueOnce({
      user: { email: "test@example.com" },
    });

    const mockUpdatedUser = {
      id: 1,
      email: "test@example.com",
      name: "John Doe",
      image: "http://example.com/image.jpg",
    };
    (prisma.user.update as jest.Mock).mockResolvedValueOnce(mockUpdatedUser);

    const req = createRequest({ name: "John Doe", image: "http://example.com/image.jpg" });
    const response = await PATCH(req);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual(mockUpdatedUser);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { email: "test@example.com" },
      data: {
        name: "John Doe",
        image: "http://example.com/image.jpg",
      },
    });
  });

  it("should update password successfully (hashed)", async () => {
    (getServerSession as jest.Mock).mockResolvedValueOnce({
      user: { email: "test@example.com" },
    });

    (hash as jest.Mock).mockResolvedValueOnce("hashed_password_123");

    const mockUpdatedUser = {
      id: 1,
      email: "test@example.com",
      name: "John",
    };
    (prisma.user.update as jest.Mock).mockResolvedValueOnce(mockUpdatedUser);

    const req = createRequest({ password: "newpassword123" });
    const response = await PATCH(req);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual(mockUpdatedUser);
    expect(hash).toHaveBeenCalledWith("newpassword123", 12);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { email: "test@example.com" },
      data: {
        name: undefined,
        image: undefined,
        password: "hashed_password_123",
      },
    });
  });

  it("should return 500 if an error occurs during update", async () => {
    (getServerSession as jest.Mock).mockResolvedValueOnce({
      user: { email: "test@example.com" },
    });

    (prisma.user.update as jest.Mock).mockRejectedValueOnce(new Error("Database error"));

    // Suppress console.error for this expected error test
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    const req = createRequest({ name: "John Doe" });
    const response = await PATCH(req);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data).toEqual({ error: "Internal Server Error" });

    consoleSpy.mockRestore();
  });
});
