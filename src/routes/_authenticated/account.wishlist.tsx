import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/account/wishlist")({
  component: () => <Navigate to="/wishlist" replace />,
});