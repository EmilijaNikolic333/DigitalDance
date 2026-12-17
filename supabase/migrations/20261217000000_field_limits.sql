-- Field limits enforced by the database, matching lib/field-limits.ts in the app.
-- The app already stops users from going over these limits; these constraints also stop
-- anyone who writes to the API directly.
--
-- NOT VALID: the rules apply to every new insert/update, but existing rows are not checked,
-- so this runs even if some old row is too long. To check old rows as well, run the
-- VALIDATE statements at the bottom (each fails and names the constraint if a row breaks it).

-- Profiles
alter table public.profiles
  add constraint profiles_full_name_length check (char_length(full_name) <= 50) not valid,
  add constraint profiles_city_length check (char_length(city) <= 60) not valid,
  add constraint profiles_bio_length check (char_length(bio) <= 150) not valid,
  add constraint profiles_about_length check (char_length(about) <= 150) not valid,
  add constraint profiles_availability_length check (char_length(availability) <= 100) not valid,
  add constraint profiles_organization_name_length check (char_length(organization_name) <= 80) not valid,
  add constraint profiles_website_length check (char_length(website) <= 200) not valid;

-- Events
alter table public.events
  add constraint events_title_not_blank check (char_length(btrim(title)) > 0) not valid,
  add constraint events_title_length check (char_length(title) <= 80) not valid,
  add constraint events_description_length check (char_length(description) <= 1000) not valid,
  add constraint events_requirements_length check (char_length(requirements) <= 500) not valid,
  add constraint events_price_range check (price is null or (price >= 0 and price <= 1000000)) not valid;

-- Videos (the app stores the description as the title too)
alter table public.videos
  add constraint videos_title_length check (char_length(title) <= 300) not valid,
  add constraint videos_description_length check (char_length(description) <= 300) not valid;

-- Comments, messages, applications, ratings, reports
alter table public.comments
  add constraint comments_text_not_blank check (char_length(btrim(text)) > 0) not valid,
  add constraint comments_text_length check (char_length(text) <= 500) not valid;

alter table public.messages
  add constraint messages_text_not_blank check (char_length(btrim(text)) > 0) not valid,
  add constraint messages_text_length check (char_length(text) <= 1000) not valid;

alter table public.applicants
  add constraint applicants_message_length check (char_length(message) <= 500) not valid;

alter table public.event_ratings
  add constraint event_ratings_comment_length check (char_length(comment) <= 300) not valid;

alter table public.reports
  add constraint reports_reason_length check (char_length(reason) <= 300) not valid;

-- Optional: also check existing rows. Run these one by one; if one fails, the error names
-- the constraint, and that column has an old row over the limit to shorten first.
-- alter table public.profiles validate constraint profiles_full_name_length;
-- alter table public.profiles validate constraint profiles_city_length;
-- alter table public.profiles validate constraint profiles_bio_length;
-- alter table public.profiles validate constraint profiles_about_length;
-- alter table public.profiles validate constraint profiles_availability_length;
-- alter table public.profiles validate constraint profiles_organization_name_length;
-- alter table public.profiles validate constraint profiles_website_length;
-- alter table public.events validate constraint events_title_not_blank;
-- alter table public.events validate constraint events_title_length;
-- alter table public.events validate constraint events_description_length;
-- alter table public.events validate constraint events_requirements_length;
-- alter table public.events validate constraint events_price_range;
-- alter table public.videos validate constraint videos_title_length;
-- alter table public.videos validate constraint videos_description_length;
-- alter table public.comments validate constraint comments_text_not_blank;
-- alter table public.comments validate constraint comments_text_length;
-- alter table public.messages validate constraint messages_text_not_blank;
-- alter table public.messages validate constraint messages_text_length;
-- alter table public.applicants validate constraint applicants_message_length;
-- alter table public.event_ratings validate constraint event_ratings_comment_length;
-- alter table public.reports validate constraint reports_reason_length;
