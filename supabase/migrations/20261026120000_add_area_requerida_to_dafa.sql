begin;

alter table eventos.solicitudes_dafa
  add column if not exists area_requerida text;

comment on column eventos.solicitudes_dafa.area_requerida is
  'Área o espacio solicitado en la solicitud DAFA.';

notify pgrst, 'reload schema';
commit;
