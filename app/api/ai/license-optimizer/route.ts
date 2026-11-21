import { NextResponse } from "next/server";
import { generateObject } from "ai";
import { z } from "zod";
import { getAIConfig } from "@/lib/ai";
import { getAuthenticatedActor, getWorkspaceUserId } from "@/lib/serverAuth";
import dbconnect from "@/lib/dbconnect";
import { LicenseModel } from "@/models/Licenses.model";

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

    await dbconnect();

    // Fetch active licenses in this workspace
    const licenses = await LicenseModel.find({ userId: workspaceId })
      .populate("category", "name")
      .populate("supplier", "name")
      .populate("company", "name")
      .lean();

    if (!licenses || licenses.length === 0) {
      return NextResponse.json({
        success: true,
        summary: "No software licenses found in this workspace to analyze.",
        totalPotentialAnnualSavings: 0,
        recommendations: [],
      });
    }

    const licenseSummaries = licenses.map((lic) => {
      const seats = lic.seats || 1;
      const seatsAvailable = lic.seats_available !== undefined ? lic.seats_available : seats;
      const usedSeats = Math.max(0, seats - seatsAvailable);
      const utilization = Math.round((usedSeats / seats) * 100);

      return {
        id: String(lic._id),
        name: lic.name,
        category: (lic.category as any)?.name || "Software",
        supplier: (lic.supplier as any)?.name || "Direct",
        totalSeats: seats,
        usedSeats,
        unallocatedSeats: seatsAvailable,
        utilizationPercent: utilization,
        purchaseCost: lic.purchase_cost || 0,
        expiryDate: lic.expiry_date ? lic.expiry_date.toISOString().split("T")[0] : "Never / Perpetual",
      };
    });

    const prompt = `You are an enterprise software licensing and SaaS financial optimization expert for AssetsVista.
Analyze the following portfolio of software licenses, seat allocations, utilization rates, and renewal dates:

${JSON.stringify(licenseSummaries, null, 2)}

Provide a thorough, high-impact cost optimization report:
1. Calculate a realistic estimated annual savings if unallocated or underutilized seats are reclaimed or reduced upon renewal.
2. Provide 3-5 specific, actionable optimization recommendations (e.g. seat downsizing, consolidation, or renegotiation).
3. Flag any urgent expiration risks (licenses expiring in the next 90 days with active users).`;

    const result = await generateObject({
      model: aiConfig.model,
      schema: z.object({
        summary: z.string().describe("Executive overview of license health and cost efficiency"),
        totalPotentialAnnualSavings: z
          .number()
          .describe("Estimated annual dollar savings from optimizing underutilized licenses"),
        overallHealthScore: z
          .number()
          .min(0)
          .max(100)
          .describe("Overall license utilization efficiency score (0-100)"),
        recommendations: z.array(
          z.object({
            licenseName: z.string(),
            actionType: z.enum(["DOWNSIZE_SEATS", "RECLAIM_INACTIVE", "RENEGOTIATE", "EXPIRING_SOON", "OPTIMAL"]),
            priority: z.enum(["HIGH", "MEDIUM", "LOW"]),
            estimatedAnnualSavings: z.number().describe("Dollar savings for this specific action"),
            rationale: z.string().describe("Clear, concise business reasoning"),
          })
        ),
      }),
      prompt,
    });

    return NextResponse.json({
      success: true,
      provider: aiConfig.provider,
      data: result.object,
    });
  } catch (error) {
    console.error("AI License Optimizer error:", error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to analyze licenses.",
      },
      { status: 500 }
    );
  }
}
