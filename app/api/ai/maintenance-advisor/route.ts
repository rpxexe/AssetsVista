import { NextResponse } from "next/server";
import { generateObject } from "ai";
import { z } from "zod";
import { getAIConfig } from "@/lib/ai";
import { getAuthenticatedActor, getWorkspaceUserId } from "@/lib/serverAuth";
import dbconnect from "@/lib/dbconnect";
import { MaintenanceModel } from "@/models/Maintenance.model";
import { AssetModel } from "@/models/Assets.model";

export async function POST(req: Request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const workspaceId = await getWorkspaceUserId();
    if (!workspaceId) {
      return NextResponse.json({ success: false, message: "Workspace required" }, { status: 400 });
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

    const body = await req.json().catch(() => ({}));
    const { assetId } = body;

    await dbconnect();

    // If specific assetId is provided, analyze that specific asset; otherwise analyze the most repair-heavy assets
    let targetAsset: any = null;
    let maintenances: any[] = [];

    if (assetId) {
      targetAsset = await AssetModel.findOne({ _id: assetId, userId: workspaceId })
        .populate("model", "name model_number")
        .populate("category", "name")
        .populate("assigned_to", "name email")
        .lean();

      if (!targetAsset) {
        return NextResponse.json({ success: false, message: "Asset not found" }, { status: 404 });
      }

      maintenances = await MaintenanceModel.find({ asset: assetId, userId: workspaceId })
        .sort({ start_date: -1 })
        .lean();
    } else {
      // Fleet-level repair analysis
      maintenances = await MaintenanceModel.find({ userId: workspaceId })
        .populate({
          path: "asset",
          select: "asset_tag serial purchase_cost purchase_date model",
          populate: { path: "model", select: "name" },
        })
        .sort({ createdAt: -1 })
        .limit(25)
        .lean();
    }

    const totalRepairCost = maintenances.reduce((acc, m) => acc + (m.cost || 0), 0);
    const purchaseCost = targetAsset?.purchase_cost || 0;
    const repairToCostRatio = purchaseCost > 0 ? totalRepairCost / purchaseCost : 0;

    const contextData = {
      asset: targetAsset
        ? {
            assetTag: targetAsset.asset_tag,
            serial: targetAsset.serial,
            model: (targetAsset.model as any)?.name || "Unknown Model",
            category: (targetAsset.category as any)?.name || "Hardware",
            purchaseCost,
            purchaseDate: targetAsset.purchase_date,
            warrantyMonths: targetAsset.warranty_months,
          }
        : "Fleet-wide recent maintenances sample",
      totalRepairExpenditure: totalRepairCost,
      repairCount: maintenances.length,
      history: maintenances.map((m) => ({
        type: m.maintenance_type,
        title: m.title,
        cost: m.cost || 0,
        isWarranty: m.is_warranty,
        startDate: m.start_date,
        notes: m.notes || "",
      })),
    };

    const prompt = `You are a senior IT hardware reliability engineer and ITAM financial auditor for AssetsVista.
Analyze the following asset maintenance and repair history:

${JSON.stringify(contextData, null, 2)}

Provide an authoritative repair vs. replacement evaluation:
1. Determine whether the asset should be REPLACED (uneconomical to repair, recurrent lemon), REPAIRED (standard lifecycle wear, economic fix), or MONITORED.
2. Evaluate lemon risk (is this asset failing abnormally often compared to standard IT hardware lifespan?).
3. Deliver a concise breakdown of the cumulative financial impact versus original book value.
4. Provide concrete actionable recommendation steps for the IT technician.`;

    const result = await generateObject({
      model: aiConfig.model,
      schema: z.object({
        verdict: z.enum(["REPLACE", "REPAIR", "MONITOR"]),
        verdictTitle: z.string().describe("Punchy headline summary, e.g. 'Decommission & Replace Recommended'"),
        lemonRisk: z.enum(["HIGH", "MEDIUM", "LOW"]),
        financialRatioAssessment: z
          .string()
          .describe("Summary of repair cost vs purchase value (e.g. 'Repairs exceed 75% of purchase cost')"),
        rootCauseAnalysis: z.string().describe("Engineering diagnosis of recurring failure symptoms"),
        actionPlan: z.array(z.string()).describe("Step-by-step guidance for the IT technician or manager"),
      }),
      prompt,
    });

    return NextResponse.json({
      success: true,
      provider: aiConfig.provider,
      data: result.object,
      totalRepairCost,
      repairCount: maintenances.length,
      repairToCostRatio,
    });
  } catch (error) {
    console.error("AI Maintenance Advisor error:", error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to analyze maintenance data.",
      },
      { status: 500 }
    );
  }
}
