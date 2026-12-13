# MW General Contracting — GitHub Pages + Supabase migration

This branch prepares the content and media layer for the static-site migration. It does not replace the current Render deployment yet.

## Architecture
- GitHub Pages serves the Vite-built static frontend.
- Supabase Auth authenticates administrators.
- `public.admin_users` remains the explicit allow-list; an Auth user is not an administrator until its UUID is inserted there by the project owner.
- `public.content_documents` stores the company profile, projects, and advertisements as JSON documents.
- Supabase Storage bucket `mw-site-media` stores public-read images. Only allow-listed admins can upload, replace, or delete files.
- The public enquiry form continues to prepare a WhatsApp message. It does not silently begin storing customer data.

## Apply database migrations
Apply migrations in order in the dedicated MW Supabase project:
1. `001_create_tables.sql`
2. `002_permissions.sql`
3. `003_functions_triggers.sql`
4. `004_content_and_media.sql`

Do not apply these migrations to the separate Supabase project used by the technicians directory.

## Administrator provisioning
1. Create the owner account in Supabase Authentication.
2. Copy that account's Auth user UUID.
3. As project owner, insert that UUID and email into `public.admin_users` using the SQL editor.
4. Never expose the Supabase service-role key in browser code, GitHub Pages, or chat. The frontend uses only the project's publishable/anon key; RLS is the authorization boundary.

## Important status
This is a migration foundation, not a finished deployment. The current React admin still calls Express API routes for authentication and content changes. Those calls must be migrated to Supabase Auth, the content_documents table, and the mw-site-media bucket before GitHub Pages can replace Render. The current Render service must remain online until end-to-end checks pass.
