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
  TrendingDown,
  AlertCircle,
  CheckCircle,
  Loader2,
  DollarSign,
  ShieldAlert,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Recommendation {
  licenseName: string;
  actionType: "DOWNSIZE_SEATS" | "RECLAIM_INACTIVE" | "RENEGOTIATE" | "EXPIRING_SOON" | "OPTIMAL";
  priority: "HIGH" | "MEDIUM" | "LOW";
  estimatedAnnualSavings: number;
  rationale: string;
}

interface OptimizationData {
  summary: string;
  totalPotentialAnnualSavings: number;
  overallHealthScore: number;
  recommendations: Recommendation[];
}

export function LicenseOptimizerDialog() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<OptimizationData | null>(null);
  const { toast } = useToast();

  const handleAnalyze = async () => {
    setLoading(true);
    try {
      const res = await axios.post("/api/ai/license-optimizer");
      if (res.data?.success && res.data.data) {
        setData(res.data.data);
      } else {
        throw new Error(res.data?.message || "Failed to analyze licenses");
      }
    } catch (err) {
      toast({
        title: "AI Analysis Error",
        description: err instanceof Error ? err.message : "Could not complete license optimization analysis.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getActionBadge = (type: Recommendation["actionType"]) => {
    switch (type) {
      case "DOWNSIZE_SEATS":
        return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">Downsize Seats</Badge>;
      case "RECLAIM_INACTIVE":
        return <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30">Reclaim Inactive</Badge>;
      case "EXPIRING_SOON":
        return <Badge className="bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30">Expiring Soon</Badge>;
      case "RENEGOTIATE":
        return <Badge className="bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30">Renegotiate Tier</Badge>;
      default:
        return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">Optimal</Badge>;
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
          <span>AI License Optimizer</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[620px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-purple-600 to-indigo-600 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">AI License &amp; SaaS Cost Advisor</DialogTitle>
              <DialogDescription className="text-xs">
                Auditing seat allocation efficiency, unused subscriptions, and cost reduction opportunities.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-muted-foreground text-xs">
            <Loader2 className="h-7 w-7 animate-spin text-purple-600" />
            <p>Evaluating active licenses and seat utilization with Gemini...</p>
          </div>
        ) : data ? (
          <div className="space-y-4 py-2 text-xs">
            {/* Top Metric Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border bg-muted/30 p-3.5 space-y-1">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="font-medium text-[11px]">Potential Annual Savings</span>
                  <DollarSign className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  ${data.totalPotentialAnnualSavings.toLocaleString()}
                  <span className="text-[10px] text-muted-foreground font-normal"> / year</span>
                </div>
              </div>

              <div className="rounded-xl border bg-muted/30 p-3.5 space-y-1">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="font-medium text-[11px]">License Health Score</span>
                  <CheckCircle className="h-4 w-4 text-purple-600" />
                </div>
                <div className="text-2xl font-bold text-foreground">
                  {data.overallHealthScore}
                  <span className="text-xs text-muted-foreground font-normal"> / 100</span>
                </div>
              </div>
            </div>

            {/* Executive Summary */}
            <div className="rounded-xl border bg-purple-500/5 border-purple-500/20 p-3.5 text-foreground leading-relaxed">
              <div className="flex items-center gap-1.5 font-semibold text-purple-700 dark:text-purple-300 mb-1">
                <Sparkles className="h-3.5 w-3.5" />
                Executive Assessment
              </div>
              <p className="text-muted-foreground">{data.summary}</p>
            </div>

            {/* Recommendations List */}
            <div className="space-y-2">
              <h4 className="font-semibold text-xs text-foreground uppercase tracking-wider">
                Actionable Recommendations ({data.recommendations.length})
              </h4>
              <div className="space-y-2">
                {data.recommendations.map((rec, i) => (
                  <div
                    key={i}
                    className="rounded-xl border bg-card p-3 space-y-1.5 hover:border-purple-500/30 transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-foreground text-xs">{rec.licenseName}</span>
                      <div className="flex items-center gap-1.5">
                        {getActionBadge(rec.actionType)}
                        {rec.estimatedAnnualSavings > 0 && (
                          <Badge variant="outline" className="text-emerald-700 dark:text-emerald-300 border-emerald-500/30 font-mono">
                            +${rec.estimatedAnnualSavings}/yr
                          </Badge>
                        )}
                      </div>
                    </div>
                    <p className="text-muted-foreground leading-relaxed">{rec.rationale}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-muted-foreground text-xs">
            Click Analyze to evaluate active software licenses.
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
            Re-Analyze
          </Button>
          <Button type="button" size="sm" onClick={() => setOpen(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
