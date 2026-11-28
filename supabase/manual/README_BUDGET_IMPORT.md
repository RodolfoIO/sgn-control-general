# Importación inicial del presupuesto

La aplicación lee el bloque presupuestario desde las tablas de
`presupuesto_privado`. La API externa solo se utiliza para generar la carga
histórica inicial.

## Generar el SQL

Ejecute desde la raíz del repositorio:

```powershell
node --env-file=.env supabase/manual/generate_budget_import.mjs
```

El archivo se genera fuera del repositorio, en el directorio temporal del
sistema. También puede elegir una ruta local que no vaya a versionarse:

```powershell
node --env-file=.env supabase/manual/generate_budget_import.mjs --output C:\ruta\segura\presupuesto_import.sql
```

El script valida los siete arreglos de la API, normaliza fechas, años y montos,
y produce una transacción con `ON CONFLICT` para que una segunda ejecución del
mismo archivo no duplique los registros.

## Revisar y ejecutar

1. Confirme que los conteos impresos por el script correspondan a la API.
2. Revise el archivo SQL y confirme que contenga las siete secciones.
3. Ejecute el archivo completo desde el SQL Editor de Supabase.
4. Revise los avisos finales de conteo.
5. Abra `/home/presupuesto/datos` y compare los totales con el dashboard.

El archivo generado contiene información financiera real y no debe agregarse al
repositorio. La auditoría de estas filas conserva el contexto
`importacion_inicial_api`.
