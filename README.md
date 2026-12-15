# TileFit

A web lab for the AWS Amplify Your Ideas hackathon (`#workplace-efficiency`).

Change the block size of one fixed matrix multiply (2048 × 2048 × 4096, BF16, one Trainium2 core) and see whether it fits in on-chip memory and how long it takes. A Trainium kernel can pass AWS's free CPU simulator and still not fit on the chip, or spend most of its time waiting for data.

**Status:** Phase P0 (scaffolding only, no application code yet).

See [`CLAUDE.md`](CLAUDE.md) for the full scope, formulas and plan.

> Best-case estimate, not measured on Trainium.
