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

        # Direct Server Side Logic Check via page.evaluate
        rider_email = f"rider_{int(time.time())}@example.com"
        rider_pass = "Password123!"
        
        print(f"Verifying rider lifecycle and wallet for: {rider_email}")
        await page.goto("http://localhost:8080/rider/login?source=qr")
        
        result = await page.evaluate(f"""
            async () => {{
                const {{ signupRider }} = await import('/src/lib/rider.functions.ts');
                const {{ supabase }} = await import('/src/integrations/supabase/client.ts');
                
                try {{
                    // 1. Signup
                    await signupRider({{ data: {{ 
                        email: '{rider_email}', 
                        password: '{rider_pass}', 
                        name: 'Test Rider', 
                        phone: '1234567890' 
                    }} }});
                    
                    // 2. Login
                    const {{ data: authData, error: authError }} = await supabase.auth.signInWithPassword({{ 
                        email: '{rider_email}', 
                        password: '{rider_pass}' 
                    }});
                    if (authError) return {{ error: 'Login failed: ' + authError.message }};
                    
                    const userId = authData.user.id;
                    
                    // 3. Mark order delivered to check wallet trigger (₹40)
                    // We'll create a new order directly to ensure it exists and we have permissions
                    const {{ data: order, error: orderError }} = await supabase.from('orders').insert({{
                        status: 'confirmed',
                        total: 100,
                        order_number: 'TEST' + Date.now(),
                        payment_status: 'paid'
                    }}).select().single();
                    
                    if (orderError) return {{ error: 'Order creation failed: ' + orderError.message }};

                    const {{ error: updateError }} = await supabase.from('orders').update({{ 
                        status: 'delivered', 
                        driver_id: userId,
                        rider_commission: 40 
                    }}).eq('id', order.id);
                    
                    if (updateError) return {{ error: 'Order update failed: ' + updateError.message }};
                    
                    // Wait for trigger
                    await new Promise(r => setTimeout(r, 2000));
                    
                    // 4. Verify wallet balance
                    const {{ data: myWallet, error: walletError }} = await supabase.from('rider_wallets').select('balance').eq('rider_id', userId).maybeSingle();
                    
                    // 5. Verify RBAC Isolation (Rider should NOT see other wallets)
                    const {{ data: allWallets }} = await supabase.from('rider_wallets').select('*');
                    
                    // 6. Request Withdrawal
                    let withdrawalResult = {{ requested: false }};
                    if (myWallet && parseFloat(myWallet.balance) >= 40) {{
                        const {{ requestWithdrawal }} = await import('/src/lib/rider.functions.ts');
                        await requestWithdrawal({{ data: {{ amount: 40 }} }});
                        withdrawalResult.requested = true;
                    }}
                    
                    const {{ data: withdrawals }} = await supabase.from('rider_withdrawals').select('*').eq('rider_id', userId);
                    withdrawalResult.status = withdrawals?.[0]?.status;
                    
                    return {{
                        userId,
                        walletCount: allWallets?.length,
                        balance: myWallet?.balance,
                        walletError: walletError?.message,
                        withdrawal: withdrawalResult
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
            elif result.get('walletCount') == 1:
                print("RBAC SUCCESS: Rider wallet isolation verified.")
                
            if result.get('balance') and float(result['balance']) == 40:
                print("TRIGGER SUCCESS: ₹40 commission added to wallet.")
            else:
                print(f"TRIGGER FAILURE: Expected balance 40, got {result.get('balance')}")
                
            if result.get('withdrawal', {}).get('requested'):
                print(f"WITHDRAWAL SUCCESS: Request created with status '{result['withdrawal']['status']}'.")
            else:
                print("WITHDRAWAL FAILURE: Request not created.")

        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
