import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, X, CaretRight, Sparkle } from "@phosphor-icons/react";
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
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      const getRole = async () => {
        const { data } = await supabase.from('user_roles').select('role').eq('user_id', user.id).maybeSingle();
        if (data) setUserRole(data.role);
      };
      getRole();
    }
  }, [user]);

  const [isOpen, setIsOpen] = useState(false);
  const [isSkipped, setIsSkipped] = useState(false);
  const [steps, setSteps] = useState<OnboardingStep[]>([
    { id: "profile", label: "Complete your profile", href: "/account/profile", completed: false },
    { id: "address", label: "Add delivery address", href: "/account/addresses", completed: false },
    { id: "wishlist", label: "Add items to wishlist", href: "/shop", completed: false },
    { id: "first-order", label: "Place your first order", href: "/shop", completed: false },
    { id: "ai-chat", label: "Try AI Nutrition Assistant", href: "/account/ai", completed: false },
  ]);
  const [loading, setLoading] = useState(true);

  // Load skip status from localStorage on mount
  useEffect(() => {
    const skipped = localStorage.getItem("veggiedoor:onboarding-skipped");
    if (skipped === "true") {
      setIsSkipped(true);
    } else {
      // Show for new visitors (if not skipped and not completed)
      setIsOpen(true);
    }
  }, []);

  const handleSkip = () => {
    setIsSkipped(true);
    setIsOpen(false);
    localStorage.setItem("veggiedoor:onboarding-skipped", "true");
  };

  useEffect(() => {
    if (!user) return;

    async function fetchCompletion() {
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("onboarding_status")
          .eq("id", user!.id)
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

  // CRITICAL: Block rendering on rider routes to avoid UI overlaps
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/rider')) {
    return null;
  }

  // Don't show for riders or if loading/no user/skipped
  if (loading || !user || isSkipped || userRole === 'rider') return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 w-full max-w-sm px-4 sm:px-0">
      <AnimatePresence mode="wait">
        {isOpen ? (
          <motion.div
            key="checklist"
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xl backdrop-blur-xl"
          >
            <div className="p-5">
              {completedCount === steps.length ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="py-6 text-center"
                >
                  <motion.div 
                    initial={{ rotate: -15, scale: 0 }}
                    animate={{ rotate: 0, scale: 1 }}
                    transition={{ type: "spring", damping: 10, stiffness: 100 }}
                    className="mx-auto grid size-16 place-items-center rounded-full bg-primary/10 text-primary mb-4"
                  >
                    <Sparkle weight="fill" className="size-8" />
                  </motion.div>
                  <h3 className="text-xl font-bold text-foreground">Welcome to the family!</h3>
                  <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
                    You've successfully completed your onboarding. We're thrilled to have you here!
                  </p>
                  
                  <div className="mt-6 space-y-3">
                    <div className="rounded-xl bg-muted/50 p-4 text-left">
                      <p className="text-xs font-bold uppercase tracking-wider text-primary mb-2">Next steps</p>
                      <ul className="space-y-2">
                        <li className="flex items-center gap-2 text-xs text-foreground/80">
                          <div className="size-1 rounded-full bg-primary" />
                          Browse seasonal exotic collections
                        </li>
                        <li className="flex items-center gap-2 text-xs text-foreground/80">
                          <div className="size-1 rounded-full bg-primary" />
                          Set up recurring delivery slots
                        </li>
                        <li className="flex items-center gap-2 text-xs text-foreground/80">
                          <div className="size-1 rounded-full bg-primary" />
                          Chat with our AI Nutritionist
                        </li>
                      </ul>
                    </div>

                    <Button
                      asChild
                      className="w-full h-12 rounded-xl text-sm font-bold shadow-lg shadow-primary/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
                      onClick={() => {
                        setIsOpen(false);
                        handleSkip();
                      }}
                    >
                      <Link to="/">Start Shopping Now</Link>
                    </Button>
                  </div>
                </motion.div>
              ) : (
                <>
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
                      onClick={handleSkip}
                      className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                      aria-label="Skip setup"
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
                            step.completed ? "text-muted-foreground line-through decoration-primary/50" : "text-foreground"
                          }`}>
                            {step.label}
                          </span>
                        </div>
                        {!step.completed && (
                          <CaretRight className="size-3.5 text-muted-foreground opacity-0 transition-all group-hover:opacity-100 group-hover:translate-x-0.5" />
                        )}
                      </Link>
                    ))}
                  </nav>
                </>
              )}
            </div>
            
            {completedCount < steps.length && (
              <div className="bg-muted/30 p-4 text-center">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="w-full text-xs font-medium text-muted-foreground hover:text-foreground"
                  onClick={handleSkip}
                >
                  Skip this for now
                </Button>
              </div>
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
