import { describe, it, expect, mock, beforeEach, afterEach } from "bun:test";
import { generateMarketAnalysis } from "./aiService.js";

// Mock the environment variable
const originalEnv = process.env.VITE_OPENAI_API_KEY;

describe("generateMarketAnalysis", () => {
    let globalFetchMock;

    beforeEach(() => {
        // Set up the env var for the test
        process.env.VITE_OPENAI_API_KEY = "test-api-key";

        // Mock global fetch
        globalFetchMock = mock();
        global.fetch = globalFetchMock;

        // Mock global alert
        global.alert = mock();

        // Spy on console.error to keep test output clean
        global.console.error = mock();
        global.console.log = mock();
    });

    afterEach(() => {
        // Restore env
        process.env.VITE_OPENAI_API_KEY = originalEnv;
        // Clean up mocks
        mock.restore();
    });

    it("should return parsed JSON when the API call is successful", async () => {
        const mockResponse = {
            niches: [
                { name: "Nicho Teste", justification: "Justificativa Teste" }
            ]
        };

        const mockApiData = {
            choices: [
                {
                    message: {
                        content: JSON.stringify(mockResponse)
                    }
                }
            ]
        };

        globalFetchMock.mockResolvedValueOnce({
            ok: true,
            json: async () => mockApiData
        });

        const step1Answers = Array(12).fill("resposta teste");
        const result = await generateMarketAnalysis(step1Answers);

        expect(result).toEqual(mockResponse);
        expect(globalFetchMock).toHaveBeenCalledTimes(1);

        // Assert the payload includes the prompt built from our step1Answers
        const fetchArgs = globalFetchMock.mock.calls[0];
        expect(fetchArgs[0]).toBe("https://api.openai.com/v1/chat/completions");

        const fetchBody = JSON.parse(fetchArgs[1].body);
        expect(fetchBody.model).toBe("gpt-4");

        // Find the user message
        const userMessage = fetchBody.messages.find(m => m.role === "user");
        expect(userMessage.content).toContain("resposta teste");
        expect(userMessage.content).toContain("RESPOSTAS DA ETAPA 1:");
    });

    it("should strip markdown blocks from API response before parsing JSON", async () => {
        const mockResponse = {
            niches: [
                { name: "Nicho Markdown", justification: "Justificativa" }
            ]
        };

        const markdownWrappedContent = `\`\`\`json\n${JSON.stringify(mockResponse)}\n\`\`\``;

        const mockApiData = {
            choices: [
                {
                    message: {
                        content: markdownWrappedContent
                    }
                }
            ]
        };

        globalFetchMock.mockResolvedValueOnce({
            ok: true,
            json: async () => mockApiData
        });

        const step1Answers = Array(12).fill("resposta");
        const result = await generateMarketAnalysis(step1Answers);

        expect(result).toEqual(mockResponse);
    });

    it("should return mock fallback data when the API fails", async () => {
        globalFetchMock.mockRejectedValueOnce(new Error("Network Error"));

        const step1Answers = Array(12).fill("resposta");
        const result = await generateMarketAnalysis(step1Answers);

        expect(result).toHaveProperty("niches");
        expect(result.niches).toHaveLength(2);
        expect(result.niches[0].name).toBe("Negócios Digitais");
        expect(result.niches[1].name).toBe("Desenvolvimento Pessoal");

        expect(global.console.error).toHaveBeenCalled();
        expect(global.alert).toHaveBeenCalled();
    });

    it("should return mock fallback data when API returns a non-ok response", async () => {
        globalFetchMock.mockResolvedValueOnce({
            ok: false,
            status: 500,
            json: async () => ({ error: { message: "Internal Server Error" } })
        });

        const step1Answers = Array(12).fill("resposta");
        const result = await generateMarketAnalysis(step1Answers);

        expect(result).toHaveProperty("niches");
        expect(result.niches).toHaveLength(2);

        expect(global.console.error).toHaveBeenCalled();
        expect(global.alert).toHaveBeenCalled();
    });

});
