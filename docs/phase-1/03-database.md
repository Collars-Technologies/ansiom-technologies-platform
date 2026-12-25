# 03 · Database schema

Updated in Phase 2 to match what was built.

PostgreSQL, managed by Flyway. Hibernate only validates the schema; it never changes it.

## Conventions

- Primary keys are `bigint` identity. Enquiries also have a public reference such as `AT-2026-00042` for emails and calls.
- Every editable table has `created_at`, `updated_at` (`timestamptz`) and `version` (stops two admins overwriting each other). They are left out of the diagrams.
- **Translations.** Anything with its own page has a `_translations` table, one row per language. Short repeated items (spec rows, features, hotspots) use `_en` and `_hi` columns and fall back to English.
- Rows that belong to one parent (translations, specs, features, hotspots) have no id of their own; the parent id plus language or position identifies them.
- Publishable content has `status`: `DRAFT`, `PUBLISHED` or `ARCHIVED`.
- "Delete" archives machines and posts and soft-deletes enquiries. Permanent deletion is SUPER_ADMIN only.

## Catalogue

```mermaid
erDiagram
  divisions ||--o{ categories : contains
  divisions ||--o{ division_translations : has
  categories ||--o{ category_translations : has
  categories ||--o{ machines : groups
  machines ||--o{ machine_translations : has
  machines ||--o{ machine_specs : has
  machines ||--o{ machine_points : has
  machines ||--o{ machine_hotspots : has
  machines ||--o{ machine_media : shows
  media_assets ||--o{ machine_media : used_in
  machines ||--o{ industry_machines : serves
  industries ||--o{ industry_machines : includes
  industries ||--o{ industry_translations : has

  divisions {
    bigint id PK
    varchar code UK "ATCS ATCW ATCL"
    varchar slug UK
    int sort_order
    varchar status
  }
  categories {
    bigint id PK
    bigint division_id FK
    varchar slug UK
    boolean has_page
    int sort_order
  }
  machines {
    bigint id PK
    bigint category_id FK
    varchar slug UK
    varchar legacy_id UK "old site id"
    varchar model_code
    varchar availability "AVAILABLE COMING_SOON"
    varchar status
    boolean is_featured
    int sort_order
    numeric price_from "null unless public"
    boolean price_public
    timestamptz published_at
  }
  machine_translations {
    bigint machine_id PK
    varchar locale PK "en hi"
    varchar name
    varchar tagline
    text summary
    text description
    varchar seo_title
    varchar seo_description
    boolean is_complete
  }
  machine_specs {
    bigint machine_id PK
    varchar spec_group
    varchar label_en
    varchar label_hi
    text value_en
    text value_hi
    boolean is_highlight
    boolean needs_review "hidden from visitors"
    int sort_order PK
  }
  machine_points {
    bigint machine_id PK
    varchar kind "FEATURE APPLICATION"
    text text_en
    text text_hi
    int sort_order PK
  }
  machine_hotspots {
    bigint machine_id PK
    varchar part "SPINDLE BED GANTRY CONTROLLER"
    int sort_order PK
    numeric pos_x
    numeric pos_y
    numeric pos_z
    varchar title_en
    varchar title_hi
    text body_en
    text body_hi
  }
  media_assets {
    bigint id PK
    varchar kind "IMAGE VIDEO MODEL_3D PDF"
    varchar provider_id UK
    varchar url
    int width
    int height
    bigint bytes
    varchar checksum "warns on duplicates"
    varchar alt_en
    varchar alt_hi
    boolean rights_confirmed
  }
  machine_media {
    bigint machine_id PK
    bigint media_id FK
    varchar role "HERO GALLERY VIDEO MODEL_3D BROCHURE"
    int sort_order PK
  }
  industries {
    bigint id PK
    varchar slug UK
    varchar status
  }
  industry_machines {
    bigint industry_id PK
    bigint machine_id PK
  }
  industry_translations {
    bigint industry_id PK
    varchar locale PK
    varchar name
    text body
  }
  division_translations {
    bigint division_id PK
    varchar locale PK
    varchar name
    text body
  }
  category_translations {
    bigint category_id PK
    varchar locale PK
    varchar name
    text intro
  }
```

Machines with no `MODEL_3D` media use the illustrative model. Uploading a `.glb` replaces it, with no code change.

## Enquiries, users and security

```mermaid
erDiagram
  machines |o--o{ enquiries : about
  users |o--o{ enquiries : assigned
  enquiries ||--o{ enquiry_notes : has
  enquiries ||--o{ enquiry_status_history : logs
  enquiries ||--o{ email_outbox : sends
  users ||--o{ enquiry_notes : writes
  users ||--o{ refresh_tokens : holds
  users ||--o{ password_reset_tokens : requests
  users |o--o{ audit_logs : performs

  enquiries {
    bigint id PK
    varchar reference UK
    varchar name
    varchar phone_e164 "required"
    varchar email
    varchar city
    bigint machine_id FK
    varchar machine_label "kept if the machine goes"
    varchar material
    text message
    varchar locale
    varchar source_page
    varchar referrer
    varchar utm_source
    varchar utm_medium
    varchar utm_campaign
    varchar utm_term
    varchar utm_content
    varchar status "NEW CONTACTED QUOTED WON LOST"
    bigint assigned_to FK
    boolean is_spam
    timestamptz consent_at
    uuid idempotency_key UK
    timestamptz deleted_at
  }
  enquiry_notes {
    bigint id PK
    bigint enquiry_id FK
    bigint author_id FK
    text body
  }
  enquiry_status_history {
    bigint id PK
    bigint enquiry_id FK
    bigint changed_by FK
    varchar from_status
    varchar to_status
    timestamptz created_at
  }
  email_outbox {
    bigint id PK
    bigint enquiry_id FK
    varchar template
    varchar recipient
    varchar status "PENDING SENT FAILED"
    int attempts
    timestamptz next_attempt_at
    varchar last_error
    timestamptz sent_at
  }
  users {
    bigint id PK
    varchar email UK
    varchar password_hash "BCrypt"
    varchar full_name
    varchar role "SUPER_ADMIN SALES CONTENT"
    boolean is_active
    int failed_logins
    timestamptz locked_until
    int token_version "raised to cancel access tokens"
  }
  refresh_tokens {
    bigint id PK
    bigint user_id FK
    varchar token_hash UK
    uuid family_id "reuse revokes family"
    timestamptz expires_at
    timestamptz rotated_at
    timestamptz revoked_at
  }
  password_reset_tokens {
    bigint id PK
    bigint user_id FK
    varchar token_hash UK
    timestamptz expires_at
    timestamptz used_at
  }
  audit_logs {
    bigint id PK
    bigint user_id FK
    varchar action
    varchar entity_type
    bigint entity_id
    jsonb changes "no passwords or tokens"
    inet ip_address
    timestamptz created_at
  }
```

Emails are written to `email_outbox` in the same transaction as the enquiry and sent by a background job with retries, so a mail outage never loses a lead.

## Content

```mermaid
erDiagram
  blog_categories ||--o{ blog_posts : groups
  blog_authors |o--o{ blog_posts : writes
  blog_posts ||--o{ blog_post_translations : has
  blog_posts ||--o{ blog_post_machines : mentions
  machines ||--o{ blog_post_machines : linked
  landing_pages ||--o{ landing_page_translations : has
  landing_pages ||--o{ landing_page_machines : features
  machines ||--o{ landing_page_machines : shown_on
  machines |o--o{ faqs : about
  landing_pages |o--o{ faqs : about
  machines |o--o{ testimonials : about
  media_assets |o--o{ banners : shows

  blog_categories {
    bigint id PK
    varchar slug UK
    varchar name_en
    varchar name_hi
  }
  blog_authors {
    bigint id PK
    varchar slug UK
    varchar name
    text bio_en
    text bio_hi
  }
  blog_posts {
    bigint id PK
    varchar slug UK
    bigint category_id FK
    bigint author_id FK
    bigint cover_media_id FK
    varchar status
    timestamptz published_at
  }
  blog_post_translations {
    bigint post_id PK
    varchar locale PK
    varchar title
    text excerpt
    text body_html "sanitised"
    int reading_minutes
    varchar seo_title
    varchar seo_description
  }
  blog_post_machines {
    bigint post_id PK
    bigint machine_id PK
  }
  landing_pages {
    bigint id PK
    varchar kind "BUYER_INTENT CITY"
    varchar slug UK
    varchar city
    boolean is_indexable
    varchar status
  }
  landing_page_translations {
    bigint page_id PK
    varchar locale PK
    varchar h1
    text intro
    text body_html "sanitised"
    varchar seo_title
    varchar seo_description
  }
  landing_page_machines {
    bigint page_id PK
    bigint machine_id PK
    int sort_order
  }
  faqs {
    bigint id PK
    bigint machine_id FK
    bigint landing_page_id FK
    text question_en
    text question_hi
    text answer_en
    text answer_hi
    int sort_order
    varchar status
  }
  testimonials {
    bigint id PK
    bigint machine_id FK
    varchar customer_name
    varchar business
    varchar city
    text quote_en
    text quote_hi
    boolean is_verified "required to publish"
    text permission_note
    int sort_order
    varchar status
  }
  banners {
    bigint id PK
    bigint media_id FK
    varchar title_en
    varchar title_hi
    varchar link_url
    timestamptz starts_at
    timestamptz ends_at
    int sort_order
    varchar status
  }
```

Standalone tables:

| Table | Columns | Use |
|---|---|---|
| `site_settings` | `key` PK, `value` text, `is_public` | Phone, address, hours, social links, sales inbox |
| `redirects` | `id`, `from_path` UK, `to_path`, `http_status` | Old URLs; added automatically when a slug changes |
| `newsletter_subscribers` | `id`, `email` UK, `locale`, `confirmed_at`, `unsubscribed_at`, `consent_at` | Double opt-in; links are signed, so no token is stored |

## Rules enforced by the database

- Enquiry `phone_e164` is required and format-checked; `status` values are limited by a check constraint.
- A testimonial cannot be `PUBLISHED` unless `is_verified` is true.
- `price_public` can be true only when `price_from` is set.
- One translation per record per language. One `HERO`, one `MODEL_3D` and one `BROCHURE` per machine.

Main indexes: enquiries on (`status`, `created_at`), `assigned_to`, `phone_e164`; machines on (`status`, `category_id`, `sort_order`); posts on (`status`, `published_at`); trigram search on machine names and enquiry name and city.

## Seed data

28 of the 29 live entries: 26 published, 2 drafts (robotic arm, wood). "Automation" belongs to no division, so its old address redirects to `/machines`. Doubtful specs from the audit are stored with `needs_review = true` and never reach visitors. Blog posts, city pages and buyer-search pages are drafts; the three testimonials are unverified drafts. The first admin is created from environment variables.

The seed is generated: edit `docs/seed/generate_seed.py`, not `V4__seed.sql`. Once the database is in real use, change data in the admin panel or in a new migration.
