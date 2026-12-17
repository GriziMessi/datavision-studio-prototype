# DataVision Studio

English · [简体中文](README.zh-CN.md)

An interactive computer vision data management prototype covering data ingestion, annotation, quality review, dataset export and model training simulation.

**Sylvan, Qishu Wen** · Product Manager & Product Design Lead<br>
React 18 · TypeScript · Vite · Chinese interface · Non-commercial use

<!-- access:start -->
[Live demo](https://grizimessi.github.io/datavision-studio-prototype/) · [Offline HTML](https://github.com/GriziMessi/datavision-studio-prototype/releases/latest/download/datavision-studio.html) · [Source](src/) · [Guide](docs/user-guide/guide.pdf)
<!-- access:end -->

![Batch center with detection and segmentation totals, filters and progress](docs/screenshots/batches.jpg)

## Try one batch

Use **`v1_demo02` for both username and password**. These public demo values unlock a local interface. Use fictional data only.

1. Open **批次** (Batches), search for `abc02016` and click the row. The [details panel](docs/screenshots/drawer.jpg) shows 240 images, 92 labeled.
2. Open **复核** (Review). Search for `1183`. Only one image remains visible. Click **整批入库** and check the [confirmation](docs/screenshots/archive.jpg). It covers all 92 reviewed images.
3. Confirm to enable the dataset ZIP export. Open **统计** (Statistics), search for `cone` and export CSV. The CSV follows the current filters.

A refresh resets the mock records. The demo login can survive a refresh in the same tab. Select the avatar to sign out.

## Product architecture

```mermaid
flowchart LR
  I[Import] --> B[Batch center]
  B --> A[Annotation]
  A --> R[Review]
  R --> D[Dataset export]
  D -. Sample datasets .-> T[Training simulation]
  B <--> X[Recycle bin]
  B -.-> S[Statistics]
  H[Health] -.-> I
```

The diagram describes the product workflow. Collectors organize material, annotators label it and reviewers check the results. ML engineers inspect datasets, project managers monitor progress and administrators monitor service health. One demo account shows all eight screens. The annotation queue starts empty. Training runs against sample data and does not start a GPU job.

## Explore the interface

| Workspace | What to try |
| --- | --- |
| [Import](docs/screenshots/import.jpg) | Choose a batch and explore seven sources, including [dataset ZIP](docs/screenshots/dataset.jpg). |
| [Batches](docs/screenshots/drawer.jpg) | Filter by task type, inspect details or select multiple rows. |
| [Annotation](docs/screenshots/annotate.jpg) | Inspect the queue, canvas and label panel in the empty state. |
| [Review](docs/screenshots/review.jpg) | Preview a generated image, filter, archive a batch and export a dataset. |
| [Statistics](docs/screenshots/stats.jpg) | Compare capture devices and export filtered rows. |
| [Recycle bin](docs/screenshots/trash.jpg) | Restore one or several batches and look up their original IDs. |
| [Health](docs/screenshots/health.jpg) | Compare collection and pre-labeling indicators using simulated counters. |
| [Training](docs/screenshots/queue.jpg) | Select labels, check dataset splits and run a simulated job. |

## Design decisions

Opening a row preserves the batch list alongside its details. A checkbox selects a batch for a bulk action. Review keeps the full batch scope visible even when a search narrows the grid. These distinctions help a reviewer check the target before acting.

Codex assisted with React implementation, simulation logic and browser checks. The [design notes and workflow diagrams](docs/product/README.md) document the boundaries between the product design and the interactive demo.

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

Open `dist/datavision-studio.html` directly. The identical `dist/pages/index.html` is the static deployment entry. Camera, storage, remote URLs and weights are simulated. No backend, credentials or environment files are required. Generated ZIPs and CSVs are real local downloads.

## Documentation and use

[Chinese HTML guide](docs/user-guide/guide.html) (download to open) · [PDF guide](docs/user-guide/guide.pdf) · [Word guide](docs/user-guide/guide.docx) · [Verification](docs/verification.md) · [Changes](CHANGELOG.md)

Independently maintained portfolio. Non-commercial study, modification and redistribution are permitted with attribution and source credit under the [license](LICENSE). See the [notice](NOTICE.md) and [third-party licenses](THIRD_PARTY_LICENSES.txt).
