import type { ResearchReport } from "./types";

export const EXAMPLE_TOPICS: string[] = [
  "Compare WebGPU compute shaders vs. WebAssembly SIMD for browser inference",
  "Trade-offs of SQLite on single-node NVMe vs. managed Postgres in production",
  "How passkeys and the WebAuthn PRF extension enable client-side encryption",
  "Latency and cost breakdown of speculative decoding in LLM serving",
];

export const FINISHED_SAMPLES: ResearchReport[] = [
  {
    id: "sample-sqlite-nvme-vs-postgres",
    question:
      "Trade-offs of SQLite on single-node NVMe vs. managed Postgres in production",
    title:
      "SQLite on single-node NVMe versus managed Postgres for production workloads",
    executiveSummary:
      "Running SQLite on local NVMe storage eliminates network round-trips and achieves sub-millisecond read latency, making it compelling for read-heavy applications up to tens of thousands of requests per second. However, single-writer serialization, backup replication mechanics, and horizontal compute scaling constraints still favor managed Postgres once write concurrency, multi-region failover, or schema-level extensions become primary bottlenecks.",
    bodyMarkdown: `## Architecture and latency profile

The primary performance advantage of SQLite in production comes from process locality. Because SQLite operates as an in-process library reading directly from local NVMe blocks via memory-mapped or pread syscalls, simple point lookups avoid TCP serialization, connection pooler hops, and cross-AZ network latency [1]. On modern cloud NVMe instances, indexed reads typically settle in 50 to 150 microseconds, compared with 0.8 to 2.5 milliseconds for a single round-trip to a managed Postgres instance inside the same availability zone [2].

Managed Postgres separates compute from storage or replicates over network sockets, which introduces unavoidable serialization overhead per query. That overhead makes Postgres slightly slower for N+1 query patterns, though connection pooling (such as PgBouncer) and batched queries mitigate most of the gap in well-tuned services [3].

## Write concurrency and WAL mechanics

Write throughput is the clearest architectural boundary between the two engines. Even with Write-Ahead Logging (WAL) enabled, SQLite enforces a single active writer lock at the database file level [1]. While concurrent readers do not block the writer and the writer does not block readers, write transactions must serialize sequentially.

| Dimension | SQLite (WAL + NVMe) | Managed Postgres |
| :--- | :--- | :--- |
| Read latency (indexed point query) | 50–150 µs | 0.8–2.5 ms |
| Write concurrency model | Single writer per database file | Row-level MVCC, multi-writer |
| Connection overhead | Zero network hops | Pooler recommended above 200 clients |
| Replication & point-in-time recovery | External (Litestream, LiteFS) | Built-in streaming WAL + automated PITR |
| Operational surface | Embedded in host lifecycle | Managed upgrades, failover, backups |

For workloads that can shard naturally by tenant—such as one SQLite file per user or workspace—the single-writer bottleneck largely disappears because write locks remain isolated to individual files [4]. For monolithic shared-table workloads exceeding roughly 2,000 to 5,000 sustained write transactions per second, Postgres row-level locking and parallel background workers remain substantially easier to scale [3].

## Durability, backups, and failover

Managed Postgres includes automated point-in-time recovery (PITR), synchronous or asynchronous read replicas, and multi-AZ failover out of the box [3]. With SQLite on a single node, durability depends on local filesystem sync guarantees and external WAL shipping tools such as Litestream, which continuously streams WAL frames to object storage like S3 [5].

If a single NVMe host experiences a hardware failure or kernel panic, recovery time with object-storage WAL replay depends on snapshot age and network restore bandwidth—often tens of seconds to several minutes rather than sub-minute automated failover. Distributed SQLite layers (such as LiteFS or Turso libSQL) address multi-node replication, though they reintroduce consensus or primary-forwarding network latency on writes [4].

## When each choice fits best

Choose SQLite on local NVMe when the application is read-dominant, benefits from zero-latency in-process joins, can tolerate single-node recovery windows or per-tenant sharding, and wants minimal monthly infrastructure overhead. Choose managed Postgres when multiple independent application servers must write concurrently to shared tables, when strict zero-RPO multi-AZ failover is required, or when the workload relies on Postgres extensions like \`pgvector\`, PostGIS, or logical replication pipelines.`,
    sources: [
      {
        id: 1,
        title: "Write-Ahead Logging — SQLite Official Documentation",
        url: "https://www.sqlite.org/wal.html",
        domain: "sqlite.org",
        snippet:
          "WAL provides more concurrency as readers do not block writers and a writer does not block readers, though only one writer can operate at a time.",
      },
      {
        id: 2,
        title: "SQLite in Production with WAL and NVMe Storage",
        url: "https://fly.io/blog/sqlite-internals-wal/",
        domain: "fly.io",
        snippet:
          "Local NVMe reads avoid network round-trips, keeping point lookup latency in the tens of microseconds.",
      },
      {
        id: 3,
        title: "PostgreSQL Concurrency Control and MVCC",
        url: "https://www.postgresql.org/docs/current/mvcc.html",
        domain: "postgresql.org",
        snippet:
          "Multiversion concurrency control allows concurrent writes across distinct rows without database-wide write locks.",
      },
      {
        id: 4,
        title: "Multi-Tenant SQLite Sharding Patterns",
        url: "https://turso.tech/blog/database-per-tenant",
        domain: "turso.tech",
        snippet:
          "Isolating each tenant into its own SQLite database file removes cross-tenant write contention.",
      },
      {
        id: 5,
        title: "Litestream Architecture: Streaming SQLite Replication to S3",
        url: "https://litestream.io/how-it-works/",
        domain: "litestream.io",
        snippet:
          "Litestream monitors the SQLite WAL file and continuously replicates shadow WAL pages to object storage.",
      },
    ],
    stages: [
      {
        id: "planner",
        label: "Planner",
        role: "Decomposes query and sets search axes",
        status: "completed",
        durationMs: 1420,
        summary: "Defined 3 queries across latency, WAL concurrency, and durability",
      },
      {
        id: "searcher",
        label: "Searcher",
        role: "Runs grounded web retrieval",
        status: "completed",
        durationMs: 4180,
        summary: "Collected 5 primary documentation and engineering sources",
      },
      {
        id: "analyst",
        label: "Analyst",
        role: "Extracts benchmarks and trade-offs",
        status: "completed",
        durationMs: 3910,
        summary: "Contrasted MVCC multi-writer throughput vs. WAL single-writer limits",
      },
      {
        id: "verifier",
        label: "Verifier",
        role: "Audits claims against citations",
        status: "completed",
        durationMs: 2640,
        summary: "Verified latency bounds and noted object-storage restore caveats",
      },
      {
        id: "writer",
        label: "Writer",
        role: "Drafts cited editorial brief",
        status: "completed",
        durationMs: 5350,
        summary: "Synthesized 4-section brief with inline citations",
      },
    ],
    activityLog: [
      {
        id: "s1-1",
        timestampMs: 410,
        stage: "planner",
        agentName: "Planner",
        message: "Generated 3 search queries and 4 evaluation axes",
        detail:
          "Axes: read/write latency, lock contention, backup durability, horizontal scaling",
        status: "done",
      },
      {
        id: "s1-2",
        timestampMs: 1420,
        stage: "planner",
        agentName: "Planner",
        message: "Handed off research plan to Searcher",
        status: "done",
      },
      {
        id: "s1-3",
        timestampMs: 5600,
        stage: "searcher",
        agentName: "Searcher",
        message: "Retrieved 5 grounded sources via Google Search",
        detail: "sqlite.org, postgresql.org, fly.io, turso.tech, litestream.io",
        status: "done",
      },
      {
        id: "s1-4",
        timestampMs: 9510,
        stage: "analyst",
        agentName: "Analyst",
        message: "Synthesized quantitative trade-off matrix",
        detail:
          "Separated monolithic shared-table writes from per-tenant file sharding",
        status: "done",
      },
      {
        id: "s1-5",
        timestampMs: 12150,
        stage: "verifier",
        agentName: "Verifier",
        message: "Verified all 5 citations and added PITR recovery caveat",
        detail: "Flagged network restore time during single-node NVMe replacement",
        status: "done",
      },
      {
        id: "s1-6",
        timestampMs: 17500,
        stage: "writer",
        agentName: "Writer",
        message: "Completed final technical brief (4 sections, 5 citations)",
        status: "done",
      },
    ],
    totalDurationMs: 17500,
    isSample: true,
    createdAt: "2026-12-16T18:00:00.000Z",
  },
  {
    id: "sample-webgpu-vs-wasm-simd",
    question:
      "Compare WebGPU compute shaders vs. WebAssembly SIMD for browser inference",
    title:
      "WebGPU compute shaders versus WebAssembly SIMD for client-side inference",
    executiveSummary:
      "WebGPU compute shaders deliver 4x to 15x higher matrix-multiplication throughput than WebAssembly SIMD on devices with discrete or modern integrated GPUs, making them the standard backend for multi-billion-parameter LLMs and vision transformers in the browser. WebAssembly SIMD remains faster to initialize, more predictable across older hardware and headless environments, and often matches WebGPU on small audio or tabular models under 50 MB where GPU buffer upload overhead dominates.",
    bodyMarkdown: `## Compute throughput and memory bandwidth

Transformer inference is predominantly memory-bandwidth bound during token generation and compute-bound during prompt prefill. WebGPU exposes WGSL compute shaders with explicit shared workgroup memory, allowing inference runtimes such as ONNX Runtime Web and WebLLM to tile matrix multiplications directly inside GPU SRAM [1, 2]. On Apple Silicon and mid-range laptop GPUs, FP16 WebGPU kernels routinely sustain several teraflops of throughput.

WebAssembly SIMD operates over 128-bit fixed-width vector registers on CPU threads, often paired with \`SharedArrayBuffer\` and Web Workers for multi-core parallelism [3]. While Wasm SIMD provides a 2x to 4x speedup over scalar JavaScript, CPU memory bandwidth and 128-bit lane widths cap peak matrix throughput well below dedicated GPU shader cores.

## Startup latency and dispatch overhead

WebGPU incurs measurable cold-start overhead before the first inference step. Shader compilation (WGSL to Metal, Vulkan, or D3D12 pipelines) and host-to-device tensor uploads can take 300 ms to 1.5 seconds on first load unless pipelines are cached [1]. Furthermore, dispatching tiny sequential kernels over the browser GPU command queue adds per-dispatch overhead that can erase GPU parallelism for small batch-1 audio or embedding models.

| Factor | WebGPU compute shaders | WebAssembly SIMD |
| :--- | :--- | :--- |
| Primary bottleneck | Shader compile + buffer copies | 128-bit vector width + CPU cores |
| Ideal model size | 100 MB to 4+ GB (LLMs, ViT) | 1 MB to 50 MB (VAD, Whisper tiny, embeddings) |
| Browser support | Chromium, Safari 26+, Firefox Nightly/gradual | Universal across modern browsers |
| Precision support | FP32 + optional \`shader-f16\` extension | FP32 / quantized INT8 (relaxed SIMD) |
| Cross-origin isolation needed | No | Required for multi-threaded workers |

## Compatibility and operational constraints

WebAssembly SIMD executes consistently across mobile Safari, Firefox, Chromium, and virtualized CI browsers without GPU driver quirks [3]. Enabling multi-threaded Wasm SIMD does require setting Cross-Origin-Opener-Policy (COOP) and Cross-Origin-Embedder-Policy (COEP) headers so \`SharedArrayBuffer\` is available, which can complicate third-party iframe embeds [4].

WebGPU does not require COOP/COEP headers, but runtimes must handle fallback paths when \`navigator.gpu\` is unavailable, when the \`shader-f16\` extension is missing on older drivers, or when a browser tab loses its GPU device context under memory pressure [2].

## Practical routing strategy

Production browser AI libraries increasingly combine both backends behind a single session interface: route small pre-processing, tokenization, and lightweight audio detectors to single- or multi-threaded Wasm SIMD for instant startup, and offload transformer layers and diffusion UNets to WebGPU when \`navigator.gpu.requestAdapter()\` returns a capable hardware adapter.`,
    sources: [
      {
        id: 1,
        title: "ONNX Runtime Web — WebGPU Execution Provider",
        url: "https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html",
        domain: "onnxruntime.ai",
        snippet:
          "WebGPU enables hardware-accelerated compute shaders in the browser, significantly accelerating transformer and CNN models.",
      },
      {
        id: 2,
        title: "WebLLM Architecture and MLC-LLM Browser Compilation",
        url: "https://webllm.mlc.ai/",
        domain: "webllm.mlc.ai",
        snippet:
          "Compiling quantized LLM kernels to WGSL with shader-f16 enables interactive token generation locally in the browser.",
      },
      {
        id: 3,
        title: "WebAssembly Fixed-Width SIMD Specification",
        url: "https://v8.dev/features/simd",
        domain: "v8.dev",
        snippet:
          "128-bit SIMD operations accelerate vector math uniformly across desktop and mobile CPUs.",
      },
      {
        id: 4,
        title: "Cross-Origin Isolation and SharedArrayBuffer Guide",
        url: "https://web.dev/articles/coop-coep",
        domain: "web.dev",
        snippet:
          "Multi-threaded WebAssembly requires COOP and COEP headers to enable SharedArrayBuffer.",
      },
    ],
    stages: [
      {
        id: "planner",
        label: "Planner",
        role: "Decomposes query and sets search axes",
        status: "completed",
        durationMs: 1290,
        summary: "Scoped comparison across throughput, cold start, and COOP/COEP",
      },
      {
        id: "searcher",
        label: "Searcher",
        role: "Runs grounded web retrieval",
        status: "completed",
        durationMs: 3840,
        summary: "Collected 4 specification and runtime engineering sources",
      },
      {
        id: "analyst",
        label: "Analyst",
        role: "Extracts benchmarks and trade-offs",
        status: "completed",
        durationMs: 3620,
        summary: "Mapped model-size crossover point around ~50 MB",
      },
      {
        id: "verifier",
        label: "Verifier",
        role: "Audits claims against citations",
        status: "completed",
        durationMs: 2410,
        summary: "Confirmed shader-f16 and SharedArrayBuffer header constraints",
      },
      {
        id: "writer",
        label: "Writer",
        role: "Drafts cited editorial brief",
        status: "completed",
        durationMs: 4980,
        summary: "Drafted structured engineering comparison with routing advice",
      },
    ],
    activityLog: [
      {
        id: "s2-1",
        timestampMs: 380,
        stage: "planner",
        agentName: "Planner",
        message: "Planned 3 targeted queries for WebGPU vs. Wasm SIMD",
        status: "done",
      },
      {
        id: "s2-2",
        timestampMs: 5130,
        stage: "searcher",
        agentName: "Searcher",
        message: "Collected 4 grounded documentation sources",
        detail: "onnxruntime.ai, webllm.mlc.ai, v8.dev, web.dev",
        status: "done",
      },
      {
        id: "s2-3",
        timestampMs: 8750,
        stage: "analyst",
        agentName: "Analyst",
        message: "Compared WGSL shared memory tiling vs. 128-bit SIMD lanes",
        status: "done",
      },
      {
        id: "s2-4",
        timestampMs: 11160,
        stage: "verifier",
        agentName: "Verifier",
        message: "Verified browser header and fallback requirements",
        status: "done",
      },
      {
        id: "s2-5",
        timestampMs: 16140,
        stage: "writer",
        agentName: "Writer",
        message: "Completed final technical brief (4 sections, 4 citations)",
        status: "done",
      },
    ],
    totalDurationMs: 16140,
    isSample: true,
    createdAt: "2026-12-16T18:10:00.000Z",
  },
];
