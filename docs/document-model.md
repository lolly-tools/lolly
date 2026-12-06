# Document model draft

This draft specification for review, dated 2026-09-24, describes what a complete, portable Lolly tool is made of, so any shell can open one and do the same things with the tool. If you build a shell, write tools at scale or review how Lolly records its work, read the chapter for your work and send what you find.

::: note Not normative yet
Nothing in this draft is normative until the status chapter records that the review happened.
:::

![The four records: definition, instance, evaluation and artifact, each named with the contract that holds it today](/info/diagrams/document-model/four-records.svg)

<!--i:eti-file-->
## What the draft says

A Lolly document is a complete tool: its typed interface, the content someone authored, its dependencies, rules and behaviour, and the operations it offers. The [glossary](/info/glossary.html) defines a tool as a directory holding a manifest, a template and optional hooks. A document is that material plus the state a person authored and the results of running the tool.

Four records carry a document: a **definition**, an **instance**, an **evaluation** and an **artifact**. Each carries its own schema version, and a reader may upgrade a record when reading one. [Records and identity](/info/spec/document-model/records.html) shows which contract in this repository holds each record today.

An **operation** is what a tool can do: render, transform, extract, inspect, present or perform an authorised action. One tool may offer several. The operation is the shared interface, whatever produces the result. A valid tool never needs a canvas. The on-device utilities take a file in and hand bytes out. Unpack, Prepare, Batch, Lolly Verify and the Lolly Rebrand review are web app routes, not manifest tools. Each gets a typed operation adapter with a typed outcome, and none needs a drawing surface.

Compositions, timelines and recorded sessions are optional. An authored instance and one evaluation of it keep separate identities, so a new organisation policy never rewrites what someone authored. Rules travel with a tool and may also come from a Lolly Work instance, which also supplies the authority that accepts a result. Governance never decides what a render or an operation means; the definition does. Outside a governed instance, the person at the keyboard holds the acceptance authority.

<!--i:eti-gauge-->
## Status

| State | What it covers |
|---|---|
| Decided | Thirteen confirmed directions (D1 to D13), fifteen resolutions from evidence (R1 to R15) and six answered questions (Q1 to Q6). Nine corrections from the final review (C1 to C9) are folded in. |
| Built in Lolly 1.2.5 | Step 2 counterexample fixtures (`C1`, `C2`, `C3`, `C4`, `C7`) pass in `tests/conformance/document-model-proof-cases.test.ts`. Step 3 shared contracts (`OutcomeV1`, `FindingV1`, `TypedPayloadRecordV1`, `PatchEnvelopeV1`, `RetainedPackageStateV1` in `packages/core/src/outcome-v1.ts`; `ComponentDefinitionV1` and `DependencyGraphV1` in `packages/core/src/component-definition-v1.ts`), controlled campaign production contracts (`CampaignBomV1` and `ReleasePacketV1` in `packages/core/src/campaign-bom-v1.ts` and `engine/src/campaign-bom.ts`), and Step 4 to 6 slices (retained package preservation and fail-closed `minReader` gates, source-aware document diff, calibrated three-check still comparison, the `chart` layer kind at reader version 9 in `packages/core/src/lolly-features.ts`, and typed operation adapters for Unpack, Prepare, Batch, Verify and the Rebrand review) are implemented. |
| Open | External review of the twelve chapters, a released conformance suite version, and the remaining top-level contracts (`DocumentV1`, `EvaluationReceiptV1`, `ConformanceReportV1`, `AcceptanceV1`, `ExpressionV1`, `RuleV1`, `TimelineV1`). The draft notice stays until the status chapter records that people have read the chapters. |

The chapters cite each point by an id. A **D** id is a confirmed direction. An **R** id is a resolution proposed from evidence, which stands unless the review overturns that resolution. A **C** id is a correction the final review made before drafting started. A **Q** id is a question the maintainer answered on 2026-10-16, accepting the recommended defaults for Q1 to Q5 and recording Q6 as decided: the specification is public from its first draft.

A review of digital asset management on 2026-10-15, and a production review after it, added requirements, among them exact source files, imported evidence, review scope, current source and processing authority, typed content and locale bindings, explicit action targets and asynchronous readiness. The four records and the Lolly Design, Lolly Chart and Agenda pilots stay as they are. In Lolly 1.2.5, `CampaignBomV1` and `ReleasePacketV1` (`packages/core/src/campaign-bom-v1.ts`, `engine/src/campaign-bom.ts`) implement controlled campaign variant expansion, schedule windows and digest-bound release packets for the campaign production subset of cases 39 to 44, while live upstream provider revocation and vendor-specific DAM fixtures remain open. The [status chapter](/info/spec/document-model/status.html) records the review's scope, what is built and what remains.

<!--i:eti-folder-shared-->
## Where to read the specification

The specification is a web document of twelve chapters. [Read it in the app](/#/document-model), with the chapter list, the headings and a search field. The same chapters are on this site:

::: cols
## The model

- [Constitution](/info/spec/document-model/constitution.html): the thesis, the four records, the vocabulary and the thirteen invariants.
- [Records and identity](/info/spec/document-model/records.html): which contract holds each record today, with its file path.
- [Source rows, payloads and patches](/info/spec/document-model/source-and-patches.html): flat rows, one owner pointer, typed payload records and the patch envelope (R1).
- [Operations and outcomes](/info/spec/document-model/operations.html): the six operation shapes, one outcome vocabulary and the output target a render satisfies (R5).
- [Values, expressions, code and time](/info/spec/document-model/values-and-time.html): typed values, the expression language, the eight hook protocols, the execution classes and the five clocks (R2, R3).
- [Evaluation and receipts](/info/spec/document-model/evaluation.html): the pipeline, the three recording axes and what a receipt records about one run (R15).

## Rules, trust and status

- [Constraints, authority and local choice](/info/spec/document-model/policy.html): rule classes, the three attributed layers and the effective policy an evaluation ran under (R6, R7).
- [Conformance and fidelity](/info/spec/document-model/conformance.html): conformance suites, core and extended features, the three-check comparator and acceptance (R8, R9).
- [Capabilities, trust and extensions](/info/spec/document-model/extensions.html): capability limits, extension declaration, dependency scopes and refusal by name (R10).
- [Packaging, identity and migration](/info/spec/document-model/packaging.html): the container, retained package state, migrations and the frozen wire order (R11).
- [Proof cases](/info/spec/document-model/proof-cases.html): every counterexample the model has to answer, starting with the five Step 2 contract fixtures passing in `tests/conformance/document-model-proof-cases.test.ts`.
- [Status and open points](/info/spec/document-model/status.html): decided, corrected, open, what is built and what remains, with a dated change log.
:::

The twelve chapters, in order, are also one file, [document-model.md](/info/spec/document-model/document-model.md), to read offline or hand to an agent.

<!--i:eti-pen-->
## How to review a chapter

Read a chapter, then open an issue on [the repository](https://github.com/lolly-tools/lolly/issues) that quotes the chapter and heading.

<!--i:eti-eye-off-->
## What this draft does not claim

- No conformance for any shell. A conformance suite produces a measured report and an authority records an acceptance; the two are never merged, and no suite version has been released yet (R8).
- No released suite threshold. The comparator probe in the conformance chapter shows why one whole-image number cannot separate a lost caption from a half-pixel shift, and Lolly 1.2.5 calibrates the three-check still comparator over positive and negative fixtures without publishing cross-hardware suite thresholds ahead of external chapter review (R9, C8).
- Only the fixture-backed shared types. After the five Step 2 counterexample fixtures passed in `tests/conformance/document-model-proof-cases.test.ts`, Lolly 1.2.5 added the initial Step 3 contracts (`OutcomeV1`, `FindingV1`, `TypedPayloadRecordV1`, `PatchEnvelopeV1`, `RetainedPackageStateV1`, `ComponentDefinitionV1` and `DependencyGraphV1`) and the controlled campaign contracts (`CampaignBomV1` and `ReleasePacketV1`) in `packages/core`. `DocumentV1`, `EvaluationReceiptV1`, `ConformanceReportV1`, `AcceptanceV1`, `ExpressionV1`, `RuleV1` and `TimelineV1` stay draft shapes until their own fixtures and chapter reviews complete.
- No determinism or reproducibility claim beyond the ones [Determinism](/info/determinism.html) and [Reproducibility](/info/reproducibility.html) already make.
- No cloud dependency. The core evaluates on the device. A governed client that loses its connection must keep enforcing the policy it holds (R7). The web app does not do that yet: once its cached copy is 24 hours old and the server cannot be reached, it fails closed ([policy chapter](/info/spec/document-model/policy.html)).
- Nothing about spatial output or fabrication beyond an extension boundary. Both stay written explorations, and this draft commits to building neither (D5).
