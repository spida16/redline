-- Run in the Supabase SQL Editor after that person has created an account in the app.
-- Replace the e-mail first. The result should show one row.
insert into private.admins (user_id)
select id from auth.users where email = lower('you@example.com')
returning user_id;
