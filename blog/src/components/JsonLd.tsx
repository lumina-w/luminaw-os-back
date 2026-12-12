/**
 * Datos estructurados (schema.org) como <script type="application/ld+json">.
 *
 * Es el único lugar donde se usa dangerouslySetInnerHTML, porque un <script>
 * necesita su contenido literal. Los datos incluyen texto de usuarios (títulos,
 * nombres), así que se escapa "<" para que ningún valor pueda cerrar el script
 * ni abrir otra etiqueta.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
