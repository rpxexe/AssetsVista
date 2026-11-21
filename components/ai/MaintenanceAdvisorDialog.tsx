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
  Wrench,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  DollarSign,
  ShieldAlert,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface MaintenanceAiData {
  verdict: "REPLACE" | "REPAIR" | "MONITOR";
  verdictTitle: string;
  lemonRisk: "HIGH" | "MEDIUM" | "LOW";
  financialRatioAssessment: string;
  rootCauseAnalysis: string;
  actionPlan: string[];
}

interface MaintenanceAdvisorProps {
  assetId?: string;
  assetTag?: string;
}

export function MaintenanceAdvisorDialog({ assetId, assetTag }: MaintenanceAdvisorProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<MaintenanceAiData | null>(null);
  const [meta, setMeta] = useState<{ totalRepairCost: number; repairCount: number } | null>(null);
  const { toast } = useToast();

  const handleAnalyze = async () => {
    setLoading(true);
    try {
      const res = await axios.post("/api/ai/maintenance-advisor", { assetId });
      if (res.data?.success && res.data.data) {
        setData(res.data.data);
        setMeta({
          totalRepairCost: res.data.totalRepairCost || 0,
          repairCount: res.data.repairCount || 0,
        });
      } else {
        throw new Error(res.data?.message || "Failed to analyze maintenance data");
      }
    } catch (err) {
      toast({
        title: "AI Analysis Error",
        description: err instanceof Error ? err.message : "Could not complete maintenance diagnosis.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getVerdictBadge = (verdict: MaintenanceAiData["verdict"]) => {
    switch (verdict) {
      case "REPLACE":
        return <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30 text-xs px-2.5 py-0.5">Decommission &amp; Replace</Badge>;
      case "REPAIR":
        return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-xs px-2.5 py-0.5">Proceed with Repair</Badge>;
      case "MONITOR":
        return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 text-xs px-2.5 py-0.5">Monitor Closely</Badge>;
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next && !data && !loading) {
          handleAnalyze();
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 border-purple-500/40 bg-purple-500/10 text-purple-700 dark:text-purple-300 hover:bg-purple-500/20 font-medium rounded-full shadow-sm"
        >
          <Sparkles className="h-4 w-4 text-purple-600 dark:text-purple-400" />
          <span>{assetTag ? `AI Advisor (${assetTag})` : "AI Repair vs Replace Advisor"}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[580px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-purple-600 to-indigo-600 text-white">
              <Wrench className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">
                AI Hardware Reliability &amp; Repair Advisor
              </DialogTitle>
              <DialogDescription className="text-xs">
                Auditing historical downtime, lemon failure patterns, and cumulative repair costs.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-muted-foreground text-xs">
            <Loader2 className="h-7 w-7 animate-spin text-purple-600" />
            <p>Diagnosing maintenance logs and failure risk with Gemini...</p>
          </div>
        ) : data ? (
          <div className="space-y-4 py-2 text-xs">
            {/* Verdict Callout Banner */}
            <div className="rounded-xl border p-4 bg-muted/40 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-sm text-foreground">{data.verdictTitle}</span>
                {getVerdictBadge(data.verdict)}
              </div>
              <p className="text-muted-foreground leading-relaxed">{data.financialRatioAssessment}</p>
              {meta && (
                <div className="flex items-center gap-4 text-[11px] text-muted-foreground pt-1 border-t">
                  <span>Total Past Repairs: <strong>{meta.repairCount}</strong></span>
                  <span>Cumulative Repair Cost: <strong>${meta.totalRepairCost.toLocaleString()}</strong></span>
                  <span>
                    Lemon Risk:{" "}
                    <strong
                      className={
                        data.lemonRisk === "HIGH"
                          ? "text-rose-600"
                          : data.lemonRisk === "MEDIUM"
                          ? "text-amber-600"
                          : "text-emerald-600"
                      }
                    >
                      {data.lemonRisk}
                    </strong>
                  </span>
                </div>
              )}
            </div>

            {/* Root Cause Analysis */}
            <div className="rounded-xl border bg-purple-500/5 border-purple-500/20 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-purple-700 dark:text-purple-300">
                <Sparkles className="h-3.5 w-3.5" />
                Root Cause &amp; Hardware Pattern Analysis
              </div>
              <p className="text-muted-foreground leading-relaxed">{data.rootCauseAnalysis}</p>
            </div>

            {/* Action Plan */}
            <div className="space-y-2">
              <h4 className="font-semibold text-xs text-foreground uppercase tracking-wider">
                Recommended Action Plan
              </h4>
              <div className="space-y-1.5">
                {data.actionPlan.map((step, idx) => (
                  <div key={idx} className="flex items-start gap-2 rounded-lg border bg-card p-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                    <span className="text-muted-foreground leading-relaxed">{step}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-muted-foreground text-xs">
            Click Analyze to evaluate repair logs.
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAnalyze}
            disabled={loading}
            className="gap-1.5"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-purple-600" />}
            Re-Diagnose
          </Button>
          <Button type="button" size="sm" onClick={() => setOpen(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
