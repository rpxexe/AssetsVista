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
  Mail,
  Copy,
  Check,
  AlertTriangle,
  ShieldAlert,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface OffboardingAiData {
  riskLevel: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  riskScore: number;
  riskSummary: string;
  riskDrivers: string[];
  returnEmailSubject: string;
  returnEmailBody: string;
  itClearanceChecklist: string[];
  recommendedNextStep: string;
}

interface OffboardingAiBriefProps {
  personId: string;
  personName: string;
}

export function OffboardingAiBriefDialog({ personId, personName }: OffboardingAiBriefProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<OffboardingAiData | null>(null);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const handleFetchBrief = async () => {
    setLoading(true);
    try {
      const res = await axios.post("/api/ai/offboarding-brief", { personId });
      if (res.data?.success && res.data.data) {
        setData(res.data.data);
      } else {
        throw new Error(res.data?.message || "Failed to generate offboarding brief");
      }
    } catch (err) {
      toast({
        title: "AI Analysis Error",
        description: err instanceof Error ? err.message : "Could not generate offboarding brief.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCopyEmail = () => {
    if (!data) return;
    const fullEmail = `Subject: ${data.returnEmailSubject}\n\n${data.returnEmailBody}`;
    navigator.clipboard.writeText(fullEmail);
    setCopied(true);
    toast({
      title: "Return Letter Copied",
      description: "Personalized equipment return email copied to clipboard.",
    });
    setTimeout(() => setCopied(false), 2000);
  };

  const getRiskBadge = (level: OffboardingAiData["riskLevel"]) => {
    switch (level) {
      case "CRITICAL":
        return <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30">Critical Flight Risk</Badge>;
      case "HIGH":
        return <Badge className="bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30">High Flight Risk</Badge>;
      case "MEDIUM":
        return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">Moderate Exposure</Badge>;
      case "LOW":
        return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">Low Risk Clearance</Badge>;
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next && !data && !loading) {
          handleFetchBrief();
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
          <span>AI Return Letter</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[620px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-purple-600 to-indigo-600 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">
                AI Offboarding Brief &bull; {personName}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Flight risk evaluation, asset exposure auditing, and tailored return letter generation.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-muted-foreground text-xs">
            <Loader2 className="h-7 w-7 animate-spin text-purple-600" />
            <p>Auditing hardware custody and drafting return notice with Gemini...</p>
          </div>
        ) : data ? (
          <div className="space-y-4 py-2 text-xs">
            {/* Risk Assessment Box */}
            <div className="rounded-xl border bg-muted/30 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">Hardware Flight Risk</span>
                  <Badge variant="outline" className="font-mono text-[11px]">
                    Score: {data.riskScore}/100
                  </Badge>
                </div>
                {getRiskBadge(data.riskLevel)}
              </div>
              <p className="text-muted-foreground leading-relaxed">{data.riskSummary}</p>
              {data.riskDrivers.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {data.riskDrivers.map((driver, idx) => (
                    <Badge
                      key={idx}
                      variant="outline"
                      className="text-[10px] bg-background text-muted-foreground"
                    >
                      &bull; {driver}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {/* Generated Equipment Return Email */}
            <div className="rounded-xl border bg-card p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Mail className="h-4 w-4 text-purple-600" />
                  <span>Personalized Equipment Return Letter</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-xs gap-1"
                  onClick={handleCopyEmail}
                >
                  {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  {copied ? "Copied" : "Copy Email"}
                </Button>
              </div>

              <div className="rounded-lg border bg-muted/40 p-3 font-sans text-xs space-y-2 text-foreground">
                <div className="font-semibold border-b pb-1.5 text-muted-foreground text-[11px]">
                  Subject: {data.returnEmailSubject}
                </div>
                <div className="whitespace-pre-wrap leading-relaxed select-text text-muted-foreground">
                  {data.returnEmailBody}
                </div>
              </div>
            </div>

            {/* IT Clearance Checklist */}
            <div className="space-y-2">
              <h4 className="font-semibold text-xs text-foreground uppercase tracking-wider">
                IT Engineering Clearance Checklist
              </h4>
              <div className="space-y-1.5">
                {data.itClearanceChecklist.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2 rounded-lg border bg-card p-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                    <span className="text-muted-foreground leading-relaxed">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-muted-foreground text-xs">
            Click Generate to evaluate offboarding risk.
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleFetchBrief}
            disabled={loading}
            className="gap-1.5"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-purple-600" />}
            Re-Generate
          </Button>
          <Button type="button" size="sm" onClick={() => setOpen(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
