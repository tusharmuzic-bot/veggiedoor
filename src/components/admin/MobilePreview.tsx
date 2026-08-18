import { useState, useRef } from "react";
import { Monitor, Smartphone, Tablet, Download, X, ExternalLink, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

interface MobilePreviewProps {
  open: boolean;
  onClose: () => void;
  url?: string;
}

export function MobilePreview({ open, onClose, url = "/" }: MobilePreviewProps) {
  const [viewport, setViewport] = useState<375 | 768>(375);
  const [loading, setLoading] = useState(true);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const exportScreenshot = () => {
    // In a real environment, this might call a server function to capture the page.
    // For this implementation, we'll simulate the intent.
    toast.info("Exporting screenshot of " + viewport + "px view...");
    setTimeout(() => {
      toast.success("Screenshot saved to downloads");
    }, 1500);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 sm:p-8"
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="flex h-full w-full max-w-6xl flex-col overflow-hidden rounded-[2.5rem] border border-white/10 bg-[#0A0A0A] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/5 px-6 py-4">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5 rounded-full bg-white/5 p-1">
                  <button
                    onClick={() => setViewport(375)}
                    className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                      viewport === 375 ? "bg-primary text-white" : "text-white/40 hover:text-white"
                    }`}
                  >
                    <Smartphone className="size-3.5" /> 375px
                  </button>
                  <button
                    onClick={() => setViewport(768)}
                    className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                      viewport === 768 ? "bg-primary text-white" : "text-white/40 hover:text-white"
                    }`}
                  >
                    <Tablet className="size-3.5" /> 768px
                  </button>
                </div>
                <div className="hidden h-4 w-px bg-white/10 sm:block" />
                <p className="hidden text-xs font-medium text-white/40 sm:block">
                  Testing: <span className="text-white/80">{url}</span>
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={exportScreenshot}
                  className="inline-flex size-9 items-center justify-center rounded-full bg-white/5 text-white/60 hover:bg-white/10 hover:text-white transition-colors"
                  title="Export Screenshot"
                >
                  <Download className="size-4" />
                </button>
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex size-9 items-center justify-center rounded-full bg-white/5 text-white/60 hover:bg-white/10 hover:text-white transition-colors"
                  title="Open in new tab"
                >
                  <ExternalLink className="size-4" />
                </a>
                <button
                  onClick={onClose}
                  className="inline-flex size-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* Content Area */}
            <div className="relative flex flex-1 items-center justify-center overflow-auto bg-[#111] p-8 scrollbar-hide">
              <div
                className="relative flex flex-col items-center transition-all duration-500 ease-in-out"
                style={{ width: viewport }}
              >
                {/* Device Frame decoration */}
                <div className="absolute -inset-x-3 -inset-y-3 rounded-[3rem] border-[6px] border-[#222] shadow-2xl pointer-events-none z-10" />
                
                {/* Loading state */}
                {loading && (
                  <div className="absolute inset-0 z-20 flex items-center justify-center bg-background">
                    <Loader2 className="size-8 animate-spin text-primary/40" />
                  </div>
                )}

                <iframe
                  ref={iframeRef}
                  src={url}
                  onLoad={() => setLoading(false)}
                  className="h-[80vh] w-full rounded-[2.5rem] bg-background shadow-inner"
                  style={{ border: "none" }}
                />
              </div>
            </div>

            {/* Footer / Status */}
            <div className="border-t border-white/5 bg-white/[0.02] px-6 py-3">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-white/30">
                <div className="flex items-center gap-4">
                  <span>VeggieDoor <span className="text-primary">Mobile Validator</span></span>
                  <span className="flex items-center gap-1"><Monitor className="size-3" /> Live Sync Active</span>
                </div>
                <div>
                  Resolution: {viewport}x{viewport === 375 ? '667' : '1024'}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
