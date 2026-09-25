import { DeliveryLocationSheet } from "./DeliveryLocationSheet";

export function MobileDeliveryBar() {
  return <div className="md:hidden"><DeliveryLocationSheet mobile /></div>;
}