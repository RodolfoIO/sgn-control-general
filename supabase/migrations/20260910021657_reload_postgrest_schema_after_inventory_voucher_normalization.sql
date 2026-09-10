-- PostgREST conserva las firmas de RPC en caché; esta notificación garantiza
-- que las funciones normalizadas de vales estén disponibles al finalizar el despliegue.
notify pgrst, 'reload schema';
