"use client";

import React, { useState, useRef } from "react";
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
  FileText,
  Upload,
  Loader2,
  Copy,
  Check,
  PackageCheck,
  Building,
  Calendar,
  DollarSign,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface InvoiceItem {
  modelName: string;
  category: string;
  serialNumbers: string[];
  quantity: number;
  unitPrice: number;
  warrantyMonths: number;
}

interface InvoiceScanData {
  supplierName: string;
  invoiceNumber: string;
  poNumber: string;
  purchaseDate: string;
  currency: string;
  totalAmount: number;
  items: InvoiceItem[];
  notes: string;
}

export function InvoiceScannerDialog() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [data, setData] = useState<InvoiceScanData | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setImagePreview(base64);
      handleScan(base64, file.type);
    };
    reader.readAsDataURL(file);
  };

  const handleScan = async (base64: string, mimeType: string) => {
    setLoading(true);
    setData(null);
    try {
      const res = await axios.post("/api/ai/scan-invoice", {
        imageBase64: base64,
        mimeType,
      });

      if (res.data?.success && res.data.data) {
        setData(res.data.data);
        toast({
          title: "Invoice Extracted",
          description: `Extracted ${res.data.data.items?.length || 0} hardware items from invoice.`,
        });
      } else {
        throw new Error(res.data?.message || "Failed to parse invoice.");
      }
    } catch (err) {
      toast({
        title: "Scanning Error",
        description: err instanceof Error ? err.message : "Could not scan document.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCopyJson = () => {
    if (!data) return;
    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    setCopied(true);
    toast({
      title: "Extracted Data Copied",
      description: "Parsed invoice JSON copied to clipboard.",
    });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 border-purple-500/40 bg-purple-500/10 text-purple-700 dark:text-purple-300 hover:bg-purple-500/20 font-medium rounded-full shadow-sm"
        >
          <Sparkles className="h-4 w-4 text-purple-600 dark:text-purple-400" />
          <span>Scan Invoice with AI</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[640px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-tr from-purple-600 to-indigo-600 text-white">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">
                Multimodal AI Invoice &amp; PO Scanner
              </DialogTitle>
              <DialogDescription className="text-xs">
                Upload a purchase invoice, receipt, or packing slip to automatically extract hardware items and serials.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          {/* Upload Area */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="cursor-pointer border-2 border-dashed border-purple-500/30 hover:border-purple-500/60 rounded-xl p-5 text-center bg-purple-500/5 transition-colors space-y-2"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              className="hidden"
              onChange={handleFileChange}
            />
            <div className="flex justify-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-purple-500/15 text-purple-600">
                <Upload className="h-5 w-5" />
              </div>
            </div>
            <p className="font-semibold text-foreground">
              Click to upload Invoice Image / Document
            </p>
            <p className="text-[11px] text-muted-foreground">
              PNG, JPG, WebP supported &bull; Processed securely via Gemini 2.5 Flash
            </p>
          </div>

          {loading && (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-muted-foreground text-xs">
              <Loader2 className="h-7 w-7 animate-spin text-purple-600" />
              <p>Analyzing document image and extracting line items &amp; serials...</p>
            </div>
          )}

          {data && (
            <div className="space-y-3">
              {/* Invoice Meta */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="rounded-lg border bg-muted/30 p-2.5">
                  <span className="text-[10px] text-muted-foreground block">Supplier</span>
                  <strong className="text-foreground truncate block">{data.supplierName || "N/A"}</strong>
                </div>
                <div className="rounded-lg border bg-muted/30 p-2.5">
                  <span className="text-[10px] text-muted-foreground block">Invoice / PO #</span>
                  <strong className="text-foreground truncate block">{data.invoiceNumber || data.poNumber || "N/A"}</strong>
                </div>
                <div className="rounded-lg border bg-muted/30 p-2.5">
                  <span className="text-[10px] text-muted-foreground block">Date</span>
                  <strong className="text-foreground truncate block">{data.purchaseDate || "N/A"}</strong>
                </div>
                <div className="rounded-lg border bg-muted/30 p-2.5">
                  <span className="text-[10px] text-muted-foreground block">Total</span>
                  <strong className="text-emerald-600 truncate block">
                    ${data.totalAmount ? data.totalAmount.toLocaleString() : "0"} {data.currency}
                  </strong>
                </div>
              </div>

              {/* Extracted Line Items */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-xs text-foreground uppercase tracking-wider">
                    Extracted Hardware Line Items ({data.items.length})
                  </h4>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs gap-1"
                    onClick={handleCopyJson}
                  >
                    {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copied ? "Copied" : "Copy JSON"}
                  </Button>
                </div>

                <div className="space-y-2">
                  {data.items.map((item, idx) => (
                    <div key={idx} className="rounded-xl border bg-card p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-xs text-foreground">{item.modelName}</span>
                        <div className="flex items-center gap-1.5">
                          <Badge variant="outline" className="text-[10px]">{item.category}</Badge>
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[10px]">
                            Qty: {item.quantity} &bull; ${item.unitPrice}
                          </Badge>
                        </div>
                      </div>
                      {item.serialNumbers && item.serialNumbers.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          <span className="text-[10px] text-muted-foreground font-medium mr-1">Serials:</span>
                          {item.serialNumbers.map((sn, sIdx) => (
                            <Badge key={sIdx} variant="secondary" className="font-mono text-[10px] py-0 px-1.5">
                              {sn}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t">
          <Button type="button" size="sm" onClick={() => setOpen(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
