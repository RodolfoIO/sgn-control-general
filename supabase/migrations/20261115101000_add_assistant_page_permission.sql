begin;

insert into public.paginas (nombre)
values ('asistente')
on conflict (nombre) do nothing;

commit;
