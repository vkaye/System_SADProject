-- ================================================================
-- UPDATE REAL EMAILS sa Supabase Auth
--
-- HOW TO USE:
--   1. Supabase Dashboard → SQL Editor → New query
--   2. I-paste lahat ng SQL sa ibaba
--   3. Click "Run"
-- ================================================================

-- ADMIN → real Gmail
UPDATE auth.users
SET email = 'valdezjohnkarlnelmar@gmail.com'
WHERE email = 'admin@sehh.local';

-- INVENTORY → real Gmail
UPDATE auth.users
SET email = 'zhiekahblythe@gmail.com'
WHERE email = 'inventory@sehh.local';

-- STAFF → palitan kung may real email din
-- UPDATE auth.users
-- SET email = 'staff_real@gmail.com'
-- WHERE email = 'staff@sehh.local';

-- ================================================================
-- SAFE EMAIL LOOKUP FUNCTION
-- Returns the real email of a user given their username.
-- Callable by unauthenticated (anon) users — safe, SECURITY DEFINER.
-- ================================================================
CREATE OR REPLACE FUNCTION public.get_email_by_username(p_username TEXT)
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
    SELECT u.email
    FROM auth.users u
    JOIN public.profiles p ON p.id = u.id
    WHERE lower(trim(p.username)) = lower(trim(p_username))
      AND p.status = 'Active'
    LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_email_by_username(TEXT) TO anon;
