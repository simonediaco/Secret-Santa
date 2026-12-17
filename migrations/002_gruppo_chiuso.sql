-- 002 · Gruppo chiuso: sei persone con account già pronti.
-- Via iscrizioni, telefoni, voto della quota e scadenze: l'estrazione parte dal bottone dell'admin.

ALTER TABLE members
  DROP COLUMN phone,
  DROP COLUMN must_change,
  ADD COLUMN is_admin boolean NOT NULL DEFAULT false,
  -- password generata, leggibile dall'admin per mandarla; diventa NULL appena la persona ne sceglie una sua
  ADD COLUMN initial_password text;

ALTER TABLE editions
  DROP COLUMN signup_deadline,
  DROP COLUMN draw_at,
  DROP COLUMN budget_options,
  DROP COLUMN budget_default,
  DROP COLUMN draw_error,
  ADD COLUMN budget_max integer NOT NULL DEFAULT 20 CHECK (budget_max > 0);

ALTER TABLE participations
  DROP COLUMN status,
  DROP COLUMN budget_vote,
  DROP COLUMN joined_at;
