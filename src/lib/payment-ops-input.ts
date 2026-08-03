const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validateDeliveryId(input: unknown): { id: string } {
  const id =
    typeof (input as { id?: unknown })?.id === "string" ? (input as { id: string }).id : "";
  if (!UUID_RE.test(id)) throw new Error("A valid delivery id is required");
  return { id };
}

export function validateOrderId(input: unknown): { orderId: string } {
  const orderId =
    typeof (input as { orderId?: unknown })?.orderId === "string"
      ? (input as { orderId: string }).orderId
      : "";
  if (!UUID_RE.test(orderId)) throw new Error("A valid order id is required");
  return { orderId };
}
