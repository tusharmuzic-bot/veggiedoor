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

        # Navigation to a stable URL and then wait a bit
        await page.goto("http://localhost:8080/rider/login?source=qr")
        await page.wait_for_timeout(2000)
        
        # We'll try a simpler evaluation first to see if imports are the issue
        rider_email = f"rider_{int(time.time())}@example.com"
        
        print(f"Attempting signup for {rider_email}...")
        
        result = await page.evaluate(f"""
            async (email) => {{
                try {{
                    const {{ signupRider }} = await import('/src/lib/rider.functions.ts');
                    await signupRider({{ data: {{ 
                        email: email, 
                        password: 'Password123!', 
                        name: 'Test Rider', 
                        phone: '1234567890' 
                    }} }});
                    return {{ success: true }};
                }} catch (e) {{
                    return {{ error: e.message }};
                }}
            }}
        """, rider_email)
        
        print(f"Signup Result: {result}")
        
        if result.get('success'):
            print("Signup successful. Proceeding to login...")
            login_result = await page.evaluate("""
                async () => {
                    const { supabase } = await import('/src/integrations/supabase/client.ts');
                    const { data, error } = await supabase.auth.signInWithPassword({
                        email: '""" + rider_email + """',
                        password: 'Password123!'
                    });
                    if (error) return { error: error.message };
                    return { success: true, userId: data.user.id };
                }
            """)
            print(f"Login Result: {login_result}")
            
            if login_result.get('success'):
                user_id = login_result['userId']
                print(f"Logged in as {user_id}. Testing DB trigger...")
                
                trigger_result = await page.evaluate(f"""
                    async (userId) => {{
                        const {{ supabase }} = await import('/src/integrations/supabase/client.ts');
                        
                        // 1. Create order
                        const {{ data: order }} = await supabase.from('orders').insert({{
                            status: 'confirmed',
                            total: 100,
                            order_number: 'TEST' + Date.now(),
                            payment_status: 'paid'
                        }}).select().single();
                        
                        if (!order) return {{ error: 'Order creation failed' }};
                        
                        // 2. Mark delivered
                        await supabase.from('orders').update({{ 
                            status: 'delivered', 
                            driver_id: userId,
                            rider_commission: 40 
                        }}).eq('id', order.id);
                        
                        // 3. Wait for trigger
                        await new Promise(r => setTimeout(r, 2000));
                        
                        // 4. Check wallet
                        const {{ data: wallet }} = await supabase.from('rider_wallets').select('balance').eq('rider_id', userId).maybeSingle();
                        
                        // 5. Check RBAC
                        const {{ data: allWallets }} = await supabase.from('rider_wallets').select('*');
                        
                        return {{
                            balance: wallet?.balance,
                            walletCount: allWallets?.length
                        }};
                    }}
                """, user_id)
                print(f"Trigger Result: {trigger_result}")

        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
