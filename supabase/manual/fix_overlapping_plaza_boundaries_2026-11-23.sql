-- Corrección explícita de dos traslados históricos que registraron el mismo día
-- como fin del tramo anterior e inicio del siguiente. Las fechas del historial
-- son inclusivas: el tramo anterior debe finalizar el día previo.
--
-- Esta corrección no elimina asignaciones. Ejecutar únicamente después de
-- revisar y aprobar los IDs y valores mostrados.

begin;

update rrhh.colaborador_plaza
set fecha_fin = date '2026-07-15'
where id = 'f1e22de2-14a2-4cf4-a465-31c07c3301e8'
  and colaborador_id = '0b3e5d99-9cb3-480f-8788-6e962472710f'
  and fecha_inicio = date '2010-04-01'
  and fecha_fin = date '2026-07-16';

update rrhh.colaborador_plaza
set fecha_fin = date '2026-10-28'
where id = 'b7e5161f-825c-473c-9225-bbd476a01942'
  and colaborador_id = 'a525ac15-ae1d-42dc-90cf-8bbe494266d6'
  and fecha_inicio = date '2025-11-18'
  and fecha_fin = date '2026-10-29';

commit;
