import { NextResponse } from "next/server";
import { generateObject } from "ai";
import { z } from "zod";
import { getAIConfig } from "@/lib/ai";
import { getAuthenticatedActor, getWorkspaceUserId } from "@/lib/serverAuth";
import dbconnect from "@/lib/dbconnect";
import { PeopleModel } from "@/models/Peoples.model";
import { AssetModel } from "@/models/Assets.model";
import { ApiKeyModel } from "@/models/ApiKey.model";
import UserModel from "@/models/Users.model";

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

    const body = await req.json();
    const { personId } = body;
    if (!personId) {
      return NextResponse.json({ success: false, message: "personId is required" }, { status: 400 });
    }

    await dbconnect();

    const person = await PeopleModel.findOne({ _id: personId, userId: workspaceId })
      .populate("department", "name")
      .populate("location", "name")
      .lean();

    if (!person) {
      return NextResponse.json({ success: false, message: "Person not found" }, { status: 404 });
    }

    // Find assigned hardware assets
    const assignedAssets = await AssetModel.find({ assigned_to: personId, userId: workspaceId })
      .populate("asset_model", "name model_no category")
      .lean();

    // Check linked user account and active API keys
    const userAccount = await UserModel.findOne({
      $or: [{ personId: person._id }, { email: person.email }],
      workspaceId,
    }).lean();

    let activeApiKeysCount = 0;
    if (userAccount) {
      activeApiKeysCount = await ApiKeyModel.countDocuments({
        userId: String(userAccount._id),
        workspaceId,
        revokedAt: null,
      });
    }

    const totalAssetValue = assignedAssets.reduce(
      (acc, a) => acc + (a.purchase_cost || 0),
      0
    );

    const now = new Date();
    const endDate = person.end_date ? new Date(person.end_date) : null;
    const isOverdue = endDate ? endDate < now : false;
    const daysOffset = endDate
      ? Math.round((now.getTime() - endDate.getTime()) / (1000 * 60 * 60 * 24))
      : 0;

    const personContext = {
      name: person.name,
      email: person.email || "No email recorded",
      department: (person.department as any)?.name || "General",
      location: (person.location as any)?.name || "Default Office",
      endDate: endDate ? endDate.toISOString().split("T")[0] : "Not specified",
      isOverdue,
      daysOverdueOrUpcoming: Math.abs(daysOffset),
      statusType: isOverdue ? "Overdue Departure" : "Upcoming Departure",
      totalDollarExposure: totalAssetValue,
      assignedAssetsCount: assignedAssets.length,
      assignedAssets: assignedAssets.map((a: any) => ({
        tag: a.asset_tag,
        serial: a.serial_number || "N/A",
        model: a.asset_model?.name || a.asset_name || "Hardware Asset",
        category: a.asset_model?.category?.name || "Hardware",
        value: a.purchase_cost || 0,
      })),
      hasActiveLogin: Boolean(userAccount?.isActive),
      activeApiKeysCount,
    };

    const prompt = `You are an IT offboarding risk analyst and communication specialist for AssetsVista.
Evaluate the departure profile and hardware custody exposure for the following employee:

${JSON.stringify(personContext, null, 2)}

Provide an authoritative clearance assessment:
1. Determine the overall asset flight risk level (CRITICAL, HIGH, MEDIUM, LOW) based on whether they are overdue, the dollar value of hardware held, and whether active credentials/API keys remain.
2. Draft a professional, courteous, yet firm equipment return email addressed directly to the employee. It MUST itemize all hardware assets (Asset Tag, Model, Serial Number) and provide clear instructions for return packaging, shipping, or office drop-off.
3. Provide an internal IT technical clearance checklist (hardware inspection, wipe/MDM lock, token revocation, seat reallocation).`;

    const result = await generateObject({
      model: aiConfig.model,
      schema: z.object({
        riskLevel: z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW"]),
        riskScore: z.number().min(0).max(100).describe("0-100 numerical risk score"),
        riskSummary: z.string().describe("1-2 sentence executive summary of exposure risk"),
        riskDrivers: z.array(z.string()).describe("Key drivers of this risk rating"),
        returnEmailSubject: z.string().describe("Email subject line for equipment return"),
        returnEmailBody: z
          .string()
          .describe("Complete, professionally written return email ready to send to employee"),
        itClearanceChecklist: z
          .array(z.string())
          .describe("Step-by-step technical checklist for the IT clearance team"),
        recommendedNextStep: z.string().describe("Immediate recommended action for the IT administrator"),
      }),
      prompt,
    });

    return NextResponse.json({
      success: true,
      provider: aiConfig.provider,
      data: result.object,
      exposure: {
        totalValue: totalAssetValue,
        assetsCount: assignedAssets.length,
        isOverdue,
        activeApiKeysCount,
      },
    });
  } catch (error) {
    console.error("AI Offboarding Brief error:", error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to generate offboarding brief.",
      },
      { status: 500 }
    );
  }
}
