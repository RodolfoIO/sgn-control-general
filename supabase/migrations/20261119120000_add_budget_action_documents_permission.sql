-- Página independiente para consultar documentos por acción presupuestaria.
-- No se copian accesos: héroes conservan su acceso global y cada rol/área
-- se configura explícitamente desde Autorizaciones.

begin;

insert into public.paginas (nombre)
values ('documentos por acción presupuestaria')
on conflict (nombre) do nothing;

notify pgrst, 'reload schema';

commit;
