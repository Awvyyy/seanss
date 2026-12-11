-- "Saal 1" -> "1", the ui adds "Hall/Зал/Saal" in the right language itself
UPDATE halls SET name = regexp_replace(name, '^Saal\s+', '');
