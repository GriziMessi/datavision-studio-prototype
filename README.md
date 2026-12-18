# DataVision Studio

English · [简体中文](README.zh-CN.md)

An interactive computer vision data management prototype covering data ingestion, annotation, quality review, dataset export and model training simulation.

**Sylvan, Qishu Wen** · Product Manager & Product Design Lead<br>
**Non-commercial use**

**v1.1.0 is now available.** Import, annotation, review, statistics and simulated training now share batch data.

<!-- access:start -->
[Live demo](https://grizimessi.github.io/datavision-studio-prototype/) · [Offline HTML](https://github.com/GriziMessi/datavision-studio-prototype/releases/latest/download/datavision-studio.html) · [Source](src/) · [Guide](docs/user-guide/guide.pdf)
<!-- access:end -->

![Batch center with detection and segmentation totals, filters and progress](docs/screenshots/en/batches.jpg)

## Try one batch

The interface starts in Simplified Chinese. Choose **语言 → English** on the sign-in screen or next to the theme switch. **Language → 简体中文** switches back. Your browser remembers the selection when storage is available.

Use **`v1_demo02` for both username and password**. These public demo values unlock a local interface. Use fictional data only.

1. Open **Batches**, search for `abc02016` and click the row. The [details panel](docs/screenshots/en/drawer.jpg) shows 240 images, 92 labeled.
2. Open **Review**. Search for `1183`. Only one image remains visible. Click **Archive batch** and check the [confirmation](docs/screenshots/en/archive.jpg). It covers all 92 reviewed images.
3. Confirm to enable the dataset ZIP export. Open **Stats**, search for `circular_sign` and export CSV. The CSV follows the current filters.

Batch data, annotations and training jobs are saved in this browser when local storage is available. Use the avatar menu to reset demo data or sign out.

## Product architecture

```mermaid
flowchart LR
    I[Import] --> B[Batch center]

    B --> A[Annotation]
    B <--> X[Recycle bin]
    B -.-> S[Statistics]

    A --> R[Review]
    R --> D[Dataset export]
    D -.Datasets.-> T[Training]

    S ~~~ P1[" "]
    P1 ~~~ P2[" "]
    P2 ~~~ H[Health]

    classDef hidden fill:transparent,stroke:transparent,color:transparent;
    class P1,P2 hidden;
```

The diagram describes the product workflow. Collectors organize material, annotators label it and reviewers check the results. ML engineers inspect datasets, project managers monitor progress and administrators monitor service health.

## Explore the interface

| Workspace | What to try |
| --- | --- |
| [Import](docs/screenshots/en/import.jpg) | Choose a batch and explore seven sources, including [dataset ZIP](docs/screenshots/en/dataset.jpg). |
| [Batches](docs/screenshots/en/drawer.jpg) | Filter by task type, inspect details or select multiple rows. |
| [Annotation](docs/screenshots/en/annotate.jpg) | Claim up to 15 images, draw boxes or polygons, save drafts and submit images for review. |
| [Review](docs/screenshots/en/review.jpg) | Preview a generated image, filter, archive a batch and export a dataset. |
| [Statistics](docs/screenshots/en/stats.jpg) | Compare capture devices and export filtered rows. |
| [Recycle bin](docs/screenshots/en/trash.jpg) | Restore one or several batches and look up their original IDs. |
| [Health](docs/screenshots/en/health.jpg) | Compare collection and pre-labeling indicators using simulated counters. |
| [Training](docs/screenshots/en/queue.jpg) | Select an archived batch, check label coverage and dataset splits, then submit a simulated job. |

## Run locally

Use Node.js 24 and pnpm 11.25.0. In the repository root run

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local address printed by Vite. Use a recent desktop Chrome or Edge browser.

### Offline HTML

```sh
pnpm build
pnpm test
```

Open `dist/datavision-studio.html` directly. The identical `dist/pages/index.html` is the static deployment entry. Local images use compressed previews. Camera capture, object storage, remote URLs and model training are simulated. No backend, credentials or environment files are required. Generated ZIPs and CSVs are real local downloads.

## Documentation and use

[Bilingual HTML guide](docs/user-guide/guide.html) (download to open) · [Verification](docs/verification.md) · [Changes](CHANGELOG.md)

Independently maintained portfolio. Non-commercial study, modification and redistribution are permitted with attribution and source credit under the [license](LICENSE). See the [notice](NOTICE.md) and [third-party licenses](THIRD_PARTY_LICENSES.txt).
