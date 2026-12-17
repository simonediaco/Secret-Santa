-- 001 · Schema iniziale (PostgreSQL 16)
-- Le migrazioni si applicano da sole all'avvio, in ordine di nome, una volta sola (tabella schema_migrations).
-- Mai modificare un file già applicato: per cambiare lo schema si aggiunge 002_…sql.

-- Persone: il profilo resta negli anni, l'adesione vale per un'edizione.
CREATE TABLE members (
  id              integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name            text        NOT NULL CHECK (length(name) BETWEEN 2 AND 24),
  phone           text        NOT NULL UNIQUE CHECK (phone ~ '^[0-9]{8,15}$'),   -- con prefisso: 393331234567
  password_hash   text        NOT NULL,
  must_change     boolean     NOT NULL DEFAULT false,      -- entrato con un codice temporaneo
  session_version integer     NOT NULL DEFAULT 1,          -- +1 = chiude tutte le sessioni aperte
  created_at      timestamptz NOT NULL DEFAULT now(),
  last_login_at   timestamptz
);
-- il nome è scritto sulla pallina: unico senza distinguere maiuscole («Mike» e «mike» sono la stessa pallina)
CREATE UNIQUE INDEX members_name_unique ON members (lower(name));

CREATE TABLE editions (
  id              integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  year            integer     NOT NULL UNIQUE,
  signup_deadline timestamptz NOT NULL,
  draw_at         timestamptz NOT NULL,
  exchange_at     timestamptz NOT NULL,
  budget_options  integer[]   NOT NULL DEFAULT '{20,30,40,50}',
  budget_default  integer     NOT NULL DEFAULT 20,
  no_reciprocal   boolean     NOT NULL DEFAULT true,       -- niente A↔B quando si è più di 2
  drawn_at        timestamptz,
  draw_error      text,
  CHECK (signup_deadline <= draw_at AND draw_at < exchange_at)
);

CREATE TABLE participations (
  edition_id         integer     NOT NULL REFERENCES editions ON DELETE CASCADE,
  member_id          integer     NOT NULL REFERENCES members  ON DELETE CASCADE,
  status             text        NOT NULL DEFAULT 'in_attesa' CHECK (status IN ('in_attesa', 'confermata', 'rinuncia')),
  budget_vote        integer     CHECK (budget_vote > 0),
  hints              jsonb,                                -- {interessi[], mi_piace, per_favore_no} oppure {sorprendimi:true}
  assignment_seen_at timestamptz,
  gift_bought        boolean     NOT NULL DEFAULT false,
  gift_wrapped       boolean     NOT NULL DEFAULT false,
  joined_at          timestamptz,
  updated_at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (edition_id, member_id)
);
CREATE INDEX participations_confirmed ON participations (edition_id) WHERE status = 'confermata';

-- Coppie che non possono pescarsi a vicenda (vale nei due sensi: si salva sempre a < b).
CREATE TABLE exclusions (
  edition_id integer NOT NULL REFERENCES editions ON DELETE CASCADE,
  a          integer NOT NULL REFERENCES members  ON DELETE CASCADE,
  b          integer NOT NULL REFERENCES members  ON DELETE CASCADE,
  PRIMARY KEY (edition_id, a, b),
  CHECK (a < b)
);

-- Esito dell'estrazione. Chi è stato estratto non si può cancellare (RESTRICT): si usa il ritiro tardivo.
CREATE TABLE assignments (
  edition_id   integer NOT NULL REFERENCES editions ON DELETE CASCADE,
  giver_id     integer NOT NULL REFERENCES members  ON DELETE RESTRICT,
  recipient_id integer NOT NULL REFERENCES members  ON DELETE RESTRICT,
  changed_at   timestamptz,
  PRIMARY KEY (edition_id, giver_id),
  UNIQUE (edition_id, recipient_id),
  CHECK (giver_id <> recipient_id)                         -- nessuno regala a sé stesso, garantito anche dal DB
);

-- Registro attività: chi ha fatto cosa e quando. Mai gli abbinamenti.
-- data.nome conserva il nome anche se la persona viene poi cancellata.
CREATE TABLE events (
  id         bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at         timestamptz NOT NULL DEFAULT now(),
  type       text        NOT NULL,
  edition_id integer     REFERENCES editions ON DELETE SET NULL,
  actor_id   integer     REFERENCES members  ON DELETE SET NULL,   -- chi l'ha fatto (null = il sistema)
  subject_id integer     REFERENCES members  ON DELETE SET NULL,   -- su chi (se diverso da chi l'ha fatto)
  data       jsonb       NOT NULL DEFAULT '{}'
);
CREATE INDEX events_recent ON events (at DESC, id DESC);
CREATE INDEX events_subject ON events (subject_id, at DESC);
