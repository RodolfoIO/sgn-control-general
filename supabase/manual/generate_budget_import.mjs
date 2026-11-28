import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const apiUrlValue = process.env.VITE_GOOGLE_API;

if (!apiUrlValue) {
  throw new Error(
    "Falta VITE_GOOGLE_API. Ejecute el script con --env-file=.env.",
  );
}

const args = process.argv.slice(2);
const outputIndex = args.indexOf("--output");
const requestedOutput =
  outputIndex >= 0 ? args[outputIndex + 1] : undefined;
const outputPath = path.resolve(
  requestedOutput ??
    path.join(
      tmpdir(),
      `presupuesto_import_${new Date().toISOString().slice(0, 10)}.sql`,
    ),
);

const apiUrl = new URL(apiUrlValue);
apiUrl.searchParams.set("info", "presupuesto");

const response = await fetch(apiUrl, { signal: AbortSignal.timeout(30_000) });
if (!response.ok) {
  throw new Error(`La API respondió ${response.status} ${response.statusText}.`);
}

const payload = await response.json();
const arrays = {
  presupuestoAsignado: "presupuestoAsignado",
  trasladoFondos: "trasladoFondos",
  compromisosPresupuestarios: "compromisosPresupuestarios",
  estadoRequisiciones: "estadoRequisiciones",
  categoriaGastos: "categoriaGastos",
  estadoVales: "estadoVales",
  estadoViaticos: "estadoViaticos",
};

for (const [key, label] of Object.entries(arrays)) {
  if (!Array.isArray(payload[key])) {
    throw new Error(`La API no devolvió el arreglo ${label}.`);
  }
}

const deduplicateCatalog = (items, key, values, label) => {
  const unique = new Map();
  let duplicates = 0;

  for (const item of items) {
    const normalizedKey = String(item[key] ?? "").trim();
    const signature = JSON.stringify(stable(values(item)));
    const existing = unique.get(normalizedKey);

    if (!existing) {
      unique.set(normalizedKey, { item, signature });
      continue;
    }
    if (existing.signature !== signature) {
      throw new Error(
        `El catálogo ${label} contiene clasificaciones distintas para ${normalizedKey}.`,
      );
    }
    duplicates += 1;
  }

  return { items: [...unique.values()].map(({ item }) => item), duplicates };
};

const text = (value, field, maxLength, required = true) => {
  const normalized = String(value ?? "").trim();
  if (required && !normalized) {
    throw new Error(`${field} es obligatorio.`);
  }
  if (normalized.length > maxLength) {
    throw new Error(`${field} excede ${maxLength} caracteres.`);
  }
  return normalized;
};

const integer = (value, field) => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1900 || parsed > 2200) {
    throw new Error(`${field} no es un año válido: ${String(value)}.`);
  }
  return parsed;
};

const money = (value, field) => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value.toFixed(2);
  }

  const raw = String(value ?? "").trim();
  const negative = raw.startsWith("(") && raw.endsWith(")");
  const normalized = raw
    .replace(/[()]/g, "")
    .replace(/Q\.?/gi, "")
    .replace(/,/g, "")
    .replace(/\s/g, "");
  const parsed = Number(normalized);

  if (!Number.isFinite(parsed)) {
    throw new Error(`${field} no es un monto válido: ${raw}.`);
  }

  return (negative ? -Math.abs(parsed) : parsed).toFixed(2);
};

const date = (value, field) => {
  const raw = String(value ?? "").trim();
  const candidate = raw.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(candidate)) {
    throw new Error(`${field} no es una fecha válida: ${raw}.`);
  }

  const parsed = new Date(`${candidate}T00:00:00Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== candidate
  ) {
    throw new Error(`${field} no es una fecha válida: ${raw}.`);
  }

  return candidate;
};

const boolean = (value) => value === true || value === 1 || value === "1";
const quote = (value) => `'${String(value).replaceAll("'", "''")}'`;
const stable = (value) => {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, stable(item)]),
    );
  }
  return value;
};
const originKey = (prefix, businessKey, occurrences) => {
  const hash = createHash("sha256")
    .update(JSON.stringify(stable(businessKey)))
    .digest("hex")
    .slice(0, 24);
  const occurrence = occurrences.get(hash) ?? 0;
  occurrences.set(hash, occurrence + 1);
  return `api-presupuesto:${prefix}:${hash}:${occurrence}`;
};

const requisitionCatalog = deduplicateCatalog(
  payload.estadoRequisiciones,
  "estado_pedido",
  (item) => [item.estado_general, boolean(item.codificado)],
  "estadoRequisiciones",
);
const categoryCatalog = deduplicateCatalog(
  payload.categoriaGastos,
  "numero_gasto",
  (item) => item.tipo_gasto,
  "categoriaGastos",
);
const voucherCatalog = deduplicateCatalog(
  payload.estadoVales,
  "estado_vale",
  (item) => item.estado_general,
  "estadoVales",
);
const travelCatalog = deduplicateCatalog(
  payload.estadoViaticos,
  "estado_viatico",
  (item) => item.estado_general,
  "estadoViaticos",
);

const occurrences = new Map();
const statements = [];
const totals = {
  presupuestoAsignado: 0,
  trasladoFondos: 0,
  compromisosPresupuestarios: 0,
};

for (const item of payload.presupuestoAsignado) {
  const anio = integer(item["año"] ?? item.anio, "presupuestoAsignado.año");
  const documento = text(
    item.documento,
    "presupuestoAsignado.documento",
    250,
    false,
  );
  const fecha = date(item.fecha, "presupuestoAsignado.fecha");
  const presupuesto = money(
    item.presupuesto,
    "presupuestoAsignado.presupuesto",
  );
  totals.presupuestoAsignado += Number(presupuesto);
  const clave = originKey(
    "presupuesto_asignado",
    [anio, documento, fecha],
    occurrences,
  );

  statements.push(`insert into presupuesto_privado.presupuesto_asignado
  (clave_origen, anio, presupuesto, documento, fecha)
values (${quote(clave)}, ${anio}, ${presupuesto}, ${quote(documento)}, ${quote(fecha)}::date)
on conflict (clave_origen) where clave_origen is not null do update set
  anio = excluded.anio,
  presupuesto = excluded.presupuesto,
  documento = excluded.documento,
  fecha = excluded.fecha;`);
}

for (const item of payload.trasladoFondos) {
  const traslado = text(item.traslado, "trasladoFondos.traslado", 250);
  const fecha = date(item.fecha, "trasladoFondos.fecha");
  const monto = money(item.monto, "trasladoFondos.monto");
  totals.trasladoFondos += Number(monto);
  const descripcion = text(
    item.descripcion,
    "trasladoFondos.descripcion",
    2000,
    false,
  );
  const clave = originKey(
    "traslado_fondo",
    [traslado, fecha],
    occurrences,
  );

  statements.push(`insert into presupuesto_privado.traslados_fondos
  (clave_origen, traslado, fecha, monto, descripcion)
values (${quote(clave)}, ${quote(traslado)}, ${quote(fecha)}::date, ${monto}, ${quote(descripcion)})
on conflict (clave_origen) where clave_origen is not null do update set
  traslado = excluded.traslado,
  fecha = excluded.fecha,
  monto = excluded.monto,
  descripcion = excluded.descripcion;`);
}

for (const item of payload.compromisosPresupuestarios) {
  const anio = integer(
    item.anio ?? item["año"],
    "compromisosPresupuestarios.anio",
  );
  const compromiso = text(
    item.compromiso,
    "compromisosPresupuestarios.compromiso",
    300,
  );
  const monto = money(item.monto, "compromisosPresupuestarios.monto");
  totals.compromisosPresupuestarios += Number(monto);
  const clave = originKey(
    "compromiso",
    [anio, compromiso],
    occurrences,
  );

  statements.push(`insert into presupuesto_privado.compromisos_presupuestarios
  (clave_origen, anio, compromiso, monto)
values (${quote(clave)}, ${anio}, ${quote(compromiso)}, ${monto})
on conflict (clave_origen) where clave_origen is not null do update set
  anio = excluded.anio,
  compromiso = excluded.compromiso,
  monto = excluded.monto;`);
}

for (const item of requisitionCatalog.items) {
  const estadoPedido = text(
    item.estado_pedido,
    "estadoRequisiciones.estado_pedido",
    180,
  );
  const estadoGeneral = text(
    item.estado_general,
    "estadoRequisiciones.estado_general",
    180,
  );
  const codificado = boolean(item.codificado);
  const clave = originKey(
    "estado_requisicion",
    [estadoPedido],
    occurrences,
  );

  statements.push(`insert into presupuesto_privado.estados_requisiciones
  (clave_origen, estado_pedido, estado_general, codificado)
values (${quote(clave)}, ${quote(estadoPedido)}, ${quote(estadoGeneral)}, ${codificado})
on conflict (estado_pedido) do update set
  clave_origen = excluded.clave_origen,
  estado_general = excluded.estado_general,
  codificado = excluded.codificado;`);
}

for (const item of categoryCatalog.items) {
  const numeroGasto = text(
    item.numero_gasto,
    "categoriaGastos.numero_gasto",
    180,
  );
  const tipoGasto = text(item.tipo_gasto, "categoriaGastos.tipo_gasto", 180);
  const clave = originKey("categoria_gasto", [numeroGasto], occurrences);

  statements.push(`insert into presupuesto_privado.categorias_gasto
  (clave_origen, numero_gasto, tipo_gasto)
values (${quote(clave)}, ${quote(numeroGasto)}, ${quote(tipoGasto)})
on conflict (numero_gasto) do update set
  clave_origen = excluded.clave_origen,
  tipo_gasto = excluded.tipo_gasto;`);
}

for (const item of voucherCatalog.items) {
  const estadoVale = text(
    item.estado_vale,
    "estadoVales.estado_vale",
    180,
  );
  const estadoGeneral = text(
    item.estado_general,
    "estadoVales.estado_general",
    180,
  );
  const clave = originKey("estado_vale", [estadoVale], occurrences);

  statements.push(`insert into presupuesto_privado.estados_vales
  (clave_origen, estado_vale, estado_general)
values (${quote(clave)}, ${quote(estadoVale)}, ${quote(estadoGeneral)})
on conflict (estado_vale) do update set
  clave_origen = excluded.clave_origen,
  estado_general = excluded.estado_general;`);
}

for (const item of travelCatalog.items) {
  const estadoViatico = text(
    item.estado_viatico,
    "estadoViaticos.estado_viatico",
    180,
  );
  const estadoGeneral = text(
    item.estado_general,
    "estadoViaticos.estado_general",
    180,
  );
  const clave = originKey("estado_viatico", [estadoViatico], occurrences);

  statements.push(`insert into presupuesto_privado.estados_viaticos
  (clave_origen, estado_viatico, estado_general)
values (${quote(clave)}, ${quote(estadoViatico)}, ${quote(estadoGeneral)})
on conflict (estado_viatico) do update set
  clave_origen = excluded.clave_origen,
  estado_general = excluded.estado_general;`);
}

for (const key of Object.keys(totals)) {
  totals[key] = Number(totals[key].toFixed(2));
}

const counts = {
  presupuestoAsignado: payload.presupuestoAsignado.length,
  trasladoFondos: payload.trasladoFondos.length,
  compromisosPresupuestarios: payload.compromisosPresupuestarios.length,
  estadoRequisiciones: requisitionCatalog.items.length,
  categoriaGastos: categoryCatalog.items.length,
  estadoVales: voucherCatalog.items.length,
  estadoViaticos: travelCatalog.items.length,
};
const duplicateCatalogRows = Object.fromEntries(
  Object.entries({
    estadoRequisiciones: requisitionCatalog.duplicates,
    categoriaGastos: categoryCatalog.duplicates,
    estadoVales: voucherCatalog.duplicates,
    estadoViaticos: travelCatalog.duplicates,
  }).filter(([, count]) => count > 0),
);

const sql = `-- Generado por supabase/manual/generate_budget_import.mjs
-- Conteos de origen: ${JSON.stringify(counts)}
-- Totales normalizados: ${JSON.stringify(totals)}
-- Filas duplicadas idénticas omitidas: ${JSON.stringify(duplicateCatalogRows)}
-- Revise este archivo antes de ejecutarlo desde el SQL Editor de Supabase.

begin;
set local app.presupuesto_contexto = 'importacion_inicial_api';

${statements.join("\n\n")}

do $verify$
declare
  v_asignado bigint;
  v_traslados bigint;
  v_compromisos bigint;
  v_estados_requisiciones bigint;
  v_categorias bigint;
  v_estados_vales bigint;
  v_estados_viaticos bigint;
  v_total_asignado numeric(18, 2);
  v_total_traslados numeric(18, 2);
  v_total_compromisos numeric(18, 2);
begin
  select count(*), coalesce(sum(presupuesto), 0)
    into v_asignado, v_total_asignado
  from presupuesto_privado.presupuesto_asignado;
  select count(*), coalesce(sum(monto), 0)
    into v_traslados, v_total_traslados
  from presupuesto_privado.traslados_fondos;
  select count(*), coalesce(sum(monto), 0)
    into v_compromisos, v_total_compromisos
  from presupuesto_privado.compromisos_presupuestarios;
  select count(*) into v_estados_requisiciones from presupuesto_privado.estados_requisiciones;
  select count(*) into v_categorias from presupuesto_privado.categorias_gasto;
  select count(*) into v_estados_vales from presupuesto_privado.estados_vales;
  select count(*) into v_estados_viaticos from presupuesto_privado.estados_viaticos;

  raise notice 'Presupuesto migrado: asignado=%, traslados=%, compromisos=%, estados_requisiciones=%, categorias=%, estados_vales=%, estados_viaticos=%',
    v_asignado, v_traslados, v_compromisos, v_estados_requisiciones,
    v_categorias, v_estados_vales, v_estados_viaticos;
  raise notice 'Totales migrados: asignado=%, traslados=%, compromisos=%',
    v_total_asignado, v_total_traslados, v_total_compromisos;
end;
$verify$;

commit;
`;

await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, sql, "utf8");

console.log(`SQL generado: ${outputPath}`);
console.log(`Conteos de origen: ${JSON.stringify(counts)}`);
console.log(`Totales normalizados: ${JSON.stringify(totals)}`);
console.log(
  `Duplicados idénticos omitidos: ${JSON.stringify(duplicateCatalogRows)}`,
);
