-- Seed delivery slots
INSERT INTO public.delivery_slots (label, start_time, end_time, capacity, sort_order)
VALUES 
('Morning Slot', '09:00:00', '12:00:00', 15, 1),
('Afternoon Slot', '13:00:00', '17:00:00', 10, 2),
('Evening Slot', '18:00:00', '21:00:00', 12, 3)
ON CONFLICT DO NOTHING;

-- Seed some riders
INSERT INTO public.rider_availability (name, status, is_online, phone)
VALUES 
('Amit Sharma', 'available', true, '+91-9876543210'),
('Rahul Gupta', 'on_delivery', true, '+91-9876543211'),
('Vikram Singh', 'offline', false, '+91-9876543212')
ON CONFLICT DO NOTHING;

-- Seed dynamic pricing rules
INSERT INTO public.dynamic_pricing_rules (name, rule_type, multiplier, flat_fee)
VALUES 
('Weekend Surge', 'surge', 1.25, 0.00),
('Base Delivery Fee', 'base_fee', 1.00, 40.00),
('Channi Himmat Premium', 'area', 1.00, 20.00)
ON CONFLICT DO NOTHING;
