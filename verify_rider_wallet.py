import asyncio
import json
import os
import time
from pathlib import Path
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 1800})
        page = await context.new_page()

        # Step 1: Login as Admin to create an order
        # We assume there's an admin user we can use, or we can use the injected session if available.
        # However, for simplicity, we'll use the signupRider and then update the order status via a script.
        
        await page.goto("http://localhost:8080/rider/login?source=qr")
        await page.wait_for_timeout(2000)
        
        rider_email = f"rider_{int(time.time())}@example.com"
        
        print(f"Creating rider: {rider_email}")
        
        result = await page.evaluate(f"""
            async (email) => {{
                try {{
                    const {{ signupRider }} = await import('/src/lib/rider.functions.ts');
                    const {{ supabase }} = await import('/src/integrations/supabase/client.ts');
                    
                    // 1. Signup
                    await signupRider({{ data: {{ 
                        email: email, 
                        password: 'Password123!', 
                        name: 'Test Rider', 
                        phone: '1234567890' 
                    }} }});
                    
                    // 2. Login
                    const {{ data: authData, error: authError }} = await supabase.auth.signInWithPassword({{ 
                        email: email, 
                        password: 'Password123!' 
                    }});
                    if (authError) return {{ error: 'Login failed: ' + authError.message }};
                    
                    const userId = authData.user.id;
                    
                    // 3. We need an order. Since anonymous users can place orders (or we can mock one as admin)
                    // Let's try to use supabaseAdmin via a server function or just use the current user if RLS allows inserts.
                    // Actually, let's use the 'supabaseAdmin' indirectly by creating an order via a server function if one exists,
                    // or just check if we can insert one as a rider (unlikely).
                    
                    // Let's try to find ANY existing confirmed order first
                    const {{ data: existingOrder }} = await supabase.from('orders').select('id').eq('status', 'confirmed').limit(1).maybeSingle();
                    
                    if (!existingOrder) {{
                        return {{ error: 'No confirmed order found to test delivery. Please place an order in the storefront first.' }};
                    }}
                    
                    // 4. Update order as rider (assuming driver_id assignment and status update is allowed)
                    const {{ error: updateError }} = await supabase.from('orders').update({{ 
                        status: 'delivered', 
                        driver_id: userId,
                        rider_commission: 40 
                    }}).eq('id', existingOrder.id);
                    
                    if (updateError) return {{ error: 'Order update failed: ' + updateError.message }};
                    
                    // 5. Wait for trigger
                    await new Promise(r => setTimeout(r, 2000));
                    
                    // 6. Check wallet and RBAC
                    const {{ data: wallet }} = await supabase.from('rider_wallets').select('balance').eq('rider_id', userId).maybeSingle();
                    const {{ data: allWallets }} = await supabase.from('rider_wallets').select('*');
                    
                    // 7. Test Withdrawal
                    let withdrawalId = null;
                    if (wallet && parseFloat(wallet.balance) >= 40) {{
                        const {{ data: wData }} = await supabase.from('rider_withdrawals').insert({{
                            rider_id: userId,
                            amount: 40,
                            status: 'pending'
                        }}).select('id').single();
                        withdrawalId = wData?.id;
                    }}
                    
                    return {{
                        success: true,
                        userId,
                        balance: wallet?.balance,
                        walletCount: allWallets?.length,
                        withdrawalId
                    }};
                }} catch (e) {{
                    return {{ error: e.message }};
                }}
            }}
        """, rider_email)
        
        print(f"Result: {json.dumps(result, indent=2)}")

        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
