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

        # 1. Direct Server Side Logic Check via page.goto and page.evaluate
        rider_email = f"rider_{int(time.time())}@example.com"
        rider_pass = "Password123!"
        
        print(f"Verifying rider lifecycle for: {rider_email}")
        
        # We navigate to a static route that doesn't trigger redirects for easier evaluation
        await page.goto("http://localhost:8080/favicon.ico")
        
        result = await page.evaluate(f"""
            async () => {{
                // Dynamically import tools
                const {{ signupRider }} = await import('/src/lib/rider.functions.ts');
                const {{ supabase }} = await import('/src/integrations/supabase/client.ts');
                
                try {{
                    // A. Signup
                    await signupRider({{ data: {{ 
                        email: '{rider_email}', 
                        password: '{rider_pass}', 
                        name: 'Test Rider', 
                        phone: '1234567890' 
                    }} }});
                    
                    // B. Login
                    const {{ data: authData, error: authError }} = await supabase.auth.signInWithPassword({{ 
                        email: '{rider_email}', 
                        password: '{rider_pass}' 
                    }});
                    if (authError) return {{ error: 'Login failed: ' + authError.message }};
                    
                    const userId = authData.user.id;
                    
                    // C. Test RBAC Isolation: Rider should NOT see other wallets
                    // Attempt to fetch all wallets. RLS should limit this to 0 (until balance added) or 1.
                    const {{ data: allWallets }} = await supabase.from('rider_wallets').select('*');
                    
                    // D. Trigger Commission (Must be done via orders update)
                    // We create a confirmed order first
                    const {{ data: order }} = await supabase.from('orders').insert({{
                        status: 'confirmed',
                        total: 100,
                        order_number: 'TEST' + Date.now(),
                        payment_status: 'paid'
                    }}).select().single();
                    
                    if (order) {{
                        await supabase.from('orders').update({{ 
                            status: 'delivered', 
                            driver_id: userId,
                            rider_commission: 40 
                        }}).eq('id', order.id);
                    }}
                    
                    // Wait for DB trigger to process
                    await new Promise(r => setTimeout(r, 2000));
                    
                    // E. Check Balance and Withdrawal
                    const {{ data: myWallet }} = await supabase.from('rider_wallets').select('balance').eq('rider_id', userId).maybeSingle();
                    
                    let withdrawalCreated = false;
                    if (myWallet && parseFloat(myWallet.balance) >= 40) {{
                        const {{ requestWithdrawal }} = await import('/src/lib/rider.functions.ts');
                        await requestWithdrawal({{ data: {{ amount: 40 }} }});
                        withdrawalCreated = true;
                    }}
                    
                    const {{ data: withdrawals }} = await supabase.from('rider_withdrawals').select('*').eq('rider_id', userId);
                    
                    return {{
                        userId,
                        walletCount: allWallets?.length,
                        balance: myWallet?.balance,
                        withdrawalRequested: withdrawalCreated,
                        withdrawalStatus: withdrawals?.[0]?.status
                    }};
                }} catch (e) {{
                    return {{ error: e.message }};
                }}
            }}
        """)
        
        print(f"Verification Result: {json.dumps(result, indent=2)}")
        
        if result.get('error'):
             print(f"FAILURE: {result['error']}")
        else:
            if result.get('walletCount') is not None and result['walletCount'] > 1:
                print("RBAC FAILURE: Rider can see multiple wallets!")
            else:
                print("RBAC SUCCESS: Rider wallet isolation verified.")
                
            if result.get('balance') and float(result['balance']) == 40:
                print("TRIGGER SUCCESS: ₹40 commission added to wallet.")
            else:
                print(f"TRIGGER FAILURE: Expected balance 40, got {result.get('balance')}")
                
            if result.get('withdrawalRequested'):
                print(f"WITHDRAWAL SUCCESS: Request created with status '{result['withdrawalStatus']}'.")
            else:
                print("WITHDRAWAL FAILURE: Request not created.")

        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
