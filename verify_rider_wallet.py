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

        await page.goto("http://localhost:8080/rider/login?source=qr")
        await page.wait_for_timeout(2000)
        
        rider_email = f"rider_{int(time.time())}@example.com"
        
        print(f"Creating rider and checking wallet: {rider_email}")
        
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
                    
                    // 3. Since we can't easily create an order as rider, let's check RBAC isolation directly
                    // Try to fetch all wallets. RLS should limit this to 1 (their own, once created) or 0.
                    const {{ data: allWallets, error: walletError }} = await supabase.from('rider_wallets').select('*');
                    
                    // Try to fetch all withdrawals. RLS should limit this.
                    const {{ data: allWithdrawals, error: withdrawalError }} = await supabase.from('rider_withdrawals').select('*');
                    
                    return {{
                        success: true,
                        userId,
                        walletCount: allWallets?.length,
                        withdrawalCount: allWithdrawals?.length,
                        walletError: walletError?.message,
                        withdrawalError: withdrawalError?.message
                    }};
                }} catch (e) {{
                    return {{ error: e.message }};
                }}
            }}
        """, rider_email)
        
        print(f"Result: {json.dumps(result, indent=2)}")
        
        if result.get('success'):
            if result.get('walletCount', 0) > 1:
                print("RBAC FAILURE: Rider can see multiple wallets!")
            else:
                print("RBAC SUCCESS: Rider wallet isolation verified.")
                
            if result.get('withdrawalCount', 0) > 0:
                 # Check if the rider has any withdrawals (should be 0 since this is a new rider)
                 print(f"Withdrawal Count: {result['withdrawalCount']}")

        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
