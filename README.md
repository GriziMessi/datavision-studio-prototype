# DataVision Studio

English · [简体中文](README.zh-CN.md)

An interactive computer vision data management prototype covering data ingestion, annotation, quality review, dataset export and model training simulation.

**Sylvan, Qishu Wen** · Product Manager & Product Design Lead<br>
**Non-commercial use**

**v1.2.0 is now available.** Use the overlapping cards to switch languages and the Light/Dark slider to change themes.

<!-- access:start -->
[Live demo](https://grizimessi.github.io/datavision-studio-prototype/) · [Offline HTML](https://github.com/GriziMessi/datavision-studio-prototype/releases/latest/download/datavision-studio.html) · [Source](src/) · [Guide](docs/user-guide/guide.pdf)
<!-- access:end -->

![Batch center with detection and segmentation totals, filters and progress](docs/screenshots/en/batches.jpg)

## Review and archive a sample batch

The interface opens in Simplified Chinese. Select the overlapping cards in the upper right and choose **English(US)**. Enter **`v1_demo02` for both username and password**. Use test images only.

1. In **Batches**, search for `abc02016` and open the [batch details](docs/screenshots/en/drawer.jpg). The sample starts with 240 images, including 92 labeled and approved images.
2. Choose **Review** and search for `1183`. Only [1183.png](docs/screenshots/en/filter.jpg) appears. Select **Archive batch**. The [confirmation dialog](docs/screenshots/en/archive.jpg) includes all 92 approved images, even those hidden by the filter. The 148 unlabeled images stay outside the archive.
3. Confirm to download a dataset ZIP or select the archived batch directly in **Train**. With all labels selected, [preflight](docs/screenshots/en/labels.jpg) shows 74 training, 9 validation and 9 test images.

To try the return workflow, create a batch, set a viewpoint and import a test image. Claim the image in **Annotate**, draw a box and submit it for review. Returning it in **Review** puts it back in the annotation queue.

When browser storage is available, your progress survives a refresh. To repeat the example, open the avatar menu and choose **Reset demo**. Confirming clears your demo progress.

## Workflow and team roles

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/workflow-en-dark.svg">
  <img src="docs/diagrams/workflow-en-light.svg" width="100%" alt="Images go from import through annotation and review. Return images for edits or archive the batch for export and training.">
</picture>

Collectors import images into batches. Annotators claim images and submit their work. Reviewers can return images for edits or archive the batch once every image in review has approval and a viewpoint. ML engineers can build training snapshots directly from archived batches.

Project managers track delivery through batch progress and annotation statistics. Administrators monitor collection and pre-labeling in Health. The demo account covers all six roles.

## Eight workspaces

| Workspace | What you can do |
| --- | --- |
| [Import](docs/screenshots/en/import.jpg) | Create or select a batch, set viewpoints and labels, and choose from seven sources including local images, video frames and [dataset ZIPs](docs/screenshots/en/dataset.jpg). |
| [Batches](docs/screenshots/en/batches.jpg) | Filter by type and status, check labeling progress and open Import or Review from batch details. |
| [Annotate](docs/screenshots/en/annotate.jpg) | Claim up to 15 images, draw boxes or polygons, save drafts, submit work and revise returned annotations. |
| [Review](docs/screenshots/en/review.jpg) | Zoom in to inspect annotations, approve or return images individually or in bulk, then archive the batch and export a dataset ZIP. |
| [Stats](docs/screenshots/en/stats.jpg) | Track labeling coverage and pending reviews. Filter by device, annotation type or label and export the results as CSV. |
| [Trash](docs/screenshots/en/trash.jpg) | Find batches by name or short ID and restore one or several during the retention period. |
| [Health](docs/screenshots/en/health.jpg) | Inspect collection jobs, pre-labeling backlogs and recent errors. |
| [Train](docs/screenshots/en/queue.jpg) | Select archived batches and labels, check dataset splits, create snapshots and queue simulated training jobs. |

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
