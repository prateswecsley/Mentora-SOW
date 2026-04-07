import { describe, it, expect, vi, beforeEach } from 'vitest';
import { generateStrategicReport } from './aiService.js';

describe('generateStrategicReport', () => {
    const mockStep1Answers = [
        'Resposta 1', 'Resposta 2', 'Resposta 3', 'Resposta 4', 'Resposta 5',
        'Resposta 6', 'Resposta 7', 'Resposta 8', 'Resposta 9', 'Resposta 10',
        'Resposta 11', 'Resposta 12'
    ];
    const mockMarketAnalysis = {
        niches: [
            { name: 'Nicho 1', justification: 'Justificativa 1' },
            { name: 'Nicho 2', justification: 'Justificativa 2' }
        ]
    };

    beforeEach(() => {
        vi.stubGlobal('fetch', vi.fn());
        // Mock import.meta.env for VITE_OPENAI_API_KEY
        vi.stubEnv('VITE_OPENAI_API_KEY', 'test-api-key');
        vi.spyOn(console, 'log').mockImplementation(() => {});
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.stubGlobal('alert', vi.fn());
    });

    it('should generate a strategic report successfully (happy path)', async () => {
        const expectedResponse = {
            oferta: "Mock Oferta",
            publicoAlvo: "Mock Publico",
            dores: "Mock Dores",
            transformacao: "Mock Transformacao",
            declaracaoMissao: "Mock Missao"
        };
        const mockApiResponse = {
            choices: [
                {
                    message: {
                        content: `\`\`\`json\n${JSON.stringify(expectedResponse)}\n\`\`\``
                    }
                }
            ]
        };

        global.fetch.mockResolvedValueOnce({
            ok: true,
            json: async () => mockApiResponse
        });

        const result = await generateStrategicReport(mockStep1Answers, mockMarketAnalysis);

        expect(result).toEqual({
            oferta: 'Mock Oferta',
            publicoAlvo: 'Mock Publico',
            dores: 'Mock Dores',
            transformacao: 'Mock Transformacao',
            declaracaoMissao: 'Mock Missao'
        });
        expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('should return fallback data if API call fails (error path)', async () => {
        global.fetch.mockRejectedValueOnce(new Error('Network error'));

        const result = await generateStrategicReport(mockStep1Answers, mockMarketAnalysis);

        expect(result).toEqual({
            oferta: 'Produtos digitais Low Ticket que ajudam mulheres a começarem no digital de forma simples e lucrativa',
            publicoAlvo: 'Mulheres que desejam empreender no digital mas não sabem por onde começar',
            dores: 'Sentem-se perdidas com tanto conteúdo disponível, têm medo de errar, não sabem qual produto criar primeiro',
            transformacao: 'De mulheres inseguras e sem direção para empreendedoras confiantes com seu primeiro produto digital validado',
            declaracaoMissao: 'Ajudar mulheres a transformarem suas histórias em produtos Low Ticket vendáveis, com leveza e estratégia'
        });
        expect(global.fetch).toHaveBeenCalledTimes(1);
    });
});
