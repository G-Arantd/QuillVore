import { invoke } from "@tauri-apps/api/core";

export type ExportScheduleReportPdfInput = {
	scheduleId: string;
	startDate: string | null;
	endDate: string | null;
	outputPath: string;
	generatedAt?: string | null;
	openAfterSave?: boolean;
};

export type ExportScheduleReportPdfResult = {
	/** Preenchido quando o PDF foi salvo, mas o leitor padrão não pôde ser aberto. */
	openError: string | null;
};

export const exportScheduleReportPdf = (input: ExportScheduleReportPdfInput) =>
	invoke<ExportScheduleReportPdfResult>("export_schedule_report_pdf", {
		scheduleId: input.scheduleId,
		startDate: input.startDate,
		endDate: input.endDate,
		outputPath: input.outputPath,
		generatedAt: input.generatedAt ?? null,
		openAfterSave: input.openAfterSave ?? true,
	});
