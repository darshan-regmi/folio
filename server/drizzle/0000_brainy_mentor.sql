CREATE TYPE "public"."author_role" AS ENUM('author', 'editor', 'translator', 'illustrator');--> statement-breakpoint
CREATE TYPE "public"."edition_format" AS ENUM('hardcover', 'paperback', 'ebook', 'audiobook', 'other');--> statement-breakpoint
CREATE TYPE "public"."ownership_status" AS ENUM('none', 'owned', 'borrowed', 'wanted');--> statement-breakpoint
CREATE TYPE "public"."reading_status" AS ENUM('unread', 'want_to_read', 'reading', 'paused', 'finished', 'did_not_finish');--> statement-breakpoint
CREATE TYPE "public"."shelf_sort_mode" AS ENUM('manual', 'title', 'author', 'added', 'rating');--> statement-breakpoint
CREATE TYPE "public"."visibility" AS ENUM('private', 'unlisted', 'public');--> statement-breakpoint
CREATE TABLE "authors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"sort_name" text,
	"normalized_name" text NOT NULL,
	"bio" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "edition_external_ids" (
	"edition_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"external_id" text NOT NULL,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "edition_external_ids_provider_external_id_pk" PRIMARY KEY("provider","external_id")
);
--> statement-breakpoint
CREATE TABLE "editions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"work_id" uuid NOT NULL,
	"title" text,
	"publisher" text,
	"published_year" integer,
	"format" "edition_format" DEFAULT 'paperback' NOT NULL,
	"page_count" integer,
	"language" text,
	"isbn10" text,
	"isbn13" text,
	"cover_url" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "editions_id_work_id_key" UNIQUE("id","work_id"),
	CONSTRAINT "editions_isbn10_format" CHECK ("editions"."isbn10" is null or "editions"."isbn10" ~ '^[0-9]{9}[0-9X]$'),
	CONSTRAINT "editions_isbn13_format" CHECK ("editions"."isbn13" is null or "editions"."isbn13" ~ '^[0-9]{13}$'),
	CONSTRAINT "editions_page_count_positive" CHECK ("editions"."page_count" is null or "editions"."page_count" > 0),
	CONSTRAINT "editions_published_year_range" CHECK ("editions"."published_year" is null or ("editions"."published_year" between 1 and 3000))
);
--> statement-breakpoint
CREATE TABLE "library_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"work_id" uuid NOT NULL,
	"edition_id" uuid,
	"ownership_status" "ownership_status" DEFAULT 'none' NOT NULL,
	"reading_status" "reading_status" DEFAULT 'unread' NOT NULL,
	"progress_pages" integer,
	"progress_percent" integer,
	"rating" integer,
	"is_favorite" boolean DEFAULT false NOT NULL,
	"notes" text,
	"started_on" date,
	"finished_on" date,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "library_entries_user_work_key" UNIQUE("user_id","work_id"),
	CONSTRAINT "library_entries_id_user_id_key" UNIQUE("id","user_id"),
	CONSTRAINT "library_entries_progress_percent_range" CHECK ("library_entries"."progress_percent" is null or ("library_entries"."progress_percent" between 0 and 100)),
	CONSTRAINT "library_entries_progress_pages_positive" CHECK ("library_entries"."progress_pages" is null or "library_entries"."progress_pages" >= 0),
	CONSTRAINT "library_entries_rating_range" CHECK ("library_entries"."rating" is null or ("library_entries"."rating" between 1 and 5))
);
--> statement-breakpoint
CREATE TABLE "metadata_cache" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" text NOT NULL,
	"query_hash" text NOT NULL,
	"payload" jsonb NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "metadata_cache_provider_query_key" UNIQUE("provider","query_hash")
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auth_uid" text NOT NULL,
	"auth_provider" text DEFAULT 'password' NOT NULL,
	"username" text NOT NULL,
	"display_name" text,
	"bio" text,
	"avatar_path" text,
	"visibility" "visibility" DEFAULT 'private' NOT NULL,
	"default_shelf_visibility" "visibility" DEFAULT 'private' NOT NULL,
	"theme_id" text DEFAULT 'paper' NOT NULL,
	"appearance" text DEFAULT 'system' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_auth_uid_key" UNIQUE("auth_uid"),
	CONSTRAINT "profiles_username_key" UNIQUE("username"),
	CONSTRAINT "profiles_username_format" CHECK ("profiles"."username" ~ '^[a-z0-9_]{3,30}$'),
	CONSTRAINT "profiles_theme_id_format" CHECK ("profiles"."theme_id" in ('paper', 'midnight', 'editorial', 'botanical')),
	CONSTRAINT "profiles_appearance_format" CHECK ("profiles"."appearance" in ('system', 'light', 'dark'))
);
--> statement-breakpoint
CREATE TABLE "shelf_entries" (
	"shelf_id" uuid NOT NULL,
	"library_entry_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shelf_entries_shelf_id_library_entry_id_pk" PRIMARY KEY("shelf_id","library_entry_id")
);
--> statement-breakpoint
CREATE TABLE "shelves" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"visibility" "visibility" DEFAULT 'private' NOT NULL,
	"sort_mode" "shelf_sort_mode" DEFAULT 'manual' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"share_token" uuid DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shelves_user_slug_key" UNIQUE("user_id","slug"),
	CONSTRAINT "shelves_id_user_id_key" UNIQUE("id","user_id"),
	CONSTRAINT "shelves_slug_format" CHECK ("shelves"."slug" ~ '^[a-z0-9-]{1,60}$'),
	CONSTRAINT "shelves_name_length" CHECK (char_length("shelves"."name") between 1 and 60)
);
--> statement-breakpoint
CREATE TABLE "subjects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	CONSTRAINT "subjects_slug_key" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "work_authors" (
	"work_id" uuid NOT NULL,
	"author_id" uuid NOT NULL,
	"role" "author_role" DEFAULT 'author' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "work_authors_work_id_author_id_role_pk" PRIMARY KEY("work_id","author_id","role")
);
--> statement-breakpoint
CREATE TABLE "work_external_ids" (
	"work_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"external_id" text NOT NULL,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "work_external_ids_provider_external_id_pk" PRIMARY KEY("provider","external_id")
);
--> statement-breakpoint
CREATE TABLE "work_subjects" (
	"work_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	CONSTRAINT "work_subjects_work_id_subject_id_pk" PRIMARY KEY("work_id","subject_id")
);
--> statement-breakpoint
CREATE TABLE "works" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"subtitle" text,
	"original_title" text,
	"original_language" text,
	"first_published_year" integer,
	"description" text,
	"cover_url" text,
	"primary_author_id" uuid,
	"normalized_title" text GENERATED ALWAYS AS (lower(regexp_replace(title, '[^a-zA-Z0-9]+', '', 'g'))) STORED,
	"merged_into_work_id" uuid,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "works_first_published_year_range" CHECK ("works"."first_published_year" is null or ("works"."first_published_year" between 1 and 3000))
);
--> statement-breakpoint
ALTER TABLE "edition_external_ids" ADD CONSTRAINT "edition_external_ids_edition_id_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."editions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editions" ADD CONSTRAINT "editions_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "editions" ADD CONSTRAINT "editions_created_by_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_entries" ADD CONSTRAINT "library_entries_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_entries" ADD CONSTRAINT "library_entries_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_entries" ADD CONSTRAINT "library_entries_edition_work_fk" FOREIGN KEY ("edition_id","work_id") REFERENCES "public"."editions"("id","work_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shelf_entries" ADD CONSTRAINT "shelf_entries_shelf_fk" FOREIGN KEY ("shelf_id","user_id") REFERENCES "public"."shelves"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shelf_entries" ADD CONSTRAINT "shelf_entries_entry_fk" FOREIGN KEY ("library_entry_id","user_id") REFERENCES "public"."library_entries"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shelves" ADD CONSTRAINT "shelves_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_authors" ADD CONSTRAINT "work_authors_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_authors" ADD CONSTRAINT "work_authors_author_id_authors_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."authors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_external_ids" ADD CONSTRAINT "work_external_ids_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_subjects" ADD CONSTRAINT "work_subjects_work_id_works_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."works"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_subjects" ADD CONSTRAINT "work_subjects_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "works" ADD CONSTRAINT "works_primary_author_id_authors_id_fk" FOREIGN KEY ("primary_author_id") REFERENCES "public"."authors"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "works" ADD CONSTRAINT "works_merged_into_work_id_works_id_fk" FOREIGN KEY ("merged_into_work_id") REFERENCES "public"."works"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "works" ADD CONSTRAINT "works_created_by_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "authors_normalized_name_idx" ON "authors" USING btree ("normalized_name");--> statement-breakpoint
CREATE INDEX "authors_name_idx" ON "authors" USING btree ("name");--> statement-breakpoint
CREATE INDEX "edition_external_ids_edition_idx" ON "edition_external_ids" USING btree ("edition_id");--> statement-breakpoint
CREATE INDEX "editions_work_idx" ON "editions" USING btree ("work_id");--> statement-breakpoint
CREATE UNIQUE INDEX "editions_isbn13_key" ON "editions" USING btree ("isbn13") WHERE "editions"."isbn13" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "editions_isbn10_key" ON "editions" USING btree ("isbn10") WHERE "editions"."isbn10" is not null;--> statement-breakpoint
CREATE INDEX "library_entries_user_added_idx" ON "library_entries" USING btree ("user_id","added_at");--> statement-breakpoint
CREATE INDEX "library_entries_work_idx" ON "library_entries" USING btree ("work_id");--> statement-breakpoint
CREATE INDEX "library_entries_wishlist_idx" ON "library_entries" USING btree ("user_id") WHERE "library_entries"."ownership_status" = 'wanted';--> statement-breakpoint
CREATE INDEX "profiles_username_idx" ON "profiles" USING btree ("username");--> statement-breakpoint
CREATE INDEX "shelf_entries_entry_idx" ON "shelf_entries" USING btree ("library_entry_id");--> statement-breakpoint
CREATE INDEX "shelf_entries_user_idx" ON "shelf_entries" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "shelves_user_position_idx" ON "shelves" USING btree ("user_id","position");--> statement-breakpoint
CREATE INDEX "work_authors_author_idx" ON "work_authors" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "work_external_ids_work_idx" ON "work_external_ids" USING btree ("work_id");--> statement-breakpoint
CREATE INDEX "works_normalized_title_idx" ON "works" USING btree ("normalized_title");--> statement-breakpoint
CREATE INDEX "works_primary_author_idx" ON "works" USING btree ("primary_author_id");