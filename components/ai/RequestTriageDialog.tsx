"use client";

import React, { useState } from "react";
import axios from "axios";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles,
  ClipboardCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  Box,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface RequestTriageData {
  complianceStatus: "COMPLIANT" | "OVERPROVISIONED" | "NEEDS_FURTHER_JUSTIFICATION" | "POLICY_VIOLATION";
  recommendedAction: "APPROVE" | "APPROVE_WITH_ALTERNATIVE" | "REJECT";
  suggestedAlternative: string;
  matchedAvailableAssetTag: string;
  rationale: string;
  confidenceScore: number;
}

interface RequestTriageProps {
  requestId: string;
  itemName: string;
  requesterName: string;
}

export function RequestTriageDialog({ requestId, itemName, requesterName }: RequestTriageProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<RequestTriageData | null>(null);
  const { toast } = useToast();

  const handleTriage = async () => {
    setLoading(true);
    try {
      const res = await axios.post("/api/ai/request-triage", { requestId });
      if (res.data?.success && res.data.data) {
        setData(res.data.data);
      } else {
        throw new Error(res.data?.message || "Failed to triage request");
      }
    } catch (err) {
      toast({
        title: "AI Triage Error",
        description: err instanceof Error ? err.message : "Could not complete request policy triage.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: RequestTriageData["complianceStatus"]) => {
    switch (status) {
      case "COMPLIANT":
        return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">Policy Compliant</Badge>;
      case "OVERPROVISIONED":
        return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">Overprovisioned</Badge>;
      case "NEEDS_FURTHER_JUSTIFICATION":
        return <Badge className="bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30">Needs Justification</Badge>;
      case "POLICY_VIOLATION":
        return <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30">Policy Violation</Badge>;
    }
  };

  const getActionBadge = (action: RequestTriageData["recommendedAction"]) => {
    switch (action) {
      case "APPROVE":
        return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">Recommend: Approve</Badge>;
      case "APPROVE_WITH_ALTERNATIVE":
        return <Badge className="bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30">Recommend: Offer Alternative</Badge>;
      case "REJECT":
        return <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30">Recommend: Reject</Badge>;
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next && !data && !loading) {
          handleTriage();
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 border-purple-500/40 bg-purple-500/10 text-purple-700 dark:text-purple-300 hover:bg-purple-500/20 text-xs font-medium"
        >
          <Sparkles className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
          <span>AI Triage</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[540px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-purple-600 to-indigo-600 text-white">
              <ClipboardCheck className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">
                AI Request Policy Triage
              </DialogTitle>
              <DialogDescription className="text-xs">
                {itemName} &bull; Requested by {requesterName}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-muted-foreground text-xs">
            <Loader2 className="h-7 w-7 animate-spin text-purple-600" />
            <p>Evaluating request against department ITAM policy and stock with Gemini...</p>
          </div>
        ) : data ? (
          <div className="space-y-4 py-2 text-xs">
            <div className="rounded-xl border bg-muted/30 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-foreground">Policy Evaluation</span>
                <div className="flex items-center gap-1.5">
                  {getStatusBadge(data.complianceStatus)}
                  {getActionBadge(data.recommendedAction)}
                </div>
              </div>

              <p className="text-muted-foreground leading-relaxed">{data.rationale}</p>
            </div>

            {data.suggestedAlternative && data.suggestedAlternative !== "None" && (
              <div className="rounded-xl border bg-blue-500/5 border-blue-500/20 p-3 space-y-1">
                <span className="font-semibold text-blue-700 dark:text-blue-300">
                  Right-Sized Alternative Recommendation:
                </span>
                <p className="text-muted-foreground">{data.suggestedAlternative}</p>
              </div>
            )}

            <div className="rounded-xl border bg-card p-3 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                <Box className="h-4 w-4 text-purple-600" />
                <span>Matched Stock Inventory:</span>
              </div>
              <p className="text-muted-foreground font-mono">
                {data.matchedAvailableAssetTag !== "None available"
                  ? `Available in stock: ${data.matchedAvailableAssetTag}`
                  : "No exact unallocated match currently in inventory stock."}
              </p>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-muted-foreground text-xs">
            Click Triage to evaluate request policy fit.
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleTriage}
            disabled={loading}
            className="gap-1.5"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-purple-600" />}
            Re-Triage
          </Button>
          <Button type="button" size="sm" onClick={() => setOpen(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
