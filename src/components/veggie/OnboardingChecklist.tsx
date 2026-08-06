import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, X, ChevronRight, Sparkle } from "@phosphor-icons/react";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

type OnboardingStep = {
  id: string;
  label: string;
  href: string;
  completed: boolean;
};

export function OnboardingChecklist() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(true);
  const [steps, setSteps] = useState<OnboardingStep[]>([
    { id: "profile", label: "Complete your profile", href: "/account/profile", completed: false },
    { id: "address", label: "Add delivery address", href: "/account/addresses", completed: false },
    { id: "wishlist", label: "Add items to wishlist", href: "/shop", completed: false },
    { id: "first-order", label: "Place your first order", href: "/shop", completed: false },
    { id: "ai-chat", label: "Try AI Nutrition Assistant", href: "/account/ai", completed: false },
  ]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    async function fetchCompletion() {
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("onboarding_status")
          .eq("id", user?.id)
          .single();

        if (data?.onboarding_status) {
          const completedIds = data.onboarding_status as string[];
          setSteps(prev => prev.map(s => ({
            ...s,
            completed: completedIds.includes(s.id)
          })));
          
          if (completedIds.length === steps.length) {
            setIsOpen(false);
          }
        }
      } catch (err) {
        console.error("Error fetching onboarding status:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchCompletion();
  }, [user]);

  const completedCount = steps.filter(s => s.completed).length;
  const progress = (completedCount / steps.length) * 100;

  if (loading || !user || (completedCount === steps.length && !isOpen)) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 w-full max-w-sm px-4 sm:px-0">
      <AnimatePresence>
        {isOpen ? (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xl backdrop-blur-xl"
          >
            <div className="p-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Sparkle weight="fill" className="size-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Get started</h3>
                    <p className="text-xs text-muted-foreground">Finish setup to enjoy VeggieDoor</p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsOpen(false)}
                  className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="mt-6 space-y-4">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="text-muted-foreground">Your progress</span>
                  <span className="text-primary">{completedCount}/{steps.length}</span>
                </div>
                <Progress value={progress} className="h-1.5" />
              </div>

              <nav className="mt-6 space-y-1">
                {steps.map((step) => (
                  <Link
                    key={step.id}
                    to={step.href}
                    className="group flex items-center justify-between rounded-xl p-3 text-sm transition-all hover:bg-muted/50"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`grid size-6 place-items-center rounded-full border transition-colors ${
                        step.completed 
                          ? "bg-primary border-primary text-primary-foreground" 
                          : "border-border bg-background text-transparent group-hover:border-primary/50"
                      }`}>
                        <Check weight="bold" className="size-3.5" />
                      </div>
                      <span className={`font-medium transition-all ${
                        step.completed ? "text-muted-foreground line-through" : "text-foreground"
                      }`}>
                        {step.label}
                      </span>
                    </div>
                    {!step.completed && (
                      <ChevronRight className="size-3.5 text-muted-foreground opacity-0 transition-all group-hover:opacity-100 group-hover:translate-x-0.5" />
                    )}
                  </Link>
                ))}
              </nav>
            </div>
            
            <div className="bg-muted/30 p-4 text-center">
              <Button 
                variant="ghost" 
                size="sm" 
                className="w-full text-xs font-medium text-muted-foreground hover:text-foreground"
                onClick={() => setIsOpen(false)}
              >
                Continue browsing
              </Button>
            </div>
          </motion.div>
        ) : (
          completedCount < steps.length && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              whileHover={{ scale: 1.05 }}
              onClick={() => setIsOpen(true)}
              className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all"
            >
              <Sparkle weight="fill" className="size-4" />
              Complete Setup ({completedCount}/{steps.length})
            </motion.button>
          )
        )}
      </AnimatePresence>
    </div>
  );
}
