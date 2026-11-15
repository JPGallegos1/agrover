# Agrover: HLS v2 and comparison with Sentinel-2

**Report consultation date: 2026-11-14**, according to the environment and assignment. The main experiments' HTTP responses recorded **2026-11-15, approximately 02:08–02:12 UTC**; their original timestamps are retained below. This is consistent with the date change between UTC and Argentina (UTC−3), but the requested date is not replaced and the evidence is not altered.

## 1. Conclusion for choosing the demo's source

**Recommendation: use HLS v2.0 (HLSL30 + HLSS30) as the main source of sampling priorities at the scale of within-field patches.** It offers harmonized surface reflectance at 30 m, a common grid, QA and actual verified discovery over the proposed area. It matches the local challenge's suggestion: “HLS (vegetation indices to locate patches within a field).” Sentinel-2 L2A is an alternative if the decisive objective is retaining 10 m red/NIR detail, with greater attention to per-band resolution, masks and baselines. This is a technical recommendation for a demo, pending the team's decision; **it is neither an agreed selection nor a validation of agronomic efficacy**. [L1, L2, H1–H5, C1–C3]

Main empirical result:

- CMR, November 2025, bbox `[-61.2, -33.3, -60.7, -32.8]`: **16 HLSL30 and 14 HLSS30 granules**, version `2.0`, in tiles `20HPJ` and `20HQJ` intersecting the area. These are **30 granules**, not 30 dates or 30 useful observations of the entire bbox. [E1, E2]
- There are candidates with `cloud_cover` of **0–1%**; an exploratory ≤20% filter retains **8 granules on 3 dates**: November 13, 14 and 26. That threshold is illustrative, not a validated agronomic criterion. [E1, E2]
- **Verified metadata:** CMR JSON and two public HLS STACs returned HTTP 200 without credentials. [E1–E4]
- **HLS raster not obtained:** two `Range: bytes=0-1023` requests for red bands returned HTTP 302 to Earthdata Login, with 0 body bytes. There was no HTTP 206, spatial subset or pixel reading. [E3, E4; experiment §5]
- **NDVI not calculated.** The correct calculation procedure is documented without presenting a formula as an executed result.
- For comparison, the official CDSE catalog returned two Sentinel-2 L2A products for November 13, 2025; the attempted HPJ product download without a token returned **HTTP 401, `Token not found`**. [E5, E6; §6]

**Completion criterion for a future scientific demo:** obtain a small authentic red, NIR and QA subset; verify useful field coverage; calculate and retain the index with its provenance. Until then, the demonstrated achievement is discovery and traceability, not an operational NDVI map.

## 2. Scope and interpretation limits

Supplied context: Agrover proposes T.A.T.U. ground rovers with local RoVertito AI, georeferenced photos and agronomist validation. Early-sown maize is a candidate; no pest or phenological window was selected. This report investigates only HLS and its comparison with Sentinel-2. The local page and PDF, page 7, justify the proposed use of HLS for patches; **they do not demonstrate that an index detects a specific pest**. [L1, L2]

Design interpretation, derived from what these products measure:

- Bands measure reflectance and indices summarize spectral responses; **an anomaly does not identify its cause**. A priority map means “inspect here,” not “pest detected.” Confirmation belongs to sampling and the agronomist. [H2–H4, C1, C2]
- **Absence of anomalies does not imply absence of pests.** Sensitivity, specificity, threshold, lead time or efficacy have not been validated for a species or maize growth stage.
- In an early-stage crop, an observation may mix crop and bare soil. An HLS pixel nominally represents 900 m²; a 10 m Sentinel-2 pixel, 100 m²; a 20 m red-edge pixel, 400 m². These are geometric areas calculated from pixel size, not guarantees of a minimum detectable object. [H2, C2]
- A change can also reflect management, uneven emergence, soil, water, atmosphere, shadows or edges. A field polygon, comparable dates and QA review are therefore needed; change is not attributed to a pest here.
- Satellite priorities **complement baseline sampling**, which must continue to include areas without anomalies. A sampling strategy biased toward anomalies is not presented as proof of pest absence elsewhere.
- **Neither source supports between-row navigation**, obstacle recognition or locating insects/leaves. This is a scale-based conclusion: 10–30 m and delayed observations do not provide the current local geometry the rover would need. [H2, H5, C2, C5]

## 3. HLS: product, bands and availability

### 3.1 Verified products and versions

| Property | HLSL30 v2.0 | HLSS30 v2.0 |
|---|---|---|
| Origin | Landsat 8/9 OLI/TIRS | Sentinel-2 MSI; current catalog includes A/B/C |
| Main product | NBAR surface reflectance; includes thermal TOA brightness temperature bands | NBAR surface reflectance; common bands adjusted to the OLI bandpass |
| Output grid | 30 m, modified UTM/MGRS | Same, 30 m |
| Distribution | Separate COG per band, Fmask and four angle bands | Separate COG per band, Fmask and four angle bands |
| Spectral assets in the example STAC | **10**; the CMR collection summary says 11, a discrepancy documented below | 13 |
| CMR collection temporal start | 2013-04-11 | 2015-11-28 |
| Collection concept ID | `C2021957657-LPCLOUD` | `C2021957295-LPCLOUD` |
| DOI | `10.5067/HLS/HLSL30.002` | `10.5067/HLS/HLSS30.002` |

Sources: NASA HLS and CMR collection response. Temporal starts refer to the collection; they do not guarantee a useful image at every location from that day. `2.0` in CMR, `.020` in the distribution directory and `.v2.0` in the name correspond to these collections; they are not three different scientific versions. [H1–H5, H8]

**L30 documentary count discrepancy:** the CMR collection summary states “11 bands,” but the L30 STAC actually consulted lists **10 spectral assets**: `B01,B02,B03,B04,B05,B06,B07,B09,B10,B11`, plus QA and angles. There is no panchromatic B08 in that inventory. The S30 STAC lists 13: `B01,B02,B03,B04,B05,B06,B07,B08,B09,B10,B11,B12,B8A`. Prepare downloads using the actual asset inventory and guide, rather than inferring a missing file from the summary wording. This check counts metadata keys, not bands opened as rasters. [H4, H8, E3, E4]

HLS applies LaSRC atmospheric correction, cloud/shadow masking, co-registration, BRDF normalization and spectral adjustment of common bands. **S30 is not simply downloaded, downsampled Sentinel-2 L2A:** it starts from L1C and uses the HLS pipeline; native L2A uses the Copernicus/Sen2Cor pipeline. They must not be mixed as if identical. [H3, H4, C1, C2]

Nominal 110 km tiles have an actual side length of 109,800 m and overlap. HLS uses negative northing in the Southern Hemisphere, without a 10,000,000 m false northing; this differs from the native Sentinel-2 convention. The tested HLS STACs showed `proj:epsg=32620`, upper northing `-3600000` and shape `3660 × 3660`; the native Sentinel-2 STAC declared `EPSG:32720`, northing `6400000` and `10980 × 10980` at 10 m. Do not correct that difference by blindly adding/shifting coordinates: use the product's CRS and transform. [H2, E3, E4, E6]

### 3.2 Relevant bands: avoid false equivalences

| Quantity | HLS L30 | HLS S30 | Native Sentinel-2 |
|---|---|---|---|
| Blue | B02, 30 m | B02, 30 m | B02, 10 m |
| Green | B03, 30 m | B03, 30 m | B03, 10 m |
| Red | B04, 30 m | B04, 30 m | B04, 10 m |
| Comparable OLI/MSI NIR | **B05**, 30 m | **B8A**, 30 m | B8A, **20 m** |
| Broad MSI NIR | No direct L30 equivalent | B08, 30 m; not adjusted to the OLI bandpass | B08, **10 m** |
| Red-edge | **Unavailable in L30** | B05/B06/B07, 30 m; retain MSI response | B05/B06/B07, **20 m** |
| SWIR 1/2 | B06/B07, 30 m | B11/B12, 30 m | B11/B12, **20 m** |

The same code does not always mean the same thing: **B05 is NIR in L30 and red-edge in S30**. For a harmonized HLS NDVI series, use red B04 and NIR B05 in L30, B8A in S30. A Sentinel-2 B08/B04 NDVI at 10 m retains more detail, but uses broad NIR and is not exactly the same spectral selection as the harmonized B8A/B04 pair. [H3, H4, C2]

The Sentinel-2 mission has 13 bands: four at 10 m, six at 20 m and three at 60 m. **Not all bands are 10 m.** L2A excludes cirrus B10 from its BOA reflectance; do not confuse “13 instrument bands” with 13 L2A reflectance bands. HLS may distribute atmospheric/TOA bands in addition to surface-reflectance bands: not all its bands are vegetation indices or interchangeable SR either. [H2, H8, C1, C2]

### 3.3 Argentina coverage and frequency: three different clocks

1. **Coverage:** NASA states that HLS v2 covers global land except Antarctica, with polar and acquisition limitations. Continental Argentina/Rosario falls within it; the CMR query provides specific evidence for November 2025. The global collection bbox `[-180,-90,180,90]` must not be interpreted as valid data at every pixel. [H2, H8, E1, E2]
2. **Revisit/observation opportunity:** the consulted official sources use different statistics. The CMR description says global observations every **1.6 days**; Data Products advertises a **1.4-day average**; About HLS reports a **global median of 2 days in 2025** with five satellites. These are not forced into one figure, nor is any converted into an SLA for Rosario. [H1, H2, H8]
3. **Useful image:** clouds, shadows, aerosols, no-data, partial field coverage and time of year reduce the series. The test had 30 granules on 12 distinct calendar days, but only 8 granules on 3 dates with `cloud_cover ≤20 %`; within-field QA has not yet been evaluated. [H2–H4, E1, E2]
4. **Publication latency:** standard HLS v2 states typically **2–3 days from acquisition**, depending on inputs and auxiliary data. This is not instantaneous monitoring. The documentation mentions a future reduction to six hours, still under development with initial delivery expected in 2027; **it is not assumed available for this November 2026 demo**. [H1, H2, H5]

The difference between acquisition and CMR `updated` does not prove initial latency: a metadata update may occur later. Example: L30 HPJ from November 13 has `time_start=2025-11-13T13:56:27.128Z` and `updated=2025-11-15T07:12:08.994Z`; they are retained as distinct fields, not as a certified measurement of delivery time. [E1]

### 3.4 QA and NDVI: documented procedure, not yet executed

The April 2026 v2 guide defines reflectance as `int16`, scale **0.0001**, fill **−9999**; Fmask has fill **255**. Those values must be excluded before calculations. Fmask v2 is bit-packed: cloud bit 1, cloud/shadow adjacency bit 2, shadow bit 3, snow/ice bit 4, water bit 5 and aerosol level bits 6–7. Cirrus bit 0 is reserved and unused in v2. Bits may coexist. NASA advises against high aerosols and documents a 150 m dilation around cloud/shadow. [H3, H4, tables 6–9]

For a later subset:

1. Select a field polygon and dates, subset **red + NIR + Fmask** on the same grid; review valid pixels within the polygon and mixed edges.
2. Apply fill, QA and metadata scales; convert to floating point before subtraction/addition; state how adjacency, water and aerosols were handled.
3. Calculate `NDVI = (rho_NIR - rho_rojo) / (rho_NIR + rho_rojo)`, with a valid nonzero denominator; L30 B05/B04, S30 B8A/B04. A common multiplicative factor cancels, but does not justify omitting masks or treating fill as reflectance.
4. Retain acquisition date, processing/versions, tile, bands, polygon, useful fraction, QA rules and DOI. A temporal comparison requires more than one useful date and crop/management context.

This produces no NDVI or anomaly map here: **no pixels were obtained**. Nor was soil–crop mixing quantified or maize detected in the bbox.

## 4. Access, authentication, cost and attribution

### HLS

- **Discovery:** CMR/CMR-STAC and public metadata; no login at the tested endpoints. [H5, E1–E4]
- **Scientific HTTPS download:** Earthdata Login required according to NASA and confirmed by OAuth redirection in the test. “Open and free” does not mean “anonymous download of every asset.” [H5; §5]
- **COG/ranges:** the format allows efficient partial reads with compatible tools, but does not remove authentication. A byte range is not yet a decoded spatial subset. [H4, H5]
- **NASA S3:** storage in AWS `us-west-2`; direct access with validated temporary credentials and from the same region according to service links. No credentials were requested. [H5, E1–E4]
- **Service-based subsetting:** NASA documents AppEEARS for HLS L30/S30 with spatial, temporal and band selection, without handling the whole tile. This is a planned route, not tested here; it requires authenticated access. CMR is not assumed to be a subsetting service: the consulted collections declared `has_spatial_subsetting=false` and did not enable those capabilities in Harmony. [H5, H8]
- **Price:** NASA states that HLS is freely available; no purchase price for the data or standard download fee was identified. Calculating NDVI locally does not require purchasing a data license. This does not mean free infrastructure: compute, storage and transfer in a contracted environment have their own costs; no services were priced or provisioned. [H1, H5, H6]
- **License:** CMR `UseConstraints.LicenseURL` points to NASA policy, not an additional specific SPDX-named license. NASA guidance establishes CC0 by default for unrestricted data from NASA-led missions and requires respecting third-party data licenses. For HLS S30, also retain Copernicus attribution for modified data; do not label all HLS without qualification as if it lacked international provenance. [H6–H8, C7]
- **Recommended attribution:** cite every DOI used, provider NASA LP DAAC, version, granules and access date. For S30/Sentinel derivatives, add `Contains modified Copernicus Sentinel data [2025]` if using 2025 acquisitions. The data year and consultation year are recorded separately. No NASA endorsement of the project is implied. [H6–H8, C7]

Dataset reference constructed from CMR citations: **Neigh, C.; Ju, J.; Roger, J.-C.; Skakun, S.; Vermote, E.; Claverie, M.; Dungan, J.; Yin, Z.; Freitag, B.; Justice, C. (2021). HLS Operational Land Imager Surface Reflectance and TOA Brightness Daily Global 30m v2.0. NASA LP DAAC. https://doi.org/10.5067/HLS/HLSL30.002.** For S30: same creators, year/provider, title **HLS Sentinel-2 Multi-spectral Instrument Surface Reflectance Daily Global 30m v2.0**, https://doi.org/10.5067/HLS/HLSS30.002. Report access date: 2026-11-14; HTTP UTC timestamps recorded in §5. [H8]

### Sentinel-2 / Copernicus Data Space Ecosystem

- OData/STAC catalogs consulted without authentication. Downloading products through OData requires a token; S3 credentials are generated through a CDSE account. Sentinel Hub Process API also uses authentication and allows requesting area, bands and processed output. No account was created and no authenticated processing was tested. [C2–C4, C8, E5, E6]
- Sentinel data have **free, full and open** access. The legal notice allows reproduction, distribution, public communication, adaptation and combination; the FAQ confirms commercial services. Do not confuse the Sentinel data license with restrictions on other portal content, the forum or datasets outside this research. [C5–C7]
- The CDSE free tier has quotas: the consulted page publishes **10,000 requests and 10,000 PU/month** for Sentinel Hub, and **12 TB** of IAD transfer within a rolling 30-day window for data access. Exceeding quotas does not establish a per-image price; there are limits, throttling and commercial options to expand resources. These are service conditions at the consultation date, not a universal rate or a guarantee of permanence. [C6]
- Legal-notice attribution: original data communicated/distributed, **`Copernicus Sentinel data [Year]`**; adapted/modified data, **`Contains modified Copernicus Sentinel data [Year]`**. Also retain SAFE product, baseline, date and own processing. [C7]

## 5. Actual HLS experiment in CMR

### 5.1 Parameters, response and reproducibility

- WGS84 coordinates, **west, south, east, north** order: `-61.2,-33.3,-60.7,-32.8`.
- Inclusive UTC interval queried: `2025-11-01T00:00:00Z,2025-11-30T23:59:59Z`.
- Collections `HLSL30` and `HLSS30`, `version=2.0`, no cloud filter; `page_size=2000`, `sort_key=start_date`.
- HTTP 200 for both; `CMR-Hits` **16** and **14**, matching the number actually returned. No truncation/pending page for these queries.
- `Date` headers: `Sun, 15 Nov 2026 02:08:49 GMT` and `Sun, 15 Nov 2026 02:08:50 GMT`.
- `feed.updated`: `2026-11-15T02:08:49.397Z` and `2026-11-15T02:08:49.992Z`. Those response timestamps are not acquisition dates.

Exact queries: [E1] and [E2]. The following code reproduces discovery and only prints results; **it does not download bands or write files**. It uses Python's standard library:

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
    assert len(entries) == hits, "Paginate before declaring the count complete"
    print("feed.updated", payload["feed"].get("updated"))
    for e in entries:
        print(e["id"], e["title"], e["time_start"], e.get("cloud_cover"))
        for link in e.get("links", []):
            if not link.get("inherited") and link["href"].startswith("https://"):
                print(" ", link["rel"], link["href"])
```

The bbox is a discovery area around Rosario, **not a confirmed maize-field polygon**. A granule's geographic intersection does not prove complete valid coverage of that bbox either; edges and no-data may exist. [H2–H4, E1–E4]

### 5.2 Complete returned inventory

The cloud column reproduces CMR `cloud_cover` as a percentage, without recalculation. The HLS guide defines its `CLOUD_COVERAGE` attribute as the percentage of cloud and shadow based on Fmask in the observation; it is not a field's useful fraction. A reported 0 does not prove zero invalid pixels in the AOI. Dates: UTC `time_start`; names retained literally. [H4, E1, E2]

#### HLSL30: 16 granules, 8 calendar dates

| UTC date/time | Cloud % | Granule ID | CMR concept ID |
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

#### HLSS30: 14 granules, 7 calendar dates

| UTC date/time | Cloud % | Granule ID | CMR concept ID |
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

The two catalogs span 12 distinct calendar days, with same-day L30/S30 observations and neighboring tiles. Thus neither summing rows nor adding 8+7 equals independent temporal availability. In particular, the S30 name contains the source acquisition time, while `time_start` corresponds to the tile observation: both were retained without “correcting” their difference. [E1–E4]

### 5.3 Specific candidates, URLs and range test

Two low-cloud HPJ granules from the same day were selected to test access, **not to claim a temporal anomaly**:

| Field | L30 | S30 |
|---|---|---|
| ID | `HLS.L30.T20HPJ.2025317T135627.v2.0` | `HLS.S30.T20HPJ.2025317T140111.v2.0` |
| Platform in public STAC | `landsat-8` | `sentinel-2a` |
| STAC start UTC | `2025-11-13T13:56:27.128348Z` | `2025-11-13T14:12:05.182240Z` |
| `eo:cloud_cover` | 0.0 | 0.0 |
| STAC bbox, both | `[-61.93512,-33.523106,-60.741346,-32.517519]` | Same |
| Public STAC | HTTP 200, `Date 2026-11-15 02:09:15 GMT` | HTTP 200, `Date 2026-11-15 02:09:17 GMT` |
| B04 range GET | HTTP 302, `Date 2026-11-15 02:09:16 GMT` | HTTP 302, `Date 2026-11-15 02:09:18 GMT` |
| Range body read | 0 bytes | 0 bytes |

Metadata actually obtained: [L30 STAC][E3] and [S30 STAC][E4]. HTTPS band URLs returned by CMR/STAC:

- [L30 red B04](https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-protected/HLSL30.020/HLS.L30.T20HPJ.2025317T135627.v2.0/HLS.L30.T20HPJ.2025317T135627.v2.0.B04.tif) — range tested, redirected to login.
- [L30 NIR B05](https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-protected/HLSL30.020/HLS.L30.T20HPJ.2025317T135627.v2.0/HLS.L30.T20HPJ.2025317T135627.v2.0.B05.tif) — URL discovered, bytes not requested.
- [L30 Fmask](https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-protected/HLSL30.020/HLS.L30.T20HPJ.2025317T135627.v2.0/HLS.L30.T20HPJ.2025317T135627.v2.0.Fmask.tif) — URL discovered, bytes not requested.
- [S30 red B04](https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-protected/HLSS30.020/HLS.S30.T20HPJ.2025317T140111.v2.0/HLS.S30.T20HPJ.2025317T140111.v2.0.B04.tif) — range tested, redirected to login.
- [S30 NIR B8A](https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-protected/HLSS30.020/HLS.S30.T20HPJ.2025317T140111.v2.0/HLS.S30.T20HPJ.2025317T140111.v2.0.B8A.tif) — URL discovered, bytes not requested.
- [S30 Fmask](https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-protected/HLSS30.020/HLS.S30.T20HPJ.2025317T140111.v2.0/HLS.S30.T20HPJ.2025317T140111.v2.0.Fmask.tif) — URL discovered, bytes not requested.

Both redirects had `Content-Type: application/json`, `Content-Length: 0`, destination `https://urs.earthdata.nasa.gov/oauth/authorize?...&app_type=401`. Following redirects was disabled to avoid mistaking a login page for a TIFF. No account was created, no credentials were sent and no large scene was downloaded.

Minimal reproducible test, equivalent to the one executed; requires `requests` and limits the read even if the server ignores `Range`:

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
        print("bytes read:", len(body), "magic:", body[:16].hex())
```

**Evidence balance:** HLS discovery yes; reflectance download no; spatial subset no; NDVI no; agronomic validation no. A STAC or RGB thumbnail does not replace quantitative bands and QA.

## 6. Brief comparison with native Sentinel-2

### 6.1 Product chosen for comparison

For indices and comparison between dates, the candidate is **Sentinel-2 Level-2A / `S2MSI2A` / `sentinel-2-l2a`**, BOA surface reflectance with SCL scene classification and auxiliary data. L1C contains TOA reflectance and is a different processing level; do not silently substitute it for L2A. Native products are organized in SAFE with JP2 bands and metadata; the tested STAC example confirmed those assets. [C1–C4, E5, E6]

**Versions:** Sentinel-2 uses processing baselines, independent of the HLS version. The tested 2025 product is **N0511 / processorVersion 05.11**. Current documentation mentions PB 05.13, introduced in September 2026 for a specific correction; that does not turn the tested historical product into PB 05.13. Collection-1 refers to reprocessing the historical archive. Always record the baseline of the asset actually used. [C1, C3, E5]

**Scaling:** from PB 04.00 onward, native L2A files require `(DN + BOA_ADD_OFFSET) / QUANTIFICATION_VALUE`, using metadata parameters and a no-data mask. Do not universally use `DN/10000`. The tested STAC declared `raster:scale=0.0001`, `raster:offset=-0.1`, `nodata=0` for B04. Sentinel Hub may deliver reflectance/harmonizeValues: this is a service transformation and must not be confused with original DNs. [C2, C3, E6]

**Coverage/frequency:** L1C has been global since 2015; L2A production reached global coverage on December 13, 2018. Argentina is covered, with catalog evidence for the AOI in 2025. The published nominal revisit for the two-satellite configuration is **5 days at the equator**, 2–3 days at mid-latitudes through overlap, without guaranteeing clear skies or that exact frequency at a field. CDSE documents an additional S2A campaign from March 2025 with an expected one-year duration; that temporary configuration is not extrapolated as an operational guarantee for November 2026. [C1, C3, E5, E6]

**Latency:** the CDSE FAQ gives an expectation of **24 hours from sensing** for Sentinel-2, subject to operations/availability. In the specific HPJ case, `ContentDate.Start=2025-11-13T14:01:11.024000Z` and `PublicationDate=2025-11-13T19:37:54.511239Z`, approximately **5 h 37 min** between fields. This is a catalog example, not a statistical distribution or SLA, and product start does not match the tile-local time used by HLS. [C5, E5]

### 6.2 Additional check in the official CDSE catalog

OData: filter on collection `SENTINEL-2`, name containing `MSIL2A`, intersection with the same bbox through a WGS84 polygon and UTC day 2025-11-13. HTTP 200, `@odata.count=2`, `Date: Sun, 15 Nov 2026 02:11:36 GMT`. [E5]

| Product | OData ID | cloudCover % | PublicationDate UTC | Reported size, not downloaded |
|---|---|---:|---|---:|
| `S2A_MSIL2A_20251113T140111_N0511_R067_T20HPJ_20251113T184121.SAFE` | `30fffb3f-5a89-4006-8e3f-15792a82a9b6` | 0.065919 | 2025-11-13 19:37:54.511239 | 1,144,678,095 bytes |
| `S2A_MSIL2A_20251113T140111_N0511_R067_T20HQJ_20251113T184121.SAFE` | `9a015f96-eac1-48ce-975f-8236c7d9ba71` | 0.157272 | 2025-11-13 19:37:22.605021 | 1,161,520,360 bytes |

These percentages belong to the Copernicus mask/pipeline; they are not interpreted as exact equivalents of HLS Fmask `cloud_cover`. The tile-level cloud filter does not automatically evaluate clouds over the polygon of interest, an explicit limitation in CDSE documentation. [C2]

Reproduction of the OData filter, without authentication or image downloads:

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

Official STAC: [E6] returned HTTP 200, `Date: Sun, 15 Nov 2026 02:12:19 GMT`, with the same two products. HPJ asset `B04_10m`: JP2, `gsd=10`, shape `10980 × 10980`, reported size `116698440` bytes, S3 link with `auth:refs=["s3"]` and alternative HTTPS with `auth:refs=["oidc"]`. This is asset discovery, not a download.

Credential-free test: GET with `Range: bytes=0-1023`, without following redirects, to the [HPJ product via OData](https://zipper.dataspace.copernicus.eu/odata/v1/Products(30fffb3f-5a89-4006-8e3f-15792a82a9b6)/$value). Result: HTTP **401**, `Date: Sun, 15 Nov 2026 02:12:20 GMT`, JSON body with `code: DAT-ZIP-604`, `message: Token not found`. No JP2 or SAFE was read, nor was Sentinel-2 NDVI calculated. The test concerns that native download route, not every possible service or mirror.

### 6.3 Choice summary

| Demo criterion | HLS v2 L30/S30 | Native Sentinel-2 L2A |
|---|---|---|
| Patches and comparable series | Advantage: OLI/MSI harmonization already performed | MSI only; retain baseline, QA and consistent reflectance |
| Red/broad NIR detail | 30 m | Advantage: B04/B08 at 10 m |
| Red-edge | S30 only, 30 m; no L30 equivalent | B05/B06/B07 at 20 m |
| Cloud cover/QA | Fmask and aerosols | SCL/auxiliaries; different rules |
| Published latency | Usually 2–3 days | CDSE expectation 24 h; historical case ~5 h 37 min |
| Verified credential-free access | Metadata yes, protected TIFF no | Metadata yes, token-free OData download no |
| Demo subset | AppEEARS or authenticated COG reading, not yet tested | Authenticated Process API or local band processing, not yet tested |
| Local challenge fit | HLS is explicitly recommended | Comparison/alternative from partner Copernicus |
| Pest diagnosis or between-row navigation | Not demonstrated / unsuitable | Not demonstrated / unsuitable |

The HLS recommendation is not based on Sentinel-2 lacking data for Rosario: **discovery succeeded for both**. It is based on reducing harmonization decisions for a demo backed by NASA sources and field-scale priorities. If Sentinel-2 is chosen for spatial detail, the product and band changes must be declared; do not present it as 10 m HLS. [L2, H2–H5, C1–C5, E1–E6]

## 7. Blockers and outstanding questions

1. **Confirmed blocker:** protected HLS download without Earthdata Login. The 1 KiB range did not bypass access control. A field's QA-valid fraction is unknown here.
2. **Confirmed blocker on the tested route:** Sentinel-2 OData download without a token. OData/STAC searches did work.
3. **Technical work pending:** actual spatial subsetting and NDVI, mask/denominator checks, comparison between dates and coordinate verification over a field polygon.
4. **Agronomic work pending:** actual crop/field, growth stage, pest, window, baseline sampling and validation protocol. These are not inferred from acquisition metadata.
5. **Documentation-query issues:** some old NASA routes or `requests` calls returned 403, including the DOI landing page and CMR's legacy data-use-policy link. Current use/citation guidance was obtained through webfetch [H7]; the old routes are not claimed to have worked. Official PDFs were retrieved with HTTP 200 and extracted in memory; the initial webfetch extractor returned binary, so that binary was not treated as readable text.

No application was implemented, no complete satellite scene was downloaded, no accounts were created and no commits were made. The only research deliverable in the repository is this Markdown.

## Primary sources and evidence links

All consulted for this report dated **2026-11-14**; retain the differing UTC dates from the APIs noted above. Links E1–E6 are primary evidence of service queries executed, whose relevant fields are transcribed in the report; a future rerun may reflect catalog revisions.

- **L1.** Rosario local venue, agriculture section: https://www.nasaspaceappschallenge.com/#agro — HLS recommended in the Precision track; local organizer source, not a NASA technical specification.
- **L2.** Local PDF *Desafíos AgTech Rosario 2026*, p. 7: https://www.nasaspaceappschallenge.com/docs/desafios-agtech-rosario-2026.pdf — wording on HLS indices for locating patches.
- **H1.** NASA GSFC, *About HLS*: https://hls.gsfc.nasa.gov/about-hls/ — version 2.0, 2025 median, free availability and latency; page shows update 2026-04-10.
- **H2.** NASA GSFC, *Data Products*: https://hls.gsfc.nasa.gov/data-products/ — resolution, coverage, frequency, grid, products and lower-latency roadmap; shows update 2026-04-10.
- **H3.** NASA GSFC, *Algorithms*: https://hls.gsfc.nasa.gov/algorithms/ — LaSRC, Fmask, QA, BRDF, resampling and spectral correspondence.
- **H4.** NASA/LP DAAC, *HLS User Guide V2.0*, April 2026: https://lpdaac.usgs.gov/documents/1698/HLS_User_Guide_V2.pdf — 30 PDF pages; tables 6–9 and global attributes, scales, fill and QA.
- **H5.** NASA GSFC, *Data Access and Tools*: https://hls.gsfc.nasa.gov/data-access-and-tools/ — Earthdata Login, COG, S3, CMR and AppEEARS; shows update 2026-04-10.
- **H6.** NASA Earthdata, *Data and Information Guidance*: https://www.earthdata.nasa.gov/engage/open-data-services-and-software/data-and-information-policy — open, nondiscriminatory access policy.
- **H7.** NASA Earthdata, *Data Use and Citation Guidance*: https://www.earthdata.nasa.gov/engage/open-data-services-software-policies/data-use-guidance — default CC0 under the stated conditions, third-party data, citations and acknowledgment.
- **H8.** NASA CMR, HLS v2 collections and UMM: https://cmr.earthdata.nasa.gov/search/collections.json?short_name=HLSL30&short_name=HLSS30&version=2.0&page_size=20 ; https://cmr.earthdata.nasa.gov/search/collections.umm_json?short_name=HLSL30&version=2.0 ; https://cmr.earthdata.nasa.gov/search/collections.umm_json?short_name=HLSS30&version=2.0 — IDs, DOI, start dates, platforms, bands, capabilities and UseConstraints/CollectionCitations.
- **C1.** Copernicus Data Space, *Sentinel-2*: https://documentation.dataspace.copernicus.eu/Data/SentinelMissions/Sentinel2.html — bands/resolutions, L1C/L2A, nominal revisit and S2A campaign.
- **C2.** CDSE, *Sentinel-2 L2A / Sentinel Hub*: https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/S2L2A.html — band table, SCL, excluded B10, tile-level cloud filters, units and harmonizeValues.
- **C3.** Copernicus SentiWiki, *S2 Products* and *S2 Processing*: https://sentiwiki.copernicus.eu/web/s2-products ; https://sentiwiki.copernicus.eu/web/s2-processing — global L2A coverage, offsets from PB 04.00, baselines and Collection-1.
- **C4.** CDSE, *OData* and *STAC*: https://documentation.dataspace.copernicus.eu/APIs/OData.html ; https://documentation.dataspace.copernicus.eu/APIs/STAC.html — filters, products, assets and OData download token.
- **C5.** CDSE, *FAQ*: https://documentation.dataspace.copernicus.eu/FAQ.html — 24 h Sentinel-2 availability expectation, commercial use and attribution notices.
- **C6.** CDSE, *Quotas and Limitations*: https://documentation.dataspace.copernicus.eu/Quotas.html — free tier, PU, transfer, windows and commercial expansions.
- **C7.** European Commission, *Legal notice on the use of Copernicus Sentinel Data and Service Information*, PDF pp. 1–2: https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice ; CDSE terms incorporating it: https://dataspace.copernicus.eu/terms-and-conditions .
- **C8.** CDSE, registration and S3 access: https://documentation.dataspace.copernicus.eu/Registration.html ; https://documentation.dataspace.copernicus.eu/APIs/S3.html — account and credentials.

[E1]: https://cmr.earthdata.nasa.gov/search/granules.json?short_name=HLSL30&version=2.0&bounding_box=-61.2%2C-33.3%2C-60.7%2C-32.8&temporal=2025-11-01T00%3A00%3A00Z%2C2025-11-30T23%3A59%3A59Z&page_size=2000&sort_key=start_date
[E2]: https://cmr.earthdata.nasa.gov/search/granules.json?short_name=HLSS30&version=2.0&bounding_box=-61.2%2C-33.3%2C-60.7%2C-32.8&temporal=2025-11-01T00%3A00%3A00Z%2C2025-11-30T23%3A59%3A59Z&page_size=2000&sort_key=start_date
[E3]: https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-public/HLSL30.020/HLS.L30.T20HPJ.2025317T135627.v2.0/HLS.L30.T20HPJ.2025317T135627.v2.0_stac.json
[E4]: https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-public/HLSS30.020/HLS.S30.T20HPJ.2025317T140111.v2.0/HLS.S30.T20HPJ.2025317T140111.v2.0_stac.json
[E5]: https://catalogue.dataspace.copernicus.eu/odata/v1/Products?%24filter=Collection%2FName+eq+%27SENTINEL-2%27+and+contains%28Name%2C%27MSIL2A%27%29+and+OData.CSC.Intersects%28area%3Dgeography%27SRID%3D4326%3BPOLYGON%28%28-61.2+-33.3%2C-60.7+-33.3%2C-60.7+-32.8%2C-61.2+-32.8%2C-61.2+-33.3%29%29%27%29+and+ContentDate%2FStart+ge+2025-11-13T00%3A00%3A00Z+and+ContentDate%2FStart+lt+2025-11-14T00%3A00%3A00Z&%24expand=Attributes&%24count=true&%24top=100
[E6]: https://stac.dataspace.copernicus.eu/v1/search?collections=sentinel-2-l2a&bbox=-61.2%2C-33.3%2C-60.7%2C-32.8&datetime=2025-11-13T00%3A00%3A00Z%2F2025-11-13T23%3A59%3A59Z&limit=2

- **E1.** Executed CMR HLSL30 query: [exact URL][E1].
- **E2.** Executed CMR HLSS30 query: [exact URL][E2].
- **E3.** Executed public L30 STAC request: [exact URL][E3].
- **E4.** Executed public S30 STAC request: [exact URL][E4].
- **E5.** Executed Sentinel-2 L2A OData query: [exact URL][E5].
- **E6.** Executed Sentinel-2 L2A STAC query: [exact URL][E6].
