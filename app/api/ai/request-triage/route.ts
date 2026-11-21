import { NextResponse } from "next/server";
import { generateObject } from "ai";
import { z } from "zod";
import { getAIConfig } from "@/lib/ai";
import { getAuthenticatedActor, getWorkspaceUserId } from "@/lib/serverAuth";
import dbconnect from "@/lib/dbconnect";
import { CheckoutRequestModel } from "@/models/CheckoutRequest.model";
import { AssetModel } from "@/models/Assets.model";
import { PeopleModel } from "@/models/Peoples.model";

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
    const { requestId } = body;
    if (!requestId) {
      return NextResponse.json({ success: false, message: "requestId is required" }, { status: 400 });
    }

    await dbconnect();

    const request = await CheckoutRequestModel.findOne({ _id: requestId, userId: workspaceId }).lean();
    if (!request) {
      return NextResponse.json({ success: false, message: "Request not found" }, { status: 404 });
    }

    let requesterPerson: any = null;
    if (request.requester) {
      requesterPerson = await PeopleModel.findOne({ _id: request.requester, userId: workspaceId })
        .populate("department", "name")
        .populate("location", "name")
        .lean();
    }

    // Search for available inventory in stock
    const availableAssets = await AssetModel.find({
      userId: workspaceId,
      assigned_to: null,
      deletedAt: null,
    })
      .populate("asset_model", "name model_no category")
      .limit(10)
      .lean();

    const context = {
      request: {
        id: String(request._id),
        requesterName: request.requester_name,
        requesterEmail: request.requester_email,
        itemType: request.item_type,
        itemName: request.item_name,
        itemTag: request.item_tag,
        quantity: request.quantity,
        status: request.status,
        justificationNotes: request.notes || "No notes provided by requester",
      },
      requesterProfile: requesterPerson
        ? {
            title: requesterPerson.title || "Employee",
            department: (requesterPerson.department as any)?.name || "General",
            location: (requesterPerson.location as any)?.name || "Default Office",
          }
        : "Guest / External Requester",
      availableInventorySample: availableAssets.map((a: any) => ({
        id: String(a._id),
        tag: a.asset_tag,
        model: a.asset_model?.name || a.asset_name || "Hardware Asset",
        category: a.asset_model?.category?.name || "General",
        status: String(a.status || "Ready to Deploy"),
      })),
    };

    const prompt = `You are an IT procurement and hardware policy triage agent for AssetsVista.
Evaluate this hardware/license checkout request submitted by an employee:

${JSON.stringify(context, null, 2)}

Provide an IT policy triage decision:
1. Determine policy compliance (COMPLIANT, OVERPROVISIONED, NEEDS_FURTHER_JUSTIFICATION, or POLICY_VIOLATION).
2. Recommend an administrative action: APPROVE, APPROVE_WITH_ALTERNATIVE, or REJECT.
3. If over-provisioned (e.g. demanding an ultra-spec engineering workstation for basic admin/spreadsheet tasks), suggest a right-sized alternative.
4. Check available unassigned inventory to recommend an available asset tag that best matches this request.
5. Provide a clear 1-2 sentence rationale for the IT approving manager.`;

    const result = await generateObject({
      model: aiConfig.model,
      schema: z.object({
        complianceStatus: z.enum([
          "COMPLIANT",
          "OVERPROVISIONED",
          "NEEDS_FURTHER_JUSTIFICATION",
          "POLICY_VIOLATION",
        ]),
        recommendedAction: z.enum(["APPROVE", "APPROVE_WITH_ALTERNATIVE", "REJECT"]),
        suggestedAlternative: z
          .string()
          .describe("Alternative hardware model or license tier if overprovisioned, or 'None'"),
        matchedAvailableAssetTag: z
          .string()
          .describe("Asset tag of best available stock item to fulfill this, or 'None available'"),
        rationale: z.string().describe("Clear rationale for the IT administrator"),
        confidenceScore: z.number().min(0).max(1),
      }),
      prompt,
    });

    return NextResponse.json({
      success: true,
      provider: aiConfig.provider,
      data: result.object,
    });
  } catch (error) {
    console.error("AI Request Triage error:", error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to triage request.",
      },
      { status: 500 }
    );
  }
}
