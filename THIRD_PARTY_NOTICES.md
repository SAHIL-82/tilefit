# Third-party notices

TileFit uses the software and documentation below. Versions are those in `package-lock.json` or in the simulator image built on 16 December 2026. Each project keeps its own copyright and licence; the licence texts ship inside the installed packages.

## AWS Neuron SDK and NKI

| Component | Version | Licence |
| --- | --- | --- |
| `nki` (Neuron Kernel Interface), from `pip.repos.neuron.amazonaws.com` | 0.8.0 | Apache-2.0 |

The package's `NOTICE` file reads: "Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved."

## Documentation and tutorials

Copyright Amazon.com, Inc. or its affiliates.

- [Matrix multiplication tutorial](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/guides/tutorials/matrix_multiplication.html). `lambda/kernel.py` follows the APIs and tiling approach of its `nki_matmul_block_free_dimension_` and `nki_matmul_hoist_load_` kernels, adapted to TileFit's fixed problem and memory formula.
- [Trainium2 Architecture Guide for NKI](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/guides/architecture/trainium2_arch.html): SBUF and PSUM sizes.
- [NKI CPU Simulator](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/guides/nki_simulator.html): what the simulator does not check.
- [Introduction to DMA with NKI](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/get-started/about/nki-dma-overview.html) and [Guideline to Avoid Under-Utilizing DMA Bandwidth](https://awsdocs-neuron.readthedocs-hosted.com/en/latest/nki/deep-dives/nki-dma-bandwidth-guide.html): DMA bandwidth.

The [`aws-neuron/aws-neuron-sdk`](https://github.com/aws-neuron/aws-neuron-sdk) repository licenses its documentation under [CC BY-SA 4.0](https://github.com/aws-neuron/aws-neuron-sdk/blob/master/LICENSE-DOCUMENTATION) and the sample code in it under [MIT-0](https://github.com/aws-neuron/aws-neuron-sdk/blob/master/LICENSE-SAMPLECODE).

## Web app runtime

| Package | Version | Licence |
| --- | --- | --- |
| [Next.js](https://github.com/vercel/next.js) (`next`) | 16.5.2 | MIT |
| [React](https://github.com/facebook/react) (`react`, `react-dom`) | 19.3.1 | MIT |
| [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) (`tailwindcss`, `@tailwindcss/turbopack`) | 4.3.3 | MIT |

## Simulator runtime (Lambda container)

| Package | Version | Licence |
| --- | --- | --- |
| [NumPy](https://numpy.org) (`numpy`) | 2.5.5 | BSD-3-Clause AND 0BSD AND MIT AND Zlib AND CC0-1.0 |
| [ml_dtypes](https://github.com/jax-ml/ml_dtypes) | 0.7.0 | Apache-2.0 (also ships a separate licence file for the Eigen code it includes) |
| `typing_extensions` (required by `nki`) | 4.16.0 | PSF-2.0 |

The image is built on AWS's `public.ecr.aws/lambda/python:3.12` base image, which includes Python and AWS runtime libraries under their own licences.

## Build and development tools

These build or check the project and are not part of the app's own code.

| Tool | Licence |
| --- | --- |
| `@aws-amplifygen3/adapter-nextjs` (runs at Amplify build time; 1.1.0 current on 16 December 2026) | Apache-2.0 |
| TypeScript | Apache-2.0 |
| ESLint, `eslint-config-next` | MIT |
| `@types/node`, `@types/react`, `@types/react-dom` | MIT |

Tests use Node's built-in test runner. Indirect npm dependencies are listed, with their versions, in `package-lock.json`.
