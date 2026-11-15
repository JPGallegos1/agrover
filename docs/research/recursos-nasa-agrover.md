# NASA resources for Agrover: feasibility and limits

Local research date: **2026-11-14**. Some HTTP responses are dated **2026-11-15 UTC**, still November 14 in Argentina. Status: research completed within the authorized scope; source selection and product scope pending grilling.

## 1. Agreed scope and conclusion

The user agreed to research **HLS and NASA POWER**, comparing **Sentinel-2 L2A** as an alternative to HLS. The catalog's other resources were not investigated in depth. Accepting the research scope does not mean accepting those integrations into the MVP.

Recommendation pending acceptance:

- **HLS v2:** explore inspection priorities at patch scale, with independent baseline sampling. Historical scenes exist for the study area, but bands have not yet been downloaded and NDVI has not been calculated.
- **POWER:** provide historical/recent regional weather context. Access to real time series was verified without credentials; it is neither an in-field station nor an operational forecast.
- **Sentinel-2 L2A:** an alternative if retaining red/NIR detail at 10 m is decisive. Do not integrate both sources simultaneously without a demonstrated need.

These are preexisting open sources proposed for the event, not private or exclusive resources created for the hackathon. Their relevance to Agrover depends on scale, date and the agronomic question, beyond being listed in Resources. [F1, F2, H1, P1]

## 2. Alignment: the global brief and local tracks are different

### Official Field Shift brief, retrieved and read

Source: [Field Shift: Adapting Farms with NASA Data][F1]. The initial webfetch read failed. A GET using Python requests returned HTTP 200; the description was in Next.js rendering data. The JSON arrays in `self.__next_f.push(...)` were decoded and the HTML text extracted without executing scripts.

Evidence of retrieval: header `Date: Sun, 15 Nov 2026 02:23:24 GMT`. Page metadata: first publication `2026-09-17T14:22:15.778000Z`, last publication `2026-11-13T03:53:29.737029Z`. The event year was not confused with a previous edition.

Relevant excerpts from the brief:

> “Your challenge is to create a decision-support tool that uses NASA Earth observations along with local soil information, crop characteristics, and farmer priorities to help farmers explore rotation strategies that could strengthen soil health and adapt their farms to changing conditions.”

> “The goal is to help farmers explore crop-rotation options that may improve soil health and strengthen resilience to changing weather and water conditions.”

The text mentions opportunities for rotations that interrupt pest cycles. It also says **“You may compare at least three rotation strategies, including the existing rotation”**: this is a suggestion phrased with *may*, not recorded here as a mandatory requirement to deliver exactly three scenarios. Potential Considerations is explicitly presented as optional. [F1]

**Alignment conclusion:** monitoring pests with rovers is thematically related to agriculture and pests, but alone does not address the central objective of exploring rotations. Adding a NASA map does not demonstrate compliance. A decision is needed between preserving the use case and resolving its registration with the organizers, or expanding/reframing the product toward rotations; this research does not make that decision for the team.

### Rosario local document

The local page and PDF, p. 7, propose track **04: Automation, robotics, and weed and pest monitoring**, with HLS for locating patches and POWER for planning applications. Agrover shares robotics, local vision and monitoring, although it does not propose selective application. Track **05: Open innovation** allows broader solutions. The local website states that all projects choose an official challenge: changing local tracks does not automatically address the global brief. [F2, F3]

The local targets of reducing crop-protection products by 50%–90% **are not measured results or promises by Agrover**. The PDF allows simulation/mockups/a substantiated architecture without hardware; it requests a benefit metric against a baseline and a measurement method. Its stated submission format is up to seven slides or a video of up to thirty seconds and a public link; this is retained as guidance from the local document, without inferring other global rules. [F3, pp. 7, 9–10]

## 3. HLS and Sentinel-2: evidence and proposed choice

Details of products, bands, QA, licenses, authentication, queries and scene inventory are in [hls-sentinel2.md](hls-sentinel2.md). [H1]

| Aspect | HLS v2 | Native Sentinel-2 L2A |
|---|---|---|
| Relevant resolution | Harmonized reflectance at 30 m | Red B04 and broad NIR B08 at 10 m; red-edge and B8A at 20 m |
| Potential usefulness | Compare vigor/patches across Landsat and Sentinel observations | Greater red/NIR spatial detail if warranted by the signal |
| Tested availability | 30 granules in November 2025, 12 distinct calendar dates | Two L2A products on November 13, 2025 |
| Usable sky | Eight HLS granules with reported cloud ≤20%, on three dates | Low reported cloud cover in the two products found |
| Tested anonymous access | CMR and STAC yes; TIFF band redirects to Earthdata Login | Catalog yes; OData download returns 401 without a token |
| Documented latency | Usually 2–3 days | CDSE expectation of 24 h, not a guarantee of a clear image |
| Actual raster/NDVI in this research | Not obtained / not calculated | Not obtained / not calculated |

Discovery area: WGS84 bbox `[-61.2,-33.3,-60.7,-32.8]`. This is an area around Rosario, **not a confirmed agricultural field**. The three candidate HLS dates under the exploratory filter are November 13, 14 and 26, 2025. Low cloud cover across a tile does not establish valid pixels within a field. [H1, experiments E1–E6]

The HLS recommendation is based on harmonization and alignment with the local suggestion, not demonstrated agronomic superiority or an absence of Sentinel-2 for Argentina. The November 2025 data could support a historical replay labeled as such, not the current state in November 2026.

## 4. NASA POWER: verified characteristics

### Variables, coverage and scale

The `AG` community allows requesting meteorological parameters in analysis-ready formats, including JSON. The tested variables were:

| Alias | Variable | Returned unit |
|---|---|---|
| `T2M` | Temperature at 2 m | °C (`C` in the API) |
| `RH2M` | Relative humidity at 2 m | % |
| `WS2M` | Wind speed at 2 m | m/s |
| `PRECTOTCORR` | Corrected precipitation | mm/day |

Main meteorological source: **MERRA-2**, with recent continuation through **GEOS-IT**, assimilation/reanalysis models; not measurements from a station placed at the requested coordinates. Native meteorological resolution: **0.5° latitude × 0.625° longitude**. At 33° S this is approximately 56 × 58 km, an indicative geometric calculation, not field detail. POWER describes its values as cell averages. The GeoJSON response retains the requested point; that does not increase its spatial resolution. [P1, P2, P3]

The services allow hourly, daily, monthly and climatological series depending on the parameter. The tested daily query returns daily averages/values and does not describe instantaneous conditions. The daily meteorological archive starts in 1981 and extends to recent data; the documentation reports roughly two days of GEOS-IT latency, and the general meteorological FAQ states 2–3 days. This is not a forecast. The recent test below records availability at one point in time, not an SLA. [P1–P4]

The daily default is **LST, local solar time**, different from Argentina's UTC−3 civil time. The time standard must be explicitly retained when relating series to missions. The second test requested UTC. [P1, P5]

### Test A: historical, without credentials

WGS84 point: longitude `-60.95`, latitude `-33.05`, within the regional area of interest, without claiming it is a team field. Interval: November 1–7, 2025.

Exact query executed:

<https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M,RH2M,WS2M,PRECTOTCORR&community=AG&longitude=-60.95&latitude=-33.05&start=20251101&end=20251107&format=JSON>

Result: valid JSON response, `POWER Daily API`, version `v2.10.3`, sources `MERRA2, POWER`, `time_standard=LST`, fill `-999.0`, `messages=[]`. All four variables returned all seven days without fill. The webfetch read did not expose an HTTP timestamp; no invented timestamp is attributed to it. [P7]

| LST date | T2M °C | RH2M % | WS2M m/s | PRECTOTCORR mm/day |
|---|---:|---:|---:|---:|
| 2025-11-01 | 21.83 | 59.86 | 2.15 | 0.00 |
| 2025-11-02 | 22.83 | 61.72 | 1.15 | 0.00 |
| 2025-11-03 | 24.24 | 59.03 | 2.71 | 1.31 |
| 2025-11-04 | 20.84 | 74.94 | 3.45 | 20.72 |
| 2025-11-05 | 17.70 | 62.99 | 3.25 | 0.27 |
| 2025-11-06 | 16.54 | 55.99 | 3.65 | 0.00 |
| 2025-11-07 | 14.12 | 77.30 | 2.77 | 16.17 |

### Test B: recent availability and missing values

Same point, November 10–14, 2026 interval, requested in UTC:

<https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M%2CRH2M%2CWS2M%2CPRECTOTCORR&community=AG&longitude=-60.95&latitude=-33.05&start=20261110&end=20261114&format=JSON&time-standard=UTC>

Result with requests: **HTTP 200**, `Content-Type: application/json`, `Date: Sun, 15 Nov 2026 02:22:08 GMT`. API `v2.10.3`, sources `GEOSIT, POWER`, `time_standard=UTC`, fill `-999.0`, `messages=[]`. [P8]

| UTC date | T2M °C | RH2M % | WS2M m/s | PRECTOTCORR mm/day |
|---|---:|---:|---:|---:|
| 2026-11-10 | 21.09 | 53.37 | 2.89 | 0.60 |
| 2026-11-11 | 24.07 | 61.94 | 0.94 | 0.60 |
| 2026-11-12 | 26.71 | 60.13 | 2.34 | 0.00 |
| 2026-11-13 | 27.33 | 60.44 | 3.40 | 0.99 |
| 2026-11-14 | missing | missing | missing | missing |

The four missing values are literally `-999.0`, **not zeros or extreme weather**. HTTP 200 and `messages=[]` do not guarantee complete days. This response has data through November 13, but that does not establish that all parameters/locations are equally fresh. Recent data may be replaced as MERRA-2 is incorporated; retain the response, query date and provenance if results are compared later. [P2, P8]

### Access, costs, use and citations

- Both queries worked without an API key or account. No charge was identified for the tested routes; unlimited availability is not assumed, and no infrastructure was contracted.
- The daily endpoint allows up to twenty parameters in a point query; a regional query is limited to one parameter. HTTP 429 for excessive requests and a warning against repeatedly querying the same cell are documented. Cache and reuse regional data if several fields share the source, without inventing additional precision. [P1, P6]
- Cite POWER, service name, version and date. The guide requests acknowledgment of NASA Langley Research Center and the POWER project. These tests require **Daily v2.10.3**, rather than copying “Hourly” from the guide's example. No additional named license for the endpoint was identified on these pages; no invented license is assigned. General policy and third-party conditions are detailed in the HLS report. [P9, H1, §4]
- Current documentation offers other sources through different aliases. This research is limited to the four tested aliases: `PRECTOTCORR` is not presented here as IMERG, and SMAP/IMERG were not added to scope merely because they appear on a POWER page. [P2]

## 5. What usefulness was demonstrated and what remains hypothetical

| Claim | Status |
|---|---|
| Historical HLS/Sentinel-2 scenes exist for the area | Verified through catalogs |
| POWER series can be obtained for the regional point | Verified with real values |
| An operational NDVI map of an Agrover field already exists | No: authentication, raster, QA and polygon are missing |
| A vigor anomaly demonstrates a pest | No: nonspecific signal |
| An area without an anomaly needs no inspection | Unsupported: retain baseline sampling |
| POWER predicts the chosen pest | No: neither a pest nor an agronomic model has been selected |
| POWER determines safe application wind or traversability | No: scale/latency do not equal current local verification |
| NASA/Sentinel enable between-row navigation | No: resolution and time lag do not support that function |
| Agrover saves hours or reduces inputs by a specific percentage | Hypothesis: requires a baseline and pilot |

Early vegetation may share a pixel with bare soil; neither 30 m nor 10 m guarantees detection of small symptoms. Before using anomalies as priorities, verify that the signal exists at the relevant growth stage and affected-patch size. [H1, §2]

## 6. Minimum next evidence and conditions that would change the decision

1. **Challenge alignment:** resolve with the team whether to preserve pest monitoring and consult the organizers about registration, or pursue the rotation objective. The official description is already verified: do not ask the user to research it again.
2. **Agronomic case:** choose crop, observable finding, decision window and rover travel conditions. Side-facing and 360° cameras remain open; NASA does not determine that choice.
3. **Authentic satellite subset:** with Earthdata Login and an identified demonstration polygon, obtain red/NIR/QA for two or more dates, record the valid fraction, process it and review whether the variation is interpretable. Do not request passwords in chat.
4. **Criterion for switching from HLS to Sentinel-2:** evidence that 30 m dilutes relevant areas and 10 m retains a useful signal, with valid imagery and viable processing. Preferring a smaller number is not enough.
5. **Criterion for removing satellite priorities:** no useful imagery in the window, sparse vegetation, an uninterpretable signal or no relationship to the early-monitoring objective. Retain baseline sampling and transparent context; do not replace missing data with an unlabeled invented map.
6. **Criterion for retaining POWER:** that regional context improves a user decision or explanation. If it merely decorates the dashboard, postpone integration. A temperature/humidity model requires support and specific validation before being labeled “pest risk.”
7. **Later pilot:** compare a baseline route against a baseline route plus priorities, with comparable sampling budgets and agronomic confirmation; measure confirmed findings, omissions and total human time. Separate mission time, human hours and quality; do not turn a simulation into field efficacy.

These steps are recommendations for deciding and validating, not authorized implementation or accepted decisions. The requested technical research is complete; pixel extraction and agronomic validation are bounded later stages.

## Primary sources and evidence

- **F1.** Official Field Shift description, Objectives and Resources: <https://www.spaceappschallenge.org/2026/challenges/adapting-farms-with-nasa-data/>. GET and embedded-data extraction tested; method and date documented above.
- **F2.** Local organizer: <https://www.nasaspaceappschallenge.com/#agro>.
- **F3.** Local document: <https://www.nasaspaceappschallenge.com/docs/desafios-agtech-rosario-2026.pdf>, text and pages supplied by the user, matching the HLS researcher's excerpt.
- **H1.** [HLS/Sentinel-2 research with NASA/Copernicus sources, CMR/CDSE queries and access tests](hls-sentinel2.md).
- **P1.** Daily API, maximum parameters, formats and LST: <https://power.larc.nasa.gov/docs/services/api/temporal/daily/>.
- **P2.** Meteorological sources, native grid, GEOS-IT/MERRA-2, latency and regional wind: <https://power.larc.nasa.gov/docs/methodology/data/sources_meteorology/>.
- **P3.** Methodology and processing versions: <https://power.larc.nasa.gov/docs/methodology/>.
- **P4.** Resolution, quality and latency: <https://power.larc.nasa.gov/docs/faqs/data/>.
- **P5.** Time standards: <https://power.larc.nasa.gov/docs/faqs/other/>; variables by height: <https://power.larc.nasa.gov/docs/faqs/meteorology/>.
- **P6.** API and codes 200/422/429: <https://power.larc.nasa.gov/docs/services/api/>.
- **P7.** Historical query executed: <https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M,RH2M,WS2M,PRECTOTCORR&community=AG&longitude=-60.95&latitude=-33.05&start=20251101&end=20251107&format=JSON>.
- **P8.** Recent query executed: <https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M%2CRH2M%2CWS2M%2CPRECTOTCORR&community=AG&longitude=-60.95&latitude=-33.05&start=20261110&end=20261114&format=JSON&time-standard=UTC>.
- **P9.** POWER references and attribution: <https://power.larc.nasa.gov/docs/referencing/>.

[F1]: https://www.spaceappschallenge.org/2026/challenges/adapting-farms-with-nasa-data/
[F2]: https://www.nasaspaceappschallenge.com/#agro
[F3]: https://www.nasaspaceappschallenge.com/docs/desafios-agtech-rosario-2026.pdf
[H1]: hls-sentinel2.md
[P1]: https://power.larc.nasa.gov/docs/services/api/temporal/daily/
[P2]: https://power.larc.nasa.gov/docs/methodology/data/sources_meteorology/
[P3]: https://power.larc.nasa.gov/docs/methodology/
[P4]: https://power.larc.nasa.gov/docs/faqs/data/
[P5]: https://power.larc.nasa.gov/docs/faqs/other/
[P6]: https://power.larc.nasa.gov/docs/services/api/
[P7]: https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M,RH2M,WS2M,PRECTOTCORR&community=AG&longitude=-60.95&latitude=-33.05&start=20251101&end=20251107&format=JSON
[P8]: https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M%2CRH2M%2CWS2M%2CPRECTOTCORR&community=AG&longitude=-60.95&latitude=-33.05&start=20261110&end=20261114&format=JSON&time-standard=UTC
[P9]: https://power.larc.nasa.gov/docs/referencing/
