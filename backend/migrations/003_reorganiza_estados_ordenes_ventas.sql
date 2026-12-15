-- Reorganiza los estados de la orden al nuevo flujo:
-- PENDIENTE -> POR_COBRAR -> COBRADA, y mantiene ANULADA.
-- También agrega los datos de cobro y el origen de la venta.

ALTER TABLE "orden" ADD COLUMN IF NOT EXISTS "metodo_pago" varchar(20);
ALTER TABLE "orden" ADD COLUMN IF NOT EXISTS "fecha_cobro" timestamp;

UPDATE "orden" SET "estado" = 'PENDIENTE' WHERE "estado" = 'EN_PREPARACION';
UPDATE "orden" SET "estado" = 'POR_COBRAR' WHERE "estado" = 'LISTO';
UPDATE "orden" SET "estado" = 'COBRADA' WHERE "estado" = 'ENTREGADO';
UPDATE "orden" SET "estado" = 'ANULADA' WHERE "estado" = 'CANCELADA';

ALTER TABLE "venta" ADD COLUMN IF NOT EXISTS "id_orden" integer;
ALTER TABLE "venta" ADD COLUMN IF NOT EXISTS "cliente" varchar(80);

-- Si la venta ya existe pero no tiene el origen, lo completamos.
UPDATE "venta" AS v
SET "id_orden" = o."id_orden",
    "cliente" = o."cliente"
FROM "orden" AS o
WHERE v."id_venta" = o."id_venta"
  AND o."id_venta" IS NOT NULL;
