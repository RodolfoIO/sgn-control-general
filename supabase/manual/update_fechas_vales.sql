-- Migración administrativa de vales históricos en borrador y sus fechas documentales.
-- Las celdas vacías se convierten explícitamente en NULL.
-- La transacción falla completa si algún id no existe o no está en borrador,
-- por lo que no habrá actualizaciones parciales.
--
-- Revisión: el UPDATE final debe devolver exactamente 420 filas.
BEGIN;

CREATE TEMP TABLE fechas_vales_a_actualizar (
  id uuid PRIMARY KEY,
  fecha_traslado date,
  fecha_recepcion_fisica date,
  fecha_entrega_inventario date
) ON COMMIT DROP;

INSERT INTO fechas_vales_a_actualizar (
  id,
  fecha_traslado,
  fecha_recepcion_fisica,
  fecha_entrega_inventario
)
VALUES
('00531f25-e6ed-4105-b384-cd2b7dfa68ea'::uuid, '2026-06-10'::date, null, null),
  ('010ec739-c863-42bf-8b2c-75725954c61c'::uuid, '2025-07-18'::date, null, null),
  ('01f70918-deae-4f05-b734-305cd967ab79'::uuid, '2026-04-09'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('0267a0bb-ba89-4c0b-9d33-8553b4f82243'::uuid, '2025-07-16'::date, null, null),
  ('043ccde1-ff6e-45d6-b84e-988e4fa2d430'::uuid, '2026-03-02'::date, '2026-03-17'::date, '2026-03-17'::date),
  ('0462dcb7-d276-4f3f-818f-7102304c6a6b'::uuid, '2026-07-02'::date, null, null),
  ('04787207-9679-4e66-ba8a-ebd44b80c661'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('04abe3a4-ec16-4c41-8ee6-0d9cd010bfdb'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('04b1c2d6-3692-4200-967c-24f5d31cac32'::uuid, '2025-09-18'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('0508cb10-590c-4545-8ad7-e511095db358'::uuid, '2025-10-21'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('05a7f2b9-b46e-408f-85aa-4af9d54a8241'::uuid, '2026-07-02'::date, null, null),
  ('05f441f0-a25a-4c6f-bee3-62e86a28443f'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('061a8c65-349e-4236-861b-a958a652a6ab'::uuid, '2026-03-24'::date, null, null),
  ('06e7edc6-e2e3-4096-b81e-3bb0d840a6c1'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('07b137b3-851c-4385-8468-d30594cb65c6'::uuid, '2026-06-16'::date, null, null),
  ('089a74c9-903d-42fb-807b-4481514ef1fd'::uuid, '2026-06-16'::date, null, null),
  ('0959c99a-7930-41c4-8201-c554e7813f61'::uuid, '2026-04-09'::date, null, null),
  ('09a0ef45-84b4-4b63-ac51-69b19ae8325b'::uuid, '2026-05-18'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('0a59cd40-e0a8-44db-94da-6c62fa9b2b4f'::uuid, '2025-11-20'::date, '2025-11-26'::date, '2025-11-26'::date),
  ('0b839387-75c8-4ae4-8a5f-d4577f70e07c'::uuid, '2026-07-23'::date, null, null),
  ('0d219894-8010-4d69-9dec-2b5f39296b39'::uuid, '2025-07-22'::date, null, null),
  ('0da4dc3d-366a-429b-ab72-4cd8d8d342ff'::uuid, '2026-07-23'::date, null, null),
  ('0db3c230-2aae-4e75-8c47-e4c4fea9a251'::uuid, '2025-10-29'::date, '2025-11-26'::date, '2025-11-26'::date),
  ('0dff0491-bd24-4fda-a4d7-0ad6f81e4328'::uuid, '2025-11-12'::date, null, null),
  ('0ee24826-edd7-404e-b144-b50fe22f3ff7'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('0f43c768-117d-4b62-8935-86ed1e456563'::uuid, '2025-07-22'::date, null, null),
  ('0f77d0b5-b026-46d5-a37e-23a92afcb536'::uuid, '2026-04-28'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('10a9b8ae-afcb-4ae7-9c29-e96fb9091c2d'::uuid, '2025-07-18'::date, null, null),
  ('11b80bed-f43f-4250-a976-a421d0f95b9c'::uuid, '2026-01-23'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('11efad50-4279-45ee-972d-a44e9f7b397b'::uuid, '2026-04-09'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('136b7db6-084f-496c-8a30-add0cbc11967'::uuid, '2026-03-06'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('1370536f-150d-412b-8423-cda0a70f184c'::uuid, '2026-04-09'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('140cf346-cf83-49a6-a072-e9f70fd73a10'::uuid, '2025-10-21'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('142b245d-f0d6-47ad-8d22-211ce7e76340'::uuid, '2026-03-06'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('1440359d-519c-473b-84ba-ea3b26dc7fb6'::uuid, '2025-10-29'::date, '2025-11-21'::date, '2025-11-21'::date),
  ('14f7488f-7b13-419a-8eee-f2d52a61245d'::uuid, '2026-06-16'::date, null, null),
  ('15845e2b-f628-4575-ad4c-d697b3745e18'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('16bcea93-51b6-4549-b98d-4210496bc03f'::uuid, '2025-08-28'::date, null, null),
  ('176b6ecf-438e-4b04-a943-450c3d73dbee'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('189d100f-d70e-4d3d-90ce-930f5d78a78f'::uuid, '2026-09-02'::date, null, null),
  ('1a1fde9d-4b5d-4261-a79c-c49df31f8ec4'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('1a2f8629-4d8b-4ccc-925e-76baaf733101'::uuid, '2026-04-28'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('1ac885d9-588d-4353-b2ff-0166d3f35689'::uuid, '2026-04-28'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('1b72d948-21f1-4437-a913-02e84581457b'::uuid, '2026-04-17'::date, null, null),
  ('1c72e64a-885d-4e52-8b8f-242614363359'::uuid, '2025-10-29'::date, '2026-01-20'::date, '2026-01-20'::date),
  ('1ca6ecf1-ff50-4fa5-87a6-71333ced9e0d'::uuid, '2026-06-17'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('1cc261ea-3c83-4a36-a2b6-b15869286073'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('1cd451fa-367e-4191-a454-342d7935a6a3'::uuid, '2026-09-02'::date, null, null),
  ('1d5984d2-90ea-4125-a067-7ca28cd465b0'::uuid, '2026-05-18'::date, '2026-05-28'::date, '2026-05-28'::date),
  ('1db5ac6c-18b9-4a97-be50-a6169f85a87f'::uuid, '2026-06-11'::date, null, null),
  ('1f48b79e-e4f5-4e3d-b377-a5201db1acab'::uuid, '2026-09-02'::date, null, null),
  ('1ff986b3-4384-4c1f-bcd2-a72e2ccb25eb'::uuid, '2025-07-22'::date, null, null),
  ('20912641-f334-45ef-ad62-0f7f255715b5'::uuid, '2025-07-16'::date, null, null),
  ('2172c55b-1ced-4c5e-8936-8035bca49714'::uuid, '2026-09-02'::date, null, null),
  ('2387c0a6-c355-41b5-a379-6ad46696a1b5'::uuid, '2025-07-16'::date, null, null),
  ('23b1556b-4151-49c6-b7a7-b7ddc96036da'::uuid, '2025-12-09'::date, '2026-05-04'::date, '2026-05-04'::date),
  ('24b82112-fb03-4f5c-aaa1-e53c1b032b96'::uuid, '2026-03-09'::date, null, null),
  ('24ebb28b-dece-43bf-b5bc-85fba6cc8923'::uuid, '2025-06-24'::date, '2025-06-27'::date, '2025-06-27'::date),
  ('251d33fb-87e1-438a-bec1-89ffe49ff068'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('265bdd3b-b918-4fff-956d-0299eae2ce63'::uuid, '2026-06-16'::date, null, null),
  ('2699d579-7486-4f09-8a54-085b3db17b87'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('26b84cc9-1aa7-4d94-8c48-9d4aa1be05ac'::uuid, '2025-12-12'::date, null, null),
  ('28018267-890d-496f-a3e4-47bbe276baa6'::uuid, '2026-06-10'::date, null, null),
  ('2804cd03-6bb2-40a7-bef1-df39f48516e0'::uuid, '2026-06-16'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('28773764-20a9-4915-9cd9-fd6eb4f4c88a'::uuid, '2025-11-07'::date, '2025-11-21'::date, '2025-11-21'::date),
  ('28d0631a-5ee5-4bd4-b419-fb00a054af77'::uuid, '2025-08-28'::date, null, null),
  ('29153d55-4424-437a-9df6-6df7de7c30e3'::uuid, '2026-08-13'::date, null, null),
  ('2a3c12d9-2d5e-40c1-85aa-5e62c3b9c457'::uuid, '2026-01-28'::date, '2026-02-25'::date, '2026-02-25'::date),
  ('2a6d39be-6ac2-4398-b218-b59b594c1b45'::uuid, '2025-08-19'::date, '2025-08-22'::date, '2025-08-22'::date),
  ('2ada948b-8ab2-4db2-854a-6ad3c4204d67'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('2b68a21d-c63d-4a40-aab1-49de0fec93ca'::uuid, '2026-06-16'::date, null, null),
  ('2b8d55aa-b6e7-485a-90db-f9e03d5b4920'::uuid, '2025-11-12'::date, null, null),
  ('2c80cf68-0d59-4555-b405-a93a7b39c055'::uuid, '2025-11-12'::date, null, null),
  ('2cc0d1c0-9907-4db2-b176-2196a5582a7a'::uuid, '2026-05-28'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('2d434be9-84e1-4932-9ad5-9f0c4b90813b'::uuid, '2025-12-12'::date, null, null),
  ('2e4f3a5e-6c81-4771-b42e-f83fc241c196'::uuid, '2026-06-11'::date, null, null),
  ('2e5aaee8-96b1-4e91-a3f9-54f51ba506fd'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('2ed05d98-d742-492e-8ea4-43a1fd3a4056'::uuid, '2025-12-11'::date, '2026-01-20'::date, '2026-01-20'::date),
  ('2fc55973-c3c2-426f-84c1-d77eb79ebc9c'::uuid, '2026-01-28'::date, '2026-02-25'::date, '2026-02-25'::date),
  ('30faa7a1-07da-4b59-8dd4-02a3325e76e6'::uuid, '2026-07-23'::date, null, null),
  ('3121e1c0-ca31-45ab-9a74-1423c60ec84f'::uuid, '2026-06-11'::date, null, null),
  ('3186e168-7a3b-4dc9-99e6-9883458de050'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('319530d2-9d95-4d49-a346-b32f21878d40'::uuid, '2025-08-28'::date, null, null),
  ('31fe709d-c1fc-49b2-8d56-2cf4b560fb5b'::uuid, '2025-08-28'::date, null, null),
  ('3204ea27-4913-4db5-a3a4-e56945f9cc74'::uuid, '2026-06-10'::date, null, null),
  ('32b0cf8d-f93c-4390-ab4a-9f033249bc7b'::uuid, '2026-09-02'::date, null, null),
  ('334d8302-1abb-40e6-86db-7b02533f5ab7'::uuid, '2026-05-28'::date, null, null),
  ('338e46fe-9bbd-4c9b-8223-fce1a6b63fc7'::uuid, '2026-06-18'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('33a6d63f-9d96-403a-a4fb-6256951648fc'::uuid, '2026-09-02'::date, null, null),
  ('33af3261-ee17-45df-939d-25dfe6b2581a'::uuid, '2026-09-02'::date, null, null),
  ('34524990-66f8-49f4-b52e-7620803c72d8'::uuid, '2025-11-07'::date, '2025-11-21'::date, '2025-11-21'::date),
  ('348cee1a-dd52-42bd-a1bc-4fcb890af5ad'::uuid, '2025-06-24'::date, '2025-06-26'::date, '2025-06-26'::date),
  ('349436b3-85d4-41df-8e4b-b2bb293adffe'::uuid, '2026-06-16'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('3495f44a-8bc1-4432-9fa7-e3299d51eb69'::uuid, '2025-07-22'::date, null, null),
  ('349fbf11-3c58-4bdf-bc34-f9d948fb6e84'::uuid, '2026-07-23'::date, null, null),
  ('35ebe0c4-02c5-4ac7-a5f2-19d2cf58318d'::uuid, '2026-07-23'::date, null, null),
  ('361fe574-bb6e-4fd4-9a53-a6fe586d0f16'::uuid, '2025-06-24'::date, '2025-07-07'::date, '2025-07-07'::date),
  ('365984a5-0390-467d-b4b4-6fd5cb4f7dc7'::uuid, '2026-05-15'::date, '2026-05-28'::date, '2026-05-28'::date),
  ('372bd003-93c2-4fb7-9e15-60eb8430a9d4'::uuid, '2026-09-02'::date, null, null),
  ('37e496da-4f96-42fc-875b-457651728db5'::uuid, '2026-09-02'::date, null, null),
  ('38a6f0e9-9c11-4b1d-9f07-6f46c77d8c79'::uuid, '2025-10-29'::date, '2025-11-26'::date, '2025-11-26'::date),
  ('395db96d-a1ea-4b6c-9358-6179227f7d29'::uuid, '2026-07-06'::date, null, null),
  ('39a47d01-8c8f-4a9d-b8c2-ab3771374e7b'::uuid, '2026-05-28'::date, null, null),
  ('3aacc903-cdd6-4d31-9b47-e26c2dc71930'::uuid, '2026-09-02'::date, null, null),
  ('3b58e6f0-ff32-4a84-a172-83723ba07dd4'::uuid, '2025-08-26'::date, '2025-08-26'::date, '2025-08-26'::date),
  ('3b598f2b-0a10-4505-b75a-3877599d3d46'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('3c790ce3-0174-477a-9dcf-b96e27d6319c'::uuid, '2026-06-11'::date, null, null),
  ('3d7fea7d-7f1e-4fc5-b205-d914fd947be4'::uuid, '2025-08-28'::date, null, null),
  ('3d8f0349-4b84-423e-b7a9-b04d8bc09472'::uuid, '2026-03-06'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('3dc86408-c92e-4346-b230-65faf376a7e1'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('3e227aca-e599-4ea6-b209-4c0c7e4ec91a'::uuid, '2026-06-11'::date, null, null),
  ('3f110c1a-2b9e-481a-9714-a06cd9378f49'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('403491b0-ce01-4911-b117-4952efbd845e'::uuid, '2026-04-17'::date, null, null),
  ('415d9669-3a90-4d8e-91e2-a5496bcd38a2'::uuid, '2026-09-02'::date, null, null),
  ('422ece58-5f28-4f53-9023-627c558be1b8'::uuid, '2026-04-30'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('43f0d293-a95d-4ac4-b93c-c20152305cf0'::uuid, '2026-07-23'::date, null, null),
  ('44c2335c-7314-48d1-a281-67c96418135b'::uuid, '2026-06-11'::date, null, null),
  ('456ec4ab-534a-4b10-bf8f-ba5cad2ad03e'::uuid, '2026-06-17'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('45b152c6-e3d5-45f9-b930-98fc1b47789f'::uuid, '2025-08-19'::date, '2025-08-19'::date, '2025-08-19'::date),
  ('45b6a7d7-a4dc-452a-b022-d6ea57ba95a7'::uuid, '2026-07-23'::date, null, null),
  ('4714e811-da94-423c-be8e-0d5d2882b3f5'::uuid, '2025-12-12'::date, null, null),
  ('48011b40-1bcd-4bcb-8aba-db482b768f3a'::uuid, '2025-12-12'::date, null, null),
  ('4804c9a0-188e-407e-90d3-3baf0f185984'::uuid, '2025-11-19'::date, '2026-02-25'::date, '2026-02-25'::date),
  ('48d05889-ba78-4394-ac55-97e3541095d7'::uuid, '2026-06-18'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('490f7608-097d-4b37-9cb9-b1d5e551b6f8'::uuid, '2026-09-02'::date, null, null),
  ('492a7d85-0643-4653-9701-05f8916068f0'::uuid, '2026-03-02'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('495909ab-33e6-4b0b-a8d8-4e7ec40b6f20'::uuid, '2025-08-28'::date, '2025-09-01'::date, '2025-09-01'::date),
  ('498d7ab4-74c6-4551-b843-a30b2e6858e4'::uuid, '2025-08-28'::date, null, null),
  ('4992e4bd-0f0c-4a00-af46-2b6f0049098a'::uuid, '2026-03-06'::date, '2026-03-17'::date, '2026-03-17'::date),
  ('4a9150a7-e22f-4cb7-8fde-17bf31ff41db'::uuid, '2026-07-23'::date, null, null),
  ('4ab8904a-c167-4d79-9570-93b1eb43804e'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('4b89ab2f-badd-43df-8db2-ce89b8db2434'::uuid, '2026-09-02'::date, null, null),
  ('4c06b7a0-1708-4858-a1a5-fb520f389ffc'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('4c3cfb65-97ee-4b33-a6fa-4fa8899418a0'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('4e0018fe-5df0-466a-9bf2-1356a24b31ab'::uuid, '2026-07-06'::date, null, null),
  ('4e1df9a2-56ad-4016-b49c-5dcf71e3990d'::uuid, '2025-06-24'::date, null, null),
  ('4e38eb0b-2297-41bf-83fe-2218b7d21c20'::uuid, '2026-04-09'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('4e698803-0595-4a52-8597-29ace9ea862a'::uuid, '2025-07-16'::date, '2025-07-24'::date, '2025-07-24'::date),
  ('4f87e6c4-ebcc-473c-b2f9-b520e1112935'::uuid, '2026-07-23'::date, null, null),
  ('4fc33d27-1d9e-4305-8f11-1ee0f2c42fa3'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('4fd1eeef-6afc-4400-bbfa-3f4669958287'::uuid, '2025-12-11'::date, null, null),
  ('50101310-4aa1-4cad-bfcf-1fa612456819'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('50dd6bfb-27ff-4cac-8ab1-f5123ee91de6'::uuid, '2025-12-12'::date, '2026-02-25'::date, '2026-02-25'::date),
  ('50f97e0f-8e44-47ca-a63f-7c5c5079c7b9'::uuid, '2026-03-26'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('519468fb-7bd2-4602-843c-c2134ca7e1dd'::uuid, '2026-06-10'::date, null, null),
  ('532d01d7-526e-46ed-8aac-a30585a6634b'::uuid, '2025-12-09'::date, '2026-01-20'::date, '2026-01-20'::date),
  ('533112ad-700e-4ec6-9281-32ef17d11a5a'::uuid, '2025-11-20'::date, '2025-11-26'::date, '2025-11-26'::date),
  ('549f8ab3-4f19-4b48-adeb-d485e80b740d'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('55bd0888-382f-4272-9076-74f7461c5ebd'::uuid, '2026-07-23'::date, null, null),
  ('55cc52c3-51ab-461c-a5d2-dd501d5a004d'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('57796775-cf6e-48ad-af6e-c23816526c1f'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('5915e264-bdcb-403c-add6-d51fd4b81eea'::uuid, '2026-03-09'::date, '2026-03-17'::date, '2026-03-17'::date),
  ('592e0b26-b311-415f-9692-f879fd9141ef'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('5b31937c-1765-4e96-9e17-00478d364780'::uuid, '2025-07-22'::date, null, null),
  ('5bc742ab-2532-47d8-8219-8ff8ee3b7416'::uuid, '2026-03-06'::date, '2026-03-17'::date, '2026-03-17'::date),
  ('5cdd61a6-dc43-4a01-b2dd-57f1fd8eaf91'::uuid, '2026-06-16'::date, null, null),
  ('5d1e7834-2fb1-45b7-a882-d74c6216c6cc'::uuid, '2026-04-15'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('5dbd00bf-cb02-4605-afcc-3a47adef9644'::uuid, '2026-06-10'::date, null, null),
  ('5f49caed-57cf-44af-a6bb-a7de06f1f396'::uuid, '2026-05-28'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('6037528d-7c54-4a88-aeb4-c3f14d4acd64'::uuid, '2026-06-16'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('61276830-38b4-4a6e-8ab8-a26ea2549dc7'::uuid, '2026-06-18'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('62723951-40c7-4c98-b544-d2470eb1f5d2'::uuid, '2026-06-10'::date, null, null),
  ('62a2fe83-d503-4aa4-a44a-cc6f8393b4ee'::uuid, '2025-11-07'::date, null, null),
  ('63365c42-21af-43d9-b311-fa5e984a2093'::uuid, '2026-06-17'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('641eb8a0-1676-4b90-a79c-8fb9df5df3d6'::uuid, '2026-05-18'::date, '2026-05-28'::date, '2026-05-28'::date),
  ('645606e4-2461-4a97-89e8-103944a805ae'::uuid, '2026-05-18'::date, '2026-05-28'::date, '2026-05-28'::date),
  ('645cedd6-40cc-46e0-86f6-1230aa569f5c'::uuid, '2026-07-02'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('64fff72d-4276-46e8-83da-fe545a5df55f'::uuid, '2026-01-23'::date, '2026-02-25'::date, '2026-02-25'::date),
  ('6507d26e-d2b7-463a-af28-5a97de95f379'::uuid, '2026-07-23'::date, null, null),
  ('65366ede-52c9-489c-a4d7-94f633defdb9'::uuid, '2026-03-26'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('6680ae0f-e26c-4b08-b4b0-28aecf2b23b8'::uuid, '2026-04-28'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('69653e34-f5f0-4dee-b175-730c91c3648e'::uuid, '2026-06-11'::date, null, null),
  ('6ad39fb2-7193-460d-ba11-ca5ef6bad059'::uuid, '2025-08-28'::date, null, null),
  ('6b802392-090a-4778-bb59-40d4257642b7'::uuid, '2026-04-09'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('6ebab71e-ae61-4226-87c3-9c13f2e7736a'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('704e50a6-cfbe-489d-ba04-8049a03963c6'::uuid, '2026-09-02'::date, null, null),
  ('70cbbf15-d834-46c4-9639-30c9111a9591'::uuid, '2026-04-09'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('70ee1c46-ca7c-4f95-bb64-5e1844e30d4a'::uuid, '2025-11-20'::date, '2025-11-26'::date, '2025-11-26'::date),
  ('723e47c2-c7d2-4ae6-a69e-8bd314a5ff84'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('7276257a-b0f3-4834-9f13-7eec74ea3d83'::uuid, '2026-06-16'::date, null, null),
  ('7283a17e-555b-4826-9c80-f40813bad235'::uuid, '2025-10-29'::date, '2026-01-20'::date, '2026-01-20'::date),
  ('7331fe0e-3b8f-4800-b71d-b9f1a6a53b31'::uuid, '2025-12-12'::date, null, null),
  ('734a865c-20a4-4625-8c8f-ed084319c216'::uuid, '2025-08-28'::date, null, null),
  ('736b8cae-e93a-45b7-b830-bb6080103e08'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('73b42e39-feb4-4b57-8ba1-7d226133d973'::uuid, '2025-07-15'::date, null, null),
  ('7455e156-46c6-42f5-9570-a429b7ab1097'::uuid, '2025-12-12'::date, null, null),
  ('74fb4aae-cb17-466b-9410-0d3d1b8872a7'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('753728ef-483e-4095-82c0-eaf5f189ca65'::uuid, '2025-07-16'::date, null, null),
  ('754f3a82-dc8f-4ad5-80df-36650958d8ce'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('75b1e080-722f-4164-a0fb-98d6a991fa46'::uuid, '2026-04-14'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('75fc35e0-f648-46a0-80c9-7a9435d59e90'::uuid, '2026-04-28'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('7683ae5e-b8ca-425f-bebc-2c14b40d8ee0'::uuid, '2025-08-28'::date, null, null),
  ('76c00f49-eb52-4d8d-977d-1ab4c0ae6df6'::uuid, '2026-06-11'::date, '2026-06-25'::date, '2026-06-25'::date),
  ('77a43512-9215-4278-9189-60818a3e1dd9'::uuid, '2025-12-11'::date, null, null),
  ('77bc4e9f-f7f1-407b-af93-4aee4ce37a3a'::uuid, '2026-06-16'::date, null, null),
  ('77cd6980-702a-4a20-a15e-f8230d2fc46e'::uuid, '2025-09-18'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('7862a793-69fb-4e36-87ee-3b9ba1d9d415'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('7941ef16-67d6-49c3-95f8-06047904464c'::uuid, '2026-03-06'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('79b2d672-efc2-4737-a2ca-ebf156c8efbf'::uuid, '2025-07-16'::date, null, null),
  ('79c4427b-44b5-4fa7-bdbd-b31500bfffa0'::uuid, '2025-12-11'::date, null, null),
  ('7a0ea32c-6b7f-4f96-95f9-35e392f8d015'::uuid, '2025-11-07'::date, '2025-11-26'::date, '2025-11-26'::date),
  ('7a5d9f9c-e6a6-4070-acae-6fbd2fa9ce1d'::uuid, '2026-08-12'::date, null, null),
  ('7a7f3a78-e5ae-402d-b493-485150fbc780'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('7a94a878-9a0f-40f3-8526-e7db2f51b203'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('7aaf66c6-dae9-47e3-ae38-98b28b2403cb'::uuid, '2025-08-28'::date, '2025-09-01'::date, '2025-09-01'::date),
  ('7ad02f25-0576-4632-8ab8-e6ac0e5e8ad7'::uuid, '2026-01-23'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('7aeff32b-25bf-4e26-a8d0-d8bf632b5593'::uuid, '2025-12-12'::date, null, null),
  ('7b373539-6891-48df-b8e5-22d1b8926a67'::uuid, '2025-11-26'::date, '2025-12-02'::date, '2025-12-02'::date),
  ('7bdff899-a49d-4707-91b2-fffee12e0cd7'::uuid, '2026-03-24'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('7c637f1c-fb7b-4996-bfe6-1d7607604b8a'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('7cdde116-00f0-4f6f-970f-680c15818971'::uuid, '2026-06-17'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('7d8a6371-9954-4b89-9145-c164ff67f9a4'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('7d97d7b6-2ca9-45f3-95e1-460a5ff61eed'::uuid, '2026-04-23'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('7e12ec7e-341b-4e80-9f83-c9502adc87b0'::uuid, '2025-12-12'::date, null, null),
  ('7efd4761-0a8a-4b23-9af4-3ee2be31c682'::uuid, '2025-10-29'::date, null, null),
  ('7f51f382-cfa5-4784-8ec6-f20ada5a626d'::uuid, '2025-07-16'::date, null, null),
  ('7fc8b642-4cce-4796-83a5-f5e5f771e2ce'::uuid, '2026-04-09'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('801ef8b1-1b5a-4021-a2de-8a6d281cd737'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('8092fabd-659e-49d2-8a1c-7e359bc4e9c6'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('80e1a0ad-91da-4ede-879b-a37711728d4a'::uuid, '2026-04-15'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('817e20f0-24a8-4d4e-a3c7-de9853542d71'::uuid, '2025-12-12'::date, null, null),
  ('81daca82-4a1d-40f5-b0c9-e090116e64ce'::uuid, '2026-07-06'::date, null, null),
  ('82571a11-bb0d-4af4-8846-e441baa39642'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('85085363-4368-4dc4-b6e9-9337c2c678f3'::uuid, '2026-06-17'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('85928bc8-a89c-4706-b98a-42ef33f19a3f'::uuid, '2026-07-23'::date, null, null),
  ('85b7a730-af07-47aa-b3eb-540a65d798cb'::uuid, '2025-11-07'::date, null, null),
  ('85c31238-3a20-4b6d-9fdc-2600a794a8da'::uuid, '2026-04-28'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('866027e0-9199-422e-a085-fb188b741e45'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('8849e5d5-293e-4594-8e35-5c9f242020a2'::uuid, '2025-08-28'::date, null, null),
  ('889cbbde-3d7d-485b-a321-0e318d30a3cf'::uuid, '2026-03-06'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('88ed1365-e67a-48c4-a99b-a0daf7b5a310'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('892042b5-345b-42d7-9b08-99dd20688be0'::uuid, '2026-07-06'::date, null, null),
  ('89bf2641-94ca-48e3-8456-b6d8b4a2ea61'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('89db9283-179c-4bcd-8f0a-de35131096b6'::uuid, '2026-06-11'::date, null, null),
  ('8b25924c-d169-4d59-bc03-6eccee2b636f'::uuid, '2026-04-17'::date, null, null),
  ('8b7813f9-3d51-406d-b321-ff87adeef8c8'::uuid, '2025-11-12'::date, null, null),
  ('8b8ba124-aecd-4419-ab33-f72f6cfa6c07'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('8cd46198-4a26-4587-b32e-bebe1d4bb1be'::uuid, '2026-04-09'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('8cff30d9-2b86-441c-b4a2-bbf0e2bf4ad1'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('8d24ecd2-98dd-4397-bc91-94d1284acf01'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('8e60bb8f-5816-4840-849b-4f03039dde14'::uuid, '2025-11-12'::date, null, null),
  ('8ec300f0-28bf-4aa5-9b69-f868700073f7'::uuid, '2026-03-06'::date, '2026-03-17'::date, '2026-03-17'::date),
  ('8f84ec6b-ca56-476b-ba32-66fced3b9537'::uuid, '2025-12-12'::date, '2026-02-25'::date, '2026-02-25'::date),
  ('8ff5accc-b43f-4892-bdc4-dd8dd529ab8d'::uuid, '2026-04-09'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('907b1e08-4b74-41f4-bf55-ec48b0b37d71'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('919b860f-f7e5-4f05-ab7f-8f6f41b0e01d'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('92316ae3-88ea-43e1-bc61-641777131df2'::uuid, '2026-04-14'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('92317471-389d-4e6f-a139-fe4f8285493f'::uuid, '2025-08-28'::date, null, null),
  ('925bdba0-a1cc-4ec0-8a96-f0a8be5fe199'::uuid, '2026-09-02'::date, null, null),
  ('92eb2158-543d-458c-98e1-b7e77bb355e7'::uuid, '2026-06-11'::date, null, null),
  ('93be0fa2-f917-454e-8bb0-ca2ad2a2521a'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('93e31304-19d1-46fb-ac12-69800b554b24'::uuid, '2026-07-23'::date, null, null),
  ('9403450a-c6b0-4f1d-9bac-9d117cf035cf'::uuid, '2025-07-16'::date, null, null),
  ('94202692-e26b-4b00-b72f-9b8f9d7f959a'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('94688f14-017d-48cc-b8e3-c53f1cb3d953'::uuid, '2026-06-10'::date, null, null),
  ('950d065d-584e-494a-b430-e1288d1b3346'::uuid, '2026-07-23'::date, null, null),
  ('9566c5f7-6147-41e1-9164-4da5635e9978'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('95c2cb93-96fa-40cd-9b81-b4732500abc4'::uuid, '2025-11-07'::date, null, null),
  ('9799f876-370f-42b9-8bf5-61c97edd4e2c'::uuid, '2025-10-21'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('987eaadb-645f-4a67-baf3-db5b66d289e7'::uuid, '2025-10-29'::date, null, null),
  ('988305ad-42d0-4b97-a0dd-2240b57c7792'::uuid, '2026-01-28'::date, '2026-02-25'::date, '2026-02-25'::date),
  ('9acd3948-e344-4953-87a6-da843db0c9b1'::uuid, '2025-08-28'::date, null, null),
  ('9b4dfe31-5565-4079-a2f4-765c0856be95'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('9ba69574-b3aa-44f2-800b-499107807381'::uuid, '2026-07-06'::date, null, null),
  ('9c4b9468-ea16-4584-b1b9-34b478d61900'::uuid, '2026-04-09'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('9ca65ac1-47fc-4c03-b529-87b21b82fdad'::uuid, '2025-12-12'::date, null, null),
  ('9d52ab71-fffd-438c-8d0e-809b95ae36b6'::uuid, '2025-08-28'::date, null, null),
  ('9d622fce-42f1-496c-981a-8b57a37b312f'::uuid, '2026-01-28'::date, '2026-02-25'::date, '2026-02-25'::date),
  ('9d907535-8d16-4e97-bb02-670d9ea1ddb4'::uuid, '2025-11-26'::date, '2026-01-20'::date, '2026-01-20'::date),
  ('9e51455e-a432-4561-a8bc-9cf792b4edcf'::uuid, '2025-11-07'::date, null, null),
  ('9ee5d4a8-84cf-4033-a91b-129329eda5a7'::uuid, '2026-03-06'::date, '2026-03-17'::date, '2026-03-17'::date),
  ('9f6c7bdb-f0d2-45e6-8ddf-d7b91d72fb35'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('9f8e5e4b-a61f-4e10-9722-41f72206ecde'::uuid, '2025-07-16'::date, null, null),
  ('a3130f58-e606-46f7-af7d-13d108ff044f'::uuid, '2026-04-23'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('a3b3bbfc-5dcd-489e-986a-48d171032600'::uuid, '2026-04-09'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('a3bc12d9-7ad2-457b-a3aa-773786866430'::uuid, '2026-09-02'::date, null, null),
  ('a423c971-b3a2-4d5b-a766-85150605390f'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('a447e514-28ad-4ac0-b4be-e72448a6b20f'::uuid, '2026-06-11'::date, null, null),
  ('a451a4f0-1ef5-486f-9d3b-7752c76c7c3d'::uuid, '2025-08-28'::date, null, null),
  ('a4da72f7-e3f8-4238-8097-03a7a44815b5'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('a5ecb6e5-e7b2-4c06-86a9-3a03f5cf0c6e'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('a6027b74-980c-4cfa-a1ff-7a5300351386'::uuid, '2026-09-02'::date, null, null),
  ('a631a2f4-828d-4e87-8f5d-4f8be8dac6e6'::uuid, '2026-06-11'::date, null, null),
  ('a6ec4d97-719e-4817-be52-417c70923dcc'::uuid, '2026-04-15'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('a751fa82-007f-4161-bd50-c4a9ada50a2b'::uuid, '2026-01-23'::date, '2026-01-28'::date, '2026-01-28'::date),
  ('a8ae983e-dde0-474c-8de0-c6f9b15b7df7'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('a97e10b5-6ef9-473c-8d6e-babe1442ba36'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('aab8c36d-9ba4-48c6-a7c7-3439fd47f70b'::uuid, '2025-12-12'::date, '2026-02-25'::date, '2026-02-25'::date),
  ('ab9657fa-d6dc-453b-b026-a2e9349b6299'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('ac10f68f-09fe-4e3c-8fbb-7ee4d853263f'::uuid, '2026-07-02'::date, null, null),
  ('ac3c892d-2dd3-45a4-a30d-b3ea8722b0dd'::uuid, '2025-10-29'::date, null, null),
  ('ac4d4db4-ce96-4ca9-92e7-98d0f0890069'::uuid, '2025-06-24'::date, '2025-07-01'::date, '2025-07-01'::date),
  ('ac7570f7-38c9-4493-86ea-7e61ec9d3a78'::uuid, '2026-06-16'::date, null, null),
  ('ae09e323-888b-49d2-b339-e9c0686fe928'::uuid, '2026-09-02'::date, null, null),
  ('aec82c86-acdf-43ca-a79e-9b3ffcbff2cd'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('aed0dc2a-4172-40c1-8e70-795701f4af97'::uuid, '2025-08-28'::date, null, null),
  ('b0e70c49-71bc-4e06-b785-485c1ed3e654'::uuid, '2026-03-26'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('b17a80fb-5039-4dcd-bcff-0203420c59ac'::uuid, '2025-12-09'::date, '2026-01-20'::date, '2026-01-20'::date),
  ('b1c2d5a2-8ec9-42e2-9a13-5ff973506e2f'::uuid, '2025-07-18'::date, '2025-08-08'::date, '2025-08-08'::date),
  ('b2048172-694f-4c41-8801-a65a2727094d'::uuid, '2026-04-28'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('b2b2e7e9-386b-40c6-9316-2c5009c6f9ab'::uuid, '2026-03-06'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('b2cdbf7c-6626-41cc-97f8-06d51b8f677d'::uuid, '2025-12-11'::date, null, null),
  ('b397f0e4-9c30-45d3-8722-57c648d53fa7'::uuid, '2025-12-12'::date, null, null),
  ('b3b29240-8134-4ea3-84f7-7fba4eabcba6'::uuid, '2025-12-12'::date, null, null),
  ('b45894f8-3b86-48cf-9bd0-95177121ef9b'::uuid, '2026-09-02'::date, null, null),
  ('b549b59d-c071-4940-85c4-b3e1ebfc3e60'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('b6504ca9-397f-4969-8a4a-8b99c5db97e4'::uuid, '2026-01-26'::date, '2026-01-28'::date, '2026-01-28'::date),
  ('b891b9da-5316-4931-adf0-9cd943d40a64'::uuid, '2026-01-22'::date, '2026-01-28'::date, '2026-01-28'::date),
  ('b9035b24-9dea-40d2-8bd6-5edc1d8b90d2'::uuid, '2025-11-12'::date, null, null),
  ('b9097102-3968-49b3-b4db-f41e2b700092'::uuid, '2025-10-21'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('b9873720-1ed1-4e89-bb8f-c53a39c230f8'::uuid, '2026-06-10'::date, null, null),
  ('b9d28270-2d62-4b7a-8e24-53a725a1db86'::uuid, '2025-12-11'::date, null, null),
  ('b9f17e7c-2921-4ba1-89b6-24870911fb71'::uuid, '2025-12-12'::date, '2026-02-25'::date, '2026-02-25'::date),
  ('baa41f41-39ad-4b57-8318-c3a58f6ead47'::uuid, '2025-06-25'::date, null, null),
  ('baecf9c3-cddd-4d8c-9b39-8a9f4fd6f84b'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('bb1389c6-70a3-48d3-a1ff-5175fdb3cbed'::uuid, '2025-12-03'::date, '2026-02-25'::date, '2026-02-25'::date),
  ('bb3dacd0-da6b-45a3-8a44-d9d747dccc95'::uuid, '2026-06-10'::date, null, null),
  ('bb562265-5ed4-42af-8c8d-dcbfe0e783b1'::uuid, '2026-09-02'::date, null, null),
  ('bbec7a26-6a4b-4524-8c1e-040466b77227'::uuid, '2026-03-26'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('bde53bca-06c7-49bb-b9c6-cc19a963962f'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('bf178d2b-598a-40fa-8e95-439ce45f75fb'::uuid, '2025-12-11'::date, '2026-02-25'::date, '2026-02-25'::date),
  ('bfd3100a-f96a-4870-ab17-5401d1332174'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('c0b641ee-5525-49c9-948d-db2b56e94b98'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('c0d446af-15f5-4392-af32-6e8ddb727b0e'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('c250c1fd-19bd-4438-a0bf-27716d0b1f68'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('c6650396-1d99-4aeb-bc49-f4514df2be68'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('c6cc1d60-fefe-4de6-8218-620d9ecf97d0'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('c6d0351f-e0ea-4829-8079-f83383a0bab7'::uuid, '2025-12-12'::date, null, null),
  ('c6fd310d-dcdf-4f54-95e2-7307e25fe72a'::uuid, '2025-10-29'::date, null, null),
  ('c7632546-c305-4898-97b4-96631b7828b1'::uuid, '2025-12-12'::date, '2026-02-25'::date, '2026-02-25'::date),
  ('c7ed0127-e8fc-47e2-9d05-b5404cc47f16'::uuid, '2025-11-12'::date, '2025-11-26'::date, '2025-11-26'::date),
  ('c87e1bb7-97ed-4d1a-80ea-4b44b1c190c2'::uuid, '2025-07-16'::date, '2025-07-24'::date, '2025-07-24'::date),
  ('c8cb51ed-05aa-42fb-a39f-fd6309825eb2'::uuid, '2026-09-02'::date, null, null),
  ('c914b0eb-5c14-481f-a51e-30a26f8a9d76'::uuid, '2025-07-16'::date, null, null),
  ('c920c4eb-cad4-4af9-8e82-9e7ce90c56c2'::uuid, '2025-12-12'::date, null, null),
  ('c974d69d-d13f-40a1-ab93-7234c8bf8553'::uuid, '2025-12-11'::date, null, null),
  ('c97fbc12-32cf-40bb-a69f-560c3e5deaa0'::uuid, '2026-07-21'::date, null, null),
  ('c9d0e2bf-a342-4e2f-bb9f-d06e410ed6e5'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('ca5f0243-4f8e-4abe-9373-2921e22d9628'::uuid, '2026-06-16'::date, null, null),
  ('cbe179f7-592a-477f-a625-0963b1cb9ac0'::uuid, '2025-08-28'::date, null, null),
  ('cc9df443-7283-4f2c-b9df-bdb2d47f31c9'::uuid, '2025-10-29'::date, '2025-11-26'::date, '2025-11-26'::date),
  ('cd1798e9-3760-4db9-a02b-118d46acedcd'::uuid, '2026-03-24'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('cd32418b-41bd-4877-80ce-2fcf3117d5e3'::uuid, '2026-09-02'::date, null, null),
  ('cd5a5391-1ed8-4962-a999-2e83090cdc42'::uuid, '2026-09-02'::date, null, null),
  ('cde84a41-81dd-41b5-8643-c5c20e8b0ebb'::uuid, '2026-05-05'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('cf379db1-112e-4dd4-ac12-64083921bb49'::uuid, '2026-03-26'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('d0621f55-99b7-4048-8bbf-f4290bf370ad'::uuid, '2025-07-16'::date, null, null),
  ('d10d33ad-a68c-45eb-b9df-2f14899a7564'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('d11a860f-dd1d-42f8-9338-3ef54c6e70d8'::uuid, '2026-05-18'::date, null, null),
  ('d13ecfa9-080d-4dda-837b-35c7ccd8cccb'::uuid, '2025-07-16'::date, '2025-07-29'::date, '2025-07-29'::date),
  ('d1f4aa41-1946-4bf8-8c7f-17647c88bb4a'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('d218a993-be47-4a3f-96b0-604a13d5570d'::uuid, '2026-04-09'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('d385f757-517e-4d75-8106-4e7b8b037580'::uuid, '2025-11-20'::date, null, null),
  ('d43209b3-f514-48fe-b1e9-8b780d131e40'::uuid, '2025-11-26'::date, '2026-03-17'::date, '2026-03-17'::date),
  ('d77874d9-4499-4877-9376-df7fabac82ef'::uuid, '2025-07-16'::date, '2025-07-29'::date, '2025-07-29'::date),
  ('d83208f9-f70c-4fb0-847f-92b670d08eb9'::uuid, '2026-06-11'::date, null, null),
  ('d847e781-44b0-4c85-a1f2-f7f7a42f7da6'::uuid, '2026-03-24'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('d84d6bd0-d9bb-4bf0-8123-c8515d1e3eb4'::uuid, '2025-10-29'::date, '2025-11-21'::date, '2025-11-21'::date),
  ('d8e32f47-ba15-4241-8826-be8e6b93cc82'::uuid, '2026-09-02'::date, null, null),
  ('d8f24f22-8517-467f-8f76-c6516d85a29e'::uuid, '2025-10-21'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('d91c932f-34fe-4938-ab7d-2ec3bcf8016a'::uuid, '2025-08-28'::date, null, null),
  ('da3db63c-ac91-467d-85fb-1834cb781902'::uuid, '2026-04-22'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('dadce469-97ab-435c-beb8-9835953aff8c'::uuid, '2026-06-11'::date, null, null),
  ('dafdb226-ad2b-41df-aae4-26aee706bbad'::uuid, '2026-07-09'::date, null, null),
  ('dcfcb3f1-32b8-4298-8668-56e2a5891198'::uuid, '2026-01-22'::date, '2026-01-23'::date, '2026-01-23'::date),
  ('de9df040-9066-46f7-aed3-763cf9ccb825'::uuid, '2026-01-23'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('dfd62efe-2e1f-4302-b1a5-460c888e1c21'::uuid, '2025-12-12'::date, null, null),
  ('dfeceb04-00cd-4f7c-b6ef-7e7013ad6cc4'::uuid, '2026-07-06'::date, null, null),
  ('e0bbbe8c-6efa-43af-b177-e34570f5b17e'::uuid, '2026-07-23'::date, null, null),
  ('e123423e-1017-4654-a66e-b13aaeb19d62'::uuid, '2026-09-02'::date, null, null),
  ('e125ceae-caec-45eb-aeaa-8c3309009a05'::uuid, '2025-11-12'::date, null, null),
  ('e2165e41-82c0-40e1-81dd-d522f1ec2a64'::uuid, '2026-09-02'::date, null, null),
  ('e2918082-f30c-440d-ac8c-ccd4e17b34e1'::uuid, '2026-06-17'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('e3301362-7625-403e-96d8-858b8eca6b07'::uuid, '2026-07-23'::date, null, null),
  ('e3624b70-3a35-4324-babb-66fa74bb3fd8'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('e399e3ca-c1ca-458f-8343-63ae3169dc70'::uuid, '2026-04-14'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('e3de5355-a232-4219-af56-93782fdf6045'::uuid, '2025-12-11'::date, '2026-01-20'::date, '2026-01-20'::date),
  ('e48235a6-bce1-47f1-8fc4-6fc048b2bba2'::uuid, '2026-04-09'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('e4914aa9-2081-4c78-aae8-ba2eb53a22ee'::uuid, '2025-12-12'::date, '2026-02-25'::date, '2026-02-25'::date),
  ('e5044346-f162-48cc-be3a-cf052e83aeb3'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('e57576f7-9cd4-4eae-8014-445a7c356137'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('e5a600b7-7fa9-4fa4-9354-cb2ef8a13175'::uuid, '2025-10-29'::date, null, null),
  ('e5ed6384-3543-4647-a353-7018bbac242c'::uuid, '2026-06-11'::date, null, null),
  ('e6cbcf9a-466d-4cc8-9e1d-aadeb1d2c85d'::uuid, '2026-09-02'::date, null, null),
  ('e6f4de5b-4a11-4057-b619-966cb8b828ce'::uuid, '2025-11-12'::date, null, null),
  ('e7c3858a-2001-4025-bc5b-d4fb19a10a4b'::uuid, '2025-08-28'::date, null, null),
  ('e8bebd04-f3c1-4ca7-858a-0dbdc9cf0d02'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('ea0682c1-11f5-4bb4-8112-83a35ed6a239'::uuid, '2025-08-28'::date, '2025-11-21'::date, '2025-11-21'::date),
  ('ea71c3cb-d9ee-458b-9ef8-47025f6b8ae1'::uuid, '2026-06-11'::date, null, null),
  ('ea7a1073-4913-4817-b88f-a43160855e75'::uuid, '2025-12-03'::date, '2026-02-25'::date, '2026-02-25'::date),
  ('eab4b5e9-11e1-4db7-b9b1-d1a37a25540b'::uuid, '2026-07-06'::date, null, null),
  ('eb9c65ee-e356-43aa-af99-f9b36657a9ea'::uuid, '2025-12-12'::date, null, null),
  ('ec5c6b30-17bc-4748-bf0f-9f90eb30be2b'::uuid, '2026-04-09'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('ed7c023f-5e9a-4bdd-b63e-c10800a469c8'::uuid, '2026-06-10'::date, null, null),
  ('edcd10ff-9086-433e-a13c-180c4bac23a6'::uuid, '2026-07-23'::date, null, null),
  ('edda4987-1c5d-41e0-8695-d8e273622557'::uuid, '2026-03-06'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('ee3baac0-5c09-4d3e-bfa8-b53764dac0a5'::uuid, '2026-06-11'::date, null, null),
  ('ee8780ed-9852-4b60-a149-844e7911e80f'::uuid, '2026-05-18'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('eeafb536-58c8-42f6-a7a4-8d8f543479af'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('ef7941ab-8a4a-463e-bb16-9f27b500ad39'::uuid, '2026-07-06'::date, null, null),
  ('efa52597-2413-442a-b74a-dbbe0fb4dfc2'::uuid, '2026-03-06'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('f02e171e-a6f4-4b93-984c-7ac9e8c54056'::uuid, '2026-05-28'::date, '2026-07-30'::date, '2026-07-30'::date),
  ('f2b656dc-0f9b-4ecf-85a9-c2f27a8d440d'::uuid, '2025-10-29'::date, '2025-11-21'::date, '2025-11-21'::date),
  ('f2e657ce-b9f8-44a4-95d2-08eb075f8d72'::uuid, '2025-06-24'::date, '2025-06-26'::date, '2025-06-26'::date),
  ('f33b3111-f955-4d66-8b43-58ff7dcbd1f1'::uuid, '2025-12-12'::date, null, null),
  ('f431f8d2-7200-4a03-bbde-51e61a4342dd'::uuid, '2026-03-06'::date, '2026-03-17'::date, '2026-03-17'::date),
  ('f46bf361-a610-426a-9f90-8352daac4858'::uuid, '2025-07-16'::date, null, null),
  ('f751efc3-2ff7-4ebf-835b-a56f0c583f48'::uuid, '2025-10-29'::date, '2025-11-05'::date, '2025-11-05'::date),
  ('f7c43ee3-e298-433f-9341-da5faccac3da'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('f93fdbd7-9d4d-4073-b9a2-4734eb26a80e'::uuid, '2025-06-24'::date, null, null),
  ('fa715d7f-0619-48db-92bd-e44ab226320d'::uuid, '2026-03-24'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('fabb7acc-96e5-4a01-a0ad-7782752528d9'::uuid, '2026-04-20'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('faed849c-d2bf-4b69-8e5f-ec453e55fe3e'::uuid, '2026-04-28'::date, '2026-05-12'::date, '2026-05-12'::date),
  ('fb5ab305-c654-45cd-9880-568c61d3c097'::uuid, '2026-07-06'::date, null, null),
  ('fbbba9ed-098e-41db-b454-d8fa0372a8a1'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('fbbc341a-9d41-47b6-b769-6cc28ee89e2a'::uuid, '2025-11-26'::date, '2025-12-02'::date, '2025-12-02'::date),
  ('feb9d71d-0f08-44ec-85c8-0368407e1277'::uuid, '2025-08-28'::date, '2025-09-10'::date, '2025-09-10'::date),
  ('feebf109-a46d-4d94-91d6-50b400ccf7d6'::uuid, '2025-08-28'::date, null, null),
  ('ff0cdb3b-96a8-4594-b166-3aa0a2157ec9'::uuid, '2026-01-28'::date, '2026-02-25'::date, '2026-02-25'::date),
  ('ffb7d1e1-13d0-46a0-a896-ac5d8e798188'::uuid, '2026-04-15'::date, '2026-05-12'::date, '2026-05-12'::date);

DO $$
DECLARE
  cantidad_esperada integer;
  cantidad_encontrada integer;
  cantidad_borradores integer;
BEGIN
  SELECT count(*) INTO cantidad_esperada
  FROM fechas_vales_a_actualizar;

  SELECT count(*) INTO cantidad_encontrada
  FROM inventario.vales_traslado AS vale
  JOIN fechas_vales_a_actualizar AS fecha ON fecha.id = vale.id;

  IF cantidad_encontrada <> cantidad_esperada THEN
    RAISE EXCEPTION
      'Se encontraron % de % vales; se cancela la actualización.',
      cantidad_encontrada,
      cantidad_esperada;
  END IF;

  SELECT count(*) INTO cantidad_borradores
  FROM inventario.vales_traslado AS vale
  JOIN fechas_vales_a_actualizar AS fecha ON fecha.id = vale.id
  WHERE vale.estado = 'borrador';

  IF cantidad_borradores <> cantidad_esperada THEN
    RAISE EXCEPTION
      'Solo % de % vales están en borrador; se cancela la actualización.',
      cantidad_borradores,
      cantidad_esperada;
  END IF;
END
$$;

-- La confirmación normal se realiza al completar la entrega por correo y usa la
-- fecha actual. Esta migración conserva las fechas históricas proporcionadas.
-- También actualiza la situación de los bienes; se procesan cronológicamente
-- para conservar correctamente los traslados encadenados.
-- Los vales proporcionados se consideran la fuente histórica autorizada: si el
-- origen actual de un bien no coincide, se reasigna al destino del vale.
DO $$
DECLARE
  fecha record;
  operador_id uuid;
BEGIN
  SELECT perfil.user_id
  INTO operador_id
  FROM public.vw_perfil AS perfil
  WHERE lower(coalesce(perfil.rol, '')) = 'heroe'
     OR EXISTS (
       SELECT 1
       FROM public.vw_acceso_paginas AS acceso
       WHERE acceso.rol = perfil.rol
         AND acceso.area = perfil.area
         AND acceso.pagina = 'vales de inventario'
         AND acceso.permiso_editar
     )
  ORDER BY perfil.user_id
  LIMIT 1;

  IF operador_id IS NULL THEN
    RAISE EXCEPTION
      'No se encontró un perfil con permiso para editar vales; se cancela la actualización.';
  END IF;

  -- El editor SQL no lleva un JWT. Estos valores existen solo hasta el COMMIT
  -- y permiten que los disparadores validen el permiso de un perfil autorizado.
  PERFORM pg_catalog.set_config('request.jwt.claim.sub', operador_id::text, true);
  PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM pg_catalog.set_config('inventario.confirmando_vale', '1', true);

  FOR fecha IN
    SELECT id, fecha_traslado
    FROM fechas_vales_a_actualizar
    ORDER BY fecha_traslado, id
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM inventario.vales_bienes
      WHERE vale_id = fecha.id
    ) THEN
      RAISE EXCEPTION 'El vale % no contiene bienes; se cancela la actualización.', fecha.id;
    END IF;

    UPDATE inventario.bienes AS bien
    SET
      responsable_id = vale.destino_responsable_id,
      instalacion_id = vale.destino_instalacion_id
    FROM inventario.vales_bienes AS detalle
    JOIN inventario.vales_traslado AS vale ON vale.id = detalle.vale_id
    WHERE detalle.vale_id = fecha.id
      AND detalle.bien_id = bien.id;

    UPDATE inventario.vales_traslado
    SET
      fecha_traslado = fecha.fecha_traslado,
      estado = 'trasladado'
    WHERE id = fecha.id;
  END LOOP;
END
$$;

UPDATE inventario.vales_traslado AS vale
SET
  fecha_recepcion_fisica = fecha.fecha_recepcion_fisica,
  fecha_entrega_inventario = fecha.fecha_entrega_inventario
FROM fechas_vales_a_actualizar AS fecha
WHERE vale.id = fecha.id
RETURNING
  vale.id,
  vale.fecha_traslado,
  vale.fecha_recepcion_fisica,
  vale.fecha_entrega_inventario;

COMMIT;
