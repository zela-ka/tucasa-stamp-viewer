# Project rules
- Keep the React Router route tree in src/App.tsx; Summit and group SMS are protected TIMS pages sharing its single auth session and DashboardLayout.
- Use public.tims_admins and is_tims_admin() for new Summit/SMS administration; this protected membership prevents user-editable phone numbers from granting new privileges. Add administrator memberships only through trusted administrative operations.
- Register Summit participants only through register_for_summit(); its row lock enforces capacity and unique user registration atomically.
- Group SMS must authenticate and check is_tims_admin() before using a privileged client; persist and claim each delivery before contacting NextSMS to prevent concurrent duplicates.
- Keep phone normalization and carrier sender selection in supabase/functions/_shared/sms-routing.ts, tested from src/lib/summit-rules.test.ts; never infer phone delivery from provider acceptance.
