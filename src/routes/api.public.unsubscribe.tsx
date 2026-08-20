import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { unsubscribeFromNewsletter } from '@/lib/newsletter.functions';

const searchSchema = z.object({
  email: z.string(),
  token: z.string(),
});

type SearchParams = z.infer<typeof searchSchema>;

export const Route = createFileRoute('/api/public/unsubscribe')({
  validateSearch: (search) => searchSchema.parse(search),
  loader: async (ctx: any) => {
    // TanStack Start v1 loader context handling
    const search = ctx.search as SearchParams;
    try {
      await unsubscribeFromNewsletter({ data: { email: search.email, token: search.token } });
      return { success: true, error: null };
    } catch (err) {
      console.error("Unsubscribe error:", err);
      return { success: false, error: err instanceof Error ? err.message : "Unknown error" };
    }
  },
  component: UnsubscribePage,
});

function UnsubscribePage() {
  const { success, error } = Route.useLoaderData();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <div className="max-w-md w-full space-y-6 text-center">
        <div className="space-y-2">
          {success ? (
            <>
              <h1 className="text-3xl font-bold">Unsubscribed Successfully</h1>
              <p className="text-muted-foreground">
                You have been removed from our newsletter. We're sorry to see you go!
              </p>
            </>
          ) : (
            <>
              <h1 className="text-3xl font-bold text-destructive">Unsubscribe Failed</h1>
              <p className="text-muted-foreground">
                We couldn't process your unsubscribe request. {error}
              </p>
            </>
          )}
        </div>
        <div className="pt-4">
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-2 text-sm font-bold text-primary-foreground transition-all hover:opacity-90"
          >
            Back to Home
          </a>
        </div>
      </div>
    </div>
  );
}
