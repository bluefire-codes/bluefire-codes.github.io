# Bluefire accounts

The site runs directly on GitHub Pages. Both values in `auth-config.js` are public. Leaving both empty keeps the original browser-only login. An invalid configuration does not fall back to local accounts.

## Enable Supabase Auth

1. Use a free Supabase project named Bluefire. In Authentication → Providers, enable email/password signups and email confirmation.
2. Under Authentication → URL Configuration set the Site URL to `https://bluefire-codes.github.io/` and allow that exact redirect URL for confirmation and recovery. For local testing, add the localhost URL separately.
3. Configure custom SMTP before opening registration to the public. Supabase's default email service restricts delivery to project team addresses and has low rate limits.
4. In the project's Connect dialog, copy the Project URL (without a trailing slash) and the publishable key (starts with `sb_publishable_`) into `auth-config.js`. Never put a database password, access token, secret key or service role key in this repository.
5. After deployment, sign up with a test email, open the confirmation link, then log in from a second browser. Check logout and password recovery. Under Authentication → Users verify the email and username metadata.

Supabase Auth manages credentials and email verification. The username is a display name stored in user metadata. It is neither unique nor suitable for authorization. No custom table is required. Browser-only profiles stay on the original device. Each user signs up once for a new online account.

The home page is static and empty. If private data is added, enforce access with database row level security policies based on the authenticated user ID.

## Updating the bundled SDK

The browser loads the SDK from this repository. To reproduce the bundle, run the following in a temporary directory and copy the generated file and licenses to `assets/`.

```sh
npm install --ignore-scripts @supabase/auth-js@2.121.0 esbuild@0.28.2
echo 'export { AuthClient } from "@supabase/auth-js";' > entry.js
./node_modules/.bin/esbuild entry.js --bundle --format=esm --minify --outfile=supabase-auth.js
cp node_modules/@supabase/auth-js/LICENSE supabase-auth-license.txt
cp node_modules/tslib/LICENSE.txt tslib-license.txt
```
