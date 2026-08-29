import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/razorpay-credentials.server", () => ({
  getRazorpayCredentials: async () => ({ keyId: "k", keySecret: "s" }),
}));
vi.mock("@/lib/payment-audit.server", () => ({ paymentLog: (e:string,p:unknown)=>console.log("LOG",e,p) }));
let n=0;
vi.mock("@/lib/order-confirm.server", () => ({
  createRazorpayPaymentOrder: async (amt:number) => { n+=1; return { orderId:`g${n}`, amount:amt, currency:"INR", keyId:"k" }; },
}));
const rows:any[]=[];
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => { let key:any=null; const api:any={ select:()=>api, eq:(_c:string,v:string)=>{key=v;return api;}, maybeSingle: async()=>({data: rows.find(r=>r.idempotency_key===key)??null,error:null}), insert: async(row:any)=>{ console.log("INSERT", row.razorpay_order_id, rows.length); if(rows.some(r=>r.idempotency_key===row.idempotency_key)) return {error:{message:"dup"}}; rows.push(row); return {error:null}; } }; return api; } } }));
import { getOrCreateRazorpayOrder } from "@/lib/payment-idempotency.server";
it("dbg", async () => {
  await import("@/integrations/supabase/client.server");
  const r = await Promise.all([getOrCreateRazorpayOrder("A",100),getOrCreateRazorpayOrder("A",100)]);
  console.log(JSON.stringify(r), rows.length);
});
