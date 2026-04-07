import { describe, it, expect, beforeEach, afterEach, mock } from "bun:test";
import { generateFinalProducts } from "./aiService.js";

// Mock environment variables to ensure VITE_OPENAI_API_KEY is available
const originalEnv = process.env;

describe("generateFinalProducts", () => {
    beforeEach(() => {
        // Set up environment variable
        process.env.VITE_OPENAI_API_KEY = "test-api-key";
        // To support import.meta.env if needed by bun
        if (!globalThis.importMetaEnv) {
            globalThis.importMetaEnv = { VITE_OPENAI_API_KEY: "test-api-key" };
        }

        // Save the original fetch
        global.originalFetch = global.fetch;
    });

    afterEach(() => {
        // Restore fetch and env
        global.fetch = global.originalFetch;
        process.env = originalEnv;
    });

    it("should successfully call fetch with correct parameters and return structured data", async () => {
        const mockProductsData = {
            products: [
                {
                    name: "Test Product",
                    promise: "Test Promise",
                    format: "Workshop",
                    price: "R$ 47",
                    reasons: ["Reason 1"],
                    implementationGuide: {
                        title: "Guide",
                        steps: [],
                        timeline: "24h",
                        tools: [],
                        tips: []
                    }
                },
                {
                    name: "Test Product 2",
                    promise: "Test Promise 2",
                    format: "Workshop",
                    price: "R$ 47",
                    reasons: ["Reason 1"],
                    implementationGuide: {
                        title: "Guide",
                        steps: [],
                        timeline: "24h",
                        tools: [],
                        tips: []
                    }
                },
                {
                    name: "Test Product 3",
                    promise: "Test Promise 3",
                    format: "Workshop",
                    price: "R$ 47",
                    reasons: ["Reason 1"],
                    implementationGuide: {
                        title: "Guide",
                        steps: [],
                        timeline: "24h",
                        tools: [],
                        tips: []
                    }
                }
            ],
            orderBumps: [],
            upsell: { name: "Upsell", description: "Desc", price: "R$ 197", connection: "", why: "", comoCriar: "" },
            finalMessage: "Test message"
        };

        const mockApiResponse = {
            choices: [
                {
                    message: {
                        content: "```json\n" + JSON.stringify(mockProductsData) + "\n```"
                    }
                }
            ]
        };

        // Mock fetch implementation
        global.fetch = mock(async (url, options) => {
            expect(url).toBe("https://api.openai.com/v1/chat/completions");
            expect(options.method).toBe("POST");
            expect(options.headers["Authorization"]).toBe("Bearer test-api-key");

            const body = JSON.parse(options.body);
            expect(body.model).toBe("gpt-4");

            // Basic check to see if our inputs are in the prompt
            const prompt = body.messages[1].content;
            expect(prompt).toContain("Oferta Teste");

            expect(prompt).toContain("Step 4 Answer");

            return {
                ok: true,
                json: async () => mockApiResponse
            };
        });

        const step1Answers = ["Step 1 Answer"];
        const strategicReport = {
            oferta: "Oferta Teste",
            publicoAlvo: "Publico Teste",
            dores: "Dores Teste",
            transformacao: "Transformacao Teste"
        };
        const step4Answers = ["Step 4 Answer"];

        const result = await generateFinalProducts(step1Answers, strategicReport, step4Answers);

        expect(global.fetch).toHaveBeenCalled();
        expect(result.products).toHaveLength(3);
        expect(result.products[0].name).toBe("Test Product");
        expect(result.products[2].aiHelp).toContain("A IA pode ajudar");
    });

    it("should fallback to mock data on fetch failure", async () => {
        // Mock fetch to simulate failure
        global.fetch = mock(async () => {
            return {
                ok: false,
                status: 500,
                json: async () => ({ error: { message: "Internal Server Error" } })
            };
        });

        // Mock window.alert which is called in callOpenAI on error
        const originalAlert = global.alert;
        global.alert = mock(() => {});

        // Mock console.error
        const originalConsoleError = console.error;
        console.error = mock(() => {});

        // Mock console.log
        const originalConsoleLog = console.log;
        console.log = mock(() => {});

        const step1Answers = ["Step 1 Answer"];
        const strategicReport = {
            oferta: "Oferta Teste",
            publicoAlvo: "Publico Teste",
            dores: "Dores Teste",
            transformacao: "Transformacao Teste"
        };
        const step4Answers = ["Step 4 Answer"];

        const result = await generateFinalProducts(step1Answers, strategicReport, step4Answers);

        expect(global.fetch).toHaveBeenCalled();
        // Since error is caught in generateFinalProducts and it returns mock data
        expect(result.products).toHaveLength(3);
        expect(result.products[0].name).toBe("Workshop: Seu Primeiro Produto em 48h"); // Mock data name

        // Restore
        global.alert = originalAlert;
        console.error = originalConsoleError;
        console.log = originalConsoleLog;
    });

    it("should fallback to mock data when response is not valid JSON", async () => {
        // Mock fetch to return invalid JSON
        global.fetch = mock(async () => {
            return {
                ok: true,
                json: async () => ({
                    choices: [
                        {
                            message: {
                                content: "This is not valid JSON"
                            }
                        }
                    ]
                })
            };
        });

        const originalConsoleLog = console.log;
        console.log = mock(() => {});

        const originalConsoleError = console.error;
        console.error = mock(() => {});

        const step1Answers = ["Step 1 Answer"];
        const strategicReport = {
            oferta: "Oferta Teste",
            publicoAlvo: "Publico Teste",
            dores: "Dores Teste",
            transformacao: "Transformacao Teste"
        };
        const step4Answers = ["Step 4 Answer"];

        const result = await generateFinalProducts(step1Answers, strategicReport, step4Answers);

        expect(global.fetch).toHaveBeenCalled();
        // The JSON.parse should fail and fallback to mock data
        expect(result.products).toBeDefined();
        expect(result.products[0].name).toBe("Workshop: Seu Primeiro Produto em 48h");

        console.error = originalConsoleError;
        console.log = originalConsoleLog;
    });
});
