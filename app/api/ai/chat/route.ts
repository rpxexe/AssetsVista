import { streamText } from "ai";
import { getAIConfig } from "@/lib/ai";
import { getAuthenticatedActor } from "@/lib/serverAuth";

export async function POST(req: Request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const aiConfig = getAIConfig();
    if (!aiConfig) {
      return new Response(
        JSON.stringify({
          error:
            "No AI API key found. Add GEMINI_API_KEY (or GOOGLE_GENERATIVE_AI_API_KEY / OPENAI_API_KEY) to your .env.local file.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const { messages } = await req.json();

    const result = streamText({
      model: aiConfig.model,
      system: `You are the AssetsVista IT Asset Management AI Copilot.
You assist IT administrators and employees with:
- Hardware asset tracking (serial numbers, models, warranties, status, checkins/checkouts)
- Software licenses and seat utilization
- Accessories, consumables, and components
- Equipment maintenance logs and repairs
- Employee offboarding workflows and hardware flight risk
- IT procurement, spreadsheet imports, and ITAM policies.

Answer concisely, accurately, and professionally. Use markdown formatting where helpful.`,
      messages,
    });

    return result.toTextStreamResponse();
  } catch (error) {
    console.error("AI Chat route error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Failed to process chat request.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
