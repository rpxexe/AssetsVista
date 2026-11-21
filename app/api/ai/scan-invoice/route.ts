import { NextResponse } from "next/server";
import { generateObject } from "ai";
import { z } from "zod";
import { getAIConfig } from "@/lib/ai";
import { getAuthenticatedActor } from "@/lib/serverAuth";

export async function POST(req: Request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const aiConfig = getAIConfig();
    if (!aiConfig) {
      return NextResponse.json(
        {
          success: false,
          notConfigured: true,
          message: "AI provider not configured. Please set GEMINI_API_KEY in .env.local",
        },
        { status: 200 }
      );
    }

    const body = await req.json();
    const { imageBase64, mimeType = "image/jpeg" } = body;
    if (!imageBase64) {
      return NextResponse.json(
        { success: false, message: "imageBase64 is required" },
        { status: 400 }
      );
    }

    // Strip data URL prefix if present (e.g. "data:image/png;base64,")
    const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, "");

    const promptText = `You are an expert IT invoice, packing slip, and purchase order OCR specialist for AssetsVista.
Extract all hardware assets, supplier details, costs, and serial numbers from this document.
Parse exact product names, categories (e.g., Laptops, Monitors, Phones, Accessories), serial numbers if listed, quantities, and prices.`;

    const result = await generateObject({
      model: aiConfig.model,
      schema: z.object({
        supplierName: z.string().describe("Supplier or vendor name on the invoice (e.g. Apple, Dell, CDW)"),
        invoiceNumber: z.string().describe("Invoice or Receipt number"),
        poNumber: z.string().describe("Purchase Order (PO) number if present, or empty"),
        purchaseDate: z.string().describe("Date of purchase in YYYY-MM-DD format if found, otherwise empty"),
        currency: z.string().default("USD"),
        totalAmount: z.number().describe("Total invoice amount"),
        items: z.array(
          z.object({
            modelName: z.string().describe("Hardware model name (e.g. MacBook Pro 16-inch M3 Pro)"),
            category: z.string().describe("Hardware category, e.g. Laptops, Desktops, Displays, Accessories"),
            serialNumbers: z.array(z.string()).describe("List of serial numbers found on the document for this line item"),
            quantity: z.number().default(1),
            unitPrice: z.number().default(0),
            warrantyMonths: z.number().default(12),
          })
        ),
        notes: z.string().describe("Any relevant payment terms or warranty notes on the invoice"),
      }),
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: promptText,
            },
            {
              type: "image",
              image: cleanBase64,
            },
          ],
        },
      ],
    });

    return NextResponse.json({
      success: true,
      provider: aiConfig.provider,
      data: result.object,
    });
  } catch (error) {
    console.error("AI Invoice Scanner error:", error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to scan invoice document.",
      },
      { status: 500 }
    );
  }
}
