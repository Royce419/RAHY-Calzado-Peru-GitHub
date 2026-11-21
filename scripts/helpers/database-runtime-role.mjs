// Explicit grants: future tables remain inaccessible until an administrative migration.
export const RUNTIME_ROLE = 'rahy_web_runtime';
export const runtimePrivilegesSql = `
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
ALTER FUNCTION public.rahy_assign_order_number() SECURITY DEFINER;
ALTER FUNCTION public.rahy_assign_order_number() SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION public.rahy_audit_order() SECURITY DEFINER;
ALTER FUNCTION public.rahy_audit_order() SET search_path = pg_catalog, public, pg_temp;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM rahy_web_runtime;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM rahy_web_runtime;
GRANT USAGE ON SCHEMA public TO rahy_web_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rahy_owner_mail TO rahy_web_runtime;
GRANT SELECT, INSERT, UPDATE ON public.rahy_orders, public.rahy_team_calls TO rahy_web_runtime;
GRANT SELECT ON public.rahy_catalog_audit, public.rahy_order_audit, public.rahy_order_counter TO rahy_web_runtime;
GRANT SELECT, INSERT, UPDATE ON public.rahy_customers, public.rahy_device_sessions,
 public.rahy_inventory, public.rahy_login_attempts, public.rahy_order_tracking_archive,
 public.rahy_order_finances, public.rahy_order_cases,
 public.rahy_billing_drafts, public.rahy_quotes, public.rahy_staff, public.rahy_staff_sessions,
 public.rahy_catalog_settings, public.rahy_catalog_batches, public.rahy_catalog_products, public.rahy_complaints,
 public.rahy_payroll_rates, public.rahy_payroll_adjustments, public.rahy_payroll_deductions,
 public.rahy_service_payments TO rahy_web_runtime;
GRANT SELECT, INSERT ON public.rahy_session_resets, public.rahy_business_events, public.rahy_team_files TO rahy_web_runtime;
GRANT DELETE ON public.rahy_device_sessions, public.rahy_inventory, public.rahy_login_attempts, public.rahy_staff, public.rahy_staff_sessions TO rahy_web_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rahy_email_access_codes, public.rahy_team_push, public.rahy_owner_push, public.rahy_presence TO rahy_web_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rahy_service_renewals TO rahy_web_runtime;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO rahy_web_runtime;
REVOKE ALL ON SEQUENCE public.rahy_catalog_audit_id_seq, public.rahy_order_audit_id_seq FROM rahy_web_runtime;
`;
