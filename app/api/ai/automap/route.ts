import { NextResponse } from "next/server";
import { generateObject } from "ai";
import { z } from "zod";
import { getAIConfig } from "@/lib/ai";
import { getAuthenticatedActor } from "@/lib/serverAuth";
import { IMPORT_ENTITY_SCHEMAS, ImportEntityType } from "@/lib/importSchemas";

const AutomapRequestSchema = z.object({
  entityType: z.string(),
  headers: z.array(z.string()).min(1),
  sampleRows: z.array(z.record(z.any())).optional(),
});

export async function POST(req: Request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = AutomapRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Invalid request payload", errors: parsed.error.format() },
        { status: 400 }
      );
    }

    const { entityType, headers, sampleRows = [] } = parsed.data;
    const schema = IMPORT_ENTITY_SCHEMAS[entityType as ImportEntityType];
    if (!schema) {
      return NextResponse.json(
        { success: false, message: `Unsupported entity type: ${entityType}` },
        { status: 400 }
      );
    }

    const aiConfig = getAIConfig();
    if (!aiConfig) {
      return NextResponse.json(
        {
          success: false,
          notConfigured: true,
          message:
            "No AI API key found. Add GEMINI_API_KEY (or GOOGLE_GENERATIVE_AI_API_KEY / OPENAI_API_KEY) to your .env.local file to enable AI auto-mapping.",
        },
        { status: 200 }
      );
    }

    // Prepare preview of sample data for each header (first 3 distinct non-empty values)
    const headerSamples: Record<string, string[]> = {};
    for (const h of headers) {
      const samples: string[] = [];
      for (const row of sampleRows) {
        const val = row[h];
        if (val !== undefined && val !== null && String(val).trim().length > 0) {
          const strVal = String(val).trim();
          if (!samples.includes(strVal)) {
            samples.push(strVal);
          }
        }
        if (samples.length >= 3) break;
      }
      headerSamples[h] = samples;
    }

    const availableFields = schema.fields.map((f) => ({
      key: f.key,
      label: f.label,
      required: Boolean(f.required),
      type: f.type,
      example: f.example,
      hint: f.hint || "",
    }));

    const systemPrompt = `You are an expert IT Asset Management (ITAM) data ingestion specialist for AssetsVista.
Your goal is to match raw spreadsheet column headers to target database schema fields.
Target Entity: "${schema.label}" (${schema.description})

Available Target Fields:
${JSON.stringify(availableFields, null, 2)}

Instructions:
1. Examine each spreadsheet header name, common synonyms, IT terminology, and the provided sample values.
2. For each spreadsheet header, map it to the single best matching targetFieldKey from the available fields list, or return an empty string ("") if the column is irrelevant or has no matching field.
3. Crucial rule: Never assign the same targetFieldKey to more than one spreadsheet header. Each targetFieldKey must be assigned at most once.
4. For each mapped header, provide a concise 1-sentence reasoning explaining why it matched (referencing the column title, abbreviation, or data sample pattern).
5. Output a confidence score between 0.0 and 1.0 for each mapping.`;

    const userPrompt = `Spreadsheet Headers and Sample Values:
${JSON.stringify(headerSamples, null, 2)}

Analyze all headers and return the best column-to-field mappings.`;

    const result = await generateObject({
      model: aiConfig.model,
      schema: z.object({
        mappings: z.array(
          z.object({
            spreadsheetHeader: z.string().describe("The raw spreadsheet column header text"),
            targetFieldKey: z
              .string()
              .describe("The matching field key from the available schema, or empty string if unmapped"),
            confidence: z.number().min(0).max(1).describe("Confidence score between 0.0 and 1.0"),
            reasoning: z
              .string()
              .describe("Concise 1-sentence explanation of why this column matched this field"),
          })
        ),
        summary: z
          .string()
          .describe("Brief 1-sentence summary of the overall column mapping results and any unmapped fields"),
      }),
      system: systemPrompt,
      prompt: userPrompt,
    });

    return NextResponse.json({
      success: true,
      provider: aiConfig.provider,
      modelUsed: aiConfig.modelName,
      mappings: result.object.mappings,
      summary: result.object.summary,
    });
  } catch (error) {
    console.error("AI Auto-Map error:", error);
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred during AI auto-mapping.",
      },
      { status: 500 }
    );
  }
}
