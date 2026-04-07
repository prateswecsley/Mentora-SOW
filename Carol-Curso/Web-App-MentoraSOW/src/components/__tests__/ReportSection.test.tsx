import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ReportSection } from "../ReportSection";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";

// Mock das bibliotecas de PDF
jest.mock("html-to-image", () => ({
  toPng: jest.fn().mockResolvedValue("mocked-data-url"),
}));

jest.mock("jspdf", () => {
  const mockSave = jest.fn();
  const mockAddPage = jest.fn();
  const mockAddImage = jest.fn();
  const mockGetImageProperties = jest.fn().mockReturnValue({ width: 100, height: 100 });

  return {
    jsPDF: jest.fn().mockImplementation(() => ({
      save: mockSave,
      addPage: mockAddPage,
      addImage: mockAddImage,
      getImageProperties: mockGetImageProperties,
    })),
  };
});

describe("ReportSection", () => {
  const mockReport = "# Test Report\nThis is a test report.";

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders report content correctly", () => {
    render(<ReportSection report={mockReport} />);

    expect(screen.getByText("Seu Relatório Personalizado")).toBeInTheDocument();
    // Verifica se o react-markdown renderizou o conteúdo mockado
    expect(screen.getByTestId("react-markdown-mock")).toHaveTextContent("# Test Report");
    expect(screen.getByTestId("react-markdown-mock")).toHaveTextContent("This is a test report.");
  });

  it("calls onRetry when retry button is clicked", () => {
    const onRetryMock = jest.fn();
    render(<ReportSection report={mockReport} onRetry={onRetryMock} />);

    const retryButtons = screen.getAllByRole("button").filter(btn =>
      btn.getAttribute("title") === "Refazer Relatório" || btn.textContent?.includes("Refazer Relatório")
    );
    expect(retryButtons.length).toBeGreaterThan(0);

    fireEvent.click(retryButtons[0]);
    expect(onRetryMock).toHaveBeenCalledTimes(1);
  });

  it("calls onNextStage when next stage button is clicked", () => {
    const onNextStageMock = jest.fn();
    render(<ReportSection report={mockReport} onNextStage={onNextStageMock} />);

    const nextButton = screen.getAllByRole("button").find(btn => btn.textContent?.includes("Próxima Etapa"));
    expect(nextButton).toBeDefined();
    if (nextButton) {
        fireEvent.click(nextButton);
    }
    expect(onNextStageMock).toHaveBeenCalledTimes(1);
  });

  it("handles PDF download correctly", async () => {
    render(<ReportSection report={mockReport} />);

    const downloadButton = screen.getAllByRole("button").find(btn => btn.getAttribute("title") === "Baixar PDF");
    expect(downloadButton).toBeDefined();
    if (downloadButton) {
        fireEvent.click(downloadButton);
    }

    await waitFor(() => {
      expect(toPng).toHaveBeenCalled();
    });

    const mockJsPDF = jest.mocked(jsPDF);
    expect(mockJsPDF).toHaveBeenCalledWith({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const mockPdfInstance = mockJsPDF.mock.results[0].value;
    expect(mockPdfInstance.save).toHaveBeenCalledWith("Relatorio-Mentoria-SOW.pdf");
  });

  it("handles PDF generation error gracefully", async () => {
    jest.mocked(toPng).mockRejectedValueOnce(new Error("Failed to generate image"));

    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    render(<ReportSection report={mockReport} />);

    const downloadButton = screen.getAllByRole("button").find(btn => btn.getAttribute("title") === "Baixar PDF");
    expect(downloadButton).toBeDefined();
    if (downloadButton) {
        fireEvent.click(downloadButton);
    }

    await waitFor(() => {
      expect(window.alert).toHaveBeenCalledWith("Erro ao gerar o PDF: Failed to generate image");
    });

    consoleSpy.mockRestore();
  });
});
