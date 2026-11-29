-- Asigna la contraseña local a los roles internos que crea la imagen
-- supabase/postgres y guarda la expiración del JWT (igual que el compose oficial).
\set pgpass `echo "$POSTGRES_PASSWORD"`
\set jwt_exp `echo "$JWT_EXP"`

ALTER USER authenticator WITH PASSWORD :'pgpass';
ALTER USER pgbouncer WITH PASSWORD :'pgpass';
ALTER USER supabase_auth_admin WITH PASSWORD :'pgpass';

ALTER DATABASE postgres SET "app.settings.jwt_exp" TO :'jwt_exp';
