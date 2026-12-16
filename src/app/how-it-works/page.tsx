import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "How it works · TileFit",
  description: "The formulas, chip limits, assumptions and limits behind TileFit.",
};

const CHIP_LIMITS = [
  ["On-chip memory (SBUF)", "128 partitions × 224 KiB = 28 MiB"],
  ["Accumulator memory (PSUM)", "2 MiB"],
  ["Tensor Engine", "2.4 GHz, 79 TFLOPS in BF16"],
  ["DMA bandwidth per core", "16 engines × 23 B/ns = 368 GB/s"],
  ["Transfer size per partition", "At least 2 KiB, ideally 4 KiB (AWS advice)"],
];

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-line bg-panel p-4 sm:p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed">{children}</div>
    </section>
  );
}

function Formula({ name, children }: { name: string; children: string }) {
  return (
    <div>
      <h3 className="font-semibold">{name}</h3>
      <pre className="mt-1 rounded-md bg-page p-3 font-mono text-xs break-words whitespace-pre-wrap sm:text-sm">
        {children}
      </pre>
    </div>
  );
}

export default function HowItWorks() {
  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-8 sm:py-12 [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-lhs">
      <header>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center text-sm underline"
        >
          ← Back to TileFit
        </Link>
        <h1 className="mt-3 font-mono text-3xl font-bold tracking-tight">
          How it works
        </h1>
        <p className="mt-2 text-muted">
          Every number is a best-case estimate, not measured on Trainium.
        </p>
      </header>

      <Section title="The fixed problem">
        <p>
          One matrix multiply,{" "}
          <span className="font-mono">M × K × N = 2048 × 2048 × 4096</span>, in
          BF16 (2 bytes per element) on one Trainium2 core. You choose only the
          block size: <span className="font-mono">B_M</span> rows by{" "}
          <span className="font-mono">B_N</span> columns of the output. For each
          output block, the kernel loads the matching strips of both inputs,
          multiplies them and writes the block out.
        </p>
      </Section>

      <Section title="The three formulas">
        <Formula name="1. Data moved (bytes)">
          {`bytes_moved = 2 × M × N × (K / B_M + K / B_N + 1)`}
        </Formula>
        <p>
          Both inputs are reloaded for every output block, so bigger blocks mean
          fewer reloads. The + 1 writes the result once. Shown in MiB (1024 ×
          1024 bytes).
        </p>
        <Formula name="2. On-chip memory per partition (bytes)">
          {`memory = 2 × ( (K / 128) × (B_M + B_N) + (B_M / 128) × B_N )`}
        </Formula>
        <p>
          The first term holds the two input blocks, the second the output block.
          Shown in KiB (1024 bytes). The limit is 224 KiB.
        </p>
        <Formula name="3. Time (µs)">
          {`transfer = bytes_moved / 368,000,000,000 B/s
compute  = 34.36 GFLOP / 78.6 TFLOPS = 436.9 µs
time     = max(transfer, compute)`}
        </Formula>
        <p>
          Compute is the same for every block size. A setting that does not fit
          has no time.
        </p>
      </Section>

      <Section title="The verdict, tested in this order">
        <ol className="list-decimal space-y-1 pl-5">
          <li>
            <strong>Does not fit:</strong> memory is over 224 KiB.
          </li>
          <li>
            <strong>Tight:</strong> memory is over 201.6 KiB (90% of the limit).
          </li>
          <li>
            <strong>Waits for data:</strong> transfer takes longer than 436.9 µs.
          </li>
          <li>
            <strong>Compute-bound:</strong> everything else.
          </li>
        </ol>
      </Section>

      <Section title="Trainium2 chip limits">
        <table className="w-full text-left">
          <thead className="text-muted">
            <tr>
              <th scope="col" className="py-1 pr-3 font-normal">
                Limit
              </th>
              <th scope="col" className="py-1 font-normal">
                Value
              </th>
            </tr>
          </thead>
          <tbody>
            {CHIP_LIMITS.map(([name, value]) => (
              <tr key={name} className="border-t border-line align-top">
                <th scope="row" className="py-2 pr-3 font-semibold">
                  {name}
                </th>
                <td className="py-2 font-mono">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-muted">Checked 15 December 2026.</p>
      </Section>

      <Section title="Assumptions">
        <ul className="list-disc space-y-1 pl-5">
          <li>Data moves at the full DMA bandwidth of the core.</li>
          <li>Transfers and compute overlap completely.</li>
          <li>There is no latency or setup cost.</li>
          <li>The Tensor Engine runs at its peak rate.</li>
        </ul>
        <p>
          These are ideal conditions that real hardware should not be expected
          to meet, which is why the numbers are best-case.
        </p>
      </Section>

      <Section title="What TileFit does not model">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Nothing was compiled for, run on or measured on Trainium hardware.
          </li>
          <li>
            Compiler behaviour, such as spills and extra buffers, and memory bank
            conflicts.
          </li>
          <li>
            The cost of small transfers. Blocks under 1024 move less than 2 KiB
            per partition, so real time would be longer.
          </li>
          <li>
            Accumulator memory limits, more than one core, or other data types.
          </li>
        </ul>
      </Section>

      <Section title="What the simulator check shows">
        <p>
          <span className="font-mono">nki.simulate</span> runs the kernel on a
          CPU and TileFit compares the output with NumPy. A pass means the kernel
          computes the right answer. It does not mean the kernel fits: the
          simulator does not check SBUF or PSUM capacity. That is why{" "}
          <span className="font-mono">2048 × 4096</span> passes the simulator
          while needing 320 KiB of a 224 KiB limit.
        </p>
        <p>
          If the live simulator is unavailable, the page shows a recorded result
          with its date.
        </p>
      </Section>

      <p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center text-sm underline"
        >
          ← Back to TileFit
        </Link>
      </p>
    </main>
  );
}
