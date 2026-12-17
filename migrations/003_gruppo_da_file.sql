-- 003 · Il gruppo arriva da un file: nome, abbigliamento e interessi non sono più scritti nel codice.
-- settings = {nome, abbigliamento, interessi[]}; i valori mancanti usano quelli standard dell'app.
ALTER TABLE editions ADD COLUMN settings jsonb NOT NULL DEFAULT '{}';
