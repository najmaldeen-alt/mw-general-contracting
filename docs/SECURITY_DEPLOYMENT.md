# Production security and database configuration

## Required production environment variables

- `NODE_ENV=production`
- `SESSION_SECRET`: a private random value with at least 32 bytes. Keep it stable across deploys and instances; changing it invalidates active admin sessions.
- `ADMIN_SETUP_TOKEN`: a private random value with at least 32 characters. Enter this value only in the first-admin setup screen. The endpoint is closed if this secret is missing or too short. After the first admin is created, the database prevents another initial-admin claim.
- `MW_DB_PATH`: point this to a persistent mounted volume, for example `/var/data/mw_contracting.sqlite`. The parent directory is created automatically.
- `TRUST_PROXY`: set to the number of trusted reverse-proxy hops used by the hosting provider. The default is `1`; set to `false` when the app is reached directly without a proxy.

## Database and backups

The app uses SQLite in WAL mode. The SQLite database file and its `-wal` / `-shm` companions must live on persistent storage. Do not use an ephemeral container filesystem for customer requests.

The admin backup endpoint exports site settings, requests, activity history, and idempotency keys as JSON. This is a manual export, not an automatic off-site backup. Download backups regularly and store them separately from the hosting volume. Never publish backup files or commit database files to Git.

## Initial admin setup

1. Configure `SESSION_SECRET` and `ADMIN_SETUP_TOKEN` in the hosting provider's private environment settings.
2. Deploy the app over HTTPS.
3. Open the admin setup screen and enter the `ADMIN_SETUP_TOKEN`, admin email, and a strong password.
4. Once the first admin is created, the endpoint refuses additional initial-admin claims. Remove `ADMIN_SETUP_TOKEN` from the hosting environment after setup.
5. Keep `SESSION_SECRET` unchanged for normal deployments.

Do not paste either secret into chat, source files, GitHub commits, or public issue reports.
