# Agrover: HLS v2 y comparación con Sentinel-2

**Fecha de consulta del informe: 2026-11-14**, según el entorno y el encargo. Las respuestas HTTP de los experimentos principales registraron **2026-11-15, aproximadamente 02:08–02:12 UTC**; se conservan abajo sus timestamps originales. Es compatible con el cambio de día entre UTC y Argentina (UTC−3), pero no se reemplaza la fecha pedida ni se altera la evidencia.

## 1. Conclusión para decidir la fuente de la demo

**Recomendación: usar HLS v2.0 (HLSL30 + HLSS30) como fuente principal de prioridades de muestreo a escala de manchas del lote.** Ofrece reflectancia de superficie armonizada a 30 m, grilla común, QA y descubrimiento real comprobado sobre el área propuesta. Coincide con la sugerencia del desafío local: “HLS (índices de vegetación para ubicar manchas en el lote)”. Sentinel-2 L2A es una alternativa si el objetivo decisivo es conservar detalle de 10 m en rojo/NIR, con mayor atención a resolución por banda, máscaras y baselines. Esta es una recomendación técnica para una demo, pendiente de decisión del equipo; **no constituye una selección acordada ni una validación de eficacia agronómica**. [L1, L2, H1–H5, C1–C3]

Resultado empírico principal:

- CMR, noviembre de 2025, bbox `[-61.2, -33.3, -60.7, -32.8]`: **16 gránulos HLSL30 y 14 HLSS30**, versión `2.0`, en teselas `20HPJ` y `20HQJ` que intersectan el área. Son **30 gránulos**, no 30 fechas ni 30 observaciones útiles de todo el bbox. [E1, E2]
- Hay candidatos con `cloud_cover` de **0–1 %**; con un filtro exploratorio de ≤20 % sobreviven **8 gránulos en 3 fechas**: 13, 14 y 26 de noviembre. Ese umbral es ilustrativo, no un criterio agronómico validado. [E1, E2]
- **Metadatos comprobados:** CMR JSON y dos STAC públicos HLS respondieron HTTP 200 sin credenciales. [E1–E4]
- **Ráster HLS no obtenido:** dos peticiones `Range: bytes=0-1023` a bandas rojas devolvieron HTTP 302 hacia Earthdata Login, con 0 bytes de cuerpo. No hubo HTTP 206, recorte espacial ni lectura de píxeles. [E3, E4; experimento §5]
- **NDVI no calculado.** Se documenta cómo calcularlo correctamente, sin presentar una fórmula como resultado ejecutado.
- Como contraste, el catálogo oficial CDSE devolvió dos Sentinel-2 L2A del 13/11/2025; el intento de descarga del producto HPJ sin token respondió **HTTP 401, `Token not found`**. [E5, E6; §6]

**Criterio de cierre para una futura demo científica:** obtener un pequeño recorte auténtico de rojo, NIR y QA; verificar cobertura útil del lote; calcular y conservar el índice con su procedencia. Hasta entonces, el logro demostrado es descubrimiento y trazabilidad, no un mapa NDVI operativo.

## 2. Alcance y límites de interpretación

Contexto suministrado: Agrover propone rovers terrestres T.A.T.U. con IA local RoVertito, fotos georreferenciadas y validación del agrónomo. Maíz temprano es candidato; no se eligieron plaga ni ventana fenológica. Este informe investiga exclusivamente HLS y la comparación con Sentinel-2. La página local y el PDF, página 7, justifican el uso propuesto de HLS para manchas; **no demuestran que un índice detecte una plaga concreta**. [L1, L2]

Interpretación de diseño, derivada de lo que miden estos productos:

- Las bandas miden reflectancia y los índices resumen respuestas espectrales; **una anomalía no identifica su causa**. Un mapa de prioridad significa “revisar aquí”, no “plaga detectada”. La confirmación corresponde al muestreo y al agrónomo. [H2–H4, C1, C2]
- **Ausencia de anomalías no implica ausencia de plagas.** No se ha validado sensibilidad, especificidad, umbral, anticipación o eficacia para una especie o estadio de maíz.
- En cultivo temprano, la observación puede mezclar cultivo y suelo descubierto. Un píxel HLS representa nominalmente 900 m²; uno Sentinel-2 de 10 m, 100 m²; uno red-edge de 20 m, 400 m². Son áreas geométricas calculadas a partir del tamaño de píxel, no garantías de objeto mínimo detectable. [H2, C2]
- Un cambio también puede reflejar manejo, emergencia heterogénea, suelo, agua, atmósfera, sombras o bordes. Por ello se necesitan polígono de lote, fechas comparables y revisión de QA; no se atribuye aquí el cambio a una plaga.
- Las prioridades satelitales **complementan un muestreo base**, que debe seguir incluyendo sectores sin anomalías. No se presenta una estrategia de muestreo sesgada hacia anomalías como prueba de ausencia de plagas en el resto.
- **Ninguna de las dos fuentes sirve para navegación entre surcos**, reconocimiento de obstáculos o localización de insectos/hojas. Es una conclusión de escala: 10–30 m y observaciones diferidas no proveen la geometría local actual que necesitaría el rover. [H2, H5, C2, C5]

## 3. HLS: producto, bandas y disponibilidad

### 3.1 Productos y versiones comprobados

| Propiedad | HLSL30 v2.0 | HLSS30 v2.0 |
|---|---|---|
| Origen | Landsat 8/9 OLI/TIRS | Sentinel-2 MSI; catálogo actual incluye A/B/C |
| Producto principal | Reflectancia de superficie NBAR; incluye bandas térmicas TOA brightness temperature | Reflectancia de superficie NBAR; bandas comunes ajustadas al bandpass OLI |
| Grilla de salida | 30 m, UTM/MGRS modificado | La misma, 30 m |
| Distribución | COG separado por banda, Fmask y cuatro bandas angulares | COG separado por banda, Fmask y cuatro bandas angulares |
| Assets espectrales en el STAC de ejemplo | **10**; el resumen de colección CMR dice 11, discrepancia documentada abajo | 13 |
| Inicio temporal de colección CMR | 2013-04-11 | 2015-11-28 |
| Collection concept ID | `C2021957657-LPCLOUD` | `C2021957295-LPCLOUD` |
| DOI | `10.5067/HLS/HLSL30.002` | `10.5067/HLS/HLSS30.002` |

Fuentes: NASA HLS y respuesta de colecciones CMR. Los inicios temporales son de la colección, no garantizan una imagen útil en cada ubicación desde ese día. `2.0` en CMR, `.020` en el directorio de distribución y `.v2.0` en el nombre corresponden a estas colecciones; no son tres versiones científicas diferentes. [H1–H5, H8]

**Discrepancia documental de conteo L30:** el resumen de colección CMR afirma “11 bands”, pero el STAC L30 efectivamente consultado enumera **10 assets espectrales**: `B01,B02,B03,B04,B05,B06,B07,B09,B10,B11`, más QA y ángulos. No hay B08 pancromática en ese inventario. El STAC S30 enumera 13: `B01,B02,B03,B04,B05,B06,B07,B08,B09,B10,B11,B12,B8A`. Para preparar una descarga se debe usar el inventario real de assets y la guía, no inferir un archivo faltante desde la frase del resumen. Esta comprobación cuenta claves de metadatos, no bandas abiertas como ráster. [H4, H8, E3, E4]

HLS aplica corrección atmosférica LaSRC, enmascaramiento de nubes/sombras, co-registro, normalización BRDF y ajuste espectral de bandas comunes. **S30 no es simplemente Sentinel-2 L2A descargado y reducido:** parte de L1C y usa la cadena HLS; L2A nativo usa la cadena Copernicus/Sen2Cor. No se deben mezclar ambos como si fueran idénticos. [H3, H4, C1, C2]

Las teselas nominales de 110 km tienen lado real de 109.800 m y solapamiento. HLS utiliza northing negativo en el hemisferio sur, sin false northing de 10.000.000 m; eso difiere de la convención Sentinel-2 nativa. En los STAC HLS probados se observaron `proj:epsg=32620`, northing superior `-3600000` y forma `3660 × 3660`; el STAC Sentinel-2 nativo declaró `EPSG:32720`, northing `6400000` y `10980 × 10980` a 10 m. No corregir esa diferencia sumando/desplazando coordenadas a ciegas: usar el CRS y transform del producto. [H2, E3, E4, E6]

### 3.2 Bandas relevantes: evitar equivalencias falsas

| Magnitud | HLS L30 | HLS S30 | Sentinel-2 nativo |
|---|---|---|---|
| Azul | B02, 30 m | B02, 30 m | B02, 10 m |
| Verde | B03, 30 m | B03, 30 m | B03, 10 m |
| Rojo | B04, 30 m | B04, 30 m | B04, 10 m |
| NIR comparable OLI/MSI | **B05**, 30 m | **B8A**, 30 m | B8A, **20 m** |
| NIR amplio MSI | Sin equivalente directo en L30 | B08, 30 m; no ajustada al bandpass OLI | B08, **10 m** |
| Red-edge | **No disponible en L30** | B05/B06/B07, 30 m; conservan respuesta MSI | B05/B06/B07, **20 m** |
| SWIR 1/2 | B06/B07, 30 m | B11/B12, 30 m | B11/B12, **20 m** |

El mismo código no siempre significa lo mismo: **B05 es NIR en L30 y red-edge en S30**. Para una serie NDVI HLS armonizada usar rojo B04 y NIR B05 en L30, B8A en S30. Un NDVI Sentinel-2 B08/B04 a 10 m conserva más detalle, pero usa NIR amplio y no es exactamente la misma selección espectral que el par armonizado B8A/B04. [H3, H4, C2]

La misión Sentinel-2 tiene 13 bandas: cuatro a 10 m, seis a 20 m y tres a 60 m. **No todas las bandas son de 10 m.** L2A excluye B10 cirrus de su reflectancia BOA; no confundir “13 bandas del instrumento” con 13 bandas de reflectancia L2A. HLS puede distribuir bandas atmosféricas/TOA además de las de reflectancia de superficie: tampoco todas sus bandas son índices de vegetación o SR intercambiable. [H2, H8, C1, C2]

### 3.3 Cobertura Argentina y frecuencia: tres relojes diferentes

1. **Cobertura:** NASA declara HLS v2 sobre las tierras globales salvo Antártida, con limitaciones polares y de adquisiciones. Argentina continental/Rosario está dentro; la consulta CMR aporta evidencia concreta para noviembre de 2025. El bbox de colección global `[-180,-90,180,90]` no debe interpretarse como datos válidos en todos esos píxeles. [H2, H8, E1, E2]
2. **Revisita/oportunidad de observación:** las fuentes oficiales consultadas usan estadísticas distintas. La descripción CMR dice observaciones globales cada **1,6 días**; Data Products anuncia **1,4 días de promedio**; About HLS informa una **mediana global de 2 días en 2025** con cinco satélites. No se fuerza una cifra única ni se convierte ninguna en un SLA para Rosario. [H1, H2, H8]
3. **Imagen útil:** nubes, sombras, aerosoles, no-data, cobertura parcial del lote y época del año reducen la serie. En la prueba hubo 30 gránulos en 12 días calendario distintos, pero sólo 8 gránulos de 3 fechas con `cloud_cover ≤20 %`; todavía no se evaluó QA dentro de un lote. [H2–H4, E1, E2]
4. **Latencia de publicación:** HLS v2 estándar declara típicamente **2–3 días desde adquisición**, dependiente de insumos y auxiliares. No es monitoreo instantáneo. La documentación menciona una reducción futura a seis horas, todavía en desarrollo y con entrega inicial esperada en 2027; **no se presupone disponible para esta demo de noviembre de 2026**. [H1, H2, H5]

La diferencia entre adquisición y `updated` en CMR no prueba la latencia inicial: una actualización de metadatos puede ser posterior. Ejemplo: L30 HPJ del 13/11 tiene `time_start=2025-11-13T13:56:27.128Z` y `updated=2025-11-15T07:12:08.994Z`; se conservan como campos distintos, no como una medición certificada del tiempo de entrega. [E1]

### 3.4 QA y NDVI: procedimiento documentado, aún no ejecutado

La guía v2 de abril de 2026 define reflectancia `int16`, escala **0,0001**, fill **−9999**; Fmask tiene fill **255**. Deben excluirse esos valores antes de operar. Fmask v2 es bit-packed: nube bit 1, adyacencia nube/sombra bit 2, sombra bit 3, nieve/hielo bit 4, agua bit 5 y nivel de aerosol bits 6–7. El bit 0 cirrus está reservado y no se usa en v2. Los bits pueden coexistir. NASA desaconseja aerosoles altos y documenta una dilatación de 150 m alrededor de nube/sombra. [H3, H4, tablas 6–9]

Para un recorte posterior:

1. Seleccionar polígono de lote y fechas, recortar **rojo + NIR + Fmask** con la misma grilla; revisar píxeles válidos dentro del polígono y bordes mezclados.
2. Aplicar fill, QA y escalas de metadatos; convertir a flotante antes de restar/sumar; declarar cómo se trataron adyacencia, agua y aerosoles.
3. Calcular `NDVI = (rho_NIR - rho_rojo) / (rho_NIR + rho_rojo)`, con denominador válido no nulo; L30 B05/B04, S30 B8A/B04. Un factor multiplicativo común se cancela, pero no justifica omitir máscaras o tratar fill como reflectancia.
4. Conservar fecha de adquisición, procesamiento/versiones, tesela, bandas, polígono, fracción útil, reglas QA y DOI. Una comparación temporal exige más de una fecha útil y contexto de cultivo/manejo.

Esto no produce aquí un NDVI ni un mapa de anomalías: **no se obtuvieron píxeles**. Tampoco se cuantificó mezcla suelo-cultivo ni se detectó maíz en el bbox.

## 4. Acceso, autenticación, costo y atribución

### HLS

- **Descubrimiento:** CMR/CMR-STAC y metadatos públicos; sin login en los endpoints probados. [H5, E1–E4]
- **Descarga científica HTTPS:** Earthdata Login requerido según NASA y confirmado por redirección OAuth en la prueba. “Abierto y gratuito” no significa “descarga anónima de todos los assets”. [H5; §5]
- **COG/rangos:** el formato permite lecturas parciales eficientes con herramientas compatibles, pero no elimina autenticación. Un rango de bytes no es todavía un recorte espacial decodificado. [H4, H5]
- **S3 NASA:** almacenamiento en AWS `us-west-2`; acceso directo con credenciales temporales validadas y desde la misma región según enlaces de servicio. No se solicitaron credenciales. [H5, E1–E4]
- **Recorte por servicio:** NASA documenta AppEEARS para HLS L30/S30 con selección espacial, temporal y de bandas, sin manejar la tesela entera. Es una vía prevista, no probada aquí; requiere acceso autenticado. No se presupone que CMR sea un servicio de recorte: las colecciones consultadas declararon `has_spatial_subsetting=false` y no habilitaron esas capacidades en Harmony. [H5, H8]
- **Precio:** NASA declara HLS libremente disponible; no se identificó tarifa de compra del dato ni por su descarga estándar. Calcular NDVI localmente no requiere comprar una licencia de los datos. Eso no equivale a infraestructura gratis: cómputo, almacenamiento y transferencia de un entorno contratado tienen costos propios; no se cotizaron ni provisionaron servicios. [H1, H5, H6]
- **Licencia:** CMR `UseConstraints.LicenseURL` remite a la política NASA, no proporciona una licencia específica adicional con nombre SPDX. La guía NASA establece CC0 por defecto para datos de misiones lideradas por NASA sin restricción marcada y exige respetar licencias de datos de terceros. Para HLS S30 conservar además la atribución Copernicus de los datos modificados; no etiquetar todo HLS sin matices como si no tuviera procedencia internacional. [H6–H8, C7]
- **Atribución recomendada:** citar cada DOI utilizado, proveedor NASA LP DAAC, versión, gránulos y fecha de acceso. Para S30/derivados Sentinel añadir `Contains modified Copernicus Sentinel data [2025]` si se utilizan las adquisiciones 2025. El año del dato y el año de consulta se consignan por separado. No se implica aval de NASA al proyecto. [H6–H8, C7]

Referencia de dataset construida a partir de las citas CMR: **Neigh, C.; Ju, J.; Roger, J.-C.; Skakun, S.; Vermote, E.; Claverie, M.; Dungan, J.; Yin, Z.; Freitag, B.; Justice, C. (2021). HLS Operational Land Imager Surface Reflectance and TOA Brightness Daily Global 30m v2.0. NASA LP DAAC. https://doi.org/10.5067/HLS/HLSL30.002.** Para S30: mismos creadores, año/proveedor, título **HLS Sentinel-2 Multi-spectral Instrument Surface Reflectance Daily Global 30m v2.0**, https://doi.org/10.5067/HLS/HLSS30.002. Acceso del informe: 2026-11-14; timestamps HTTP UTC registrados en §5. [H8]

### Sentinel-2 / Copernicus Data Space Ecosystem

- Catálogos OData/STAC consultados sin autenticación. Para descargar productos por OData se requiere token; para S3 se generan credenciales mediante una cuenta CDSE. Sentinel Hub Process API también usa autenticación y permite pedir área, bandas y salida procesada. No se creó cuenta ni se probó procesamiento autenticado. [C2–C4, C8, E5, E6]
- Datos Sentinel con acceso **libre, completo y abierto**. El aviso legal permite reproducción, distribución, comunicación pública, adaptación y combinación; la FAQ confirma servicios comerciales. No confundir la licencia del dato Sentinel con restricciones de otros contenidos del portal, del foro o de datasets ajenos a esta investigación. [C5–C7]
- El free tier de CDSE tiene cuotas: la página consultada publica **10.000 solicitudes y 10.000 PU/mes** para Sentinel Hub, y **12 TB** de transferencia IAD en ventana móvil de 30 días para acceso de datos. Superar cuotas no demuestra un precio por imagen; hay límites, reducción de velocidad y opciones comerciales para ampliar recursos. Son condiciones del servicio a la fecha, no una tarifa universal ni una garantía de permanencia. [C6]
- Atribución del aviso legal: datos originales comunicados/distribuidos, **`Copernicus Sentinel data [Year]`**; datos adaptados/modificados, **`Contains modified Copernicus Sentinel data [Year]`**. Conservar también producto SAFE, baseline, fecha y procesamiento propio. [C7]

## 5. Experimento real HLS en CMR

### 5.1 Parámetros, respuesta y reproducibilidad

- Coordenadas WGS84, orden **oeste, sur, este, norte**: `-61.2,-33.3,-60.7,-32.8`.
- Intervalo UTC inclusivo consultado: `2025-11-01T00:00:00Z,2025-11-30T23:59:59Z`.
- Colecciones `HLSL30` y `HLSS30`, `version=2.0`, sin filtro de nube; `page_size=2000`, `sort_key=start_date`.
- HTTP 200 en ambas; `CMR-Hits` **16** y **14**, igual al número efectivamente devuelto. No hubo truncamiento/página pendiente para estas consultas.
- Headers `Date`: `Sun, 15 Nov 2026 02:08:49 GMT` y `Sun, 15 Nov 2026 02:08:50 GMT`.
- `feed.updated`: `2026-11-15T02:08:49.397Z` y `2026-11-15T02:08:49.992Z`. Esos timestamps de respuesta no son fechas de adquisición.

Consultas exactas: [E1] y [E2]. El siguiente código reproduce el descubrimiento y sólo imprime resultados; **no descarga bandas ni escribe archivos**. Usa la biblioteca estándar de Python:

```python
import json
from urllib.parse import urlencode
from urllib.request import urlopen

base = "https://cmr.earthdata.nasa.gov/search/granules.json"
for short_name in ("HLSL30", "HLSS30"):
    params = {
        "short_name": short_name,
        "version": "2.0",
        "bounding_box": "-61.2,-33.3,-60.7,-32.8",
        "temporal": "2025-11-01T00:00:00Z,2025-11-30T23:59:59Z",
        "page_size": 2000,
        "sort_key": "start_date",
    }
    url = base + "?" + urlencode(params)
    with urlopen(url, timeout=90) as response:
        hits = int(response.headers["CMR-Hits"])
        print(url, response.status, response.headers.get("Date"), hits)
        payload = json.load(response)
    entries = payload["feed"]["entry"]
    assert len(entries) == hits, "Paginar antes de declarar conteo completo"
    print("feed.updated", payload["feed"].get("updated"))
    for e in entries:
        print(e["id"], e["title"], e["time_start"], e.get("cloud_cover"))
        for link in e.get("links", []):
            if not link.get("inherited") and link["href"].startswith("https://"):
                print(" ", link["rel"], link["href"])
```

El bbox es un área de descubrimiento alrededor de Rosario, **no un polígono de lote de maíz confirmado**. La intersección geográfica de un gránulo tampoco prueba cobertura válida completa de ese bbox; pueden existir bordes y no-data. [H2–H4, E1–E4]

### 5.2 Inventario completo devuelto

La columna nube reproduce `cloud_cover` de CMR, en porcentaje, sin recalcularlo. La guía HLS define su atributo `CLOUD_COVERAGE` como porcentaje de nube y sombra basado en Fmask en la observación; no es la fracción útil de un lote. El 0 reportado no prueba cero píxeles inválidos en el AOI. Fechas: `time_start` UTC; nombres conservados literalmente. [H4, E1, E2]

#### HLSL30: 16 gránulos, 8 fechas calendario

| Fecha/hora UTC | Nube % | Granule ID | CMR concept ID |
|---|---:|---|---|
| 2025-11-05 13:56:32.984 | 92 | HLS.L30.T20HPJ.2025309T135632.v2.0 | G3849051308-LPCLOUD |
| 2025-11-05 13:56:32.984 | 96 | HLS.L30.T20HQJ.2025309T135632.v2.0 | G3849126735-LPCLOUD |
| 2025-11-06 13:50:42.733 | 82 | HLS.L30.T20HPJ.2025310T135042.v2.0 | G3852429374-LPCLOUD |
| 2025-11-06 13:50:42.733 | 91 | HLS.L30.T20HQJ.2025310T135042.v2.0 | G3852435883-LPCLOUD |
| 2025-11-13 13:56:27.128 | 1 | HLS.L30.T20HQJ.2025317T135627.v2.0 | G3865502347-LPCLOUD |
| 2025-11-13 13:56:27.128 | 0 | HLS.L30.T20HPJ.2025317T135627.v2.0 | G3865513004-LPCLOUD |
| 2025-11-14 13:50:47.406 | 0 | HLS.L30.T20HPJ.2025318T135047.v2.0 | G3866541040-LPCLOUD |
| 2025-11-14 13:50:47.406 | 0 | HLS.L30.T20HQJ.2025318T135047.v2.0 | G3866657052-LPCLOUD |
| 2025-11-21 13:56:29.980 | 71 | HLS.L30.T20HQJ.2025325T135629.v2.0 | G3878087779-LPCLOUD |
| 2025-11-21 13:56:29.980 | 56 | HLS.L30.T20HPJ.2025325T135629.v2.0 | G3878133679-LPCLOUD |
| 2025-11-22 13:50:43.303 | 100 | HLS.L30.T20HPJ.2025326T135043.v2.0 | G3879285145-LPCLOUD |
| 2025-11-22 13:50:43.303 | 78 | HLS.L30.T20HQJ.2025326T135043.v2.0 | G3879384701-LPCLOUD |
| 2025-11-29 13:56:28.537 | 100 | HLS.L30.T20HQJ.2025333T135628.v2.0 | G3889616997-LPCLOUD |
| 2025-11-29 13:56:28.537 | 100 | HLS.L30.T20HPJ.2025333T135628.v2.0 | G3889641777-LPCLOUD |
| 2025-11-30 13:50:46.888 | 100 | HLS.L30.T20HPJ.2025334T135046.v2.0 | G3891500400-LPCLOUD |
| 2025-11-30 13:50:46.888 | 100 | HLS.L30.T20HQJ.2025334T135046.v2.0 | G3891584633-LPCLOUD |

#### HLSS30: 14 gránulos, 7 fechas calendario

| Fecha/hora UTC | Nube % | Granule ID | CMR concept ID |
|---|---:|---|---|
| 2025-11-01 14:11:59.662 | 28 | HLS.S30.T20HQJ.2025305T140101.v2.0 | G3846192023-LPCLOUD |
| 2025-11-01 14:12:03.519 | 62 | HLS.S30.T20HPJ.2025305T140101.v2.0 | G3846174322-LPCLOUD |
| 2025-11-06 14:11:42.108 | 89 | HLS.S30.T20HQJ.2025310T135659.v2.0 | G3852813761-LPCLOUD |
| 2025-11-06 14:11:45.951 | 79 | HLS.S30.T20HPJ.2025310T135659.v2.0 | G3852811084-LPCLOUD |
| 2025-11-11 14:11:57.146 | 88 | HLS.S30.T20HQJ.2025315T140101.v2.0 | G3864582711-LPCLOUD |
| 2025-11-11 14:12:01.000 | 81 | HLS.S30.T20HPJ.2025315T140101.v2.0 | G3864547407-LPCLOUD |
| 2025-11-13 14:12:01.335 | 1 | HLS.S30.T20HQJ.2025317T140111.v2.0 | G3865702683-LPCLOUD |
| 2025-11-13 14:12:05.182 | 0 | HLS.S30.T20HPJ.2025317T140111.v2.0 | G3865696365-LPCLOUD |
| 2025-11-16 14:11:42.756 | 82 | HLS.S30.T20HQJ.2025320T135659.v2.0 | G3868917632-LPCLOUD |
| 2025-11-16 14:11:46.596 | 86 | HLS.S30.T20HPJ.2025320T135659.v2.0 | G3869038651-LPCLOUD |
| 2025-11-21 14:11:56.207 | 55 | HLS.S30.T20HQJ.2025325T140101.v2.0 | G3877746108-LPCLOUD |
| 2025-11-21 14:12:00.061 | 55 | HLS.S30.T20HPJ.2025325T140101.v2.0 | G3877816547-LPCLOUD |
| 2025-11-26 14:11:32.702 | 0 | HLS.S30.T20HQJ.2025330T135659.v2.0 | G3885256743-LPCLOUD |
| 2025-11-26 14:11:34.100 | 0 | HLS.S30.T20HPJ.2025330T135659.v2.0 | G3885294633-LPCLOUD |

Los dos catálogos suman 12 días calendario distintos, con observaciones L30/S30 el mismo día y teselas vecinas. Por eso ni sumar las filas ni sumar 8+7 equivale a disponibilidad temporal independiente. En particular, el nombre S30 contiene hora de la adquisición fuente, mientras `time_start` corresponde a la observación de la tesela: se conservaron ambos, sin “corregir” su diferencia. [E1–E4]

### 5.3 Candidatos concretos, URLs y prueba de rango

Se seleccionaron dos HPJ de baja nubosidad del mismo día para probar acceso, **no para afirmar una anomalía temporal**:

| Campo | L30 | S30 |
|---|---|---|
| ID | `HLS.L30.T20HPJ.2025317T135627.v2.0` | `HLS.S30.T20HPJ.2025317T140111.v2.0` |
| Plataforma en STAC público | `landsat-8` | `sentinel-2a` |
| Inicio STAC UTC | `2025-11-13T13:56:27.128348Z` | `2025-11-13T14:12:05.182240Z` |
| `eo:cloud_cover` | 0.0 | 0.0 |
| Bbox STAC, ambos | `[-61.93512,-33.523106,-60.741346,-32.517519]` | El mismo |
| STAC público | HTTP 200, `Date 2026-11-15 02:09:15 GMT` | HTTP 200, `Date 2026-11-15 02:09:17 GMT` |
| GET rango B04 | HTTP 302, `Date 2026-11-15 02:09:16 GMT` | HTTP 302, `Date 2026-11-15 02:09:18 GMT` |
| Cuerpo leído del rango | 0 bytes | 0 bytes |

Metadatos efectivamente obtenidos: [STAC L30][E3] y [STAC S30][E4]. URLs HTTPS de bandas devueltas por CMR/STAC:

- [L30 rojo B04](https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-protected/HLSL30.020/HLS.L30.T20HPJ.2025317T135627.v2.0/HLS.L30.T20HPJ.2025317T135627.v2.0.B04.tif) — rango probado, redirección a login.
- [L30 NIR B05](https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-protected/HLSL30.020/HLS.L30.T20HPJ.2025317T135627.v2.0/HLS.L30.T20HPJ.2025317T135627.v2.0.B05.tif) — URL descubierta, bytes no solicitados.
- [L30 Fmask](https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-protected/HLSL30.020/HLS.L30.T20HPJ.2025317T135627.v2.0/HLS.L30.T20HPJ.2025317T135627.v2.0.Fmask.tif) — URL descubierta, bytes no solicitados.
- [S30 rojo B04](https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-protected/HLSS30.020/HLS.S30.T20HPJ.2025317T140111.v2.0/HLS.S30.T20HPJ.2025317T140111.v2.0.B04.tif) — rango probado, redirección a login.
- [S30 NIR B8A](https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-protected/HLSS30.020/HLS.S30.T20HPJ.2025317T140111.v2.0/HLS.S30.T20HPJ.2025317T140111.v2.0.B8A.tif) — URL descubierta, bytes no solicitados.
- [S30 Fmask](https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-protected/HLSS30.020/HLS.S30.T20HPJ.2025317T140111.v2.0/HLS.S30.T20HPJ.2025317T140111.v2.0.Fmask.tif) — URL descubierta, bytes no solicitados.

Ambas redirecciones tuvieron `Content-Type: application/json`, `Content-Length: 0`, destino `https://urs.earthdata.nasa.gov/oauth/authorize?...&app_type=401`. Se desactivó seguir redirecciones para no confundir una página de login con un TIFF. No se creó cuenta, no se enviaron credenciales y no se descargó una escena grande.

Prueba mínima reproducible, equivalente a la ejecutada; requiere `requests` y limita la lectura incluso si el servidor ignora `Range`:

```python
import requests

root = "https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-protected/"
examples = [
    ("HLSL30.020", "HLS.L30.T20HPJ.2025317T135627.v2.0"),
    ("HLSS30.020", "HLS.S30.T20HPJ.2025317T140111.v2.0"),
]
for collection, granule in examples:
    url = f"{root}{collection}/{granule}/{granule}.B04.tif"
    with requests.get(url, headers={"Range": "bytes=0-1023"},
                      allow_redirects=False, stream=True, timeout=60) as r:
        body = r.raw.read(1024)
        print(url, r.status_code, r.headers.get("Date"))
        print(r.headers.get("Location"), r.headers.get("Content-Range"))
        print("bytes leídos:", len(body), "magic:", body[:16].hex())
```

**Balance de evidencia:** descubrimiento HLS sí; descarga de reflectancia no; recorte espacial no; NDVI no; validación agronómica no. Un STAC o una miniatura RGB no sustituye las bandas cuantitativas y QA.

## 6. Comparación breve con Sentinel-2 nativo

### 6.1 Producto elegido para comparar

Para índices y comparación entre fechas, el candidato es **Sentinel-2 Level-2A / `S2MSI2A` / `sentinel-2-l2a`**, reflectancia de superficie BOA con clasificación de escena SCL y auxiliares. L1C contiene reflectancia TOA y es otro nivel de procesamiento; no sustituirlo silenciosamente por L2A. Los productos nativos se organizan en SAFE con bandas JP2 y metadatos; el ejemplo STAC probado confirmó esos assets. [C1–C4, E5, E6]

**Versiones:** Sentinel-2 usa processing baselines, independientes de la versión HLS. El producto 2025 probado es **N0511 / processorVersion 05.11**. La documentación vigente menciona PB 05.13 introducido en septiembre de 2026 para una corrección específica; eso no transforma el producto histórico probado en PB 05.13. Collection-1 refiere al reprocesamiento del archivo histórico. Registrar siempre el baseline del asset realmente utilizado. [C1, C3, E5]

**Escalado:** desde PB 04.00, para archivos L2A nativos se debe aplicar `(DN + BOA_ADD_OFFSET) / QUANTIFICATION_VALUE`, con parámetros del metadato y máscara no-data. No usar universalmente `DN/10000`. El STAC probado declaró `raster:scale=0.0001`, `raster:offset=-0.1`, `nodata=0` para B04. Sentinel Hub puede entregar reflectancia/harmonizeValues: es una transformación del servicio y no debe confundirse con los DN originales. [C2, C3, E6]

**Cobertura/frecuencia:** L1C es global desde 2015; la producción L2A alcanzó cobertura global el 13/12/2018. Argentina está cubierta, con evidencia de catálogo para el AOI en 2025. La revisita nominal publicada para la configuración de dos satélites es **5 días en el ecuador**, 2–3 días en latitudes medias por solapamiento, sin garantía de cielo despejado ni de esa frecuencia exacta en un lote. CDSE documenta una campaña adicional de S2A desde marzo de 2025 con duración prevista de un año; no se extrapola esa configuración temporal como garantía operativa a noviembre de 2026. [C1, C3, E5, E6]

**Latencia:** la FAQ CDSE da una expectativa de **24 horas desde sensing** para Sentinel-2, sujeta a operación/disponibilidad. En el caso puntual HPJ, `ContentDate.Start=2025-11-13T14:01:11.024000Z` y `PublicationDate=2025-11-13T19:37:54.511239Z`, aproximadamente **5 h 37 min** de diferencia de campos. Es un ejemplo de catálogo, no una distribución estadística ni un SLA, y el inicio de producto no coincide con la hora local de tesela usada por HLS. [C5, E5]

### 6.2 Comprobación adicional en el catálogo oficial CDSE

OData: filtro colección `SENTINEL-2`, nombre con `MSIL2A`, intersección con el mismo bbox mediante polígono WGS84 y día UTC 2025-11-13. HTTP 200, `@odata.count=2`, `Date: Sun, 15 Nov 2026 02:11:36 GMT`. [E5]

| Producto | ID OData | cloudCover % | PublicationDate UTC | Tamaño declarado, no descargado |
|---|---|---:|---|---:|
| `S2A_MSIL2A_20251113T140111_N0511_R067_T20HPJ_20251113T184121.SAFE` | `30fffb3f-5a89-4006-8e3f-15792a82a9b6` | 0.065919 | 2025-11-13 19:37:54.511239 | 1.144.678.095 bytes |
| `S2A_MSIL2A_20251113T140111_N0511_R067_T20HQJ_20251113T184121.SAFE` | `9a015f96-eac1-48ce-975f-8236c7d9ba71` | 0.157272 | 2025-11-13 19:37:22.605021 | 1.161.520.360 bytes |

Estos porcentajes pertenecen a la máscara/cadena Copernicus; no se interpretan como equivalentes exactos al `cloud_cover` HLS Fmask. El filtro de nube por tesela no evalúa automáticamente la nube del polígono de interés, limitación explícita de la documentación CDSE. [C2]

Reproducción del filtro OData, sin autenticación y sin descargar imágenes:

```python
import requests

filter_ = (
    "Collection/Name eq 'SENTINEL-2' and contains(Name,'MSIL2A') and "
    "OData.CSC.Intersects(area=geography'SRID=4326;POLYGON(("
    "-61.2 -33.3,-60.7 -33.3,-60.7 -32.8,-61.2 -32.8,-61.2 -33.3))') and "
    "ContentDate/Start ge 2025-11-13T00:00:00Z and "
    "ContentDate/Start lt 2025-11-14T00:00:00Z"
)
r = requests.get("https://catalogue.dataspace.copernicus.eu/odata/v1/Products",
                 params={"$filter": filter_, "$expand": "Attributes",
                         "$count": "true", "$top": 100}, timeout=90)
r.raise_for_status()
print(r.url, r.headers.get("Date"), r.json())
```

STAC oficial: [E6] respondió HTTP 200, `Date: Sun, 15 Nov 2026 02:12:19 GMT`, con los mismos dos productos. Asset HPJ `B04_10m`: JP2, `gsd=10`, forma `10980 × 10980`, tamaño declarado `116698440` bytes, enlace S3 con `auth:refs=["s3"]` y HTTPS alternativo con `auth:refs=["oidc"]`. Es descubrimiento de un asset, no descarga.

Prueba sin credenciales: GET con `Range: bytes=0-1023`, sin seguir redirecciones, a [producto HPJ vía OData](https://zipper.dataspace.copernicus.eu/odata/v1/Products(30fffb3f-5a89-4006-8e3f-15792a82a9b6)/$value). Resultado HTTP **401**, `Date: Sun, 15 Nov 2026 02:12:20 GMT`, cuerpo JSON con `code: DAT-ZIP-604`, `message: Token not found`. No se leyó JP2 ni SAFE, ni se calculó NDVI Sentinel-2. La prueba es de esa ruta de descarga nativa, no una afirmación sobre todos los servicios o mirrors posibles.

### 6.3 Elección resumida

| Criterio de demo | HLS v2 L30/S30 | Sentinel-2 L2A nativo |
|---|---|---|
| Manchas y series comparables | Ventaja: armonización OLI/MSI ya realizada | Sólo MSI; conservar baseline, QA y reflectancia consistente |
| Detalle rojo/NIR amplio | 30 m | Ventaja: B04/B08 a 10 m |
| Red-edge | Sólo S30, 30 m; no existe equivalente L30 | B05/B06/B07 a 20 m |
| Nubosidad/QA | Fmask y aerosoles | SCL/auxiliares; reglas distintas |
| Latencia publicada | Habitualmente 2–3 días | Expectativa CDSE 24 h; caso histórico ~5 h 37 min |
| Acceso comprobado sin credenciales | Metadatos sí, TIFF protegido no | Metadatos sí, descarga OData sin token no |
| Recorte para demo | AppEEARS o lectura COG autenticada, pendientes de probar | Process API autenticada o procesamiento local de bandas, pendientes de probar |
| Encaje en el desafío local | HLS está recomendado explícitamente | Comparación/alternativa partner Copernicus |
| Diagnóstico de plaga o navegación entre surcos | No demostrado / no adecuado | No demostrado / no adecuado |

La recomendación HLS no se basa en que Sentinel-2 carezca de datos para Rosario: **ambos tienen descubrimiento positivo**. Se basa en reducir decisiones de armonización para una demo con respaldo NASA y prioridades a escala de lote. Si se elige Sentinel-2 por detalle espacial, se debe declarar el cambio de producto y de bandas; no presentarlo como HLS de 10 m. [L2, H2–H5, C1–C5, E1–E6]

## 7. Bloqueos y cuestiones pendientes

1. **Bloqueo confirmado:** descarga HLS protegida sin Earthdata Login. El rango de 1 KiB no superó el control de acceso. No se conoce aquí la fracción QA válida de un lote.
2. **Bloqueo confirmado de la ruta probada:** descarga Sentinel-2 OData sin token. Las búsquedas OData/STAC sí funcionaron.
3. **Pendiente técnico:** recorte espacial y NDVI reales, control de máscaras/denominador, comparación entre fechas y verificación de coordenadas sobre un polígono de lote.
4. **Pendiente agronómico:** cultivo/lote real, estadio, plaga, ventana, muestreo base y protocolo de validación. No se infieren desde metadatos de adquisición.
5. **Incidencias de consulta documental:** algunas rutas NASA antiguas o peticiones con `requests` devolvieron 403, incluida la landing DOI y el enlace heredado de data-use-policy de CMR. La guía actual de uso/citación sí se obtuvo mediante webfetch [H7]; no se declara que esas rutas antiguas funcionaron. Los PDF oficiales se obtuvieron HTTP 200 y se extrajeron en memoria; el extractor inicial de webfetch entregaba binario, por lo que no se tomó ese binario como texto legible.

No se implementó aplicación, no se descargó una escena satelital completa, no se crearon cuentas y no se hicieron commits. La única entrega de investigación en el repositorio es este Markdown.

## Fuentes primarias y enlaces de evidencia

Todas consultadas para este informe fechado **2026-11-14**; conservar las fechas UTC discrepantes de las APIs indicadas arriba. Los enlaces E1–E6 son evidencia primaria de servicios ejecutados, cuyos campos relevantes quedan transcritos en el informe; una repetición futura puede reflejar revisiones de catálogo.

- **L1.** Sede local Rosario, sección agro: https://www.nasaspaceappschallenge.com/#agro — HLS recomendado en el eje Precisión; fuente del organizador local, no especificación técnica NASA.
- **L2.** PDF local *Desafíos AgTech Rosario 2026*, p. 7: https://www.nasaspaceappschallenge.com/docs/desafios-agtech-rosario-2026.pdf — frase sobre índices HLS para ubicar manchas.
- **H1.** NASA GSFC, *About HLS*: https://hls.gsfc.nasa.gov/about-hls/ — versión 2.0, mediana 2025, gratuidad y latencia; página muestra actualización 2026-04-10.
- **H2.** NASA GSFC, *Data Products*: https://hls.gsfc.nasa.gov/data-products/ — resolución, cobertura, frecuencia, grilla, productos y horizonte de menor latencia; muestra actualización 2026-04-10.
- **H3.** NASA GSFC, *Algorithms*: https://hls.gsfc.nasa.gov/algorithms/ — LaSRC, Fmask, QA, BRDF, resampling y correspondencia espectral.
- **H4.** NASA/LP DAAC, *HLS User Guide V2.0*, abril de 2026: https://lpdaac.usgs.gov/documents/1698/HLS_User_Guide_V2.pdf — 30 páginas PDF; tablas 6–9 y atributos globales, escalas, fill y QA.
- **H5.** NASA GSFC, *Data Access and Tools*: https://hls.gsfc.nasa.gov/data-access-and-tools/ — Earthdata Login, COG, S3, CMR y AppEEARS; muestra actualización 2026-04-10.
- **H6.** NASA Earthdata, *Data and Information Guidance*: https://www.earthdata.nasa.gov/engage/open-data-services-and-software/data-and-information-policy — política de acceso abierto y no discriminatorio.
- **H7.** NASA Earthdata, *Data Use and Citation Guidance*: https://www.earthdata.nasa.gov/engage/open-data-services-software-policies/data-use-guidance — CC0 por defecto bajo condiciones indicadas, datos de terceros, citas y reconocimiento.
- **H8.** NASA CMR, colecciones HLS v2 y UMM: https://cmr.earthdata.nasa.gov/search/collections.json?short_name=HLSL30&short_name=HLSS30&version=2.0&page_size=20 ; https://cmr.earthdata.nasa.gov/search/collections.umm_json?short_name=HLSL30&version=2.0 ; https://cmr.earthdata.nasa.gov/search/collections.umm_json?short_name=HLSS30&version=2.0 — IDs, DOI, fechas iniciales, plataformas, bandas, capacidades y UseConstraints/CollectionCitations.
- **C1.** Copernicus Data Space, *Sentinel-2*: https://documentation.dataspace.copernicus.eu/Data/SentinelMissions/Sentinel2.html — bandas/resoluciones, L1C/L2A, revisita nominal y campaña S2A.
- **C2.** CDSE, *Sentinel-2 L2A / Sentinel Hub*: https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/S2L2A.html — tabla de bandas, SCL, B10 excluida, filtros de nubosidad por tesela, unidades y harmonizeValues.
- **C3.** Copernicus SentiWiki, *S2 Products* y *S2 Processing*: https://sentiwiki.copernicus.eu/web/s2-products ; https://sentiwiki.copernicus.eu/web/s2-processing — cobertura global L2A, offsets desde PB 04.00, baselines y Collection-1.
- **C4.** CDSE, *OData* y *STAC*: https://documentation.dataspace.copernicus.eu/APIs/OData.html ; https://documentation.dataspace.copernicus.eu/APIs/STAC.html — filtros, productos, assets y token de descarga OData.
- **C5.** CDSE, *FAQ*: https://documentation.dataspace.copernicus.eu/FAQ.html — expectativa de disponibilidad Sentinel-2 de 24 h, uso comercial y avisos de atribución.
- **C6.** CDSE, *Quotas and Limitations*: https://documentation.dataspace.copernicus.eu/Quotas.html — free tier, PU, transferencia, ventanas y ampliaciones comerciales.
- **C7.** Comisión Europea, *Legal notice on the use of Copernicus Sentinel Data and Service Information*, PDF pp. 1–2: https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice ; términos CDSE que lo incorporan: https://dataspace.copernicus.eu/terms-and-conditions .
- **C8.** CDSE, registro y acceso S3: https://documentation.dataspace.copernicus.eu/Registration.html ; https://documentation.dataspace.copernicus.eu/APIs/S3.html — cuenta y credenciales.

[E1]: https://cmr.earthdata.nasa.gov/search/granules.json?short_name=HLSL30&version=2.0&bounding_box=-61.2%2C-33.3%2C-60.7%2C-32.8&temporal=2025-11-01T00%3A00%3A00Z%2C2025-11-30T23%3A59%3A59Z&page_size=2000&sort_key=start_date
[E2]: https://cmr.earthdata.nasa.gov/search/granules.json?short_name=HLSS30&version=2.0&bounding_box=-61.2%2C-33.3%2C-60.7%2C-32.8&temporal=2025-11-01T00%3A00%3A00Z%2C2025-11-30T23%3A59%3A59Z&page_size=2000&sort_key=start_date
[E3]: https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-public/HLSL30.020/HLS.L30.T20HPJ.2025317T135627.v2.0/HLS.L30.T20HPJ.2025317T135627.v2.0_stac.json
[E4]: https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-public/HLSS30.020/HLS.S30.T20HPJ.2025317T140111.v2.0/HLS.S30.T20HPJ.2025317T140111.v2.0_stac.json
[E5]: https://catalogue.dataspace.copernicus.eu/odata/v1/Products?%24filter=Collection%2FName+eq+%27SENTINEL-2%27+and+contains%28Name%2C%27MSIL2A%27%29+and+OData.CSC.Intersects%28area%3Dgeography%27SRID%3D4326%3BPOLYGON%28%28-61.2+-33.3%2C-60.7+-33.3%2C-60.7+-32.8%2C-61.2+-32.8%2C-61.2+-33.3%29%29%27%29+and+ContentDate%2FStart+ge+2025-11-13T00%3A00%3A00Z+and+ContentDate%2FStart+lt+2025-11-14T00%3A00%3A00Z&%24expand=Attributes&%24count=true&%24top=100
[E6]: https://stac.dataspace.copernicus.eu/v1/search?collections=sentinel-2-l2a&bbox=-61.2%2C-33.3%2C-60.7%2C-32.8&datetime=2025-11-13T00%3A00%3A00Z%2F2025-11-13T23%3A59%3A59Z&limit=2

- **E1.** Consulta CMR HLSL30 ejecutada: [URL exacta][E1].
- **E2.** Consulta CMR HLSS30 ejecutada: [URL exacta][E2].
- **E3.** STAC público L30 ejecutado: [URL exacta][E3].
- **E4.** STAC público S30 ejecutado: [URL exacta][E4].
- **E5.** Consulta OData Sentinel-2 L2A ejecutada: [URL exacta][E5].
- **E6.** Consulta STAC Sentinel-2 L2A ejecutada: [URL exacta][E6].
