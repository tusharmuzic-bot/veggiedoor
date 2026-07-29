import { createFileRoute } from "@tanstack/react-router";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";
import { ProfileIdentityForm } from "@/components/veggie/ProfileIdentityForm";

export const Route = createFileRoute("/_authenticated/account/profile")({
  component: ProfilePage,
  head: () => ({
    meta: [{ title: "My profile · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
});

function ProfilePage() {
  return (
    <AccountShell title="My profile" description="Update your public identity and contact details.">
      <GlassPanel>
        <SectionHeading title="Personal information" />
        <ProfileIdentityForm />
      </GlassPanel>
    </AccountShell>
  );
}
